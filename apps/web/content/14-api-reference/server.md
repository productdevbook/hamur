# `hamur/server`

Code that runs on the server: the files `server/index.ts` makes reachable, and server plugins. Everything uses Web standards and runs on every preset, except where noted. The guides are [Server](/server), [Storage and cache](/storage-and-cache) and [Sessions and security](/sessions-and-security).

## Handlers and the event

### `fail`, `isActionFailure`, `ActionFailure`, `FormDataOptions`, `FileUpload`

The same functions as in `hamur/app`, for code under `server/`: `fail(status, data)` is a handler's failure with a 4xx status. `FormDataOptions` and `FileUpload` are the `form` option of `defineHandler` and the options of `readMultipart`. See [`hamur/app`](/api-reference/app).

### `defineHandler`, `Handler`, `HandlerOptions`, `HandlerMethod`, `BatchHandlerOptions`, `HandlerCache`, `HandlerPrerender`, `HandlerContext`, `HandlerInit`, `LiveHandlerOptions`, `LiveHandler`

Defines a handler: a typed function that pages call, that a URL can answer, and that a form posts to. It is `export const <name> = defineHandler({ … })` with the options written as an object literal, in any file under `server/`; `server/index.ts` exports it. A name in the chain that is not defined that way fails the build with `server/index.ts: export "y" is not defined with defineHandler`. See [Handlers](/handlers) for the guide.

