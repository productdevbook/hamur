# Server

Server code lives in `server/` and runs on every preset. It uses the Web `Request` and `Response`; everything is imported from `hamur/server`. A server is made of [handlers](/handlers), and one file, `server/index.ts`, says which of them are reachable and what runs around them.

## The one door

`server/index.ts` has two kinds of content. Its named exports are the handlers: what a page can import from `#server` and what the server answers. Its default export, `defineServer`, is everything else: plugins, request middleware and handler middleware, in the order written.

@include samples/forms/server/index.ts

| `defineServer` key  | Holds                                                                | Runs                                                                                              |
| ------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `plugins`           | `definePlugin(…)` results                                            | once, when the server starts                                                                      |
| `middleware`        | `defineMiddleware(…)`, or `{ route, handler }` to run under one path | before every request that matches, in this order                                                  |
| `handlerMiddleware` | `defineMiddleware(…)`                                                | around every handler of this door, before its own `middleware`                                    |
| `exports`           | `{ Counter }`, imported names                                        | never: `.output/server/index.mjs` exports each by name, beside its default export                 |
| `fetch`             | `pipeline(…)` of `hamur/pipeline`, or `(request, ctx) => Response`   | for every request, in place of the default pipeline                                               |
| `error`             | `defineErrorHandler(…)`                                              | for every error answer, after the `error` hooks ([Errors](/errors#changing-the-error-answer))     |
| `render`            | `defineRenderHandler(…)`                                             | around every page answer, the error page's included ([Errors](/errors#changing-the-error-answer)) |

Any other key throws at build: `defineServer has no "routes"; it takes plugins, middleware, handlerMiddleware, exports, fetch, error, render`. The build reads this file without running your code. It holds imports, re-exports and the default export, nothing else; module code would run on one side of the split, so it fails with `server/index.ts:<line>: this file is split by the build; it holds imports, re-exports and export default defineServer(…); move other code to a file it imports`. Each `route` is a string literal in `:param` syntax. `handlerMiddleware` and `middleware` must be array literals, and every entry of `handlerMiddleware` an imported name, because the client stub embeds its client part.

What the file may export, and the errors for the rest:

- `export { a, b as c } from "./x.ts"` and `export * from "./x/index.ts"` are followed to any depth. A handler is `const a = defineHandler({ … })` at the top level of its file, with any name, in any folder; `server/index.ts` itself defines nothing.
- A constant, a class or a factory call in the chain fails: `server/index.ts: export "a" is not defined with defineHandler: the build reads \`const a = defineHandler({ … })\` at its definition and runs nothing`. A star over a file with helpers therefore fails; name the handlers instead.
- Two stars that provide one name fail: `server/index.ts: export "same" comes from both ./a.ts and ./b.ts; JavaScript would drop it. Name one: export { same } from "./a.ts"`.
- A package name fails: `a package joins with addServer` (see [Modules](/modules#the-kit)).

`exports` is for what the host imports from the built entry by name, such as a Durable Object class on Cloudflare (see [Deploy](/deploy/presets/cloudflare#durable-objects)). It is an object literal of names imported in this file: anything else fails with `server/index.ts: exports must be an object literal of imported names; the build reads it`. A name the built entry already exports (`default`, `fetch`, `port`, `websocket`, `handler`, `close`, `listen`, `renderPage`, `middleware`, `scheduled`, `queue`, `email`, `tail`, `HamurWebSocket`) fails with `server/index.ts: exports.fetch collides with an entry export of the built server; rename it`. A layer or a module adds its own `exports`; one name in two doors fails with `exports "Room" is exported by server/index.ts and by layer "billing"`. The server never imports these files itself, so `hamur dev` does not load them.

Folders under `server/` mean nothing: the tree is yours, and moving a file never changes what is public or what guards it. `server/graphql` ([GraphQL](/graphql)) keeps its rules. An app with no `server/index.ts` has no server code: pages render, `public/` is served, and `import { x } from "#server"` fails with `#server needs server/index.ts: create it and export the handlers the client may call`.

### Your own pipeline

A request runs a pipeline of stages: public files, route rules, the `middleware` list, handler routes, pages, and the 404. `fetch` replaces it with your own, composed from the same stages of `hamur/pipeline` and any of your own. A stage is `(request, ctx, next) => Promise<Response>`: it answers, or calls `next()` and gets the answer of the stages after it.

@include samples/server/health-stage.ts

@include samples/server/pipeline.ts

A `fetch` written by hand works too; `defaultPipeline` is the pipeline a server without `fetch` runs:

@include samples/server/pipeline-by-hand.ts

The hooks, the request id, tracing, `Server-Timing`, the security headers and the masking of errors run around any `fetch`, and so do the `ipRestriction` and `basicAuth` rules and the origin check. A stage you leave out is a feature you turn off: without `routeRules()` the rules' redirects, rewrites, proxies, CORS, rate limits, body limits, timeouts and headers are not applied (caching and `ssr` rules still are), and without `serverRoutes()` no handler or `/_hamur/` endpoint answers. Your own stages run once per pass: after a `rewrite`, they run again for the target. A stage that wraps `next()` in `try`/`catch` must rethrow anything that is not an `Error`. Since `pipeline` knows its stages, the server logs a warning at start for each configured feature whose stage is missing, once: `defineServer fetch never calls routeRules(); redirects, rewrites, proxies, CORS, rate limits, body limits, timeouts and headers from route rules are ignored`, and in the same form `staticFiles()` (`public files are ignored`), `middleware()` (`defineServer middleware is ignored`), `serverRoutes()` (`handlers, the /_hamur/ endpoints and the web manifest are ignored`) and `pages()` (`pages are ignored`). A `fetch` written by hand is not checked. The stages are listed in the [API reference](/api-reference/server).

## A handler with a route

Without `route` a handler is internal: pages call it, nothing else does, and it is not in the OpenAPI document. With `route` the same handler also answers a public URL as a JSON endpoint, and a page still calls it by name. This one answers `GET /api/hello` with `{"message":"Hello"}`:

@include samples/forms/server/hello.ts

These read a parameter from the path, and a page calls `getPost({ id })`:

@include samples/forms/server/posts.ts

`route` is a string literal below `app.baseURL`: `:name`, `:name?`, a mixed segment such as `/shop/:category-:id`, and a named last catch-all `/**:rest`. An unnamed `/**`, a `*` segment, a missing leading `/` and a pattern that does not parse fail the build with the file and the export in the message. `method` is `GET`, `POST` (the default), `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`, `CONNECT`, `TRACE`, `QUERY` or, with `raw`, `"*"`; every method but `GET` and `POST` needs a `route`. Two handlers on one path with two methods are one route: a `PUT` on a path that has `GET` and `DELETE` answers 405 with `allow: DELETE, GET, HEAD`. The same method and path twice fails the build and names both sides:

```
Server route "/v1/x" (server/p.ts#b) conflicts with "/v1/x" (server/p.ts#a): duplicate GET /v1/x
```

A server route and a page can share a path. The route wins for every method but `GET`, and for a `GET` whose `Accept` does not include `text/html`; otherwise the page wins.

**Input.** The path, the query and the body merge into one object, the `input` of the call. `GET`, `HEAD`, `OPTIONS`, `CONNECT` and `TRACE` read the path and the query; the other methods read the body too. A name that two places send with two values answers 400 `Input "id" differs between path and body` (`path and query`, `query and body`), so `PUT /v1/users/1` with `{"id": 2}` cannot pass a check on the path and write another row. A body that is not an object is the whole input when the route has no parameter and the request no query. Nothing is coerced: a parameter is text until the schema says otherwise, so `input` with `z.number()` on a path parameter answers 400 on every call; use `z.coerce.number()`. The type checker names a route parameter that `input` lacks, and `hamur dev` answers 500 with `getPost: route "/api/posts/:id" has parameter "id", which input does not declare` for a schema it can read.

A request with a body must be `application/json`; any other type answers 415 with `accept-post`, `accept-patch` or `accept-query`. A route takes no form body. The body limit is `server.maxBodySize`.

**Answer.** The value is sent as JSON with status 200, or `status` when the definition sets it (200 to 299), or the one `setResponseStatus` set.

| The handler gives                | The route answers                                                                                                                                                                                                                                                                            |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a value                          | JSON, `JSON.stringify` after a check that refuses what JSON would lose: a `Map`, a `Set`, a `bigint`, a cycle, `NaN`. The error names the handler and the path, such as `posts.ts#getPost returned an instance of Map at output.tags, which JSON cannot carry; return plain data on a route` |
| `undefined`, `null`              | 204, no body                                                                                                                                                                                                                                                                                 |
| a string                         | a JSON string                                                                                                                                                                                                                                                                                |
| a `Response`                     | that response, with the headers set on the event                                                                                                                                                                                                                                             |
| a `Blob`, `File`                 | the bytes                                                                                                                                                                                                                                                                                    |
| a stream                         | `text/event-stream`, each chunk JSON, then `event: end`                                                                                                                                                                                                                                      |
| `redirect()`, returned or thrown | a redirect with `Location`                                                                                                                                                                                                                                                                   |
| a thrown error                   | JSON, or the HTML error page when the request prefers HTML                                                                                                                                                                                                                                   |

A failed `input` answers 400 with every issue; see [Validated routes](#validated-routes-and-openapi). A cross-site form post is refused before the router with 403, as for every path.

### `raw`: a plain HTTP endpoint

`raw: true` hands the request over. The shape stays `handler(input, ctx)`, with `input` the path and query only and the body unread on `event.request`: `handler({ id }, { event })`, and `handler(_, { event })` when there is no parameter. There is no 415 rule, no input merge, no JSON check and no `output`; the value goes through the response rules below, so a string is HTML. `method: "*"` answers every method. A raw handler has no id endpoint and no stub, and importing one from `#server` in client code fails: `app/x.tsx imports stripeHook from "#server", but it is raw: it answers a URL, not a call`.

@include samples/server/post-get.ts

Read the request through the event helpers:

| Helper                                                                             | Does                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getQuery(event)`                                                                  | the query as an object; repeated names are arrays                                                                                                                                                                                                                                                                                                                            |
| `getRouterParam(event, name)`, `getRouterParams(event)`                            | decoded route params                                                                                                                                                                                                                                                                                                                                                         |
| `readBody(event)`                                                                  | JSON, form or text, by content type; 400 on bad JSON, 413 above `server.maxBodySize` (1 MiB)                                                                                                                                                                                                                                                                                 |
| `readFormData(event)`, `readBodyBytes(event)`                                      | the form data, the bytes                                                                                                                                                                                                                                                                                                                                                     |
| `readBodyStream(event)`                                                            | the body as a stream, never buffered, under `maxBodySize`                                                                                                                                                                                                                                                                                                                    |
| `readValidatedBody(event, validate)`, `getValidatedQuery(event, validate)`         | `validate` is a Standard Schema, or a function that returns the value, `true`/`undefined` (keep the value read) or `false` (400); a `HamurError` it throws answers as it is, a plain `TypeError` or `RangeError` (not a subclass) is a 400 with its message, any other throw is a 400 `Validation failed` in production (the message is kept in dev) and is logged at `warn` |
| `getRequestHeader`, `getRequestHeaders`, `setHeader`, `setHeaders`, `appendHeader` | request and response headers                                                                                                                                                                                                                                                                                                                                                 |
| `getCookie`, `setCookie`, `deleteCookie`                                           | cookies; `setCookie(event, name, value, { domain, path, expires, maxAge, httpOnly, secure, sameSite, partitioned })`                                                                                                                                                                                                                                                         |
| `setResponseStatus(event, code)`                                                   | the response status                                                                                                                                                                                                                                                                                                                                                          |
| `sendRedirect(event, to, code = 302)`                                              | returns a redirect `Response`. A target on another origin needs `sendRedirect(event, to, { external: true })` (the options also take `status`); without it the call answers a 500. Only `http:` and `https:` are sent                                                                                                                                                        |
| `getRequestURL(event)`                                                             | the request URL; `x-forwarded-host` and `x-forwarded-proto` are used only with `server.trustProxy`; with `app.origin` (or `HAMUR_ORIGIN`) set, its origin is that one and no header changes it                                                                                                                                                                               |
| `getRequestIP(event, { xForwardedFor, trustedHops })`                              | the client address the server sees (`bun`: the socket, `node`: the peer, `cloudflare`: `cf-connecting-ip`, `netlify`: `context.ip`, `vercel`: the first `x-real-ip` value); with `xForwardedFor: true`, the `x-forwarded-for` entry `trustedHops` places from the end (1 to 10, default 1: the last) when there is one. `server.trustProxy` does not change it.              |
| `accepts(event, kind, supported, fallback?)`                                       | the member of `supported` the `Accept`, `Accept-Language` or `Accept-Encoding` header ranks highest (`kind` is `"type"`, `"language"` or `"encoding"`); wildcards count, `q=0` excludes, a tie keeps your order                                                                                                                                                              |
| `assertMethod(event, methods, { allowHead })`, `requireContentType(event, types)`  | throw 405 with `Allow`, or 415 `Content-Type must be one of <types>`                                                                                                                                                                                                                                                                                                         |
| `redirectBack(event, { fallback, allowQuery, status })`                            | a redirect (303) to the request's `Referer` when it is on the public origin, else to `fallback` (`/`); the query is dropped unless `allowQuery`                                                                                                                                                                                                                              |
| `isSafePath(segment)`, `joinSafe(base, ...parts)`                                  | refuse what static serving refuses (`..`, `%2e%2e`, absolute paths, NUL, `\`); `joinSafe` throws 400 instead of leaving `base`                                                                                                                                                                                                                                               |
| `getUserAgent(event)`, `getRequestGeo(event)`                                      | the parsed `User-Agent` (`browser`, `engine`, `os`, `device`, `cpu`, `isBot`; client hints win) and the platform's geolocation as `{ country, region, city, latitude, longitude }`: cloudflare `request.cf`, vercel and netlify headers, `{}` on bun and node unless `server.trustProxy` and `cf-ipcountry`                                                                  |
| `rewriteHTML(response, handlers)`                                                  | streams an HTML response through the runtime's `HTMLRewriter`, one `on(selector, handler)` per entry; bun and cloudflare presets only, and a node, vercel or netlify build that imports it fails naming the definition. For Markdown at run time, `Bun.markdown.html()` is bun-only; `hamur/markdown` works everywhere                                                       |
| `useGlobalCss(event)`                                                              | the URLs of the app's global CSS, a new array each call: in a build `manifest.css` (the CSS that app plugins, route middleware and the error page import, not a page's or layout's CSS), in `hamur dev` the stylesheet links of the dev client tags, and `[]` for an event the app handler did not create. Use it in a route that renders its own HTML document (below).     |

@include samples/server/post-create.ts

### Link the global CSS in your own document

A route that returns a full HTML document does not go through the page handler, so nothing links the app's CSS for it. `useGlobalCss(event)` returns the URLs, already prefixed with `app.baseURL` and `app.buildAssetsDir`. It works in handlers, request middleware and an in-process `$fetch`. A page's own CSS is not in the list in a build; in `hamur dev` it holds the CSS of every page, so a rule that only a page imports can style the document in dev and not in a build.

@include samples/server/global-css.ts

## What a `raw` handler returns

| Returned                            | Response                                                                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| a `Response`                        | sent as it is, with the headers set on the event merged in                                                                                       |
| an object, array, number or boolean | JSON                                                                                                                                             |
| a string                            | `text/html` unless a content type was set                                                                                                        |
| bytes or a `Blob`                   | `application/octet-stream` unless set                                                                                                            |
| a `ReadableStream`                  | streamed                                                                                                                                         |
| `null` or `undefined`               | 204 with no body                                                                                                                                 |
| any value with status 204 or 304    | sent with no body; an answer to `HEAD` keeps its headers and has no body                                                                         |
| a thrown `createError`              | its status, as JSON or the HTML error page                                                                                                       |
| any other throw                     | 500, or the `status`/`statusCode` of the thrown value when it is an HTTP error status (400 to 599); the message is the status text in production |

@include samples/server/robots.ts

A raw handler can look at the request before it answers, as this one does for a key:

@include samples/server/handler-hooks.ts

## Mount a fetch app

`fromWebHandler(app)` turns an app of the Web `fetch` shape (a Hono app, a Workers module, any `{ fetch(request, env, ctx) }` or the function itself) into a handler body. Give it a raw handler with a catch-all route and `method: "*"`:

@include samples/server/web-handler.ts

The app sees the URL without the route's prefix: `/api/legacy/hello?name=Ada` reaches it as `/hello?name=Ada`. Without `base`, the prefix is the request path minus the catch-all's segments (a route without a catch-all needs `base`, else the request throws `fromWebHandler without base needs a catch-all route such as "/api/hono/**:path"; /api/x matched a route without one, so pass { base }`); `fromWebHandler(app, { base: "/api" })` cuts `/api` instead (below `app.baseURL`), and a path outside `base` reaches the app unchanged. The method, the headers, the query and the body go through; the body is streamed, not read first, under `server.maxBodySize` (a `bodyLimit` rule raises it): a larger `content-length` is a 413 before the app runs. `fetch` is called as `app.fetch(request, env, { waitUntil })`, with `env` the platform env of the event (`event.runtime.env`, the bindings on Cloudflare) and `waitUntil` the event's. Its `Response` is the answer, the app's own 404 included.

## Run an Express or Connect handler

`fromNodeHandler(handler)` runs a handler of the `(req, res, next)` shape (an Express app or router, a Connect stack, any middleware function) on the `bun` and `node` presets. Give it a raw handler with `method: "*"`, like a mounted fetch app:

@include samples/server/node-handler.ts

`req` is an `IncomingMessage`-shaped readable: `method`, `url` (the path and query, whole, not cut at the route), `headers` in lower case, `httpVersion` and `socket.remoteAddress`. The body is streamed when the handler reads it, under `server.maxBodySize` (a `bodyLimit` rule raises it); a larger `content-length` is a 413 before the handler runs. `res` is a `ServerResponse`-shaped writable with `statusCode`, `statusMessage`, `setHeader`, `getHeader`, `removeHeader`, `hasHeader`, `writeHead`, `write`, `end`, `headersSent`, `flushHeaders` and the `finish` and `close` events. The answer starts at the first `write`, `flushHeaders` or `end`, and later `res.write` chunks stream to the client in order, so a handler can stream. A header value with a line break throws, as in node.

`next()` hands the request to the stages after the route (the page, then the 404), as if the route had not matched. `next(error)` fails the request with that error. A handler that throws or rejects fails it too. Every preset that does not run in a browser-like isolate runs it. On `cloudflare`, `vercel` with the edge runtime and the other isolate presets there is no `node:http`: the build fails with `fromNodeHandler in server/legacy.ts#legacy needs a node or bun preset; the "cloudflare" preset has no node:http`.

## Fall back to another server

`server.fallbackProxy` moves a site over one page at a time. Requests that Hamur cannot answer go to the old server instead of the 404:

@include samples/fallback-proxy-config.ts

A request that matches no public file, no handler route and no page is forwarded with its method, path, query and streamed body: `/legacy/x?a=1` goes to `https://old.example.com/legacy/x?a=1`, below any path the URL has. It is forwarded as a `proxy` route rule forwards: `host` and the hop-by-hop headers are dropped, a redirect is passed on rather than followed, and an unreachable server is a 502. A catch-all page (`[...slug]`, `[[...slug]]`) does not count as a match, so the old server wins over it; a concrete page such as `/about` renders here. A path with a handler route for another method answers 405, and a handler that throws a 404 answers it: neither is forwarded. The request's `cookie` and `authorization` headers go along, the session cookie included, as with a `proxy` rule, so point `fallbackProxy` only at an origin you trust. A rewrite's target, and a browser request that a handler route hands to a page of the same shape, render here. With the [`node-middleware`](/deploy) preset and `middleware({ fallthrough: true })`, the proxy is tried before `next()`. The prerender never forwards.

In the browser, a `Link` to a path that no concrete page matches is a plain navigation, a full page load, since that page may live on the old server. The client knows only that the option is set, never its URL. The URL must be an absolute `http:` or `https:` URL, else the config fails to load: `server.fallbackProxy must be an absolute http: or https: URL (got "legacy.example")`. A `static` build has no server to forward from and lists `server.fallbackProxy` among the dropped features.

## Middleware

The `middleware` list of `defineServer` runs before every request that matches, and before every route, handler call and page. `defineMiddleware` takes a function `({ event, input, context, next })`, or an object with a `server` part (and a `client` part for [handler middleware](/handlers#middleware)). Returning nothing continues. Returning a value ends the request with it. `await next()` runs the rest and returns its response, so code after it sees the answer and can set `event.response.headers`; a returned `Response` replaces the answer. `next({ context })` merges values into `event.context`. A throw is the request's error, and a thrown `redirect()` redirects. An entry `{ route: "/admin/**", handler }` runs only under that path; the pattern is a route rule's (`*` one segment, a last `**` zero or more segments), below `app.baseURL`, and `/admin/**` also matches `/admin`. A request middleware has no `client` part, because nothing runs it in the browser: list a middleware that has one in `handlerMiddleware`.

A step can send the request to another page without a redirect: return `rewrite(path)` from `hamur/app`, as a route middleware does. The address stays and the answer is the target's.

@include samples/rules/server/bucket.ts

The step does not call `next()`. The request goes on as a request for the target, which runs its access rules, static files, origin check, `rewrite` and `proxy` rules, the request steps not entered yet, and then its handler route or page. The answer keeps the headers the step set on `event.response`. A thrown `rewrite()` does the same. A target must be an app path; an external one throws `TypeError: rewrite target must be an app path; use a proxy rule for https://example.com/x`. A request that is rewritten to a path it already visited, or a sixth time, answers 508 `Rewrite loop: /a → /b → /a`. The browser sees such a rewrite only as the document it got: hydration renders the target and `useRoute().mask` is the address. A mapping the browser must apply to its own navigations belongs in a `rewrite` rule or the reroute file, see [Rewrites](/route-rules#rewrites).

An entry is a step or `{ route, handler }`, and that is the only way to scope one: there is no `matcher`, and a handler has no `use` list. To see which rules a pattern covers in a test, call `matchRouteRules({ "/admin/**": {} }, { path: "/admin" }).patterns`.

@include samples/rules/server/request-list.ts

The `event.context` object carries values on to the handler and to the `load` files of a page. It is what SvelteKit calls `event.locals` and Fresh calls `ctx.state`: Hamur has no `event.locals`, a middleware writes `event.context.user` and the handler reads it. To type the keys a middleware sets, augment `HamurEventContext` (and `HamurRuntimeEnv` for the platform bindings on `event.runtime.env`) with `declare module "hamur/server"`; see the API reference.

@include samples/server/locale-middleware.ts

A middleware that refuses a request refuses it before the handler, and a route middleware (`app/middleware`) runs only on a navigation in the browser, so only the lists of `defineServer` and the `middleware` of a handler guard anything on the server. The same object can sit in both lists, and a guard that matters is listed in both: the request list protects the document under a path, the handler's list protects the data on every call; see [Sessions and security](/sessions-and-security#protecting-a-page-and-its-data).

## The request, anywhere

A helper in `server/utils/` has no `event` argument, and passing one down every call is noise. `useEvent()` returns the event of the request that is running, so the helper reads it where it is.

@include samples/server/request-context.ts

It works in a handler, a handler route, middleware, a `load`, an app plugin on the server and the page render, and it follows the request across `await`, timers and `event.waitUntil`: two requests at the same time never see each other's event. `getCookie(name)`, `setCookie(name, value)` and `deleteCookie(name)` without an event use it, and so does a handler called on the server without `{ event }` ([Handlers](/handlers)).

Every request runs inside the request context, an `AsyncLocalStorage` store of the preset. `useEvent()` throws where no request runs: in module code, in a server plugin, or in a timer a plugin started. In a cached computation it returns the cache's own copy of the event, which carries only the headers `varies` names ([Storage and cache](/storage-and-cache)). The error messages are in the [API reference](/api-reference/server#useevent).

The context has a small price. The `bun` preset answering `GET /api/hello` ran at 14,187 requests a second with it on and 14,453 with it off, 1.8 % fewer (medians of 7 alternating runs). The off build's own runs ranged over 4,615 requests a second, 32 % of its median, because the machine was shared and loaded. So the run measures a cost smaller than its noise, and the context stays on by default. To turn it off, set `server.asyncContext` to `false` in `hamur.config.ts`; `useEvent()` then throws `useEvent() needs the request context; set server.asyncContext: true in hamur.config.ts`, unless tracing is on. On Cloudflare the context needs the `nodejs_compat` compatibility flag.

## The platform env, without an event

`useRuntimeEnv()` of `hamur/server` returns the platform's environment with no event: on `cloudflare` the `env` of `cloudflare:workers` (the bindings, typed through `HamurRuntimeEnv`), on `netlify` `Netlify.env.toObject()`, on every other preset `process.env`. It works at module scope and in a server plugin, before the first request.

```ts
import { definePlugin, useRuntimeEnv } from "hamur/server"

export default definePlugin(async () => {
  await useRuntimeEnv().KV.put("started", "1")
})
```

It is not `useRuntimeConfig()`, which merges the `HAMUR_*` variables into your config. In `hamur dev` on cloudflare it returns the bindings of the wrangler proxy once the proxy is up, and `process.env` before that.

## Order of a request

1. The `request` server hook.
2. Static files from `public/` and the client assets.
3. The CORS preflight for a `cors` rule, the origin check, then the [redirects file](/route-rules#the-redirects-file), rules that `redirect`, the reroute file, and rules that `rewrite` or `proxy`.
4. The `middleware` list of `defineServer`, outermost entry first: each module's list, each layer's from low priority to high, then the app's.
5. The [OpenAPI document](#validated-routes-and-openapi) and the [GraphQL endpoint](/graphql), when they are on.
6. A matching server route, a handler's `route` or a `raw` one.
7. A path with routes but none for the method: 405 with `allow`.
8. `/_hamur/fn/<id>`, the endpoint of a handler a page calls.
9. With `app.trailingSlash: "redirect"`, a 308 to the path without its trailing slash when that path is a page; with `"always"`, a 308 to the path with one.
10. A request that does not prefer `text/html` and matches no page: a JSON 404.
11. A `POST` to a page with `?_fn=<id>` runs that handler and renders the page ([Forms](/forms-and-login#without-javascript)); any other `POST` to a page answers 405.
12. The page, or the HTML 404 error page when no page matches.

With [`server.fallbackProxy`](#fall-back-to-another-server), a request that steps 10 and 12 would answer with a 404 is forwarded instead.

`allow` adds `HEAD` when `GET` is there and `OPTIONS` for a path with a `cors` rule.

## Plugins and hooks

A `definePlugin(fn)` in the `plugins` list runs once, when the server starts, or at the first request on Cloudflare, Vercel and Netlify. It gets `{ hooks, runtimeConfig, log, addLogSink, addSpanExporter, addMetricExporter }`.

@include samples/forms/server/timer.ts

The hooks are `request(event)`, `beforeResponse(event, response)`, `afterResponse(event, response)`, `error(error, event)`, `render:html` and `close`. They return nothing and cannot replace the response; `beforeResponse` may change its headers. A hook that throws is logged and the response still goes out, except `request`, whose error answers the request. `close` runs when the `bun` or `node` server shuts down: on the first `SIGTERM` or `SIGINT` the server stops accepting connections, lets requests in flight finish for up to 10 seconds, runs `close` and exits with code 0; a second signal exits with code 1. See [Deploy](/deploy/presets/bun#shutdown).

## Server-sent events

`createEventStream(event, { heartbeat })` returns `push(data, { id, event, retry })`, `close()`, `onClosed(callback)` and `send()`. Return `send()` from the handler. Strings are sent as they are and other values as JSON. The options of `push` write the `id:`, `event:` and `retry:` lines; a client that reconnects sends the last `id` back as `Last-Event-ID`. `push` returns a promise that resolves when the stream has room again, so `await push(…)` slows a fast producer to its reader. `onClosed` runs once when the stream ends, by `close()`, a closed connection or an aborted request; release timers there.

@include samples/server/stream.ts

A function as the second argument is the generator form, which returns the `Response` itself: each `{ data, event?, id?, retry? }` the generator yields is one `push`, the next value is pulled once the client has read the last, and the end of the generator writes `event: end` and closes. A throw writes `event: error` with the error as the client may see it and reaches the `error` hook. A client that goes aborts the generator's `signal` and calls its `return()`, so its `finally` runs once.

@include samples/server/event-generator.ts

`$fetch.stream(url)` reads such a stream in the browser or on the server as `for await (const e of $fetch.stream("/api/ticks"))`, each `e` being `{ data, text, event, id }`. It stops at `event: end`, throws at `event: error`, and after a dropped connection opens it again after the server's `retry` (default 3000 ms) with `Last-Event-ID`. `break` or `options.signal` stops it.

@include samples/api/app-fetch-stream.ts

While the stream is open it writes the comment `: ping` every `heartbeat` milliseconds (default `15000`; `false` or `0` turns it off; above 2147483647 or not an integer throws), so the runtime and proxies in front do not close a quiet stream. Clients ignore comment lines. A ping is skipped while the client has not read what was sent before, the timer starts when `send()` is called and stops when the stream closes, the client goes away or the body is cancelled. On the `bun` preset an event stream has no idle timeout.

## Work after the response

Work the client does not wait for, such as an analytics call or a cache warm-up, goes in `after(event, fn)`. It starts once the answer's body is fully sent, so the client gets the answer first, and `fn` can still read the event and call `useEvent()`. The tasks of one request run one after another in the order you added them; one that throws is logged and goes to the `error` hook with `phase: "after"`, and the rest still run. `onDispose(event, fn)` runs once when the request ends, with no argument after the last chunk, or with the reason when the client leaves first, which suits a stream that holds a subscription.

@include samples/server/after.ts

On `bun` and `node` the tasks run in the server process, and the drain at `SIGTERM` waits up to 5 s for them. On `cloudflare`, `vercel` and `netlify` they go through the platform's `waitUntil`, which keeps the function alive until they end, within the platform's own limit.

## Serve files and HTML from a route

`serveStatic(event, { getMeta, getContents })` answers a file the way public files are answered: `ETag`, `Last-Modified`, `304` for `If-None-Match` and `If-Modified-Since`, `206` and `416` for `Range`, and `HEAD` with no body. The file source is yours: `getMeta(id)` returns `{ size?, mtime?, etag?, type?, encoding? }` or `undefined` when there is no such file, and `getContents(id)` returns its body. The `id` is the path your route's catch-all (`**:path`) captured, and one that `isSafePath` refuses (`..`, `%2e%2e`, a backslash, NUL) is a miss. When `id` is not a file, `id` plus each of `indexNames` (default `["/index.html"]`) is tried. A miss returns `undefined` so the handler can go on, or, with `fallthrough: false`, answers 404; a method other than `GET` and `HEAD` is a miss, or with `fallthrough: false` a 405 with `Allow: GET, HEAD`. Without a `size`, `getContents` is read once to count it, so give a `size` for a large file. The `type` of the meta wins over the one the file's extension gives, and an `encoding` marks contents stored compressed, which are sent whole.

`` html`…` `` is a template that escapes every interpolation, joins an array, renders `null`, `undefined` and `false` as nothing and leaves a nested `html` value alone. `unsafeHTML(text)` marks text you already trust. A handler that returns the result answers `text/html; charset=utf-8`.

@include samples/server/serve-static.ts

In `hamur dev` only, a JSON answer to a request with `?pretty` in its query or an `Accept` that names `text/html` is indented with 2 spaces, so a browser shows an API route readably; a build answers compact JSON. An `OPTIONS` request to a server route that has no `OPTIONS` handler and no CORS rule answers `204` with the `Allow` header that the `405` of that path carries, such as `GET, HEAD, OPTIONS, POST`; a path with a `cors` rule keeps its preflight.

## Streaming a body

`createStream(event, write, { type })` returns the `Response` at once and runs `write(s)` after it, with `s.write(chunk)`, `s.pipe(stream)`, `s.sleep(ms)`, `s.onAbort(callback)` and `s.aborted`. The type is `type`, else the one the handler set on the response, else `application/octet-stream`. `write` waits while the client has not read what was sent, `sleep` resolves at once when the client goes, and `onAbort` runs once then. An error thrown in `write` cuts the stream and is logged. A handler that wants plain text or NDJSON writes it this way; one that returns an `AsyncIterable` answers `text/event-stream`. See the server API reference.

@include samples/server/create-stream.ts

A stream still ends at the platform's limit on one response, which Hamur cannot raise:

| Preset        | Limit on one response                                                             |
| ------------- | --------------------------------------------------------------------------------- |
| `bun`, `node` | none                                                                              |
| `cloudflare`  | none while the client stays connected                                             |
| `vercel`      | the function's `maxDuration`: 300 s by default, up to 800 s on Pro and Enterprise |
| `netlify`     | 60 s, not configurable; a streamed response is also capped at 20 MB               |

A client that must stay subscribed longer reconnects; an `EventSource` does so on its own.

## WebSockets

The guide to everything realtime, with the per-preset table, is [Realtime](/realtime).

A socket is a handler with a `route` and a `websocket` key: `defineHandler({ route, websocket: { upgrade, open, message, close, error, drain, origin } })`. It runs on the `bun`, `node` and `cloudflare` presets (on Cloudflare in a Durable Object by default, see [Deploy](/deploy/presets/cloudflare#websockets)); a build for any other preset fails and names the route. A socket has no `input`, `output`, `events`, `raw` or `status`, and no stub: importing one from `#server` fails with `<file> imports chat from "#server", but it is a websocket: it answers a URL, not a call`. The `middleware` of the handler and `handlerMiddleware` run before the upgrade, and a refusal there leaves no socket. Any other key of `websocket` throws `websocket key "x" is not a key; use origin, upgrade, open, message, close, error, drain, idleTimeout, ping, maxBackpressure, compress, schema, durableName`. A message above `server.maxBodySize` (1 MiB by default) closes the socket. On `node` that close has code `1009`, counted as the fragments of a message arrive and, for a compressed message, while it is inflated; a client frame that is not masked, a continuation frame with nothing to continue, a new message inside a fragmented one, a control frame that is fragmented or above 125 bytes, and a close code outside 1000 – 1003, 1007 – 1014 and 3000 – 4999 close with `1002`, and text or a close reason that is not UTF-8 with `1007`. Fragmented messages reach `message` whole, with pings answered between the fragments. A client close frame is answered with its code, and `close` runs once with the client's code and reason; `peer.close(code, reason)` sends its frame and ends the connection 5 s later if the client has not answered.

`upgrade(event)` runs before the `101` and decides the handshake: return a `Response` (or throw one, or a `createError`) to refuse, or `{ protocol, headers, context }` to choose a subprotocol the client offered, add headers to the `101` and put values into `peer.context`. Each peer knows its `remoteAddress` (as `getRequestIP` gives it), its `readyState`, and `peers`, the open peers of its route in the process (on Cloudflare, in its Durable Object); `peer.terminate()` drops the connection without a close frame. On the `bun` preset, a client that offered protocols gets the first one it offered back in the `101` when `upgrade` chooses none; `node` and `cloudflare` then send no `Sec-WebSocket-Protocol`. Choose the protocol in `upgrade` when it matters.

A peer that sent no frame for `idleTimeout` seconds (default `120`, `0` off) is closed with `1001` and reason `"idle timeout"`. After `ping` seconds without a frame (default `30`, `0` off) the server sends a ping, and again every `ping` seconds; browsers answer with a pong, so an open tab stays connected. `ping` must be below `idleTimeout` when both are on. `peer.send(data)` returns the bytes still buffered for the peer, and a peer with more than `maxBackpressure` bytes buffered (default 16 MiB) is closed with `1008` and reason `"backpressure"`, so a client that stops reading cannot hold the server's memory. `drain(peer)` runs once the buffer that a `send` left is written, the moment to send more. On Cloudflare workerd decides all four, and the build logs a line naming each route whose `websocket` sets `idleTimeout`, `ping`, `maxBackpressure` or `compress`.

```ts
import { defineHandler } from "hamur/server"

export const feed = defineHandler({
  route: "/_ws/feed",
  websocket: {
    idleTimeout: 60,
    ping: 20,
    maxBackpressure: 1024 * 1024,
    open: (peer) => peer.send("ready"),
    drain: (peer) => peer.send("more"),
  },
})
```

```ts
import { createError, defineHandler } from "hamur/server"

export const graphql = defineHandler({
  route: "/_ws/graphql",
  websocket: {
    upgrade(event) {
      const token = event.url.searchParams.get("token")
      if (!token) throw createError({ status: 401 })
      return { protocol: "graphql-transport-ws", context: { token } }
    },
    open: (peer) => peer.send(`${peer.peers.size} online`),
  },
})
```

A peer joins a topic with `peer.subscribe("room")` and leaves it with `peer.unsubscribe("room")`; `peer.topics` lists what it holds. `peer.publish("room", data)` sends to every other subscriber of the topic, and `publish("room", data)` from `hamur/server` sends to all of them from any handler, plugin, task or hook, with a value that is not a string, `ArrayBuffer` or `Uint8Array` sent as its JSON text. Subscribing twice is one subscription, and a peer that closes leaves all its topics before `close` runs, so a publish from `close` does not reach it. A topic is a non-empty string of at most 256 characters, else `TypeError: WebSocket topic must be a non-empty string of at most 256 characters`. Topics reach the peers of one process: on Cloudflare, the peers of one `HamurWebSocket` object (`publish` reaches the object named `hamur`); with `cloudflare.websocket: "worker"` there are no topics: `subscribe` and `peer.publish` throw, and `publish` rejects with, `WebSocket topics need cloudflare.websocket: "durable": a Worker cannot send to a socket that another request accepted`, since a Worker can send only on the sockets of its own request.

With several instances of the app on the bun preset, `server.pubsub: { driver: "redis" }` carries topics between them through Redis (`Bun.redis`, URL from `REDIS_URL` or `url`). `publish` and `peer.publish` also go on the channel `hamur:ws:<topic>` (the prefix is `channelPrefix`), and every other instance delivers the message to its own subscribers of the topic; an instance skips its own messages, so nothing arrives twice. `revalidateTag`, `revalidatePath`, `invalidateRouteCache` and a cache's `expire()` go on `hamur:cache:invalidate` when they reached a `memory` mount, and each other instance runs the same call on its own `memory` mounts; a shared driver such as `redis` needs no message. An instance handles these messages in the order they arrived, so a client told through a topic after a `revalidateTag` reads the fresh value on any instance. When Redis is unreachable, `publish` reaches the local peers only, the server logs `server.pubsub lost redis://cache:6379; retrying` once per outage (without the password) and reconnects after 100 ms, doubling up to 5 s.

```ts
// hamur.config.ts
export default {
  server: { pubsub: { driver: "redis" } },
}
```

```ts
import { defineHandler, publish } from "hamur/server"

export const room = defineHandler({
  route: "/_ws/room",
  websocket: {
    open: (peer) => peer.subscribe("room"),
    message: (peer, message) => peer.publish("room", message),
  },
})

export const announce = defineHandler({
  route: "/api/announce",
  method: "POST",
  handler: async () => {
    await publish("room", { notice: "maintenance at 22:00" })
  },
})
```

With `schema: { message, send }` (Standard Schemas) a socket speaks JSON both ways. A text frame is parsed and validated with `schema.message` before `message`, which gets the value; a frame that is binary, not JSON or invalid reaches `error` as a `400` `HamurError` (`WebSocket message must be a JSON text frame`, `WebSocket message is not JSON`, `Invalid WebSocket message` with the issues in `data`), `message` does not run and the socket stays open. `peer.send` and `peer.publish` send every value as its JSON text; `schema.send` types that value and is never run. Without `schema`, `peer.send` takes a string, an `ArrayBuffer` or a `Uint8Array` and throws a `TypeError` for anything else.

In the browser, `connectWebSocket(path)` from `hamur/app` opens the socket at `app.baseURL` + `path` and reconnects after a close the page did not ask for: after 500 ms, doubling to 30 s with ±20 % jitter, and at once when the browser comes back `online`. `close()` ends it for good, and `{ reconnect: false }` turns reconnecting off. On a route whose `websocket` object literal sets `schema` the client sends and receives JSON, and once `hamur typegen` ran `send` and the `message` callback are typed from the route, and a path no socket route matches fails to compile.

```ts
import * as z from "zod"
import { defineHandler } from "hamur/server"

export const chat = defineHandler({
  route: "/api/chat",
  websocket: {
    schema: { message: z.object({ text: z.string() }), send: z.object({ text: z.string(), at: z.number() }) },
    message: (peer, { text }) => peer.send({ text, at: Date.now() }),
  },
})
```

```ts
import { connectWebSocket } from "hamur/app"

const chat = connectWebSocket("/api/chat")
chat.on("message", ({ text, at }) => console.log(text, at))
chat.send({ text: "hello" })
```

`compress: true` turns on `permessage-deflate` when the client offers it. On `node` each message is compressed alone (no context takeover either way), messages under 1024 bytes are sent uncompressed, and a compressed message that does not inflate closes with `1007`; on `bun` Bun's own `perMessageDeflate` is turned on for the server when any route sets `compress`, and each send passes the route's `compress`. `compress` must be `true` or `false`, otherwise `websocket compress must be true or false (got "yes")`.

A browser sends the page's cookies with a WebSocket handshake from any site, so the socket refuses another origin by default. An upgrade passes when it has no `Origin` header (a non-browser client), when the `Origin` host is the host of the request (with `server.trustProxy`, the forwarded host), or when the `Origin` is in `server.originCheck.allow`. Anything else gets a `403` with the message `WebSocket origin not allowed` before `open` runs, and the server logs a warning once per origin. The `origin` key changes the rule: it takes `"same"` (the default), `"any"`, a list of origins such as `["https://admin.example"]` (plus an absent `Origin`), or a function `(origin, event) => boolean` that decides for every upgrade. An entry that is not an origin, such as `"https://a.example/x"`, throws a `TypeError` when the handler is defined. `hamur dev` applies the same check.

@include samples/server/socket.ts

### Synced state

`server.syncedState: true` (or `{ path?, maxKeys?, maxSubscriptions? }`) adds a socket route at `/_hamur/synced` (or `path`, under `app.baseURL`) that keeps one JSON value per room and key, and sends each change to every socket subscribed to that key. Off (the default), the path answers 404. Frames are JSON: a client sends `{ "t": "sub", room, key }`, `{ "t": "unsub", room, key }` and `{ "t": "set", room, key, value }`; the server answers `{ "t": "val", room, key, value? }` (no `value` while none is stored) and `{ "t": "err", room, key, status, message }`. A subscriber gets the current value first, then every change. A `set` sends `val` to every subscriber of the key, the writer included, so concurrent writers end on the value the server stored last. `room` and `key` are non-empty strings of at most 256 characters, else `err` 400 `Synced room and key must be non-empty strings of at most 256 characters`; a value whose JSON is above 65536 bytes answers `err` 413 `Synced value is above 65536 bytes`, and a new key past `maxKeys` (default 10000) answers `err` 413 `Synced state is full`; neither is stored. `maxKeys` counts every key ever written, since nothing deletes one. A socket holds at most `maxSubscriptions` (default 1000) subscriptions; one more `sub` answers `err` 413 `A synced state socket holds at most 1000 subscriptions` until it sends an `unsub`. Any other frame answers `err` 400 `Invalid synced state message`.

The server hook `syncedState:access({ event, room, key, mode })` decides who reads (`"read"`, each `sub`) and writes (`"write"`, each `set`); `event` is the upgrade request's, so the context your middleware set is there. A throw refuses that key only: the client gets `err` with the thrown `HamurError`'s status and message (any other throw is `403` `Forbidden`), the value is neither sent nor stored, and the socket stays open for its other keys. A refused `sub` also ends a subscription the socket held for that key, so a client whose access was revoked stops receiving it. Without a listener every client may read and write every room, and the first socket logs `server.syncedState has no syncedState:access hook: every client may read and write every room`.

```ts
// server/access.ts
import { createError, type ServerPlugin } from "hamur/server"

export const access: ServerPlugin = (server) => {
  server.hooks.hook("syncedState:access", ({ event, room, mode }) => {
    if (room.startsWith("user:") && room !== `user:${event.context.userId}`)
      throw createError({ status: 403, message: "Not your room" })
    if (room === "announcements" && mode === "write") throw createError({ status: 403 })
  })
}
```

From a page, `useSyncedState(key, initial, { room? })` (or `syncedState` from `hamur/app`) reads and writes a key through one socket per page; the render shows `initial` and the shared value arrives after hydration. See [`syncedState`](/api-reference/app#syncedstate-syncedstate-syncedstateoptions) and [`useSyncedState`](/api-reference/adapters#usesyncedstate).

On bun and node the values live in the memory of the process: they are lost at a restart, and two instances of the app keep two separate sets (`server.pubsub` does not carry them). On Cloudflare the route runs in the `HamurWebSocket` object named `hamur` and keeps values and subscriptions in its storage, so they survive hibernation; the build binds the object as it does for a socket route. A preset without WebSockets fails the build with `server.syncedState needs WebSockets, which the "netlify" preset cannot run (it runs on: bun, node, cloudflare)`, and so does `cloudflare.websocket: "worker"`: `server.syncedState needs cloudflare.websocket: "durable": with "worker" each isolate would keep its own values`.

## JSON-RPC

The `jsonRpc` key of `defineHandler` makes a route a [JSON-RPC 2.0](https://www.jsonrpc.org/specification) endpoint: `defineHandler({ route, jsonRpc: { methods, maxBatchSize? } })`. Each method is a handler made with `defineHandler`, so a call's `params` is its input, checked by its `input`, and its `middleware` runs; it runs in process, with `ctx.event` the route's event. Without `websocket` the route answers `POST` only (`405` otherwise) with a body of type `application/json` (`415` otherwise), behind the origin check and the body limit; the answer is `200` with JSON, or `204` with no body when every request was a notification. With `websocket` beside it the route is a socket whose text frames are requests, one request or batch per frame, answered on the same peer; `upgrade`, `open`, `close`, `error` and the options stay, `message` is refused, and a binary frame answers `-32600`. Over a socket, `ctx.signal` aborts when the peer closes.

```ts
import * as z from "zod"
import { defineHandler } from "hamur/server"

const add = defineHandler({
  input: z.object({ a: z.number(), b: z.number() }),
  handler: ({ a, b }) => a + b,
})

export const rpc = defineHandler({ route: "/rpc", jsonRpc: { methods: { add } } })
export const rpcSocket = defineHandler({
  route: "/rpc/ws",
  websocket: { origin: "same" },
  jsonRpc: { methods: { add } },
})
```

`id` comes back as it was sent, a string, a number or `null`; a request without `id` is a notification and gets no answer. A batch runs its calls together and answers in request order, notifications left out. The errors are JSON-RPC's: `-32700` `Parse error` for text that is not JSON; `-32600` `Invalid Request` for a request that is not a `"2.0"` request object (`params`, when sent, an array or an object), an empty batch, or a batch above `maxBatchSize` (default `50`); `-32601` `Method not found`; `-32602` `Invalid params` with `data: { issues }` when `input` refuses `params`; `-32000` with the message and `data: { status, data }` of a thrown `createError(...)` or a `fail(status, data)`; and `-32603` `Internal error` for anything else, with the thrown message in dev only. That last error reaches the `error` hook with `phase: "function"`.

A JSON-RPC route has no client stub: `import { rpc } from "#server"` in client code fails with `<file> imports rpc from "#server", but it is a JSON-RPC route: it answers a URL, not a call`, and the OpenAPI document lists none. A method keeps its own stub when `server/index.ts` exports it too. `defineHandler` and the build refuse what cannot run: `jsonRpc needs a route`; `jsonRpc cannot be used with handler, input, output, raw, status, events, cache, prerender, batch or live: its methods answer`; `jsonRpc needs method "POST"`; `jsonRpc method "add" must be a handler made with defineHandler`; `jsonRpc method "add" cannot have route, raw, websocket, batch, live or jsonRpc`; `jsonRpc maxBatchSize must be a positive integer (got 0)`; and `websocket message cannot be used with jsonRpc: the methods answer each message`.

## Validated routes and OpenAPI

A handler with a `route` carries its schemas once. `input` checks the request, types the handler and describes the parameters; `output` checks the answer and describes the 200; `meta` describes the operation. The server builds an OpenAPI 3.2 document from its own route list. Hamur has no validator of its own: any library that implements [Standard Schema](https://standardschema.dev) works with no adapter, such as zod, valibot or arktype.

### Write a route with a schema

```ts
// server/posts/rename.ts
import { createError, defineHandler } from "hamur/server"
import * as z from "zod"

export const renamePost = defineHandler({
  method: "PATCH",
  route: "/api/posts/:id",
  input: z.object({
    id: z.coerce.number().int(),
    notify: z.enum(["yes", "no"]).default("no"),
    title: z.string().min(1),
  }),
  output: z.object({ id: z.number(), title: z.string() }),
  meta: { summary: "Rename a post", tags: ["posts"] },
  async handler({ id, title }) {
    const post = await db.rename(id, title)
    if (!post) throw createError({ status: 404, message: "Not found" })
    return post
  },
})
```

`id` is a number and `title` a string, with no annotation. `id` comes from the path, `notify` from the query and `title` from the body; the document puts each where it is read. A return value that does not fit `output` is a type error, and `output` also runs on the value at run time. A key that is not a route parameter, with `GET`, `HEAD` or `DELETE`, is documented as a query parameter; with the other methods, in `requestBody`. A route without `input` and `output` costs nothing extra per request.

### The 400 answer

When `input` fails, the handler does not run and the request answers 400 with every issue. `in` names where the key was sent: `"params"` for a key of the route, `"query"` or `"body"` for the rest, and for a key nobody sent `"body"` where the route reads a body and `"query"` where it does not. `path` is an array of strings and numbers, and `message` is the library's own text.

```http
PATCH /api/posts/abc?notify=maybe
content-type: application/json

{"title":""}
```

```json
{
  "status": 400,
  "message": "Validation failed",
  "data": {
    "issues": [
      { "in": "params", "path": ["id"], "message": "Invalid input: expected number, received NaN" },
      { "in": "query", "path": ["notify"], "message": "Invalid option: expected one of \"yes\"|\"no\"" },
      { "in": "body", "path": ["title"], "message": "Too small: expected string to have >=1 characters" }
    ]
  }
}
```

The messages depend on the library. A body that is not valid JSON is the usual 400 of `readBody`, and one above `server.maxBodySize` is a 413; both come before validation. A schema whose `validate` throws is a 500, not a 400. Called by id or from a form, the same failure carries the issues as they came, which `useForm` reads.

### Turn on the document

`server.openapi` is `false` by default. `true` turns it on with defaults; an object sets `path`, `info`, `servers` and any other root field of the document, such as `components`, `security` or `tags`.

@include samples/openapi-config.ts

The document is served on `GET` and `HEAD` at `/_hamur/openapi.json`, or at `path`, below `app.baseURL`. It is built on the first request and kept. When `server.openapi` is off, the path is not answered and the build carries no OpenAPI code. `openapi`, `paths` and `jsonSchemaDialect` cannot be set in the config.

### Serve an API reference page

`server.openapi.ui` is `false` by default. `"scalar"` or `"swagger"` serves a page that shows the document, at `/_hamur/api-docs` below `app.baseURL`; `{ provider, path }` moves it. `ui` and `prerender` are fields of the `server.openapi` object, so they cannot be set while the document is off.

@include samples/server/openapi-ui.ts

The page loads the viewer from jsDelivr, by exact version and with an `integrity` hash, when a visitor opens it; the server itself makes no request. That page alone answers a `Content-Security-Policy` that allows `https://cdn.jsdelivr.net` for scripts and styles, with the page's own nonce, so the app's policy keeps every other page as it was. The page is built for each request and answers `cache-control: no-store`. A guard in the `middleware` list covers the page and the document alike.

`ui` fails at load with `server.openapi.ui must be false, "scalar", "swagger" or { provider, path } (got "redoc")`, and a path that starts without `/`, holds `?` or `#`, or equals `server.openapi.path` fails with `server.openapi.ui.path must differ from server.openapi.path` or the `path` message.

### Write the document at build

`prerender: true` makes `hamur build` request the document from the built server and write it to `.output/public/_hamur/openapi.json` (below `app.baseURL`). The static preset has no server, so this file is how it serves the document; on a server preset the file is answered first and the run-time route stays. The page is not written: it carries a nonce, which is per request. `prerender` fails at load with `server.openapi.prerender must be a boolean (got "yes")`.

### The methods of a route

A route's method is the `method` of its handler, and the document lists exactly that. `meta` does not set it. A `raw` route with `method: "*"` answers every method, so it has no single method to list: it is documented as `get` and the server logs one line, once per route and process:

```
[hamur] openapi: /api/echo answers every method; documented as get, give it a method
```

Give the route a `method` to document it and to answer 405 for the others.

### Schemas in the document

A schema appears in the document only when it has `~standard.jsonSchema`, the Standard JSON Schema side of the interface. Without it the schema still validates, but it is documented as `{}`, and the first request to the document logs one warning per route and part:

```text
[hamur] openapi: PATCH /api/posts/{id} body schema has no ~standard.jsonSchema; documented as {}
```

zod and arktype schemas carry it. A valibot schema does not; wrap it with `toStandardJsonSchema` from `@valibot/to-json-schema`:

```ts
import * as v from "valibot"
import { toStandardJsonSchema } from "@valibot/to-json-schema"

const input = toStandardJsonSchema(v.object({ title: v.pipe(v.string(), v.minLength(1)) }))
```

`input` is described as what a client sends, `output` as what the handler returns.

### Server-sent events

`events` describes the `data` of each event a route sends with `createEventStream`. Like `output` it is never run. It types the `data` that `$fetch.stream` reads from the route, and nothing on the server: the handler returns the stream's `Response`. The document lists the success response as `text/event-stream`. A route has one success body, so `output` and `events` together throw `events cannot be used with output: a route has one success body`. `events` needs a `route`, and a `raw` handler may have it.

```ts
// server/ticks.ts
import { createEventStream, defineHandler } from "hamur/server"
import * as z from "zod"

export const ticks = defineHandler({
  method: "GET",
  route: "/api/ticks",
  raw: true,
  events: z.object({ count: z.number() }),
  meta: { summary: "Count to five" },
  handler(_, { event }) {
    const stream = createEventStream(event)
    let count = 0
    const timer = setInterval(() => {
      stream.push({ count: ++count })
      if (count === 5) {
        clearInterval(timer)
        stream.close()
      }
    }, 1000)
    stream.onClosed(() => clearInterval(timer))
    return stream.send()
  },
})
```

### QUERY routes

`method: "QUERY"` is a safe method that carries a body, for searches too large for a URL. It needs a `route`. Its input merges as on `POST`, the document lists it under the `query` operation of the path with the input in `requestBody`, and a 415 sets `accept-query`.

```ts
// server/search.ts
import { defineHandler } from "hamur/server"
import * as z from "zod"

export const search = defineHandler({
  method: "QUERY",
  route: "/api/search",
  input: z.object({ terms: z.array(z.string()), limit: z.number().default(20) }),
  output: z.array(z.object({ id: z.number(), title: z.string() })),
  meta: { summary: "Search posts" },
  handler: ({ terms, limit }) => db.search(terms, limit),
})
```

### `meta`

`meta` is plain data that is only read when the document is built.

| Field                                          | Does                                                                                |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| `summary`, `description`, `tags`, `deprecated` | copied to the operation; without `tags` the first static path segment is used       |
| `operationId`                                  | the operation id; the default is the method and route name, as in `patchApiPostsId` |
| `security`, `externalDocs`, `x-*`              | copied to the operation                                                             |
| `requestBody`                                  | replaces the generated request body, for forms or other content types               |
| `responses`                                    | merged over the generated ones by status; an entry replaces that status whole       |
| `hidden`                                       | leaves the route out of the document                                                |

WebSocket routes, middleware, plugins, pages and handlers without a `route` are never listed. Middleware is not read, since its effect cannot be seen from code; describe an auth check with `components.securitySchemes` and `security` in the config, or with `meta.security` and `meta.responses`.

### In tests and scripts

`getOpenAPIDocument({ routes, baseURL, config })` builds the document without a server. Each call builds a new one.

@include samples/server/openapi-document.ts

### Protect the document

The document lists your whole API to anyone who asks. In production put it behind a request middleware, which runs before the document is answered. The sample answers 401 when `DOCS_TOKEN` is unset or empty, so a missing variable never opens the document.

@include samples/server/openapi-guard.ts

### Cached routes

A `GET` handler with `cache` is documented like any other. Validation runs inside the handler, so the first request is validated and a 400 is never stored. A cache hit does not run the handler.

> **Warning.** On a cache hit the handler does not run, so nothing is validated. A header the answer depends on belongs in `varies`, so it is part of the cache key, and an authorization check belongs in the request middleware: a request without the header can otherwise be answered from the cache.

## $fetch

`$fetch(url, options)` is a small fetch client, available in `hamur/server` and `hamur/app`. It takes `method`, `query`, `body` (objects are sent as JSON), `headers`, `baseURL`, `responseType`, `signal`, `timeout` and `retry`. A response that is not 2xx throws a `FetchError` with `status`, `statusText`, `data` and `url`. `$fetch.raw` returns `{ response, data }`. In `query`, an object (alone or inside an array) is sent as JSON, a `Date` as an ISO string, `null` as an empty value and `undefined` is dropped; an array repeats the key.

@include samples/server/fetch.ts

On the server, a URL that starts with `/` is answered in process: the app handler gets a new request, with no socket. Inside a `load` use `ctx.fetch`, which also forwards the request's `cookie` and `authorization` headers; to call your own handler, import it from `#server` instead. `hamur typegen` types calls to your own routes; see [Modules](/modules).

### Call another Worker

On the `cloudflare` preset, `createFetch({ binding: "API" })` makes a client whose `/` URLs call `env.API.fetch` of a [service binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/), so one Worker calls another without a public request. Declare the binding in `services` of the wrangler config. Method, headers, body, `query`, JSON handling, `retry` and `FetchError` are those of `$fetch`; the request's host is `http://localhost`, or the origin of `event` when you pass one, and a URL that is absolute still goes to the network. A name that is not in the env throws `createFetch binding "API" is not in the env`, and on any other preset the call throws `createFetch binding needs the cloudflare preset`. `binding` is a `hamur/server` option only; `createFetch` of `hamur/app` does not take it.

A binding is another app, so the request's `cookie` and `authorization` are not forwarded to it, and its `set-cookie` does not reach the visitor; pass what it needs in `headers`. Only the request id goes along.

The type argument is the other app's route table: `hamur typegen` writes it as `HamurAppRoutes` in `.hamur/types/fetch-routes.d.ts`, with no augmentation, so a second app names it without merging the two apps' `HamurFetchRoutes`. Write `createFetch<import("../api/.hamur/types/fetch-routes").HamurAppRoutes>({ binding: "API" })`; the sample below spells the same table out so it stands alone. A literal URL that the table matches has its `body` and `query` checked and its data typed; a URL the table does not list stays untyped, as it does for `$fetch`.

@include samples/server/fetch-binding.ts
