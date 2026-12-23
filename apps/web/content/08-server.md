# Server

Code that must not run in the browser, such as reading a database or calling an API with a secret key, goes in `server/`. This handler answers `GET /api/hello`:

@include samples/forms/server/hello.ts

## The one door

A handler can be reached only when `server/index.ts` exports it. The starter already exports `hello` and `getPost`. The last line below needs `server/time.ts` from [Getting started](/getting-started). The page that calls it also links to the `/contact` page from that guide.

@include samples/my-app/server/index.ts

Every other file in `server/` is private, so you can arrange the folder as you like. What else this file may hold is in [Server details](/api-reference/server-details#the-one-door).

> **Warning.** Anyone can call an exported handler, also one without a `route`. Check who is calling inside the handler or in its `middleware`, as [Sessions and security](/sessions-and-security#protecting-a-page-and-its-data) shows.

## Call a handler from a page

Import it from `#server`. The browser gets a small function that calls the server, never the handler's code:

@include samples/my-app/app/pages/index.tsx

[Data](/data) shows how to load data for a page, and [Handlers](/handlers) has every way to call one.

## A handler with a route

`route` gives a handler a public URL. A part that starts with `:` is a parameter:

@include samples/server/post.ts

The parameters, the query and the JSON body reach the handler as one object. What you return is sent as JSON, and a thrown `createError` is the error answer. [Route details](/api-reference/server-details#a-handler-with-a-route) lists the methods and every kind of answer.

## Validated routes and OpenAPI

Give the handler an `input` schema, and it runs only when the request fits. This one uses Zod (`bun add zod`):

@include samples/server/post-rename.ts

A parameter in a URL is always text, so `z.coerce.number()` turns it into a number. Valibot, ArkType and any other [Standard Schema](https://standardschema.dev) library work too; [Valibot with Hamur](/recipes/valibot) lists every place that takes a schema.

### The 400 answer

A request that does not fit is answered with status 400 and one issue for each problem. Here the title is empty:

```json
{
  "status": 400,
  "message": "Validation failed",
  "data": { "issues": [{ "in": "body", "path": ["title"], "message": "Write a title" }] }
}
```

### Turn on the document

Hamur can describe your routes in an OpenAPI document, and show it as a page:

@include samples/server/openapi-ui.ts

The document is at `/_hamur/openapi.json` and the page at `/_hamur/api-docs`.

> **Warning.** The document lists your whole API to anyone who asks. Put it behind a check before you deploy: [Protect the document](/api-reference/server-details#protect-the-document).

## Answer with text, HTML or a file

`raw: true` gives you the whole request and sends what you return as it is:

@include samples/server/robots.ts

A string is sent as HTML unless you set another type, and you can return any Web `Response`. `null` and `undefined` answer 204 with no body, so the `null` that Next's `Response.json(null)` sent as 200 is `return Response.json(null)` here. The [table of answers](/api-reference/server-details#what-a-raw-handler-returns) has the rest.

## Middleware

A middleware runs before every request. It can refuse the request, or add a value that handlers read from `event.context`:

@include samples/server/locale-middleware.ts

List it in `server/index.ts`, next to your exports:

@include samples/server/locale-door.ts

To run it for some paths only, write `{ route: "/admin/**", handler: locale }` in the list.

> **Warning.** A check on `/admin/**` protects the page, not the handlers the page calls. List the same middleware in the `middleware` of each of those handlers.

## Read the request in a helper

`useEvent()` gives you the running request, so you do not pass it from function to function. `getCookie` without an event reads that request too:

@include samples/server/request-context.ts

It throws outside a request, for example in a server plugin.

## Call an API

`$fetch` sends objects as JSON, reads the answer and throws a `FetchError` when the status is not 2xx. On the server, a URL that starts with `/` calls your own app without the network:

@include samples/server/fetch.ts

To call your own handler, import it instead: you get its types and its checks.

## Work after the response

`after` runs a function once the answer is sent, so the visitor does not wait for it:

@include samples/server/after.ts

`onDispose` runs when the request ends, also when the visitor leaves early.

## Plugins and hooks

A plugin runs once, when the server starts. Use it to add hooks that run for every request:

@include samples/forms/server/timer.ts

List it in `plugins` of `defineServer`. The [hooks table](/api-reference/server#defineplugin-serverplugin-hamurserver-serverhooks-errorcontext-errorphase) names every hook.

## Server-sent events

Send a page new values as they happen with a generator. Each `yield` is one event:

@include samples/server/event-generator.ts

Read it in the browser with `for await (const event of $fetch.stream("/api/ticks"))`. [Realtime](/realtime#streamed-responses) has the other kinds of stream and the time limit of each host.

## WebSockets

A handler with a `websocket` key keeps a connection open in both directions:

@include samples/server/socket.ts

In a browser, only pages of your own site may open it, unless you set `origin`. [Realtime](/realtime#websockets-per-preset) covers rooms, JSON messages and the hosts that run sockets.

## Mount a fetch app

Keep an app you already have, such as a Hono app, under one path of your site:

@include samples/server/web-handler.ts

The app sees the URL without `/api/legacy`. For an Express app use [`fromNodeHandler`](/api-reference/server#fromnodehandler), which needs a Bun or Node server.

## Fall back to another server

Move an old site over one page at a time. Requests that your app has no page for go to the old server:

@include samples/fallback-proxy-config.ts

> **Warning.** The visitor's cookies, the session included, are sent along. Use only a server you trust.

## Where to go next

- [Database](/database): keep your data.
- [Storage and cache](/storage-and-cache): small values and slow results.
- [Forms and login](/forms-and-login): let visitors send data.
- [Server details](/api-reference/server-details): the order of a request, the limits and the error messages.