| Option                |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `method`              | `"POST"` (default) or `"GET"`, written as a string. With a `route`, also `"PUT"`, `"PATCH"`, `"DELETE"`, `"HEAD"`, `"OPTIONS"` or `"QUERY"`, whose calls from the client still post; with `raw`, `"*"`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `route`               | a string literal such as `"/v1/posts/:id"`: the handler also answers that public URL, read at build with nothing imported. Input is the path, the query and the body merged; a name sent twice with two values answers 400                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `raw`                 | with `route`: a plain HTTP endpoint. The body stays unread on `event.request`, `input` is the path and the query, the value answers as a `raw` route's does, there is no client stub and no `_hamur/fn` endpoint                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `status`              | with `route`: the success status, an integer literal from 200 to 299                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `meta`                | a [`HandlerMeta`](#handlermeta-validationissue): with `route` the OpenAPI operation; on an [MCP tool](/mcp) `summary` is its title and `description` its description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `events`              | with `route`: a Standard Schema of one server-sent event's `data`; never run. It refuses `output` (`events cannot be used with output: a route has one success body`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `errors`              | `{ [status]: StandardSchema }`, the `data` of each error status the handler throws, for [`isHamurError(error, status, handler)`](/api-reference/app#ishamurerror); never run. A key outside 400 to 599 throws `errors key "200" must be a status from 400 to 599`, a value that is not a Standard Schema `errors[404] must be a Standard Schema`                                                                                                                                                                                                                                                                                                                                                                                   |
| `websocket`           | with `route`: the hooks and `origin` of a socket ([WebSockets](/server#websockets)); no `input`, `output`, `events`, `raw`, `status` or `handler`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `jsonRpc`             | with `route`: a [`JsonRpcOptions`](#jsonrpcoptions), a JSON-RPC 2.0 endpoint ([JSON-RPC](/realtime#json-rpc)); `POST` only, or with `websocket` a socket without `message`; no `handler`, `input`, `output`, `raw`, `status`, `events`, `cache`, `prerender` or `batch`                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `mcp`                 | with `route` and `experimental.mcp`: an [`McpEndpoint`](#mcpendpoint-mcpresource-mcppromptmessage-mcpcontent-mcpprotocolversions-toolannotations), an MCP endpoint ([MCP](/mcp)); `POST` only; no `handler`, `input`, `output`, `raw`, `status`, `events`, `cache`, `prerender`, `batch`, `live`, `jsonRpc` or `websocket`                                                                                                                                                                                                                                                                                                                                                                                                         |
| `input`               | a Standard Schema; issues answer 400 `Validation failed` with `data: { issues }`; on a route each issue is `{ in, path, message }`, with `in` the `params`, `query` or `body` its key came from. Without `input` the handler gets the decoded value as sent, whatever its parameter type says                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `output`              | a Standard Schema, run on the value the handler returns on every call: in process, over the endpoint and during SSR. What the schema returns is what leaves, so a schema that strips keys strips them, and `O` is the schema's type. A refusal answers a masked 500 and logs `todo.ts#addTodo returned a value its output schema refuses: <message> at <path>`; it is never a 400. A `Response`, `Blob`, stream, redirect or `fail()` skips it                                                                                                                                                                                                                                                                                     |
| `middleware`          | a list of [`defineMiddleware`](#definemiddleware-functionmiddleware) results, after the `handlerMiddleware` of the doors that list it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `cache`               | a `HandlerCache`, `method: "GET"` only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `prerender`           | `true` or `{ inputs }`, `method: "GET"` only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `batch`               | `true`, `POST` only; `handler` takes the array of inputs and returns one result per input                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `live`                | `true`: a [live handler](/handlers#live-handlers). `handler` is an `async function*`, the method is `GET`, and each value it yields replaces the last one every reader of the same input sees; the call returns a [`LiveQuery`](/api-reference/app#livequery). It refuses another method (`live needs method "GET"`), a handler that is no async generator (`live needs handler to be an async generator function (async function*)`) and `route`, `raw`, `websocket`, `jsonRpc`, `batch`, `cache`, `prerender`, `output` and `form` (`live cannot be used with route, raw, websocket, jsonRpc, batch, cache, prerender, output or form: a live handler answers its own stream`); its `timeout` bounds the time to the first value |
| `form`                | a `FormDataOptions`: the body limit, `maxFileSize`, `maxFiles` and `onFile` of a form or multipart body for this handler, at the endpoint and on a form post to a page; without it the limit is the request's (a `bodyLimit` route rule, else `server.maxBodySize`) and 10 files                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `timeout`             | seconds, above 0 and at most 86400 (else `timeout must be a number of seconds above 0 and at most 86400`): when the request calls this handler (the endpoint, its `route`, a form post), `ctx.signal` aborts after that long and the answer is 504 `Gateway Timeout`, whether or not the handler stops; a body still streaming then is errored and closed. It wins over a `timeout` route rule. Called in process, the handler runs under the request's deadline                                                                                                                                                                                                                                                                   |
| `authorize`           | `{ action, resource, context?, denyStatus? }`: the [authorization check](#authorize-can-caneach-explain-authzexplanation-handlerauthorize) that runs before `handler`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `handler(input, ctx)` | the function; may be async, or an async generator or return a `ReadableStream` for a stream                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

```ts
function defineHandler<I, O, M>(options: { method?: HandlerMethod; route?: string; input?: StandardSchemaV1<unknown, I>; output?: StandardSchemaV1<unknown, O>; middleware?: M; handler(input: I, ctx: HandlerContext<context of M>): O | Promise<O> }): Handler<I, Serialized<Awaited<O>>>   // a stream: AsyncIterable<Serialized<item>>; a Blob or Response as it is

interface Handler<I, O, Sent = unknown, Returned = unknown, Errors = {}> {      // Sent: what a route caller sends, the input schema's input type (RouteInput); Returned: the handler's return type, which FetchData reads; Errors: the errors option, which isHamurError reads
  (input: I, init?: HandlerInit): Promise<O>;   // input is optional when I accepts undefined
  readonly id: string;
  readonly url: string;                                 // <baseURL>_hamur/fn/<id>
  readonly method: "GET" | "POST";
  readonly label?: string;                              // todos.ts#addTodo
}
interface HandlerInit { signal?: AbortSignal; headers?: HeadersInit; event?: HamurEvent }
interface HandlerContext<C> { event: HamurEvent; signal: AbortSignal; context: C; clientContext: Record<string, unknown> }   // signal: the request's, aborted also at its timeout
type HandlerMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS" | "QUERY" | "*"
interface HandlerCache extends CacheOptions<[input: unknown, event: HamurEvent]> { swr?: boolean; varies?: string[]; allowQuery?: true | string[]; allowCookies?: string[] }   // GET only
interface HandlerPrerender<I> { inputs?: () => I[] | Promise<I[]> }                                                    // GET only

// live: true; the call returns the LiveQuery shared by every call with this input; as a Handler<I, T> it is what useAsyncData reads
function defineHandler<I, Y, M>(options: { live: true; method?: "GET"; input?: StandardSchemaV1<unknown, I>; middleware?: M; timeout?: number; handler(input: I, ctx): AsyncGenerator<Y> }): LiveHandler<I, Serialized<Y>>
type LiveHandler<I, T> = ((input: I, init?: HandlerInit) => LiveQuery<T>) & Handler<I, T>

// batch: true; the stub stays (input: I) => Promise<Serialized<O>>
function defineHandler<I, O, M>(options: { method?: "POST"; input?: StandardSchemaV1<unknown, I>; middleware?: M; batch: true; handler(inputs: I[], ctx): O[] | Promise<O[]> }): Handler<I, Serialized<Awaited<O>>>
```

`cache` (with `method: "GET"` only, else the build fails with `export "y": cache needs method "GET"`) caches the answer in the `cache:functions` storage (`cache` when it is not mounted), keyed by the host, the id, the serialized input, the `varies` header values and the `x-hamur-context` header, and answers `cache-control: public, max-age=<maxAge>` (`private` when `varies` names `cookie` or `authorization`; plus `, stale-while-revalidate=<staleMaxAge, else 31536000>` with `swr: true`, and `, stale-if-error=<n>` with `staleIfError`) and `vary: x-hamur-context[, <varies>]` before the names the answer already varies on (`Origin` under a `cors` rule). No entry holds a `set-cookie`: a cookie server middleware or a session sets for one visitor goes out on that visitor's answer, which is then `private, no-store`. The middleware and the handler then run on a request that carries no cookie, `authorization` or other header unless `varies` names it, with an empty `event.context`, so the cached answer is the anonymous one; an answer that sets a cookie, fails, is not 2xx or is a 206, has `no-store`, `no-cache` or `private` in its `cache-control`, names a header in `Vary` that `varies` does not list, or is a stream, file, `Response` or redirect is not stored and keeps its own headers. `cache` takes `maxAge`, `swr`, `staleMaxAge`, `staleIfError`, `base`, `maxResolveTime`, `varies`, `getMaxAge`, `shouldBypassCache` and `shouldInvalidateCache` as `defineCachedFunction` does, except that `swr` defaults to `false` and the two hooks get `(input, event)`, `event` being the real request. `getKey(input, event)` replaces the serialized input in the key: `input` is what was sent, unvalidated, and `event` is the cache fork, so an unlisted header is not on it. `raw` refuses `cache` (`raw cannot be used with cache: a raw answer is not stored`). A GET handler must not change state. `prerender: true | { inputs }` (with `method: "GET"` only, else `export "y": prerender needs method "GET"`) makes the static preset's build write the answer of every call the prerendered pages made, and of each input `inputs()` returns, to `_hamur/fn/<id>/<16 hex of SHA-256 over the serialized input>.json`; under that preset the stub reads the file and never posts, and an input with no file rejects with a `HamurError` 404. An input whose answer is an error or a redirect is skipped with a warning and gets no file. On a server preset the handler is a cached GET whose `cache` defaults to `{ maxAge: 31536000 }` with the build id in its key. `batch: true` (POST only) collects the stub's calls made in one macrotask into one request with `x-hamur-batch: <n>` (at most 100 inputs; more go in further requests): each call runs the middleware and the validation for its own input, and the inputs that pass reach one handler call, which returns one result per input in order (another length fails those calls with 500). A call refused by middleware or validation fails alone; the body limit applies to the whole request. `batch` refuses a `route` (`route cannot be used with batch: a route answers one call`).

`defineHandler` throws a `TypeError` for a combination it cannot run: `status needs route`, `events needs route`, `status must be an integer from 200 to 299`, `batch needs method "POST"`, `middleware[0] of a server function must be defineMiddleware(…)`, and the others the options table implies. The build reports the same messages with the file and the export before them.

Import it from `#server`. In the client build the import is a stub that posts the input, serialized as payloads are (a `File`, `Blob` or `FormData` inside it goes as a multipart part), to `<baseURL>_hamur/fn/<id>` (a GET handler sends `?input=`); it resolves to the handler's value, rejects with a `HamurError` carrying the status for an error (anything but a thrown `HamurError` is masked to 500 outside dev), and follows a returned or thrown `redirect()` with `navigateTo` and rejects with it. On the server the import is the function itself: `addTodo(input, { event })` validates and runs the handler in process, without HTTP; without `event` it runs on the request of `useEvent()`, and with no request running it throws `TypeError: todos.ts#addTodo called on the server outside a request; pass { event }`. The id is 16 hex of SHA-256 over `#server#<name>`, `<name>` being the name `server/index.ts` exports it under, and it is in the client bundle: every handler is a public endpoint, so authorize inside it. A handler that returns an async iterable (an `async function*`) or a `ReadableStream` answers server-sent events, one per value; the stub resolves to an `AsyncIterable` of the values, and leaving the `for await` loop or aborting `init.signal` cancels the request and calls the iterator's `return()` (a generator's `finally` runs at its next `yield`, so pass `ctx.signal` to a long wait). A throw mid-stream rejects the loop with the masked error. A returned `File` or `Blob` arrives as one, with its bytes and type. A returned `Response` goes out as it is (status, headers, body, `set-cookie`) plus the headers the handler wrote on its event, which the `Response`'s own win over, and `x-hamur-fn: response`, and the stub resolves to it. A handler that returns or throws `fail(status, data)` answers that status with `x-hamur-fn: failure`, and its stub resolves to the `ActionFailure`; with `output` the handler may still return it, and the caller's type is the schema's type or the failure. A call's body is limited by `server.maxBodySize` or the handler's `form`, then 413; a POST whose content type is not a form, multipart or JSON answers 415; the origin check applies. An id the server does not know answers 404; asked by a client of another build (`x-hamur-build` names another build id, blank counts as absent, `hamur dev` never) it answers 409 `{"reload":true}` with `x-hamur-fn: reload`, and the stub reloads the page once through `reloadApp()`, or rejects with a `HamurError` 409 `The app was updated; reload the page` when the reload stamp refuses. Every answer of the endpoint carries the server's `x-hamur-build`. A form post to the page with `?_fn=<id>` (what `Form action={fn}` renders) runs the handler with the form decoded by `formToObject` and renders the page with the result; see [Forms and login](/forms-and-login#without-javascript).

```ts
// server/todos.ts
export const addTodo = defineHandler({
  input: v.object({ title: v.string() }),
  async handler({ title }, { event }) {
    await requireUser(event)
    return db.todos.add(title)
  },
})
```

### `RouteParams`, `JsonSafe`, `JsonSerialized`, `NotSerializable`

Types of a handler with `route`. `RouteParams<R>` is the union of the parameter names of the literal route `R`, and `never` for a route with none: `RouteParams<"/v1/:org/posts/:id?">` is `"org" | "id"`. `JsonSafe<T>` is `T` when a route's JSON answer carries it, else a type holding the message.

```ts
type RouteParams<R extends string> = /* parameter names, or never */;
type JsonSafe<T> = /* T, or a message */;
type JsonSerialized<T> = /* T as a route's JSON answer holds it */;
interface NotSerializable<Message extends string> { readonly refused: Message }
```

`defineHandler` returns such a message, which cannot be called, when a route parameter is missing from `input` or from the handler's input type, and when the handler of a non-`raw` route returns a value JSON cannot carry: `Map`, `Set`, `RegExp`, `Error`, a binary view, a `bigint`, a `symbol`, a function (so a class with methods), or `undefined` as an array item. The call then fails `tsc`, with the message in the error:

```
Type 'RefusedHandler<"route \"/v1/posts/:id\" has parameter \"id\", which input does not declare">' has no call signatures.
```

A value with `toJSON` (`Date`, `URL`), a `Response`, a `Blob`, a redirect and a stream of safe chunks pass. A class with fields only looks like a plain object to the types; the run-time check refuses it.

`JsonSerialized<T>` is the data `$fetch` gives for a non-`raw` route whose handler returns `T`, and `NotSerializable` the type of a value no wire carries; both are described with [`Serialized`](/api-reference/app#serialized-jsonserialized-notserializable-hamurtransported) in `hamur/app`.

### `defineMiddleware`, `FunctionMiddleware`

Defines a middleware; also exported from `hamur/app`. It takes a function, which is the `server` part, or an object with a `server` part, a `client` part, or both. It has three seats: the `middleware` list of a handler, the `handlerMiddleware` list of `defineServer` (around every handler of that door, before the handler's own list), and the `middleware` list of `defineServer`, which runs around every request. `server` parts run on the server, in list order: `next({ context })` merges `context` into the context (shallow) and resolves to the result of the rest of the chain; returning without calling `next` answers with that value; returning nothing continues; a throw is the error of the call or the request. A handler reads the merged context as `ctx.context`, typed from its list. `client` parts run in the browser stub, in the same order, before the request: `next({ headers })` adds request headers, and `next({ sendContext })` merges values sent as the `x-hamur-context` header (at most 4096 bytes encoded, else the stub throws `TypeError: sendContext of todos.ts#addTodo is larger than 4096 bytes`) that the handler reads as `ctx.clientContext`. The caller writes `clientContext`, so it is untrusted: never put identity there. A call made on the server runs no client part and gets `{}`.

```ts
function defineMiddleware<In = {}, Out = {}>(
  definition: FunctionMiddleware<In, Out> | ServerStep<In, Out>,
): FunctionMiddleware<In, Out>

type ServerStep<In, Out> = (args: {
  input: unknown
  context: In
  event: HamurEvent
  next(options?: { context?: Out }): Promise<unknown>
}) => unknown // undefined without next continues; a value answers
interface FunctionMiddleware<In = {}, Out = {}> {
  server?: ServerStep<In, Out>
  client?(args: {
    input: unknown
    context: Record<string, unknown>
    next(options?: { headers?: HeadersInit; sendContext?: Record<string, unknown> }): Promise<unknown>
  }): Promise<unknown>
}
```

In a handler's call `input` is the input as sent and `context` the context so far. In the `middleware` list of `defineServer`, `input` is `undefined` and `context` is `event.context`, so `next({ context })` sets keys on `event.context`; code after `await next()` sees the answer and can set `event.response.headers`, and a returned `Response` replaces it. An entry may be `{ route, handler }` to run under one path. A request step has no `client` part: `defineServer` refuses one in `middleware` (`middleware[0] has a client part, which a request list never runs; list it in handlerMiddleware`).

The client build drops each `server` part, and the imports only it used. A middleware with a `client` part is declared where the client may import it, importing `defineMiddleware` from `hamur/app`: a file that holds only imports and `export const <name> = defineMiddleware(…)`. A middleware declared in the handler's own file fails the build.

@include samples/forms/server/guards/auth.ts

@include samples/server/locale-middleware.ts

### `getCallContext`

Which handler the current request calls, accounting for rewrites and the `Accept` header, so a request middleware can refuse one. `name` is the handler's name, the name `server/index.ts` exports it under (`removeTodo`); `calledFrom` is `"form"` for a document POST to a page with `?_fn=<id>`, `"route"` for a request to a handler's `route`, and `"fetch"` for the stub's call. Any other request gets `undefined`.

```ts
function getCallContext(event: HamurEvent): { name: string; calledFrom: "fetch" | "form" | "route" } | undefined
```

@include samples/forms/server/guards/remove.ts

### `refresh`

Primes a read from inside a mutation. After the mutation's handler ends with a value, the `GET` handler `fn` runs in process with `input`, its middleware and validation included, and the answer carries the result. The client's next call of `fn` with that input, from a read, `useAsyncData` or plain code, takes the value and sends nothing. Each value is used once, and the next navigation drops what is left. An answer with reads is `cache-control: private, no-store`. A read that throws adds nothing and is reported; one that ends in a redirect, a `fail()` or a body that is not a value adds nothing. A `fail()`, a throw or a redirect from the mutation runs no read, and neither does a no-JS form post, whose render is the read. A handler that is not `GET` throws `TypeError: refresh() takes a GET handler; <label> is POST`.

```ts
function refresh<I>(event: HamurEvent, fn: Handler<I, unknown>, input?: I): Promise<void>
```

```ts
// server/posts.ts
export const renamePost = defineHandler({
  async handler({ id, title }: { id: string; title: string }, { event }) {
    await db.posts.rename(id, title)
    await refresh(event, getPost, { id })
  },
})
```

### `fromWebHandler`

Makes a handler body from an app of the Web `fetch` shape: a Hono app, a Workers module, any object with `fetch(request, env, ctx)`, or that function. The returned function takes the event, cuts `base` from the URL path, and calls `fetch` (on its app) with a new `Request` that keeps the method, the headers, the query and the body, streamed under the event's body limit, with `event.runtime.env` and `{ waitUntil }`. Its `Response` is the answer. `base` is a path below `app.baseURL`; without it, the request path minus the segments of the route's catch-all param, so `/api/hono/hello` under `/api/hono/**:path` reaches the app as `/hello`. On a route without a catch-all, a call without `base` throws `fromWebHandler without base needs a catch-all route such as "/api/hono/**:path"; /api/x matched a route without one, so pass { base }`. A path outside `base` is passed unchanged. A `content-length` above the limit throws a 413 before `fetch` runs. A first argument without `fetch` throws `fromWebHandler needs a fetch function (request, env, ctx) => Response or an app with one (got object)`; a `base` without a leading slash throws `fromWebHandler base must be a path that starts with "/" (got "api")`. See [Mount a fetch app](/server#mount-a-fetch-app).

```ts
function fromWebHandler(
  app: { fetch: Fetch } | Fetch,
  options?: { base?: string },
): (event: HamurEvent) => Promise<Response>
// Fetch: (request: Request, env: HamurEvent["runtime"]["env"], ctx: { waitUntil(promise: Promise<unknown>): void }) => Response | Promise<Response>
```

@include samples/server/web-handler.ts

### `fromNodeHandler`

Makes a handler body from an Express or Connect handler `(req, res, next)`. The returned function takes the event and runs the handler on an `IncomingMessage`-shaped `req` (`method`, `url` with the query, lower-case `headers`, `httpVersion`, `socket.remoteAddress`, the body streamed under the event's body limit) and a `ServerResponse`-shaped `res` (`statusCode`, `statusMessage`, `setHeader`, `getHeader`, `removeHeader`, `hasHeader`, `writeHead`, `write`, `end`, `headersSent`, `flushHeaders`, the `finish` and `close` events). Its `Response` resolves at the first `write`, `flushHeaders` or `end`, and later writes are its body, in order. `next()` makes the function resolve with `undefined`, and the route's step goes on to the pages and the 404; `next(error)` and a handler that throws or rejects fail the request with that error. A `content-length` above the limit throws a 413 before the handler runs. A non-function throws `fromNodeHandler needs a function (req, res, next) (got object)`. Only the `bun` and `node` presets run it; on a browser-target preset the build fails `fromNodeHandler in server/x.ts#legacy needs a node or bun preset; the "cloudflare" preset has no node:http`. See [Run an Express or Connect handler](/api-reference/server-details#run-an-express-or-connect-handler).

```ts
function fromNodeHandler(
  handler: (req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void) => unknown,
): (event: HamurEvent) => Promise<Response | undefined>
```

@include samples/server/node-handler.ts

### `HandlerMeta`, `ValidationIssue`

`HandlerMeta` holds the OpenAPI fields of a handler route's operation: `summary`, `description`, `tags`, `operationId`, `deprecated`, `security`, `externalDocs`, `x-*` keys, `requestBody` (replaces the generated one), `responses` (merged over the defaults by status) and `hidden` (left out of the document).

```ts
interface HandlerMeta {
  summary?: string
  description?: string
  tags?: string[]
  operationId?: string
  deprecated?: boolean
  hidden?: boolean
  security?: Array<Record<string, string[]>>
  externalDocs?: { url: string; description?: string }
  requestBody?: Record<string, unknown>
  responses?: Record<string, Record<string, unknown>>
  [extension: `x-${string}`]: unknown
}
```

`ValidationIssue` is one entry of `data.issues` in the 400 answer of a route: `{ in: "params" | "query" | "headers" | "body"; path: (string | number)[]; message: string }`.

### `StandardSchemaV1`, `StandardJSONSchemaV1`, `StandardTypedV1`

The [Standard Schema](https://standardschema.dev) interfaces (spec 1.1.0), as types. Any validator whose schemas implement them works in `schema`: Hamur calls `~standard.validate` for validation and `~standard.jsonSchema` for the document. A schema without `jsonSchema` still validates and is documented as `{}`.

### `std`

The schema builder of [Schemas with std](/std): `std.object`, `std.string`, `std.number`, `std.integer`, `std.boolean`, `std.literal`, `std.enum`, `std.array`, `std.optional` and `std.nullable`. Each returns a Standard Schema that is also a Standard JSON Schema; `coerce: true` on `number`, `integer`, `boolean` and `array` accepts form and query strings.

```ts
const input = std.object({ title: std.string({ min: 1, max: 200 }), done: std.optional(std.boolean()) })
// StandardSchemaV1.InferOutput<typeof input>: { title: string; done?: boolean | undefined }
```

### `getOpenAPIDocument`, `GetOpenAPIDocumentOptions`, `OpenAPIDocument`, `OpenAPIConfig`

Builds the OpenAPI 3.2 document of a list of server routes, as the server serves it when `server.openapi` is on. Each call builds a fresh document; route modules are loaded once.

```ts
function getOpenAPIDocument(options: GetOpenAPIDocumentOptions): Promise<OpenAPIDocument>
interface GetOpenAPIDocumentOptions {
  routes: LazyServerRoute[]
  baseURL?: string
  config?: OpenAPIConfig
}
interface OpenAPIConfig {
  path?: string
  ui?: false | "scalar" | "swagger" | { provider: "scalar" | "swagger"; path?: string }
  prerender?: boolean
  info?: { title: string; version: string; summary?: string; description?: string }
  servers?: Array<{ url: string; description?: string }>
  [key: string]: unknown
}
```

`path` is where the server answers, `/_hamur/openapi.json` by default. The other keys are merged over the document root: `info` and `components` key by key, `tags` by name, anything else replaced. `openapi`, `paths` and `jsonSchemaDialect` cannot be set.

`ui` (default `false`) serves an API reference page at `/_hamur/api-docs`, or at `ui.path`, below `app.baseURL`; it loads Scalar or Swagger UI from jsDelivr by exact version with `integrity`, and only that page answers a `Content-Security-Policy` that allows `https://cdn.jsdelivr.net` with the page's nonce. `prerender` (default `false`) writes the document to `.output/public<baseURL>_hamur/openapi.json` at build. Neither key reaches the document. See [Serve an API reference page](/api-reference/server-details#serve-an-api-reference-page).

### `HamurEvent`, `HamurEventContext`, `HamurRuntimeEnv`

The request, as every handler sees it.

| Field                | Type                                                                                                                                                                                        |                                                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `request`            | `Request`                                                                                                                                                                                   |                                                                                                                                                                                                              |
| `url`                | `URL`                                                                                                                                                                                       |                                                                                                                                                                                                              |
| `method`             | `string`                                                                                                                                                                                    |                                                                                                                                                                                                              |
| `params`             | `Record<string, string \| string[]>`                                                                                                                                                        | route params                                                                                                                                                                                                 |
| `context`            | `HamurEventContext & Record<string, unknown>`                                                                                                                                               | shared by middleware and the handler                                                                                                                                                                         |
| `response`           | `{ status; statusText?; headers: Headers }`                                                                                                                                                 | merged into the response you return                                                                                                                                                                          |
| `waitUntil(promise)` | `void`                                                                                                                                                                                      | keeps the work alive after the response on platforms that need it                                                                                                                                            |
| `runtime`            | `{ name: string; env?: Record<string, unknown>; ctx?: { waitUntil(promise: Promise<unknown>): void; passThroughOnException?(): void }; caches?: { open(name: string): Promise<unknown> } }` | the preset's name and its platform bindings; on cloudflare also the call's `ExecutionContext` and `globalThis.caches`, and in `hamur dev` the same three from `wrangler` when `cloudflare.devBindings` is on |
| `log`                | `Logger`                                                                                                                                                                                    | the server logger bound with the request id, made on first read                                                                                                                                              |

`url`, `params`, `context`, `response` with its `headers`, `waitUntil` and `log` are made at their first read, so a handler that reads none of them pays for none, and each is the same at every read. Read them, assign them (all but `log`) and destructure them as any property: `const { url, waitUntil } = event` works. On Node, the first read of `event.request` can create the Web `Request` for a GET or HEAD. On every preset, `request` is an accessor on the prototype. You can read, destructure or replace it. Only `method` and `runtime` appear in `{ ...event }`, `Object.keys(event)` and `JSON.stringify(event)`. A `Proxy` or an `Object.create` of an event cannot read the other fields. Pass the event itself, or an object of the fields you need. `event.response` is not spread either: `{ ...event.response }` has no `headers`.

Put what a request shares on `event.context`, not on the event itself: code may run on an event of its own with the same `context`, and does not see a property added to the event.

`event.url` is the URL the request came with, also when a middleware put another `Request` on `event.request` before the first read. After a rewrite it is the target's.

@include samples/server/locale-middleware.ts

@include samples/api/server-event.ts

`HamurEventContext` and `HamurRuntimeEnv` are interfaces an app or module augments, so `event.context.user` and `event.runtime.env.DB` have a type in every handler, in the event a cached handler's `getKey` receives, in a WebSocket peer's `context` and in a GraphQL resolver's `context.event`. `HamurEventContext` declares `nonce?: string` itself (the CSP nonce), `basicAuth?: { username: string }`, `htmlLimitedBot?: true` (the `user-agent` matched `app.htmlLimitedBots`) and `cacheVariant?: string`: a non-empty value is one more part of every route-rule and handler cache key, the one context key the event a cache renders on keeps, and makes the answer `Cache-Control: private` instead of a rule's CDN header (`@hamur/i18n` sets `locale:<code>` under `no_prefix`). Other keys stay `unknown`. While `HamurRuntimeEnv` has no member, `event.runtime.env` is optional and `Record<string, unknown>`; once it has one, `env` is `HamurRuntimeEnv`, always present, and a name it lacks is a type error. On the cloudflare preset `hamur typegen` and `hamur build` write `.hamur/types/cloudflare.d.ts`, which augments `HamurRuntimeEnv` with one property per binding of the app's `wrangler.json`, `.jsonc` or `.toml` (the `cloudflare.env` environment): `kv_namespaces`, `d1_databases`, `r2_buckets`, `durable_objects` and the classes of `exports`, `queues.producers`, `services`, `vars`, `ai`, `vectorize` and `hyperdrive`. The binding types are structural interfaces written into that file, with no `@cloudflare/workers-types` import; a binding kind Hamur does not type is `unknown`, with one typegen warning naming the kind.

```ts
interface HamurEventContext {
  nonce?: string
  basicAuth?: { username: string }
  htmlLimitedBot?: true
  cacheVariant?: string
}
interface HamurRuntimeEnv {}

declare module "hamur/server" {
  interface HamurEventContext {
    user?: { id: string }
  }
  interface HamurRuntimeEnv {
    DB: { prepare(q: string): unknown }
  }
}
```

### `defineServer`, `ServerDefinition`, `RoutedMiddleware`

The default export of `server/index.ts`: what the server is made of. The file holds only imports, re-exports and this call. `plugins` run once at start, in order. `middleware` runs around every request, in order; `{ route, handler }` runs only under `route`. `handlerMiddleware` runs around every handler this file exports, on every call. Each list of a layer runs before the app's, and a handler a door re-exports runs that door's list outside its owner's. `exports` names classes that `.output/server/index.mjs` exports by name, such as a Durable Object class on Cloudflare ([Deploy](/deploy/presets/cloudflare#durable-objects)); the server never imports them itself. `fetch` replaces the default pipeline of every request with your own, usually composed with `hamur/pipeline` (below); the last door in run order that sets it wins, the app's over a layer's. `error` and `render` take a `defineErrorHandler` and a `defineRenderHandler` (below); a value that is not a function fails with `error of server/index.ts must be a function from defineErrorHandler (got object)`.

```ts
function defineServer(definition: ServerDefinition): ServerDefinition

interface ServerDefinition {
  plugins?: ServerPlugin[]
  middleware?: Array<FunctionMiddleware | RoutedMiddleware>
  handlerMiddleware?: FunctionMiddleware[] // each an imported name: the client build reads this list
  exports?: Record<string, unknown> // { Counter }: imported names, read by the build
  fetch?: (request: Request, ctx: PipelineContext) => Response | Promise<Response>
  error?: ErrorHandler // defineErrorHandler(…)
  render?: RenderHandler // defineRenderHandler(…)
}
interface RoutedMiddleware {
  route: string
  handler: FunctionMiddleware
}
```

One middleware object works in both lists. A step returning `undefined` without calling `next` continues, a value answers, a throw is the error, and a thrown or returned `redirect()` answers the redirect. A `client` part in `middleware` fails: a request list never runs one.

### `defineErrorHandler`, `ErrorHandler`

The `error` of `defineServer`: what an error answer becomes. It runs for every error the server answers, after the `error` hooks, and not for the endpoints under `/_hamur/` or an error no answer carries. `error` is the raw value; `masked` is what the client gets under the masking rules. `undefined` keeps the answer, a `Response` replaces it, and `next(error?)` returns the next door's answer, Hamur's own after the last, for the given error or the original; a second call rejects with `next() was called twice`. The doors run the app's first, then each layer's by priority, then each module's. A throw, or a return that is neither a `Response` nor `undefined`, is logged once with phase `"hook"` and gives the next answer. See [Errors](/errors#changing-the-error-answer).

```ts
function defineErrorHandler(handler: ErrorHandler): ErrorHandler

type ErrorHandler = (
  error: unknown,
  event: HamurEvent,
  ctx: { masked: { status: number; message: string }; next(error?: unknown): Promise<Response> },
) => Response | undefined | Promise<Response | undefined>
```

### `defineRenderHandler`, `RenderHandler`

The `render` of `defineServer`: what wraps every page answer, the error page included, never a handler route. `render()` returns the next door's answer, Hamur's page after the last, once per request; a second call rejects with `render() was called twice`. A handler that does not call it answers alone. What the page throws inside `render()` stays the page's error. The doors chain as for `defineErrorHandler`, and a throw or a return that is not a `Response` is logged once with phase `"hook"` and gives the next answer.

```ts
function defineRenderHandler(handler: RenderHandler): RenderHandler

type RenderHandler = (event: HamurEvent, ctx: { render(): Promise<Response> }) => Response | Promise<Response>
```

### `definePlugin`, `ServerPlugin`, `HamurServer`, `ServerHooks`, `ErrorContext`, `ErrorPhase`

A server plugin in the `plugins` list of `defineServer` runs once when the server starts and receives `{ hooks, runtimeConfig, log, addLogSink, addSpanExporter, addMetricExporter }`.

```ts
function definePlugin(plugin: ServerPlugin): ServerPlugin
type ServerPlugin = (server: HamurServer) => void | Promise<void>
interface HamurServer {
  hooks: Hooks<ServerHooks>
  readonly runtimeConfig: HamurRuntimeConfig & Record<string, unknown> // frozen, every env("NAME") resolved
  log: Logger // the server logger
  addLogSink(sink: LogSink): () => void // returns its remover
  addSpanExporter(exporter: SpanExporter): () => void // returns its remover
  addMetricExporter(exporter: MetricExporter): () => void // returns its remover
}
```

`runtimeConfig` is the same object `useRuntimeConfig()` returns without an event, frozen. On cloudflare, vercel and netlify plugins run at the first request; the object is resolved when the server module loads (on cloudflare from the platform env of `cloudflare:workers`, or from the first invocation's `env` where that module is missing), and a later request's `env` never changes it.

`addLogSink` gets every record the server logger writes, after redaction. Its `flush` runs when the bun or node server drains, and on cloudflare, vercel and netlify through `waitUntil` after each request that wrote a record. `addSpanExporter` gets the ended spans of sampled requests in batches (see `withSpan` below); with tracing off it is never called. `addMetricExporter` gets a snapshot of every metric (see `useMetrics` below); with metrics off it is never called.

| Hook                   | Called with                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `request`              | `(event)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `beforeResponse`       | `(event, response)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `afterResponse`        | `(event, response)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `error`                | `(error, event, context)`: `context` is an `ErrorContext`; a hook that takes two parameters keeps working                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `function:error`       | `(error, { id, name, event })`: a handler's error, before masking; a returned `HamurError` is what the caller gets (in the answer, or as the `event: error` of a stream)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `client:report`        | `(report, event)`: a `ClientReport` the browser sent, once per accepted report (see `ClientReport` below); only with `server.clientReports` or `server.csp.report` on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `fetch:request`        | `({ request, event? })`: before a server-side `$fetch` call is sent (the global `$fetch`, `useFetch`, and clients made from them with `create`); a returned `Request` replaces it for the later hooks and the call; a throw rejects the call. `event` is the event the client is bound to, absent for the global `$fetch`                                                                                                                                                                                                                                                                                                                                      |
| `fetch:response`       | `({ request, response, event? })`: the answer, before its body is read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `render:html`          | `(parts)`: `htmlAttrs`, `head`, `bodyAttrs`, `bodyPrepend`, `body`, `bodyAppend`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `render:stream`        | `(stream, { event, route })`: the whole document of a page rendered with `stream` true, as a `ReadableStream<Uint8Array>`; a returned stream (a `pipeThrough` chain, see `injectBefore`) replaces it for the later hooks and the answer; a hook that returns another stream without reading its input has the input cancelled. It still ends after the last deferred value's script, and cancelling the answer cancels the render. An answer sent whole (a bot, `HEAD`, `swr`/`cache`, the prerender) is read through the hooks to its end, so it keeps its `content-length`; a cached page runs them when its entry is filled. A throw answers the error page |
| `render:response`      | `(response, { event })`: once per page document or error page, after the render and before the answer's headers are added; never a server route, a handler call, a `/_hamur/*` endpoint or a redirect. It also runs on each answer a route-rule cache gives. A returned `Response` replaces it for the later hooks and the answer; a throw is logged and reaches `error` with phase `hook`, and the answer stays as it was, unless the hook read the body first: then the error page answers. A replaced answer whose body was not read is cancelled                                                                                                           |
| `task:error`           | `(error, { name, trigger, scheduledTime? })`: a task run nobody awaits failed (`trigger` is `"schedule"`, `"queue"`, `"start"` or `"enqueue"`); the run is logged at `error` first, and `error` is not called, since such a run has no event                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `syncedState:access`   | `({ event, room, key, mode })`: with `server.syncedState` on, before each `sub` (`mode` `"read"`) and `set` (`"write"`); `event` is the socket's upgrade event. A throw refuses that key only: the client gets `{ t: "err", room, key, status, message }` with the thrown `HamurError`'s status and message, else `403` `Forbidden`, and the value is neither sent nor stored; a refused `sub` also ends a subscription the socket held for that key; the socket stays open                                                                                                                                                                                    |
| `close`                | `()`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `cloudflare:scheduled` | `({ controller, env, context })`: cloudflare preset; a Cron Trigger fired, after the `scheduledTasks` whose Cloudflare form equals `controller.cron` ran                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `cloudflare:queue`     | `({ batch, env, context })`: cloudflare preset; for the `tasks.queue` queue after its messages' tasks ran and were acked or retried, for any other queue the consumer, which acks or retries the messages itself (with no listener such a batch throws `queue "<name>" has no cloudflare:queue hook`, so Cloudflare retries it); a rejected listener fails the batch                                                                                                                                                                                                                                                                                           |
| `cloudflare:email`     | `({ message, env, context })`: cloudflare preset; a mail Email Routing sent to the worker; the handler awaits the listeners, so `setReject`, `forward` and `reply` happen within it, and a listener that throws makes the delivery fail; with no listener the mail is rejected with `No email handler`                                                                                                                                                                                                                                                                                                                                                         |
| `cloudflare:tail`      | `({ events, env, context })`: cloudflare preset; the trace events of the workers whose `tail_consumers` name this one                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

The four `cloudflare:*` hooks run after the server plugins, with the runtime config resolved when the worker module loaded; `context` is the Workers `ExecutionContext`, and, except for `cloudflare:email`, the promise of the listeners is handed to `context.waitUntil`, so the worker returns before they finish.

The `error` hook gets the raw thrown value, the event and an `ErrorContext`. The client only ever gets `context.masked`.

```ts
interface ErrorContext {
  phase: ErrorPhase
  route?: string // the matched server route pattern or page route path
  requestId: string
  traceId?: string
  spanId?: string // when the request is traced
  masked: { status: number; message: string } // what the client got (or would get)
  handled: boolean // false: no answer carries this error
  tags?: Record<string, string> // the tags captureError was given
}
type ErrorPhase =
  | "request"
  | "middleware"
  | "route"
  | "read"
  | "function"
  | "render"
  | "error-page"
  | "stream"
  | "websocket"
  | "graphql"
  | "cache"
  | "background"
  | "after"
  | "hook"
  | "user"
```

`read` is an error that ends the page while its data is awaited: of a read of the page, its layout or a slot. What a handler throws has `function`, also when a read called it.

The hook also receives the errors that no answer carries: a rejected `event.waitUntil` promise (`background`), a throw in an `after` task or an `onDispose` callback (`after`), a throw in a `beforeResponse`, `afterResponse` or `page:error` hook (`hook`), a callback of an event stream (`stream`), a WebSocket hook error on a route without an `error` hook (`websocket`), a failed background refresh of a cache entry (`cache`), and a GraphQL resolver error the endpoint masked (`graphql`). Each of them has `handled: false` except the GraphQL one. An incomplete body, an aborted request and an error thrown inside an `error` hook never reach it. Each error that reaches the hook is logged once by the server logger first, at `error` (`debug` for a `HamurError` below 500).

@include samples/forms/server/timer.ts

@include samples/api/server-plugin-types.ts

### `useRuntimeConfig`

The full runtime config of the server, the private keys and `public`, with every `env("NAME")` replaced by the value the server read at start. The event is optional: without it you get the process's config, anywhere in server code, also at module scope (frozen). On cloudflare, vercel and netlify that config exists once the first request has arrived; before it the call throws `useRuntimeConfig() needs the event before the first request on the cloudflare preset; pass the event, or read it in a server plugin` (naming the preset). With an event it returns that event's config. It is server only: the browser receives `public` alone, through the adapter's `useRuntimeConfig()`.

```ts
function useRuntimeConfig(event?: HamurEvent): HamurRuntimeConfig & Record<string, unknown>
```

@include samples/api/server-config.ts

### `useRuntimeEnv`

The platform's environment without an event, typed `HamurRuntimeEnv`: on the cloudflare preset the `env` of `cloudflare:workers`, on netlify `Netlify.env.toObject()`, on bun, node and every other preset `process.env`. The preset's entry registers its source before the app's modules load, so it works at module scope and in a server plugin before the first request. Where `cloudflare:workers` is missing (a worker imported under Bun) it is `process.env`. In `hamur dev` it is the wrangler proxy's `env` once the proxy has started, `process.env` before. It is not `useRuntimeConfig()`.

```ts
function useRuntimeEnv(): HamurRuntimeEnv
```

### `useSiteConfig`

The resolved `site` of the config: `SiteConfig` of `hamur/app`, frozen, the same object for every request. It holds `HAMUR_SITE_URL`, `HAMUR_SITE_NAME` and `HAMUR_SITE_ENV` over `site.url`, `site.name` and `site.env`, then `VERCEL_ENV` (vercel) or `CONTEXT` (netlify) over `site.env`; `indexable` is `site.indexable`, or `env === "production"`. Without an event it follows `useRuntimeConfig()`: on cloudflare, vercel and netlify it throws the same error before the first request. A `HAMUR_SITE_URL` that is not an origin stops the server at load with `HAMUR_SITE_URL "example.com" must be an origin such as "https://example.com"`.

With `site.tenants`, `useSiteConfig(event)` returns the tenant whose `hosts` holds the request's host: the request's own host (the `Host` header, or `X-Forwarded-Host` only under `server.trustProxy` for a host `server.allowedHosts` admits or the tenant source answers), read before `app.origin` replaces it, lower-cased, without its port or a trailing dot. That tenant is the base site with the tenant's `url`, `name` and `indexable` over it, frozen and built once per tenant, and `tenant` is its id (`"base"` for the base site). A host the list does not hold is asked of the tenant source when a module added one (`defineTenantSource`, below); the tenant is resolved once per request, before the middleware and the route rules. A host no tenant lists, a prerender request and a call without an event get the base site; the request's host is never written into the value. `HAMUR_SITE_URL` and `HAMUR_SITE_NAME` set the base only. The page head, the payload's `config.site`, the non-indexable rule, the manifest, and `@hamur/seo`'s robots, sitemap, schema.org and `/llms.txt` all read the request's tenant.

```ts
function useSiteConfig(event?: HamurEvent): SiteConfig
```

### `defineTenantSource`, `TenantSource`, `siteOfTenant`

The default export of the file that kit `addTenantSource(path)` names: the tenants an app makes at run time, beside `site.tenants`. Each request's host is matched against `site.tenants` first, then `lookup(host)` is asked; its answer is a `site.tenants` entry with its `id`, or `undefined` for a host that is no tenant's (the base site). One instance keeps an answer `maxAge` seconds (default 30) and a miss `missMaxAge` seconds (default 5). It keeps at most 10,000 tenants and, apart from them, at most 1,000 misses, the oldest going first, so requests with random `Host` values cost one lookup each but push out only other misses, never a tenant. The base site's own hosts, those of `site.url` and of `app.origin` (or `HAMUR_ORIGIN`), are never asked: they always get the base site, so a failing source never takes the base site down. Under `server.trustProxy` with a `server.allowedHosts` list, an `X-Forwarded-Host` the list does not name is asked of the source; it is taken, in `getRequestURL(event)` too, only when the source answers it with a tenant, and otherwise ignored and the request's `Host` matched instead. An answer is checked as a config entry is, and dropped with its message when it fails (`site.tenants: the tenant source answered.url "b.com" must be an origin such as "https://b.com"`); an answer whose id or host the config list holds is dropped with `site.tenants: the tenant source answered "a.com" with id "a", which the config list already holds`, and one that lists a host of the base site with `site.tenants: the tenant source answered "a.com" with host "example.com", which is the base site's`. Each is logged once per host (among the last 1,000 hosts), and the host gets the base site. A lookup that throws or rejects answers 503 and logs `site.tenants: the tenant source failed for host "a.com": <message>`, and one that has not answered in 5 seconds counts as failed (`<message>` is `the lookup did not answer in 5 seconds`), so a stuck source never holds a request past it; it never falls back to the base site, which would serve the base's content on a tenant's host, and the failure is not kept. On that 503 `useSiteConfig(event)` has no `url`, `name` or `description`, `indexable: false`, `headDefaults: false` and `tenant: ""`, so the error page and the error hooks read nothing of the base site. A cache's `invalidate(url)`, `expire(url)` and `resolveKeys(url)` resolve the tenant of that URL's host the same way, with the tenants of the app whose requests the cache served (else of the app whose request runs, else of the app set up last in the process). While the source fails they take the tenant this instance last had for that host, the config list's or the base site's, even past `maxAge`, and for a host it never had they reject with the lookup's error: the entry is then left, and the caller sees why. A socket route on cloudflare resolves its tenant the same way when it opens, and its upgrade answers 503 when the source fails. A tenant the source answers is served as one written in `site.tenants`: the head and canonical, the payload's `config.site`, robots, the sitemap, `/llms.txt`, its own cache entries, and under `app.origin` its `url`'s origin in `getRequestURL(event)`. `siteOfTenant(id)` gives a tenant's site outside a request (a queued mail, a task): the `site.tenants` entry of that id, the base site for `"base"`, else the source's `byId(id)`. Its answer is checked as a `lookup` answer is and kept under every host it lists, `maxAge` seconds (a miss `missMaxAge`); one whose `id` is not the one asked is dropped and logged once per id, `site.tenants: the tenant source answered id "b" when asked for id "a"`. A `byId` that throws, rejects or has not answered in 5 seconds rejects `siteOfTenant` with its error, since no request waits for a 503, and logs `site.tenants: the tenant source failed for id "a": <message>`; the failure is not kept. A source without `byId` answers only an id this instance has already served a request of, through `lookup` of its primary host (the first of `hosts`): `lookup` takes a host and no id, so a queue consumer, a cron run, a new isolate or a restarted server gets `undefined` for a source tenant until a request of that tenant reaches it.

```ts
interface TenantSource {
  lookup(host: string): Promise<(SiteTenant & { id: string }) | undefined>
  byId?(id: string): Promise<(SiteTenant & { id: string }) | undefined>
  maxAge?: number
  missMaxAge?: number
  gate?(event: HamurEvent): Response | undefined | Promise<Response | undefined>
}
function defineTenantSource(source: TenantSource): TenantSource
function siteOfTenant(id: string): Promise<SiteConfig | undefined>
```

`gate(event)` runs once per request, as soon as its tenant is resolved and before anything else answers it: the `request` hook, static and prerendered files, `_payload.json` files, `isr` seeds, route rules, server middleware and the cache. A `Response` it returns is the answer; `undefined` lets the request go on. `useSiteConfig(event)` already holds the request's site. It never runs for a prerender's request or a rewrite's target pass. Use it to answer a host no site owns, or a site that is closed, before the base site's content can reach it.

@include samples/seo/tenant-source.ts

### `useEvent`

The event of the request running now, in code that was not handed it: a helper in `server/utils/`, a handler, middleware, a handler route, an app plugin on the server and the page render. Every request runs inside the request context, an `AsyncLocalStorage` store the preset provides, so the event follows each request across `await`, timers, `event.waitUntil` and a body stream still being written; two requests at once never see each other's. An in-process `$fetch` is a new request, so code it reaches sees the inner event. Inside a route-rule cache or a cached `GET` handler it is the cache fork, which carries only the `varies` headers and an empty `context`; a `defineCachedFunction` getter runs on a fork with no request headers. The event-less `getCookie(name)`, `setCookie(name, value, options?)` and `deleteCookie(name, options?)` and a server function called on the server without `{ event }` use it.

```ts
function useEvent(): HamurEvent
```

It throws an `Error` (500 in production):

| When                                                                                                                  | Message                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| no request runs: module scope, a server plugin, a timer started outside a request, a WebSocket hook after the upgrade | `useEvent() was called outside a request`                                                                                         |
| `server.asyncContext: false` and tracing off                                                                          | `useEvent() needs the request context; set server.asyncContext: true in hamur.config.ts`                                          |
| the runtime has no `AsyncLocalStorage` (cloudflare without `nodejs_compat`)                                           | `useEvent() needs AsyncLocalStorage, which this runtime does not provide; on cloudflare add the nodejs_compat compatibility flag` |

```ts
// server/utils/theme.ts
import { getCookie, useEvent } from "hamur/server"

export async function currentTheme() {
  return { theme: getCookie("theme") ?? "light", path: useEvent().url.pathname }
}
```

### `useLogger`, `Logger`, `LogLevel`, `LogFields`, `LogMethod`, `LogRecord`, `LogSink`

Without an event, the server logger; with one, `event.log`, the server logger bound with the request id as `reqId`. There is no lookup of the current request: pass the event, or use `event.log`. The level is `server.logLevel` (`info` by default) and the format `server.logFormat` (pretty in `hamur dev`, JSON lines in a build); `HAMUR_LOG_LEVEL` and `HAMUR_LOG_FORMAT` override them at run time. Values under keys such as `password`, `token`, `secret` or `authorization` are written as `[redacted]`.

```ts
function useLogger(event?: HamurEvent): Logger
type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal"
type LogFields = Record<string, unknown>
interface LogMethod {
  (msg: string, fields?: LogFields): void
  (error: unknown, msg?: string, fields?: LogFields): void
}
interface Logger {
  readonly level: LogLevel | "silent"
  trace: LogMethod
  debug: LogMethod
  info: LogMethod
  warn: LogMethod
  error: LogMethod
  fatal: LogMethod
  child(bindings: LogFields): Logger
  enabled(level: LogLevel): boolean
}
interface LogRecord {
  time: number
  level: LogLevel
  msg: string
  bindings: LogFields
  fields?: LogFields
  err?: unknown
}
interface LogSink {
  write(record: LogRecord): void
  flush?(): Promise<void>
}
```

### `defineLogSink`, `LogSinkFactory`, `LogSinkOptions`

The default export of the file that kit `setLogSink(src)` names. The factory is called once, when the server starts (at the first request on Cloudflare), with the resolved `server.logLevel` and `server.logFormat` (after `HAMUR_LOG_LEVEL` and `HAMUR_LOG_FORMAT`) and the default sink; the sink it returns replaces the default one for every record, after redaction. `defaultSink` is `undefined` with `logFormat: false`; a sink that calls `defaultSink?.write(record)` forwards to it. Sinks added with `addLogSink` still get every record, and `flush()` runs at drain and after a request that logged on the serverless presets. The build logger calls the same factory when the module's `setup` returns. A file whose default export is not a function fails with `<src> must default-export defineLogSink(…)`. On Cloudflare the file uses Web APIs only.

```ts
function defineLogSink(factory: LogSinkFactory): LogSinkFactory
type LogSinkFactory = (options: LogSinkOptions) => LogSink
interface LogSinkOptions {
  level: LogLevel | "silent"
  format: "json" | "pretty" | false
  defaultSink: LogSink | undefined
}
```

### `captureError`

Reports an error the code caught and handled itself, so the `error` hooks and the log see it although no answer carries it. It is logged once at `error`, with the tags as the `tags` field, and the `error` hooks run through `event.waitUntil` with an `ErrorContext` of `phase: "user"`, `handled: false`, `masked` from the masking rules and `tags`. The call returns at once and never changes the answer. Code with no event, such as a plugin's start, logs with `server.log.error(error, message)`.

```ts
function captureError(event: HamurEvent, error: unknown, options?: { tags?: Record<string, string> }): void
```

### `after`, `onDispose`

The guide is [Server](/server#work-after-the-response). `after(event, fn)` runs `fn` once the answer's body is fully sent: on `bun` and in `hamur dev` when the last chunk of a streamed body was read, or right after a body that is not a stream was handed over; on `node` when the response finished; on `cloudflare`, `vercel` and `netlify` through `event.waitUntil` after the body settled. The answer is not held for it, and its length and chunking stay as they were. The tasks of one request run in the order added, each awaited before the next. This includes tasks registered inside `onDispose`. Inside `fn` the event is still readable and `useEvent()` returns it. A throw or rejection goes to the `error` hook with `phase: "after"` and `handled: false`, and the next task still runs. `after` called once the answer was sent runs `fn` at once. On `bun` and `node` the drain at `SIGTERM` waits up to 5 s for the tasks still running, then runs the `close` hook.

On Bun and in dev, return the `ReadableStream` directly when disposal must wait for the last chunk. Set status and headers on `event.response`. For a streaming proxy, return `upstream.body` and forward the status and the headers you need. A handler's own `Response`, including one returned by `fetch()`, is handed over intact. Bun exposes the same body interface for bytes and streams, so Hamur runs the callbacks at handoff for those responses even if the body is still streaming.

`onDispose(event, fn)` runs `fn` once when the request ends: after the last chunk with no argument, or with the reason when the client leaves first (an abort, a cancelled body). Disposers run before the after tasks. A promise `fn` returns is handed to `waitUntil` where the preset has one. A value that is not a function throws `after takes a function` (`onDispose takes a function`).

Code that a cache runs (a cached page or server route, a `GET` handler with `cache`, a `defineCachedFunction` getter) runs on a cache fork, the event `useEvent()` returns there. The callbacks it registers on the fork, or on the request's event that a getter took as an argument, run when the request that started the fill ends, and never before the fill has its value or its failure. Where that request ended first, as with a background refresh, they run as soon as the fill has settled: `onDispose` then gets the error of a failed fill, else the reason the request ended with. A hit runs no code, so it runs no callbacks. Without the request context (`server.asyncContext: false`) a getter has no fork, and its callbacks belong to the event it was given.

```ts
function after(event: HamurEvent, fn: () => unknown): void
function onDispose(event: HamurEvent, fn: (reason?: unknown) => unknown): void
```

### `getRequestId`

The id of the request, made on first read and then fixed. It is the `server.requestIdHeader` value (`x-request-id` by default) when `server.trustProxy` is on, the platform's own header on cloudflare (`cf-ray`), vercel (`x-vercel-id`) and netlify (`x-nf-request-id`), else `crypto.randomUUID()`; a header value must be 1 to 200 characters of `A-Z a-z 0-9 . _ : @ / + = -`. Once an id exists, the answer carries it in the `server.requestIdHeader` header, unless the route set that header. An in-process `$fetch` from the request gives the route it calls the same id.

```ts
function getRequestId(event: HamurEvent): string
```

### `withSpan`, `NOOP_SPAN`, `Span`, `ReadonlySpan`, `SpanExporter`, `SpanKind`, `SpanAttributes`, `SpanAttributeValue`

With `server.tracing` on (`HAMUR_TRACING=1` turns it on at run time), each sampled request has a request span, and Hamur adds child spans for server and route middleware, the route handler, the reads of the page, the render, `$fetch` calls, storage operations and cached functions. `withSpan` runs `fn` in one more child span of the request; a throw is recorded on it as an `exception` event with status `error` and rethrown. It finds the request through `options.event`, else through the async context the bun, node, vercel, netlify and cloudflare servers provide. With tracing off, or a request that is not sampled, `fn` gets the frozen `NOOP_SPAN` and no span is made.

The incoming W3C `traceparent` is adopted with its sampled flag (unless `server.tracing.trustIncoming` is `false`); a new trace is sampled when `Math.random() < server.tracing.sample`. `$fetch` sends `traceparent` on in-process calls and, on the network, when `server.tracing.propagate` is `true` (the default) or lists the target's origin; a `traceparent` the caller sets wins. A sampled page carries `<meta name="traceparent">`, except a prerendered page and one a route rule caches. The request span ends when the handler has the answer's headers ready (on the node preset, when the response has been sent); with `server.tracing.bodyTiming: true` a streamed body Hamur built (streaming SSR of a page that does not finish rendering at once, a returned `ReadableStream`) is piped so the span ends when the stream is done. That pipe costs throughput, so it is off by default; fixed bodies are never piped.

```ts
function withSpan<T>(
  name: string,
  fn: (span: Span) => T | Promise<T>,
  options?: { event?: HamurEvent; kind?: SpanKind; attributes?: SpanAttributes },
): Promise<T>
const NOOP_SPAN: Span
type SpanKind = "server" | "client" | "internal"
type SpanAttributeValue = string | number | boolean | string[] | number[] | boolean[]
type SpanAttributes = Record<string, SpanAttributeValue>
interface Span {
  readonly traceId: string // 32 lower-case hex
  readonly spanId: string // 16 lower-case hex
  readonly sampled: boolean
  setAttribute(key: string, value: SpanAttributeValue): void
  setAttributes(attributes: SpanAttributes): void
  addEvent(name: string, attributes?: SpanAttributes): void
  recordException(error: unknown): void
  setStatus(code: "ok" | "error", message?: string): void
  end(): void
}
interface ReadonlySpan {
  traceId: string
  spanId: string
  parentSpanId?: string
  name: string
  kind: SpanKind
  startTime: number
  endTime: number // ms since the epoch, fractional
  attributes: SpanAttributes
  events: Array<{ name: string; time: number; attributes?: SpanAttributes }>
  status: { code: "unset" | "ok" | "error"; message?: string }
}
interface SpanExporter {
  export(spans: ReadonlySpan[], resource: SpanAttributes): Promise<void>
  shutdown?(): Promise<void>
}
```

Ended spans wait in a queue of at most 2048 (a full queue drops new spans with one warning a minute) and go to every exporter in batches of 512, every 5 seconds on bun and node, when the server drains, and on cloudflare, vercel and netlify through `waitUntil` once the request span has ended. An exporter that rejects loses that batch, with one warning a minute; the request never sees it.

#### The OTLP exporter

With tracing on and an endpoint known, Hamur sends the spans itself to an OpenTelemetry collector or any OTLP/HTTP backend, in the OTLP JSON encoding (no protobuf, no gRPC, no dependency). The endpoint is `server.tracing.otlp.endpoint` as written, else `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` as written, else `OTEL_EXPORTER_OTLP_ENDPOINT` with `/v1/traces` added. `server.tracing.otlp: false` turns it off.

```ts
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  server: {
    tracing: {
      serviceName: "shop",
      otlp: {
        endpoint: "https://otel.example.com/v1/traces",
        headers: { authorization: "Bearer token" },
        timeout: 10000,
      },
    },
  },
}))
```

Headers come from `server.tracing.otlp.headers`, else `OTEL_EXPORTER_OTLP_TRACES_HEADERS`, else `OTEL_EXPORTER_OTLP_HEADERS` (`a=1,b=x%20y`); the timeout from `server.tracing.otlp.timeout`, else `OTEL_EXPORTER_OTLP_TIMEOUT`, else 10000 ms. `OTEL_EXPORTER_OTLP_PROTOCOL` set to anything but `http/json` logs one warning and JSON is sent anyway. A flush goes out in requests of at most 512 spans. A network error, 429, 502, 503 or 504 is retried once after `Retry-After` seconds (at most 5) or 1 second; a timeout and every other status drop the batch with the warning above. The exporter uses `globalThis.fetch`, so its request has no `traceparent` and makes no span.

The resource has `service.name` (`serviceName`, else `OTEL_SERVICE_NAME`, else the `name` in the app's `package.json`, else `hamur-app`), `service.version` (the `version` in `package.json`), `telemetry.sdk.name`, `telemetry.sdk.language` and `telemetry.sdk.version`, plus the pairs of `OTEL_RESOURCE_ATTRIBUTES` (`deployment.environment.name=prod`). On Cloudflare the `OTEL_*` names are read from the Worker's variables.

### `setServerTiming`

With `server.serverTiming` on (the default in `hamur dev`, off in a build; `HAMUR_SERVER_TIMING=1` or `0` overrides it at run time), every answer except a `101` carries a `Server-Timing` header that the browser's devtools show: `mw` (server middleware), `handler` (the server route), `read` (from the start of the page's first [read](/api-reference/app#reads) to the end of the last one it waits for, those of its layout and slots included, `desc` their names: `read;dur=5.0;desc="nav,post"`; a page that waits for no read has none), `render` (to the rendered shell), `cache;desc="hit"` or `"stale"` when a route-rule cache or a handler's `cache` answered, and `total`, in ms with one decimal. A `Server-Timing` the route set comes first. The header tells anyone how long each phase took, which is why a build keeps it off.

`setServerTiming` adds an entry of your own. `name` must be 1 to 32 characters of `A-Z a-z 0-9 _ -` (else an error), `description` is quoted with `"` and `\` escaped, and a call is dropped once the answer holds 20 entries (Hamur's own entries are never dropped). With the feature off the call does nothing.

```ts
function setServerTiming(event: HamurEvent, name: string, duration: number, description?: string): void

const start = performance.now()
const users = await db.query("select * from users")
setServerTiming(event, "db", performance.now() - start, "users") // db;dur=3.1;desc="users"
```

### `useMetrics`, `Metrics`, `MetricAttributes`, `MetricsSnapshot`, `MetricExporter`

With `server.metrics` on, the bun and node servers and `hamur dev` count every request in the histogram `http.server.request.duration` (seconds, by `http.request.method`, `http.route` (the route pattern, left out when nothing matched) and `http.response.status_code`) and keep `http.server.active_requests`. On cloudflare, vercel, netlify and static the build warns that `server.metrics` is ignored, since each request may run in another instance, and the bundle holds no metrics code. `useMetrics()` gives your own counters, histograms and gauges; with metrics off its instruments do nothing.

```ts
function useMetrics(): Metrics
type MetricAttributes = Record<string, string | number | boolean>
interface Metrics {
  counter(
    name: string,
    options?: { description?: string; unit?: string },
  ): { add(value: number, attributes?: MetricAttributes): void }
  histogram(
    name: string,
    options?: { description?: string; unit?: string; buckets?: number[] },
  ): { record(value: number, attributes?: MetricAttributes): void }
  gauge(
    name: string,
    options?: { description?: string; unit?: string },
  ): { set(value: number, attributes?: MetricAttributes): void }
}
interface MetricsSnapshot {
  start: number
  time: number // ms since the epoch; cumulative since start
  metrics: Array<{
    name: string
    description: string
    unit: string
    type: "counter" | "gauge" | "histogram"
    points: Array<{
      attributes: MetricAttributes
      value?: number
      sum?: number
      count?: number
      bounds?: number[]
      buckets?: number[]
    }>
  }>
}
interface MetricExporter {
  export(snapshot: MetricsSnapshot): Promise<void>
  shutdown?(): Promise<void>
}

const orders = useMetrics().counter("shop.orders", { description: "Orders placed." })
orders.add(1, { plan: "pro" })
```

A name must start with a letter and hold at most 255 of `A-Z a-z 0-9 _ . / -` (else a `TypeError`); asking twice for one name returns the same instrument, and asking for it as another type is a `TypeError`. Keep attribute values to a small set: past 2000 sets per instrument, new ones are counted in one point with `otel.metric.overflow: true`. A histogram's buckets default to those of the request histogram, `0.005` to `10`; `buckets[i]` in a snapshot counts the values above the previous bound up to `bounds[i]`, the last one those above every bound.

An exporter added with `addMetricExporter` gets the snapshot every `server.metrics.interval` ms (60000 by default) and once more when the server drains.

`server.metrics.prometheus` serves the metrics to Prometheus at `<app.baseURL>_hamur/metrics` (`prometheus.path` changes the part after the base URL) in the text format 0.0.4: `http_server_request_duration_seconds_bucket{…,le="0.005"}`, `_sum`, `_count`, `_total` on counters. A scrape needs `authorization: Bearer <token>`, the token from `prometheus.token` or else `HAMUR_METRICS_TOKEN`; a missing or wrong token answers 401, a method other than `GET` or `HEAD` 405. With no token at all the path answers 404 and the server logs one warning at start; `token: false` makes the endpoint public. A scrape is not counted, logged or traced.

```ts
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  server: { metrics: { interval: 30000, prometheus: true } }, // HAMUR_METRICS_TOKEN=… in the environment
}))
```

#### `server.metrics.otlp`

`server.metrics.otlp: false | { endpoint?: string; headers?: Record<string, string>; timeout?: number }` sends the metrics itself as OTLP JSON (`ExportMetricsServiceRequest`, no protobuf, no gRPC). The endpoint is `server.metrics.otlp.endpoint` as written, else `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT` as written, else `OTEL_EXPORTER_OTLP_ENDPOINT` with `/v1/metrics` added; `false` turns it off. Headers come from `server.metrics.otlp.headers`, else `OTEL_EXPORTER_OTLP_METRICS_HEADERS`, else `OTEL_EXPORTER_OTLP_HEADERS`; the timeout from `server.metrics.otlp.timeout`, else `OTEL_EXPORTER_OTLP_TIMEOUT`, else 10000 ms. A bad value fails the config with `server.metrics.otlp.endpoint must be an http: or https: URL`, `server.metrics.otlp.headers must be an object of strings` or `server.metrics.otlp.timeout must be a positive integer in ms`.

On `bun` and `node` the exporter sends cumulative sums and histograms every `server.metrics.interval` ms and at drain. On `cloudflare`, `vercel` and `netlify` it sends delta sums and histograms after each request through `event.waitUntil`, and only when `otlp` is an object, so the build neither warns that `server.metrics` is ignored nor drops the metrics code.

#### `server.logOtlp`

`server.logOtlp: boolean | { endpoint?: string; headers?: Record<string, string>; timeout?: number; batch?: number }` (default `false`, `true` is `{}`) adds a log sink that posts OTLP JSON (`ExportLogsServiceRequest`, no protobuf, no gRPC). The endpoint is `server.logOtlp.endpoint` as written, else `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` as written, else `OTEL_EXPORTER_OTLP_ENDPOINT` with `/v1/logs` added; with none, the server warns `server.logOtlp has no endpoint; set server.logOtlp.endpoint or OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` and adds no sink. Headers come from `server.logOtlp.headers`, else `OTEL_EXPORTER_OTLP_LOGS_HEADERS`, else `OTEL_EXPORTER_OTLP_HEADERS`; the timeout from `server.logOtlp.timeout`, else `OTEL_EXPORTER_OTLP_TIMEOUT`, else 10000 ms. `batch` is the number of records that make one request, 512 by default; a partial batch is sent 5 s after its first record and at drain, and on `cloudflare`, `vercel` and `netlify` after each request through `event.waitUntil`. A bad value fails the config with `server.logOtlp.endpoint must be an http: or https: URL`, `server.logOtlp.headers must be an object of strings`, `server.logOtlp.timeout must be a positive integer in ms` or `server.logOtlp.batch must be a positive integer`.

Each record has `severityNumber` (trace 1, debug 5, info 9, warn 13, error 17, fatal 21), `severityText`, `body.stringValue` (the message), the `traceId` and `spanId` bound to the logger that wrote it, and its bindings and fields as attributes after the redaction of `server.logRedact`; one scope per record `name`. An `Error` becomes `exception.type`, `exception.message` and `exception.stacktrace`. The sink's own failures are written to the default sink only.

### `ClientReport`, `ClientErrorReport`, `ClientVitalReport`, `ClientNavigationReport`, `ClientChunksReport`, `ClientCspReport`

With `server.clientReports` on, the browser sends the errors of the page, the web vitals of the document load and one report per client navigation to `<app.baseURL>_hamur/reports` (`path` changes the part after the base URL), and the server logger writes each with `name: "client"`. Off by default: a build without it has no route there (a `POST` is a 404) and the client bundle holds none of the code.

```ts
type ClientReport =
  | ClientErrorReport
  | ClientVitalReport
  | ClientNavigationReport
  | ClientChunksReport
  | ClientTraceReport
  | ClientCspReport
interface ClientErrorReport {
  type: "error"
  message: string // at most 1000 characters
  stack?: string // at most 4000
  source: "render" | "navigation" | "plugin" | "hook" | "chunk" | "window" | "rejection" | "island" | "console"
  status?: number // of a HamurError
  route: string
  path: string // route name, URL path without query or hash
  time: number // the client clock, ms since the epoch
  buildId?: string
  traceparent?: string // the document's, so the error joins the page's trace
}
interface ClientVitalReport {
  type: "vital"
  name: "LCP" | "INP" | "CLS" | "FCP" | "TTFB"
  value: number // ms, CLS without a unit
  rating: "good" | "needs-improvement" | "poor"
  route: string
  path: string
  navigationType: string
}
interface ClientNavigationReport {
  type: "navigation"
  from: string
  to: string // pathnames, without query or hash
  route: string // the target's route name
  duration: number // ms from the click or navigate() call to the page on screen
  dataMs: number // the time the page's load data took, 0 when none was loaded
  chunkMs: number
  renderMs: number
  time: number
  buildId?: string
}
interface ClientChunksReport {
  type: "chunks"
  route: string
  path: string
  chunks: string[] // client JS file names fetched since the last chunks report, at most 100
  buildId?: string
}
interface ClientTraceReport {
  type: "trace"
  spans: Array<{
    // at most 64, the navigate span first
    traceId: string
    spanId: string
    parentSpanId?: string // lower-case hex, 32 and 16 digits
    name: string // at most 256 characters
    start: number
    end: number // ms since the epoch
  }>
}
interface ClientCspReport {
  type: "csp"
  effectiveDirective: string // e.g. "script-src-elem"
  blockedURL: string // a URL, or "inline", "eval"
  documentURL: string // origin and path, the query dropped
  disposition: "enforce" | "report"
  sample?: string
}
```

```ts
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  server: { clientReports: { vitals: 0.1, maxPerPage: 10, navigations: true, chunks: false, traces: false } }, // true is { errors: true, vitals: true, navigations: true, chunks: false, traces: false }
}))
```

`errors`, `vitals` and `navigations` switch each kind (`vitals` as a number is the share of page loads that report them), `maxPerPage` caps the distinct errors one page sends and, counted apart, its navigation reports (10 each by default; the same message and first stack line count once). A navigation report is queued when a client navigation is on screen and sent with the vitals when the page is hidden. Errors go 1 s after the last one or when the page is hidden, vitals once when it is first hidden, through `navigator.sendBeacon`, else `fetch` with `keepalive`. The vitals come from Hamur's own `PerformanceObserver` code, with web.dev's thresholds for the ratings. `chunks` (default `false`) adds one `chunks` report per finished page, listing the client JS files the page load or navigation fetched; `hamur build --analyze=html --insights <reports.json>` reads a file of them and shows, per route, the share of page loads that fetched each chunk. A chunk report is logged at `info` as `chunks /about 0123456789abcdef.js`.

`traces` (default `false`) needs `server.tracing`, else the load fails with `server.clientReports.traces needs server.tracing`. With it on, each client navigation records a span `navigate <path>` that is a child of the document's `<meta name="traceparent">` span, with one child `chunk <file>` per client JS file it loaded, `GET <path>` for the payload file it fetched, and `handler <id>` for each `<app.baseURL>_hamur/fn/<id>` call it made; the payload request and each handler call send their own child span's `traceparent`, so the server spans join the same trace. The spans of one navigation travel as one `trace` report (at most 64 spans, the rest dropped from the end) and the server exports them through its span exporters with the attribute `hamur.client: true`. The code is a separate import the build adds only with `traces` on; it wraps `fetch` while a navigation is running.

The endpoint takes `POST` only, a body of `{ "reports": [...] }` as `text/plain` or `application/json` (a sent `Sec-Fetch-Site` must be `same-origin`, else 403; another content type 415; above 16384 bytes 413). One to 20 reports, every one valid, else 400 and nothing is logged or passed on; unknown fields are dropped and strings cut. At most 100 reports per second per instance are taken, the rest are dropped and counted at `debug`. Control characters in the text become spaces before it reaches a log line. An error is logged at `error` with its fields, a vital at `info` as `LCP 1834ms good /about`, a navigation at `info` as `navigation /a → /b 412ms`. With `server.metrics` on, a vital is recorded in the histogram `hamur.web_vitals` (attributes `vital`, `route`, `rating`; LCP, INP, FCP and TTFB in seconds, CLS as is; a route name the app does not have is recorded as `unknown`) and a navigation in `hamur.client_navigation` (ms, attribute `route`); with tracing on, an error report with a `traceparent` becomes an ended span `client error` in that trace, and the handler calls of client navigations carry the page's `traceparent`, so their server spans join the page's trace. The endpoint is not logged, counted or traced as a request.

With `server.csp.report` on, the policy carries `report-uri <app.baseURL>_hamur/reports` and `report-to hamur`, and every answer that sends the policy header also sends `Reporting-Endpoints: hamur="<app.baseURL>_hamur/reports"` (the endpoint's `path` when `server.clientReports` sets one). The endpoint is then mounted even with `server.clientReports` off and takes the browser's `application/reports+json` (entries of `type: "csp-violation"`) and `application/csp-report` bodies whatever their `Sec-Fetch-Site`, with the same 16384-byte limit (413), the same 400 for a body that is not JSON or not that shape, and the same 100 reports per second. Each is logged at `warn` with `name: "csp"`, `effectiveDirective`, `blockedURL` and `documentURL`, and passed to `client:report` as a `ClientCspReport`. A prerendered page's `<meta>` policy cannot report; its reports come from the header policy of the static files.

### `server.health`

```ts
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  server: { health: true }, // true is { path: "/_hamur/health" }, below app.baseURL
}))
```

`server.health: boolean | { path?: string }` (default `false`) answers `GET` and `HEAD` at `<app.baseURL>_hamur/health` (`path` changes the part after the base URL) for a load balancer or an orchestrator. `200 {"status":"ok"}` once the server plugins have run, `503 {"status":"starting"}` before, `503 {"status":"draining"}` from the first `SIGTERM` or `SIGINT` on `bun` and `node` (a Worker has no drain). Another method is `405` with `Allow: GET, HEAD`. Every answer is `application/json` with `Cache-Control: no-store`. It is answered before the origin check, `request` hook and `middleware`, so an auth middleware cannot block it, and it writes no request log record, no span and no metric. A `path` that does not start with `/` fails at load: `server.health.path must be a path starting with "/" (got "up")`.

## Request

### `server.maintenance`

`server.maintenance: boolean | { storage?: string }` (default `false`; `true` is `{ storage: "data" }`) lets `hamur down` put the app in maintenance mode and `hamur up` take it out. The state is the key `hamur:maintenance` of the storage mount `storage`: `{ since, secretHash?, retryAfter?, allow?, message? }`. Each instance reads it at most every 5 s and keeps it in memory, so a request costs one comparison; off, the server reads nothing per request.

While the key is set, the server answers `503` with `Cache-Control: no-store` and `Retry-After` when `--retry-after` was given. A document gets the app's error page with `message` (default `Service Unavailable`), a JSON request the error body, and a server function call `x-hamur-fn: error`. The answer comes right after static files and the health endpoint, which keeps answering `200`, and before the origin check and the `middleware` list. `<app.baseURL>_hamur/tasks/*` is never refused, so `hamur up --url` works.

`GET <app.baseURL><secret>` of `hamur down --secret` sets the cookie `__Host-hamur-bypass` (sealed, 12 hours, `HttpOnly`, `SameSite=Lax`) and redirects `302` to `<app.baseURL>`; a request with the cookie, or from an address given with `--allow` (compared with the client address of `server.requestIP`), passes.

`bun`, `node` and `hamur dev` take any mount. `vercel`, `netlify` and `cloudflare` need a shared one: with the in-memory default `data` the build fails with `server.maintenance needs a shared storage mount on the vercel preset; storage "data" is in memory there; set storage.data or server.maintenance.storage`. A `cloudflare-kv` mount takes up to 60 s to reach every location. The `static` preset fails with `server.maintenance needs a server; the static preset serves files only`. Files a platform serves from its CDN before the function (prerendered pages on vercel, netlify, cloudflare) are not refused.

### `getQuery`, `getValidatedQuery`

`getQuery` returns the query string as an object; a repeated key is an array. `getValidatedQuery` validates it with `validate`, a Standard Schema or a function. A schema gives its output value, or a 400 `Validation failed` with `data.issues`. A function returns the value, or `true` or `undefined` to keep the query, or `false` for a 400; a `HamurError` it throws answers as it is, and a plain `TypeError` or `RangeError` (not a subclass) becomes a 400 with its message (what a hand-written check throws). Any other thrown value, such as a database error, becomes a 400 `Validation failed` outside dev and is logged at `warn` with the original as `err`; in dev its message is kept.

```ts
function getQuery(event: HamurEvent): Record<string, string | string[]>
function getValidatedQuery<T>(event: HamurEvent, validate: StandardSchemaV1<unknown, T>): Promise<T>
function getValidatedQuery(
  event: HamurEvent,
  validate: (value: unknown) => boolean | undefined | void | Promise<boolean | undefined | void>,
): Promise<unknown>
function getValidatedQuery<T>(event: HamurEvent, validate: (value: unknown) => T | Promise<T>): Promise<T>
```

### `getRouterParam`, `getRouterParams`

The route params of `event.params`: one by name, or all.

```ts
function getRouterParam(event: HamurEvent, name: string): string | string[] | undefined
function getRouterParams(event: HamurEvent): Record<string, string | string[]>
```

### `getRequestHeader`, `getRequestHeaders`

One request header, or `undefined`; or all of them by lower-case name, with repeated values joined by `, `.

```ts
function getRequestHeader(event: HamurEvent, name: string): string | undefined
function getRequestHeaders(event: HamurEvent): Record<string, string>
```

### `prefersHtml`

True when the request's `Accept` ranks `text/html` above `application/json`, the rule by which Hamur answers an error as a page or as JSON. A missing `Accept` or `*/*` alone reads as JSON.

```ts
function prefersHtml(request: Request): boolean
```

### `getRequestIP`, `getRequestURL`

`getRequestIP` is the client address the preset reports (bun: the connection's peer; node: the socket's remote address; cloudflare: `cf-connecting-ip`; vercel: the first `x-real-ip` value; netlify: `context.ip`); with `{ xForwardedFor: true }` the `x-forwarded-for` entry that `trustedHops` places from the end wins when present. `trustedHops` is the number of proxies you control, an integer from 1 to 10 (default 1, the last entry, which is the address your nearest proxy saw); with fewer entries than hops you get the first one, and any other value throws a coded error. The first entry is chosen by the client when a proxy appends to the header, so it is never read by default. Without the header you get the preset address. Trust the header only behind proxies you control. Called without options, `getRequestIP` reads `server.requestIP` (`{ xForwardedFor?, trustedHops? }`), the deployment's default that `rateLimit` also reads; options given at a call win, and without the key you get the preset address. `getRequestURL` is `event.url`; with `server.trustProxy` it applies `x-forwarded-host` and `x-forwarded-proto`. With `app.origin` set (`HAMUR_ORIGIN` at run time), its scheme, host and port are that origin's and its path and query the request's; the `Host` header and the forwarded headers do not change it. A request of a `site.tenants` host is the exception when `app.origin` is set: `getRequestURL(event)` has that tenant's `url` origin, so the origin check, `sendRedirect`'s external test and absolute URLs carry the tenant's host. `app.origin` is the base site's origin only. Without `app.origin` a tenant's request keeps its own request origin. Route rules read the request's own host (the `Host` header, or `X-Forwarded-Host` under `server.trustProxy`). Cache keys carry a tenant's own host name without its port, otherwise the host of `getRequestURL`: with `app.origin` set that is the origin's, so an unlisted `Host` never adds an entry, and without it the request's own host, so every distinct `Host` has entries of its own; with tenants (a `site.tenants` list or a tenant source) they start with the tenant id (`<tenant>|<host><path><search>`, `base` for the base site).

```ts
function getRequestIP(
  event: HamurEvent,
  options?: { xForwardedFor?: boolean; trustedHops?: number },
): string | undefined
function getRequestURL(event: HamurEvent): URL
```

@include samples/api/server-utils-request.ts

### `accepts`, `assertMethod`, `requireContentType`, `redirectBack`, `isSafePath`, `joinSafe`

`accepts(event, kind, supported, fallback?)` reads `Accept` (`"type"`), `Accept-Language` (`"language"`) or `Accept-Encoding` (`"encoding"`) and returns the member of `supported` with the highest q-value. Wildcards count (`*/*`, `text/*`, `*`, and a language prefix: `tr` covers `tr-TR`), `q=0` excludes, a tie keeps the order of `supported`, and a malformed q-value counts as 0. It returns `fallback`, else `undefined`, when the header names none of them; an absent header accepts everything and gives the first of `supported`. `identity` is accepted unless the header excludes it.

`assertMethod` throws a 405 with `Allow` unless the request's method is one of `methods`; `GET` allows `HEAD` unless `allowHead` is `false`, and `"*"` allows any method. A handler with a `method` of its own already answers 405; use this in a `method: "*"` handler or request-list middleware. `requireContentType` throws a 415 `Content-Type must be one of <types>` unless the request's media type, compared without parameters and case, is one of `types`.

`redirectBack` returns a redirect to the `Referer` only when its origin is the public origin that `getRequestURL(event).origin` gives (it follows `server.trustProxy` and `app.origin`). The query is dropped unless `allowQuery`. A cross-origin, absent or malformed `Referer`, a path starting with `//` and a `Referer` with a backslash all give `fallback`.

`isSafePath` is `true` for a relative path that static serving would not refuse: no `..` (also `%2e%2e`, any case), no absolute path, NUL, `\`, drive letter or empty part, and no malformed escape. A dotfile is safe. `joinSafe` joins `base` and `parts` with `/` and throws a 400 `Unsafe path segment` for a part `isSafePath` refuses, so the result never leaves `base`.

h3's `getRequestHost` and `getRequestProtocol` are `getRequestURL(event).host` and `getRequestURL(event).protocol`; Hamur adds no second name.

```ts
function accepts(
  event: HamurEvent,
  kind: "type" | "language" | "encoding",
  supported: string[],
  fallback?: string,
): string | undefined
function assertMethod(
  event: HamurEvent,
  methods: HandlerMethod | HandlerMethod[],
  options?: { allowHead?: boolean },
): void
function requireContentType(event: HamurEvent, types: string[]): void
function redirectBack(
  event: HamurEvent,
  options?: { fallback?: string; allowQuery?: boolean; status?: number },
): Response
function isSafePath(segment: string): boolean
function joinSafe(base: string, ...parts: string[]): string
```

@include samples/api/server-request-guards.ts

### `serveStatic`, `StaticMeta`, `ServeStaticOptions`

`serveStatic(event, options)` answers `GET` and `HEAD` for one file from any source, as public files are answered: an `ETag` (`meta.etag`, else the weak tag of `size` and `mtime`; with neither, a strong tag of the contents' SHA-256, so a changed file is never a 304), `Last-Modified` when `mtime` is given, `304` for `If-None-Match` or, without it, `If-Modified-Since`, `206` or `416` for one `Range` of a `GET` (`HEAD` ignores the header), `Accept-Ranges: bytes`, `Content-Length`, and `HEAD` with no body. The default `Cache-Control` is `max-age=0, must-revalidate`; set another on `event.response.headers`.

The `id` given to `getMeta` and `getContents` is the path the route's catch-all param (`**:path`) captured, joined with `/`, with no leading slash; a route without one has the id `""`. An id `isSafePath` refuses is a miss. When no file has the id, `id + indexName` is tried for each of `indexNames`, and an empty id tries each index name alone. A miss returns `undefined` when `fallthrough` is `true` (the default) and throws a 404 when it is `false`; with `false` another method than `GET` and `HEAD` throws a 405 with `Allow: GET, HEAD`, and with `true` it returns `undefined`. Contents of unknown `size` are read whole once to measure them, before any conditional check. A `range` of a file with a `size` is cut from the contents, which are read whole for it. With `meta.encoding` the contents are stored compressed: the answer carries `Content-Encoding` and is sent whole, with no `Range`.

```ts
function serveStatic(event: HamurEvent, options: ServeStaticOptions): Promise<Response | undefined>
interface ServeStaticOptions {
  getMeta(id: string): StaticMeta | undefined | Promise<StaticMeta | undefined>
  getContents(id: string): BodyInit | Promise<BodyInit>
  indexNames?: string[] // default ["/index.html"]
  fallthrough?: boolean // default true
}
interface StaticMeta {
  size?: number
  mtime?: Date | number
  etag?: string
  type?: string
  encoding?: string
}
```

@include samples/server/serve-static.ts

### `html`, `unsafeHTML`, `HtmlString`

`` html`…` `` builds markup from a template. Each interpolation is escaped (`&`, `<`, `>`, `"`, `'`), an array is joined after escaping its members, `null`, `undefined` and `false` render nothing, and an `HtmlString`, from `html` or `unsafeHTML`, is inserted as it is. `unsafeHTML(text)` marks `text` as markup you vouch for; never give it input from a request. A handler that returns an `HtmlString`, `raw` or not, answers `text/html; charset=utf-8`, with the status and headers set on the event, a `content-type` of its own among them; with `cache` the stored markup is answered the same way. The name is `unsafeHTML`, not `raw`, because `raw: true` on `defineHandler` already means that the body is left unread. `String(value)` gives the markup.

```ts
function html(strings: TemplateStringsArray, ...values: unknown[]): HtmlString
function unsafeHTML(text: string): HtmlString
interface HtmlString {
  readonly value: string
  toString(): string
}
```

### `rewriteHTML`, `HTMLRewriterElementHandler`, `RewriterElement`, `RewriterText`

`rewriteHTML(response, handlers)` streams an HTML response through the runtime's `HTMLRewriter`, with one `on(selector, handler)` for each entry of `handlers`, and returns the rewritten `Response`; the status and headers stay. It needs a global `HTMLRewriter`, which the bun and cloudflare presets have. A server file that imports it in a build for any other preset (node, vercel, netlify, …) fails the build, naming the definition that uses it, as `server/feed.ts#feed uses rewriteHTML, which needs HTMLRewriter (bun or cloudflare preset)`, or the file alone when it holds no definition. Where the global is missing at run time, it throws. The handler types are a subset of the runtime's: `element` and `text` handlers.

For Markdown at run time, `Bun.markdown.html()` is user code that works on the bun preset only; `hamur/markdown` renders on every preset.

```ts
function rewriteHTML(response: Response, handlers: Record<string, HTMLRewriterElementHandler>): Response
interface HTMLRewriterElementHandler {
  element?(element: RewriterElement): void | Promise<void>
  text?(text: RewriterText): void | Promise<void>
}
interface RewriterElement {
  readonly tagName: string
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  setAttribute(name: string, value: string): RewriterElement
  removeAttribute(name: string): RewriterElement
  before(content: string, options?: { html?: boolean }): RewriterElement // also after, prepend, append, replace, setInnerContent
  remove(): RewriterElement
  removeAndKeepContent(): RewriterElement
}
interface RewriterText {
  readonly text: string
  readonly lastInTextNode: boolean
  before(content: string, options?: { html?: boolean }): RewriterText // also after, replace
  remove(): RewriterText
}
```

@include samples/api/server-rewrite-html.ts

### `getUserAgent`, `getRequestGeo`, `UserAgent`, `UserAgentProduct`, `UserAgentDevice`, `UserAgentCpu`, `RequestGeo`

`getUserAgent(event)` parses the `User-Agent` header once per event. A part the request does not tell is absent, so `{}` for a bot that names no browser. `Sec-CH-UA`, `Sec-CH-UA-Mobile` and `Sec-CH-UA-Platform`, when the request has them, win over the string: the first brand that is not `Chromium` or a filler brand names the browser (`Google Chrome` is `Chrome`), the platform names the OS, and `?1` gives `mobile`. The hint's version is the major only, so the string's full version is kept when it starts with it. `isBot` is `true` for a user agent in Hamur's one bot table: link-preview and search crawlers, AI crawlers, `HeadlessChrome`, `Lighthouse`, `curl` and any `bot`, `crawler` or `spider` word. The table is the one `app.htmlLimitedBots` is built from; a bot there that reads `<head>` once is also buffered, and `Googlebot` is a bot that is not.

`getRequestGeo(event)` returns where the request came from, as the platform reports it, in one shape for every platform: cloudflare reads `request.cf`, vercel the `x-vercel-ip-*` headers (the city is percent-decoded), netlify `x-nf-geo`. `region` is the subdivision code without the country (`CA`), `latitude` and `longitude` are numbers, and a part the platform does not tell is absent. On bun, node and every other runtime it returns `{}`, because a client can send those headers there; behind a proxy that sets `cf-ipcountry`, set `server.trustProxy` and it returns `{ country }` (`XX` and `T1`, unknown and Tor, are no country). Both throw during a prerender, as `getRequestHeader` does.

```ts
function getUserAgent(event: HamurEvent): UserAgent
function getRequestGeo(event: HamurEvent): RequestGeo
interface UserAgent {
  ua: string // the header, "" when absent
  isBot: boolean
  browser: UserAgentProduct // { name?, version? }
  engine: UserAgentProduct
  os: UserAgentProduct
  device: UserAgentDevice
  cpu: UserAgentCpu
}
interface UserAgentProduct {
  name?: string
  version?: string
}
interface UserAgentDevice {
  type?: "mobile" | "tablet" | "desktop" | "console" | "tv" | "wearable"
  vendor?: string
  model?: string
}
interface UserAgentCpu {
  architecture?: "amd64" | "arm64" | "arm" | "ia32"
}
interface RequestGeo {
  country?: string
  region?: string
  city?: string
  latitude?: number
  longitude?: number
}
```

@include samples/api/server-request-facts.ts

### `useGlobalCss`

`useGlobalCss(event)` returns the URLs of the app's global CSS as a new array, in the order the page document links them, each once, so a server route that renders its own HTML document can link the same stylesheet. In a build it is `manifest.css`: the CSS imported by app plugins, route middleware and the error page, with `app.baseURL` and `app.buildAssetsDir` in each URL; a page's, layout's or app root's CSS is not in it. In `hamur dev` it is the `href` of each stylesheet link of the dev client tags, Bun's `/_bun/asset/<hash>.css`, which holds the CSS of every page. For an event the app handler did not create it returns `[]`.

```ts
function useGlobalCss(event: HamurEvent): string[]
```

@include samples/server/global-css.ts

### `getRouteRules`

The route rule of the request: the rules of every `routeRules` pattern that matches its path below `app.baseURL`, merged with the most specific last, as the app handler applied them. A handler called in process (a read, another handler) reads the rule of the request it runs in. The object and the plain objects and arrays in it are frozen copies; any other value, such as a `RegExp`, a class instance or a function, is the one from the config and is not frozen. A module rule key is typed by the module that declares it (see [`HamurModuleRouteRules`](/api-reference/kit#hamurmodulerouterules-routerulekey)); a key no module declares warns at build and is still kept, so it is readable here. A path outside `app.baseURL`, or an event the app handler did not route, gives `{}`.

```ts
function getRouteRules(event: HamurEvent): Readonly<RouteRule>
function getRouteRules(request: { method?: string; path: string; headers?: HeadersInit }): Readonly<RouteRule>
```

With `routeRules: { "/api/**": { headers: { a: "1" } }, "/api/x": { timeout: 5 } }`, a handler at `/api/x` reads `{ headers: { a: "1" }, timeout: 5 }`.

The request form gives the rule the running app's table has for a request that was not made: `path` is below `app.baseURL` and may carry a query, `method` defaults to `GET`, and method keys and conditions (header, cookie from the `cookie` header, query, host from the `host` header) are read as the handler reads them. Where no app handler exists it throws `getRouteRules({ path }) needs a running app handler; in a test, call matchRouteRules(routeRules, { path })`.

### `matchRouteRules`, `RouteRuleQuery`, `RouteRuleResult`

The pure match of a request against a `routeRules` table, by the code the app handler runs, for `bun test` without a server. It does not read the redirects file. A request-list entry's `route` is a rule key, so `patterns` is the test of whether a path is covered. Pass the app's `app.caseSensitive` as `caseSensitive` (default `true`); with `false` a key matches in any case.

```ts
function matchRouteRules(
  routeRules: RouteRuleTable,
  request: RouteRuleQuery,
  options?: { caseSensitive?: boolean },
): RouteRuleResult
interface RouteRuleQuery {
  method?: string
  path: string
  headers?: HeadersInit
  cookies?: Record<string, string>
  host?: string
}
interface RouteRuleResult {
  rule: RouteRule
  patterns: string[]
  params: Record<string, string>
  redirect?: { to: string; status: number }
  rewrite?: string
}
```

`rule` is the merged rule, the most specific key last; `patterns` lists the keys that applied, least specific first. `params` are the key params and captures of the rule that set `redirect`, else `rewrite`, else `proxy`. `redirect` is the answer after substitution, with the request's query kept as `keepsQuery` says; `rewrite` is the target app path with its query, one hop. `cookies` are used as given and `host` defaults to the `host` header.

With `routeRules: { "/blog/:slug": { redirect: "/posts/:slug" } }`, `matchRouteRules(routeRules, { path: "/blog/a?x=1" }).redirect` is `{ to: "/posts/a?x=1", status: 307 }`.

### `HTML_LIMITED_BOTS`

The default of `app.htmlLimitedBots`: the `user-agent` pattern of link-preview and indexing bots that run no script and read `<head>` once (`facebookexternalhit`, `Twitterbot`, `LinkedInBot`, `Slackbot`, `Discordbot`, `WhatsApp`, `bingbot`, `Bytespider` and others; not `Googlebot`, which runs scripts). A page request it matches is rendered whole before the answer is sent, so `useHead` calls made after a `Suspense` boundary land in `<head>`, and `event.context.htmlLimitedBot` is `true`. Extend it with `app: { htmlLimitedBots: new RegExp(HTML_LIMITED_BOTS.source + "|MyBot", "i") }`; `false` streams to every client.

```ts
const HTML_LIMITED_BOTS: RegExp
```

### `injectBefore`

A `TransformStream` for a `render:stream` hook, as in `hooks.hook("render:stream", (stream) => stream.pipeThrough(injectBefore("</head>", '<meta name="x">')))`: it writes `html` once, before the first `marker` of the stream, and finds a marker split across chunks. A stream without the marker passes through unchanged. Bytes that cannot start the marker are sent at once.

```ts
function injectBefore(marker: string, html: string): TransformStream<Uint8Array, Uint8Array>
```

### `readBody`, `readFormData`, `readBodyBytes`, `readValidatedBody`, `BodyOptions`

The body is read once per request and cached, so these functions and `readMultipart` can be mixed; `readBodyStream` and the multipart parser take the request stream itself, after which these functions throw `TypeError: the request body was already read`. A body over `maxBodySize` (default: `server.maxBodySize`, 1 MiB) fails with 413. `readBody` parses JSON, URL-encoded forms and multipart forms by the `content-type` and returns `undefined` for an empty body. `readValidatedBody` validates that value as `getValidatedQuery` does.

```ts
function readBody<T = unknown>(event: HamurEvent, options?: BodyOptions): Promise<T | undefined>
function readFormData(event: HamurEvent, options?: BodyOptions): Promise<FormData>
function readBodyBytes(event: HamurEvent, options?: BodyOptions): Promise<Uint8Array | undefined>
function readValidatedBody<T>(
  event: HamurEvent,
  validate: StandardSchemaV1<unknown, T>,
  options?: BodyOptions,
): Promise<T>
function readValidatedBody(
  event: HamurEvent,
  validate: (value: unknown) => boolean | undefined | void | Promise<boolean | undefined | void>,
  options?: BodyOptions,
): Promise<unknown>
function readValidatedBody<T>(
  event: HamurEvent,
  validate: (value: unknown) => T | Promise<T>,
  options?: BodyOptions,
): Promise<T>
interface BodyOptions {
  maxBodySize?: number
}
```

@include samples/api/server-body.ts

@include samples/server/post-create.ts

### `readBodyStream`

The guide is [Realtime](/realtime#streamed-uploads).

The request body as a stream, never buffered: `readBodyStream(event, { maxBodySize? })`. `maxBodySize` defaults to `server.maxBodySize`. A `content-length` above it errors the stream before the first read, and a chunked body errors once the bytes read pass it, both with 413 `Request body is too large`, and the request body is cancelled. A client that leaves mid-upload errors it with 400 `Request body was not completed`. Cancelling the returned stream cancels the request body. A request without a body gives an empty stream. The body can be read once: a second `readBodyStream`, or `readBody`, `readFormData`, `readBodyBytes` or `readMultipart` after it, throws `TypeError: the request body was already read`, and so does `readBodyStream` after any of them.

```ts
function readBodyStream(event: HamurEvent, options?: BodyOptions): ReadableStream<Uint8Array<ArrayBuffer>>
```

### `assertBodySize`

Sets the body limit of the request: every later read through the event (`readBody`, `readFormData`, `readBodyBytes`, `readMultipart`, a handler's input) is held to `limit` bytes, and a `content-length` above it fails at once with 413 `Request body is too large`. A `bodyLimit` route rule sets the same limit for its paths. A `limit` that is not a positive integer throws `assertBodySize limit must be a positive integer of bytes (got 0)`. The platform's own cap, `server.maxRequestBodySize`, still refuses a larger body first.

```ts
function assertBodySize(event: HamurEvent, limit: number): void
```

### `readValidatedForm`

Reads the body with `readFormData`, decodes it with `formToObject` of `hamur/app` (`a.b` and `a[0]` nest, a repeated name gives an array, `n:` and `b:` coerce, `""` is `undefined`) and validates it with a Standard Schema; issues answer 400 `Validation failed` with `data: { issues }`, as `readValidatedBody` does.

```ts
function readValidatedForm<T>(
  event: HamurEvent,
  schema: StandardSchemaV1<unknown, T>,
  options?: BodyOptions,
): Promise<T>
```

### `readMultipart`

Reads a `multipart/form-data` body with Hamur's streaming parser, the one an action's `formData()` uses, under `maxBodySize`, `maxFileSize` (default `maxBodySize`) and `maxFiles` (default 10); `onFile` gets each file part as a stream (see `FormDataOptions` in [`hamur/app`](/api-reference/app)). A `content-length` above `maxBodySize` fails with 413 before a byte is read; a streamed body, a file or a file count above its limit, or more than 1000 text fields, fails with 413 as soon as the limit is exceeded and cancels the remaining upload. A malformed body (boundary, part headers above 16 KiB, a name above 1024 characters, no closing boundary) fails with 400 `Invalid multipart body`. A URL-encoded body is read whole as `readFormData` does; another type fails with 415. The form is parsed once per request.

```ts
function readMultipart(event: HamurEvent, options?: FormDataOptions): Promise<FormData>
```

## Response

### `setHeader`, `setHeaders`, `appendHeader`

Set response headers on `event.response`; they are merged into whatever the handler returns. A value with CR, LF or NUL throws.

```ts
function setHeader(event: HamurEvent, name: string, value: string | number): void
function setHeaders(event: HamurEvent, headers: Record<string, string | number>): void
function appendHeader(event: HamurEvent, name: string, value: string | number): void
```

@include samples/server/robots.ts

### `setResponseStatus`

Sets the status of the response, 200 to 599, and optionally the status text.

```ts
function setResponseStatus(event: HamurEvent, code: number, text?: string): void
```

### `sendRedirect`

Returns a redirect `Response`; return it from the handler. `options` is the status, 300 to 399 with 302 as the default, or `{ status?, external? }`. An absolute `http:` or `https:` URL on the request's own origin is sent as it is. A target on another origin, `//host` and `\\host` included, needs `external: true`; without it the call answers a 500 and sends no `Location`. Any other scheme throws a `TypeError`. `external: true` sends the target as given, so validate a `?next=` value yourself before you pass it on.

```ts
function sendRedirect(
  event: HamurEvent,
  to: string,
  options?: number | { status?: number; external?: boolean },
): Response
```

@include samples/api/server-utils-response.ts

### `getCookie`, `setCookie`, `deleteCookie`, `getSignedCookie`, `setChunkedCookie`, `getChunkedCookie`, `deleteChunkedCookie`, `CookieOptions`, `SetCookieOptions`

`getCookie` reads a request cookie: it reads the request's header only, so after `setCookie` in the same request it still gives the old value, or `undefined`. Pass the value you set on to the code that needs it. `setCookie` adds a `Set-Cookie` header to the response; it replaces an earlier one for the same name, `Domain` (case and a leading dot ignored) and `Path` (default `/`) and keeps the others, so deleting `sid` at `/admin` and setting it at `/` sends both. `deleteCookie` expires one; it takes the same options except `maxAge` and `expires`. The value is written percent-encoded UTF-8, so `getCookie` reads back the string that was set; a lone surrogate, which UTF-8 cannot hold, reads back as U+FFFD.

| `CookieOptions`                     | Type                          |             |
| ----------------------------------- | ----------------------------- | ----------- |
| `domain`                            | `string`                      |             |
| `path`                              | `string`                      | default `/` |
| `expires`                           | `Date`                        |             |
| `maxAge`                            | `number`                      | seconds     |
| `httpOnly`, `secure`, `partitioned` | `boolean`                     |             |
| `sameSite`                          | `"lax" \| "strict" \| "none"` |             |

```ts
function getCookie(event: HamurEvent, name: string): string | undefined
function setCookie(event: HamurEvent, name: string, value: string, options?: CookieOptions): void
function deleteCookie(event: HamurEvent, name: string, options?: Omit<CookieOptions, "maxAge" | "expires">): void

// without the event: the request running now, through useEvent()
function getCookie(name: string): string | undefined
function setCookie(name: string, value: string, options?: CookieOptions): void
function deleteCookie(name: string, options?: Omit<CookieOptions, "maxAge" | "expires">): void
```

@include samples/api/server-cookie.ts

**Signed cookies.** `setCookie(event, name, value, { signed })` writes `<value>.<MAC>`, where the MAC is the base64url HMAC-SHA-256 (43 characters) of `<name>=<value>`; the name is inside the MAC, so a value copied to another cookie does not verify. `signed: true` signs with the app key `HAMUR_KEY`; a string or a list uses those secrets (each at least 32 characters, at most 8): the first signs, every one verifies, which is how a secret is rotated. The HMAC key is derived from the secret with its own HKDF `info`, so a key made for `seal`, a session or `csrf` never verifies a signed cookie. `setCookie` stays synchronous and returns `void`: the write is recorded, and the app handler signs it just before the answer is sent, so no `await` is needed. A later write to the same cookie (a `deleteCookie`, a plain `setCookie`) replaces it, as for any `setCookie`; a signing failure answers as the request's error, never as an unhandled rejection. A bad secret or a prefix error throws at the call. `getSignedCookie` returns the value, or `undefined` when the cookie is missing, has no MAC, or its MAC fails under every secret; it throws only for a bad secret list, or for the app key when the server has none and the cookie looks signed. A signed cookie is tamper-proof, not secret: the value is readable. Use `seal` for a value the browser must not read.

| `SetCookieOptions`            | Type                         |                                         |
| ----------------------------- | ---------------------------- | --------------------------------------- |
| everything in `CookieOptions` |                              |                                         |
| `signed`                      | `true \| string \| string[]` | `true`: the app key; else those secrets |

```ts
function setCookie(event: HamurEvent, name: string, value: string, options?: SetCookieOptions): void
function getSignedCookie(
  event: HamurEvent,
  name: string,
  secret?: true | string | string[],
): Promise<string | undefined>
```

@include samples/api/server-signed-cookie.ts

**Chunked cookies.** A value whose `name=value` passes 4096 bytes does not fit one cookie. `setChunkedCookie` writes it as `name=chunks-2`, `name.0` and `name.1`, each cookie at most 4096 bytes, with the attributes of `options` on all of them; a smaller value is one plain cookie. The `name=value` bytes of all the cookies together are at most 6144, so a value has at most 2 chunks, else it throws `TypeError: cookie "<name>" would need more than 6144 bytes; keep the data in a session store` and writes nothing. The limit keeps the `cookie` line of a request under the 8 KiB that nginx accepts by default, with 2 KiB left for the app's other cookies; keep more data in a session store. `getChunkedCookie` joins the chunks and returns `undefined` when the cookie is missing, a chunk is missing, or a chunk beyond the marker's count exists; a cookie that is not a marker is returned as it is. Writing a smaller value deletes the chunks it no longer needs (those of the request, and those set earlier in this response), and `deleteChunkedCookie` deletes the cookie and all its chunks. Cookie sessions (`useSession`) use these functions when their seal passes 4096 bytes. Signed cookies and chunks do not combine.

```ts
function setChunkedCookie(event: HamurEvent, name: string, value: string, options?: CookieOptions): void
function getChunkedCookie(event: HamurEvent, name: string): string | undefined
function deleteChunkedCookie(event: HamurEvent, name: string, options?: Omit<CookieOptions, "maxAge" | "expires">): void
```

@include samples/api/server-chunked-cookie.ts

**Prefixes.** A name that starts with `__Host-` or `__Secure-` (matched without regard to case, as browsers do) is checked by name, since the browser enforces the same rules and drops a cookie that breaks them. `__Host-` needs `secure: true`, `path` `/` (or none) and no `domain`; `__Secure-` needs `secure: true`. Otherwise `setCookie`, `deleteCookie` and `useCookie` throw `HAMUR_E2463 cookie "__Host-sid" needs secure, path "/" and no domain` or `HAMUR_E2463 cookie "__Secure-x" needs secure`, with the name as given. The rule reads the options, not the request, so it is the same under `hamur dev` on `http://localhost`; browsers other than Safari accept a `Secure` cookie from `http://localhost`.

### `createEventStream`, `EventStream`, `EventStreamOptions`, `EventPushOptions`, `EventStreamMessage`

Server-sent events. `push(data, { id, event, retry }?)` sends one event (a string as is, anything else as JSON) and writes the `id:`, `event:` and `retry:` lines before the `data:` lines; the second argument is what keeps `push({ id: 1 })` a data object. It returns a promise that resolves when the body's queue has room again, so `await push(...)` slows a fast producer to its reader; not awaiting it buffers as before. An `id` or `event` with CR, LF or NUL, or a `retry` that is not a non-negative integer of milliseconds, throws a `TypeError`. After the stream ended `push` writes nothing. `close()` ends the stream, and `send()` returns the `Response` to return from the handler. Closing the connection closes the stream. `onClosed(callback)` calls `callback` once when the stream ends by `close()`, a closed connection or an aborted request, or on the next microtask when the stream has already ended. `heartbeat` is the interval in milliseconds of the `: ping` comment written while the stream is open (default `15000`; `false` or `0` off); a ping is skipped while the body's queue is full.

**The generator form.** `createEventStream(event, source, options?)` with a function as the second argument returns the `Response` itself. `source(signal)` is an async generator (or any function returning an `AsyncIterable`); each `{ data, event?, id?, retry? }` it yields is one `push(data, { id, event, retry })`, with the same field checks, and the next value is pulled only once that push resolved, so a slow reader slows the generator. The end of the generator writes `event: end` with an empty `data:` line and closes the stream, which `$fetch.stream` reads as the end instead of reconnecting. A throw, or a yielded value that is not an object with `data` (`HAMUR_E2356 createEventStream source must yield objects with data`), writes `event: error` with the error as the client may see it (a `HamurError` keeps its status, message and `data`; anything else is `500 Internal Server Error` outside dev), goes to the `error` hook with `handled: false` and closes. A client that goes aborts `signal` and calls the iterator's `return()`, so the generator's `finally` runs once, at its next `yield`; code that waits long passes `signal` on. The heartbeat and the early abort hold as for the other form. Resuming is the handler's: read `getRequestHeader(event, "last-event-id")` and start after that id.

```ts
function createEventStream(event: HamurEvent, options?: EventStreamOptions): EventStream
function createEventStream(
  event: HamurEvent,
  source: (signal: AbortSignal) => AsyncIterable<EventStreamMessage>,
  options?: EventStreamOptions,
): Response
interface EventStreamMessage {
  data: unknown
  event?: string
  id?: string
  retry?: number
}
interface EventStreamOptions {
  heartbeat?: number | false
}
interface EventPushOptions {
  id?: string
  event?: string
  retry?: number
}
interface EventStream {
  push(data: unknown, options?: EventPushOptions): Promise<void>
  close(): void
  onClosed(callback: () => void): void
  send(): Response
}
```

@include samples/server/stream.ts

@include samples/api/server-stream-types.ts

@include samples/server/event-generator.ts

### `createStream`, `StreamWriter`, `CreateStreamOptions`

The guide, with the platform limits on one response, is [Realtime](/realtime#streamed-responses).

A streamed body written by a function: `createStream(event, write, { type? })` returns the `Response` at once and runs `write(s)` after it. `content-type` is `type`, else the type the handler set on `event.response`, else `application/octet-stream`; the answer also carries `cache-control: no-cache` and `x-accel-buffering: no`, and on `bun` has no idle timeout. `s.write(chunk)` sends a string (as UTF-8) or a `Uint8Array` and resolves when the body's queue has room again. `s.pipe(stream)` writes every chunk of a `ReadableStream` with the same backpressure and resolves when the source ended. `s.sleep(ms)` resolves after `ms`, or at once when the client goes. `s.onAbort(callback)` runs `callback` once when the client goes, or on the next microtask if it already has; the stream `pipe` reads is cancelled then, and a later `write` or `pipe` does nothing. The body ends when the promise `write` returned resolves. A throw or rejection errors the body, so the client sees a cut stream, and goes to the `error` hook with `handled: false`. A `type` that is not a string throws `HAMUR_E2357 createStream type must be a content type string`; a chunk that is neither string nor `Uint8Array` throws `HAMUR_E2358 createStream write takes a string or a Uint8Array`.

```ts
function createStream(
  event: HamurEvent,
  write: (s: StreamWriter) => void | Promise<void>,
  options?: CreateStreamOptions,
): Response
interface CreateStreamOptions {
  type?: string
}
interface StreamWriter {
  write(chunk: string | Uint8Array): Promise<void>
  pipe(stream: ReadableStream<string | Uint8Array>): Promise<void>
  sleep(ms: number): Promise<void>
  onAbort(callback: () => void): void
  readonly aborted: boolean
}
```

@include samples/server/create-stream.ts

### `WebSocketHooks`, `WebSocketOptions`, `WebSocketPeer`, `WebSocketData`, `UpgradeAnswer`

The guide, with the per-preset table, the origin check and hibernation, is [Realtime](/realtime#websockets-per-preset).

A WebSocket is the `websocket` key of `defineHandler`: `defineHandler({ route: "/_ws/chat", websocket: { open, message, close, error, origin } })`, a `GET` route that upgrades the request, with no `handler`, no client stub and no `_hamur/fn` endpoint, whose `middleware` and `handlerMiddleware` run before the upgrade. The `bun`, `node` and `cloudflare` presets serve it; building for any other preset fails with an error that names the route. A request that is not an upgrade gets 426. `websocket` takes the hooks, `origin`, with the values of `WebSocketOptions.origin` and the default `"same"`, `idleTimeout`, `ping`, `maxBackpressure`, `compress`, `schema` and `durableName`; any other key throws `websocket key "x" is not a key; use origin, upgrade, open, message, close, error, drain, idleTimeout, ping, maxBackpressure, compress, schema, durableName`. `WebSocketOptions.durableName(event)` returns the name of the `HamurWebSocket` Durable Object that holds the socket on `cloudflare` with `cloudflare.websocket: "durable"` (default `"hamur"`); it is not called elsewhere, and a value that is not a function throws `websocket durableName must be a function (got "room")`. `WebSocketOptions.compress` (boolean, default `false`) negotiates `permessage-deflate` when the client offers it: on `node` with no context takeover either way, on `bun` through Bun's `perMessageDeflate`, which the server turns on at start when a route sets it. Any other value throws `websocket compress must be true or false (got "yes")`. `WebSocketOptions.idleTimeout` (seconds, default `120`, `0` off) closes a peer that sent no frame (data, ping, pong or close) for that long with `1001` and reason `"idle timeout"`; `WebSocketOptions.ping` (seconds, default `30`, `0` off) sends a ping after that many seconds without a frame from the peer, and again every `ping` seconds, so a client that answers with a pong stays open. Each is an integer from 0 to 86400, else `websocket idleTimeout must be an integer from 0 to 86400 seconds (got -1)` (the same for `ping`), and `ping` must be below `idleTimeout` when both are on: `websocket ping (30) must be below idleTimeout (20), or 0`. `WebSocketOptions.maxBackpressure` (bytes, default `16777216`) closes a peer with more bytes buffered than that with `1008` and reason `"backpressure"`, a client that never reads among them; any value but a positive integer throws `websocket maxBackpressure must be a positive integer of bytes (got 0)`. On `cloudflare` workerd decides idle sockets, pings, buffering and compression: the four options are ignored, and the build logs `websocket idleTimeout, ping of /ws/chat (server/chat.ts#chat) are ignored on the cloudflare preset: workerd decides them` for a route whose `websocket` object literal sets any of them. The key needs a `route` (`websocket needs a route`) and refuses `input`, `output`, `events`, `raw` and `status` (`websocket cannot be used with input, output, events, raw or status: a socket has hooks, not an answer`). The hooks are `upgrade(event)`, `open(peer)`, `message(peer, message)`, `close(peer, code, reason)`, `error(peer, error)` and `drain(peer)`, which runs once each time the buffer of a peer that a `send` left with bytes buffered is empty again (never on `cloudflare`). Text frames arrive as strings and binary frames as `Uint8Array`. `WebSocketOptions.schema` (`{ message?, send? }`, Standard Schemas) makes the route speak JSON: a text frame is `JSON.parse`d and validated with `schema.message` before `message`, which gets the value; a binary frame (`WebSocket message must be a JSON text frame`), a frame that is not JSON (`WebSocket message is not JSON`) or one with issues (`Invalid WebSocket message`, the issues in `data.issues`) reaches `error` as a `HamurError` with status 400, `message` does not run and the socket stays open. On such a route `peer.send` sends every value, a string too, as `JSON.stringify(value)`; `schema.send` types it and is never run. A `peer.publish` or `publish` reaches the peers of a route with `schema` as the value's JSON text and other peers as the frame; on `bun`, which sends one frame to every subscriber, the JSON text goes to all while a schema route's peer holds the topic. Through `server.pubsub` only the frame travels, so publish objects, not strings, to a topic that schema routes hold. Without `schema`, `peer.send` of anything but a string, `ArrayBuffer` or `Uint8Array` throws `HAMUR_E2376 peer.send takes a string, ArrayBuffer or Uint8Array; set websocket.schema to send JSON values`. A `schema` that is not an object, or has another key, throws `websocket schema key "x" is not a key; use message, send`, and a value that is not a Standard Schema `websocket schema.message must be a Standard Schema` (the same for `send`). `connectWebSocket` of `hamur/app` is the typed client. A `WebSocketPeer` has `id`, `request`, `params`, `context`, `remoteAddress`, `peers`, `readyState`, `topics`, `send(data)`, which returns the bytes still buffered for the peer (`0` on `cloudflare`), `close(code?, reason?)`, `terminate()`, `subscribe(topic)`, `unsubscribe(topic)` and `publish(topic, data)`. `peer.publish` sends to every subscriber of the topic but the peer itself, and throws `HAMUR_E2366 topics starting "hamur:" are Hamur's own` for such a topic. `peer.subscribe` takes one, so check a topic name that came from the client: `hamur:notifications:…` topics carry private data. Subscribing twice is one subscription, unsubscribing a topic not held does nothing, and `topics` is a `ReadonlySet` of the topics held. A closed peer leaves all its topics before `close` runs. A topic is a non-empty string of at most 256 characters, else `HAMUR_E2365 WebSocket topic must be a non-empty string of at most 256 characters`. `WebSocketData` is `string | ArrayBuffer | Uint8Array`.

The handshake is refused with `403` and the message `WebSocket origin not allowed` before `open` runs when its `Origin` is not allowed. `WebSocketOptions.origin` is `"same"` (default: no `Origin`, the request's host, or an origin of `server.originCheck.allow`), `"any"`, a list of origins (each its own `URL.origin`, else the error `HAMUR_E2368`; an absent `Origin` also passes) or a function `(origin, event)` that returns whether to upgrade; `origin` is `null` when the header is absent.

`upgrade(event)` runs after the origin check and before the platform upgrade. It returns nothing to upgrade, a `Response` to refuse with it, or an `UpgradeAnswer` `{ headers?, protocol?, context? }`: `headers` go out with the `101`, `protocol` is sent as `Sec-WebSocket-Protocol` and must be one of the values the client offered in that header, and `context` is assigned into `event.context`, so `peer.context` holds it. A thrown `Response` refuses the same way, a thrown `createError(...)` answers with its status as a handler's throw does, and anything else thrown answers `500`; `open` never runs after a refusal. A `protocol` the client did not offer answers `500` and logs `upgrade() chose protocol "<p>" the client did not offer`. A header name or value that is not valid (a line break in it, for one) throws a `TypeError`, and a `Sec-WebSocket-Protocol` among `headers` is dropped: `protocol` is the only way to choose one.

`peer.remoteAddress` is what `getRequestIP(event)` gave at the upgrade, under `server.requestIP` (`CF-Connecting-IP` on `cloudflare`), or `undefined`. `peer.peers` is a `ReadonlySet` of the open peers of the same route in this process, Worker isolate or Durable Object, the peer included; a peer leaves it when its socket closes or errors. `peer.readyState` is `1` from `open`, `2` once `close()` or `terminate()` was called or a close frame arrived, and `3` when `close` runs. `peer.terminate()` ends the connection without a close frame and `close` runs with `1006`; a Worker cannot do that, so on `cloudflare` it closes with `1011` and the reason `"terminated"`.

@include samples/server/socket.ts

@include samples/api/server-websocket-types.ts

### `publish`

The guide to topics and `server.pubsub` is [Realtime](/realtime#topics-and-publish).

Sends `data` to every subscriber of `topic` in the process, from any handler, plugin, task or hook; a value that is not a string, `ArrayBuffer` or `Uint8Array` goes as its JSON text. It resolves when the local peers have it. On `cloudflare` with `cloudflare.websocket: "durable"` it calls the RPC `publish` of the `"hamur"` `HamurWebSocket` object only, so the peers of a route with `durableName` are reached by `peer.publish` or by `env.HAMUR_WS.get(env.HAMUR_WS.idFromName(name)).publish(topic, data)`; with `"worker"` it rejects, as `subscribe` and `peer.publish` throw, with `WebSocket topics need cloudflare.websocket: "durable": a Worker cannot send to a socket that another request accepted`. A topic that is not a non-empty string of at most 256 characters throws `HAMUR_E2365 WebSocket topic must be a non-empty string of at most 256 characters`, and a topic starting `hamur:`, which is Hamur's own, throws `HAMUR_E2366 topics starting "hamur:" are Hamur's own`; on a preset that runs no sockets it rejects with `publish needs a preset that runs WebSockets (bun, node, cloudflare); this server runs on "netlify"`.

```ts
function publish(topic: string, data: string | ArrayBuffer | Uint8Array | unknown): Promise<void>
```

### `subscribe`

Reads a topic in server code, most often in a live handler that pushes it to browsers: `for await (const message of subscribe("doc:42", { signal })) yield message`. It yields each message `publish` or `peer.publish` sends to `topic` after the call: a string, a `Uint8Array` (an `ArrayBuffer` arrives as one), or the value parsed back from the JSON text `publish` wrote for anything else. It reaches what `publish` reaches: on `bun`, `node` and `hamur dev` the process and, with `server.pubsub`, the other instances; on `cloudflare` with `cloudflare.websocket: "durable"` the `"hamur"` `HamurWebSocket` object, through its RPC `subscribe(topic)`, which returns a `ReadableStream`. It ends when `signal` aborts. A reader more than 256 messages behind ends with `subscribe("doc:42") fell 256 messages behind; the stream ends`, and a live handler's client reconnects. It takes topics starting `hamur:`. The topic rule throws as for `publish`, and so do the refusals, at the call: `WebSocket topics need cloudflare.websocket: "durable": a Worker cannot send to a socket that another request accepted` with `"worker"`, `publish needs a preset that runs WebSockets (bun, node, cloudflare); this server runs on "netlify"` on a preset that runs no sockets.

```ts
function subscribe(topic: string, options: { signal: AbortSignal }): AsyncIterable<unknown>
```

### `presence`

Keeps a topic's member list in server code, most often in a live handler that shows who is here: `for await (const members of presence("room:1", { id: user.id, data: { name } }, { signal })) yield members`. It joins `member` to the list of `topic` at the call and yields the list at once and on every change: sorted by `id`, one entry per `id` however many connections hold it, so two tabs of one user count once. An `id` held in this process shows the member of its latest join still held. A reader that is slow gets the latest list, never a backlog. The member leaves when `signal` aborts or a `for await` breaks. It reaches what `publish` reaches: on `bun`, `node` and `hamur dev` the process and, with `server.pubsub`, the other instances, where each instance sends its members of the topic on `<prefix>presence:<topic>` on every change and every 15 s, and the members of an instance that stopped are dropped 45 s after its last one; on `cloudflare` with `cloudflare.websocket: "durable"` the `"hamur"` `HamurWebSocket` object holds the list, through its RPC `presence(topic, member, key?)`, which returns a `ReadableStream`, and `leavePresence(key)`. A topic holds at most 1000 members; one more `id` is refused with a `HamurError` of status 503, `presence("room:1") has 1000 members, its limit; the join is refused`, thrown at the call (on `cloudflare` by the first read). A member that is not JSON, or with which the members joined in the process (on `cloudflare` the object) would be more than 16 MiB of JSON text, is refused the same way with `TypeError: presence("room:1") members must encode as JSON of at most 16777216 characters; the join is refused`. It takes topics starting `hamur:`. The topic rule and the refusals throw as for `subscribe`, at the call.

```ts
function presence<M extends { id: string; data?: unknown }>(
  topic: string,
  member: M,
  options: { signal: AbortSignal },
): AsyncIterable<M[]>
```

### `JsonRpcOptions`

The `jsonRpc` key of `defineHandler`: `methods`, an object of handlers made with `defineHandler` (none with `route`, `raw`, `websocket`, `batch` or `jsonRpc`), each called in process with the request's `params` as its input; and `maxBatchSize`, a positive integer, default `50`. Without `websocket` the route answers `POST` with `content-type: application/json` (`405` and `415` otherwise), behind the origin check and `server.maxBodySize`, with `200` and the JSON answer or `204` when every request was a notification. With `websocket` each text frame is one request or batch, answered on the same peer, and a binary frame answers `-32600`. Errors: `-32700` (not JSON, `id: null`), `-32600` (not a request object, an empty batch, a batch above `maxBatchSize`, `params` that is neither an array nor an object), `-32601`, `-32602` with `data: { issues }` from `input`, `-32000` with the message and `data: { status, data }` of a `HamurError` or `fail()`, `-32603` `Internal error` for any other throw (its message in dev), which reaches the `error` hook with `phase: "function"`. OpenAPI lists no JSON-RPC route, and a client import of one fails with `<file> imports rpc from "#server", but it is a JSON-RPC route: it answers a URL, not a call`.

```ts
interface JsonRpcOptions {
  methods: Record<string, Handler<any, any>>
  maxBatchSize?: number // default 50
}
```

### `McpEndpoint`, `McpResource`, `McpPromptMessage`, `McpContent`, `MCP_PROTOCOL_VERSIONS`, `ToolAnnotations`

The `mcp` key of `defineHandler`, behind `experimental.mcp`. `tools` is an object literal of handlers made with `defineHandler` (none with `route`, `raw`, `websocket`, `batch`, `live`, `jsonRpc` or `mcp`, each with `meta.description` and an `input` whose JSON Schema is an object), or `{ handler, annotations }`. `resources` maps a name to `{ uri, mimeType?, handler }` or `{ uriTemplate, mimeType?, handler }`, the template RFC 6570 level 1 (`{name}` only), whose variables are the handler's input. `prompts` maps a name to a handler whose input fields are strings (a field of another type fails `tsc -b`); it returns a string or `McpPromptMessage[]`. `instructions` is the string `server/discover` and `initialize` answer. `resourceMetadata` serves RFC 9728 metadata at `/.well-known/oauth-protected-resource<baseURL><route>` and names it in the `WWW-Authenticate` of a `401` for the endpoint. The route answers MCP's stateless Streamable HTTP for the revisions of `MCP_PROTOCOL_VERSIONS`, newest first; a tool call, a resource read and a prompt run their handler in process. `ToolAnnotations` are the hints a tool lists, by default from its `method`. Every message, status and check is on the [MCP](/mcp) page.

```ts
interface McpEndpoint {
  tools?: Record<string, Handler<any, any> | { handler: Handler<any, any>; annotations?: ToolAnnotations }>
  resources?: Record<string, McpResource>
  prompts?: Record<string, Handler<Record<string, string | undefined> | undefined, string | McpPromptMessage[]>>
  instructions?: string
  resourceMetadata?: { authorizationServers: string[]; scopesSupported?: string[] }
}
type McpResource = ({ uri: string } | { uriTemplate: string }) & { mimeType?: string; handler: Handler<any, any> }
type McpContent = { type: "text"; text: string } | { type: "image" | "audio"; data: string; mimeType: string }
interface McpPromptMessage {
  role: "user" | "assistant"
  content: string | McpContent
}
const MCP_PROTOCOL_VERSIONS: readonly ["2026-07-28", "2025-11-25"]
interface ToolAnnotations {
  title?: string
  readOnlyHint?: boolean
  destructiveHint?: boolean
  idempotentHint?: boolean
  openWorldHint?: boolean
}
```

### `isSocketEvent`

True once the platform took the event's socket: the event is then the upgrade event that the socket hooks reach (through `peer.context`, or a step that kept it), whose answer is gone, so a header or cookie set on it reaches nobody. It is false in the request steps and middleware before the upgrade, for a refused upgrade and for any ordinary request. `@hamur/auth` reads it to keep the user session read-only in socket hooks.

```ts
function isSocketEvent(event: HamurEvent): boolean
```

## GraphQL

### `defineResolvers`, `defineScalar`, `defineGraphQLContext`, `GraphQLResolvers`, `GraphQLScalar`, `GraphQLContextFactory`

Used in `server/graphql/*.resolver.ts` and `server/graphql/context.ts` when `server.graphql` is on. The [GraphQL guide](/graphql) covers the files, the config and the endpoint. `defineResolvers` maps type names to field resolvers (an object type), `{ __resolveType }` (an interface or union) or a `defineScalar` result (a custom scalar). A field of the subscription root is `{ subscribe, resolve? }`: `subscribe` returns an `AsyncIterable` of events, and `resolve(event, args, context, info)`, when given, maps each event; without it the event's field of the same name is read. A field without a resolver reads `parent[fieldName]`. A field defined in two files, a key that is not in the schema and a root field without a resolver (a subscription field without `subscribe`) fail the first GraphQL request, naming the files.

```ts
function defineResolvers(resolvers: GraphQLResolvers): GraphQLResolvers
function defineScalar<Internal, External>(scalar: {
  serialize(value: Internal): External
  parseValue(value: unknown): Internal
  parseLiteral?(node: ConstValueNode): Internal
}): GraphQLScalar<Internal, External>
function defineGraphQLContext<T extends object>(
  factory: (event: HamurEvent) => T | Promise<T>,
): GraphQLContextFactory<T>
```

The context of a resolver is `{ event }` merged with the result of the factory, which runs once per request after server middleware.

### `FieldResolver`, `ResolveType`, `GraphQLResolveInfo`, `GraphQLContext`

```ts
type FieldResolver<Parent, Args, Result> = (
  parent: Parent,
  args: Args,
  context: GraphQLContext & { event: HamurEvent },
  info: GraphQLResolveInfo,
) => Result | Promise<Result>
type ResolveType = (
  value: any,
  context: GraphQLContext & { event: HamurEvent },
  info: GraphQLResolveInfo,
) => string | Promise<string>
```

| `GraphQLResolveInfo`       | Type                                                               |                                                                 |
| -------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------- |
| `fieldName`                | `string`                                                           |                                                                 |
| `coordinate`               | `string`                                                           | schema coordinate, `"Post.author"`                              |
| `path`                     | `ReadonlyArray<string \| number>`                                  | response path, list indexes included                            |
| `parentType`, `returnType` | `string`                                                           | `returnType` is written like `"[Post!]!"`                       |
| `operation`                | `{ kind: "query" \| "mutation" \| "subscription"; name?: string }` |                                                                 |
| `variables`                | `Readonly<Record<string, unknown>>`                                | coerced variable values                                         |
| `directives`               | `ReadonlyArray<{ name: string; args: Record<string, unknown> }>`   | custom directives applied to the field in the schema            |
| `signal`                   | `AbortSignal`                                                      | aborts with the request; no further resolver is called after it |

`GraphQLContext` is an empty interface; the context a resolver gets is `{ event }` merged with the result of the factory. Typegen makes it extend the return type of `server/graphql/context.ts`.

### `GraphQLSchemaTypes`, `GraphQLFields`, `GraphQLModels`, `GraphQLModel`, `GraphQLScalars`, `GraphQLScalarInternal`, `GraphQLScalarExternal`

Typegen writes `.hamur/types/graphql.d.ts` from the schema while `server.graphql` is on: `GraphQLSchemaTypes` holds the shape of every object, interface, union and input type, `GraphQLFields` the `parent`, `args` and `result` of every field, so `defineResolvers` types each resolver without annotations. With no generated file, `GraphQLResolvers` accepts any type name.

```ts
declare module "hamur/server" {
  interface GraphQLModels { Post: PostRow }                          // the value Post resolvers pass around
  interface GraphQLScalars { DateTime: { internal: Date; external: string } }
}
type GraphQLModel<N extends string>          // GraphQLModels[N], else GraphQLSchemaTypes[N]; an interface or union: its possible types' models
type GraphQLScalarInternal<N extends string> // GraphQLScalars[N]["internal"], else unknown
type GraphQLScalarExternal<N extends string> // GraphQLScalars[N]["external"], else unknown
```

### `GraphQLError`

```ts
class GraphQLError extends Error {
  constructor(message: string, options?: { extensions?: Record<string, unknown>; cause?: unknown })
  extensions: Record<string, unknown>
}
```

Throw it from a resolver to answer with that message and `extensions`. A thrown `HamurError` keeps its message and answers with `extensions: { status, data? }`. Any other thrown value becomes `Internal server error` with `extensions.code: "INTERNAL_SERVER_ERROR"` when `server.graphql.maskErrors` is on (the default in a build) and is passed to the `error` server hook. The HTTP status stays 200: it is a field error.

## Errors and fetching

### `createError`, `isHamurError`, `HamurError`, `CreateErrorOptions`

The same functions as in [`hamur/app`](/api-reference/app). In a handler, a thrown `HamurError` answers with its status, its `statusText` as the status line text, and a JSON body `{ status, statusText?, message, data? }` (`statusText` only when it is not the default text of the status), or the error page for a browser that asks for HTML; these negotiated answers carry `Vary: Accept`. The `FetchError` of a `$fetch` to the app's own URL answers with the status it got. Every other thrown value answers 500, also one with a `status` or `statusCode`, with `Internal Server Error` as the message in production and its own message in dev, and no `data`. A response with status 101, 204, 205 or 304, and every answer to `HEAD`, has no body.

@include samples/api/server-error.ts

### `notFound`, `forbidden`, `unauthorized`

The same functions as in [`hamur/app`](/api-reference/app): each throws the `HamurError` of status 404, 403 or 401, with `message` or the status text as its message, and returns `never`. In a server route, server middleware or a handler the answer is that error, as for any thrown `HamurError`.

### `FetchData`, `RouteInput`, `HamurFetchRoutes`

The same types as in [`hamur/app`](/api-reference/app): `FetchData<"/api/posts/1">` is the type `$fetch("/api/posts/1")` resolves to, `RouteInput<"/api/posts", "POST">` the `body` it takes, both `unknown` for a URL no route matches.

### `$fetch`, `createFetch`, `FetchError`, `$Fetch`, `FetchOptions`, `FetchResult`, `ResponseType`, `CreateFetchOptions`, `AppFetch`, `ForwardedCookies`, `FetchContext`, `FetchHook`, `ServerSentEvent`

The same client as in [`hamur/app`](/api-reference/app), here always the in-process one: `$fetch("/api/posts")` calls the app without a socket. `createFetch<R = HamurFetchRoutes>({ local, event, baseURL, binding })` makes a client of your own; `event` makes it forward the request's `cookie` and `authorization` headers, and `baseURL` is put before a URL starting with `/` when a call passes no `baseURL` of its own (the app's `app.baseURL` for the `$fetch` of a running app). `CreateFetchOptions` is the type of that argument, `AppFetch` is `(request: Request) => Promise<Response>` (what `local` returns) and `ForwardedCookies` is the `cookies` option: `{ forward(lines: string[], url: string, method: string): void; header(): string | null }`. With `cookies`, an in-process call sends `cookies.header()` as its `cookie` and hands the answer's `set-cookie` lines to `cookies.forward(lines, url, method)`; `useFetch` and `useApp().fetch` use it to add those cookies to the page response. `hooks` returns the server hooks whose `fetch:request` and `fetch:response` run for each call. These options are this `createFetch`'s only: the [`hamur/app`](/api-reference/app) one takes `AppFetchOptions`, `baseURL` alone. `$fetch.stream(url, options?)` and `ServerSentEvent` are those of [`hamur/app`](/api-reference/app), the request going through the in-process `$fetch`. `binding` (the `hamur/server` `createFetch` only) is the name of a Cloudflare service binding: URLs starting with `/` call `env[binding].fetch(request)` instead of `local`, with the host of `event` or `http://localhost`; it throws `createFetch binding needs the cloudflare preset` on another preset and `createFetch binding "<name>" is not in the env; declare it in services of the wrangler config` when the env lacks it. `R` types the client by another app's route table, `import("../api/.hamur/types/fetch-routes").HamurAppRoutes`. A binding call forwards no `cookie` or `authorization` from `event` (pass them in `headers`), only the request id.

@include samples/server/fetch.ts

## Sessions and security

### `useSession`, `SessionOptions`, `Session`, `SessionData`

A session kept in an encrypted cookie. A tampered or expired cookie reads as an empty session. Calling it twice in one request with the same cookie name returns the same session; other options for that name throw.

```ts
function useSession<T extends SessionData = SessionData, F extends Record<string, unknown> = Record<string, unknown>>(
  event: HamurEvent,
  options?: SessionOptions,
): Promise<Session<T, F>>
```

| `SessionOptions` | Type                                           |                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `password`       | `string \| string[]`                           | at least 32 characters; a list of 1 to 8 rotates: the first seals, every entry opens; default the app key `HAMUR_KEY` (see `seal`)                                                                                                                                                                                                                                                                                                                                            |
| `name`           | `string`                                       | cookie name, default `__Host-hamur-session`; `hamur-session` when `cookie` has a `domain`, a `path` other than `/` or `secure: false`                                                                                                                                                                                                                                                                                                                                         |
| `maxAge`         | `number`                                       | seconds, at least 1                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `cookie`         | `CookieOptions` without `maxAge` and `expires` | defaults `path: "/"`, `httpOnly`, `secure`, `sameSite: "lax"`                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `storage`        | `string`                                       | a storage mount, the session store: the cookie holds only the sealed id and the data lives under `<name>:<id>` with a `ttl` of what is left of `maxAge` or `idleTimeout`, one of which is then required. The mount `session` defaults to `fs` at `.data/sessions` on bun, node, under `hamur dev` and in the prerender, to `cloudflare-kv` binding `SESSION` on cloudflare when the wrangler config declares it, and to nothing on vercel and netlify (set `storage.session`) |
| `idleTimeout`    | `number`                                       | seconds, a whole number of at least 1: a session not used for that long reads as empty. `maxAge` counts from creation, `idleTimeout` from the last use, and whichever ends first wins                                                                                                                                                                                                                                                                                         |
| `header`         | `string`                                       | a request header name: the sealed value is read from that header and written to the same response header, and no cookie is read, set or deleted (for clients without cookies)                                                                                                                                                                                                                                                                                                 |

A `Session<T, F>` has `id`, `data`, `update(patch)`, which merges and writes the cookie, `regenerate({ data })`, which gives it a new id and a full `maxAge`, keeps the data unless `data` replaces it, writes the cookie and invalidates CSRF tokens bound to the old id, and `clear()`, which empties it, gives it a new id and deletes the cookie. `rotated` is `true` when the cookie opened with a password other than the first of the list; the next `update` seals it with the first. `SessionData` is `Record<string, unknown>`. Call `regenerate()` on every login and privilege change, never trust keys written before the login (`regenerate({ data: {} })` starts clean), and never key your own records by the id from before it. A request still carrying the old cookie can only write the old id with the old data back, never the login. A write after `maxAge` has run out deletes the cookie, as `clear()` does.

`flash(key, value)` keeps a value apart from `data` for a later request, and `consumeFlash(key)` returns it once: the request that consumes it removes it in its write, so the next request gets `undefined`. A flash set before a redirect is on the next page; `F` types the keys and values (`Session<Data, { notice: string }>`), and `session.data` never shows one. `consumeFlash` returns a value flashed earlier in the same request, returns `undefined` and writes nothing when the key has none, and a flash of the same key replaces the earlier one. The value goes through the payload serializer in a cookie as in a store, so `Date`, `Map`, `Set` and `BigInt` come back as they went in; the value is copied at the call, so later changes to your object change nothing; one the serializer refuses throws at the `flash` call with its path (`TypeError: Cannot serialize a function at flash.notice`), and `undefined` throws `HAMUR_E2278 session.flash needs a value; undefined cannot be stored`. A key that is not a string throws `HAMUR_E2277 session.flash key must be a string` (`session.consumeFlash key must be a string`). In a cookie session the flash counts toward the 4096 bytes; a storage session writes it with the data. `regenerate()` keeps the flash values, `clear()` drops them, and a refresh with `idleTimeout` neither consumes nor drops one. Concurrent requests: a cookie session cannot tell, so two requests that carry the same cookie both receive the flash, and the response that lands last decides what the client keeps: a request that updated or only refreshed (`idleTimeout`) carries the flash it loaded, so it can bring back a flash another request consumed and drop one another request set. A storage session applies the flashes and consumes of a request to the entry as it re-reads it just before the write, key by key, so a write never brings back a flash another request already consumed and never drops one another request set (a consume removes the key only while the entry still holds the value the request read); the store has no compare-and-set, so two requests that both read the entry before either writes both receive the flash.

With `idleTimeout`, a read after more than half of it has passed since the session was last used seals it again, so a client that uses the seal it is given refreshes at most once per half interval. A cookie session sets the cookie again with the data that request loaded (a stateless cookie cannot do otherwise, and no cookie session can be revoked: use `storage` for that). A storage session only re-issues the seal and writes nothing to the store, because the key's `ttl` is what is left of `maxAge`; without `maxAge` the refresh renews the `ttl` of the entry as it is stored. An idle-expired seal reads as empty and is dropped; its entry is left to its `ttl`. With `header`, the response carries the new seal in that header whenever a cookie would be set, with an empty value when the client should drop it (`clear()`, an idle-expired seal), and never a `Set-Cookie`. The name is lower-cased and must not be `cookie`, `set-cookie`, `authorization`, `proxy-authorization`, `host`, `transfer-encoding`, `connection`, `keep-alive`, `upgrade`, `te`, `trailer`, `location`, `vary`, `cache-control`, or begin with `content-` or `access-control-`; a header seal does not open as a cookie seal. An answer that carries a session header is `Cache-Control: private, no-store` and is never stored by a cache; one that read a header session varies on that header. The header is a bearer token, not an ambient credential: the origin check still judges the request as for any other, a non-browser client that sends no `Origin` passes it, and `csrf()` is not needed for the header. A route that answers other origins must expose the header: list it in the CORS `exposeHeaders`.

With `storage`, the store is read once, at the first `useSession` of a request, and a request that only reads writes nothing. Every `update`, `regenerate` and `clear` of a request lands in one write, made before the response is sent, so a login that redirects is stored when the next page asks; a write after that throws. A failed write answers as an error without the session cookie. `regenerate()` and `clear()` mark the old key as ended, and removing `<name>:<id>` from the mount logs that session out; a request still running reads the entry again just before its write, and when the session has ended it writes nothing and deletes its cookie. The requests of one process take turns on an entry, so a session that `regenerate()` or `clear()` ended there stays ended. No storage driver has a compare-and-set, so on every driver one window is left: when another instance ends the session, or its key is removed from the mount, between that read and the write after it, the write brings the session back until it is ended again or its `ttl` runs out. Concurrent requests of one live session: the last write wins. On cloudflare, KV takes one write per second per key, and its window is about 60 seconds, in which a request at another location can still read the session and write it back; a `db` or `redis` mount keeps the window to the time between one read and one write. The default `fs` store keeps its files private (`0600`) and removes expired ones.

@include samples/server/login.ts

@include samples/server/me.ts

@include samples/api/server-session-types.ts

### `csrf`, `CsrfOptions`

Signed double-submit CSRF protection. A safe method (`GET`, `HEAD`, `OPTIONS`, `QUERY`) gets a token to embed in the page, and sets the cookie. A cross-origin `QUERY` is allowed only when CORS `methods` lists it. Any other method must send the same valid token in the `x-csrf-token` header or the `_csrf` form field, else the call throws a 403. Pass `session` to bind the token to a session.

```ts
function csrf(event: HamurEvent, options?: CsrfOptions): Promise<string>
interface CsrfOptions {
  secret?: string
  maxBodySize?: number
  secure?: boolean
  session?: Pick<Session, "id">
}
```

`secret` is at least 32 characters; without it the tokens are signed with a key derived from the app key `HAMUR_KEY` (see `seal`), and every key of a rotated list verifies them. `secure` defaults to whether the request is `https:`; when it is true the cookie is `__Host-hamur-csrf`.

@include samples/server/csrf-form.ts

@include samples/api/server-csrf-options.ts

### `hashPassword`, `verifyPassword`, `needsRehash`

Password hashes in one format on every preset: `hashPassword` writes `$pbkdf2-sha256$i=600000$<salt>$<hash>` (PBKDF2-HMAC-SHA-256, a 16-byte random salt, a 32-byte key, PHC B64), so a hash made on one preset verifies on any other.

```ts
function hashPassword(password: string): Promise<string>
function verifyPassword(hash: string, password: string): Promise<boolean>
function needsRehash(hash: string): boolean
```

The password is hashed as the UTF-8 bytes of its NFC form, so two spellings of one accented letter match. An empty password or one over 4096 UTF-8 bytes makes `hashPassword` throw a `HamurError` with status 400; `verifyPassword` returns `false` for both. The parameters come from config, `server.passwordHash: { algorithm?: "pbkdf2-sha256" | "argon2id", iterations?: number }`: `iterations` is an integer from 600000 to 10000000 (default 600000), and `argon2id` (through `Bun.password`) builds on the bun preset only. On cloudflare, where Workers refuse more than 100000 PBKDF2 iterations in Web Crypto, Hamur computes the same function in JavaScript, which costs CPU time on every login.

`verifyPassword` reads `$pbkdf2-sha256$` strings, `$argon2id$` strings on bun (elsewhere it throws `argon2id hashes verify only on the bun preset`), and the `$scrypt$` strings nuxt-auth-utils writes, so a Nuxt app's users can log in after the move. A string it cannot read returns `false` and logs one warning naming only its id. The comparison is constant-time. On `static` both functions throw: there is no server.

`needsRehash` is `true` for a `$scrypt$` string, for another algorithm than the configured one, for fewer iterations than configured and for an unreadable string; never for more iterations. After a successful login, hash the password again when it is `true` and store the new string.

### `seal`, `unseal`

Encrypts a value into a URL-safe string and opens it again, for a value that leaves the server and must come back unchanged and unread: an invite link, a reset token, a value in a hidden field.

```ts
function seal(
  value: unknown,
  options?: { password?: string | string[]; purpose?: string; ttl?: number },
): Promise<string>
function unseal<T = unknown>(
  sealed: string,
  options?: { password?: string | string[]; purpose?: string },
): Promise<T | undefined>
```

The string is `2.<salt>.<iv>.<ciphertext>` in base64url, AES-GCM-256 under a key derived from the password, with `purpose` (default `"hamur-seal"`) bound to it: `unseal` with another purpose gives `undefined`, and so does a session cookie, which uses another key. The value goes through the payload serializer, so `Date`, `Map`, `Set` and `BigInt` come back as they went in; a value it refuses throws its error naming the path (`value.user.save`). `ttl` is a positive integer of seconds after which `unseal` gives `undefined`. A value whose sealed form would be over 1 MiB throws `HAMUR_E2274 seal value is too large: sealed it would be over 1 MiB, which unseal refuses`.

`password` defaults to the app key `HAMUR_KEY`. A given password follows `useSession`'s rules: at least 32 characters, a list of at most 8, the first seals and every entry opens. A purpose starting with `hamur-` is Hamur's own and throws `HAMUR_E2267 seal purpose "hamur-oauth" is reserved for Hamur`. `unseal` gives `undefined` for anything malformed, tampered with, expired, over 1 MiB or sealed under another password or purpose; it never throws for its input.

`HAMUR_KEY` is one key, 32 bytes in base64 or base64url, or a comma-separated list of at most 8 (`HAMUR_KEY=<new>,<old>` rotates: the first seals, every entry opens). A server with a malformed `HAMUR_KEY` does not start (`HAMUR_KEY must be 32 bytes of base64`, `HAMUR_KEY holds at most 8 keys`). Without it, `hamur dev` makes one key when it starts, keeps it across server rebuilds and warns once; a built server and a production prerender throw `HAMUR_KEY is not set; run hamur create-key --env, or set it in the deployment` at the first call that needs the key. On cloudflare the key is read from the Worker's env at the first request.

### `signURL`, `verifySignedURL`

Signs an app path so a link mailed or handed out can be checked when it comes back: an unsubscribe or confirm link that changes state must not be forged, edited or replayed forever.

```ts
function signURL(path: string, options?: { ttl?: number; purpose?: string }): Promise<string>
function verifySignedURL(event: HamurEvent, options?: { purpose?: string }): Promise<void>
```

`signURL` returns the path with `expires=<unix seconds>&signature=<base64url HMAC-SHA-256>` appended to its query. `ttl` is a positive integer of seconds, default 3600. The key is derived from the app key `HAMUR_KEY` and `purpose`, so a link signed for one purpose does not verify for another. The signature covers the path and the whole query sorted by key, so a changed or added parameter fails and the order of the parameters does not matter. A path that is not an app path throws `HAMUR_E2292 signURL takes an app path that starts with "/" (got "https://x")`. The path is the one the request will carry, `baseURL` included.

`verifySignedURL` checks the request's own URL. A missing, wrong or expired signature throws a 403 `Invalid or expired link`; expiry is read from the server's clock, and the signature is compared in constant time against every key of `HAMUR_KEY`, so links signed before a key rotation keep verifying until the old key is dropped.

### `withLock`

Runs a function on at most one caller at a time across every instance that shares a storage mount: a scheduled task on several machines, or a job that must not overlap itself.

```ts
function withLock<R>(
  key: string,
  fn: () => Promise<R>,
  options?: { ttl?: number; storage?: string },
): Promise<{ ran: true; value: R } | { ran: false }>
```

`withLock` takes `lock:<key>` on the mount `storage` (default `"data"`) with a value of this caller, runs `fn` and releases the lock, also when `fn` throws or is aborted, whose error then reaches the caller. While another caller holds the lock it answers `{ ran: false }` at once without running `fn`; it never waits. `ttl` is a positive integer of seconds, default 60: a holder that crashed frees the lock after it. A `fn` that runs longer than `ttl` no longer holds the lock, and does not remove the lock a later caller took. When the storage answers only after `ttl`, `fn` does not run and the answer is `{ ran: false }`.

The mount must give an atomic increment: `redis`, `db` or `sqlite` on every preset, and `memory` or `fs` under `hamur dev`, in tests and on the bun and node presets, where the lock holds in one process. Any other mount throws at the first call, before `fn` runs: `withLock needs an atomic increment; storage "data" uses fs on the cloudflare preset; mount it on redis, db or sqlite`. So does a `memory` mount with `max` or `maxBytes`, which can drop a lock that is still held.

### `signJWT`, `verifyJWT`, `JWTError`, `JWTAlgorithm`, `JWTKey`, `JWTPayload`

Signs and verifies JSON Web Tokens (compact JWS) on Web Crypto, the same on every preset, and verifies against a key list or a JWKS URL.

```ts
type JWTAlgorithm =
  | "HS256"
  | "HS384"
  | "HS512"
  | "RS256"
  | "RS384"
  | "RS512"
  | "PS256"
  | "PS384"
  | "PS512"
  | "ES256"
  | "ES384"
  | "Ed25519"
  | "EdDSA"
type JWTKey = CryptoKey | JsonWebKey | string | Uint8Array
interface JWTPayload {
  iss?: string
  sub?: string
  aud?: string | string[]
  exp?: number
  nbf?: number
  iat?: number
  jti?: string
  [claim: string]: unknown
}

function signJWT(
  payload: JWTPayload,
  key: JWTKey,
  options: {
    alg: JWTAlgorithm
    expiresIn?: number
    notBefore?: number
    issuer?: string
    audience?: string | string[]
    subject?: string
    kid?: string
    jti?: boolean | string
    typ?: string
  },
): Promise<string>
function verifyJWT<T extends JWTPayload = JWTPayload>(
  token: string,
  key: JWTKey | JWTKey[] | { jwksUri: string; cacheTtl?: number },
  options: {
    algorithms: JWTAlgorithm[]
    issuer?: string | string[]
    audience?: string | string[]
    subject?: string
    clockTolerance?: number
    maxAge?: number
    requiredClaims?: string[]
    typ?: string
  },
): Promise<T>
class JWTError extends Error {
  code:
    | "malformed"
    | "algorithm"
    | "key"
    | "signature"
    | "expired"
    | "not_before"
    | "issuer"
    | "audience"
    | "subject"
    | "claim"
    | "type"
}
```

`signJWT` writes the header `{ alg, typ: "JWT", kid }` and `iat` = now; `expiresIn` and `notBefore` are seconds from now, `jti: true` writes 16 random bytes. A claim given both in the payload and as an option throws `HAMUR_E2262 signJWT got exp in the payload and expiresIn`.

`verifyJWT` accepts only the algorithms in `algorithms`, which is required; `none` is never accepted or produced. A string or bytes key is an HMAC secret and nothing else, at least as long as the hash; a string that starts with `-----BEGIN` is refused, so a PEM public key can never become an HMAC secret. A key binds its algorithm: an RSA key never verifies an `HS256` token, and a JWK with `alg`, `use` or `key_ops` that do not allow the header's algorithm is refused. RSA keys are at least 2048 bits with the public exponent 65537. A key too small for its algorithm throws a `TypeError` from `signJWT` (`JWT HS256 needs a secret of at least 32 bytes`) and fails verification with `key` in `verifyJWT`, where the token picks the algorithm. ES256 and ES384 signatures are the raw `r || s` of RFC 7518; a DER signature does not verify. A header with `crit` or `b64` is refused, and `jku`, `x5u`, `jwk` and `x5c` are ignored. With a key list, the key whose `kid` is the header's is used, else the keys without a `kid`.

Then come `exp`, `nbf` (both with `clockTolerance` seconds, default 0), `maxAge` against `iat`, `issuer`, `audience` (a token without `aud` fails when `audience` is given, and a token with `aud` fails when it is not), `subject`, `requiredClaims` and the header `typ` (case-insensitive, an `application/` prefix ignored). Every failure throws a `JWTError` whose message is `JWT <code>: <detail>`.

With `{ jwksUri }` the set is fetched over https (or http on `localhost`, `127.0.0.1`, `[::1]`; else `TypeError: jwksUri must be an https URL`), within 5 s and 64 KB, without following a redirect, and kept in the `cache` storage mount for `cacheTtl` seconds (default 600). A token with a `kid` the set does not have fetches the set again at most once per URL per 60 s, then fails with `key`. A failed fetch is also retried at most once per 60 s, and the last set fetched keeps serving for up to an hour past `cacheTtl` while the URL fails. Symmetric (`oct`) keys in a set are ignored.

### `requireJWT`

The verified claims of the request's `authorization: Bearer <token>` header, else of the cookie named by `cookie`.

```ts
function requireJWT<T extends JWTPayload = JWTPayload>(
  event: HamurEvent,
  options: Parameters<typeof verifyJWT>[2] & { key: Parameters<typeof verifyJWT>[1]; cookie?: string },
): Promise<T>
```

Without a token it throws a 401 `Unauthorized` with `WWW-Authenticate: Bearer`; with a token that fails, a 401 with `WWW-Authenticate: Bearer error="invalid_token"`. The `JWTError` code is logged at `debug` and never sent.

### `requireBasicAuth`, `basicAuth`, `BasicAuthOptions`, `Secret`

HTTP Basic authentication (RFC 7617). `requireBasicAuth` checks the request's `authorization` header, sets `event.context.basicAuth = { username }` and returns it, or throws a 401. `basicAuth` is the same check as a request step for `defineServer({ middleware })`, `handlerMiddleware` and `defineMiddleware({ server: basicAuth(…) })` on a handler.

```ts
function requireBasicAuth(event: HamurEvent, options: BasicAuthOptions): Promise<{ username: string }>
function basicAuth(options: BasicAuthOptions): ServerStep
type BasicAuthOptions = (
  | { username: string; password: Secret }
  | { verify: (username: string, password: string, event: HamurEvent) => boolean | Promise<boolean> }
) & { realm?: string }
type Secret = string | EnvRef<string>
```

A missing, malformed, non-UTF-8 or wrong header throws a 401 `Unauthorized` with `WWW-Authenticate: Basic realm="<realm>", charset="UTF-8"`; `realm` defaults to `"Hamur"`. The header is `Basic <base64>` (the scheme in any case) holding UTF-8 text split at the first `:`, so a password may hold colons; text with a control character is malformed, and so is base64 that is not canonical (wrong padding, stray trailing bits). With `{ username, password }` both fields are always compared, as SHA-256 digests through a constant-time comparison, so neither the length nor the first wrong field leaks; NFC and NFD of one text are the same credentials. `env("NAME")` reads the password from the `app/env.ts` entry the server read at start, and a variable that is unset or empty throws an `Error`, which is a 500, never a pass. `verify` decides when it returns `true`, and anything else is a 401; it is not called for a header that could not be read.

Options that cannot protect anything throw a coded error (`HAMUR_E2245` to `HAMUR_E2249`) where the check or the step is made: a `realm` that is not a string or holds `"`, `\`, a control character or a character above U+00FF (`requireBasicAuth realm must not contain ", \\, a control character or a character above U+00FF`), an empty username or password, a username with `:`, neither or both of `{ username, password }` and `verify`.

### `rateLimit`, `RateLimitOptions`, `RateLimitKey`

A request step that counts requests per key in a fixed window and refuses those above the limit. List it in `defineServer({ middleware })` (with a `route`), in `handlerMiddleware`, or on one handler as `defineMiddleware({ server: rateLimit(…) })`; a handler call is `POST /_hamur/fn/<id>`, which no path names, so the step on the handler is how a handler is limited. The route rule `rateLimit: { limit, window, key? }` runs the same count for every request under a pattern, after static files and the CORS preflight; its `key` is `"ip"` (the default) or `"fingerprint"`, which counts per `getRequestFingerprint(event)` with its defaults.

```ts
function rateLimit(options: RateLimitOptions): ServerStep
interface RateLimitOptions {
  limit: number
  window: number
  key?: RateLimitKey
  storage?: string
}
type RateLimitKey = "ip" | "fingerprint" | ((args: { event: HamurEvent; input: unknown }) => string | Promise<string>)
```

The window is `window` seconds starting at `floor(now / window) · window`. Each request adds one through `increment` on the storage mount `storage` (default `ratelimit`, in memory when the config mounts none), with the window as its `ttl`. Every answer the step passes carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` (seconds to the window's end); above `limit` it throws a 429 `Too Many Requests` that adds `Retry-After` with the same seconds. `key: "ip"` (the default) counts per `getRequestIP(event)`, so set `server.requestIP` behind a proxy. An IPv6 address counts by its /64, since one client has every address of it; an IPv4 address counts whole, and so does an IPv4-mapped one (`::ffff:203.0.113.9`), as the IPv4 address it holds. How the address is written (short or long, upper case, brackets, a port, a zone) makes no difference, and text that is no address counts as it is; a request without an address counts under `unknown`, and the first such request logs one `warn`. `key: "fingerprint"` counts per `getRequestFingerprint(event)` with its defaults. Under both an in-process `$fetch` counts as the request that made it, and one that no request made, such as a task's or a bare `$fetch` with `server.asyncContext: false`, is not counted. A function gets the handler's `input` in a handler list (`undefined` in a request list), so a login can count per address and email; it must return a string. For the address in it take `await getRequestFingerprint(event)`, which is one for a whole /64, not `getRequestIP(event)`, which is another for each address of it. The key text is hashed (SHA-256) before it becomes a storage key, so an email never lands in storage. On a handler call each handler counts apart, also for one step in `handlerMiddleware`; elsewhere, steps with the same `limit`, `window` and key text share a count. Each route rule counts apart. In an app with tenants (a `site.tenants` list or a tenant source) the key starts with the request's tenant id (`base` for the base site), so one client's requests to one site never spend another site's count. `memory` counts per process (per isolate on Workers): mount `storage.ratelimit` on `redis`, `db` or `sqlite` to count across instances, and the cloudflare, vercel and netlify builds warn when it is in memory.

`limit` outside 1 to 1 000 000 throws `TypeError: rateLimit limit must be an integer from 1 to 1000000` where the step is made, `window` outside 1 to 86 400 `TypeError: rateLimit window must be an integer of seconds from 1 to 86400`.

### `ipRestriction`, `isIPInRange`, `IPRestrictionOptions`

A request step that refuses requests by client address with a 403 `Forbidden`. List it like `rateLimit`: in `defineServer({ middleware })` (with a `route`), in `handlerMiddleware`, or on one handler as `defineMiddleware({ server: ipRestriction(…) })`. The route rule `ipRestriction: { allow?, deny? }` runs the same check for every request under a pattern, before `basicAuth` and before static files, so a prerendered page and a `public/` file under it are refused too; `ipRestriction: false` lifts a less specific rule.

```ts
function ipRestriction(options: IPRestrictionOptions): ServerStep
interface IPRestrictionOptions {
  allow?: string[]
  deny?: string[]
}
function isIPInRange(ip: string, cidr: string): boolean
```

An entry is a range (`10.0.0.0/8`, `2001:db8::/32`) or one address. IPv4 is four decimal parts without leading zeros and with a prefix from 0 to 32; IPv6 is written as RFC 4291 §2.2 allows (`::`, an IPv4 tail) with a prefix from 0 to 128, and a zone (`fe80::1%eth0`) is refused. Every address in `::ffff:0:0/96`, dotted (`::ffff:10.0.0.1`) or hex (`::ffff:a00:1`), compares as the IPv4 address it holds, in the request and in an entry, so `10.0.0.0/8` catches each spelling. `deny` is read first; then, when `allow` is given, an address outside it is refused. The address is `getRequestIP(event)`, so set `server.requestIP` behind a proxy.

The check fails closed: a request without an address, or with one that does not parse (`010.0.0.1`, a zone, any other text in `x-forwarded-for`), is refused for every list, a deny-only list included. The first request without an address logs one `warn`, `ipRestriction: a request has no readable client address; refusing it (set server.requestIP)`, and the first with an address that does not parse logs one naming it, `ipRestriction: the client address "010.0.0.1" does not parse; refusing it`. `hamur dev` checks the rule with the socket address too, `public/` files included.

Options that cannot be read throw a coded error where the step is made, and the rule fails the config load with the same text under its path (`routeRules["/admin/**"].ipRestriction: "10.0.0.0/33" is not an IP range`): an entry that is not a range (`ipRestriction: "10.0.0.0/33" is not an IP range`), `allow: []` (`ipRestriction allow is empty; omit it to allow every address`), a list that is not an array, and neither list (`ipRestriction needs { allow } or { deny }`). The `static` preset fails a build with the rule. On vercel, netlify, cloudflare and the other presets whose platform serves files, a prerendered page and a `public/` file under it leave the platform's files, and the server answers them after the rule.

`isIPInRange(ip, cidr)` is the same match on its own: `false` for an address that does not parse, a coded error (`isIPInRange: "10.0.0.0/33" is not an IP range`) for a range that does not.

### `getRequestFingerprint`, `RequestFingerprintOptions`

The hex SHA-256 (`crypto.subtle`) of chosen parts of the request, joined with a line feed: a key for `rateLimit`, or the address in a key of your own. With `ip` it holds the address as `rateLimit` counts it, an IPv6 address as its /64.

```ts
function getRequestFingerprint(event: HamurEvent, options?: RequestFingerprintOptions): Promise<string>
interface RequestFingerprintOptions {
  ip?: boolean // getRequestIP(event), an IPv6 address as its /64; default true
  method?: boolean // default false
  path?: boolean // the URL path without the query; default false
  userAgent?: boolean // the user-agent header; default false
}
```

The same request gives the same fingerprint; a part the request lacks (no address, no `user-agent`) is empty text. Use it as a step's key with `rateLimit({ limit, window, key: ({ event }) => getRequestFingerprint(event, { userAgent: true }) })`; the route rule's `key: "fingerprint"` uses the defaults.

### `taint`

Marks a value that must never reach the browser. The payload serializer refuses it wherever it meets it: the values of reads, `useAsyncData` server results, `useState`, the module payload, the public env script and a handler's answer over the wire (a public route's JSON included), in every adapter. A hit fails the render, or the call, with a 500 whose message in dev is `<message>: <path> must not reach the client` (`session token: payload.reads.index.session.user.token must not reach the client`); in production the answer is the masked `Internal Server Error` and the server log still records the full message as the error's cause. An object is kept by identity for the life of the process, so a copy of it passes. A string is kept by value, so an equal string made elsewhere is refused too, but a substring or a transformed copy is not; it is kept for the current request, or for the process when `taint` runs outside one (a secret read at start). A string shorter than 8 characters throws `TypeError: taint needs a string of at least 8 characters`. A handler with a public `route` is checked the same way, its path starting at `output`. What the server writes to storage, sessions or `seal` is not checked.

```ts
function taint(value: object | string, message: string): void
```

### `cursorInput`, `cursorPage`, `offsetInput`, `offsetPage`, `CursorPage`, `OffsetPage`

Standard Schemas written by Hamur for a list handler's `input` and `output`; each has `~standard.jsonSchema`, so a handler with a `route` documents the query parameters and the 200 in OpenAPI. `limit`, `perPage` and `page` take a number or a decimal integer string (a `route` GET reads them from the query). `limit` and `perPage` default 20 with a maximum of 100; `page` starts at 1. The issues are `limit must be an integer from 1 to 100`, `perPage must be an integer from 1 to 100`, `page must be an integer from 1` and `cursor must be a cursor this API returned` (more than 1024 characters, or not base64url). The page schemas validate `items` with the item schema and prefix its issue paths with `items` and the index.

```ts
function cursorInput(options?: {
  limit?: { default?: number; max?: number }
}): StandardSchemaV1<unknown, { cursor?: string; limit: number }>
function cursorPage<S extends StandardSchemaV1>(
  item: S,
): StandardSchemaV1<unknown, CursorPage<StandardSchemaV1.InferOutput<S>>>
function offsetInput(options?: {
  perPage?: { default?: number; max?: number }
}): StandardSchemaV1<unknown, { page: number; perPage: number }>
function offsetPage<S extends StandardSchemaV1>(
  item: S,
): StandardSchemaV1<unknown, OffsetPage<StandardSchemaV1.InferOutput<S>>>

interface CursorPage<T> {
  items: T[]
  nextCursor: string | null
}
interface OffsetPage<T> {
  items: T[]
  page: number
  perPage: number
  total: number
  pages: number
}
```

### `verifyTurnstile`, `TurnstileOptions`, `TurnstileResult`

Checks a Cloudflare Turnstile token with siteverify and returns the verdict; it never throws for a bad token.

```ts
function verifyTurnstile(event: HamurEvent, token: string, options?: TurnstileOptions): Promise<TurnstileResult>
interface TurnstileOptions {
  secret?: Secret
  action?: string
  hostname?: string
  siteverifyURL?: string
  idempotencyKey?: string
}
interface TurnstileResult {
  success: boolean
  errorCodes: string[]
  hostname?: string
  action?: string
  challengeTs?: string
}
```

```ts
const { token } = await readBody(event)
const verdict = await verifyTurnstile(event, token, { action: "login" })
if (!verdict.success) throw createError({ status: 400, message: "Captcha failed" })
```

It posts `secret`, `response` (the token), `remoteip` (`getRequestIP(event)`, so `server.requestIP` decides it behind a proxy) and an `idempotency_key` (`idempotencyKey`, default a random UUID; pass the same one to retry a call safely) to `https://challenges.cloudflare.com/turnstile/v0/siteverify` (or `siteverifyURL`, for a proxy and tests) with a 10 second timeout and no redirects, since the body carries the secret. `secret` defaults to `runtimeConfig.turnstileSecretKey` (write `runtimeConfig: { turnstileSecretKey: env("TURNSTILE_SECRET_KEY") }`); when it is not set the call throws a coded error, `verifyTurnstile needs runtimeConfig.turnstileSecretKey`, and an empty or non-string secret throws its own error. An empty token or one over 2048 characters returns `{ success: false, errorCodes: ["internal-error"] }` before anything else, with no call. So does a failed call (network error, timeout, redirect, a status outside 2xx, an answer that is not a JSON object), which also logs one `warn` with the cause; the cause is never in the result. A `success: false` answer with no codes gets `["internal-error"]`. With `action` or `hostname`, a successful answer whose value differs (hostnames compare without case) returns `success: false` with `"action-mismatch"` or `"hostname-mismatch"` added to `errorCodes`.

### `requireBearerToken`, `BearerTokenOptions`

Checks the request's bearer token (RFC 6750) against a secret, a list of them, or a function, and returns the token.

```ts
function requireBearerToken(event: HamurEvent, options: BearerTokenOptions): Promise<string>
type BearerTokenOptions =
  { token: Secret | Secret[] } | { verify(token: string, event: HamurEvent): boolean | Promise<boolean> }
```

A missing `authorization` header, or one with another scheme, throws a 401 `Unauthorized` with `WWW-Authenticate: Bearer`; a token that does not match, or that `verify` does not accept, a 401 with `WWW-Authenticate: Bearer error="invalid_token"`; a `Bearer` header whose token is not `[A-Za-z0-9\-._~+/]+=*` (empty, or holding a space or a comma) a 400 `Bad Request` with `WWW-Authenticate: Bearer error="invalid_request"`. The scheme is case-insensitive. A token list is compared entry by entry through SHA-256 digests and a constant-time comparison, every entry and without an early exit. `token` and `verify` together, an empty token or an empty list throw a coded error (`HAMUR_E2246`, `HAMUR_E2247`, `HAMUR_E2248` and `HAMUR_E2250`); an unset `env("NAME")` variable throws an `Error`.

### `handleCors`, `CorsOptions`

CORS for one request. A preflight returns a `204` (or `preflight.status`) `Response` to return from the handler; any other request gets its CORS headers on `event.response` and `undefined`. A wrong option throws when it is called.

```ts
function handleCors(event: HamurEvent, options?: CorsOptions): Response | undefined
```

| `CorsOptions`   | Type                                                                                  |                                                                                                                                                                                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin`        | `"*" \| string \| RegExp \| Array<string \| RegExp> \| ((origin: string) => boolean)` | default `"*"`, which cannot be combined with `credentials`. A `RegExp` is tested against the request's serialized origin; it must start with `^` and end with `$` and must not use the `g` or `y` flag, else a `TypeError`. With `credentials`, one that does not start with `^https:` warns once |
| `methods`       | `string[]`                                                                            | default `GET, HEAD, PUT, PATCH, POST, DELETE`                                                                                                                                                                                                                                                     |
| `headers`       | `string[]`                                                                            | default: the requested headers                                                                                                                                                                                                                                                                    |
| `credentials`   | `boolean`                                                                             |                                                                                                                                                                                                                                                                                                   |
| `maxAge`        | `number`                                                                              | seconds a preflight may be cached                                                                                                                                                                                                                                                                 |
| `exposeHeaders` | `string[]`                                                                            | response headers a page may read, sent as `access-control-expose-headers` on an allowed answer that is not a preflight                                                                                                                                                                            |
| `preflight`     | `{ status?: 200 \| 204 }`                                                             | status of a preflight answer, default `204`                                                                                                                                                                                                                                                       |

@include samples/server/cors-middleware.ts

@include samples/api/server-cors-options.ts

### `createNonce`

A fresh CSP nonce: 16 random bytes from `crypto.getRandomValues`, as 24 base64 characters. Set it as `event.context.nonce` in server middleware and put it in your own `Content-Security-Policy` header; the document then writes it on every script and `modulepreload` tag it emits and in `<meta property="csp-nonce">`. A value of `event.context.nonce` that is not base64 of at least 22 characters is ignored with one warning.

```ts
function createNonce(): string
```

A page with a nonce answers `cache-control: no-store` and cannot be prerendered.

## Tasks

### `defineTask`, `Task`, `TaskContext`

A task is a file under `server/tasks/` (or a layer's) whose default export is `defineTask({ … })`. Its name is the path below `server/tasks/` without the extension, `/` turned into `:`: `server/tasks/db/seed.ts` is `db:seed`; `index` is not special. Files and folders whose name starts with `_` or `.`, `*.d.ts`, `*.test.*` and `*.spec.*` are skipped; each name segment holds `A-Z`, `a-z`, `0-9`, `_` and `-`. The build reads the file as text: `description` is a string literal, and the options are an object literal written out, not spread.

```ts
function defineTask<P = undefined, R = unknown, In = P>(task: {
  description?: string
  input?: StandardSchemaV1<In, P>
  run(payload: P, ctx: TaskContext): R | Promise<R>
}): Task<In, Awaited<R>>
interface TaskContext {
  name: string
  scheduledTime?: number // on a scheduled run only
  cron?: string // on a scheduled run only
  signal: AbortSignal // aborts when the bun or node server drains
  waitUntil(promise: Promise<unknown>): void // the calling request's; else the process's, which the drain awaits
  log: Logger // the server logger's child with { task: name }
}
```

`input` validates the payload before `run`, as a handler's `input` does: a refusal rejects with `400 Validation failed` and `data.issues`, and `run` does not run. A caller passes the schema's input type (`In`); `run` gets its output. Another key fails at definition: `defineTask has no "meta"; it takes description, input, run`.

### `runTask`, `TaskName`, `TaskPayload`, `TaskResult`, `TaskPayloadArgs`, `TaskTypes`, `HamurTasks`

Runs a task and resolves to what its `run` returned. It awaits the server's plugins first, so a plugin cannot call it: there it rejects at once (`runTask("x") was called in a server plugin; …`). The payload is copied at the call. A call while a run of the same name and the same serialized payload is pending joins that run and gets the same result value; a run that failed is never joined again, and a run never joins itself. Turning off `server.asyncContext` still allows tasks to track nested runs. On a runtime without async context support, each call runs independently. An unknown name rejects with `404 Task "x" not found`; a throw in `run` rejects with that value.

```ts
function runTask<N extends TaskName>(name: N, ...payload: TaskPayloadArgs<N>): Promise<TaskResult<N>>
```

`run` executes outside the request: `useEvent()` inside it throws `useEvent() was called in task "db:seed", which runs outside a request`, and a handler called in process throws `TypeError: posts.ts#getPost was called in task "report", which runs outside a request; move the shared code into a function both import`. Put code both need in a plain function in a server module. With tracing on, each run is a `task <name>` span, a child of the caller's.

Typegen fills `HamurTasks` (`.hamur/types/tasks.d.ts`) with each task's `TaskTypes`, `{ payload; result }`. `TaskName` is its keys, or `string` while it is empty; `TaskPayload<N>` and `TaskResult<N>` read it (`unknown` while empty), and `TaskPayloadArgs<N>` makes the payload optional when the task accepts `undefined`. So `runTask("db:sed")` and a payload of the wrong type fail `tsc`.

### `enqueue`

Hands a run of a task to a queue and resolves when the queue took it, not when the task ran; the result is not returned. `payload` is always passed, so a task without one is enqueued as `enqueue("report", undefined, { delay: 3600 })`. `delay` is in whole seconds from 0 to 43200 (default 0), else `enqueue delay must be a whole number of seconds from 0 to 43200 (got 50000)`. An unknown name rejects with `404 Task "x" not found`, and the payload is written with the payload serializer at the call, so a value it cannot write rejects there (`Cannot serialize a function at payload.fn`).

```ts
function enqueue<N extends TaskName>(name: N, payload: TaskPayload<N>, options?: { delay?: number }): Promise<void>
```

| Preset                                                  | Where the run goes                                                                                                                                                                                                                                                                                                                                                                                                     | `delay`                                                                                                                                        |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun`, `node`, `hamur dev`                              | this process, through the request's `waitUntil` (outside a request, the process's list); a hot rebuild of `hamur dev` keeps the old server until its runs settled                                                                                                                                                                                                                                                      | a timer                                                                                                                                        |
| `cloudflare` with `tasks.queue`                         | `env[binding].send({ task, payload }, { contentType: "json", delaySeconds })`, `payload` the serializer's text. The messages are only produced: no worker consumes them yet                                                                                                                                                                                                                                            | yes                                                                                                                                            |
| `vercel` with `tasks.queue`                             | Vercel Queues: `POST https://<VERCEL_REGION>.vercel-queue.com/api/v3/topic/<name>` with the deployment's OIDC token and the `{ task, payload }` JSON; the private function `_hamur/vercel/queue.func` runs each message's task, acknowledges it when the task resolved and leaves it for redelivery when it threw. A refused message rejects with `Vercel Queues refused the message to topic "jobs": <status> <body>` | yes, `Vqs-Delay-Seconds`                                                                                                                       |
| `cloudflare` without it, `vercel` without it, `netlify` | this process, through the platform's `waitUntil` of the request or of the task run that called it                                                                                                                                                                                                                                                                                                                      | refused: `enqueue delay needs a queue on the netlify preset: a function stops after its answer` (`; set tasks.queue` on cloudflare and vercel) |
| `static`, and the prerender of any preset               | this process; the prerender awaits the runs before it ends                                                                                                                                                                                                                                                                                                                                                             | refused: `enqueue delay is refused during the prerender: the build ends before the run would start`                                            |

Each call is a run of its own: in process it never joins another `enqueue` or a pending `runTask` of the same payload. Called from a server plugin, the run starts once the plugins have finished. **In process, `enqueue` is not durable**: a restart or a crash loses the runs still waiting, and the drain drops them with one `warn` line, `3 enqueued task runs were dropped at shutdown (enqueue is not durable on the node preset)`; an `enqueue` after the drain began rejects and logs `enqueue("x") was refused: the server is shutting down (enqueue is not durable on the node preset)`. A failing run is logged and reaches `task:error` with `trigger: "enqueue"`; there is no retry. On cloudflare a message over 128 KB rejects before anything is sent (`enqueue payload is 140 KB; Cloudflare Queues take 128 KB`): store a large payload and enqueue its key.

### `outsideWorker`

For a module's Workers driver: the rejection its binding lookup gives when the server runs on Bun (`hamur dev`, `hamur task run --prod` of a cloudflare app). The message is `<subject>, which exists only in the deployed worker`, and inside a task it adds `; run the task there through tasks.http (POST <baseURL>_hamur/tasks/<name>)` naming that task. Storage mounts and the `@hamur/blob` `cloudflare-r2` driver use it; a driver that keeps its lookup should drop a failed one, so the next use names its own task.

```ts
function outsideWorker(subject: string): Promise<never>
// outsideWorker('blob uses the cloudflare-r2 binding "BLOB"')
```

### `SqlFragment`

The type of a piece of SQL that Hamur writes into an app's query, with its own bound values: `@hamur/db` splices it into a tagged query at the value's place (`` db.sql`select * from d where ${fragment}` ``). Only Hamur makes one; an app cannot, so every value an app writes stays a bound parameter.

```ts
interface SqlFragment {
  readonly [sqlFragment]: (
    dialect: "sqlite" | "postgres" | "mysql",
    firstIndex: number,
  ) => { text: string; values: SqlValue[] }
}
```

## App events

### `defineAppEvents`, `AppEvents`, `AppEventPayloads`, `HamurAppEvents`, `AppEventName`, `AppEventPayload`

`server/events.ts` (of the app and each layer) default-exports `defineAppEvents({ "<name>": schema })`, one Standard Schema per event. A name matches `/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)*$/`. The build reads the file as text, so the names are keys written out, not spread or computed: `server/events.ts must default-export defineAppEvents({ ... })`, `server/events.ts: event names are written out (the build reads them)` and `server/events.ts: "User.Registered" is not an app event name (lower case, dot-separated)` fail the build. A name the app declares wins over a layer's.

```ts
function defineAppEvents<E extends Record<string, StandardSchemaV1>>(events: E): AppEvents<E>
```

Typegen fills `HamurAppEvents` (`.hamur/types/app-events.d.ts`) with each event's payload type, the output type of its schema. `AppEventName` is its keys, or `string` while it is empty; `AppEventPayload<N>` reads it (`unknown` while empty). `AppEventPayloads<A>` is the map of one `defineAppEvents` result.

### `AppEventInputs`, `HamurAppEventInputs`, `AppEventInput`

Typegen also fills `HamurAppEventInputs` with the input type of each event's schema, which `emitAppEvent` takes. `AppEventInputs<A>` is that map of one `defineAppEvents` result. `AppEventInput<N>` reads it, and is `AppEventPayload<N>` for an event with no entry or with a schema whose input is `unknown`.

### `defineListener`, `Listener`, `ListenerContext`

A listener is a file under `server/listeners/` (or a layer's) whose default export is `defineListener({ … })`. Its name is the path below `server/listeners/` without the extension, `/` turned into `:`, with the task name rule for the segments. The build reads `on` and `queue`: `on` is a string literal naming a declared event, `queue` is `true` or `false` (default `false`). Failures: `server/listeners/send-welcome.ts: on "user.registerd" is not an app event (did you mean "user.registered"?)`, `server/listeners/send-welcome.ts: on must be a string literal`, `server/listeners/send-welcome.ts must default-export defineListener({ ... })`. Another key fails at definition: `defineListener has no "x"; it takes on, queue, run`.

```ts
function defineListener<N extends AppEventName>(listener: {
  on: N
  queue?: boolean
  run(payload: AppEventPayload<N>, ctx: ListenerContext): unknown | Promise<unknown>
}): Listener<N>
interface ListenerContext {
  listener: string
  log: Logger
  waitUntil(promise: Promise<unknown>): void
}
```

A queued listener (`queue: true`) is the task `listener:<name>`: it is in the task table, so `hamur task list` shows it, `enqueue` carries it, and its retries, `task:error` and the `tasks` tab are the task's. A name that a file of `server/tasks/` already has fails: `Task "listener:send-welcome" is defined twice: server/listeners/send-welcome.ts and server/tasks/listener/send-welcome.ts`. Its `ctx` is the task's: `listener` is the name, `log` and `waitUntil` are the task context's.

### `emitAppEvent`

```ts
function emitAppEvent<N extends AppEventName>(name: N, payload: AppEventPayload<N>): Promise<void>
function emitAppEvent<N extends AppEventName>(name: N, payload: AppEventInput<N>): Promise<void>
```

Validates the payload with the event's schema, runs the synchronous listeners of the event together and waits for all of them, then enqueues each queued listener with the validated payload. A refusal throws `emitAppEvent("user.registered"): the payload is refused by its schema: <first issue's message> at <path>`; a name that neither `server/events.ts` nor a module's [`addAppEvents`](/api-reference/kit#addappevents) file declares throws `emitAppEvent("x"): not an app event; declare it in server/events.ts or in a module's addAppEvents file`. When a synchronous listener throws, the call rejects after all settled, with that error, or with an `AggregateError` of them (`emitAppEvent("user.registered"): 2 listeners threw`) when more than one threw, and nothing is enqueued. Listeners have no order. Emit after `transaction()` resolves, so a rollback cannot leave a listener run behind.

## Authorization

### `defineEntities`, `EntitiesDefinition`, `EntitySource`, `EntityData`, `LinkSource`

The default export of `server/policies/entities.ts`: who a request acts as, and where the entities the policies read come from. An app with `.cedar` policies needs the file; a layer's serves until the app writes its own.

```ts
function defineEntities(definition: EntitiesDefinition): EntitiesDefinition
interface EntitiesDefinition {
  principal(event: HamurEvent): EntityRef | null | Promise<EntityRef | null>
  sources: { [T in EntityTypeName]?: EntitySource<T> }
  links?: LinkSource
}
type EntitySource<T extends EntityTypeName> = (
  ids: readonly string[],
  ctx: { event: HamurEvent },
) => Iterable<EntityData<T>> | Promise<Iterable<EntityData<T>>>
interface EntityData<T extends EntityTypeName> {
  id: string
  attrs: HamurAuthz["entities"][T]["attrs"]
  parents?: readonly EntityRef[]
  tags?: Record<string, HamurAuthz["entities"][T]["tags"]>
}
type LinkSource = (request: {
  principal: EntityRef
  resource?: EntityRef
  resourceType: string
  event: HamurEvent
}) => Promise<Iterable<{ template: string; principal?: EntityRef; resource?: EntityRef }>>
```

`principal` returns `null` when no one is signed in. Read the session in it, for example with `getUserSession(event)`, not a value a middleware put on `event.context`: that value still names the former user after a login or a logout in the same request, and it is missing when Hamur asks who an answer's new cookies belong to, so the browser's [`can`](/api-reference/app#can) turns `false` after a mutation that sets a cookie, until the server sends decisions again.

A source gets the ids of its type the checks need, in one call for the ids requested together, and returns the entities it found; an id it does not return does not exist. Each entity is loaded once per request, and again after a mutation. An entity type with no attributes, parents or tags needs no source. The build reads the keys of `sources`, so they are written out.

An entity that does not match the schema fails the check with a 500 and an error in the log, for example `entity source Document returned Document::"42" with attribute "public" = "yes"; the schema declares Bool`. So do more than 10 000 entities in one request and a parent chain deeper than 32.

`links` gives the links of the templates: a template is a policy with `?principal` or `?resource` in its scope, and it decides nothing until a link fills them. Sharing a document with one person is then a row of a table:

```cedar
@id("doc-share")
permit (principal == ?principal, action == Action::"view", resource == ?resource);
```

```ts
async links({ principal, resource, resourceType }) {
  if (resourceType !== "Document") return []
  const rows = await sharesOf(principal.id, resource?.id) // every share of the person when there is no resource
  return rows.map((row) => ({ template: "doc-share", principal, resource: { type: "Document", id: row.document_id } }))
}
```

It runs once per check. [`authorizedWhere`](#authorizedwhere) calls it once for the whole list, without `resource`, so it must then return the links of every resource of `resourceType`; only then does the list hold the rows `canEach` allows. `template` is the template's id, its `@id` or `<file>:<line>`, and a link gives exactly the slots its template has. Anything else fails the check with a 500, for example `template link names "doc-owner", which is not a template`; so does a `links` that throws. `explain` and the log name a linked policy by its template.

### `getPrincipal`

The request's principal, from `principal` of the app's `defineEntities`, or `null` when no one is signed in. A check of an action of a [module](/authorization#policies-of-a-module) acts as the principal of the module's own. The resolver runs once per request, and again after a mutation: a read `refresh` primed and the page a form post renders see who is signed in after the handler.

`principal` itself, the entity sources and `links` must not run an authorization check on the same request: it would wait for itself, and fails with an error that says so.

```ts
function getPrincipal(event: HamurEvent): Promise<EntityRef | null>
```

### `authorize`, `can`, `canEach`, `explain`, `AuthzExplanation`, `HandlerAuthorize`

Check the policies for the request's principal.

```ts
function authorize<A extends ActionName>(
  event: HamurEvent,
  action: A,
  resource: EntityRef<ResourceOf<A>>,
  options?: { context?: ContextOf<A>; denyStatus?: 403 | 404 },
): Promise<void>
function can<A extends ActionName>(
  event: HamurEvent,
  action: A,
  resource: EntityRef<ResourceOf<A>>,
  options?: { context?: ContextOf<A> },
): Promise<boolean>
function canEach<A extends ActionName>(
  event: HamurEvent,
  action: A,
  resources: readonly EntityRef<ResourceOf<A>>[],
  options?: { context?: ContextOf<A> },
): Promise<boolean[]>
function explain<A extends ActionName>(
  event: HamurEvent,
  action: A,
  resource: EntityRef<ResourceOf<A>>,
  options?: { context?: ContextOf<A> },
): Promise<AuthzExplanation>
interface AuthzExplanation {
  decision: "allow" | "deny"
  determining: Array<{ id: string; effect: "permit" | "forbid"; file: string; line: number }> // the satisfied forbids on a deny, the satisfied permits on an allow
  errors: Array<{ id: string; message: string }>
  principal: EntityRef | null
  entities: number // loaded for this check
  ms: number
}
```

`authorize` throws 401 when no one is signed in, 404 when the resource does not exist, and 403 or `denyStatus` on a deny; the error carries no reason. `can` answers `false` in the same cases, and `canEach` does so for a list, in order. A decision is made once per request. An entity that cannot be loaded, or a context that does not match the schema, throws a 500.

A handler declares its check with the `authorize` key, `HandlerAuthorize`:

```ts
export const renameDocument = defineHandler({
  input: v.object({ id: v.string(), title: v.string() }),
  authorize: {
    action: "update", // a string literal
    resource: (input) => ({ type: "Document", id: input.id }),
    // context: (input, event) => ({ … }), denyStatus: 404
  },
  async handler({ id, title }) {
    await rename(id, title)
  },
})
```

It runs after the middleware and `input` and before `handler`, however the handler is reached: its endpoint, its `route`, a form post, a call on the server, a socket upgrade (with the route's params and query as `input`), each live connection, a JSON-RPC method and an MCP tool call. It cannot be used with `cache` or `prerender`, a caching route rule stores no answer of such a route, and a build that would prerender one fails.

### `authorizedWhere`

The SQL condition that holds for exactly the rows of `resourceType` on which the request's principal may do `action`: a list that paginates in the database and loads nothing the caller may not see. The entity type's source must be a [`tableEntities`](/api-reference/db#tableentities) source.

```ts
function authorizedWhere<A extends ActionName>(
  event: HamurEvent,
  action: A,
  resourceType: ResourceOf<A>,
  options?: { context?: ContextOf<A>; alias?: string },
): Promise<SqlFragment>
```

```ts
const allowed = await authorizedWhere(event, "view", "Document", { alias: "d" })
const rows = await useDatabase().sql`select d.* from documents d where ${allowed} order by d.id`
```

`alias` is the table's name in the query, by default the table itself. Without a principal, or when no policy can permit, nothing is selected.

A policy may compare an attribute of the resource with a known value (`==`, `!=`, `<`, `like`, `has`), test a set with `contains`, `containsAny`, `isEmpty` or `principal in resource.editors`, look an attribute up in a list of values with `["a", "b"].contains(resource.status)`, and test the resource itself with `==`, `in` and `is`. Anything else has no SQL form, and the call fails: `authorizedWhere("view", "Document"): Cedar policy "doc-tags" (docs.cedar:14) uses resource.labels.containsAll(…), which has no SQL form; list with canEach instead`. The build reports it for a call whose action and type are string literals ([HAMUR_E1264](/errors/HAMUR_E1264)). `resource in E` of a type the row reaches only through its parents' parents needs `ancestors` in the source.

On Postgres and MySQL each resource of a template link is a bound value or more, and a statement takes 65,535 of them; a list past that fails. SQLite and D1 get the links of a template as one value.

A row that could not be loaded as an entity (`NULL` in the column of a required attribute the policies read) is not selected.

### `redact`

Drops the fields of a value that the request's principal may not see. Each field is guarded by an action of its own.

```ts
function redact<T extends object, K extends keyof T, A extends ActionName>(
  event: HamurEvent,
  value: T,
  resource: EntityRef<ResourceOf<A>>,
  fields: { [P in K]: A },
): Promise<Omit<T, K> & Partial<Pick<T, K>>>
```

Returns a copy of `value` without each key in `fields` whose action is denied on `resource`; `value` is not changed. One `canEach` runs per distinct action. A key is dropped when no one is signed in, when the resource does not exist and on a deny, and a response that used it is never kept in a shared cache. The `output` schema of a handler that returns the result must make those keys optional, or it refuses the value with a 500.

### `exposeDecisions`

Sends what the request's principal may do to the browser, where [`can`](/api-reference/app#can) of `hamur/app` reads it.

```ts
function exposeDecisions<A extends ActionName>(
  event: HamurEvent,
  actions: readonly A[],
  resources: readonly EntityRef<ResourceOf<A>>[],
): Promise<void>
```

Call it in the handler that loads the data:

```ts
export const getDocument = defineHandler({
  method: "GET",
  input: v.object({ id: v.string() }),
  async handler({ id }, { event }) {
    await exposeDecisions(event, ["update"], [{ type: "Document", id }])
    return findDocument(id)
  },
})
```

The page's payload and the answer of a handler called from `#server` carry the decisions, at most 1000 each, and are `private, no-store`. No policy and no attribute of an entity is sent. A `route`, a `Response`, a stream, a file, a prerendered page and a handler with `cache` carry none. In a mutation, call it after the write, so it decides on what was written.

### `EntityRef`, `ActionName`, `EntityTypeName`, `ResourceOf`, `PrincipalOf`, `ContextOf`

The types of the authorization schema, `server/policies/**/*.cedarschema` of the app and its layers and the schemas of the modules that add policies. Typegen writes the global `HamurAuthz` (`.hamur/types/authz.d.ts`) from the schema: each entity type with its attributes and tags, each action with the entity types its `appliesTo` names. These types read it; the same ones are exported from `hamur/app`.

```ts
interface EntityRef<T extends string = string> {
  type: T
  id: string
}
type ActionName // "view" | "update" | "list"; a namespaced action keeps its namespace: "App::view"
type EntityTypeName // "User" | "Document" | …; a namespaced type keeps its "::": "App::Document"
type PrincipalOf<A extends ActionName> // the principal types of the action's appliesTo
type ResourceOf<A extends ActionName> // the resource types of the action's appliesTo
type ContextOf<A extends ActionName> // the action's context record
```

An entity attribute of type `T` is `EntityRef<"T">`, a `Long` is `number | bigint`, a `Set<T>` a `readonly T[]`, a `datetime` a `Date` or Cedar's escape `{ __extn: { fn: "datetime", arg } }`, and a `decimal`, `ipaddr` or `duration` that escape (`fn` `"decimal"`, `"ip"`, `"duration"`). Without a schema each is `string`, and `ContextOf` is `Record<string, unknown>`. An action with no `appliesTo` has `never` principal and resource types.

## Storage and cache

The guide to the cache functions below is [Caching and ISR](/caching-and-isr).

### `useStorage`, `Storage`, `SetItemOptions`, `StorageDriver`, `StorageMeta`, `StorageEvent`

`useStorage(name)` returns a mount of the `storage` config; a mount the config does not name is in memory. Values are serialized, so `Date`, `Map` and the other payload types survive. Keys are normalized, and `:` separates levels.

```ts
function useStorage<S extends object = any>(name: string): Storage<S, "">
interface SetItemOptions {
  ttl?: number
}
interface StorageMeta {
  mtime?: Date
  size?: number
  expires?: number
  [custom: string]: unknown
}
```

| `Storage` method                                        |                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getItem<T>(key)`, `setItem(key, value, options?)`      | read and write a value; `ttl` is in seconds                                                                                                                                                                                                                                                                                                                                                        |
| `hasItem(key)`, `removeItem(key)`                       |                                                                                                                                                                                                                                                                                                                                                                                                    |
| `getKeys(prefix?, { maxDepth? })`, `clear(prefix?)`     | keys at or below a prefix; `maxDepth` counts the segments below it, so `a:1` and `a:b:2` under `a` with `maxDepth: 1` give `a:1` (a key equal to the prefix is depth 0); anything but a non-negative integer is a `TypeError`                                                                                                                                                                      |
| `getItems(keys)`, `setItems(items)`                     | `getItems` gives `{ key, value }` in the given order, `value` `undefined` for a missing key; `setItems` takes `{ key, value, options? }` and a `value` of `undefined` removes the key. Items keep `ttl` and `<key>$` rules of `setItem`; a refused key throws before anything is written. One `MGET` on `redis`, one `SELECT` and one transaction on `sqlite`, the single calls together elsewhere |
| `getItemRaw(key)`, `setItemRaw(key, bytes, options?)`   | `Uint8Array` without serialization                                                                                                                                                                                                                                                                                                                                                                 |
| `getMeta(key)`, `setMeta(key, meta)`, `removeMeta(key)` | what the backend knows (`mtime` and `size` on `memory`, `fs`, `sqlite` and `s3`; `expires` in ms where an expiry is stored, `redis` included) merged with the custom fields of `setMeta`; a missing key gives `{}`                                                                                                                                                                                 |
| `increment(key, by?, options?)`                         | adds the integer `by` (default 1) and gives the new value; a missing key starts at 0, and `ttl` applies only when the call creates the key                                                                                                                                                                                                                                                         |
| `watch(callback)`                                       | calls `callback(event, key)` with `event` `"update"` or `"remove"` after every change to an item, and gives `unwatch`; see below                                                                                                                                                                                                                                                                   |

Custom metadata is stored under `<key>$` with the item's expiry, so it ends with the item: `getKeys` never lists it, `removeItem` and `clear` remove it with the item, a write carries its new expiry over to it, and `setMeta` of a missing item throws `TypeError: storage "x": setMeta of "k" needs an existing item`. A key whose last segment ends in `$` is refused: `TypeError: Storage key "a$" ends in "$", which marks metadata`. `increment` is atomic on `memory`, `sqlite` and `redis`; on other drivers it runs under a per-key lock of this process and logs once per mount `increment on <driver> is not atomic across instances`. A stored value that is not an integer fails: `TypeError: storage "x": increment of "k" needs an integer value (got an object)`. `by` and the result must be safe integers: `RangeError: increment needs a safe integer (got 18446744073709552000)`, `RangeError: storage "x": increment of "k" by 1 leaves the safe integer range (the value is 9007199254740991)`, which stores nothing.

`watch(callback)` reports `setItem`, `setItemRaw`, `setItems`, `increment`, `setMeta` and `removeMeta` (as `"update"` of the item), `removeItem` and `clear` (as `"remove"`, once per key) made through this process, on every driver; keys are relative to the storage, and to the view for `prefixStorage`. A write is reported once its call has succeeded, and a callback's throw is logged at `error` without stopping the others. `fs` also reports files changed by another process, using a recursive `fs.watch` debounced for 50 ms: a file that appears or changes is `"update"`, one that is gone is `"remove"`, and a change to an item's `<key>$` file is `"update"` of the item. The watcher starts with the first `watch` and stops with the last `unwatch` and when the driver is disposed. `fs` recognises its own writes by the hash of the bytes it wrote and does not report them a second time; a different write to the same file is always reported. An `overlay` merges the watches of its layers and hides changes that a value or tombstone in the first layer covers. `clear` reports only the keys that are gone afterwards, so `noClear` reports nothing. A callback that returns a rejected promise is logged like a throw. If a driver cannot start watching (for example `ENOSPC` from inotify), `watch` still works for this process's writes, the error is logged and the next `watch` tries again. When `mountStorage` replaces a mount, its listeners move to the new driver. An expired item is not reported when it expires.

```ts
type StorageEvent = "update" | "remove"
watch(callback: (event: StorageEvent, key: string) => void): () => void
```

A `StorageDriver` is what a driver implements: `getItem`, `setItem`, `hasItem`, `removeItem`, `getKeys` and `clear`, over bytes, and optionally `getItems(keys)` (values in order, `undefined` for a missing one) and `setItems(items)` (`{ key, value, expires? }`, a `value` of `undefined` removing the key; a later item of the same key wins; `sqlite` runs it as one transaction), `getMeta(key)` (the backend's `StorageMeta`, `undefined` for a missing item) and `increment(key, by, expires?)` (atomic; `undefined`, storing nothing, when the stored value or the result is not a safe integer) `watch(callback)` (reports changes made outside this process's own writes and gives a function that stops it; `fs` only) and `dispose()` (releases a socket or a database handle).

@include samples/server/storage-use.ts

@include samples/api/server-storage-types.ts

### `prefixStorage`

A view of a storage whose keys are relative to a prefix: `prefixStorage(storage, "users")` writes `users:1` for the key `1`. It is a full `Storage`; `getKeys()` strips the prefix, `clear()` clears only below it, through the driver's own `clear` of `users:` (an item named like the prefix, `users`, is not in the view and is kept), and `getMeta`, `increment`, `ttl`, `hasItem` and the raw methods work on the mapped key. A key cannot leave the view with `..`. The prefix is normalized like a key and refused when empty or when it ends in `$`: `TypeError: prefixStorage prefix "" is empty after normalization`, `TypeError: prefixStorage prefix "users$" ends in "$", which marks metadata`.

```ts
function prefixStorage<S, P extends string, B extends string>(storage: Storage<S, P>, base: B): Storage<S, `${P}${B}:`>
function prefixStorage<S extends object>(storage: Storage, base: string): Storage<S, "">
```

`useStorage<S>(name)` and `Storage<S>` take a schema, an object type from key patterns to value types. `getItem`, `setItem`, `getItems` and `setItems` are typed by the key: a key that matches a pattern has its value type, a literal key that matches none is a type error (a typo is caught), and a `string` variable has `unknown`. A union key must match in every member. `getItem<T>(key)` and `getItems<T>(keys)` with an explicit `T` take any key. `setItems` checks each item against its own key. `Storage` without arguments is the untyped storage, and every `Storage<S>` is assignable to it. `prefixStorage` keeps the schema (`user`, `user:` and `user/` are one prefix); a `string` prefix gives the untyped `Storage`.

```ts
interface Schema {
  [k: `user:${string}`]: User
  count: number
}
const kv = useStorage<Schema>("data")
await kv.setItem("user:1", { name: "ada" })
await kv.setItem("user:1", 5) // error: 5 is not a User
await kv.setItem("usr:1", user) // error: no pattern matches usr:1
const users = prefixStorage(kv, "user")
const ada = await users.getItem("1") // User | undefined
```

### `snapshot`, `restoreSnapshot`

`snapshot(storage, prefix?)` reads every item at or below `prefix` into an object and `restoreSnapshot(storage, data, prefix?)` writes one back, both in `hamur/server`. Keys are relative to the prefix (`snapshot(storage, "users")` gives `{ "1": ... }`) and `restoreSnapshot(storage, data, "users")` writes `users:1`; the item named like the prefix is not included. Values are read in one `getItems` call and written in one `setItems` call. A value the serializer cannot read is kept as an `ArrayBuffer` of its bytes and restored with `setItemRaw`; a `Uint8Array` is a value that was serialized (`setItem(key, bytes)`) and is restored with `setItems`. Expired items are left out; a TTL and metadata (`<key>$`) are not carried. Restoring adds to the storage and removes nothing; a value of `undefined` in `data` removes its key.

```ts
function snapshot(storage: Storage, prefix?: string): Promise<Record<string, unknown>>
function restoreSnapshot(storage: Storage, data: Record<string, unknown>, prefix?: string): Promise<void>
```

```ts
const backup = await snapshot(useStorage("data"))
await restoreSnapshot(useStorage("copy"), backup)
```

### `mountStorage`, `unmountStorage`, `implementStorageDriver`

Mount and unmount storage at run time, usually from a server plugin. `mountStorage(name, driver)` replaces a mount of the same name, and a replaced driver is disposed unless another mount still uses it. `unmountStorage(name)` removes the mount and awaits its driver's `dispose()`; after it, `useStorage(name)` gets a fresh memory mount, as for any name the config does not mount. At drain, after the `close` hook (even when it throws), every mounted driver is disposed once. `redis` closes its connection and `sqlite` its database; a disposed driver rejects every later call.

Calls already running on an unmounted or replaced mount finish first, and the driver is disposed once they settle; the drain waits for those disposals too. A `Storage` you kept from before refuses new calls: `Error: storage "x" was unmounted; call useStorage("x") for the current mount`.

```ts
function mountStorage(name: string, driver: StorageDriver): Storage
function unmountStorage(name: string): Promise<void>
function implementStorageDriver<F extends (options: never, mount: string) => StorageDriver>(factory: F): F
```

```ts
import { definePlugin, mountStorage } from "hamur/server"
import { createClient } from "./my-backend.ts"

export default definePlugin(() => {
  mountStorage("x", createClient())
})
```

A driver in a file or a package is mounted in the config through [`defineStorageDriver` of `hamur/storage`](/api-reference/hamur#definestoragedriver-storagedriverdefinition), which names the file and the presets it runs on; the file's default export is a factory that takes the mount's options and its name. `implementStorageDriver` types that factory and gives it back as it is, so extra methods of the driver it returns keep their types. The build bundles the driver, a package with the preset's export conditions (`workerd` on cloudflare, `node` on node). A driver that does not resolve fails the build with `Cannot find storage driver "./x.ts" for mount "y"`; one whose default export is not a function stops the server at start with `TypeError: Storage mount "y": the driver "./x.ts" has no default export that is a factory (options) => StorageDriver`.

```ts
// server/drivers/mine.ts
import { implementStorageDriver } from "hamur/server"

export default implementStorageDriver((options: { base?: string }) => ({
  async getItem(key) {
    /* … */
  },
  // setItem, hasItem, removeItem, getKeys, clear, and optionally dispose
}))
```

### `createStorageHandler`, `StorageHandler`, `StorageHandlerOptions`, `StorageAccess`

Serves a mount over HTTP for the `http` storage driver of another app. Call it from a raw handler on a catch-all route; the optional catch-all `**:key?` also serves the bare route, which lists and clears the whole mount.

```ts
function createStorageHandler(mount: string, options: StorageHandlerOptions): StorageHandler
type StorageHandler = (event: HamurEvent, key?: string | readonly string[]) => Promise<Response>
interface StorageHandlerOptions {
  authorize: (event: HamurEvent, access: StorageAccess) => unknown
}
interface StorageAccess {
  key: string
  type: "read" | "write"
  prefix: boolean
  meta: boolean
}
```

```ts
import { createError, createStorageHandler, defineHandler } from "hamur/server"

const storageHandler = createStorageHandler("shared", {
  async authorize(event, { type }) {
    const user = await requireUser(event)
    if (type === "write" && !user.admin) throw createError({ status: 403 })
  },
})

export const storage = defineHandler({
  method: "*",
  route: "/_storage/**:key?",
  raw: true,
  handler: ({ key }, { event }) => storageHandler(event, key),
})
```

`authorize` is required (`TypeError: createStorageHandler needs authorize`) and runs before every operation. `GET` and `HEAD` are `read`, `PUT` and `DELETE` are `write`. `prefix` is `true` for a listing or a clear, where `key` is the prefix (`""` for the whole mount) and a grant covers every key below it (`<prefix>:`, not the item named like the prefix), and `false` for one item, so a rule for the item `user` can refuse `GET /_storage/user/`. `meta` is `true` for a key Hamur keeps beside an item (its metadata `<key>$`, an overlay tombstone `<key>$$` or `<key>$$$`): `key` is then the item's key, so the item's rule guards them too. A thrown `HamurError` answers its status and message; any other throw answers 401 without its message. Returning anything other than `undefined` or `true`, `false` included, answers 403.

| Request                                  | Answer                                                                                                                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET <key>`                              | 200 with the stored bytes, `application/octet-stream`, and `x-hamur-expires: <ms since the epoch>` when the item has an expiry; 404 when missing or expired |
| `HEAD <key>`                             | 200 with `content-length` and `x-hamur-expires`, no body; 404                                                                                               |
| `PUT <key>`                              | the body is stored as it is, with the expiry in an optional `x-hamur-expires`; 204                                                                          |
| `DELETE <key>`                           | 204                                                                                                                                                         |
| `GET <prefix>/`, `GET` of the bare route | 200 with a JSON array of the keys below `<prefix>:` (every key for the bare route); the item `<prefix>` itself is not listed                                |
| `DELETE <prefix>/`                       | clears the keys below `<prefix>:` through the driver's `clear("<prefix>:")`, as `prefixStorage(...).clear()` does, and keeps the item `<prefix>`; 204       |
| any other method                         | 405 with `Allow: GET, HEAD, PUT, DELETE` (`Allow: GET, HEAD, DELETE` for a prefix)                                                                          |

Keys travel as the path below the route, one segment per `:` level, each percent-encoded; a key that ends in `/` is a prefix. These answer 400 before `authorize` runs:

| Request                                                                                                     | Message                                                                                    |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| a key `normalizeKey` refuses (a `.` or `..` segment, NUL)                                                   | `Invalid storage key "a/../b"`                                                             |
| an empty item key (`/_storage/%3A`)                                                                         | `A storage key must not be empty`                                                          |
| a key over 1024 bytes                                                                                       | `A storage key must be at most 1024 bytes (got 1025)`                                      |
| a key ending in `$` other than `<key>$`, `<key>$$`, `<key>$$$`                                              | `Invalid storage key "a$$$$": only <key>$, <key>$$ and <key>$$$ may end in "$"`            |
| a prefix ending in `$`                                                                                      | `Invalid storage prefix "a$": a prefix must not end in "$"`                                |
| an `x-hamur-expires` that is not a positive integer                                                         | `x-hamur-expires must be a time in ms since the epoch (got "soon")`                        |
| a `PUT` of `<key>$` whose body is not a serialized `{ fields, expires? }` record, checked after `authorize` | `Invalid metadata for "secret": the body must be a serialized { fields, expires? } record` |

A write to a read-only mount (`fs` with `readOnly`) answers 403 `storage "ro" is read-only`. A `PUT` body is read before the request counts as in flight, so a slow upload does not hold `unmountStorage` or the drain. `authorize` sees keys with their case; on a case-insensitive file system (macOS, Windows) the `fs` driver keeps `SECRET` and `secret` in one file, so a rule there must not depend on case. Every `GET` and `HEAD` answer carries `cache-control: no-store`, and a `PUT` body is held to `server.maxBodySize`. `x-hamur-expires` is an absolute time, so the clocks of both apps must agree to within the shortest `ttl` you use. A listing is one JSON array of every key below the prefix, with no paging, so each `getKeys` or `clear` of a large mount walks it whole on both sides.

The handler works on the mount's driver, so metadata keys pass through and the remote `Storage` behaves as a local one, an `overlay` mount included; its calls count as calls in flight, so `unmountStorage` and the drain wait for them before disposing the driver. On a driver without `getMeta` the expiry is kept in the item's `<key>$` as `Storage` keeps it. The server assets and a `github` mount are served too, as their file bytes: read them on the other side with `getItemRaw`, since `getItem` there reads the stored-value format; a write answers 403 with the driver's message (`github driver is read-only`). A mount set as a whole `Storage` with no driver has nothing to serve: `TypeError: createStorageHandler: storage "x" has no driver to serve`.

### `signS3Request`, `S3Credentials`

Signs a request to an S3 API (AWS S3, Cloudflare R2, MinIO and others) with AWS Signature Version 4 in the `Authorization` header and returns a `Request` ready for `fetch`. It uses Web Crypto only, so it runs on every preset. The `s3` storage driver uses it everywhere except on bun, where it uses `Bun.S3Client`.

```ts
function signS3Request(
  options: S3Credentials,
  request: {
    method: string
    key: string
    query?: Record<string, string>
    headers?: HeadersInit
    body?: BodyInit | null
  },
): Promise<Request>
interface S3Credentials {
  bucket: string
  region?: string
  endpoint?: string
  accessKeyId: string
  secretAccessKey: string
  sessionToken?: string
  virtualHostedStyle?: boolean
}
```

| `S3Credentials`                                  |                                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------- |
| `bucket`                                         | required                                                                        |
| `region`                                         | default `us-east-1`; R2 takes `auto`                                            |
| `endpoint`                                       | default `https://s3.<region>.amazonaws.com`                                     |
| `accessKeyId`, `secretAccessKey`, `sessionToken` | the session token is sent as `x-amz-security-token`                             |
| `virtualHostedStyle`                             | `https://<bucket>.<endpoint host>/<key>` instead of `<endpoint>/<bucket>/<key>` |

`key` is the object key (`""` for the bucket itself, as in a `ListObjectsV2` call). Each `/`-separated part of the key and each query name and value is percent-encoded except `A-Z a-z 0-9 - . _ ~`, so a key with spaces, `+` or non-ASCII characters is sent and signed as S3 expects; a key with a `.` or `..` part throws a `TypeError`, because a URL cannot carry it. Every header you pass is signed. A string, `ArrayBuffer`, typed array or `URLSearchParams` body is hashed into `x-amz-content-sha256`; a stream, `Blob` or `FormData` body is sent as `UNSIGNED-PAYLOAD`. S3 refuses a chunked upload, so a stream body needs a `content-length` header; without one `signS3Request` throws `TypeError: signS3Request needs a "content-length" header for a stream body (S3 refuses a chunked upload): PUT <key>`.

```ts
import { signS3Request } from "hamur/server"

const credentials = {
  bucket: "uploads",
  endpoint: "https://<account>.r2.cloudflarestorage.com",
  region: "auto",
  accessKeyId,
  secretAccessKey,
}
const response = await fetch(
  await signS3Request(credentials, {
    method: "PUT",
    key: "notes/a.txt",
    body: "hello",
    headers: { "content-type": "text/plain" },
  }),
)
```

### `presignS3`

Returns a presigned URL for one `GET` or `PUT` of an S3 object: AWS Signature Version 4 in the query string (`X-Amz-Algorithm`, `X-Amz-Credential`, `X-Amz-Date`, `X-Amz-Expires`, `X-Amz-SignedHeaders`, `X-Amz-Signature`, and `X-Amz-Security-Token` with a session token), with an `UNSIGNED-PAYLOAD` body. Whoever holds the URL can make that request until it expires, with no credentials, so a browser can download or upload directly to the bucket. It uses Web Crypto only and runs on every preset, bun included. `S3Credentials` and the key encoding are those of `signS3Request`.

```ts
function presignS3(
  options: S3Credentials,
  request: {
    key: string
    method: "GET" | "PUT"
    expiresIn: number
    contentType?: string
    contentLength?: number
    query?: Record<string, string>
  },
): Promise<string>
```

| Option          |                                                                                                                                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`           | the object key                                                                                                                                                                                                                              |
| `method`        | `GET` to download, `PUT` to upload                                                                                                                                                                                                          |
| `expiresIn`     | seconds the URL stays valid, a whole number from 1 to 604800 (S3's limit of seven days); otherwise it throws `RangeError: presign expiresIn must be 1 to 604800 seconds (got 0)`                                                            |
| `contentType`   | signed: the `PUT` must send this `Content-Type`, or S3 refuses it with 403                                                                                                                                                                  |
| `contentLength` | signed: the request must send this `Content-Length`, so S3 refuses a body of another size; without it a presigned `PUT` cannot limit the size                                                                                               |
| `query`         | added to the URL and signed, as `{ partNumber: "1", uploadId }` for a multipart `UploadPart` URL; an `X-Amz-*` name in any case throws `RangeError: presignS3 query cannot set "X-Amz-Expires": the X-Amz-* parameters are the signature's` |

`host` is always signed. A `contentLength` that is not a whole number of bytes throws `RangeError: presignS3 contentLength must be a whole number of bytes (got -1)`.

```ts
import { presignS3 } from "hamur/server"

const url = await presignS3(credentials, {
  method: "PUT",
  key: "avatars/1.png",
  expiresIn: 600,
  contentType: "image/png",
})
// the browser: await fetch(url, { method: "PUT", body: file, headers: { "content-type": "image/png" } })
```

### Server assets and `readAsset`

Files under `server/assets/**` of the app and its layers (the app's file winning by path) are the read-only mount `useStorage("assets:server")`; a module adds `assets:<name>` with `addServerAssets` (`hamur/kit`). Keys are paths with `/` turned into `:`: `server/assets/data/a.json` is `data:a.json`. `getItemRaw` gives the bytes, `getItem` parses a `.json` file and gives other text files as text, and every write throws `TypeError: assets:icons is read-only`. A `storage` mount whose name starts with `assets:` fails at load.

`readAsset(url)` reads an imported asset URL as a `Response`: from disk on `bun`, `node` and in the `static` prerender, through the assets binding on `cloudflare`, and with a `fetch` of the URL against the request's origin (`useEvent()`) on `vercel` and `netlify`. A `data:` URI is decoded. A missing file answers 404. A URL that is neither a path nor a `data:` URI throws `readAsset(url): "<url>" is not an asset URL`.

```ts
function readAsset(url: string): Promise<Response>
```

```ts
import fontUrl from "./fonts/mono.woff2"

export const font = defineHandler({ route: "/font", handler: () => readAsset(fontUrl) })
```

### `defineCachedFunction`, `CachedFunctionOptions`, `CacheOptions`, `CacheEntry`

Caches the result of a function in storage, by its arguments. While an entry is fresh (`maxAge` seconds) it is returned; once stale it is returned at once and refreshed in the background (`swr`, on by default), up to `staleMaxAge` seconds past `maxAge`. Concurrent calls with the same key share one run.

The returned function also has `invalidate(...args)`, which removes the entry for those arguments so the next call runs `fn`; `expire(...args)`, which marks the entry expired and keeps its value, so the next call returns it as stale and starts one refresh (without `swr` the next call runs `fn` and waits); and `resolveKeys(...args)`, which gives the storage key of that entry. A run of `fn` for those arguments that is in progress when `invalidate` or `expire` is called still answers its callers, and its value is not stored.

```ts
function defineCachedFunction<Args extends unknown[], R>(
  fn: (...args: Args) => R | Promise<R>,
  options: CachedFunctionOptions<Args, R>,
): ((...args: Args) => Promise<R>) & {
  invalidate(...args: Args): Promise<void>
  expire(...args: Args): Promise<void>
  resolveKeys(...args: Args): Promise<string[]>
}
interface CacheEntry<T = unknown> {
  value: T
  mtime: number
  tags?: Array<[tag: string, expire: number, stale: number]>
  life?: [maxAge: number, staleMaxAge: number | null, clientMaxAge: number | null]
  expired?: true
}
interface CachedFunctionOptions<Args extends unknown[], T> extends CacheOptions<Args, T> {
  transform?: (entry: CacheEntry<T>, info: { status: "hit" | "stale" | "miss" }) => T
  serialize?: (value: T) => unknown
  deserialize?: (stored: unknown) => T
}
```

| `CacheOptions` | | Type | |
|---|---|---|
| `maxAge` | `number` | seconds an entry is fresh; required unless `profile` or `server.cache.defaults.maxAge` gives it (`defineCachedFunction(getPosts) needs maxAge, a profile or server.cache.defaults.maxAge` at the first call) |
| `profile` | `string` | a built-in or `server.cache.profiles` name that gives `maxAge`, `staleMaxAge` and `clientMaxAge`; the fields set here win over it, and `server.cache.defaults` sits under it |
| `swr` | `boolean` | default `true` |
| `staleMaxAge` | `number` | seconds a stale entry may still be served |
| `staleIfError` | `number` | seconds an entry past its stale window (`maxAge + staleMaxAge`, or `maxAge` without `swr`) is still kept in storage and served, as `STALE` and with `max-age=0` and `s-maxage=0` in the `Cache-Control` sent, to the calls that wait on a run that throws or passes `maxResolveTime`; the error is reported as a `cache` error. An entry removed by `invalidate`, expired by `revalidateTag` (before or during the run), or changed while the run went on is not served. A rule adds `stale-if-error=<n>` to `Cache-Control`. Not a non-negative number: `Cache option staleIfError must be a non-negative number of seconds`. Whatever this option says, a key whose background refresh failed starts no other refresh for 10 s (see [Serving stale on error](/api-reference/storage-details#serving-stale-on-error)) |
| `getKey` | `(...args) => string \| Promise<string>` | default: the serialized arguments |
| `base` | `string \| string[]` | storage mount, default `cache:functions`, or `cache` when it is not mounted (see [Where entries live](/api-reference/storage-details#where-entries-live)); a list is a multi-tier cache, fastest first: a read takes the first mount holding a valid entry and writes it back to the earlier ones through `waitUntil`, a run writes every mount, and `invalidate`, `expire` and tag revalidation reach every mount (see [Tiers and versions](/api-reference/storage-details#tiers-and-versions)). Another value is `defineCachedFunction base must be a mount name or a non-empty array of distinct mount names (got [])` |
| `integrity` | `string` | versions the entries in place of the hash of `fn`'s source: changing it misses every older entry. The function's name then keys the entries in place of its source, so it must be named and unique per `integrity` (an anonymous one is `defineCachedFunction integrity needs a named function: with integrity the name, not the source, tells caches apart, so it must be unique per integrity (got an anonymous function)`). An empty or non-string value is `defineCachedFunction integrity must be a non-empty string (got "")` |
| `tags` | `string[] \| ((...args) => string[] \| Promise<string[]>)` | cache tags of the entry (`revalidateTag`); a function gets the call's arguments (`[input, event]` for a handler's `cache`) |
| `getMaxAge` | `(entry: CacheEntry<R>) => number` | seconds the entry a run stores is fresh, read from its value (`(entry) => entry.value.expiresIn`); a value that is not a positive number, a promise included, keeps `maxAge`, a throw is reported as a `cache` error and keeps it too, and a shorter `cacheLife` in the same run wins. A handler's `cache` gives the stored answer, `{ status, headers, body }`, as `entry.value` |
| `shouldBypassCache` | `(...args) => boolean \| Promise<boolean>` | `true` runs `fn` as is and reads and writes nothing; a handler's `cache` gets its input and the real event, and its answer carries the cache status `BYPASS` |
| `shouldInvalidateCache` | `(...args) => boolean \| Promise<boolean>` | `true` removes the entry before the read, so this call runs `fn` and stores its value |
| `validate` | `(entry: CacheEntry<R>) => boolean` | runs on every read of an entry, after `deserialize`; `false` treats it as a miss, so the call fills it again. A throw counts as `false` and is reported as a `cache` error; a result that is not a boolean fails the call with `defineCachedFunction validate must return a boolean (got "yes")` (`defineHandler cache …`) |

`CachedFunctionOptions` adds three options that only a cached function takes:

| `CachedFunctionOptions` | Type                                                                        |                                                                                                                                                                                                                                               |
| ----------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `transform`             | `(entry: CacheEntry<R>, info: { status: "hit" \| "stale" \| "miss" }) => R` | gives what each caller receives; it runs on every call that read or filled an entry, and storage keeps the entry as it was. A call that bypassed the cache (`shouldBypassCache`, draft mode) is not transformed. A throw fails that call only |
| `serialize`             | `(value: R) => unknown`                                                     | what storage gets for `value`, in place of the value; `getMaxAge` and `transform` still see the value. A throw is reported as a `cache` error, the caller gets the value and nothing is stored                                                |
| `deserialize`           | `(stored: unknown) => R`                                                    | the value of what `serialize` stored, run on every read before `validate`; a throw is reported as a `cache` error and the entry is a miss                                                                                                     |

Each of the three is a function, or `defineCachedFunction getMaxAge must be a function (got 5)` (`defineHandler cache …`) where it is set. A hook that throws fails the call; one that gives no boolean fails it with `defineCachedFunction shouldBypassCache must return a boolean (got "yes")`.

@include samples/server/cached-function.ts

@include samples/api/server-cache-types.ts

### `isCacheFork`

True when the event is a cache fork: the copy of the request that the `swr` and `cache` route rules, a cached `GET` handler and a `defineCachedFunction` getter run on. A fork carries no cookie or `authorization` header unless the cache varies on it, so code that reads the visitor (a session, a user) can tell that what it renders is the anonymous answer shared by every visitor. Under a route rule that caches, `hamur dev` warns once per pattern and read when the render reads what the fork drops (the cookie, a header `cache.varies` does not list, the session, the client address, the user agent or the geolocation): `/x read the header "accept-language" in a cached render, which drops it; list it in routeRules["/x"].cache.varies or read it outside the cached render`.

```ts
function isCacheFork(event: HamurEvent): boolean
```

### `memo`

Runs an async function once per request for the same arguments. The returned function keys each call by the serialized arguments (`stringify(args, "args")`); a call that arrives while the first one runs joins it, and every caller gets the same value object, which they must not change. A rejection reaches every call that joined it and is then dropped, so the next call runs again. Outside a request (no request context) it calls `fn` every time. An argument the serializer refuses (an event, a function) rejects with the serializer's `TypeError`. The memo belongs to the request's event and goes with it; a cache fork has its own, empty memo, and an in-process call of a handler that is not `GET`, a request-bound fetch call that is not `GET` or `HEAD` (each before it runs and once it settles), or `refresh(event, fn, input)` clears it. In-process calls of `GET` handlers and the `GET` and `HEAD` calls of the request-bound fetch are memoized the same way without `memo`; see [Request memoization](/api-reference/storage-details#request-memoization).

```ts
function memo<A extends unknown[], R>(fn: (...args: A) => R | Promise<R>): (...args: A) => Promise<R>
```

```ts
// server/users.ts
export const findUser = memo((id: number) => db.users.find(id))
```

### `cacheTag`, `revalidateTag`

A cache tag names entries so that one call drops them all, on every instance that shares the tag index. Tags come from the `tags` option of `defineCachedFunction` and a `GET` handler's `cache` (`(input, event) => string[]` there), from a route rule's `cache: { tags }`, and from `cacheTag(event, ...tags)` while a cached answer is being computed: in a handler (`{ event }`) or code that runs on the cache fork (`useEvent()`). `cacheTag` reads the current versions of the tags new to the entry and resolves when it has them; await it before the query that reads the tagged data, so a revalidation on any instance after that point reaches the entry. Not awaited, the entry still waits for that read before it is stored, but a revalidation on another instance between your query and the read is lost. A bad tag throws at the call. On an event that is no cache fork `cacheTag` does nothing and resolves at once, and `hamur dev` warns once: `cacheTag() ran outside a cached answer on /x; it tags nothing there`. A cached function or handler `cache` read while another entry is being computed adds its tags to that entry, so revalidating a tag of the inner read also drops the page that used it.

Hamur adds its own tags: `path:<pathname>` (below `app.baseURL`, no query, no trailing `/`) to every cached answer, `route:<route name>` to a page cached by a rule, and `layout:<prefix>` for each path prefix (`/blog/a` gives `layout:/`, `layout:/blog`, `layout:/blog/a`) to the pages and server routes cached by a rule.

```ts
function cacheTag(event: HamurEvent, ...tags: string[]): Promise<void>
function revalidateTag(tags: string | string[], options?: { mode?: "expire" | "stale" }): Promise<void>
```

`revalidateTag` with `mode: "expire"` (the default) makes the next read of every entry holding one of the tags a miss, which waits for a new value. `mode: "stale"` serves the stored value once more and runs one refresh in the background, even without `swr`. It needs no event and resolves when the tag index is written. Each tag has two counters in the `cache:tags` storage (or `cache` when that is not mounted), at `tags:<SHA-256 of the tag>` and `tags:<SHA-256 of the tag>:stale`; an entry stores the counters it was written under and is reread as expired or stale when one differs, so instances on one shared driver see each other's calls. A revalidation in this process while an entry is being computed leaves that entry unstored. With `server.cdnPurge` credentials on cloudflare, netlify or vercel it then purges the tags from the CDN through the request's `waitUntil`, or awaits the purge outside a request; a failed purge is logged and never rejects the call. See [CDN tags and purge](/api-reference/storage-details#cdn-tags-and-purge).

A tag is 1 to 256 printable ASCII characters without spaces or commas: `cache tag "a,b" must be 1 to 256 printable ASCII characters without spaces or commas`. `tags` and `cacheTag` refuse the prefixes `path:`, `route:`, `layout:` and `hamur:tenant:` (`cache tag "path:/x" uses the reserved prefix "path:"; revalidatePath("/x") reaches it`); `revalidateTag` accepts them. `hamur:tenant:<id>` is the tag a CDN has on [each answer of a tenant](/caching-and-isr#revalidation-by-preset). Another mode throws `revalidateTag mode must be "expire" or "stale" (got "soft")`. A rule's bad `cache.tags` fails the config load: `routeRules["/x"].cache.tags must be an array of tags (got "posts")`.

```ts
// server/handlers/posts.ts
import { defineHandler, revalidateTag } from "hamur/server"

export const listPosts = defineHandler({
  method: "GET",
  cache: { maxAge: 3600, tags: ["posts"] },
  handler: () => db.posts.list(),
})

export const publish = defineHandler({
  async handler(input: { id: string }) {
    await db.posts.publish(input.id)
    await revalidateTag("posts")
  },
})
```

### `writeEarlyHints`, `EarlyHintsOptions`

Sends a `103 Early Hints` where the preset can and puts the same `Link` on the final answer.

```ts
function writeEarlyHints(
  event: HamurEvent,
  hints: {
    link: string | string[] // `</app.css>; rel=preload; as=style`
  },
): void
```

On the node preset it calls `res.writeEarlyHints({ link })`, so the browser starts fetching before the handler answers; a second call sends a second `103`. On every preset it also appends `link` to `event.response.headers`, which Cloudflare turns into a `103`. The `Link` value is capped at 8 KiB and later links are dropped. `server.earlyHints` does this for a page's own assets; see [Early hints](/deploy/presets/node#early-hints).

### `handleCacheHeaders`, `CacheHeadersOptions`

Sets `etag`, `last-modified` and `cache-control` on the answer and tells the handler whether the request's validators match.

```ts
function handleCacheHeaders(
  event: HamurEvent,
  options?: {
    etag?: string // quoted ("v42") or weak (W/"v42")
    modifiedTime?: Date | number | string
    maxAge?: number // adds max-age=<n>
    cacheControls?: string[] // joined with ", " before max-age
  },
): boolean
```

For a `GET` or `HEAD` whose `If-None-Match` matches `etag` (weak comparison, a list or `*`), or, without `If-None-Match`, whose `If-Modified-Since` is at or after `modifiedTime` (to the second), it sets `event.response.status = 304` and returns `true`; return `null` then and skip the work. A `304` goes out without a body whatever the handler returns. Another method returns `false` after setting the headers. An `etag` that is not quoted throws `handleCacheHeaders etag must be quoted, such as "v1" or W/"v1" (got v1)`, and an invalid `modifiedTime` throws `handleCacheHeaders modifiedTime must be a Date, a timestamp or a date string (got soon)`. See [Your own validators](/api-reference/storage-details#your-own-validators) and `server.etag`.

### `cacheLife`, `CacheProfile`

Sets the lifetime of the cached answer being computed, by a profile name or a profile. It applies to the innermost fill running on `event` (a handler gets it as `{ event }`), and several calls keep the shortest `maxAge` with its `staleMaxAge`. The lifetime is stored with the entry and wins over the options when the entry is read and over the rule's `s-maxage` when the answer is sent. On an event that is no cache fork it does nothing, and `hamur dev` warns once: `cacheLife() ran outside a cached answer on /x; it changes nothing there`. A cache read inside another keeps its own lifetime; it does not shorten the outer entry.

```ts
interface CacheProfile {
  maxAge: number
  staleMaxAge?: number
  clientMaxAge?: number
}
function cacheLife(event: HamurEvent, profile: string | CacheProfile): void
```

| Built-in  | `maxAge` | `staleMaxAge` |
| --------- | -------- | ------------- |
| `seconds` | 1        | 59            |
| `minutes` | 60       | 3540          |
| `hours`   | 3600     | 82800         |
| `days`    | 86400    | 518400        |
| `weeks`   | 604800   | 1987200       |
| `max`     | 2592000  | 28944000      |

`server.cache.profiles` adds names or replaces a built-in; `server.cache.defaults` is merged under every cache. An unknown name throws `unknown cache profile "hourz" (known: seconds, minutes, hours, days, weeks, max, blog)`.

```ts
// app/pages/post.tsx
export const load = ({ event }) => {
  cacheLife(event, "seconds")
  return db.posts.latest()
}
```

### `bypassCache`

Takes one request, and the calls it makes in process (`$fetch` to the app, server functions), out of every cache, for a request a module or the app decides is private, such as a CMS preview link. Without an event it takes the request running now (`useEvent()`).

```ts
function bypassCache(event?: HamurEvent): void
```

From the call on, the request reads no entry, writes none and joins no fill in progress: route-rule page and route caches (`swr`, `cache`, `isr` and its seed), a handler's `cache`, server-only components and islands, `defineCachedFunction`, `$fetch` `serverCache` and the tag index. The handler, page or function runs on the real event, and a cache that would have taken the request answers `x-hamur-cache: BYPASS` when the status header is on. It calls `noStore(event)`, so the answer is `Cache-Control: private, no-store` with no CDN cache or tag header, and `server.etag` adds no `etag`; an answer that has its own, such as a public file, keeps it. It sets no cookie and is not draft mode: `useDraftMode(event).enabled` stays `false`, the payload has no `draft`, and `ctx.draft` and preview mode stay off. It grants no read; what the request may see is the caller's own check. It holds for this request only, and a second call does nothing.

Where it is called decides what it reaches:

- in the tenant source's `gate` or a `request` hook: every cache, and a prerendered page file, which renders on demand (an HTML file at a path a page matches; any other file is served);
- in a request step (`middleware`): the caches of handler routes and pages, but not a prerendered page file, which has been answered by then;
- in a handler or route middleware, on the request's own event: the caches called after it;
- in a cache's `shouldBypassCache` or `shouldInvalidateCache`, on the request's own event: that cache, whatever the hook answers, and the caches called after it.

On a cache fork, while a fill runs (a cached function's body, a cached page's render), or once the answer is made (`beforeResponse`, `afterResponse`) it throws `bypassCache() ran on /p after its cache was looked up; call it in the tenant source's gate, a request hook or a request step`, and the fill it ran in is not stored. In a prerender it throws a `500`: `/p called bypassCache() and cannot be prerendered`. Outside a request and without an event: `bypassCache() needs an event outside a request`.

It acts in the server, so it cannot reach a cache that answers before the server runs: an `isr` page the `vercel` or `netlify` CDN keeps, and a prerendered page file the platform serves first (`netlify`, `vercel` without an `isr` rule, and `cloudflare` for a path that [`run_worker_first`](/deploy/presets/cloudflare#run-worker-first) does not cover). A page that must be bypassed there has no `isr` rule and is not prerendered; on `cloudflare`, a `cloudflare.runWorkerFirst` pattern for its path lets the call render it instead. A build whose server code calls `bypassCache` keeps the code of [every prerendered page](/build-output#pages-served-as-files-only) in the server bundle. The exception is a link of [`signURL`](/api-reference/server#signurl-verifysignedurl) on `vercel`: under an `isr` rule whose `cache.allowQuery` is `true`, or lists both `signature` and `expires`, it goes past the ISR copy to the server ([ISR on Vercel](/deploy/presets/vercel#isr-on-vercel)).

@include samples/caching/bypass-request.ts

### `noStore`

Keeps the answer of a request, and every cache it is computed for, out of storage. Without an event it takes the request running now (`useEvent()`).

```ts
function noStore(event?: HamurEvent): void
```

It sets `Cache-Control: private, no-store` on the event's answer and marks every fill it runs within, innermost to outermost, as unstorable: a cached function, a `GET` handler's `cache` and a page or server route cached by a rule. A marked fill stores nothing and removes the entry stored earlier for its key; the answer of a page, a server route or a handler goes only to the request that computed it. The request's answer keeps `private, no-store` over a rule's `headers` and gets no CDN cache header and no cache tag header. After a streamed fill (`streamFill`) has sent its headers, they stay as sent and the entry is still not stored. In a prerender it throws a `500` that fails the path: `/x called noStore() and cannot be prerendered`. Outside a request and without an event: `noStore() needs an event outside a request`. See [Opting a request out](/api-reference/server#nostore).

```ts
// server/handlers/quote.ts
import { defineHandler, noStore } from "hamur/server"

export const quote = defineHandler({
  method: "GET",
  cache: { maxAge: 60 },
  handler: async (_input: undefined, { event }) => {
    const price = await market.price()
    if (price.halted) noStore(event)
    return price
  },
})
```

### `revalidatePath`

Revalidates the entries of a path through `revalidateTag`, by the tags Hamur adds itself. It needs no event, so an action or a handler calls it as is.

```ts
function revalidatePath(path: string, type?: "page" | "layout"): Promise<void>
```

- No `type`: `path` is a concrete app path (`/blog/a`), below `app.baseURL`, and the call revalidates `path:<pathname>`: every host and query of that pathname.
- `"page"`: `path` is the page's file path below `app/pages` without its extension (`/blog/[slug]`, `/docs/[...path]`, `/about`), and the call revalidates `route:<route name>`: every URL of that page.
- `"layout"`: `path` is a concrete prefix (`/blog`), and the call revalidates `layout:<prefix>`: every page and server route at or under it, and no sibling such as `/blogger`.

A trailing `/` is dropped, the pathname is written as `new URL` encodes it, a `,` is written `%2C`, and a path whose tag passes 256 characters revalidates nothing, as the implicit tags are written. Errors: `revalidatePath takes an app path that starts with "/" (got "blog")` (also for a query or hash), `revalidatePath("/blog/[slug]") names a pattern; pass "page"`, `revalidatePath("/blog/[slug]", "layout") takes a path prefix such as "/blog"`, `revalidatePath("/blog/[id]", "page"): no page has that pattern` and `revalidatePath type must be "page" or "layout" (got "route")`. `"page"` needs the app handler of this process, the one `$fetch` reaches.

```ts
import { defineHandler, revalidatePath } from "hamur/server"

export const publish = defineHandler({
  async handler(input: { slug: string }) {
    await db.posts.publish(input.slug)
    await revalidatePath(`/blog/${input.slug}`)
    await revalidatePath("/blog", "layout")
  },
})
```

### `invalidateRouteCache`

Removes what the `swr` and `cache` route rules stored for an absolute URL: the page and a `GET` server route at that path. A URL no caching rule covers is left alone. It acts on the app handler created last, the one `$fetch` reaches.

```ts
function invalidateRouteCache(url: string | URL): Promise<void>
```

### `useDraftMode`, `DraftMode`, `DraftModeOptions`

Draft mode lets an editor see unpublished content on the live site. A **draft request** carries a valid `__hamur_draft` cookie: it skips every cache (`defineCachedFunction`, a `GET` handler's `cache` and `prerender`, the `swr`, `cache` and `isr` route rules, server-only components and islands, the tag index), reads and writes no entry, and on `bun` and `node` skips a prerendered page file, so the page renders on demand with the editor's cookies. The answer is `Cache-Control: private, no-store` with no CDN cache or tag header, and the payload carries `draft: true`.

```ts
function useDraftMode(event: HamurEvent): DraftMode
interface DraftMode {
  readonly enabled: boolean
  enable(options?: DraftModeOptions): void
  disable(): void
}
interface DraftModeOptions {
  maxAge?: number
}
```

- `enabled` is true for a draft request, and for a request it called in process (`$fetch`).
- `enable({ maxAge })` sets `__hamur_draft` to the build id, the issue time, `maxAge` (seconds, default `86400`, one day) and the id of the request's tenant when it has one, signed with the app key `HAMUR_KEY` (HMAC-SHA-256, as `setCookie(…, { signed: true })` signs): `Max-Age=<maxAge>; HttpOnly; Secure; SameSite=None; Path=<app.baseURL>` in a build, so a CMS can show the preview in a cross-site frame, and `HttpOnly; SameSite=Lax` under `hamur dev`. It takes effect from the next request. Without `HAMUR_KEY` it throws `useDraftMode needs HAMUR_KEY; run hamur create-key`. On `vercel` with an `isr` rule it also sets `__prerender_bypass` to the ISR bypass token, so Vercel's cache passes the request to the function. That token then sits in the editor's browser, and whoever holds it can make Vercel render any `isr` page again on demand; when you use draft mode, leave `HAMUR_ISR_BYPASS_TOKEN` unset so each build generates its own token and a deploy retires the old one. A `maxAge` that is not a positive whole number throws a `TypeError`.
- `disable()` deletes both cookies.
- A cookie whose signature does not verify, that was signed for another cookie name, that names another build or another tenant than the request's, that is older than its `maxAge` or issued more than a minute ahead of the server's clock is ignored: a deploy, or the end of `maxAge`, ends draft mode. With [tenants](/seo#tenants) a cookie of one tenant's host turns on nothing at another's, nor at the base site.
- Hamur adds no route that turns it on. Your route checks its own secret first, refuses when the configured secret is empty, and compares in constant time:

```ts
// server/routes/draft.get.ts
import { createError, defineHandler, getQuery, sendRedirect, useDraftMode, useRuntimeConfig } from "hamur/server"

const digest = async (text: string) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))

// compares digests without an early exit, so the time says nothing about the secret
async function sameSecret(given: unknown, expected: unknown): Promise<boolean> {
  if (typeof given !== "string" || typeof expected !== "string" || expected === "") return false
  const [a, b] = await Promise.all([digest(given), digest(expected)])
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!
  return diff === 0
}

export const draft = defineHandler({
  route: "/api/draft",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const { secret, to } = getQuery(event)
    if (!(await sameSecret(secret, useRuntimeConfig(event).cmsPreviewSecret))) throw createError({ status: 401 })
    useDraftMode(event).enable()
    return sendRedirect(event, typeof to === "string" && to.startsWith("/") ? to : "/")
  },
})
```

On `netlify` and `cloudflare`, and on `vercel` for a prerendered page without an `isr` rule, the platform answers a prerendered page before the function, so draft mode reaches only pages that are not prerendered there. The `static` preset has no server: a build whose server code calls `useDraftMode` warns `useDraftMode needs a server preset; the static preset supports preview mode only`, and only `usePreviewMode` works there.

### `prerenderRoutes`

Adds paths to the prerender queue from a handler that answers a prerender request, as a link on a page the crawl followed: the path joins the queue once, the same origin and `app.baseURL` rules and `prerender.ignore` and `prerender: false` apply, and the crawl writes its answer. A path is an app path as a link carries it, `app.baseURL` included, or a URL on the same origin; query and hash are dropped, and any other URL is ignored. A handed path may be below `app.buildAssetsDir`, where a crawled link is not followed; a file the build wrote there stays. Outside a prerender (a `bun` or `node` server answering a client, `hamur dev`) the call does nothing. A server route under the `swr` or `cache` rules is not served from the cache to a prerender request, so a warm cache never leaves its paths unhanded; a handler under a cache may call it, and the call reaches the prerender request through the cache fork. `@hamur/seo` uses it to write every part of a sitemap index.

```ts
function prerenderRoutes(event: HamurEvent, ...paths: string[]): void
```

```ts
// server/index.ts
export const hiddenList = defineHandler({
  route: "/hidden-list.json",
  method: "GET",
  handler(_, { event }) {
    prerenderRoutes(event, "/hidden/1", "/hidden/2")
    return ["/hidden/1", "/hidden/2"]
  },
})
```

### `feed`, `FeedInput`, `FeedItem`, `FeedPerson`

The body of a raw handler that answers an RSS 2.0, Atom 1.0 or JSON Feed 1.1 feed. `make` gets the event and returns the feed, or a promise of it; `format` is `"rss"` (default), `"atom"` or `"json"`, and the content type is `application/rss+xml; charset=utf-8`, `application/atom+xml; charset=utf-8` or `application/feed+json; charset=utf-8`. Text is XML-escaped and the characters XML 1.0 forbids are removed; `content` is HTML, written in CDATA in RSS (every `]]>` split) and escaped in Atom. Dates are `Date` objects or strings `new Date()` reads: RFC 822 in RSS, RFC 3339 in Atom and JSON. A relative `link`, `image`, `enclosure.url` or author `url` resolves as the browser would against `site.url` and `app.baseURL`; an absolute one stays. `description` defaults to `site.description`, then the title; `link` to `<site.url><app.baseURL>`; `updated` to the newest item date; an item's `id` to its absolute link. The feed's own address in `atom:link`, `link rel="self"` and `feed_url` is the request URL on `site.url`.

```ts
function feed(
  make: (event: HamurEvent) => FeedInput | Promise<FeedInput>,
): (input: unknown, context: HandlerContext) => Promise<Response>

interface FeedInput {
  format?: "rss" | "atom" | "json"
  title: string
  description?: string
  link?: string
  language?: string
  updated?: string | Date
  image?: string
  copyright?: string
  author?: FeedPerson
  items: FeedItem[]
}
interface FeedItem {
  title: string
  link: string
  id?: string
  published?: string | Date
  updated?: string | Date
  description?: string
  content?: string
  categories?: string[]
  author?: FeedPerson
  enclosure?: { url: string; type: string; length: number }
}
interface FeedPerson {
  name: string
  email?: string
  url?: string
}
```

```ts
// server/index.ts
export const rss = defineHandler({
  route: "/feed.xml",
  method: "GET",
  raw: true,
  handler: feed(async () => ({
    title: "Example blog",
    items: (await listPosts()).map((post) => ({
      title: post.title,
      link: `/blog/${post.slug}`,
      published: post.date,
      description: post.summary,
    })),
  })),
})
```

Errors are thrown in the handler (a `500`, logged): `feed: item link "/a" is relative and site.url is not set`, `feed: item "A" published "soon" is not a date`, and for Atom `feed: atom item "A" needs published or updated`, `feed: atom feed needs updated when it has no items`. On a preset that prerenders, a route without params whose `handler` is `feed(…)` imported from `hamur/server` is written as a file (`/feed.xml`) without a `prerender.routes` line. Add the feed to the head with `app.head.link`: `{ rel: "alternate", type: "application/rss+xml", title: "Blog", href: "/feed.xml" }`.

## `hamur/pipeline`

The steps of a request as stages, for the `fetch` of `defineServer`. What stays outside any pipeline and always runs: the `request`, `beforeResponse`, `afterResponse` and `error` hooks, the request id, tracing and `Server-Timing`, the security headers, the masking of errors, and the `ipRestriction` and `basicAuth` rules and the origin check, which apply to a path whoever answers it, a stage of your own included. Rules that `routeRules()` does not apply, such as `cache`, `swr`, `isr` and `ssr`, are still read by the stages that use them.

```ts
import {
  pipeline,
  staticFiles,
  routeRules,
  middleware,
  serverRoutes,
  pages,
  notFound,
  defaultPipeline,
} from "hamur/pipeline"
```

### `pipeline`, `Stage`, `PipelineContext`

```ts
function pipeline(...stages: Stage[]): (request: Request, ctx: PipelineContext) => Promise<Response>
type Stage = (request: Request, ctx: PipelineContext, next: () => Promise<Response>) => Promise<Response>
interface PipelineContext {
  event: HamurEvent
  waitUntil(promise: Promise<unknown>): void
}
```

Composes stages left to right: each one answers, or calls `next()` once and gets the answer of the stages after it, which it may change. A pipeline whose last stage calls `next()` ends in `notFound()`. A stage of your own is any function of that shape. It runs once per pass of a request: after a `rewrite` the target pass runs the pipeline again, your stages included. A stage that wraps `next()` in `try`/`catch` must rethrow any value that is not an `Error`; the server uses such values as internal signals. A built-in stage entered twice for one request, as when `defaultPipeline` is called twice, throws `routeRules() ran twice for one request`. An argument that is not a function throws `pipeline() argument 1 must be a stage, a function of (request, ctx, next) (got string)`, and a built-in stage called with a `ctx` the server did not pass throws `staticFiles() of hamur/pipeline runs only in the fetch of defineServer, with the ctx the server passed it`.

`pipeline` knows its stages when it is composed. When the server starts (on a preset that runs per request, at the first request), it logs one warning for each configured feature whose stage the pipeline lacks:

| Stage left out   | While                                                                                                                      | Warning                                                                                                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `staticFiles()`  | the server serves `public/` itself (bun, node)                                                                             | `defineServer fetch never calls staticFiles(); public files are ignored`                                                                                       |
| `routeRules()`   | any route rule or redirects file entry                                                                                     | `defineServer fetch never calls routeRules(); redirects, rewrites, proxies, CORS, rate limits, body limits, timeouts and headers from route rules are ignored` |
| `middleware()`   | a non-empty `middleware` list                                                                                              | `defineServer fetch never calls middleware(); defineServer middleware is ignored`                                                                              |
| `serverRoutes()` | any handler, `server.openapi`, `server.graphql`, `server.syncedState`, client reports, the cron endpoint or `app.manifest` | `defineServer fetch never calls serverRoutes(); handlers, the /_hamur/ endpoints and the web manifest are ignored`                                             |
| `pages()`        | any page                                                                                                                   | `defineServer fetch never calls pages(); pages are ignored`                                                                                                    |

A `fetch` written by hand, without `pipeline`, is not checked: nothing can tell which stages a function calls without running it.

### `staticFiles`, `routeRules`, `middleware`, `serverRoutes`, `pages`, `notFound`

Each returns the stage of the default pipeline's steps of the same name, in this order:

| Stage            | Answers                                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `staticFiles()`  | a file of `public/` or a client asset, or through `env.ASSETS` on a Worker with `run_worker_first`                                                                                                                       |
| `routeRules()`   | the CORS preflight, `rateLimit`, `bodyLimit` and `timeout`, the redirects file, `redirect`, the reroute file, `rewrite` and `proxy` rules, and the rules' response `headers` and `noindex`; it wraps the stages after it |
| `middleware()`   | the `middleware` lists of `defineServer`, around the stages after it                                                                                                                                                     |
| `serverRoutes()` | handler routes and the `/_hamur/` endpoints: handler calls, tasks, cron, client reports, revalidation, OpenAPI, GraphQL; a pipeline without it serves none of them                                                       |
| `pages()`        | page routes, their form posts and the case and trailing-slash redirects                                                                                                                                                  |
| `notFound()`     | the page 404 (the nearest not-found page, else the error page), or the JSON 404 for a request whose `Accept` puts another type before HTML; with `server.fallbackProxy`, the request forwarded there instead             |

### `defaultPipeline`

`pipeline(staticFiles(), routeRules(), middleware(), serverRoutes(), pages(), notFound())`, what a server without `fetch` runs. A `fetch` that answers one path itself ends with `return defaultPipeline(request, ctx)`.

## Server entry exports

### `fetch`, `listen`, `renderPage`

Named exports of `.output/server/index.mjs` on `bun`, `bun-compile`, `node` and the presets that run node's entry, beside the default export. Importing the entry starts no server; it listens on import only when it is the script the process started. Importing it still runs the server plugins and `tasks.runOnStart`, once.

```ts
function fetch(request: Request, server?: Bun.Server): Promise<Response | undefined> // bun; node: fetch(request: Request): Promise<Response>
function listen(options?: { port?: number; host?: string }): Promise<{ url: string; close(): Promise<void> }>
function renderPage(
  request: Request,
  options?: { context?: Record<string, unknown>; address?: string },
): Promise<{ status: number; headers: Headers; html: string; payload: unknown; redirect?: string; error?: unknown }>
```

`fetch` is the handler the server runs; on bun, Bun's `server` (the second argument `Bun.serve` passes) gives it the client address, upgrades (it then resolves `undefined`), `publish` and the SSE timeout. `listen` serves it with `Bun.serve` or `node:http` on `port` and `host` (default `PORT`, else 3000, and `HOST`; `0` is a free port), over HTTPS when `server.https` or `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` are set; it installs no signal handler and starts no schedules, pub/sub or cluster. `url` is `http://<host>:<port>/`, with `localhost` for an unset or wildcard host. `close()` stops accepting, waits up to 10 seconds for requests in flight, closes the rest and resolves; the app and its `close` hook stay. A port in use rejects with the runtime's error.

`renderPage` runs the `pages()` stage alone for a `GET` of `request` with `Accept: text/html`, conditional headers dropped, `context` merged into `event.context` and `address` as the client address (without it an `ipRestriction` route answers 403). `html` is the document read whole; `payload` is the payload object of the render (the error page's for an error), `undefined` when no page rendered. A redirect answer, such as a handler's `redirect()`, gives `redirect` (the `Location` value), `html: ""` and no `payload`. A page error gives its status, the error page's HTML and, as `error`, the value that was thrown (not its `HamurError`); `error` is absent for a redirect, a not-found page nothing threw and a page that rendered. A path without a page gives the 404 page; a route rule cache is not read or written, and no shared-cache or CDN cache header is added.

## `hamur/server/http`

### `contentType`, `matchesETag`, `parseRange`

The rules public files are served by, for a handler or module that serves bytes of its own (`@hamur/blob`'s `serve` uses them). They live on this subpath, not `hamur/server`; like `hamur/server`, it is refused in client code.

```ts
import { contentType, matchesETag, parseRange } from "hamur/server/http"
```

```ts
function contentType(path: string): string
function matchesETag(ifNoneMatch: string | null, etag: string): boolean
function parseRange(header: string | null, size: number): { start: number; end: number } | "unsatisfiable" | undefined
```

`contentType` gives the type of a path by its extension, the table public files use (`text/html; charset=utf-8` for `.html`, `image/svg+xml` for `.svg`), and `application/octet-stream` for an extension it does not know. `matchesETag` is `true` when an `If-None-Match` value lists the tag (weak or strong) or is `*`. `parseRange` reads one `bytes=` range of a body of `size` bytes as an inclusive `{ start, end }`, clamped to the body; it gives `"unsatisfiable"` for a range that starts past the end (answer 416 with `content-range: bytes */<size>`) and `undefined` when the header is absent, malformed or lists several ranges (answer the whole body).

## `hamur/server/internal`

Internal: an app never imports it, and any release may change it. It is for Hamur's own packages (`hamur` and `@hamur/*`, such as `@hamur/auth`). It holds what those packages need and an app must not call, such as sealing under the purposes `seal` reserves for Hamur, `envValue(name)`, the value of an `app/env.ts` entry read at server start, `isEnvRef(value)`, and `readSecret(secret, where)`, which reads a `Secret` as a non-empty string and names `where` in its error (`auth.oauth.github.clientId reads env "GITHUB_CLIENT_ID", which is not set`). It also holds `signV4(input)` and `sha256Hex(data)`, the SigV4 signer of `signS3Request` for another AWS service (`@hamur/mail` signs `ses` with it). It also holds `diagnostic`, `DiagnosticError` and `DiagnosticCode` of `hamur/kit`, for an error a package's server code throws because of the app's config. It also holds `sqlFragment` and `createSqlFragment`, which make a `SqlFragment`, so only Hamur's packages can. It also holds `watchDecisions(fn)`, which calls `fn` with each authorization check the process makes after it, and `explainAs(event, principal, action, resource, context?)`, the `explain` of an event for `GET <baseURL>` with no cookies and `principal` in place of the resolver's, left out of `watchDecisions`; the devtools `authz` tab is their only caller. It also holds `canAs(event, principal, action, resource, options?)`, `can` for a principal the caller names instead of the request's, for a right someone who is not there must still have: `@hamur/cms` asks it for the sender of an invite. It also holds `clearMemo(event)`, which drops what the request keeps of its earlier calls, its authorization checks among them, so the next ones read anew: `@hamur/cms` calls it around each change of `cmsEntry`. It also holds `publishTopic(topic, data)`, the `publish` that takes topics starting `hamur:`, and `presenceMembers(topic)`, the member list of a `presence` topic for a reader that does not join it, `undefined` where none is kept and a 503 thrown while it cannot be read: `@hamur/cms` asks it before it saves an entry. The server build of `hamur build` and the dev SSR build refuse it in a file whose nearest `package.json` is not named `hamur` or `@hamur/adapter-<name>`, an app file, a layer or another package included, with `hamur/server/internal is internal to Hamur and cannot be imported outside the hamur and @hamur/* packages: server/index.ts → server/auth.ts`; like every `hamur/server` subpath, it is refused in client code. What an app may use is on a public entry instead.

### `cacheFork`

The cache fork of an event: the copy of the request that a cached answer runs on, with an empty `context`, no cookie, `authorization` header or client address, and the tenant and runtime of the event it was made from. Code that must not depend on the visitor but has no cache fork to run on (a source that fills a list shared by every visitor, on a runtime without the request context) calls it to get the anonymous event. A fork made this way is tied to no cache entry, so `cacheTag(event, …)` on it tags nothing.

```ts
function cacheFork(event: HamurEvent, varies: string[]): HamurEvent
```

`varies` lists the request headers the fork keeps; `[]` keeps none.
