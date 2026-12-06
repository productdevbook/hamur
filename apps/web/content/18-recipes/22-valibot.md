# Valibot with Hamur

Goal: use [Valibot](https://valibot.dev) for every schema Hamur takes. Hamur has no validator of its own and no Valibot code. It takes any [Standard Schema](https://standardschema.dev), an object with a `~standard.validate` function, and Valibot is one. The runnable samples are in `apps/web/samples/valibot/`; `valibot` and `@valibot/to-json-schema` are devDependencies of the docs app, and Hamur has no module for them.

```sh
bun add valibot
bun add @valibot/to-json-schema
```

The second package is needed only where Hamur asks for a JSON Schema ([next section](#when-hamur-needs-a-json-schema)).

Three rules hold in every place below:

- The schema's **output** is what your code gets: the handler's input, `search`, an env value. Its **input** type is what a caller may send, so a transform changes the type between the two.
- A failed check never runs your code. Where it answers a request, it is a `400`, except for a page's params, which are a `404`.
- A schema that validates asynchronously is refused in an env entry (`app/env.ts`). Elsewhere Hamur awaits it.

## When Hamur needs a JSON Schema

A Valibot schema validates, but it does not carry `~standard.jsonSchema`, the second half of the standard that describes the schema as JSON Schema. Hamur reads it to make the [OpenAPI document](/api-reference/server-details#schemas-in-the-document), to list the input of an [MCP tool](/mcp), to register a [page tool](/mcp#page-tools), and to describe the items of a [pagination](/pagination) answer. `toStandardJsonSchema` from `@valibot/to-json-schema` adds it and keeps the validation:

```ts
import { toStandardJsonSchema } from "@valibot/to-json-schema"
import * as v from "valibot"

const input = toStandardJsonSchema(v.object({ title: v.string() }))
```

Hamur asks for the `draft-2020-12` target, which the package supports. What you wrap decides what is described: the converter reads the schema as a client sends it (`input`) or as the server returns it (`output`). A pipe such as `v.pipe(v.string(), v.toNumber())` is described by its string part on the input side, so the JSON Schema of a number read from a string says `string`.

Where the JSON Schema is optional, a plain Valibot schema still validates:

| Place                                     | Without the wrapper                                                                 |
| ----------------------------------------- | ----------------------------------------------------------------------------------- |
| OpenAPI (`input` and `output` of a route) | the part is documented as `{}` and the first request to the document logs a warning |
| items of `cursorPage` and `offsetPage`    | the item is documented as `{}`                                                      |
| `search` of a page                        | every key is read as text, so a number needs `v.toNumber()`                         |
| MCP tool, resource or prompt              | the endpoint fails at definition: `its input schema has no ~standard.jsonSchema`    |
| page tool (`inputSchema`)                 | `defineTool` throws: `WebMCP tool "x": inputSchema has no ~standard.jsonSchema`     |

## Routes: params, query and body

A handler with a `route` and an `input` reads one object made of the route's params, the query and the JSON body. The schema checks all of it, and the handler's parameter has the schema's output type: `id` below is a `number`, because a param in a URL is text and `v.toNumber()` turns it into one.

@include samples/valibot/route.ts

A request that does not fit is answered `400` `Validation failed`, and the handler does not run. Every issue is `{ in, path, message }`: `in` is `"params"`, `"query"` or `"body"`, `path` is an array of strings, and `message` is Valibot's own text or the one you gave (`Write a title`). `output` runs on what the handler returns; a value it refuses is a masked `500`. See [Validated routes](/server#validated-routes-and-openapi) and [the 400 answer](/api-reference/server-details#the-400-answer).

## Handlers and actions

A handler without a `route` is a server function. Its `input` works the same way, and the client stub is typed from it. What the caller must send is the schema's input type; what the handler gets is its output type.

@include samples/valibot/function.ts

A failed check answers `400` `Validation failed` with `data.issues`, the issues as Valibot made them. When the handler is called from a [`Form`](/forms-and-login) the answer is `{ issues, values }`, each issue reduced to `{ path, message }` with a `path` of strings, so `useForm(fn).fields` can put the message under the field. A form sends text, and an empty field arrives as `undefined`, so the message goes on `v.string()` too. A number field needs `v.toNumber()`, or a name with the `n:` prefix ([the form codec](/api-reference/forms-details#the-form-codec)). The answer is described in [what a handler returns to a form](/api-reference/forms-details#what-a-handler-returns-to-a-form). See [Handlers](/handlers#validation).

The same `input` applies to a [task](/tasks) and to a method of a [JSON-RPC route](/realtime#json-rpc). A task's `run` gets the output; a payload the schema refuses rejects the run with `400` `Validation failed`:

@include samples/valibot/task.ts

A JSON-RPC method answers `-32602` `Invalid params` with `data.issues` as `{ path, message }`.

## Page params and the query string

A page checks its params with `meta.params`, one schema for each named param, and its query string with the `search` export. The page reads the outputs: `useRoute().params.id` is a number, and `ctx.search.page` in a `load` is a number with its default filled in.

@include samples/valibot/page.ts

A param that fails answers the page's `404` (`Page Not Found: <path>`; in `hamur dev` the issues are in `data`). A query that fails answers `400` `Invalid search params` with `data.issues` as `{ path, message }`, the path joined with dots. After `hamur typegen` the schema's output is the type of `search`. See [Params that are checked](/api-reference/routing-details#params-that-are-checked) and [Search params](/api-reference/routing-details#search-params).

## Environment variables

An entry of `app/env.ts` takes a schema. The raw value is a string, or `undefined` when the variable is unset and has no `default`, and `default` is a string too.

@include samples/valibot/env.ts

The server stops at start with `Invalid environment variables:` and one line for each entry: `API_URL is required`, or the entry's name, Valibot's message and what was read (`(got "…")`; for a private entry only the length, and the value is removed from the message). The types of `#hamur/env/private` follow the output: `PORT` is a `number`. The schema must validate synchronously. See [Environment](/environment).

## Content collections

A collection's `schema` checks each page's frontmatter or each data entry at build, and its output replaces the entry. The output must be JSON, so keep a date as a string.

@include samples/valibot/content.config.ts

A failure is one line for each issue, with the file and the field, and fails the build. The entry's type in a query is the output type. See [Content](/content#schemas).

## MCP tools

A handler listed in `mcp.tools` is a tool, and its `input` is the tool's `inputSchema`, so it must be wrapped, and it must be an object schema. Annotate a field with `v.description` to describe it to the agent.

@include samples/valibot/mcp.ts

A call whose arguments the schema refuses answers a tool result with `isError` and one line for each issue; the handler does not run. Resources and prompts take their `input` the same way, and a refusal there is `-32602`. A prompt's fields must be strings. See [MCP](/mcp).

A page can offer tools to the browser's agent with `defineTool`. Its `inputSchema` is wrapped too, `execute` gets the validated output, and a failed check throws `Invalid input for WebMCP tool "summarize-post": <message> at <path>`:

@include samples/valibot/page-tool.ts

## Notifications and app events

The `input` of a notification is checked by `notify` before anything is sent:

@include samples/valibot/notification.ts

A wrong input rejects with `notify("invoice-paid"): the input is refused by its schema: <message>`. Typegen reads `server/notifications/`, so `notify` is typed from the schema. See [Notifications](/notifications).

`server/events.ts` gives one schema to each [app event](/events), and `emitAppEvent` and `defineListener` are typed from their output:

@include samples/valibot/events.ts

A payload the schema refuses throws in the emitter: `emitAppEvent("user.registered"): the payload is refused by its schema: <message> at userId`. Write the event names as keys, as the sample does; the build reads them without running the file.

## Pagination

`cursorInput()` and `offsetInput()` are Hamur's own schemas for `cursor`, `limit`, `page` and `perPage`. The item of an answer is yours: `cursorPage(item)` and `offsetPage(item)` validate each item and describe it in OpenAPI, so wrap it:

@include samples/valibot/pagination.ts

Items the schema refuses fail the answer. See [Pagination](/pagination).

## WebSocket messages

With `schema`, a text frame is parsed and validated before `message` runs, and `message` gets the output. `schema.send` only types what `peer.send` takes; it never runs.

@include samples/valibot/websocket.ts

A frame that is binary, not JSON or invalid reaches the `error` hook as a `400` `Invalid WebSocket message`, with the issues in `data`, and the socket stays open. See [JSON in both directions](/realtime#json-in-both-directions).

## Module options

A module that sets `schema` has its merged options validated before `setup`, and `setup` gets the output, so defaults and transforms apply:

@include samples/valibot/module.ts

An issue fails the build: `Invalid options for module "sitemap": sitemap.hostname: <message>`. See [Option schemas](/modules#option-schemas).
