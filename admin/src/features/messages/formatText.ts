// The formatting buttons of a message field: each one rewrites the text around the selection with the
// chat's markup (features/messages/messageMarkup.ts) and says where the selection lands afterwards.

export interface TextEdit {
  value: string;
  start: number;
  end: number;
}

/** Wraps the selection in `marker` (`**`, `*`, `~~`, `||`, `` ` ``), or unwraps it when it already is.
 * With nothing selected it puts `placeholder` between the markers and selects it. */
export function wrapSelection(edit: TextEdit, marker: string, placeholder: string): TextEdit {
  const { value, start, end } = edit;
  const before = value.slice(0, start);
  const selected = value.slice(start, end);
  const after = value.slice(end);
  const size = marker.length;
  if (before.endsWith(marker) && after.startsWith(marker)) {
    return { value: before.slice(0, -size) + selected + after.slice(size), start: start - size, end: end - size };
  }
  if (selected.length > size * 2 && selected.startsWith(marker) && selected.endsWith(marker)) {
    const inner = selected.slice(size, -size);
    return { value: before + inner + after, start, end: start + inner.length };
  }
  const inner = selected || placeholder;
  return { value: before + marker + inner + marker + after, start: start + size, end: start + size + inner.length };
}

/** The whole lines the selection touches, from the start of its first line to the end of its last. */
function lineRange(value: string, start: number, end: number): [number, number] {
  const from = value.lastIndexOf('\n', start - 1) + 1;
  const next = value.indexOf('\n', end > start && value[end - 1] === '\n' ? end - 1 : end);
  return [from, next === -1 ? value.length : next];
}

const PREFIX: Record<'bullet' | 'number' | 'quote', { add: (index: number) => string; match: RegExp }> = {
  bullet: { add: () => '- ', match: /^\s*[-*] +/ },
  number: { add: (index) => `${index + 1}. `, match: /^\s*\d{1,3}[.)] +/ },
  quote: { add: () => '> ', match: /^> ?/ },
};

/** Starts every line the selection touches with a list mark or a quote, or takes it away when they
 * all already have it. The selection then covers those lines. */
export function prefixLines(edit: TextEdit, kind: keyof typeof PREFIX): TextEdit {
  const { value, start, end } = edit;
  const [from, to] = lineRange(value, start, end);
  const lines = value.slice(from, to).split('\n');
  const { add, match } = PREFIX[kind];
  const all = lines.every((line) => match.test(line));
  const next = all ? lines.map((line) => line.replace(match, '')) : lines.map((line, index) => add(index) + line.replace(PREFIX.bullet.match, '').replace(PREFIX.number.match, '').replace(PREFIX.quote.match, ''));
  const block = next.join('\n');
  return { value: value.slice(0, from) + block + value.slice(to), start: from, end: from + block.length };
}

/** A fenced code block around the selected lines, on lines of its own. */
export function fenceSelection(edit: TextEdit, placeholder: string): TextEdit {
  const { value, start, end } = edit;
  const selected = value.slice(start, end) || placeholder;
  const before = value.slice(0, start);
  const after = value.slice(end);
  const lead = before === '' || before.endsWith('\n') ? '' : '\n';
  const tail = after === '' || after.startsWith('\n') ? '' : '\n';
  const open = `${lead}\`\`\`\n`;
  return { value: `${before}${open}${selected}\n\`\`\`${tail}${after}`, start: start + open.length, end: start + open.length + selected.length };
}
