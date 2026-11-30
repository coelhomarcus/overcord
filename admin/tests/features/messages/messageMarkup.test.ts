import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CUSTOM_EMOJI_TOKEN } from '@/features/emoji/customEmojiText';
import { parseMessage } from '@/features/messages/messageMarkup';

const repo = path.resolve(__dirname, '../../../..');
const read = (file: string) => fs.readFileSync(path.join(repo, file), 'utf8');

// The official account's preview has to format a message exactly as the app will.
describe('message markup copy', () => {
  it('is the chat parser of the web app, unchanged', () => {
    expect(read('admin/src/features/messages/messageMarkup.ts')).toBe(read('web/src/features/chat/messageMarkup.ts'));
  });

  it('uses the same server emoji token as the web app', () => {
    expect(read('web/src/features/emoji/customEmojiText.ts')).toContain(`export const CUSTOM_EMOJI_TOKEN = '${CUSTOM_EMOJI_TOKEN}';`);
  });

  it('reads the formatting the composer offers', () => {
    expect(parseMessage('**Novidade!** veja\n- um\n- dois\n> citação')).toEqual([
      { type: 'paragraph', children: [{ type: 'bold', children: [{ type: 'text', text: 'Novidade!' }] }, { type: 'text', text: ' veja' }] },
      { type: 'list', ordered: false, items: [[{ type: 'text', text: 'um' }], [{ type: 'text', text: 'dois' }]] },
      { type: 'quote', children: [{ type: 'text', text: 'citação' }] },
    ]);
  });
});
