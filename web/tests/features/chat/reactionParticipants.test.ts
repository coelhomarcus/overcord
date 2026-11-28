import { describe, expect, it } from 'vitest';
import { reactionParticipantName, reactionSummarySentence, summarizeReactionParticipants } from '@/features/chat/reactionParticipants';

describe('reaction participants', () => {
  it('words who reacted in Portuguese', () => {
    expect(reactionSummarySentence(['Ana'])).toBe('Ana reagiu');
    expect(reactionSummarySentence(['Ana', 'Bia', 'Caio'])).toBe('Ana, Bia e Caio reagiram');
    expect(reactionSummarySentence(['A', 'B', 'C', 'D'])).toBe('A, B, C e mais 1 pessoa reagiram');
    expect(summarizeReactionParticipants(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C e mais 2');
    expect(reactionParticipantName('me', undefined, 'me')).toBe('Você');
  });
});
