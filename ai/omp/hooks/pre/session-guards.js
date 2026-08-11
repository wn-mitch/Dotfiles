import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIAGNOSTIC = 'agent-guards: warning hook failed open';
const WARNING_IDS = new Set([
  'edit-syntax',
  'contract-checkpoint',
  'preservation',
  'patch-contamination',
]);
const RESET_EVENTS = [
  'session_start',
  'session_switch',
  'session_branch',
  'session_tree',
];

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function logOnce(pi, state) {
  if (state.logged) return;
  state.logged = true;
  try {
    pi?.logger?.warn?.(DIAGNOSTIC);
  } catch {
    // A diagnostic failure must not affect tool execution.
  }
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

function resultOutput(event) {
  const output = {};
  if (Object.prototype.hasOwnProperty.call(event, 'content')) output.content = event.content;
  if (Object.prototype.hasOwnProperty.call(event, 'details')) output.details = event.details;
  return output;
}

export default async function sessionGuards(pi) {
  const state = { logged: false };
  let detectWarnings;
  try {
    const detectorPath = join(homedir(), '.local', 'share', 'agent-guards', 'guard-rules.mjs');
    ({ detectWarnings } = await import(pathToFileURL(detectorPath).href));
    if (typeof detectWarnings !== 'function') throw new TypeError('invalid detector');
  } catch {
    logOnce(pi, state);
    return;
  }

  const warned = new Set();
  const reset = () => {
    try {
      warned.clear();
    } catch {
      logOnce(pi, state);
    }
  };

  const handle = (phase) => async (event) => {
    try {
      if (!isRecord(event) || typeof event.toolName !== 'string') return undefined;
      const detectorInput = {
        phase,
        toolName: event.toolName,
        input: isRecord(event.input) ? event.input : {},
      };
      if (phase === 'after') {
        detectorInput.output = resultOutput(event);
        detectorInput.isError = event.isError === true;
      }
      const messages = [];
      for (const warning of validWarnings(detectWarnings(detectorInput))) {
        if (warned.has(warning.id)) continue;
        warned.add(warning.id);
        messages.push(warning.message);
      }
      return messages.length > 0
        ? { additionalContext: messages.join('\n\n') }
        : undefined;
    } catch {
      logOnce(pi, state);
      return undefined;
    }
  };

  try {
    pi.on('before_agent_start', reset);
    for (const eventName of RESET_EVENTS) pi.on(eventName, reset);
    pi.on('tool_call', handle('before'));
    pi.on('tool_result', handle('after'));
  } catch {
    logOnce(pi, state);
  }
}
