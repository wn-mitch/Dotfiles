import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { detectWarnings } from './guard-rules.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLAUDE_ADAPTER = join(HERE, 'claude.mjs');
const OMP_ADAPTER = join(HERE, '..', 'omp', 'hooks', 'pre', 'session-guards.js');
const GUARD_RULES = join(HERE, 'guard-rules.mjs');
const DIAGNOSTIC = 'agent-guards: warning hook failed open\n';
let importSequence = 0;

async function temporaryDirectory(t) {
  const directory = await mkdtemp(join(tmpdir(), 'agent-guards-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

function runClaude(input, { adapter = CLAUDE_ADAPTER, cache } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [adapter], {
      env: {
        ...process.env,
        ...(cache ? { XDG_CACHE_HOME: cache } : {}),
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.once('error', reject);
    child.stdin.on('error', (error) => {
      if (error.code !== 'EPIPE') reject(error);
    });
    child.once('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
    child.stdin.end(typeof input === 'string' ? input : JSON.stringify(input));
  });
}

function checkpointEvent(overrides = {}) {
  return {
    hook_event_name: 'PostToolUse',
    tool_name: 'Write',
    tool_input: {
      file_path: '/example/module.ts',
      content: 'export const value = 1;\n',
    },
    tool_response: { success: true },
    session_id: 'session-a',
    agent_id: 'agent-a',
    prompt_id: 'prompt-a',
    ...overrides,
  };
}

function expectedMessage(event) {
  const phase = event.hook_event_name === 'PreToolUse' ? 'before' : 'after';
  const translated = {
    phase,
    toolName: event.tool_name,
    input: event.tool_input,
  };
  if (phase === 'after') {
    translated.isError = event.hook_event_name === 'PostToolUseFailure';
    translated.output = translated.isError ? event.error : event.tool_response;
  }
  return detectWarnings(translated).map(({ message }) => message).join('\n\n');
}

function parseHookOutput(stdout) {
  return JSON.parse(stdout.trim());
}

async function withHome(home, operation) {
  const previous = process.env.HOME;
  process.env.HOME = home;
  try {
    return await operation();
  } finally {
    if (previous === undefined) delete process.env.HOME;
    else process.env.HOME = previous;
  }
}

async function loadOmpFactory() {
  importSequence += 1;
  const url = `${pathToFileURL(OMP_ADAPTER).href}?test=${importSequence}`;
  return (await import(url)).default;
}

async function installedHome(t) {
  const home = await temporaryDirectory(t);
  const installation = join(home, '.local', 'share', 'agent-guards');
  await mkdir(installation, { recursive: true });
  await copyFile(GUARD_RULES, join(installation, 'guard-rules.mjs'));
  return home;
}

function mockPi() {
  const handlers = new Map();
  const logs = [];
  return {
    handlers,
    logs,
    pi: {
      on(name, handler) {
        handlers.set(name, handler);
      },
      logger: {
        warn(message) {
          logs.push(message);
        },
      },
    },
  };
}

test('Claude emits warning-only context and atomically deduplicates across processes', { concurrency: false }, async (t) => {
  const root = await temporaryDirectory(t);
  const cache = join(root, 'cache');
  const hostile = 'RAW_HOSTILE_INPUT_SHOULD_NOT_APPEAR';
  const event = checkpointEvent({
    tool_input: {
      ...checkpointEvent().tool_input,
      untrusted_note: hostile,
    },
  });
  const expected = {
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: expectedMessage(event),
    },
  };
  assert.ok(expected.hookSpecificOutput.additionalContext);

  const concurrent = await Promise.all([
    runClaude(event, { cache }),
    runClaude(event, { cache }),
  ]);
  for (const result of concurrent) {
    assert.equal(result.status, 0);
    assert.equal(result.signal, null);
    assert.equal(result.stderr, '');
    assert.equal(`${result.stdout}${result.stderr}`.includes(hostile), false);
  }
  const emitted = concurrent.filter(({ stdout }) => stdout.length > 0);
  assert.equal(emitted.length, 1);
  assert.deepEqual(parseHookOutput(emitted[0].stdout), expected);
  assert.deepEqual(Object.keys(expected.hookSpecificOutput).sort(), ['additionalContext', 'hookEventName']);

  const duplicate = await runClaude(event, { cache });
  assert.equal(duplicate.status, 0);
  assert.equal(duplicate.stdout, '');
  assert.equal(duplicate.stderr, '');
});

test('Claude separates prompt, agent, and session fallback receipt scopes', { concurrency: false }, async (t) => {
  const root = await temporaryDirectory(t);
  const cache = join(root, 'cache');
  const distinct = [
    checkpointEvent({ prompt_id: 'prompt-a', agent_id: 'agent-a' }),
    checkpointEvent({ prompt_id: 'prompt-b', agent_id: 'agent-a' }),
    checkpointEvent({ prompt_id: 'prompt-a', agent_id: 'agent-b' }),
    checkpointEvent({ prompt_id: undefined, agent_id: 'agent-a' }),
    checkpointEvent({ prompt_id: undefined, agent_id: 'agent-b' }),
  ];
  for (const event of distinct) {
    const result = await runClaude(event, { cache });
    assert.equal(result.status, 0);
    assert.equal(parseHookOutput(result.stdout).hookSpecificOutput.additionalContext, expectedMessage(event));
  }
  const fallbackDuplicate = await runClaude(distinct[3], { cache });
  assert.equal(fallbackDuplicate.status, 0);
  assert.equal(fallbackDuplicate.stdout, '');
});

test('Claude translates pre-tool and failed post-tool events without decisions', { concurrency: false }, async (t) => {
  const root = await temporaryDirectory(t);
  const cache = join(root, 'cache');
  const failedEvent = checkpointEvent({
    hook_event_name: 'PostToolUseFailure',
    tool_name: 'Edit',
    tool_input: {
      file_path: '/example/module.ts',
      old_string: 'export const value = 1;',
      new_string: 'export const value = 2;',
    },
    tool_response: undefined,
    error: 'This edit introduced a syntax error: the file parsed before the patch and no longer does.',
  });
  const failedResult = await runClaude(failedEvent, { cache });
  assert.equal(failedResult.status, 0);
  assert.deepEqual(parseHookOutput(failedResult.stdout), {
    hookSpecificOutput: {
      hookEventName: 'PostToolUseFailure',
      additionalContext: expectedMessage(failedEvent),
    },
  });

  const beforeEvent = checkpointEvent({
    hook_event_name: 'PreToolUse',
    tool_name: 'Edit',
    tool_input: {
      input: '*** Begin Patch\n[module.ts#A1B2]\nPUT 1.=3:\n+PUT 156.=163:\n*** End Patch',
    },
    tool_response: undefined,
  });
  const beforeResult = await runClaude(beforeEvent, { cache });
  assert.equal(beforeResult.status, 0);
  assert.deepEqual(parseHookOutput(beforeResult.stdout), {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      additionalContext: expectedMessage(beforeEvent),
    },
  });
});

test('Claude fails open for malformed, oversized, and unsupported input', { concurrency: false }, async (t) => {
  const root = await temporaryDirectory(t);
  const cache = join(root, 'cache');
  const hostile = 'RAW_HOSTILE_INPUT_SHOULD_NOT_APPEAR';
  const malformed = await runClaude(`{"value":"${hostile}"`, { cache });
  assert.deepEqual(malformed, {
    status: 0,
    signal: null,
    stdout: '',
    stderr: DIAGNOSTIC,
  });
  assert.equal(malformed.stderr.includes(hostile), false);

  const oversized = await runClaude('x'.repeat((1024 * 1024) + 1), { cache });
  assert.equal(oversized.status, 0);
  assert.equal(oversized.stdout, '');
  assert.equal(oversized.stderr, DIAGNOSTIC);

  const unsupported = await runClaude({
    hook_event_name: 'Notification',
    tool_name: 'Write',
    tool_input: {},
    session_id: 'session-a',
  }, { cache });
  assert.deepEqual(unsupported, {
    status: 0,
    signal: null,
    stdout: '',
    stderr: '',
  });
});

test('Claude fails open when the detector is missing or receipt storage is unusable', { concurrency: false }, async (t) => {
  const root = await temporaryDirectory(t);
  const isolatedAdapter = join(root, 'claude.mjs');
  await copyFile(CLAUDE_ADAPTER, isolatedAdapter);
  const missing = await runClaude(checkpointEvent(), {
    adapter: isolatedAdapter,
    cache: join(root, 'missing-cache'),
  });
  assert.deepEqual(missing, {
    status: 0,
    signal: null,
    stdout: '',
    stderr: DIAGNOSTIC,
  });

  const corruptCache = join(root, 'cache-is-a-file');
  await writeFile(corruptCache, 'not a directory');
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await runClaude(checkpointEvent(), { cache: corruptCache });
    assert.equal(result.status, 0);
    assert.equal(result.stderr, DIAGNOSTIC);
    assert.equal(
      parseHookOutput(result.stdout).hookSpecificOutput.additionalContext,
      expectedMessage(checkpointEvent()),
    );
  }
});

test('omp uses the installed detector, throttles warnings, and resets for new work', { concurrency: false }, async (t) => {
  const home = await installedHome(t);
  await withHome(home, async () => {
    const factory = await loadOmpFactory();
    const { pi, handlers, logs } = mockPi();
    await factory(pi);
    assert.deepEqual(logs, []);

    const writeResult = {
      toolName: 'write',
      input: {
        path: '/example/module.ts',
        content: 'export const value = 1;\n',
      },
      content: [{ type: 'text', text: 'Successfully wrote file' }],
      details: { changed: true },
      isError: false,
    };
    const originalWriteResult = structuredClone(writeResult);
    const expectedCheckpoint = detectWarnings({
      phase: 'after',
      toolName: writeResult.toolName,
      input: writeResult.input,
      output: { content: writeResult.content, details: writeResult.details },
      isError: false,
    }).map(({ message }) => message).join('\n\n');
    assert.deepEqual(await handlers.get('tool_result')(writeResult), {
      additionalContext: expectedCheckpoint,
    });
    assert.deepEqual(writeResult, originalWriteResult);
    assert.equal(await handlers.get('tool_result')(writeResult), undefined);

    handlers.get('before_agent_start')({ prompt: 'next request' });
    assert.deepEqual(await handlers.get('tool_result')(writeResult), {
      additionalContext: expectedCheckpoint,
    });
    assert.equal(await handlers.get('tool_result')(writeResult), undefined);
    handlers.get('session_switch')({});
    assert.deepEqual(await handlers.get('tool_result')(writeResult), {
      additionalContext: expectedCheckpoint,
    });

    const failedEdit = {
      toolName: 'edit',
      input: { path: '/example/module.ts' },
      content: [{
        type: 'text',
        text: 'This edit introduced a syntax error: the file parsed before the patch and no longer does.',
      }],
      details: {},
      isError: true,
    };
    const expectedFailure = detectWarnings({
      phase: 'after',
      toolName: failedEdit.toolName,
      input: failedEdit.input,
      output: { content: failedEdit.content, details: failedEdit.details },
      isError: true,
    }).map(({ message }) => message).join('\n\n');
    assert.deepEqual(await handlers.get('tool_result')(failedEdit), {
      additionalContext: expectedFailure,
    });

    const riskyEdit = {
      toolName: 'edit',
      input: {
        input: '*** Begin Patch\n[module.ts#A1B2]\nPUT 1.=3:\n+PUT 156.=163:\n*** End Patch',
      },
    };
    const originalRiskyEdit = structuredClone(riskyEdit);
    const expectedRisk = detectWarnings({
      phase: 'before',
      toolName: riskyEdit.toolName,
      input: riskyEdit.input,
    }).map(({ message }) => message).join('\n\n');
    assert.deepEqual(await handlers.get('tool_call')(riskyEdit), {
      additionalContext: expectedRisk,
    });
    assert.deepEqual(riskyEdit, originalRiskyEdit);
    assert.deepEqual(Object.keys(await handlers.get('tool_call')(riskyEdit) ?? {}), []);
  });
});

test('omp fails open and logs one fixed warning when its installed detector is missing', { concurrency: false }, async (t) => {
  const home = await temporaryDirectory(t);
  await withHome(home, async () => {
    const factory = await loadOmpFactory();
    const { pi, logs } = mockPi();
    await factory(pi);
    assert.deepEqual(logs, ['agent-guards: warning hook failed open']);
  });
});
