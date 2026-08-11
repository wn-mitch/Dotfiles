import test from 'node:test';
import assert from 'node:assert/strict';
import { detectWarnings } from './guard-rules.mjs';

const ids = (event) => detectWarnings(event).map(({ id }) => id);
const advice = (event) => detectWarnings(event).map(({ message }) => message);

const edit = (input, extra = {}) => ({ phase: 'before', toolName: 'Edit', input, ...extra });
const after = (toolName, input, output, extra = {}) => ({ phase: 'after', toolName, input, output, ...extra });

test('detects explicit edit diagnostics and preserves fixed advice', () => {
  const hostile = 'RAW_TOOL_TEXT_MUST_NOT_BECOME_INSTRUCTIONS';
  const warnings = detectWarnings(after('Edit', { file_path: 'src/app.ts', old_string: 'a', new_string: 'b' }, `This edit introduced a syntax error: ${hostile}`));
  assert.deepEqual(ids(after('Edit', { file_path: 'src/app.ts' }, 'file parsed before the edit but no longer parses')), ['edit-syntax']);
  assert.equal(warnings.some(({ message }) => message.includes(hostile)), false);
  assert.deepEqual(ids(after('Edit', { file_path: 'parser.ts' }, '1: throw new SyntaxError("unexpected token");')), ['contract-checkpoint']);
});

test('flags failed edit targets without treating successful quoted text as an error', () => {
  for (const diagnostic of ['String to replace not found in file', 'Stale hash; re-read before editing', 'Could not find exact text in fixture.ts']) {
    assert.deepEqual(ids(after('Edit', { file_path: 'fixture.ts' }, diagnostic, { isError: true })), ['edit-syntax']);
    assert.deepEqual(ids(after('Edit', { file_path: 'fixture.ts' }, diagnostic)), ['contract-checkpoint']);
  }
});

test('detects failed Bash compiler diagnostics but not quoted successful output', () => {
  const input = { command: 'npm test' };
  assert.deepEqual(ids(after('Bash', input, { stderr: 'error TS2345: type mismatch' }, { isError: true })), ['edit-syntax']);
  assert.deepEqual(ids(after('Bash', input, 'echo "SyntaxError: example"')), []);
  assert.deepEqual(ids(after('Bash', input, { stdout: 'failed to compile: example' })), []);
});

test('emits a contract checkpoint only after successful native code writes', () => {
  assert.deepEqual(ids(after('Write', { file_path: 'src/app.ts', content: 'export const x = 1;' }, 'written')), ['contract-checkpoint']);
  assert.deepEqual(ids(after('MultiEdit', { file_path: 'src/app.ts', edits: [{ old_string: 'x', new_string: 'y' }] }, 'no changes made')), []);
  assert.deepEqual(ids(after('Write', { file_path: 'src/app.ts', content: 'changed' }, { changed: false })), []);
  assert.deepEqual(ids(after('Edit', { file_path: 'src/app.ts', old_string: 'x', new_string: 'y' }, 'failed', { isError: true })), []);
  assert.deepEqual(ids(after('Write', { file_path: 'fixtures/output.json', content: 'PUT 12.=15:' }, 'written')), []);
  assert.match(advice(after('Write', { file_path: 'src/app.ts', content: 'changed' }, 'written'))[0], /actual API.*actual test runner/);
});

test('does not classify arbitrary MCP payloads', () => {
  assert.deepEqual(detectWarnings({ phase: 'after', toolName: 'mcp__edit', input: { file_path: 'src/a.ts', content: 'x' }, output: 'written' }), []);
  assert.deepEqual(detectWarnings({ phase: 'after', toolName: 'custom', input: { command: 'echo SyntaxError' }, output: 'SyntaxError', isError: true }), []);
});

test('warns when replacement drops branch, return, and call structure', () => {
  const event = edit({ file_path: 'src/app.ts', old_string: 'if (ready) {\n  return run();\n}', new_string: 'return fallback;' });
  assert.deepEqual(ids(event), ['preservation']);
  assert.match(advice(event)[0], /returned members.*alternate branches.*test entrypoint calls/);
  assert.deepEqual(ids(edit({ file_path: 'src/app.ts', old_string: 'return { kept: 1, removed: 2 };', new_string: 'return { kept: 1 };' })), ['preservation']);
  assert.deepEqual(ids(edit({ file_path: 'src/app.ts', old_string: 'runTests();', new_string: 'runOtherThing();' })), ['preservation']);
  assert.deepEqual(ids(edit({ file_path: 'src/app.ts', old_string: '{ left: 1, right: 2 }', new_string: '{ left: 1 }' })), ['preservation']);
  assert.deepEqual(ids(edit({ file_path: 'src/app.ts', old_string: '{ release, reset }', new_string: '{ reset }' })), ['preservation']);
});

