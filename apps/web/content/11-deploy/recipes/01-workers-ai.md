# Workers AI

The Workers AI binding runs models on Cloudflare's network from a handler: `event.runtime.env.AI.run(model, inputs)`. It needs the `cloudflare` preset and an `ai` entry in your wrangler config:

@include samples/wrangler-ai.jsonc

With that config, `hamur typegen` types `event.runtime.env.AI` as `HamurAi`, whose `run(model, inputs, options?)` returns `Promise<unknown>`: the shape of the result depends on the model, so you state it. The handler below does that with a small interface of its own, which also makes it compile without a wrangler config. `event.runtime.env` is where the binding lives on a Worker; on any other preset it has no `AI`, and the handler answers 501.

@include samples/server/cloudflare-ai.ts

Things to know:

- The input shape belongs to the model: this one takes `{ prompt }` and answers `{ response }`; a chat model takes `messages`, an embedding model `{ text }` and answers `{ data }`. The [Cloudflare model catalog](https://developers.cloudflare.com/workers-ai/models/) lists each.
- `hamur dev` does not call Cloudflare: bindings are local only (`remoteBindings: false`), so `env.AI` is absent in dev and the handler answers 501. Test a Workers AI handler on a deployed preview, or give dev a stand-in. See [Dev bindings](/deploy/platforms/dev-bindings).
- Workers AI is billed to your account on every call; a route that reaches `AI.run` needs the same guard as any paid endpoint, such as a [`rateLimit`](/sessions-and-security) rule.
- To send tokens as they are produced, see [An AI answer as a stream](/deploy/recipes/ai-stream).
