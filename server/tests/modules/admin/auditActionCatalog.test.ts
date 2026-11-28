import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

// Every action the server writes to the administration audit log needs a name in the admin site
// (admin/src/features/admin/auditActionNames.ts), or the audit page shows the bare code. This reads the `action:` of
// each recordAudit and recordAuditFailure call, and the `*_AUDIT_ACTION` constants some modules pass instead.

const SRC = path.resolve(import.meta.dirname, '../../../src');
// imported by a computed URL, so the server's compiler does not follow it into the admin package
const ACTION_NAMES = pathToFileURL(path.resolve(import.meta.dirname, '../../../../admin/src/features/admin/auditActionNames.ts')).href;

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
  it('names every action the server records in the admin site', async () => {
    const recorded = recordedActions();
    assert.ok(recorded.size > 30, 'the scan found the recorded actions');
    const { AUDIT_ACTION_NAMES: names } = (await import(ACTION_NAMES)) as { AUDIT_ACTION_NAMES: Record<string, string> };
    const missing = [...recorded].filter((action) => !names[action]).sort();
    assert.deepEqual(missing, [], 'the admin site has no name for these actions');
  });
});