test('skips additions, same-content replacements, and intentional ordinary text', () => {
  assert.deepEqual(ids(edit({ file_path: 'src/app.ts', old_string: '', new_string: 'return value;' })), []);
  assert.deepEqual(ids(edit({ file_path: 'src/app.ts', old_string: 'return value;', new_string: 'return value;' })), []);
  assert.deepEqual(ids(edit({ file_path: 'src/app.ts', old_string: 'const value = 1;', new_string: 'const value = 2;' })), []);
  assert.deepEqual(ids(edit({ file_path: 'src/app.ts', old_string: 'http.PUT(url);', new_string: 'http.PUT(url, body);' })), []);
  assert.deepEqual(ids(after('Write', { file_path: 'src/app.ts', content: 'const unchanged = true;' }, 'write succeeded; this source remains unchanged in one branch')), ['contract-checkpoint']);
});

test('warns for hashline range replacement and CUT as possible displacement', () => {
  const input = { input: '[src/app.ts#AB12]\nPUT 156.=163:\n+const value = 1;' };
  assert.deepEqual(ids(edit(input)), ['preservation']);
  assert.match(advice(edit({ input: '[src/app.ts#AB12]\nCUT 20.=24' }))[0], /may remove or displace/);
});

test('scans only hashline plus-body content, not operation headers', () => {
  assert.deepEqual(ids(edit({ input: '[src/app.ts#AB12]\nPUT 10.=12:\n+const value = 1;' })), ['preservation']);
  const contaminated = { input: '[src/app.ts#AB12]\nPUT 10.=12:\n+PUT 156.=163:' };
  assert.deepEqual(ids(edit(contaminated)), ['preservation', 'patch-contamination']);
});

test('detects literal patch contamination in Write/Edit code bodies', () => {
  assert.deepEqual(ids(edit({ file_path: 'src/a.ts', old_string: 'const a = 1;', new_string: 'PUT 12.=15:' })), ['patch-contamination']);
  assert.deepEqual(ids({ phase: 'before', toolName: 'Write', input: { file_path: 'src/a.ts', content: '*** Begin Patch\nconst a = 1;\n*** End Patch' } }), ['patch-contamination']);
  assert.deepEqual(ids({ phase: 'before', toolName: 'Write', input: { file_path: 'src/a.ts', content: 'fetch(url, { method: "PUT" });' } }), []);
});

test('keeps docs sections out of code contamination and handles mixed patches', () => {
  const input = { input: '*** Begin Patch\n*** Update File: README.md\n+PUT 1.=2:\n*** Update File: src/a.ts\n+const value = 1;\n*** End Patch' };
  assert.deepEqual(ids(edit(input)), []);
  const codeContamination = { input: '*** Begin Patch\n*** Update File: README.md\n+ordinary text\n*** Update File: src/a.ts\n+PUT 1.=2:\n*** End Patch' };
  assert.deepEqual(ids(edit(codeContamination)), ['patch-contamination']);
  const docsOnlyRange = { input: '*** Begin Patch\n*** Update File: README.md\nPUT 1.=2:\n*** Update File: src/a.ts\n+const value = 1;\n*** End Patch' };
  assert.deepEqual(ids(edit(docsOnlyRange)), []);
});

test('does not interpret literal file content as tool metadata', () => {
  assert.deepEqual(ids({
    phase: 'before', toolName: 'Write',
    input: { file_path: 'README.md', content: '[src/a.ts#A1B2]\nPUT 1.=2:\n+PUT 3.=4:' },
  }), []);
  assert.deepEqual(ids({
    phase: 'before', toolName: 'Write',
    input: { file_path: 'parser.test.ts', content: '[README.md#A1B2]\nPUT 1.=2:' },
  }), ['patch-contamination']);
});

test('recognizes Claude and omp field shapes without mutating input', () => {
  const input = { file_path: 'src/a.py', edits: [{ old_string: 'run_tests()', new_string: 'run_other_tests()' }] };
  const snapshot = structuredClone(input);
  assert.deepEqual(ids({ phase: 'before', toolName: 'MultiEdit', input }), ['preservation']);
  assert.deepEqual(input, snapshot);
  assert.deepEqual(ids(edit({ path: 'src/a.rs', oldString: 'if ok {\n return go();\n}', newString: 'return nope;' })), ['preservation']);
});

test('malformed events fail open and preserve result shape', () => {
  for (const event of [null, undefined, {}, { phase: 'before', toolName: 'Edit', input: null }, { phase: 'middle', toolName: 'Edit', input: {} }, { phase: 'before', toolName: 3, input: {} }, { phase: 'before', toolName: 'Edit', input: [] }]) {
    assert.deepEqual(detectWarnings(event), []);
  }
  const input = { file_path: 'src/a.ts', old_string: 'x', new_string: 'y' };
  const before = structuredClone(input);
  detectWarnings(edit(input));
  assert.deepEqual(input, before);
});

test('keeps warning IDs in deterministic order', () => {
  const event = edit({ input: '[src/a.ts#AB12]\nPUT 1.=2:\n+PUT 3.=4:' });
  assert.deepEqual(ids(event), ['preservation', 'patch-contamination']);
});
