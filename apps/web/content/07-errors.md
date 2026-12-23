# Errors

When something is wrong, throw an error with a status, and the visitor gets an answer with that status.

@include samples/forms/server/forecast.ts

`createError` takes a `status`, a `message` that the visitor may read, and `data` for anything else you want to send.

## The error page

Create `app/error.tsx` to design the page that visitors see when something fails:

@include samples/react/error-page.tsx

`useError()` is the error, with its `status`, `message` and `data`. `clearError()` tries the page again, and with `redirect` it goes to another one. Without this file, Hamur shows its own page. The built server imports `app/error.tsx` the first time it renders an error page, not when it starts; if the module fails to load, Hamur shows its own page with the error's status.

The file takes `meta.hydrate` and `meta.scripts` as a page does, and `app/pages/_not-found.tsx` takes them too:

@include samples/rendering/app/error.tsx

With `hydrate: "islands"` the error page is an [island page](/rendering-modes#island-pages): an `Island` in it renders, the document loads the islands runtime only when one did, and it loads no app entry. Its payload is the island payload with the `error` added. In an island of the page, `useError()` reads that error, and `clearError()` loads the current URL, or its `redirect`, as a document. An island of the html adapter has neither: give it what it needs as props, and leave with `navigateTo`. With `scripts: false` the document has no payload and no script of Hamur's; the scripts its head names stay. Both hold for the `<status>.html` files of `prerender.errorPages`. `hydrate: "islands"` needs `islands` and `ssr` on, as it does on a page. Under [`app.hydrate: "islands"`](/api-reference/configuration-details#apphydrate) both files are island pages with no `meta`, and so is the page Hamur shows without `app/error.tsx`; `hydrate: "full"` brings the app entry back. A navigation whose error shows the page, such as a handler that throws, loads the target URL as a document when the page says `"islands"` or `scripts: false`, so the server answers it as above; an error with no navigation, such as `showError()`, shows the page in place.

## Status helpers

For the common cases there is a shorter way: `notFound()`, `forbidden()` and `unauthorized()` throw a 404, a 403 and a 401.

@include samples/errors/get-item.ts

A page that [reads](/data) `getItem` answers with that status and its error page.

After `if (!product) notFound()`, TypeScript knows that `product` is there.

## Where errors come from

| Thrown in                                                                     | What happens                                                                        |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| a handler in the page's `reads`, route middleware, or a page while it renders | the error page, with the error's status                                             |
| a handler that a component calls                                              | the call fails, and the component can show its [`error`](/data#data-in-a-component) |
| a handler called by its own URL                                               | JSON with `status`, `message` and `data`                                            |

In production, visitors see only messages you wrote with `createError`. Any other error becomes a 500 "Internal Server Error", and the real one is in the server's log. See [what keeps its status](/api-reference/errors-details#what-the-visitor-sees).

## Route boundaries

A route boundary shows the error inside the page, so the menu and the layout stay. For `app/pages/dash.tsx`, create `app/pages/dash.error.tsx`:

@include samples/routing/dash.error.tsx

It also covers the pages in `dash/`. Its code loads beside the page's and the page does not wait for it; when it cannot be loaded, the boundary above shows the error, or the error page does. Some errors [always get the error page](/api-reference/errors-details#errors-that-skip-a-boundary).

## A URL no page matches

Create `app/pages/_not-found.tsx` to design the 404 page:

@include samples/routing/_not-found.tsx

It also shows when a page calls `notFound()`. A request gets the page when it asks for HTML, sends `Accept: */*` (`curl`, `fetch`, most crawlers) or sends no `Accept` at all: for a page URL HTML is the default. One whose `Accept` ranks another type above HTML, or as high as HTML while it names HTML only through `*/*` (`application/json`, an image request's `image/webp,*/*`), gets a JSON 404 `{ status, message }`. Under a first path segment that only server routes use, such as `/api` when no page path starts with it, a request gets the page only when it prefers HTML, as a server route's error does. The page's own `meta.hydrate: "islands"` and `meta.scripts: false` hold for a URL no page matches, and for the static `404.html`: with `"islands"` it is an [island page](/rendering-modes#island-pages) that loads no app entry. To keep more of the page around it, see [`app.notFoundMode`](/api-reference/errors-details#notfoundmode).

## Catch an error in one component

Put a part of the page that may fail in an `ErrorBoundary`. When it fails, the rest of the page stays:

@include samples/react/error-boundary.tsx

`reset` tries again. [UI libraries](/adapters) shows how to write it in yours.

## Show the error page yourself

An error in a click handler does not open the error page. Call `showError` when it should:

@include samples/react/show-error.tsx

## Report errors from the browser

To send the errors of your visitors somewhere, add an app plugin, such as `app/plugins/errors.client.ts`:

@include samples/app-setup/errors.client.ts

The `app:error` hook gets every error that no boundary caught, and where it came from. An island that fails in the browser calls it with `source` `"island"` and the island's name in `island`, and the page stays: see [When an island fails](/islands-and-streaming#when-an-island-fails).

## Report an error you handled

An error that you catch on the server is not in the log. `captureError` puts it there, and the answer stays the same:

@include samples/observability/capture-error.ts

## Changing the error answer

An API may need its own format for errors. `defineErrorHandler` replaces the answer, and `defineRenderHandler` changes the pages:

@include samples/server/error-answers.ts

Pass both to `defineServer` in `server/index.ts`:

@include samples/server/error-answers-door.ts

Return nothing to keep Hamur's answer. See [the order of handlers](/api-reference/errors-details#error-and-render-handlers).

## Error codes

A message from Hamur about your config, your files or a command starts with a code, such as `HAMUR_E0001`, and ends with a link to a page with the fix. [All error codes](/api-reference/error-codes) lists them.
