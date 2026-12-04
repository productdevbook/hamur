# An AI answer as a stream

A model writes its answer token by token. `createEventStream` sends each token to the browser as a server-sent event while the model is still writing, so the page shows the answer as it grows instead of after the last token. This recipe combines Workers AI, which streams when you pass `stream: true`, with the generator form of `createEventStream`.

@include samples/wrangler-ai.jsonc

With `stream: true`, `AI.run` resolves a `ReadableStream` of server-sent events: lines of `data: {"response":"<token>"}`, then `data: [DONE]`. The `tokens` generator reads that stream, splits it into lines and yields each token; the handler hands it to `createEventStream`:

@include samples/server/ai-stream.ts

- `createEventStream(event, source)` with a function returns the `Response` itself. Each value the generator yields is one event, and the next token is pulled only after the previous push resolved, so a slow reader slows the model's stream instead of filling a buffer. The end of the generator writes `event: end`.
- The `signal` is aborted when the client leaves. The generator stops and its `finally` cancels the model's stream, so an abandoned request stops reading.
- Server-sent events are streamed on `cloudflare`; the `streaming` level of the preset says whether a streamed answer reaches the client as it is written (see [Preset features](/deploy#preset-features)).

The browser side reads the events with `$fetch.stream`, which yields each event with its `event` name and its `text`:

@include samples/ai-stream-client.ts

An `EventSource` works as well for a `GET` route: listen for the `token` event and close the source on `end`. See [Server-sent events](/server#server-sent-events).
