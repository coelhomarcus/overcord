// The server emoji token of web/src/features/emoji/customEmojiText.ts, which the copy of the chat's
// message markup (features/messages/messageMarkup.ts) parses. Only the token: the admin draws no emoji.
// tests/features/messages/messageMarkup.test.ts fails when the two drift apart.

export const CUSTOM_EMOJI_TOKEN = '<(a?):([a-z0-9_]{2,32}):([0-9a-f]{32})>';
