# websocket-chat

A Hamur app on html (`@hamur/adapter-html`) with a chat in rooms over a WebSocket: `server/chat.ts` is one `defineHandler({ route, websocket })` that subscribes each peer to its room's topic and `publish`es every message to it. The guide is [Realtime](https://github.com/productdevbook/hamur/blob/main/apps/web/content/08.6-realtime.md).

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/websocket-chat).

| URL                                  | What                                                                                                                                         |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                  | the last 20 messages of the room, rendered on the server and escaped with `escapeHtml`; `?room=name` picks another room (`lobby` by default) |
| `ws://localhost:3000/api/chat/:room` | the socket; send `{ "name": "Ada", "text": "hi" }`, every peer of the room receives it                                                       |

A room is 1 to 32 characters of `a-z`, `0-9` and `-`; any other name is refused with `400` before the upgrade. A frame that is not JSON of `{ name, text }` (name up to 24 characters, text up to 500) is answered with `{ "error": ... }` and the socket stays open. The default origin check refuses a browser page of another origin with `403`. The page script `public/chat.js` writes messages with `textContent`. History lives in the memory of the process, so it needs one instance.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # production build into .output/
bun run preview  # serves .output/ on http://localhost:3000
```

Open `http://localhost:3000/?room=team` in two tabs and send a message.
