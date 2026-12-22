# Errors details

The rules, limits and messages behind the [Errors](/errors) guide. The signatures are under [`createError`](/api-reference/app#createerror-hamurerror-createerroroptions) and the headings after it.

## What the visitor sees

| Error                                                        | Status                      | Message and `data` in production                                      |
| ------------------------------------------------------------ | --------------------------- | --------------------------------------------------------------------- |
| thrown with `createError`                                    | its `status`                | as you wrote them                                                     |
| a `FetchError` of a `$fetch` to the app's own URL (`/api/…`) | the status of that answer   | for a 4xx the message and `data` of that answer, else the status text |
| any other                                                    | 500                         | "Internal Server Error" and no `data`                                 |
| a URL that nothing matches                                   | 404                         |                                                                       |
| a path whose server routes do not take the method            | 405, with an `allow` header |                                                                       |

- A `status` or `statusCode` on another library's error, or on a `FetchError` from another server, does not count: a payment service's 401 says nothing about your visitor. To answer with it, catch the error and throw `createError({ status })`, or do it for all of them in [`defineErrorHandler`](/errors#changing-the-error-answer).
- The same holds for the HTML and for the payload. In development the real message and the stack are shown.
- At a handler's URL, a request that prefers `text/html` gets the HTML error page. Any other gets JSON.
- At a URL that nothing matches, a request gets the HTML error page unless its `Accept` ranks another type above HTML, or as high as HTML while it names HTML only through `*/*`; then it gets JSON. No `Accept` and `*/*` get the page, except under a first path segment that only server routes use (`/api`), where they get JSON.
- An error after the first part of a streamed page was sent cannot change the status.
- `createError` with a `status` outside 400 to 599 makes a 500.
- Nuxt's `statusCode` and `statusMessage` are not options ([HAMUR_W3017](/errors/HAMUR_W3017)). `hamur migrate nuxt` rewrites them.

## Errors that skip a boundary

A route boundary catches what the route's `load`, middleware, `meta.params`, `meta.validate`, `search` schema and render throw. The error page answers for these instead:

- a `createError({ fatal: true })`
- an error of a layout or of the app root
- a malformed path

The error page and the root not-found component read their own `meta.hydrate` and `meta.scripts`, and take [`app.hydrate`](/api-reference/configuration-details#apphydrate) without a `meta.hydrate`. `hydrate: "islands"` makes the answer an [island page](/rendering-modes#island-pages) that loads no app entry, and the error page's payload holds `error`, which `useError()` reads in its islands, where `clearError()` loads the current URL, or `redirect`, as a document; `scripts: false` writes no payload and no script. The build checks the literal `meta.hydrate` of either file as a page's: [HAMUR_E1127](/errors/HAMUR_E1127) without `islands`, [HAMUR_E1128](/errors/HAMUR_E1128) with an adapter that renders no islands, [HAMUR_E1059](/errors/HAMUR_E1059) with `ssr` off.

A redirect, `false` and `abortNavigation()` are not errors, and no boundary catches them. A 404 takes the covering not-found component first, then a route boundary. `page:error` runs before a boundary renders, and in the browser `app:error` runs too.

## `notFoundMode`

`app.notFoundMode` says what answers a URL that no page matches, with status 404.

| Value              | Answer                                                                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"root"` (default) | `app/pages/_not-found.<ext>`, inside the app root and the `default` layout; without that file, the error page                                                                           |
| `"fuzzy"`          | the deepest parent page or pathless layout whose path is a prefix of the URL, with the not-found component of its children in its `Outlet`; with no such page or component, as `"root"` |

The prerendered `404.html` is the root not-found component when the app has one.

## Errors in the browser

| Case                                                              | What happens                                                                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| middleware throws, a `load` answers an error, a layout is unknown | the error page at the new URL; a full page load when the error page is an island page or says `meta.scripts: false` |
| the code of a page cannot be loaded, as after a deploy            | a full page load                                                                                                    |
| an error while rendering that no `ErrorBoundary` catches          | the error page at the URL being rendered                                                                            |
| an error outside a render, such as in Vue's event handlers        | the page stays, except for a `createError({ fatal: true })`                                                         |
| `showError(error)`                                                | the error page at the current URL; the history does not change                                                      |
| `showError(error)` on the server, or while a navigation renders   | throws the error, so the error page answers for that URL                                                            |
| any successful navigation                                         | clears the error                                                                                                    |

The hooks `page:error`, `app:error` and `app:error:cleared` are in the [list of app hooks](/api-reference/app#apphooks-hooks-pagehookinfo-beforenavigateinfo). An `app:error` hook cannot change what the page shows. A hook that throws is logged, and the others still run.

## `ErrorBoundary`

The props in each library are under [`ErrorBoundary`](/api-reference/adapters#errorboundary-errorboundaryprops). On the server, a part that throws renders its fallback into the HTML, and the page answers 200. The browser starts with that fallback, and `reset` does nothing on the server.

In React, a suspended child can fail after the first part of the page was sent. The browser then starts with the server's fallback. An `ErrorBoundary` inside that failed `Suspense` is rendered again in the browser.

## Error and render handlers

| Rule             | `error`                                                                                 | `render`                            |
| ---------------- | --------------------------------------------------------------------------------------- | ----------------------------------- |
| runs for         | every error the server answers, after the `error` hooks                                 | every page, the error page included |
| does not run for | `captureError`, a stream, `waitUntil`, the endpoints under `/_hamur/`                   | a handler's route or a public file  |
| returns          | a `Response`, or `undefined` to keep the answer                                         | a `Response`                        |
| hands over with  | `next(error?)`, so `next(createError({ status: 404 }))` turns your own error into a 404 | `render()`, once per request        |

- The app's handler runs first, then each layer's by priority, then each module's. `next` and `render` reach the next one, and Hamur's own answer after the last.
- A handler that throws or returns something else is logged once, and the next answer is used: `the error handler of server/index.ts returned string; return a Response or undefined`.
- A value that is not a function fails when the server starts: `error of server/index.ts must be a function from defineErrorHandler (got object)`.
- An error the page throws rejects `render()`. A handler that catches it and returns a `Response` answers with that, and the error is still reported.
- A streamed page stays streamed unless the `render` handler reads its body.

The types are under [`defineErrorHandler`](/api-reference/server#defineerrorhandler-errorhandler) and [`defineRenderHandler`](/api-reference/server#definerenderhandler-renderhandler).
