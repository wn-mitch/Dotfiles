const CODE_EXTENSIONS = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'py', 'rs', 'go', 'svelte',
  'vue', 'gd', 'c', 'cpp', 'h', 'java', 'sh',
]);

const MESSAGES = Object.freeze({
  'edit-syntax':
    'Fix the reported parse or target problem first; use fresh exact spans or structural targets. A successful application is not proof of correctness.',
  'contract-checkpoint':
    'At handoff, run the relevant compile or typecheck and a behavioral test through the actual API/interface and actual test runner; lint is not tests.',
  preservation:
    'A replacement or hashline range operation may remove or displace content; that does not prove removal. Check returned members, alternate branches, and test entrypoint calls. Intentional removals are okay, and regex cannot prove semantics.',
  'patch-contamination':
    'This code body contains patch syntax. Warn only and inspect the literal content; code tests and examples can legitimately contain patch text.',
});

const TOOL_KINDS = new Map([
  ['write', 'write'],
  ['edit', 'edit'],
  ['multiedit', 'edit'],
  ['bash', 'bash'],
  // omp may expose its native patch operation under this name.
  ['apply_patch', 'edit'],
]);

const DIAGNOSTIC_RE = /(?:this edit introduced (?:a )?syntax error|file\s+parsed\s+before[\s\S]{0,160}?no longer|(?:syntax|parse|parsing)\s+error|failed\s+to\s+parse|unexpected\s+(?:token|end)|invalid\s+syntax)/i;
const TARGET_FAILURE_RE = /(?:stale\s+(?:hash|tag|anchor)|hash(?:line)?\s+mismatch|(?:old_string|string to replace|target|anchor|search text)[^\n]{0,80}(?:not found|no longer matches|does not match|ambiguous)|could not find (?:the )?(?:exact |old )?text|anchors?[^\n]{0,160}never displayed)/i;
const BASH_FAILURE_RE = /(?:SyntaxError\b|\berror\s+TS\d+\b|failed\s+to\s+compile|compilation\s+failed|compile\s+failed|compiler\s+error)/i;
const NOOP_STATUS_RE = /^\s*(?:no[- ]op|no changes? (?:made|needed)|nothing to (?:change|do)|already up[- ]to[- ]date|unchanged|0 files? changed)\s*[.!]?\s*$/im;
const HASHLINE_HEADER_RE = /^\s*\[([^\]\n#]+)#[-\w]+\]\s*$/;
const APPLY_HEADER_RE = /^\s*\*\*\*\s+(?:Update|Add|Delete)\s+File:\s*(.+?)\s*$/;
const HASHLINE_RANGE_RE = /^\s*(?:PUT|CUT)\s+(?:\d+\.=\d+|\d+\*)\s*:?.*$/i;
const HASHLINE_BODY_RE = /^\+\s*(?:(?:PUT\s+(?:\d+\.=\d+|\d+\*)\s*:?)|(?:CUT(?:\s+(?:\d+\.=\d+|\d+\*))?)|(?:\*\*\*\s+(?:Begin|End)\s+Patch))\s*$/i;
const LITERAL_PATCH_RE = /^\s*(?:(?:PUT\s+(?:\d+\.=\d+|\d+\*)\s*:?)|(?:CUT(?:\s+(?:\d+\.=\d+|\d+\*))?)|(?:\*\*\*\s+(?:Begin|End)\s+Patch))\s*$/i;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function asText(value) {
  return typeof value === 'string' ? value : '';
}

function addPath(paths, value) {
  if (typeof value === 'string' && value.trim()) paths.add(value.trim());
}

function addKnownPaths(paths, value, depth = 0) {
  if (!isRecord(value) || depth > 3) return;
  for (const key of ['file_path', 'filePath', 'path', 'derivedPath']) addPath(paths, value[key]);
  for (const key of ['paths', 'derivedPaths']) {
    if (Array.isArray(value[key])) {
      for (const path of value[key]) addPath(paths, path);
    }
  }
  if (isRecord(value.derived)) addKnownPaths(paths, value.derived, depth + 1);
  if (Array.isArray(value.edits)) {
    for (const edit of value.edits) addKnownPaths(paths, edit, depth + 1);
  }
}

function extension(path) {
  const clean = path.trim().replace(/[?#].*$/, '').replace(/[\\/]$/, '');
  const match = /\.([A-Za-z0-9]+)$/.exec(clean);
  return match ? match[1].toLowerCase() : '';
}

function isCodePath(path) {
  return CODE_EXTENSIONS.has(extension(path));
}

function lines(value) {
  return asText(value).split(/\r?\n/);
}

function parseSections(text) {
  const source = asText(text);
  if (!source) return [];
  const rows = source.split(/\r?\n/);
  const sections = [];
  let current = null;
  for (const row of rows) {
    const hashHeader = HASHLINE_HEADER_RE.exec(row);
    const applyHeader = APPLY_HEADER_RE.exec(row);
    if (hashHeader || applyHeader) {
      if (current) sections.push(current);
      current = { path: (hashHeader ? hashHeader[1] : applyHeader[1]).trim(), body: [] };
      continue;
    }
    if (current) current.body.push(row);
  }
  if (current) sections.push(current);
  return sections;
}

function patchTexts(input) {
  return ['input', 'patch'].map((key) => input[key]).filter((value) => typeof value === 'string');
}

function codeSections(input) {
  const sections = patchTexts(input).flatMap(parseSections);
  if (sections.length) return sections.filter((section) => isCodePath(section.path));
  const paths = new Set();
  addKnownPaths(paths, input);
  return [...paths].filter(isCodePath).map((path) => ({ path, body: [] }));
}

function textForContent(input, kind) {
  if (kind === 'write') return [{ text: asText(input.content), patch: false }];
  const result = patchTexts(input).map((text) => ({ text, patch: true }));
  for (const change of [input, ...(Array.isArray(input.edits) ? input.edits : [])]) {
    if (!isRecord(change)) continue;
    const replacement = change.new_string ?? change.newString;
    if (typeof replacement === 'string') result.push({ text: replacement, patch: false });
  }
  return result;
}

function outputText(value, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return [];
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap((entry) => outputText(entry, depth + 1));
  if (!isRecord(value)) return [];
  const result = [];
  for (const key of ['text', 'content', 'output', 'message', 'error', 'stderr', 'stdout', 'details', 'tool_response', 'toolResponse']) {
    if (Object.prototype.hasOwnProperty.call(value, key)) result.push(...outputText(value[key], depth + 1));
  }
  return result;
}

function eventOutput(event) {
  const text = outputText(event.output);
  if (isRecord(event.output) && (event.output.isError === true || event.output.is_error === true)) text.push('__GUARD_ERROR__');
  return text.join('\n');
}

function failed(event) {
  const output = event.output;
  const outputError = isRecord(output) && typeof output.error === 'string' && output.error.trim().length > 0;
  return event.isError === true || outputError || (isRecord(output) && (output.isError === true || output.is_error === true));
}

function noOp(event) {
  const marked = (value, depth = 0) => {
    if (depth > 3 || !isRecord(value)) return false;
    if (value.noOp === true || value.noop === true || value.changed === false) return true;
    return ['details', 'output', 'tool_response', 'toolResponse'].some((key) => marked(value[key], depth + 1));
  };
  return NOOP_STATUS_RE.test(eventOutput(event)) || marked(event.output);
}

function explicitEditFailure(event) {
  const text = eventOutput(event);
  if (failed(event)) return DIAGNOSTIC_RE.test(text) || TARGET_FAILURE_RE.test(text);
  return /(?:^|\n)\s*(?:this edit introduced (?:a )?syntax error|(?:the )?file\s+parsed\s+before[^\n]{0,160}?no longer)/i.test(text);
}

function bashFailure(event) {
  return failed(event) && BASH_FAILURE_RE.test(eventOutput(event));
}

function structuralKind(line) {
  if (/^\s*return\b/.test(line)) return 'return';
  if (/^\s*(?:if|else(?:\s+if)?|switch|case|default|for|while|do|try|catch|finally|match)\b/.test(line)) return 'branch';
  if (/^\s*(?:throw|break|continue)\b/.test(line)) return 'control';
  if (/^\s*[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\s*\(/.test(line)) return 'call';
  return null;
}

function memberNames(text) {
  return [...text.matchAll(/(?:^|[,{;\n])\s*([A-Za-z_$][\w$]*)\??\s*(?::|(?=[,}]))/g)].map((match) => match[1]);
}

function structuralEntries(text) {
  const source = asText(text);
  const members = memberNames(source);
  return lines(source).flatMap((line) => {
    const kind = structuralKind(line);
    if (!kind) return [];
    const entry = { kind, identity: line.trim().replace(/\s+/g, ' ') };
    if (kind === 'call') entry.identity = /^([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\(/.exec(line)?.[1] ?? entry.identity;
    if (kind === 'return') {
      entry.members = members;
      entry.callee = /^\s*return\s+([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\(/.exec(line)?.[1] ?? null;
    }
    return [entry];
  });
}

function replacementPairs(input) {
  if (!isRecord(input)) return [];
  const pairs = [];
  const add = (value) => {
    if (!isRecord(value)) return;
    const oldValue = typeof value.old_string === 'string' ? value.old_string : value.oldString;
    const newValue = typeof value.new_string === 'string' ? value.new_string : value.newString;
    if (typeof oldValue === 'string' && typeof newValue === 'string') pairs.push({ old: oldValue, next: newValue });
  };
  add(input);
  if (Array.isArray(input.edits)) for (const edit of input.edits) add(edit);
  return pairs;
}

function entryMatches(oldEntry, nextEntry) {
  if (oldEntry.kind !== nextEntry.kind) return false;
  if (oldEntry.kind === 'call' || oldEntry.kind === 'branch' || oldEntry.kind === 'control') return oldEntry.identity === nextEntry.identity;
  if (oldEntry.kind === 'return') {
    if (oldEntry.callee && nextEntry.callee && oldEntry.callee !== nextEntry.callee) return false;
    if (oldEntry.members?.some((member) => !nextEntry.members.includes(member))) return false;
  }
  return true;
}

function hasPreservationRisk(input) {
  for (const { old, next } of replacementPairs(input)) {
    if (old === next || old.length === 0) continue;
    const nextMembers = new Set(memberNames(next));
    if (memberNames(old).some((member) => !nextMembers.has(member))) return true;
    const nextEntries = structuralEntries(next);
    const used = new Set();
    for (const oldEntry of structuralEntries(old)) {
      const index = nextEntries.findIndex((nextEntry, position) => !used.has(position) && entryMatches(oldEntry, nextEntry));
      if (index < 0) return true;
      used.add(index);
    }
  }
  return false;
}

function hasHashlineDisplacement(input) {
  return patchTexts(input).some((text) => {
    const sections = parseSections(text);
    const bodies = sections.length
      ? sections.filter((section) => isCodePath(section.path)).map((section) => section.body)
      : [lines(text)];
    return bodies.some((body) => body.some((line) => HASHLINE_RANGE_RE.test(line)));
  });
}

function hasContaminatedBody(input, kind) {
  return textForContent(input, kind).some(({ text, patch }) => {
    if (!patch) return lines(text).some((line) => LITERAL_PATCH_RE.test(line));
    const sections = parseSections(text);
    const bodies = sections.length
      ? sections.filter((section) => isCodePath(section.path)).map((section) => section.body)
      : [lines(text)];
    return bodies.some((body) => body.some((line) => HASHLINE_BODY_RE.test(line)));
  });
}

function validEvent(event) {
  return isRecord(event) && (event.phase === 'before' || event.phase === 'after') && typeof event.toolName === 'string' && isRecord(event.input);
}

function detectWarningsUnsafe(event) {
  if (!validEvent(event)) return [];
  const kind = TOOL_KINDS.get(event.toolName.toLowerCase());
  if (!kind) return [];
  const code = codeSections(event.input).length > 0;
  const warnings = [];
  if (event.phase === 'after') {
    if ((kind === 'edit' || kind === 'write') && explicitEditFailure(event)) warnings.push({ id: 'edit-syntax', message: MESSAGES['edit-syntax'] });
    if (kind === 'bash' && bashFailure(event)) warnings.push({ id: 'edit-syntax', message: MESSAGES['edit-syntax'] });
    if ((kind === 'edit' || kind === 'write') && code && !failed(event) && !noOp(event) && !explicitEditFailure(event)) {
      warnings.push({ id: 'contract-checkpoint', message: MESSAGES['contract-checkpoint'] });
    }
  }
  if (event.phase === 'before' && (kind === 'edit' || kind === 'write') && code) {
    if (kind === 'edit' && (hasPreservationRisk(event.input) || hasHashlineDisplacement(event.input))) warnings.push({ id: 'preservation', message: MESSAGES.preservation });
    if (hasContaminatedBody(event.input, kind)) warnings.push({ id: 'patch-contamination', message: MESSAGES['patch-contamination'] });
  }
  if (warnings.length > 1) {
    const order = ['edit-syntax', 'contract-checkpoint', 'preservation', 'patch-contamination'];
    warnings.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  }
  return warnings;
}

export function detectWarnings(event) {
  try {
    return detectWarningsUnsafe(event);
  } catch {
    return [];
  }
}
