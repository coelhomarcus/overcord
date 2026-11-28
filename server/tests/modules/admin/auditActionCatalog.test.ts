import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

// Every action the server writes to the administration audit log needs a name in the admin site's catalog
// (`actions` in its locales), or the audit page shows the bare code. This reads the `action:` of each recordAudit
// and recordAuditFailure call, and the `*_AUDIT_ACTION` constants some modules pass instead.

const SRC = path.resolve(import.meta.dirname, '../../../src');
const LOCALES = path.resolve(import.meta.dirname, '../../../../admin/src/features/admin/locales');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(full) : entry.name.endsWith('.ts') ? [full] : [];
  });
}

function recordedActions(): Set<string> {
  const actions = new Set<string>();
  for (const file of sourceFiles(SRC)) {
    const text = fs.readFileSync(file, 'utf8');
    for (const match of text.matchAll(/const [A-Z_]+_AUDIT_ACTION = '([a-z_.]+)'/g)) actions.add(match[1]!);
    for (const call of text.matchAll(/recordAudit(?:Failure)?\(/g)) {
      const action = /action: ([^,}]+)/.exec(text.slice(call.index! + call[0].length, call.index! + call[0].length + 600));
      for (const literal of action?.[1]!.matchAll(/'([a-z_]+(?:\.[a-z_]+)+)'/g) ?? []) actions.add(literal[1]!);
    }
  }
  return actions;
}

describe('audit action catalog', () => {
  it('names every action the server records, in every language of the admin site', () => {
    const recorded = recordedActions();
    assert.ok(recorded.size > 30, 'the scan found the recorded actions');
    for (const file of fs.readdirSync(LOCALES).filter((name) => name.endsWith('.json'))) {
      const names = (JSON.parse(fs.readFileSync(path.join(LOCALES, file), 'utf8')) as { actions: Record<string, string> }).actions;
      const missing = [...recorded].filter((action) => !names[action]).sort();
      assert.deepEqual(missing, [], `${file} has no name for these actions`);
    }
  });
});
