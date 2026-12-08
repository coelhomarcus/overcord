# Webhooks

A webhook lets an outside system, such as a deploy, a monitor or a cron script, post into a server's text channel. The system sends an HTTP `POST` to the webhook URL, and the message appears for everyone who can see the channel, with the webhook's name and image and a **WEBHOOK** badge.

For an announcements-only channel, remove **Send Messages** from `@everyone` in that channel. People can still read and react, and only webhooks can post.

## 1. Create the webhook

You need the **Manage Webhooks** permission in the channel. The server owner and administrators have it.

1. Hover over the text channel and click the gear (**Edit Channel**).
2. Open **Integrations** and click **New Webhook**.
3. Give it a name, such as *Deploys*.

You can change its name and image later in the same tab, and old messages follow. A channel can have up to 10 webhooks.

## 2. Store the URL

Overcord shows the URL once, right after creating the webhook:

```
https://your-overcord/api/webhooks/<id>/<token>
```

**Copy it to a secret store now.** Anyone who has it can post as the webhook, and Overcord cannot show it again.

If it is lost or leaked, use **Generate new URL** on the webhook. The old URL stops working at once.

## 3. Send a message

```bash
curl -X POST "$OVERCORD_WEBHOOK_URL" \
  -H 'Content-Type: application/json' \
  -d '{"content": "Deploy finished ✅"}'
```

Response: `201 Created` with `{ "id": 123, "duplicate": false }`.

You can also keep the token out of the URL, which proxies and access logs often record:

```bash
curl -X POST "https://your-overcord/api/webhooks/$WEBHOOK_ID" \
  -H "Authorization: Bearer $WEBHOOK_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"content": "Backup finished"}'
```

## 4. Message format

The body is a JSON object with `Content-Type: application/json`. It needs `content`, `embeds` or both.

| Field | Type | Description |
| --- | --- | --- |
| `content` | string | Text, up to 2000 characters. Longer text is rejected, not cut. |
| `embeds` | list | Up to 5 [cards](#5-cards) |

`content` supports the chat's markdown: `**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, code blocks with a language, `> quotes`, lists and links (`<https://…>` skips the preview).

Mentions: `@username`, `<@&roleId>`, `@everyone` and `@here`. `@everyone`, `@here` and protected roles notify people only if the webhook's creator has the **Mention @everyone, @here and All Roles** permission in the channel. Otherwise they are plain text.

## 5. Cards

Cards have a colored bar, a title, fields and a footer. The format matches Discord's, so most Discord payloads work as they are.

```json
{
  "content": "New production deploy",
  "embeds": [
    {
      "title": "Deploy finished",
      "url": "https://ci.example.com/runs/42",
      "color": "green",
      "description": "Pipeline **main** passed all tests.",
      "fields": [
        { "name": "Version", "value": "1.4.2", "inline": true },
        { "name": "Environment", "value": "production", "inline": true },
        { "name": "Commit", "value": "`b13da04` feat: new screen" }
      ],
      "footer": "CI",
      "timestamp": "2026-10-28T18:45:00Z"
    }
  ]
}
```

| Field | Limit | Description |
| --- | --- | --- |
| `title` | 256 | Title. It links to `url` if given. |
| `url` | 2048 | An `http://` or `https://` link |
| `description` | 2000 | Body, with markdown |
| `color` | | `5763719`, `"#57F287"`, or `red`, `green`, `yellow`, `blue`, `orange`, `purple`, `gray` |
| `fields` | 10 | `{ "name", "value", "inline" }`: name up to 256, value up to 1024. Up to 3 `inline` fields share a row. |
| `footer` | 256 | A string, or `{ "text": "…" }` |
| `timestamp` | | ISO 8601, shown in the reader's time zone |

Each card needs a `title`, `description` or `fields`. `image`, `thumbnail` and `author` are ignored, so a card never makes the reader's browser load an address the sender chose. To share a picture, put its link in `content`.

## 6. Avoid duplicates

If your system retries, send an `Idempotency-Key` header that is unique to the event, such as the CI job ID:

```bash
curl -X POST "$OVERCORD_WEBHOOK_URL" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: deploy-42' \
  -d '{"content": "Deploy 42 finished"}'
```

A repeat with the same key creates nothing and answers `200` with `{ "id": 123, "duplicate": true }`. Keys apply per webhook and can be up to 128 visible characters without spaces.

## 7. Errors

Errors look like this:

```json
{ "error": { "code": "invalid_message", "message": "…" } }
```

The `message` says what to fix and may be in Portuguese, so branch on `code`.

| Status | `code` | Cause | Retry? |
| --- | --- | --- | --- |
| `400` | `invalid_message` | No `content` or `embeds`, or an invalid card | No |
| `400` | `message_too_long` | `content` over 2000 characters | No |
| `400` | `invalid_request` | Invalid `Idempotency-Key` | No |
| `400` | `invalid_json` | The body is not a JSON object | No |
| `401` | `invalid_webhook` | Wrong or replaced URL, webhook revoked, or server suspended | No |
| `413` | `FST_ERR_CTP_BODY_TOO_LARGE` | Body over 64 KB | No |
| `415` | `FST_ERR_CTP_INVALID_MEDIA_TYPE` | `Content-Type` is not `application/json` | No |
| `429` | `rate_limited` | Too many sends | After `Retry-After` seconds |
| `5xx` | | Server or network error | Yes, with an `Idempotency-Key` |

A `401` never says which part is wrong. If it appears suddenly, ask the channel's managers for a new URL.

## 8. Limits

| Limit | Value |
| --- | --- |
| Sends per webhook | 30 per minute |
| Sends per IP address | 120 per minute |
| Body size | 64 KB |
| Text | 2000 characters |
| Cards per message | 5 |
| Fields per card | 10 |
| Webhooks per channel | 10 |

To send many items, group them into one message with several fields or cards.

## 9. Security and common problems

- Keep the URL out of code and repositories, and prefer the `Authorization` header. Overcord stores only a hash of the token and never logs it.
- The instance's administrators can revoke a webhook or suspend the server, and sends then get `401`. After a revocation, generate a new URL. After a suspension, the same URL works again once the server is restored.
- **`400 invalid_json`:** check your shell quoting, for example with `echo "$BODY" | jq .`.
- **The message arrived twice:** send an [`Idempotency-Key`](#6-avoid-duplicates).
- **Nobody received it:** check that the people are in the server and can see the channel. People who were offline see it as unread.
