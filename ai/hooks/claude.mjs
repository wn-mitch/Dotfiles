import { createHash } from 'node:crypto';
import { open, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const MAX_STDIN_BYTES = 1024 * 1024;
const DIAGNOSTIC = 'agent-guards: warning hook failed open\n';
const SUPPORTED_EVENTS = new Map([
  ['PreToolUse', 'before'],
  ['PostToolUse', 'after'],
  ['PostToolUseFailure', 'after'],
]);
const SUPPORTED_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'Bash']);
const WARNING_IDS = new Set([
  'edit-syntax',
  'contract-checkpoint',
  'preservation',
  'patch-contamination',
]);

let diagnosed = false;

function diagnose() {
  if (diagnosed) return;
  diagnosed = true;
  try {
    process.stderr.write(DIAGNOSTIC);
  } catch {
    // Diagnostics must never affect the tool call.
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readStdin() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > MAX_STDIN_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size).toString('utf8');
}

function parseEvent(source) {
  let event;
  try {
    event = JSON.parse(source);
  } catch {
    diagnose();
    return null;
  }
  if (!isRecord(event)) return null;
  const phase = SUPPORTED_EVENTS.get(event.hook_event_name);
  if (!phase || !SUPPORTED_TOOLS.has(event.tool_name) || !isRecord(event.tool_input)) return null;
  if (typeof event.session_id !== 'string' || event.session_id.length === 0) return null;
  if (event.agent_id !== undefined && typeof event.agent_id !== 'string') return null;
  if (event.prompt_id !== undefined && typeof event.prompt_id !== 'string') return null;
  return { event, phase };
}

function detectorEvent(event, phase) {
  const translated = {
    phase,
    toolName: event.tool_name,
    input: event.tool_input,
  };
  if (phase === 'after') {
    translated.isError = event.hook_event_name === 'PostToolUseFailure';
    translated.output = translated.isError ? event.error : event.tool_response;
  }
  return translated;
}

function validWarnings(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (warning) => isRecord(warning)
      && WARNING_IDS.has(warning.id)
      && typeof warning.message === 'string'
      && warning.message.length > 0,
  );
}

function cacheRoot() {
  const xdg = process.env.XDG_CACHE_HOME;
  return typeof xdg === 'string' && xdg.length > 0
    ? join(xdg, 'agent-guards')
    : join(homedir(), '.cache', 'agent-guards');
}

function receiptScope(event) {
  const prompt = event.prompt_id
    ? ['prompt', event.prompt_id]
    : ['session-agent-fallback'];
  return createHash('sha256')
    .update(JSON.stringify([event.session_id, event.agent_id ?? '', ...prompt]))
    .digest('hex');
}

async function claimReceipt(event, warningId) {
  const directory = join(cacheRoot(), receiptScope(event));
  await mkdir(directory, { recursive: true, mode: 0o700 });
  let receipt;
  try {
    receipt = await open(join(directory, `${warningId}.receipt`), 'wx', 0o600);
  } catch (error) {
    if (error?.code === 'EEXIST') return false;
    throw error;
  }
  await receipt.close();
  return true;
}

async function warningsToEmit(event, warnings) {
  const messages = [];
  for (const warning of warnings) {
    try {
      if (await claimReceipt(event, warning.id)) messages.push(warning.message);
    } catch {
      diagnose();
      messages.push(warning.message);
    }
  }
  return messages;
}

async function main() {
  const source = await readStdin();
  if (source === null) {
    diagnose();
    return;
  }
  const parsed = parseEvent(source);
  if (!parsed) return;

  let detectWarnings;
  try {
    ({ detectWarnings } = await import(new URL('./guard-rules.mjs', import.meta.url)));
    if (typeof detectWarnings !== 'function') throw new TypeError('invalid detector');
  } catch {
    diagnose();
    return;
  }

  let warnings;
  try {
    warnings = validWarnings(detectWarnings(detectorEvent(parsed.event, parsed.phase)));
  } catch {
    diagnose();
    return;
  }
  const messages = await warningsToEmit(parsed.event, warnings);
  if (messages.length === 0) return;

  process.stdout.write(`${JSON.stringify({
    hookSpecificOutput: {
      hookEventName: parsed.event.hook_event_name,
      additionalContext: messages.join('\n\n'),
    },
  })}\n`);
}

try {
  await main();
} catch {
  diagnose();
}
