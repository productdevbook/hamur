# `hamur/app`

Code that runs in your pages and in `load` files, route middleware and app plugins, on the server and in the browser. Hooks that read the page (`useData`, `useHead`, `useState`) are not here: each adapter has its own, see [`@hamur/adapter-<library>`](/api-reference/adapters).

## Loaders

### `Loader`, `LoaderContext`

`Loader<T>` is `(ctx: LoaderContext) => T | Promise<T>`.

| `LoaderContext` field | Type                                                                                                              |                                                                                                                                                                                                                                                                                                  |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `params`              | `Record<string, string \| string[]>`                                                                              | route params                                                                                                                                                                                                                                                                                     |
| `query`               | `Record<string, string \| string[]>`                                                                              | the query string                                                                                                                                                                                                                                                                                 |
| `search`              | `Record<string, unknown>`                                                                                         | the query validated by the chain's `search` schemas (defaults filled); equal to `query` when no page exports `search`                                                                                                                                                                            |
| `url`                 | `URL`                                                                                                             | the request URL                                                                                                                                                                                                                                                                                  |
| `route`               | `ResolvedRoute`                                                                                                   | the matched route                                                                                                                                                                                                                                                                                |
| `event`               | `HamurEvent` of `hamur/server`                                                                                    | the request event; the same cookies and headers the server sees                                                                                                                                                                                                                                  |
| `fetch`               | `$Fetch`                                                                                                          | `$fetch` bound to this request                                                                                                                                                                                                                                                                   |
| `parent`              | `<T>() => Promise<T>`                                                                                             | the data of the nearest parent loader                                                                                                                                                                                                                                                            |
| `setHeaders`          | `(headers) => void`                                                                                               | headers for the response                                                                                                                                                                                                                                                                         |
| `runtimeConfig`       | `ConfigShape<HamurRuntimeConfig>`                                                                                 | the runtime config the loader may see, private keys included; typed from the config once `hamur typegen` ran                                                                                                                                                                                     |
| `context`             | `{ get<T>(key: RouteContextKey<T>): T; set<T>(key: RouteContextKey<T>, value: NoInfer<T>): void }`                | the values the route middleware of this navigation set ([`createRouteContext`](#createroutecontext-routecontextkey))                                                                                                                                                                             |
| `depends`             | `(...keys: string[]) => void`                                                                                     | declares keys that `router.refresh(key)` re-runs this `load` for                                                                                                                                                                                                                                 |
| `untrack`             | `<T>(fn: () => T) => T`                                                                                           | runs `fn`; the `depends` and `fetch` calls it makes synchronously record no dependency, a call after an `await` inside it does                                                                                                                                                                   |
| `prime`               | `(key: string, value: unknown) => void`, or `(fn, input, value) => void` for the entry of a handler and its input | seeds the async-data entry `key` with `value` in the payload, so `useAsyncData(key, handler)` reads it without running `handler` on the server, during hydration and after a navigation; when two loaders prime one key the innermost route wins (dev logs both); the value must be serializable |

A loader file may export `searchKeys`, an array literal of string literals (`export const searchKeys = ["page", "sort"];`, anything else fails the build): its loader's `query`, `url.search`, `search` and `route.query`, `route.search`, `route.fullPath` then hold only those keys, a navigation that changes only other keys keeps its data unless a loader above it runs again.

Every `fetch` call of a loader is a dependency too: an app path as written, with the call's `query` applied and without `app.baseURL` (`fetch("/api/x", { query: { a: 1 } })` is `/api/x?a=1`); any other URL its `href`.

@include samples/forms/app/pages/dashboard/orders.load.ts

@include samples/api/app-loader-context.ts

### `noteDependency`

`noteDependency(key)` records `key` as a dependency of the `load` whose synchronous part is running, as `ctx.depends(key)` does, for code that has no `ctx`: `queryCollection("blog")` of `@hamur/content` records `content:blog` this way. A call after the load's first `await`, inside `ctx.untrack`, or outside any `load` records nothing.

```ts
function noteDependency(key: string): void
```

### `SharedLoaderContext`

The context of the `load` an `x.load.ts` file exports. That `load` runs on the server for the document and in the browser for navigations and `refresh()`, with no data request for its route. On static output the browser reads the route's `_payload.json` and never runs it; on a server preset a navigation to a page with the rule `prerender: true` [reads that file too](/route-rules#navigating-to-a-prerendered-page). `SharedLoaderContext` is `LoaderContext` with `event: HamurEvent | undefined` (`undefined` in the browser), `runtimeConfig` the client runtime config on both sides, `fetch` the request-bound fetch on the server and `$fetch` in the browser, `setHeaders` doing nothing in the browser, and `signal: AbortSignal`. A redirect a handler answers to a call the `load` made before its first `await`, or with `ctx.signal`, is followed when the `load` ends, under the navigation's redirect-loop guard. A redirect to another origin needs `redirect(to, { external: true })`. A `load` is not a guard: it runs in the browser, and a user can skip it. Put the check in the handler it calls.

### `Load`, `LoadContext`

`Load<T>` is `(ctx: LoadContext) => T | Promise<T>`, the type of the `load` a `<page>.load.ts` or `app/layouts/<name>.load.ts` file exports. `LoadContext` is `SharedLoaderContext`. A layout's is keyed `layout:<name>`, and `parent()` of a page below it gets its value.

```ts
export const load = (async ({ params }) => ({ post: await getPost({ id: params.id as string }) })) satisfies Load
```

### `Entries`, `entries`, `dynamicParams`

`Entries<Name, Parent = never>` is `(ctx: { parent?: … }) => Entry[] | Promise<Entry[]>`, an `Entry` being `Params` or `{ params: Params; cacheKey?: string }`, the type of the `entries` a `<page>.load.ts` file exports: the param sets the prerender writes for a dynamic page. `Name` is the route name and `Params` its params (`string` for `:x`, `string | undefined` for `:x?`, `string[]` for `**:x`). A nested page names the route above it that also has `entries` as `Parent`: `ctx.parent` is that route's param set, and the entries return only the params the parent does not have. `.hamur/types/entries.ts` checks every `entries` export with `satisfies Entries<"<route name>">`, so a key the route does not have fails `tsc`. `cacheKey` keys the path in the prerender store of `prerender.cache` ([Incremental prerender](/route-rules#incremental-prerender)). When the file exports `searchKeys`, an entry may carry those keys beside the params, each an optional `string | string[]`, and a page without params may list them alone; the build writes the data of each query as a file of its own ([Navigating to a prerendered page](/route-rules#navigating-to-a-prerendered-page)), and a misspelt key in an object literal fails `tsc` once typegen wrote `HamurSearchKeys`. `entries` runs at build, and in `hamur dev` for each request of a page with `dynamicParams = false`; the client build drops it, with the imports only it used. An `x.load.ts` may export `entries` without `load`.

A page file exports `entries` as a literal array of such entries, or names one handler of `#server` that gives them: `export const entries = listPostParams`. The handler gets the same `{ parent }` as its input, has no address, and what it returns is checked as `Entries<"<route name>">` is. The build takes the export out of the page's own code, so nothing else there reads it. The query keys an entry may carry are then the names in the `searchParam()` calls of the reads of the page, the pages above it and the layout. Anything else is [HAMUR_E1506](/errors/HAMUR_E1506).

A set missing a required param fails the build with `entries of app/pages/blog/[slug].load.ts returned an entry without "slug"`, a `cacheKey` that is not a string with `entries of app/pages/blog/[slug].load.ts returned cacheKey: 1; a cacheKey is a string`, and `generateStaticParams` is refused with `app/pages/blog/[slug].load.ts exports generateStaticParams; Hamur reads entries`.

```ts
export const entries = async () => (await listSlugs()).map((slug) => ({ slug }))
```

`dynamicParams` is a key of the page's `meta`, or the other export of that `load` file: `meta.dynamicParams: false`, or `export const dynamicParams = false`, beside `entries` makes the listed sets the only ones that exist, and any other value answers 404 `Page Not Found: <path>` on the server and in the browser. It must be the literal `true` (the default) or `false`, and `false` in a page or any value in a `load` file fails the scan without `entries`: `app/pages/blog/[slug].tsx sets meta.dynamicParams: false, but has no entries to list its params`. See [Data](/data#pages-to-prerender-with-entries-and-dynamicparams).

### `LoadHead`

`LoadHead<L extends (ctx: never) => unknown = Load>` is `(ctx: <first parameter of L> & { data: Awaited<ReturnType<L>> }) => (HeadInput & { seo?: SeoMetaInput }) | Promise<...>`, the type of the `head` a `<page>.load.ts` or `app/layouts/<name>.load.ts` file exports beside `load`. `data` is what `load` returned (`undefined` when the file has no `load`). `seo` becomes meta in the same entry, below the meta the result lists itself; `jsonLd` and the other `HeadInput` keys pass through. `head` runs where the route's data is: on the server after the chain's loads, in the browser at hydration with the payload's data, and after each navigation's loads, before `adapter.update`, with no request of its own. On static output the browser still runs `head`, with the data of the payload file. Each result is one head entry, outermost route first, so a component's `useHead` wins for the same key. A throwing `head` is a load error of its route. A page or layout file that exports `head` fails the scan: `app/pages/x.tsx exports head, which never runs and reaches the browser: head goes in app/pages/x.load.ts`.

```ts
export const head = (({ data }) => ({ title: data.post.title, seo: { ogType: "article" } })) satisfies LoadHead<
  typeof load
>
```

`load` may be typed `Load` or `Route.Load`; with `satisfies Route.Load`, `head` reads the page's typed `params` and `search`:

```ts
export const load = (async ({ params }) => ({ post: await getPost({ slug: params.slug }) })) satisfies Route.Load
export const head = (({ data, params }) => ({ title: `${data.post.title} (${params.slug})` })) satisfies LoadHead<
  typeof load
>
```

The same file may export `headers(ctx: { data, parentHeaders, error?, params }) => HeadersInit`, run on a document answer only, after every load of the chain, outermost first. Each gets its parent's result as `parentHeaders` (an empty `Headers` for the first) and its own route's `data`; the last result replaces the names it sets on the answer. With a route boundary on screen the chain stops at the failing route, whose `headers` gets `error` and no `data`. A result holding `set-cookie` throws `headers() of app/pages/x.load.ts returned set-cookie; set a cookie with setCookie in the handler`. The client build drops the export.

```ts
export const headers = ({ data, parentHeaders }) => {
  const merged = new Headers(parentHeaders)
  merged.set("cache-control", `max-age=${data.post.draft ? 0 : 60}`)
  return merged
}
```

Write `satisfies Load`, not `load: Load`: an annotation fixes the return to `unknown`, and the route's data with it.

### `ValidationFailure`

```ts
interface ValidationFailure {
  issues: Array<{ path: Array<string | number>; message: string }>
  values: Record<string, unknown>
}
```

### `formToObject`

Decodes form entries into an object in one pass: `a.b` and `a[0]` nest (an index must be below 1000, else 400), a repeated name gives an array, `n:<name>` gives `Number(value)` and `b:<name>` gives `true` for `on` or `true` and `false` otherwise, `""` gives `undefined`, and a file stays a `File`. Keys are own properties, so `__proto__` is plain data.

```ts
function formToObject(form: FormData): Record<string, unknown>
```

### `enhance`, `EnhanceOptions`, `FormSubmitArgs`

Gives a plain `<form>` the behaviour of the adapters' `Form`. It sets `data-hamur-form` and the attributes of the options you give (`replace`, `reset`, `refresh`, `restore`) and returns a function that removes the callbacks and puts the attributes back. A second `enhance` of the same form replaces the first. With `call` the form is not posted at all: on `submit` it runs `onSubmit` (`cancel()` stops it), then `call(formToObject(new FormData(form, submitter)), formData)`. `call` resolves `true` after a success, which resets a `data-hamur-reset` form, and `"invalid"` after a failure whose data holds `issues`, which focuses the form's first field with `aria-invalid="true"`. This is what `<Form action={fn}>` registers for a handler. A submitter with `formaction` or `formmethod` goes its own way.

```ts
function enhance(form: HTMLFormElement, options?: EnhanceOptions): () => void

interface EnhanceOptions {
  replace?: boolean
  reset?: boolean
  refresh?: boolean
  restore?: boolean
  onSubmit?(args: FormSubmitArgs): void
  call?(input: Record<string, unknown>, formData: FormData): Promise<boolean | "invalid"> // Form action={fn}
}

interface FormSubmitArgs {
  formData: FormData
  submitter: HTMLElement | null
  cancel(): void
}
```

`onSubmit` runs before the request, with the `FormData` it will send (change it in place); `cancel()` stops the submission and the browser does nothing either. A callback that throws is logged and does not stop the form. A form with `data-hamur-reload` or a `target` is left to the browser and calls nothing.

### `PendingRun`

One running `useAction` or `Form action={fn}` call, from `run` or the submit, a call waiting behind another included. It leaves `pendingRuns` when its refresh commits, or at once on a `fail()`, an error, a redirect or `reset()`. `useOptimistic` lists these, oldest first.

```ts
interface PendingRun<I = unknown> {
  fn: Handler<any, any>
  instance?: string | number
  input: I
  formData?: FormData // a Form post
}
```

### `createForm`, `HandlerForm`, `HandlerFormInstance`, `HandlerFormOptions`, `FieldsOf`

`createForm(fn, options)` is the core of `useForm(fn)`; call it directly in a plain page or a test. `fields` is typed from the handler's input: `FieldsOf<I>` gives each key of `I` as a field, so `fields.emial` fails `tsc` when `input` has `email`; an `unknown` input gives loose `Fields`. A field's kind comes from `as()` alone: `as("text")` over a numeric schema needs `z.coerce.number()`, since the build runs no user code for a form. `result` is what the last run returned, a `fail()` included; `pending` follows `pendingRuns`. `for(key)` is the store of `useAction(fn, { instance: key })`: a run or a `Form action={fn} instance={key}` post of that key moves it. `issues()` and the posted values come from a `fail()` or a 400 whose `data` has `issues`.

```ts
function createForm<I, O>(fn: Handler<I, O>, options: HandlerFormOptions): HandlerForm<I, O>

interface HandlerFormOptions {
  app: object | null | undefined
  submitted?(): { handlerState?: unknown } // seeds the store with a no-JS result
  track?(): void // called on each read, for a reactive scope
  uncontrolled?: boolean
}
interface HandlerFormInstance<I, O> {
  readonly fields: FieldsOf<I>
  readonly pending: boolean
  readonly result: O | undefined
}
interface HandlerForm<I, O> extends HandlerFormInstance<I, O> {
  for(key: string | number): HandlerFormInstance<I, O>
  subscribe(listener: () => void): () => void
  version(): number // moves with each change, a store snapshot
}
```

### `Field`, `Fields`, `FieldAttributes`, `FormIssue`

```ts
interface Field {
  as(type: string, value?: string): FieldAttributes
  issues(): FormIssue[] // issues whose path equals this field's path
  allIssues(): FormIssue[] // issues at or below it
  value(): unknown
  set(value: unknown): void
}
interface FieldAttributes {
  name: string
  type?: string
  value?: string
  checked?: boolean
  defaultValue?: string
  defaultChecked?: boolean
  "aria-invalid"?: "true"
}
type Fields = Field & { [name: string]: Fields }
type FormIssue = { path: Array<string | number>; message: string }
```

`as(type, value?)` returns a plain object that spreads in JSX, Vue `v-bind`, Svelte `{...}` and html string attributes. With `uncontrolled: true` (what React's `useForm` sets, because React reads `value` without `onChange` as a read-only field) the value of a text-like field is `defaultValue` and `checked` is `defaultChecked`. `name` is `nameOf(path, kind)`; `type` is left out for `select` and `textarea`; `value` is the field's value for text-like types and for `select` and `textarea`, the given `value` for `checkbox`, `radio`, `submit`, `button`, `reset` and `image`, and none for `file` and `password`; `checked` is set for `checkbox` and `radio`: `true` for a boolean checkbox without `value` whose value is `true`, else whether the value (or an array value) holds `value`; `"aria-invalid": "true"` is set when `issues()` is not empty. A field's value is what `set()` wrote, else the `values` of the instance's last failure (`ValidationFailure`), else `undefined`. The names `as`, `issues`, `allIssues`, `value` and `set` are the helpers, so a schema field with one of those names cannot be reached through `fields`.

### `nameOf`, `FieldKind`

```ts
function nameOf(path: ReadonlyArray<string | number>, kind?: FieldKind): string
type FieldKind = "string" | "number" | "boolean"
```

`nameOf(["info", "height"], "number")` is `"n:info.height"`; an index is written `a[0]`, and a boolean field gets `b:`. `formToObject` decodes the prefixed names back to numbers and booleans. The kind of a field comes from `as` alone: `number` and `range` are numbers and a `checkbox` without a `value` is boolean.

### `FormDataOptions`, `FileUpload`

The `form` option of `defineHandler` and the options of `readMultipart`. A multipart body goes through Hamur's streaming parser; a body, file or file count above its limit, or more than 1000 text fields, fails with 413, and a malformed body with 400 `Invalid multipart body`.

```ts
interface FormDataOptions {
  maxBodySize?: number // bytes, default server.maxBodySize
  maxFileSize?: number // bytes of one file, default maxBodySize
  maxFiles?: number // default 10
  onFile?(file: FileUpload): File | string | void | Promise<File | string | void>
}
interface FileUpload {
  field: string
  name: string
  type: string
  stream: ReadableStream<Uint8Array>
}
```

Without `onFile`, file parts become `File`s. With it, each file part is handed over as a stream read from the request as it is pulled; the returned `File` or string becomes the field's value, returning nothing drops the field, and what the stream leaves unread is skipped and still counts against the limits.

### `fail`, `isActionFailure`, `ActionFailure`

A handler's failure: return `fail(status, data)` from a handler and the caller gets it as a value, not as an error. `useAction(fn).failure` holds `{ status, data }`, a form posted without JavaScript renders the page again with the failure's status, and a call answers `x-hamur-fn: failure`. A thrown failure is treated as returned. A status outside 400–499 throws a `RangeError`.

```ts
function fail<D = undefined>(status: number, data?: D): ActionFailure<D>
function isActionFailure(value: unknown): value is ActionFailure
interface ActionFailure<D = unknown> {
  readonly status: number
  readonly data: D
}
```

### `redirect`, `isRedirect`, `HamurRedirect`

`redirect(to, options)` makes a redirect value. Return it or throw it from a `load`, from route middleware or from a handler. `to` is an app path, a URL, or a [location](/api-reference/navigation-details#the-router) as `navigate` takes it: the name is checked against the route names once `hamur typegen` ran, `{ query }` stays on the URL being answered, and the server and the browser turn it into the URL under `app.baseURL`; an unknown name or a missing param is a 500 on the server and shows the error page in the browser. A string that starts with one `/` is an app path, as `navigate` takes it: the server and the browser put it under `app.baseURL` once, so `redirect("/login")` under `/docs/` answers `/docs/login` (and `"/docs/login"` answers `/docs/docs/login`). A relative target, a URL and a target with `external: true` are answered as written. `options` is the status (default 302) or `{ status?, external?, document?: true, replace?: true }`. `document: true` makes the browser load the target as a document with `location.assign` (`location.replace` with `replace: true` too), so cookies set on the answer are kept and the server renders the target; `replace: true` alone navigates with `history.replaceState`. A document request still answers `Location`. A target on another origin, protocol-relative `//x` and backslash forms included, needs `external: true`: without it the server answers 500 without a `Location`, and the browser shows the error page. Only `http:` and `https:` are accepted as a scheme, with or without `external`. A string `to` is a typed path (as a `Link` checks it): a literal app path no route matches, an external target without `external: true`, a scheme `app.linkProtocols` does not list, and with `external: true` anything but an `http(s)://` URL or `//host` fail `tsc` on that line. `isRedirect` tells one apart. `HamurRedirect` is `{ to: string; location?: RouteLocation; status: number; external: boolean; document?: true; replace?: true }`: for a route location `to` is `""` until the handler or the navigator resolves it.

```ts
function redirect<T extends string, E extends boolean = false>(
  to: CheckedTarget<T, E, true> | RouteLocation,
  options?: number | { status?: number; external?: E; document?: true; replace?: true },
): HamurRedirect
function isRedirect(value: unknown): value is HamurRedirect
```

@include samples/api/app-redirect.ts

### `permanentRedirect`

`permanentRedirect(to, options?)` is `redirect(to, { ...options, status: 308 })`: the same targets and the same `external`, `document` and `replace` options, without `status`. Return it from route middleware, return or throw it from a `load` or a handler. A document request answers 308 with `Location`; a client navigation follows it.

```ts
function permanentRedirect<T extends string, E extends boolean = false>(
  to: CheckedTarget<T, E, true> | RouteLocation,
  options?: { external?: E; document?: true; replace?: true },
): HamurRedirect
```

### `rewrite`, `isRewrite`, `HamurRewrite`

`rewrite(to, options?)` makes a rewrite value: another app path rendered while the address bar keeps the URL. Return it or throw it from route middleware, from a `load`, from a request step of `defineServer({ middleware })` or from a function of `app/` that a [read](#reads) the page waits for calls. A handler cannot answer it: it has no page to render in its place, so a handler that returns or throws `rewrite()`, itself or in its middleware, fails with status 500 and [HAMUR_E2490](/errors/HAMUR_E2490) wherever it is called; only a stream read in process passes on what it throws. `to` is an app path, with a query if needed, or a location `{ name, params?, query?, hash? }` or `{ path, query?, hash? }`; the query of the request stays, with the target's own keys set over it. A string that does not start with one `/` (a scheme, `//host`, a relative path) throws at the call: `HAMUR_E2476 rewrite target must be an app path; use a proxy rule for https://example.com/x`, with a link to its page. `options.status` (default: the target's status) is the document's status on the server, so `return rewrite("/login", { status: 401 })` from an `/admin` middleware shows the login page with 401 at `/admin`; the browser ignores it.

On the server the request goes on as a request for `to`: its access rules, static files, origin check, `rewrite` and `proxy` rules, the request steps it did not enter yet, its handler route or its page with its route middleware and `load`s. `getRequestURL(event)` and `getRouteRules(event)` are the target's; the answer has the `headers` rules of the URL asked for and then the target's, and a route-rule cache keys it by the target path. In the browser a rewrite from route middleware, a `load` or a function of `app/` that a read calls renders `to` under the URL asked for, in the same history mode, and the `rewrite` route rules apply before a path is matched. In both, `useRoute()` is the target's route and `useRoute().mask` the path in the address bar. A rewrite to a path already rendered in that request or navigation, or a sixth one, is the error `Rewrite loop: /a → /b → /a` (508 on the server, 500 in the browser). `isRewrite` tells one apart. `HamurRewrite` is `{ to: string; location?: RouteLocation; status?: number }`: for a route location `to` is `""` until the handler or the navigator resolves it.

```ts
function rewrite<T extends string>(
  to: CheckedTarget<T, false> | RouteLocation, // without the { query } form
  options?: { status?: number },
): HamurRewrite
function isRewrite(value: unknown): value is HamurRewrite
```

### `navigateTo`, `NavigateToOptions`

`navigateTo(to, options?)` goes to `to`, an app path, a URL or a route location. `state` is a serializable object stored with the history entry, read at the target as `useRoute().state`, as in `navigate(to, { state })`; on the server a redirect carries none. In the browser it calls `navigate`, or `replace` with `replace: true` (on an [island page](/islands-and-streaming#swaps-and-partials) it swaps when the page has `data-hamur-swap` and loads the document otherwise), and resolves when the navigation ends, with what `navigate` resolves to: `undefined`, or a `NavigationFailure` when it was cancelled or superseded; `block: false` asks no navigation blocker; a target on another origin throws a `TypeError` unless `external: true`; `document: true` loads the target with `location.assign` (`location.replace` with `replace`) instead. During server rendering, and in route middleware on the server and in the browser, it throws the redirect that `redirect(to, { status: redirectCode, external })` returns, so `return navigateTo("/login")` and `await navigateTo("/login")` both end the middleware; `redirectCode` defaults to 302. With `open: { target, windowFeatures? }`, in the browser it calls `window.open(href, target, features)` instead and navigates nowhere: `href` is the target under `app.baseURL`, and the features are `key=value` joined with `,`, `true` written `yes` and `false` written `no` (`{ noopener: true, width: 400 }` is `"noopener=yes,width=400"`), led by `noopener=yes,noreferrer=yes` unless `windowFeatures` names `noopener` or `noreferrer`, so the new window gets no `window.opener`; the `external` rule still applies. On the server `open` is ignored (dev logs `[hamur] navigateTo() open is ignored on the server`). A string `to` is checked as `redirect` checks it. On a page of a resumable adapter whose client has not started yet, it starts the client first and then navigates; it rejects when the client cannot start.

```ts
function navigateTo<T extends string, E extends boolean = false>(
  to: CheckedTarget<T, E> | RouteLocation,
  options?: {
    replace?: boolean
    external?: E
    document?: true
    block?: boolean
    redirectCode?: number
    state?: Record<string, unknown>
    open?: { target: string; windowFeatures?: Record<string, string | number | boolean> }
  },
): Promise<NavigationFailure | undefined>
```

### `refreshData`

`refreshData(key)` is `useRouter().refresh(key)` for code outside a component, such as a module's client plugin: it re-runs the loads of the page on screen that depend on `key` (or on any key of a list) and refreshes the async-data entries of that key, with no scroll and no history entry. Without a key it is `useRouter().refresh()`: every load of the page, then every live entry. It then drops the data asked for so far at its call, also while another refresh runs and in the browser before the first page shows. A [read](#reads) under way is then sent again and its answer of before the call is not shown, up to five times: when calls come faster than the answers, the page shows the last ones and reads them once more. A load file that already runs is not asked again: its data shows, and the refresh that follows the running one runs it anew. With a key it does nothing before the first page shows. On the server it does nothing.

```ts
function refreshData(key?: string | readonly string[]): Promise<void>
```

### `reloadApp`, `ReloadAppOptions`

`reloadApp(options?)` loads `path` as a document and returns whether it does. `path` is an app path, with `app.baseURL` added as `navigate()` adds it, or an absolute same-origin URL; the default is the current URL, which `location.reload()` loads, and any other URL goes to `location.assign`. Before it loads, it writes the `sessionStorage` item `hamur:reload`, `{ url, at }`, with the target's URL without its hash. A call for a URL that item names within `ttl` ms (default `10000`) does nothing and returns `false`, unless `force` is `true`, which is for a reload the user asked for. A stamp that cannot be written (private mode, a full quota) also returns `false` without `force`. Hamur's own reloads (a chunk error, the full load of a navigation after an app update, `usePwa().update()`) write and read the same item, so two kinds of reload cannot alternate on one URL.

With `persistState` it also writes `hamur:state`, `{ url, expires, state }`, the app state serialized as the page payload is, so `Date`, `Map` and the types of `app/transport.ts` survive; `persistState` defaults to `app.restoreState`. A value the serializer refuses is logged and the reload goes on without the item. After `app:mounted` the client reads `hamur:state` whatever `app.restoreState` says, removes it, and when it names the current URL and `expires` is in the future sets each of its keys in the app state; any other item is removed unread. Everything `useState` holds lands in `sessionStorage`, which is why `app.restoreState` is `false` by default. On the server `reloadApp` throws `TypeError: reloadApp() runs in the browser only`.

```ts
function reloadApp(options?: { path?: string; ttl?: number; force?: boolean; persistState?: boolean }): boolean
interface ReloadAppOptions {
  path?: string
  ttl?: number
  force?: boolean
  persistState?: boolean
}
```

### `disableScrollHandling`

Keeps the scroll position of the client navigation that runs: call it in `onNavigate`, `onAfterNavigate` or the setup of the page being navigated to, and that navigation neither scrolls to the top, to its hash nor to a saved position. In `onAfterNavigate`, which runs after the scroll, it puts the position back before the browser paints. Called at any other time in the browser it does nothing, and dev logs `[hamur] disableScrollHandling() was called outside a navigation`; on the server it does nothing.

```ts
function disableScrollHandling(): void
```

### `defineRouterOptions`, `RouterOptions`, `ScrollAction`, `ScrollPosition`

The default export of `app/router.options.ts`. `scrollBehavior` runs on every client navigation in place of the default scroll, with the route being left, the route arrived at and the position saved for that entry (a back or forward only, else `undefined`); the navigator scrolls to what it returns, awaiting a promise before the new page is shown. It is not called for a `navigate` with `scroll: false` or after `disableScrollHandling()`, and an error it throws is logged and the page stays where it is. During a view transition (`app.viewTransition`) the promise is awaited inside the transition's update callback, which the browser holds until it settles, so it must not wait for a frame (`requestAnimationFrame`) or for `page:transition:finish`. Each layer may have the file; their keys merge, a later layer's winning and the app's last.

```ts
function defineRouterOptions(options: RouterOptions): RouterOptions
interface RouterOptions {
  scrollBehavior?(
    to: ResolvedRoute,
    from: ResolvedRoute,
    saved: ScrollPosition | undefined,
  ): ScrollAction | Promise<ScrollAction>
}
type ScrollAction =
  | { type: "top"; container?: string; behavior?: ScrollBehavior }
  | {
      type: "position"
      x: number
      y: number
      containers?: Record<string, { x: number; y: number }>
      behavior?: ScrollBehavior
    }
  | { type: "hash"; id: string; behavior?: ScrollBehavior }
  | { type: "none" }
interface ScrollPosition {
  x: number
  y: number
  containers?: Record<string, { x: number; y: number }>
}
```

`behavior` (`"auto"`, `"instant"` or `"smooth"`) goes to `scrollTo` and `scrollIntoView`. `container` of a `top` action is the id of an element with `data-hamur-scroll-restore="<id>"`: that element scrolls to `0, 0` and the window stays; an id no element has scrolls the window and, in `hamur dev`, logs once `[hamur] scrollBehavior: no element has data-hamur-scroll-restore="<id>"`. A fixed header's offset is `scroll-margin-top` in CSS.

`meta.scrollToTop: boolean | ((to, from) => boolean)` (default `true`) decides what a navigation into the page does when it has no saved position and no `#hash`: `false`, or a function that returns `false`, keeps the position, so `scrollToTop: (to, from) => to.params.id !== from.params.id` keeps it between two pages of one record. A value that is neither a boolean nor a function, a function that returns a non-boolean and a function that throws are warned about in development and the navigation scrolls to the top. A `scrollBehavior` replaces the default rule and reads `to.meta.scrollToTop` itself.

Elements with `data-hamur-scroll-restore="<id>"` have their `scrollLeft` and `scrollTop` saved with the window's position (`containers` of `ScrollPosition`, at most 16 per entry; the first element of a repeated id wins) when a navigation commits and on `beforeunload`, and restored on back, forward and reload to the element with the same id in the page then on screen; an id with no element is skipped. With `app.navigation.scrollKey: "path"` a push restores them too.

### `PageTransition`, `TransitionMode`

The value of `app.pageTransition`, `app.layoutTransition`, `meta.pageTransition` and `meta.layoutTransition`. After `adapter.update` the core puts a clone of each leaving element (ids removed, `inert`, `aria-hidden="true"`, `data-hamur-ghost`) where the element was, adds `<name>-leave-from` and `<name>-leave-active` to the clones and `<name>-enter-from` and `<name>-enter-active` to the entering elements, swaps `-from` for `-to` on the next frame, and removes the classes when `transitionend` or `animationend` fires on that element, after `duration` ms, or after its computed CSS time. In `"out-in"` the entering elements carry `hidden` until the leave ends and the scroll ran; in `"in-out"` the leave starts when the enter ended. A newer navigation removes the classes and the clones of the one it replaces. The entering and leaving elements are the ones `update` added, removed, hid or showed under the app root, or the ones the adapter's `transitionTargets` returns; an element with `data-hamur-transition="none"` is neither. A navigation to the same page with another query or hash runs no transition. The clone loses `name` on form controls, `src` of iframes and media, `autoplay`, `autofocus` and scripts, so it acts on nothing; an element that is or holds a custom element gets no clone and leaves without a leave animation. A meta value of `false` turns the transition off for the page, `true` is the app's value, and an object is merged over the app's key by key. A route middleware may set `to.meta.pageTransition` to choose a name per navigation.

```ts
interface PageTransition {
  name: string
  mode?: TransitionMode
  appear?: boolean
  duration?: number | { enter: number; leave: number }
}
type TransitionMode = "out-in" | "in-out" | "default"
```

[Navigation](/api-reference/navigation-details#page-and-layout-transitions) has samples of both transitions, the CSS classes and what each adapter does.

### `ViewTransitionOption`, `ViewTransitionCall`, `ViewTransitionHandle`

`ViewTransitionOption` is the value of `app.viewTransition` and `meta.viewTransition`; `ViewTransitionCall` is the value of the `viewTransition` option of `navigate` and of the `data-hamur-view-transition` attribute of a link. When one turns it on and the browser has `document.startViewTransition`, a client navigation runs inside one view transition: the core calls `startViewTransition` after `onNavigate` and the history commit, the update callback runs `adapter.update`, the head, the stylesheet swap and the scroll, and the announcement runs after the callback. `types` holds the configured types, the page's, the call's and `"forward"` or `"back"` (a pop to a lower history index is `"back"`); `document.documentElement.dataset.hamurDirection` holds the same direction word. The first navigation to turn it on is the call, then `meta.viewTransition`, then `app.viewTransition`; `false` at the call turns it off. It does not run on the first load, for a hash-only or shallow navigation, for `refresh()`, under `prefers-reduced-motion: reduce` unless the value is `"always"`, or where `startViewTransition` is missing; there `pageTransition` and `layoutTransition` run instead. A navigation never runs a view transition and a page or layout transition together. A newer navigation calls `skipTransition()` on the running one; a rejected `ready`, `finished` or `updateCallbackDone` never fails the navigation. Where `ViewTransition.prototype` has no `types`, the core calls `startViewTransition(update)` and sets no types. `{ enabled }` left out means on.

```ts
type ViewTransitionOption = boolean | "always" | { enabled?: boolean | "always"; types?: readonly string[] }
type ViewTransitionCall = boolean | { types: readonly string[] }
interface ViewTransitionHandle {
  readonly ready: Promise<void>
  readonly finished: Promise<void>
  readonly updateCallbackDone: Promise<void>
  skipTransition(): void
}
```

A transition type is a non-empty string without whitespace that is not `"false"`, so it survives the attribute; `app.viewTransition.types` fails at load with `app.viewTransition.types must be an array of non-empty strings without whitespace, not "false"`, and `navigate` and `replace` throw a `TypeError` for such a type in the `viewTransition` option. The attribute `data-hamur-view-transition` on a link reads `""` as `true`, `"false"` as `false` and any other text as the space-separated `types`. The hook `page:view-transition:start` gets the `ViewTransitionHandle`.

`meta.pendingMs` and `meta.pendingMinMs` (numbers of milliseconds, `0` or more) override `app.navigation.pendingMs` and `app.navigation.pendingMinMs` for the navigation to that page: `NavigationState.pending` turns `true` `pendingMs` after the navigation started (at once when the target's `pendingMs`, known once its chunks loaded, has already passed), and, while the pending state is shown (the pending component is on screen at the commit, or `NavigationState.pending` was read since the document loaded; always in a Qwik app), its commit waits until `pendingMinMs` have passed since then, before `startViewTransition` and the history write. A navigation that replaces a pending one keeps `pending` `true`; a cancelled one clears it at once.

### `hamur/transitions.css`

A plain stylesheet with two presets, `fade` and `slide`, all of it inside `@media (prefers-reduced-motion: no-preference)`. Import it once, from a page, a layout or the global CSS: `import "hamur/transitions.css"`.

- **Page and layout transitions.** `pageTransition: { name: "fade" }` (or `"slide"`) works with this file alone: it defines `.fade-enter-active`, `.fade-leave-active`, `.fade-enter-from`, `.fade-leave-to` and the same five for `.slide-…`, each taking 200 ms.
- **View transitions.** It animates `::view-transition-old(root)` and `::view-transition-new(root)` with a 200 ms fade. A navigation whose transition types include `slide` (`viewTransition: { types: ["slide"] }`) slides instead, and slides the other way under `html[data-hamur-direction="back"]`. The slide rules use `:active-view-transition-type()`, which a browser without transition types ignores, so it fades.

Elements with their own `view-transition-name` (`transitionName()`) are not touched. Write your own `::view-transition-group(name)` rules for them.

### `memoryHistory`, `History`

`History` is the session history the client navigator reads and writes: the browser's by default, `location.hash` under `app.history: "hash"`. `memoryHistory(initial)` keeps the entries in memory, starting at `initial` (an app path or a URL), so a navigator runs without `window`: nothing in the document is read or written, a listener runs in a microtask after `go`, and `go(0)` or a move past either end does nothing. `listen` runs the listener with the state of each entry a `go` or the browser's back or forward lands on, and `uaTransition`: whether the browser animated the move itself (`PopStateEvent.hasUAVisualTransition`), which runs no transition of the app; it is `false` for `memoryHistory`.

```ts
function memoryHistory(initial: string): History
interface History {
  readonly location: string
  readonly state: unknown
  push(href: string, state: unknown): void
  replace(href: string, state: unknown): void
  go(delta: number): void
  listen(listener: (state: unknown, uaTransition: boolean) => void): () => void
}
```

### `HamurSearch`

An empty interface that typegen fills in `.hamur/types/search.d.ts` with `declare module "hamur/app"`: a route name to the output type of its page's `search` export, or `Record<string, string | string[]>` when the page has none. `useRoute()` narrowed by `route.name` reads it as `route.search`. For a `.vue` or `.svelte` page the type resolves under `vue-tsc` and `svelte-check`; plain `tsc` sees the string record.

### `HamurSearchInput`

An empty interface that typegen fills in `.hamur/types/search.d.ts` with `declare module "hamur/app"`: a route name to the input type of the `search` exports of its page and the pages above it, intersected, or `Record<string, unknown>` when none has one. It is the type of `query` in a `{ name, query }` [location](#routelocation-hamurroutes).

### `HamurSearchKeys`

An empty interface that typegen fills in `.hamur/types/search.d.ts` with `declare module "hamur/app"`: a route name to the union of the keys its load file's `searchKeys` names (`never` for `[]`), or, for a page that exports `entries`, of the query keys those may list; any other route has no entry. `Entries<Name>` reads it to type the query keys an entry may carry.

### `HamurErrors`

An empty interface that typegen fills in `.hamur/types/errors.d.ts` with `declare module "hamur/app"`: a route name to the `Errors` type its page exports (`export type Errors = { 404: { slug: string } }`); a page without one has no entry. `useError()` of every adapter reads it through [`RouteError`](/api-reference/adapter#routeerror). Nothing runs at run time: `Errors` is a type, so the page ships no schema.

### `HamurLoaders`, `LoaderData`, `HamurRuntimeConfig`, `HamurPublicRuntimeConfig`, `ConfigShape`

Empty interfaces that typegen fills in `.hamur/types` with `declare module "hamur/app"`. `LoaderData<"route-name">` is the data type of that route's `load` as the payload carries it, [`Serialized`](#serialized-jsonserialized-notserializable-hamurtransported) of what `load` returns, `unknown` before typegen and for a `load` typed `: Load`. `HamurRuntimeConfig` and `HamurPublicRuntimeConfig` hold the types of your runtime config and its `public` part. `ConfigShape<T>` is `T` once typegen filled it and `Record<string, unknown>` while it is empty; it types `useRuntimeConfig().public` and a loader's `ctx.runtimeConfig`, so a key the config does not have fails `tsc` after typegen and every key is `unknown` before.

```ts
type ConfigShape<T> = keyof T extends never ? Record<string, unknown> : T
```

### `can`

Whether the signed-in user may do `action` on `resource`, as the server decided it with [`exposeDecisions`](/api-reference/server#exposedecisions).

```ts
function can<A extends ActionName>(action: A, resource: EntityRef<ResourceOf<A>>): boolean
```

```tsx
const { data: doc } = useAsyncData(getDocument, { id })
return <>{can("update", { type: "Document", id }) && <RenameButton />}</>
```

It is for showing and hiding: the server decides again on every call. Without a decision it is `false`, and `hamur dev` logs the missing one once in the browser. It is not reactive; a component that calls it renders again with the data its decisions came with. The decisions of one user are dropped when an answer names another, after a login or a logout. On the server it needs the request context (`server.asyncContext`).

### `EntityRef`, `ActionName`, `EntityTypeName`, `ResourceOf`, `PrincipalOf`, `ContextOf`

The authorization types of [`hamur/server`](/api-reference/server#entityref-actionname-entitytypename-resourceof-principalof-contextof), read from the same global `HamurAuthz` that typegen writes from `server/policies/**/*.cedarschema`, so client code names actions and entity types with the server's checks. Without a schema each is `string`, and `ContextOf` is `Record<string, unknown>`.

### `Serialized`, `JsonSerialized`, `NotSerializable`, `HamurTransported`

`Serialized<T>` is what the payload serializer gives back for `T`: what `useData()`, `LoaderData`, `Route.LoadData`, a handler call from `#server` (and so `useAsyncData(fn)`, `useAction(fn).state` and `.failure`) hold. `Date`, `URL`, `RegExp`, `bigint`, `undefined`, typed arrays and `ArrayBuffer` stay; `Map` and `Set` stay with their members mapped; an `Error` is `Error`, a `HamurError<D>` is `Error & { status: number; data: Serialized<D> }`; arrays, tuples and objects are mapped per member, optional fields stay optional. A function, a symbol, a `Promise`, a `Blob` and a class with `toJSON()` become `NotSerializable<message>`, which has no members and cannot be called, so using it fails `tsc` with the message, which names the path: `not serializable: data.save is a function; the payload cannot carry it`, `not serializable: data.price is an instance of a class with toJSON; register it in app/transport.ts`. A type registered in `app/transport.ts` stays: typegen fills `HamurTransported` in `.hamur/types/config.d.ts` with what each entry's `decode` returns (an entry added later shows without typegen). A type a plugin registers with `definePayloadReducer` reaches the page payload only, so it stays in loader data when the plugin augments `HamurTransported` (`declare module "hamur/app" { interface HamurTransported { Decimal: Decimal } }`). A class instance with data fields only cannot be told from a plain object, so it passes the types and the serializer throws at run time, naming the path.

`JsonSerialized<T>` is what a route's JSON answer holds, what `$fetch`, `useFetch` and `FetchData` give for a handler route that is not `raw`: a `toJSON()` gives its return type (`Date` and `URL` become `string`), a property typed `undefined` is dropped and one that may be `undefined` becomes optional. What `defineHandler` refuses on a route (`Map`, `Set`, `RegExp`, `Error`, a binary view, a `bigint`, a function, `undefined` as an array item) is a `NotSerializable` with the message `not serializable: output.<path> is <what>, which JSON cannot carry; return plain data on a route`, never `JSON.stringify`'s `{}`. A `raw` route reads its input another way but answers the same, so its data is `JsonSerialized` too; a `Response`, `Blob` or stream is kept as it is. A recursive type maps at every level; below sixteen levels a message names the path `…`.

```ts
type Serialized<T> = /* T as the payload carries it */;
type JsonSerialized<T> = /* T as a route's JSON answer holds it */;
interface NotSerializable<Message extends string> { readonly refused: Message }
interface HamurTransported {}   // <app/transport.ts key>: what its decode returns; a plugin adds its own type by augmenting it
```

@include samples/api/app-registry.ts

## Reads

The server runs the reads for the document of a page, and the browser for a page it renders: after a client navigation, and with `ssr: false`. `useData(reads)` (`injectData(reads)` in Angular) gives their data in both, and from a document with no request. A read calls a handler of `#server`, or a function of `app/` when the data is on another API; its code runs in both places.

### `read`, `param`, `searchParam`, `Read`, `Reads`, `ReadSource`, `ReadInput`, `ReadContext`, `DataOf`

`read(fn, input?, { lazy }?)` declares that a page needs what `fn` gives for `input`. `fn` is a `GET` handler of `#server` or a function of `app/`, which is called as `fn(input, ctx)`. `read` calls nothing: it returns the plain declaration. The page exports its declarations as `reads`, an object of the type `Reads`, and `DataOf<typeof reads>` is the type of their data, so a page writes no type of its own.

```ts
function read<I, O, F, const Lazy extends boolean = false>(
  fn: F & ((input: I, ctx: ReadContext) => O | Promise<O>),
  ...rest: undefined extends I
    ? [input?: ReadInput<I>, options?: { lazy?: Lazy }]
    : [input: ReadInput<I>, options?: { lazy?: Lazy }]
): Read</* what fn gives, serialized */, Lazy>
function param<const Name extends string>(name: Name): ReadSource</* by the name, see below */>
function param<T>(name: string): ReadSource<T>
function searchParam(name: string): ReadSource<string | undefined>
function searchParam<T>(name: string): ReadSource<T>

interface ReadContext {
  readonly signal: AbortSignal
  readonly runtimeConfig: ClientRuntimeConfig
}
type Reads = Readonly<Record<string, Read<any, boolean>>>
type DataOf<R extends Reads> = { readonly [K in keyof R]: /* the data of R[K]; a promise when it is lazy */ }
```

`param(name)` and `searchParam(name)` are a `ReadSource`: a value of the URL, written at any depth of the input in place of the value itself (`ReadInput<T>`). `searchParam(name)` is typed `string | undefined`. A query that repeats the key gives a list, as `useRoute().search` does, and the `input` schema of a handler that takes one string refuses it with a 400; a function that takes a list writes `searchParam<string[]>("tag")`. `param` takes the name as the file name writes it:

| Call                | Type                                     |
| ------------------- | ---------------------------------------- |
| `param("id")`       | `string`                                 |
| `param("lang?")`    | `string \| undefined`                    |
| `param("...slug")`  | `string[]`                               |
| `param("...slug?")` | `string[]`, empty when the path has none |

Where a schema converts the value, give its type: `param<number>("id")`, `searchParam<number>("page")`. An input that is missing, has a misspelled key or a value of another type is a type error.

The build reads `export const reads = { … }` of a page, a `(group)` layout, a slot page and a layout from the text of the file, without running it, and puts it in the route table:

- Each entry is a call of `read` with a function by its name, imported or declared in the file. The input holds literals, `param("…")` and `searchParam("…")`. A constant, a spread, a function written in place, `api.getPost` of a namespace, a function the file neither imports nor declares, `export { reads } from` and `export * from` in a page or layout file fail ([HAMUR_E1498](/errors/HAMUR_E1498), [HAMUR_E1499](/errors/HAMUR_E1499)). A Markdown or MDX page has no reads.
- `param()` names a param of the page's own path as the file name spells it, or one a module sets for the reads of the page, as [`@hamur/i18n`](/api-reference/i18n#default) sets `locale` ([HAMUR_E1500](/errors/HAMUR_E1500)). A layout may take only params that the path of every page using it has, spelled the same ([HAMUR_E1501](/errors/HAMUR_E1501)).
- A handler is a `GET` and not a live one ([HAMUR_E1502](/errors/HAMUR_E1502), [HAMUR_E1503](/errors/HAMUR_E1503)). On a static site its page, or the slot page that declares it, must be prerendered, unless the handler has `prerender: true` ([HAMUR_E1504](/errors/HAMUR_E1504)).
- `hamur routes` and `.hamur/routes.json` list each read with the moment it can start: at the click, or with the page's code, and then why. A function of `app/`, a handler with middleware the browser runs, a `searchParam` below a `search` schema or with [`app/search.ts`](/api-reference/routing-details#search-params), a `param` below `meta.params`, `meta.validate` and route middleware without [`readsWait: false`](#defineroutemiddleware-routemiddlewareoptions) make it the second; for middleware the reason names its file, as in `route middleware of app/pages/admin/_meta.ts runs first`. So does whatever the build cannot settle: a `meta` with a spread, a computed key or an accessor counts as one with `params`, `validate` and `middleware`, and an app plugin that names `addRouteMiddleware` as one that adds it, unless every middleware it adds says `readsWait: false`. Where only a run can tell the layout of a page, the reads of each layout it may have are listed. The reads of the slot pages a visit may show stand last.

For the document the server runs the reads of the layout, the page, the `(group)` layouts above it and its slot pages:

- They start together, after the page's schemas and route middleware, beside the load files. The page is rendered once, when all but the lazy ones have ended; a lazy one is a promise in the data.
- Each is a call of its handler in process on the request, so the handler's middleware, its `input` schema and its `authorize` run as for any other call. Two reads of one handler with the same input are one run, and so is a component's `useAsyncData(handler, input)`; the document holds the value once.
- The first redirect or error decides the answer: the layout's before the page's, the outer page's before the inner one's, then the order of the declaration. So a `createError({ status: 404 })` or a `redirect(url, 301)` of a handler is the status of the page. An error in a slot page stays in its slot, as that of a load does.
- What a handler writes on `event` is on the answer of the page, also when a read ends in a redirect or an error: cookies, a session, `after()` and headers. A `vary` adds its names to those of the other reads.
- The headers that describe the handler's own answer stay off the page: `cache-control`, the CDN cache headers and `x-accel-expires`, `expires`, `age`, `etag`, `last-modified`, `content-type`, `content-length`, `content-encoding`, `content-range`, `content-location`, `content-disposition` and `content-digest`. So a `max-age` or an `etag` of one read never speaks for the data of another. Say how long the page may be kept in its route rule, or with `useResponseHeader` in a component.
- A `cache-control` or CDN cache header with `private`, `no-store` or `no-cache` in any read, or a `noStore(event)`, makes the whole answer `private, no-store`. So does a zero lifetime, `max-age=0` or `s-maxage=0`, since a cache must ask before it uses such an answer; where both are there `s-maxage` decides. It is the same when route middleware, a load file or a component called the handler first and the read shares that call. No header written before or after it, by a route rule, a component or a hook, makes the page public again, and no cache of the app keeps it. On Vercel a page with an `isr` rule answers 500 then, because Vercel keeps that answer for every visitor.
- A read that calls an app route over `$fetch` does not take over that route's `private`: call the handler instead, or `noStore(event)` in the read.
- A lazy read may end after the headers left. Its value still reaches the page, but a header, a cookie, a status or a `private` it writes then is lost. Do such writes in a read the page waits for. If the data of a lazy read belongs to one visitor, do not make the page public.
- With `server.asyncContext: false` the server cannot tell which code writes a header. Until every read has ended, the lazy ones too, a write of those headers on `event.response` counts as one of a read; `useResponseHeader` and the headers of a load file and of a route rule do not.
- A layout chosen at run time that takes a `param` the page does not have fails ([HAMUR_E3084](/errors/HAMUR_E3084)).
- Under `ensureStatic` a read that asks for the request fails the prerender, a lazy one too. `prerender.staticPages` leaves out a page with reads.
- A page with the rule `prerender: "shell"` keeps what the reads it waits for gave at the build. A lazy one is its fallback there: each request runs it for its visitor and [sends the value after the shell](/rendering-modes#partial-prerendering). On the `static` preset it runs at the build, and its value is in the file.

For a client navigation the browser calls the handlers itself, and the page shows when all but the lazy ones have ended. A read starts at the click, beside the request for the page's code, when nothing that runs in between can change its input or who asks. Otherwise it starts beside the page's load files, once that has run:

- What `hamur routes` lists with the page's code waits. So does every read of the page while the app has route middleware that does not say [`readsWait: false`](#defineroutemiddleware-routemiddlewareoptions), a `beforeEach` guard, a leave or update guard, a blocker, an `onBeforeNavigate` or a `page:beforeNavigate` hook, also one added at run time: a login, another tenant or a new token such code sets is there before a request leaves.
- The reads of a layout start at the click when `meta.layout` is a literal or unset, and those of a slot page by the `meta`, the schemas and the params of that page. A click that [opens in a slot](/api-reference/routing-details#intercepting-routes) asks for the reads of the intercepting page alone.
- A value the browser still holds, or a `shouldRefresh` of a page on screen, leaves the read until the page's code is there, as only that says whether the value will do.
- The other hooks of the app and the events of the document do not hold a read back. Code there that signs a visitor in belongs in route middleware.
- The first page of an app with `ssr: false` starts its reads in the same order.

A hover, a focus, a tap and `router.prefetch(to)` send the reads of the page they lead to in the same order, those that wait for its code once that is there. A click then takes what was sent, finished or on its way, and sends nothing for it:

- A page with `meta.validate`, or with route middleware that does not say `readsWait: false`, gets its code alone, and so does every page while the app has one of the hooks that hold a read back. That code runs at the click and may change who asks, so the click sends the reads itself.
- What a prefetch holds is used by one page, for 30 seconds or the page's `meta.staleTime` when that is longer. Showing another page and everything that drops the values of the reads end it. So does route middleware that does not say `readsWait: false`, `meta.validate`, a guard, a blocker or a hook before a navigation, each time one starts and each time it ends, also when that navigation changes the hash only, is cancelled or is left for another. While one runs, a hover gets the code alone and a click sends its reads after the page's code, so one that never ends, as middleware that waits for an answer that does not come, turns both off until the next full load.
- A page Qwik resumed prefetches the code alone before its first navigation: which values it shows is not known until then.
- A redirect or an error of a prefetched read shows nothing. The click asks again and handles what it gets.

What the page then shows:

- The value of a read is kept by its handler and input. A read whose handler and input are on screen keeps its value and sends nothing, so a layout's data stays while the page below it changes, and `?page=2` calls only the handlers that take `page`. Reads with the same handler and input share one request.
- Going back or forward shows the values that history entry showed, with no request.
- A value that left the screen is used again while it is younger than the page's `meta.staleTime`; one that came with the document is as old as its request. An older one shows at once and is read again after the page shows, or is read first with `app.data.staleReload: "blocking"`. It is held for `meta.gcTime` after it left the screen.
- `shouldRefresh` of a page answers for all its reads.
- A redirect of a handler a page waits for is followed, and its error shows the error component or the error page, in the order of the document. A navigation that a newer one replaces aborts its requests and leaves the screen as it was.
- These drop every value of the reads, as they do [the data of the load files](/api-reference/data-details#the-client-data-cache): `refresh()` without arguments, a `useAction` or `Form` that refreshes the page, a `$fetch` that is not a `GET`, a cookie the browser changes, and a handler that writes and answers with a redirect. A request sent before that is sent again, and the page shows no answer of before.
- A handler your code calls that writes and returns a value drops nothing. After a login or a logout made that way, `await router.refresh()`: without it the next pages may show values of the visitor before.
- `refresh()` runs the reads on screen again, those of the layout and the slots too, after the page's route middleware and beside its load files. A page whose `shouldRefresh` answers `false` keeps its own. `refresh(getPost)` runs the reads of that function, `refresh(getPost, { id })` the one with that input, and `refresh([getPost, listPosts])` those of each. A value of them that is kept and not on screen is dropped, so the next page that needs it asks for it. A refresh changes the values it asked for and no other: what another refresh or a save showed in the meantime stays. The page takes the status of the new answers.
- A refresh sends its requests with `cache: "no-cache"`: after a save the page shows the new value, also when the handler's answer has a `max-age`. So does a read that is sent because the values were dropped, and every read of the page that a handler's redirect or `navigate(to, { refreshAll: true })` opens. A value that the save's handler sent with [`refresh(event, fn, input)`](/handlers#fresh-data-in-one-round-trip) is taken instead, with no request.
- A shallow navigation leaves the values on screen as they are.
- A value stays on screen when a refresh, or reading an older one again, fails on the network or with a 5xx, and the error is reported. Any other answer, such as a 401, a 404 or a redirect, is handled as on a navigation, and the old value is forgotten.
- A page whose reads drop the values each time they run opens after five tries with the last answers. They are not kept, and are read once more after the page shows.
- A prerendered page has the values in its [payload file](/build-output), those of a page with `ssr: false` on a static site too. A navigation to it takes them from there and calls no handler. On a site with a server, a page without such a file reads its own values again, so a visitor never sees there what the build read.

A lazy read, `read(listComments, { id: param("id") }, { lazy: true })`, is a [deferred value](/islands-and-streaming#deferred-values) in the browser too:

- It starts with the other reads of its page and by the same rules, and holds neither the page nor a slot with a pending component. `Await` and `useDeferred` show its value when it is there, at once when the browser still holds it.
- Its error goes to the `error` of its `Await`, never to the error page. A redirect of its handler is an error with the status 500 there, as in the document, and the page takes no status from it.
- Leaving the page before the value is there ends the request, and so does closing a page that opened in a slot. A component that goes while its page stays does not. Going back to a page left that way asks again.
- One still on its way that the next page has too, as that of a layout, stays as it is. When route middleware, a guard or other code that may change who asks ran in between, it is asked again, and its fallback shows.
- When a new value takes the place of one still on its way, because of that, a new param or a refresh, the promise a component kept gives the new value, or its error. While a slot that is still on its way needs the old one, that promise gives its own value.
- A page that [`keepalive`](/api-reference/navigation-details#keep-alive) keeps in memory is left like any other: the request ends. The promise its component kept gives the value asked for when that page is back, never that of the page with other params.
- When the values are dropped while it is on its way it is asked again, for the promise the page has, so no answer of before shows.
- `refresh()` asks for it again and keeps the value on screen until the new one is there. The promise of `refresh()` does not wait for that; the one of `refresh(listComments)` does. Each lazy read shows as soon as it is there, whatever the others wait for. An older value the browser shows first is replaced in the same way.

`useDeferred`, `injectDeferred` in Angular, reads the promise of its call, which outside React and Preact runs once for a component. A component that stays on screen while a param or a refresh changes the read keeps the first value it got there. The `Await` of Vue, Svelte and Solid follows the promise, and that of Vue and Solid shows its fallback for every new one that is pending; in Qwik and Angular give the page a [`meta.key`](/api-reference/routing-details#remounting-a-page) that changes with the param.

A function of `app/` gets its input and a `ReadContext`: `signal`, which ends its request when the page is left, and `runtimeConfig`, what `useRuntimeConfig()` returns:

@include samples/react/app-function-read.tsx

- The server runs it for the document and at the build, the browser for a navigation, on a static site and with `app.history: "hash"` too. Its code is in the page's chunk of the client, so it holds no secret: code that needs one is a handler in `server/`.
- It is called with no request: the visitor's cookies are not sent on, and a `fetch` in it needs an absolute URL on the server.
- A `redirect` or a `createError` it throws is handled as one of a handler. A [`rewrite()`](#rewrite-isrewrite-hamurrewrite) it returns or throws shows another page at the same address, which a handler cannot do; a lazy read cannot either. Its value is kept by the page file, the name of the read and the input, so two pages that read the same function each call it.
- `refresh(fetchStock)` and `refresh(fetchStock, { id })` run it again.

A component on the page that calls `useAsyncData(getPost, { id })` with the handler and the input of a read on screen takes the value of the read, also one still on its way, and sends nothing:

- It takes what the page shows. A value the browser only keeps from a page that was left is not taken: the component calls the handler.
- `refresh()` of the component gives the page the new value, and a refresh or a navigation that runs the read gives it to the component, each with one request. When the read of a refresh fails, the component calls the handler itself.
- Leaving the page leaves the value to a component that stays, such as one of the layout.
- After the values are dropped, or once the handler refused the call, no component takes what the page still shows. An answer to a component that was asked for before a drop, or before route middleware or a guard ran, does not reach the page.
- `transform`, `pick` and `default` work on the value as on an answer. A `getCachedData` of your own decides alone.

`useData(reads)` gives the values by name. It takes the declaration of the component's own page or layout, or of one above it: from the component's level outwards, the first whose reads have the same names, handlers, inputs and `lazy`. So a component below a layout imports the layout's `reads`. No such level fails with [HAMUR_E3082](/errors/HAMUR_E3082); a pending, error or not-found component gets the data of the levels above it, and for its page's own [HAMUR_E3083](/errors/HAMUR_E3083).

A page may have a load file beside its reads. The two stay apart: `useData()` gives what `load` returned and `useData(reads)` the reads, also where both use one name.

## Middleware

### `defineRouteMiddleware`, `RouteMiddlewareOptions`

Types route middleware: a file in `app/middleware/` default-exports it. It receives the target route, the route the user came from (`undefined` on the server and on the first browser load) and `{ state, app, event }`: the state, the app context and, on the server only, the request's event. Return `redirect(...)` to redirect, `false` (`abortNavigation()`) to cancel, or throw an error to show the error page.

```ts
function defineRouteMiddleware(middleware: Middleware, options?: RouteMiddlewareOptions): Middleware
interface RouteMiddlewareOptions {
  /** `false`: the reads of the page may be sent before this middleware has run. Default `true`. */
  readsWait?: boolean
}
```

@include samples/auth-middleware.ts

In the browser the [reads](#reads) of a page wait for its route middleware, since that may change who asks. One that only steers, such as a login check, can let them go first:

@include samples/routing/login-middleware.ts

`readsWait: false` says that the page's reads may be sent before this middleware has run, also when it then refuses the navigation: the handlers check who asks, the middleware only steers. When it changes something their answers depend on, such as the session, the tenant or a token, it calls `refreshData()` right after the change, without awaiting it; a cookie set with `useCookie` and a `$fetch` that is not a `GET` do that by themselves.

@include samples/routing/team-middleware.ts

- A read starts at the click only when every middleware of the navigation says so: those of the page and its `_meta.ts` files, of the modules and of [`addRouteMiddleware`](#addroutemiddleware). One that does not holds all of them back. The middleware of a slot page speaks for the reads of that page alone.
- When it redirects, returns `false` or throws, the requests the click sent are aborted, and no value of them is shown or kept.
- Call `refreshData()` only when something changed: a refresh runs the page's middleware again.
- The option belongs to the function `defineRouteMiddleware` returns. To give it to the middleware of a package, wrap that: `defineRouteMiddleware(auth, { readsWait: false })`. In a plugin, add the wrapped one: `addRouteMiddleware(defineRouteMiddleware(fn, { readsWait: false }), { app })`.
- The build reads it from the text of the file, so `readsWait` is the literal `true` or `false` ([HAMUR_E1505](/errors/HAMUR_E1505)). It follows a `const`, an import and an `export { … } from`, also into a package. Behind a condition, a list in a `const`, an `export *`, a namespace, or a spread in the list of `meta.middleware` or before the options, it cannot tell, and the reads wait. Options that are a variable, or that hold a spread or a computed key, fail the build with the same error.
- The server never looks at it: a document runs the middleware first, then the reads.

### `defineMiddleware`, `FunctionMiddleware`

A middleware for handlers, the same as `defineMiddleware` of `hamur/server`; import it from `hamur/app` in a file the client also imports: a file that holds only imports and `export const <name> = defineMiddleware(…)`. The client build drops its `server` part; its `client` part runs in the stub before the request and adds headers and `sendContext`. The full type and the request form are under [`defineMiddleware`](/api-reference/server#definemiddleware-functionmiddleware).

```ts
function defineMiddleware<In = {}, Out = {}>(definition: FunctionMiddleware<In, Out>): FunctionMiddleware<In, Out>
```

### `abortNavigation`

Cancels the navigation when a middleware returns it: `return abortNavigation()` is the same as `return false`. No later middleware runs. In the browser the page and the URL stay as they are (back and forward move the URL back), and `navigate()` resolves. On the server and on the first load of an SPA route there is no page to stay on, so it is a 404 `Page Not Found: <path>`. With an argument it throws `createError(error)` instead, which shows the error page.

```ts
function abortNavigation(error?: string | CreateErrorOptions): false
```

### `addRouteMiddleware`

Adds a route middleware for every route at run time, in an app plugin, and returns the function that removes it. It runs after the modules' middleware for every route and before the pages' `meta.middleware`, in the order added. The middleware belongs to the plugin's app context: on the server the request the plugin runs for, in the browser the page's life. Pass `{ app }` in the plugin; in the browser it defaults to the page's app, and on the server a call without it throws `addRouteMiddleware() needs the app context on the server`. A first argument that is not a function throws `TypeError: The argument of addRouteMiddleware() is not a middleware function`. A middleware for some pages is not added: the page imports it and passes it in `meta.middleware`. The kit's `addRouteMiddleware({ path, global: true })` adds a module's file for every route at build time.

```ts
function addRouteMiddleware(fn: Middleware, options?: { app?: AppContext }): () => void
```

```ts
// app/plugins/track.ts
export default definePlugin((app) => {
  addRouteMiddleware((to) => void console.log(to.path), { app })
})
```

### `Middleware`, `MiddlewareContext`

```ts
type Middleware = (to: ResolvedRoute, from: ResolvedRoute | undefined, ctx: MiddlewareContext) => unknown
interface MiddlewareContext {
  state: State
  app: AppContext
  event?: HamurEvent
  context: { get<T>(key: RouteContextKey<T>): T; set<T>(key: RouteContextKey<T>, value: NoInfer<T>): void }
}
```

@include samples/api/app-middleware.ts

### `setPageLayout`

Sets the layout of the page. In route middleware pass the middleware's `ctx`: the call sets the layout of the navigation that run belongs to, on the server and in the browser, before anything renders: `setPageLayout("guest", ctx, { props: { collapsed: true } })`. A call made after that run has ended, from a promise the middleware did not await or after the user navigated on, changes nothing and leaves every other navigation alone; dev logs `[hamur] HAMUR_W3016 setPageLayout() after its route middleware ended changes nothing: the navigation has chosen its layout; await the call in the middleware`. Outside middleware pass `{ app }`; on the server it is required, as for `useCookie`, and without it the call throws `setPageLayout() needs the app context on the server`. `{ app: ctx.app }` in middleware still works, but in the browser it sets the newest navigation whose middleware is running, which is not always the one that called. In a component in the browser it renders the layout again at once with the new name and props, and the page keeps it until the next navigation. During the server render it changes nothing, since the layout has rendered, and dev logs `[hamur] setPageLayout() during the server render changes nothing: the layout has rendered; call it in route middleware`. The call wins over `meta.layout`, which wins over the route rule's `appLayout`, then `"default"`; `false` renders the page without a layout, and an unknown name is the 500 `Unknown layout "<name>"`. The server sends the layout it chose in the payload, so the page hydrates in it. The layout reads its props as its own props and any component reads both with [`useLayout`](/api-reference/adapters#uselayout-setpagelayout).

```ts
function setPageLayout(
  name: keyof HamurLayouts | false,
  ctx: MiddlewareContext,
  options?: { props?: Record<string, unknown> },
): void
function setPageLayout(
  name: keyof HamurLayouts | false,
  options?: { props?: Record<string, unknown>; app?: AppContext },
): void
```

```ts
// app/middleware/guest.ts
export default defineRouteMiddleware((to, from, ctx) => {
  setPageLayout("guest", ctx, { props: { collapsed: true } })
})
```

### `createRouteContext`, `RouteContextKey`

Makes a typed key for a value that route middleware hands to the `load`s of the same navigation: the middleware calls `ctx.context.set(key, value)`, a `load` reads `ctx.context.get(key)`. The value is never serialized, so a class instance or a function can travel, and nothing of it reaches the payload; a component reads what the `load` returned. A value lives for one run of the `load`s on one side: middleware and `load` run together on the server for the document and in the browser for a later navigation, and a `refresh()` (also the one after a form or `useAction` call, on focus or by polling) runs the page's route middleware again first, with `from` the page itself; there a returned `false` keeps the page as it is and a redirect replaces it. `get` of a key no middleware set returns `defaultValue`, and throws `No value for route context "<name>"` for a key made without one. A `load` that runs where no middleware ran throws whatever the default: `Route context "<name>" is not available while prefetching` (the navigation then runs that `load` after its middleware), `… while hydrating an omitted loader` (a `serialization: "never"` route), and `… while filling the holes of a shell` (a `prerender: "shell"` route on a static site). In dev a second key with the same name from another file throws `Route context "<name>" is created twice`. A handler's `ctx.context` from `defineMiddleware` is another, unrelated bag.

```ts
function createRouteContext<T>(name: string, defaultValue?: T): RouteContextKey<T>
interface RouteContextKey<T> {
  readonly name: string
}
```

```ts
// app/context.ts
export const userContext = createRouteContext<User | null>("user", null)

// app/middleware/auth.ts
export default defineRouteMiddleware(async (to, from, ctx) => {
  ctx.context.set(userContext, await readUser())
})

// app/pages/me.load.ts
export const load = (async (ctx) => ({ name: ctx.context.get(userContext)?.name })) satisfies Load
```

## Devtools

### `defineDevtoolsApp`, `DevtoolsApp`, `DevtoolsAppContext`, `DevtoolsPage`, `DevtoolsCurrentRoute`, `DevtoolsPayload`, `DevtoolsRead`

The default export of a devtools tab's `view.entry` or an app's `entry` (`addDevtoolsTab`, `addDevtoolsApp` in `hamur/kit`); it returns its argument. `init` gets the canvas, the tab's content area in the panel or the app's full-viewport element on the page (`canvas.style.pointerEvents = "auto"` takes the pointer), and `ctx`; the function it returns runs when the tab or app is torn down. `ctx.rpc(name, args)` calls a function registered with `extendDevtoolsRpc` and rejects with its error; `ctx.on(event, fn)` receives what a module sends with `useDevChannel().send(event, data, "devtools")`; `ctx.page` is `window.__hamur_devtools` of the app's page, `undefined` in a panel opened alone: `router.current()` is the route on screen with the loader data of each matched route, `router.pending()` is true while a navigation or a refresh loads, `router.navigate(path)` takes an app path; `payload()` reads the loader data, the page's reads, the `useState` values, the async-data entries (key, status, error) and the payload's UTF-8 size as the serializer writes it; `setState(key, value)` writes through the store `useState` reads, so each adapter re-renders as on its own write (the html adapter shows the value on its next paint); `refresh(key)` is `router.refresh(key)`; `head()` lists the elements of `document.head` in order, each with its attributes and its non-empty text; `marks()` returns the `hamur:*` measures the page holds (`devServer.timing`, none when it is `false`) and `on("mark", fn)` calls `fn` with each as it is written; `hydration()` returns the page's hydration mismatch reports (`HydrationMismatch` of `hamur/adapter/dev`; none with `devServer.hydrationMismatch: false`) and `on("hydration", fn)` calls `fn` with each new one; `ctx.setBadge(text)` writes on the app's button or the tab's sidebar item. A view whose `init` throws shows `Tab "x" failed: <message>` in the panel, or marks the app's button and logs `[hamur] devtools app "x" failed: <message>` in the browser console. Nothing in a production app imports it.

Each entry of `payload().reads` is a read of the page, its layout or a slot: `level` is the name of the route that declares it, or `layout:<name>`. `cache` is `"start"` for a value the page started with, `"build"` for one of the page's payload file, `"fresh"` when a visit takes it without a request, `"stale"` when the next visit asks again, and `"pending"` or `"failed"` for a lazy read without a value. `ms` is how long its last request took, absent for `"start"` and `"build"`.

```ts
interface DevtoolsCurrentRoute {
  name: string
  path: string
  params: Record<string, string | string[]>
  matches: Array<{ name: string; path: string; data: unknown }>
}
interface DevtoolsRead {
  level: string
  name: string
  input?: unknown
  lazy?: true
  cache: "start" | "build" | "fresh" | "stale" | "pending" | "failed"
  ms?: number
  data?: unknown
}
interface DevtoolsPayload {
  data: Record<string, unknown>
  reads: DevtoolsRead[]
  state: Record<string, unknown>
  asyncData: Array<{ key: string; status: string; error?: unknown }>
  bytes: number
}
interface DevtoolsPage {
  readonly version: 1
  router: { current(): DevtoolsCurrentRoute; pending(): boolean; navigate(path: string): Promise<void> }
  payload(): DevtoolsPayload
  setState(key: string, value: unknown): void
  refresh(key: string): Promise<void>
  head(): Array<{ tag: string; attrs: Record<string, string>; text?: string }>
  marks(): PerformanceEntry[]
  hydration(): HydrationMismatch[]
  badge(): string
  on(event: "mark" | "hydration" | "badge", fn: (data: unknown) => void): () => void
  toolbar?: { open(tab?: string): void; close(): void }
}
interface DevtoolsAppContext {
  rpc<R = unknown>(name: string, args?: unknown): Promise<R>
  on(event: string, fn: (data: unknown) => void): () => void
  page: DevtoolsPage | undefined
  setBadge(text: string | undefined): void
}
interface DevtoolsApp {
  init(canvas: HTMLElement, ctx: DevtoolsAppContext): void | (() => void) | Promise<void | (() => void)>
}
function defineDevtoolsApp(app: DevtoolsApp): DevtoolsApp
```

```ts
import { defineDevtoolsApp } from "hamur/app"

export default defineDevtoolsApp({
  init(canvas, ctx) {
    const button = Object.assign(document.createElement("button"), { textContent: "Count" })
    button.onclick = async () => ctx.setBadge(String(await ctx.rpc("notes:count")))
    canvas.append(button)
    return ctx.on("notes:changed", () => button.click())
  },
})
```

## Tools

Experimental: needs `experimental.webmcp: true`. A file in `app/tools/` default-exports `defineTool({ … })`, and the page registers it with the browser's WebMCP model context after hydration, so an AI agent in the browser may call it with the user's session. Hamur adds no confirmation step and no rate limit.

### `defineTool`

Types a tool and returns its argument. `name` defaults to the file name; `execute` runs in the page and may use `$fetch`, `$graphql`, `navigateTo` and `context.app`. What it throws is logged and rethrown to the agent. With a plain JSON Schema as `inputSchema` the type of `input` is the generic `I`, which you write. With a schema that implements Standard JSON Schema (`~standard.jsonSchema`), `input` is typed from the schema with no type argument: its output when it also implements Standard Schema (`~standard.validate`), its input otherwise. The browser gets `schema["~standard"].jsonSchema.input({ target: "draft-2020-12" })`, computed once when the tool module loads; Hamur ships no converter. A schema with `~standard.validate` checks the agent's input first, and a failing input rejects the call with `Invalid input for WebMCP tool "name": <first issue message> at <path>` without calling `execute`.

```ts
function defineTool<S extends StandardJSONSchemaV1, R = unknown>(
  tool: SchemaToolDefinition<S, R>,
): ToolDefinition<ToolSchemaInput<S>, R>
function defineTool<I extends Record<string, unknown> = Record<string, unknown>, R = unknown>(
  tool: ToolDefinition<I, R>,
): ToolDefinition<I, R>
```

A page declares tools of its own with a named `tools` export, and `inputSchema` may be a Standard JSON Schema, a schema with `~standard.jsonSchema` such as a zod schema, typed as above; without it `defineTool` throws, and a Valibot schema is wrapped with `toStandardJsonSchema` ([Valibot with Hamur](/recipes/valibot#when-hamur-needs-a-json-schema)) (vue: the non-setup `<script>`; svelte: `<script module>`). They are registered when that page finishes loading and unregistered when a navigation leaves it; a layout or component cannot declare them.

@include samples/api/app-page-tools.ts

A page tool whose literal `name` is the name of an `app/tools/` tool, or that appears twice in one page, fails the build (`app/pages/posts/[id].tsx: page tool "search" has the name of app/tools/search.ts`). A name only the browser sees logs `WebMCP page tool "search" on /posts/1 has the name of an app tool; skipped`. A server-only page and an island page have no page tools; the build warns when an island page exports `tools` ([HAMUR_W1484](/errors/HAMUR_W1484)).

### `ToolDefinition`, `SchemaToolDefinition`, `ToolSchemaInput`, `ToolContext`, `ToolAnnotations`

```ts
interface ToolDefinition<I, R> { name?: string; title?: string; description: string; inputSchema?: ToolInputSchema; annotations?: ToolAnnotations; exposedTo?: string[]; execute(input: I, context: ToolContext): R | Promise<R> }
interface SchemaToolDefinition<S extends StandardJSONSchemaV1, R> extends Omit<ToolDefinition, "inputSchema" | "execute"> { inputSchema: S; execute(input: ToolSchemaInput<S>, context: ToolContext): R | Promise<R> }
type ToolSchemaInput<S extends StandardJSONSchemaV1> = /* InferOutput<S> with ~standard.validate, else InferInput<S> */
interface ToolContext { signal?: AbortSignal; app: AppContext }
interface ToolAnnotations { title?: string; readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean }
```

`annotations` goes into the tool object and `exposedTo` into the options of the browser's `registerTool`, whenever they are set; a browser that does not know them ignores them. `ToolAnnotations` is the same type an [MCP tool](/api-reference/server#mcpendpoint-mcpresource-mcppromptmessage-mcpcontent-mcpprotocolversions-toolannotations) takes. An `exposedTo` entry that is not an origin (`"agent.example"`) and an `annotations` key outside the five fail the build with the file's name.

### `useTools`, `ToolInfo`

Lists and runs the tools the browser holds for the page, the app's and those other scripts registered, over the draft's `getTools()` and `executeTool()`. `execute` resolves or rejects as the browser does; a name the browser does not hold rejects with `WebMCP tool "x" is not registered`. On the server, with `experimental.webmcp` off or without a model context, `list()` resolves `[]` and `execute` rejects with `Error("WebMCP is not available in this browser")`.

```ts
interface ToolInfo {
  name: string
  title?: string
  description: string
  inputSchema?: JsonSchema
  annotations?: ToolAnnotations
}
function useTools(): { list(): Promise<ToolInfo[]>; execute(name: string, input: object): Promise<unknown> }
```

### `JsonSchema`, `ToolInputSchema`

A plain JSON Schema object, written by hand. There is no validator; the browser and the agent may check the input.

```ts
type JsonSchema = { type?: "object" | "array" | "string" | "number" | "integer" | "boolean" | "null" | Array<…>; description?: string; properties?: Record<string, JsonSchema>; required?: string[]; items?: JsonSchema; enum?: unknown[]; [keyword: string]: unknown }
type ToolInputSchema = JsonSchema & { type: "object" }
```

## Routes

### `withBase`, `withoutBase`

`withBase` turns an app path into an `href` under `baseURL`: `withBase("/about", "/app/")` is `"/app/about"` and `withBase("/", "/app/")` is `"/app/"`. `withoutBase` is the reverse and keeps `?query` and `#hash`; a path outside the base comes back unchanged. Both return anything that does not start with a single `/` as given: a URL with a scheme (`https:`, `mailto:`), a protocol-relative `//…`, a `?`/`#`-only target and a relative target (`./x`, `../x`, `about`).

```ts
function withBase(path: string, baseURL: string): string
function withoutBase(path: string, baseURL: string): string
```

### `resolveRoute`, `matchRoute`, `MatchedRoute`, `ResolveRouteOptions`

`resolveRoute` returns the href of a named route under `app.baseURL`, for a server route, a script or an email template; it needs no app context. `resolveRoute("blog-slug", { slug: "a b" })` is `"/blog/a%20b"`. `query` values that are not strings are written with `String`, objects as JSON, `undefined` and `null` are left out; `hash` takes a leading `#` or none. An unknown name throws `No route named "x"` and a missing required param throws `Route "blog-slug" needs the param "slug"`; after typegen the name and the params are typed by `HamurRoutes`, and `params` is required when the route has a required param. `matchRoute` takes an href or a `URL`, ignores its query and hash, strips `app.baseURL` and matches with the router of the server and the navigator; it returns `undefined` outside the base, for a malformed escape or when no page matches. Both read `#hamur/route-paths`, which the build emits with every route's `name` and `path` and no page import.

```ts
function resolveRoute<N extends keyof HamurRoutes>(
  name: N,
  params?: HamurRoutes[N],
  options?: { query?: Record<string, unknown>; hash?: string },
): string
function matchRoute(url: string | URL): { name: string; params: Record<string, string | string[]> } | undefined
```

### `PageMeta`

The type of the `meta` export of a page. `layout` picks a layout or turns layouts off with `false`, and `{ name, props }` also passes props to it ([`setPageLayout`](/api-reference/app#setpagelayout)), `middleware` is an imported or inline `Middleware` or an array of them (a name is a type error, and a 500 at run time), and `ssr: false` renders the page in the browser only, and `scripts: false` makes a page script-free (no script of Hamur's in its document, so its links are full loads). `searchError: "error" | "strip"` decides what an invalid query does when a page exports `search`: `"error"` (the default) answers 400 `Invalid search params` with `data.issues`, `"strip"` drops the top-level keys the issues name and validates again. `parents: false` renders the page without its parent pages and group layouts, so their `load` files and middleware do not run for it; `parents: "dash"` keeps the parents down to the one of that name; it must be a literal, since the scanner reads it at build ([Routing](/api-reference/routing-details#page-meta)). `appRoot: false` renders the page without `app/app.<ext>`. `staleTime` and `gcTime` are milliseconds that replace `app.data.staleTime` and `app.data.gcTime` for the data the browser keeps for this page; the innermost page wins ([Data](/data#the-client-data-cache)). `key` is a `string` or `(route: RouteValue) => string`; the page mounts again, with its state reset, when it changes ([Routing](/api-reference/routing-details#remounting-a-page)). `head` is a `HeadInput` ([`useHead`](/head)) for this page: each matched page's own `head` is pushed in the route layer on the server, in the SPA shell of a page with `ssr: false` and after each navigation, so `meta: { head: { htmlAttrs: { lang: "tr" } } }` writes `<html lang="tr">`; `titleTemplate` may be a function. `keepalive: boolean` keeps the page's component instances when a client navigation leaves it, so it is shown again with its state; unset, it is `app.keepalive`, and `false` leaves the page out of an app that keeps its pages ([`onPageActivated`](/api-reference/adapters#onpageactivated-onpagedeactivated)). The merged meta of the route on screen decides, and the number of kept pages is `app.keepalive.max`, never a page's. Other keys are yours. `hamur/adapter` exports the same type.

@include samples/api/app-page-meta.ts

### `HamurLayouts`, `HamurPageMeta`

Typegen fills `HamurLayouts` in `routes.d.ts` with the name of each layout (`app/layouts/`, layers and `addLayout`). Once it has names, `meta.layout` is one of them or `false`: `{ layout: "admn" } satisfies PageMeta` fails `tsc` on its line. A `string` variable fails too; type it `keyof HamurLayouts`. With no layout the interface stays empty and the field takes any string. `meta.middleware` takes functions, never names, so typegen writes nothing for it.

`HamurPageMeta` is empty until the app declares its own keys. Then `PageMeta`, what a page writes, is the known keys and those, with no other key: a typo such as `layou` fails, and so does a page that leaves out a required key. `useRoute().meta` and each `matched[].meta` read them as optional (`title` is `string | undefined`), since a page without a `meta` export, one written without `satisfies PageMeta` and the error page have none. Declaring a key closes `meta` for the whole app, so only the app declares them; a module must not augment `HamurPageMeta`. `PageMeta` is a type, not an interface: `interface PageMeta { … }` in `declare module "hamur/app"` fails with `Duplicate identifier 'PageMeta'`; declare the keys in `HamurPageMeta`.

```ts
declare module "hamur/app" {
  interface HamurPageMeta {
    title?: string
  }
}
```

### `ShouldRefreshArgs`

What a page's `shouldRefresh` export gets, after a successful handler call on the page on screen and for `refresh()`: `{ currentUrl, nextUrl, defaultShouldRefresh }`. Returning `false` keeps that route's `load` data; when every route with a `load` returns `false` nothing is fetched again.

```ts
export function shouldRefresh({ nextUrl, defaultShouldRefresh }: ShouldRefreshArgs): boolean
```

### Page exports `onEnter`, `onStay`, `onLeave`

Route hooks a page module may export, run in the browser only, after a client navigation committed (after `afterEach`). `onLeave(route)` runs for each page that left the matched chain, innermost first, with the route it had; then, outermost first, `onEnter(route)` for each page that entered and `onStay(route)` for each that stayed while its own params or the query changed. The first page of the document runs `onEnter` once it hydrated or mounted, and showing the error page runs `onLeave` for the pages it replaced. A throw or a rejected promise is logged and does not undo the navigation.

```ts
export function onEnter(route: ResolvedRoute): void
export function onStay(route: ResolvedRoute): void
export function onLeave(route: ResolvedRoute): void
```

### `markdownPageOf`

`markdownPageOf(tree)` returns the `markdownPage` of the deepest entry of a `RenderTree`: `{ frontmatter, headings, toc }` of the Markdown or MDX page on screen, `undefined` when that page is neither. A Markdown page (`app/pages/**/*.md`) and an MDX page (`app/pages/**/*.mdx`) export `markdownPage`, and the core copies it to the page's `RenderEntry` on the server and in the browser, for a layout that renders a table of contents.

```ts
function markdownPageOf(
  tree: RenderTree,
): { frontmatter: Record<string, unknown>; headings: MdHeading[]; toc: TocLink[] } | undefined
```

### `RouteLocation`, `HamurRoutes`

`RouteLocation` is `{ name, params?, query?, hash? }`, `{ path, query?, hash? }` or `{ query, hash? }`, the page on screen with that query ([the three forms](/api-reference/navigation-details#the-router)). Before typegen `name` and `path` are any string; after it, `name` is a route name, `params` and `query` are checked against that route, `query` as the input of its `search` schemas ([`HamurSearchInput`](#hamursearchinput)), and `path` is a path of `HamurRoutePaths`. `HamurRoutes` is the empty interface typegen fills with route names and their params.

### `AppPath`, `ExternalURL`, `LinkTarget`, `HamurRoutePaths`, `HamurLinkProtocols`

Typed paths. `HamurRoutePaths` is the interface typegen fills in `routes.d.ts` with every same-origin path the app answers, as template literal types where a param is `${string}`: each page by route name (`` "blog-slug": `/blog/${string}` ``; an optional segment gives both forms), and by `"<list> <path>"` each entry of the client path list: a server route that answers `GET` (`"server /api/items/:id"`), a `public/` file or a directory of many files (`"public /favicon.ico"`, `"public /files/**"`), and a `routeRules` pattern with `proxy` or `redirect` (`` "redirect /old/**": `/old` | `/old/${string}` ``; `*` is one segment, a last `**` any rest). `@hamur/i18n` adds `/` under `strategy: "prefix"` with `detect.redirect: "root"`. `HamurLinkProtocols` gets the schemes of `app.linkProtocols` as keys. `AppPath` is such a path, alone or followed by `?…` or `#…`; `ExternalURL` is `<scheme>:…` for a listed scheme. `LinkTarget<T>` is what `Link to` takes: `LinkTarget<"/blog/a">` is `"/blog/a" | RouteLocation` when a `Link` takes that literal, and `LinkTarget` alone is `string | RouteLocation`. Before typegen, and with `typescript: { typedPaths: false }`, `HamurRoutePaths` stays empty and `AppPath` is `string`.

`Link to`, `useRouter().navigate`, `push`, `replace`, `prefetch`, `navigateTo` and `redirect` check a string target where it is written: a literal app path no route can match (`"/blgo/a"` where only `/blog/${string}` exists, or a template literal such as `` `/blgo/${id}` ``) fails `tsc` on that line. So does a scheme `app.linkProtocols` does not list (`"javascript:…"`, `"ftp://…"`), which the run time refuses too. A `string` variable, a relative path (`"about"`, `"?page=2"`, `"#top"`), a template literal a path can match (`` `/${id}` ``), a path with a `%` escape, one trailing slash, `//host` and a URL with a listed scheme compile; `navigate`, `push`, `replace`, `navigateTo` and `redirect` take an external target (a URL, `//host`, `/\host`) only with `external: true` (or a `boolean`), and `redirect` takes only an `http(s)://` URL or `//host` there. A refused external target names the cause: `Argument of type '"https://x.test"' is not assignable to parameter of type '"https://x.test needs { external: true }" | …'`. A param is `${string}`, which also matches `/`, so a page `[slug]` at the root accepts every path. To check a menu of app paths written as data: `const menu = [...] satisfies readonly AppPath[]`; a component that passes its prop to `Link` checks it as `Link` does with `function NavItem<T extends string>(props: { to: LinkTarget<T> })`. To link to a path the app does not have on purpose, widen it: `to={"/missing" as string}`.

```ts
interface HamurRoutePaths {}
interface HamurLinkProtocols {}
type AppPath = string // after typegen: P | `${P}?${string}` | `${P}#${string}`, P the paths of HamurRoutePaths
type ExternalURL = `${"http" | "https" | "mailto" | "tel" | "sms"}:${string}` // the schemes of app.linkProtocols
type LinkTarget<T extends string = string> = CheckedTarget<T> | RouteLocation
```

### `addLinkResolver`, `LinkResolver`, `HamurLinkProps`

A link resolver rewrites the app path of every `Link` (and `NavLink`) before the adapter adds `app.baseURL` and builds the `href`. `addLinkResolver(app, resolver)` adds it after the resolvers `app` already has and returns the function that removes it; call it in an app plugin, which runs once per app on the server and in the browser. Each `Link` passes its app path (a named location is turned into its path first) and its props through the resolvers in registration order; `resolve(to, props)` is synchronous and returns the new path, and a resolver that returns a URL or `//host` ends the chain, as the later ones are given app paths only. An `external` link, a URL and a relative path are never passed. The prop names in `props` are not written on the `<a>`. With no resolver the path is unchanged. `navigateTo`, `useRouter().push` and `redirect` are not resolved. `HamurLinkProps` is the empty interface every adapter's `LinkProps` extends; a module that adds a resolver augments it with the props the resolver reads, as `@hamur/i18n` adds `locale?: HamurLocale | false`.

```ts
function addLinkResolver(app: AppContext, resolver: LinkResolver): () => void
interface LinkResolver {
  props?: readonly string[]
  resolve(to: string, props: Readonly<Record<string, unknown>>): string
}
interface HamurLinkProps {}
```

```ts
declare module "hamur/app" {
  interface HamurLinkProps {
    variant?: "print"
  }
}
export default definePlugin((app) => {
  addLinkResolver(app, { props: ["variant"], resolve: (to, { variant }) => (variant === "print" ? "/print" + to : to) })
})
```

### `reportWebVitals`, `WebVitalMetric`, `WebVitalNavigationType`

`reportWebVitals(app, fn)` adds `fn` to the client app hook `app:vital` and returns the function that removes it; call it in an app plugin. The first registration loads the vitals collector, a separate chunk, so an app that registers none and has `server.clientReports.vitals` off creates no `PerformanceObserver`. A value is reported when it is final: FCP and TTFB at once, LCP at the first key or pointer press or when the page is hidden, CLS and INP when the page is hidden. The page is measured whether or not `server.clientReports` is on, with the same measurement and thresholds as its reports. `delta` is the change since the last report of that metric (its `value` the first time) and `id` is one string per metric and page load, so a value that changes after a second hide is reported again. A listener registered after a value was reported does not get it. On the server nothing is measured and `fn` is never called. In a component use `useReportWebVitals` of the adapter.

```ts
function reportWebVitals(app: AppContext, fn: (metric: WebVitalMetric) => void | Promise<void>): () => void
interface WebVitalMetric {
  name: "LCP" | "INP" | "CLS" | "FCP" | "TTFB"
  value: number
  rating: "good" | "needs-improvement" | "poor"
  delta: number
  id: string
  navigationType: WebVitalNavigationType
}
type WebVitalNavigationType = "navigate" | "reload" | "back-forward" | "back-forward-cache" | "prerender" | "restore"
```

```ts
export default definePlugin((app) => {
  reportWebVitals(app, ({ name, value, rating }) =>
    navigator.sendBeacon("/api/vitals", JSON.stringify({ name, value, rating })),
  )
})
```

## Errors

### `createError`, `HamurError`, `CreateErrorOptions`

`createError` makes a `HamurError`: an `Error` with `status` (default 500; only an integer from 400 to 599 is kept, anything else becomes 500), `statusText` (default: the status text of `status`; no CR or LF, else a `TypeError`), `message` (default: the `statusText`), `data`, `fatal` and an optional `cause`. A string argument is the message. `statusCode` and `statusMessage` are not options: they fail `tsc`, are ignored at run time, and in dev the first use of each logs `createError received statusCode; write status` or `createError received statusMessage; write statusText` (`HAMUR_W3017`). The type parameter types `data`: `createError<{ field: string }>({ data: { field: "x" } }).data?.field` is a `string`; `HamurError` alone has `data: unknown`. A `HamurError` thrown in a loader or page renders the error page with that status; in a server handler it answers JSON. `code` is set only by Hamur, on an error the app's code or config caused (a `navigateTo` to a scheme `app.linkProtocols` does not list is `HAMUR_E3015`); `createError` takes none, and the page for a code is `https://server.hamur.dev/errors/<code>`.

```ts
function createError<D = unknown>(options?: CreateErrorOptions<D> | string): HamurError<D>
class HamurError<D = unknown> extends Error {
  readonly status: number
  readonly statusText: string
  readonly data: D | undefined
  readonly fatal: boolean
  readonly code?: string
}
interface CreateErrorOptions<D = unknown> {
  status?: number
  statusText?: string
  message?: string
  data?: D
  fatal?: boolean
  cause?: unknown
  /** Removed: write `status`. */ statusCode?: never
  /** Removed: write `statusText`. */ statusMessage?: never
}
```

@include samples/api/app-error.ts

### `notFound`, `forbidden`, `unauthorized`

Each throws `createError({ status, message })` with status 404, 403 or 401; without `message` the message is the status text (`Not Found`, `Forbidden`, `Unauthorized`). They return `never`, so `tsc` narrows the code after them: after `if (!post) notFound()`, `post` is defined. Thrown in a `load` or a route middleware, on the server and in a client navigation, the error reaches the not-found component that covers the route (`<page>.not-found.<ext>` or `_not-found.<ext>`) for `notFound()`, else the route boundary that covers it, else the app error page, with that status; in a handler or a server route it is the error answer. `hamur/server` exports the same three.

```ts
function notFound(message?: string): never
function forbidden(message?: string): never
function unauthorized(message?: string): never
```

```ts
export const load = (async ({ params }) => {
  const post = await findPost(params.slug)
  if (!post) notFound(`No post ${params.slug}`)
  return { post }
}) satisfies Load
```

### `isHamurError`

Type guard that also works for errors created by another copy of Hamur. With a `status` it is true only for a `HamurError` of that status; with a handler as well, `data` is typed from what the handler's [`errors`](/api-reference/server#definehandler-handler-handleroptions-handlermethod-batchhandleroptions-handlercache-handlerprerender-handlercontext-handlerinit-livehandleroptions-livehandler) declares for that status, as a call of the handler gives it (`Serialized`), and is `unknown` for a status it does not declare. A call of the handler, from a component, on the server or through `useAction`, rejects with that `HamurError`. A `$fetch` of the handler's route rejects with a `FetchError`, for which the guard is false; `useFetch`'s error is not narrowed: its `data` crossed JSON, so a `Date` in it is a string. Call it with a lambda (`list.find((e) => isHamurError(e))`): iterator helpers and `Array.from` pass an index as the second argument, which reads as a status.

```ts
function isHamurError(value: unknown): value is HamurError
function isHamurError<S extends number>(value: unknown, status: S): value is HamurError & { status: S }
function isHamurError<S extends number, H extends Handler>(value: unknown, status: S, handler: H): value is HamurError<Serialized<declared data of S>> & { status: S }
```

```ts
try {
  await createPost({ title })
} catch (error) {
  if (isHamurError(error, 409, createPost)) showConflict(error.data?.conflictId)
}
```

### `showError`, `clearError`, `ClearErrorOptions`

`showError(error)` renders the error page without changing the URL. On the server it throws, so the error page answers. `clearError({ redirect? })` clears it and navigates to `redirect`, or renders the current URL again; a `redirect` on another origin throws a `TypeError`. Every adapter re-exports `showError` and `clearError`.

```ts
function showError(error: unknown): void
function clearError(options?: { redirect?: string }): Promise<void>
```

### `ErrorPageProps`, `ErrorStore`

`ErrorPageProps` is the props of an error page: `status`, `message`, `data`, `url` (the path that failed, below `app.baseURL` and without it: `/x` under `app.baseURL: "/base/"`; on the server and after a client error), `route` (the name of the page route the error's URL matches, the leaf one also when a layout or middleware threw; absent when no route matches), `code` (the error's diagnostic code, when Hamur set one) and, only in dev, `stack`. `ErrorStore` is the browser's error state that `useError` reads: `get()`, `subscribe(listener)`, `show(error)` and `clear(options?)`.

@include samples/api/app-error-store.ts

## State and cookies

### `State`

A keyed store. The server's store is serialized into the page and the browser restores it, so a value set while rendering is there after hydration. `use(key, init)` returns the value and sets it from `init` only while the key is missing.

| `State` method                               |                                                                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `has(key)`, `get<T>(key)`, `set(key, value)` | read and write; setting the same value does not notify                                                             |
| `use<T>(key, init?)`                         | read, creating the key from `init` (a value or a function) when missing                                            |
| `reset(key)`                                 | sets the key to the `init` its first `use` call gave (a function is called again), or to `undefined` when none did |
| `subscribe(key, listener)`                   | returns an unsubscribe function                                                                                    |
| `dump()`                                     | a plain object of every value                                                                                      |

### `defineState`, `StateKey`

`defineState<T>(key, init?)` returns a `StateKey<T>` (`StateKey<T | undefined>` without `init`), a frozen object that names a state key and its type; `useState(userState)` of every adapter then gives `T` with no type argument. `init` runs once, for the first reader while the key is missing (not in the browser for a key the server sent), and is what `clearState` resets the key to. Every call shares the key the object names; `clearState(app, userState)` clears it, as does a list that mixes keys and strings.

```ts
function defineState<T>(key: string, init?: () => T): StateKey<T>
interface StateKey<T> {
  readonly key: string
  readonly init?: () => T
}

const userState = defineState<User | null>("user", () => null)
```

### `clearState`

`clearState(app, keys?, { reset = true })` puts the matched state keys back to the `init` their `useState` gave; with `reset: false` they become `undefined`. `keys` is a key or a `defineState` key, a list of them, or a predicate on the key; without it every key is matched. A key the store does not hold is skipped. Subscribers hear of a change as `set` notifies them. Async data is not touched; use `clearAsyncData`.

```ts
function clearState(
  app: { state: State },
  keys?: string | StateKey<unknown> | Array<string | StateKey<unknown>> | ((key: string) => boolean),
  options?: { reset?: boolean },
): void
```

### `callOnce`, `CallOnceMode`

`callOnce(app, key, fn, { mode = "render" })` runs `fn` once for `key` and returns a promise. `"render"`: once per page load; on the server `fn` runs and `key` is written to `payload.once` (its own payload field, not part of `state`), and the browser skips every key the server ran, in hydration and in later renders. `"navigation"`: once per request on the server (also recorded in `payload.once`, so hydration skips it), and once per navigation in the browser: the first navigation after hydration runs it again, and a refresh of the same page does not. A key the server did not run runs on its first browser call. Calls of one key while `fn` runs share its promise; a rejection (or a synchronous throw) rejects that promise and leaves the key not done, so the next call runs again.

```ts
type CallOnceMode = "render" | "navigation"
function callOnce(
  app: AppContext,
  key: string,
  fn: () => unknown | Promise<unknown>,
  options?: { mode?: CallOnceMode },
): Promise<void>
```

### `useCookie`, `CookieRef`, `CookieJar`, `UseCookieOptions`

A cookie as a small store; the value is JSON by default (see `useCookie` in the adapters reference for `default`, `encode`, `decode` and `readonly`), so `CookieRef<T>` is `{ get(), set(value | undefined), subscribe(listener) }` over `T`. On the server it reads the request and writes `Set-Cookie`; in the browser it uses `document.cookie`. The options are the ones of `setCookie` in `hamur/server`, plus `app`, the app context whose cookies to use; without it the page's app is used. On the server, outside a request, it throws. `set(undefined)` deletes the cookie. A `CookieJar` is the storage behind it: `get(name, { signed }?)`, `set(name, value, options?)`, `subscribe(name, listener)`.

`useCookie(name, { signed: true })` signs with the app key `HAMUR_KEY` on the server and reads only a value whose signature verifies (a forged or unsigned cookie reads as absent, or as `default`). A write during the render is signed before the response is sent. Reading a signed cookie with `useCookie` publishes its value to the page (see below), so read an `httpOnly` cookie with `getSignedCookie` on the server instead. The browser cannot sign: the page reads the verified value the server put in the payload (`signedCookies`: only the signed cookies this render read, and never one this request set with `httpOnly`; a cookie read after a streamed response started is not in it, and `hamur dev` warns), never the text of `document.cookie`, and `set` there throws `TypeError: signed cookies are written on the server only`. Change a signed cookie in a handler or loader with `setCookie(event, name, value, { signed })`.

```ts
function useCookie<T = string>(name: string, options?: UseCookieOptions<T>): CookieRef<T>
```

@include samples/api/app-cookie.ts

@include samples/api/app-cookie-jar.ts

## Request

### `useRequestEvent`, `useRequestHeaders`, `useRequestHeader`, `useRequestURL`, `useRequestFetch`

Read the request being rendered from an app context. Each takes `app` first; the adapters export them without it. On the server `app.event` is the request's event; in the browser there is none. `app.event` is never serialized into the payload.

```ts
function useRequestEvent(app: AppContext): HamurEvent | undefined
function useRequestHeaders(app: AppContext, names?: readonly string[]): Record<string, string>
function useRequestHeader(app: AppContext, name: string): string | undefined
function useRequestURL(app: AppContext): URL
function useRequestFetch(app: AppContext): $Fetch
```

|                     | Server                                                                                                                                     | Browser                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| `useRequestEvent`   | the event                                                                                                                                  | `undefined`              |
| `useRequestHeaders` | every header by lower-case name, or only `names` (a name the request lacks is left out)                                                    | `{}`                     |
| `useRequestHeader`  | that header, or `undefined`                                                                                                                | `undefined`              |
| `useRequestURL`     | `getRequestURL(event)`: the forwarded host and protocol count only under `server.trustProxy`                                               | `new URL(location.href)` |
| `useRequestFetch`   | `app.fetch`, the request-bound `$fetch`: it forwards the request's `cookie` and `authorization` to in-process calls and to no other origin | `$fetch`                 |

`useRequestHeaders()` without `names` includes `cookie` and `authorization`; render only what the page may show. A server-rendered value that the browser reads differently (the host behind a proxy without `trustProxy`) differs after hydration; keep a value that must match in `useState`.

### `usePreviewMode`, `PreviewMode`

The browser side of draft mode (see `useDraftMode` in `hamur/server`). Preview mode is enabled when the payload says `draft: true` (the server answered a draft request), or when the first URL of the page load has `?preview=true`; it stays on for the session's navigations, kept in `useState("hamur:preview")`. Takes `app` first; the adapters export it without it.

```ts
function usePreviewMode(app: AppContext): PreviewMode
interface PreviewMode {
  readonly enabled: boolean
  state: Record<string, unknown>
}
```

While it is enabled, the default `getCachedData` of `useAsyncData` and `useFetch` returns `undefined`, so async data runs again in the browser instead of reading the payload, and a prerendered page fetches fresh data. `state` is the app's own store for preview values, such as a CMS token. `?preview=true` alone changes nothing on the server: without the draft cookie, the data the browser fetches is the published data. A `load` in the browser reads `ctx.draft === true` only while the payload said `draft`.

### `setResponseStatus`, `useResponseHeader`

Write the response of the request being rendered from an app context. On the server they set `app.event.response`; in the browser they do nothing and `get()` returns `undefined`. A write counts until the document's headers are sent: during a render that is not streamed, and until the shell is flushed in a streamed one. A later write is ignored, and `hamur dev` logs `[hamur] setResponseStatus(404) after the response started streaming on /posts/x; ignored`. The last writer wins: a component over its loader, and an error page over both.

```ts
function setResponseStatus(app: AppContext, status: number, statusText?: string): void
function useResponseHeader(
  app: AppContext,
  name: string,
): { get(): string | undefined; set(value: string | undefined): void }
```

`setResponseStatus` throws a `RangeError` for a status outside 200 to 599 and a `TypeError` for a CR or LF in `statusText`. `set(undefined)` deletes the header.

### `prerenderRoutes`

Queues paths for the prerender from the server render of a prerender request: call it in a page, a `load`, route middleware or an app plugin. The paths are followed as links on the page being written, so `app.baseURL`, `prerender.ignore` and `prerender: false` apply, and they are written even with `prerender.crawl` off. A handed path may be below `app.buildAssetsDir`, where a crawled link is not followed; a file the build wrote there stays. In the browser, and on the server outside a prerender, it does nothing. It finds the request through the request context, so `server.asyncContext` must stay `true` (the default); during a prerender without it the call throws `prerenderRoutes() needs the request context; set server.asyncContext: true in hamur.config.ts`. The server version is [`prerenderRoutes(event, ...paths)`](/api-reference/server#prerenderroutes).

```ts
function prerenderRoutes(...paths: string[]): void
function prerenderRoutes(event: HamurEvent, ...paths: string[]): void
```

The second form is the one of `hamur/server`, so an app file that writes `prerenderRoutes(event, "/x")` works with this import too. A first argument that is not a string is taken as the event.

```tsx
export default function Home() {
  prerenderRoutes("/hidden")
  return <h1>Home</h1>
}
```

### `refreshCookie`

Re-reads `document.cookie` for `name` and notifies that name's `useCookie` subscribers when the value changed since they last saw it. Use it after code outside the app wrote the cookie. Where the browser has `cookieStore` and `app.cookieStore` is `true` (the default), a `change` event calls it for each changed name, so another tab's write shows without a call; the app's own write is not announced twice. `document.cookie` never holds an `HttpOnly` cookie, so neither this nor the event can read one. On the server it does nothing. `options.app` picks the app context; without it the page's app is used.

```ts
function refreshCookie(name: string, options?: { app?: { cookies?: CookieJar } }): void
```

### `onDevEvent`, `sendDevEvent`

The page side of the dev channel of `hamur dev` (see `useDevChannel` in `hamur/kit`). `onDevEvent(event, handler)` calls `handler` with the data of each `event` a module sends and returns the function that stops it; `sendDevEvent(event, data)` reaches the handlers a module registered with `useDevChannel().on`, which can answer through `client.send`, and that answer arrives at `onDevEvent` handlers of the page. Both do nothing in a production build, which drops them, on the server, and before the page's socket has opened (a send then is lost). A name that is not `<module>:<event>` or starts with `hamur:`, `bun:` or `vite:` throws a `TypeError` (`dev event "update" has a name that is not "<module>:<event>"`); data that `JSON.stringify` rejects throws a `TypeError` (`dev event "content:update" has data that is not JSON (<reason>)`). The payload types come from `HamurDevEvents`.

```ts
function onDevEvent<K extends string>(
  event: K,
  handler: (data: K extends keyof HamurDevEvents ? HamurDevEvents[K] : unknown) => void,
): () => void
function sendDevEvent<K extends string>(
  event: K,
  data: K extends keyof HamurDevEvents ? HamurDevEvents[K] : unknown,
): void
```

## Fetching

### `$fetch`, `createFetch`, `FetchError`, `AppFetchOptions`, `FetchContext`, `FetchHook`

An `ofetch`-like client. On the server a URL starting with `/` is answered in process, without a socket. Only a request-bound client forwards the request's `cookie` and `authorization` headers: `useFetch`, which uses `useApp().fetch`, a loader's `ctx.fetch`, and the [`hamur/server`](/api-reference/server) `createFetch({ event })`; the bare `$fetch` does not. In an app with tenants an in-process call is served as the tenant of the request it is made in, with that request's scheme and host, and no header of the call (`host`, `x-forwarded-host`) changes that. A call made by no request, such as a task's, is the base site's, and so is one of the bare `$fetch` under `server.asyncContext: false`, where code of a tenant uses the bound client. A call to an absolute URL goes over the network, where the host decides. In the browser, and for any other URL, it is `fetch`. `createFetch()` with no options always uses `fetch`. Its options, `AppFetchOptions`, hold `baseURL` only; `local`, `event`, `cookies`, `hooks` and `binding` are options of the [`hamur/server`](/api-reference/server) `createFetch`, since a browser has no event, app handler or env. `useFetch`, `useApp().fetch` and a loader's `ctx.fetch` use that one on the server, so the `set-cookie` lines of their in-process calls reach the page response. A call without `baseURL` puts `app.baseURL` before a URL starting with `/` (not `//`), so with `app.baseURL: "/base/"` `$fetch("/api/x")` requests `/base/api/x` in process and in the browser; pass `baseURL: "/"` for a path that already has the base. An absolute URL is unchanged. `createFetch({ baseURL })` sets that default for a client of your own; it is a string or a function read on every call. In the browser a call of `$fetch` or of a `createFetch` client whose method is not `GET` drops the client loader-data cache (`app.data`) when it is sent and when it ends. A response outside 200 to 299 throws a `FetchError` carrying `status`, `statusText`, `data` (the parsed body) and `url`. `$fetch.raw` returns `{ response, data }`. The response is parsed as JSON when its type says so, else as text, unless `responseType` says otherwise.

```ts
const $fetch: $Fetch
function createFetch(options?: AppFetchOptions): $Fetch
interface AppFetchOptions {
  baseURL?: string | (() => string | undefined)
}
class FetchError<T = unknown> extends Error {
  status: number
  statusText: string
  data: T
  url: string
}
```

@include samples/api/app-fetch.ts

### `FetchData`, `RouteInput`, `HamurFetchRoutes`, `FetchCheckedInput`, `FetchInputField`

`FetchData<U, M = "GET">` is the data the server route for URL `U` and method `M` answers, as `$fetch` types it. `U` resolves as the router resolves it: its path (cut at `?` or `#`) is looked up exactly, else in the dynamic routes in the router's order, where at each segment a static segment wins over a mixed one (`:name.xml`), a parameter, an optional one and a catch-all. So `FetchData<"/api/posts/new">` is the static route even when `/api/posts/:id` exists, `/api/posts/1/comments` does not match `/api/posts/:id`, and `/v1/u/a/b` matches `/v1/u/:a/:b` before `/v1/u/**:rest`. On the matched path it takes the route of method `M`, `HEAD` as `GET`, or of any method; a path without that method answers 405 and gives `unknown`, as does a URL no route matches and any URL before `hamur typegen` ran. `hamur typegen` fills `HamurFetchRoutes` in `.hamur/types/server.d.ts`.

`RouteInput<U, M = "GET">` is what that route's `$fetch` call takes as `query` (`GET`, `HEAD`, `OPTIONS`, and a `raw` handler, which every `method: "*"` route is) or `body` (the other methods): the handler's `input` as it is sent (`StandardSchemaV1.InferInput`, so a key with a default is optional), without the route's parameters. `RouteInput<"/api/posts", "POST">` is `{ title: string }` for a handler whose `input` has `title: string`. It is `unknown` for a handler without `input` and for a URL no route matches. A query field keeps the schema's type (`page: number`), but the query carries strings: a GET schema read through `$fetch` must coerce strings, and the types cannot check that.

`$fetch` checks `body` and `query` against it only when the call names a literal URL without `?` that a route matches, a literal method (or none, which is `GET`; compared without case, `HEAD` as `GET`) and no `baseURL`. Then a wrong or unknown field, a wrong type or a missing required field in the `options` passed fails at the call, and so does a method the matched path does not take (`OPTIONS` excepted, which CORS answers). Every other call is typed as `FetchOptions` and never refused: a URL in a `string` variable, a union or a generic parameter, a URL with a `?`, a method in a `string` variable, options typed `FetchOptions`, a `baseURL` on the call, a `$fetch.create` with a `baseURL`, `method`, `query` or `body` default, and a call with a type argument (`$fetch<Post>(url)`), whose result is `Post`. A generic wrapper that passes an object literal (`<U extends string>(url: U) => $fetch(url, { headers })`) passes a `FetchOptions` variable instead, or calls `$fetch<T>`.

`FetchCheckedInput<U, M, B, R = HamurFetchRoutes>` is the rule above as a type (`R` is the route table, as in `$Fetch<R>`), for code that wraps `$fetch` the way the adapters' `useFetch` does: `{ key, input }` for a call that is checked, `undefined` for one that stays loose, `never` for a refused method. `FetchInputField<I, K, V = I>` is the object holding that `key` with the value type `V`, required unless `I` accepts `{}` or `undefined`.

```ts
type FetchData<U extends string, M extends string = "GET"> = unknown
type RouteInput<U extends string, M extends string = "GET"> = unknown
type FetchCheckedInput<U extends string, M extends string = "GET", B = undefined, R = HamurFetchRoutes> =
  undefined | never | { key: "query" | "body"; input: unknown } // undefined: a loose call; never: a method the matched path does not take; else what the call is checked against
type FetchInputField<I, K extends string, V = I> = { [key in K]?: V } | { [key in K]: V } // optional when I accepts {} or undefined
interface HamurFetchRoutes {
  static?: {
    [url: string]: { [method: string]: { data: unknown; input: unknown; key: "query" | "body"; events: unknown } }
  } // "*": any method
  dynamic?: Array<
    Array<{
      path: string[]
      methods: { [method: string]: { data: unknown; input: unknown; key: "query" | "body"; events: unknown } }
    }>
  > // in the router's order, 500 per chunk
}
```

### `$Fetch`, `FetchOptions`, `FetchResult`, `ResponseType`

```ts
interface $Fetch<R = HamurFetchRoutes> {
  <T>(url: string, options?: FetchOptions): Promise<T> // with a type argument only
  <U extends string, M extends string = "GET", B extends string | undefined = undefined>(
    url: U,
    options?: FetchOptions & { method?: M; baseURL?: B },
  ): Promise<FetchData<U, M>> // body and query checked as RouteInput<U, M> (see above)
  raw<T = unknown>(url: string, options?: FetchOptions): Promise<FetchResult<T>>
  stream<U extends string, M extends string = "GET", B extends string | undefined = undefined>(
    url: U,
    options?: FetchOptions & { method?: M; baseURL?: B },
  ): AsyncIterable<ServerSentEvent> // data typed by the route's events (see $fetch.stream)
  create(defaults?: FetchOptions, options?: { fetch?: $Fetch }): $Fetch // $Fetch<{}>, which checks nothing, when defaults has a baseURL, method, query or body
}
interface FetchContext {
  request: string
  options: FetchOptions & { method: string; headers: Headers }
  response?: Response
  error?: unknown
}
type FetchHook = (ctx: FetchContext) => void | Promise<unknown>
type ResponseType = "json" | "text" | "blob" | "arrayBuffer" | "stream"
interface FetchResult<T> {
  response: Response
  data: T
}
```

A URL that matches a server route is typed by that route once `hamur typegen` ran; any other URL gives `unknown`, so give a type argument (`$fetch<User>(url)`) or narrow the result.

| `FetchOptions`        | Type                                                                                                                                                                      |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `method`              | `string`                                                                                                                                                                  | default `GET`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `query`               | `Record<string, unknown>`                                                                                                                                                 | added to the URL                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `body`                | `unknown`                                                                                                                                                                 | a plain object, array, number or boolean is sent as JSON                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `headers`             | `HeadersInit`                                                                                                                                                             |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `baseURL`             | `string`                                                                                                                                                                  | joined before relative URLs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `responseType`        | `ResponseType`                                                                                                                                                            |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `signal`              | `AbortSignal`                                                                                                                                                             |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `timeout`             | `number`                                                                                                                                                                  | milliseconds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `maxBytes`            | `number`                                                                                                                                                                  | bytes of the answer's body to read, an error status's body included. A `Content-Length` above it throws before a byte is read; a body that passes it while it is read throws `HAMUR_E3076` and is cancelled, and for `responseType: "stream"` the stream errors at that point. Default no limit                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `retry`               | `number`                                                                                                                                                                  | times to retry when the request cannot be completed or the answer's status is in `retryStatusCodes`; default 1 for `GET`, else 0. An abort, a timeout and a `ReadableStream` body are never retried                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `retryDelay`          | `number \| (ctx: FetchContext) => number`                                                                                                                                 | milliseconds to wait before a new attempt, default 0; an answer's `Retry-After` (seconds or an HTTP date) of at most 60 s replaces it, and a longer one is not retried                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `retryStatusCodes`    | `number[]`                                                                                                                                                                | default `[408, 409, 425, 429, 500, 502, 503, 504]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `onRequest`           | `FetchHook \| FetchHook[]`                                                                                                                                                | runs before the request is built; may change `ctx.options` (headers, query, body, method) and `ctx.request`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `onRequestError`      | `FetchHook \| FetchHook[]`                                                                                                                                                | the call threw (`ctx.error`); runs before a retry or the rethrow                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `onResponse`          | `FetchHook \| FetchHook[]`                                                                                                                                                | the answer arrived (`ctx.response`, body not read)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `onResponseError`     | `FetchHook \| FetchHook[]`                                                                                                                                                | the status is outside 200 to 299; `ctx.error` is the `FetchError`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `ignoreResponseError` | `boolean`                                                                                                                                                                 | return the parsed body of an error status instead of throwing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `parseResponse`       | `(text: string) => unknown`                                                                                                                                               | replaces `JSON.parse` for `responseType: "json"`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `serverCache`         | `false \| { maxAge?: number; swr?: boolean; staleMaxAge?: number; profile?: string; tags?: string[]; maxResolveTime?: number; staleIfError?: number; varies?: string[] }` | server only, ignored in the browser: a `GET` or `HEAD` answer that is 2xx (not 206), without `set-cookie`, `no-store`, `no-cache` or `private`, is kept in the `cache:functions` mount (`cache` when it is not mounted), keyed by method, final URL (an in-process one on the request's origin) and the `varies` headers of the call, up to the entry cap of `server.cache.defaults.maxEntrySize` (a larger answer is sent live and not stored); the call forwards no visitor `cookie` or `authorization`, one it sets itself must be in `varies`, and a `fetch:request` hook that changes the request throws. `maxAge` may come from `profile` or `server.cache.defaults`. See [Fetch cache](/api-reference/storage-details#fetch-cache) |

A hook that throws rejects the call with its error and is not retried. `ctx.options.headers` is a copy for each call, so a hook's change never reaches the options object you passed or another call. `$fetch.create(defaults, { fetch? })` returns a `$Fetch` whose calls merge `defaults` under their own options: the call's option wins, `headers` merge by name, `query` by key, and hook arrays concatenate with the defaults' hooks first. `defaults` is copied when `create` is called. `fetch` is the client to build on, default the one `create` is called on; the result has `create` too, and keeps the typed routes of `$fetch`. On the server, the `fetch:request` and `fetch:response` [server hooks](/api-reference/server) run for the global `$fetch`, a loader's `ctx.fetch` and `useFetch`.

### `$fetch.stream`, `ServerSentEvent`

Reads a server-sent event stream as an async iterable: `for await (const e of $fetch.stream("/api/ticks"))`. Each item is `{ data, text, event, id }`: `text` is the event's data lines joined with `\n`, `data` is `JSON.parse(text)`, or `text` itself when it is not JSON, `event` is `"message"` when the event named none, and `id` is the last `id:` the stream sent, kept across events and reconnects (`undefined` before any, or after an empty `id:`). With a literal URL that a `defineHandler` route with `events` matches, `data` has the type of `events` once `hamur typegen` ran; any other call gives `unknown`.

The request takes the options of `$fetch` (method, headers, query, body, `onRequest` and the other interceptors, the `fetch:` server hooks) and sends `accept: text/event-stream`. A status outside 2xx throws the `FetchError` `$fetch` throws, with the parsed body as `data`; `204` ends the loop; any other content type throws `TypeError: $fetch.stream expected text/event-stream from /api/ticks, got application/json` (the URL as given, the media type without parameters, `no content type` when the answer had none). The body is parsed as the SSE format says: CR LF, LF and CR line ends, lines split across chunks, several `data:` lines, a leading BOM, comments such as `: ping` skipped, `retry:` taken only as digits.

`event: end` ends the loop, which is how the generator form of `createEventStream` and a streamed handler end. `event: error` throws its data as a `HamurError`. A body that ends without `event: end`, or breaks after its first byte, is opened again after the last `retry:` the server sent (default 3000 ms) with `Last-Event-ID` set to the last id, as `EventSource` does; a reconnect answered outside 2xx throws. `break` (or the iterator's `return()`) cancels the body and aborts the request; `options.signal` aborting rejects the pending step with its reason and cancels the body. On the server the request goes through the in-process `$fetch`.

```ts
interface ServerSentEvent<T = unknown> {
  data: T
  text: string
  event: string
  id: string | undefined
}
```

@include samples/api/app-fetch-stream.ts

### `connectWebSocket`, `WebSocketClient`, `WebSocketClientOptions`, `HamurWebSocketRoutes`

The guide is [Realtime](/realtime#from-a-page-connectwebsocket).

Opens a socket to a `websocket` route of the app ([WebSockets](/server#websockets)) from the browser. The URL is `app.baseURL` joined with `path` on the page's host, `wss:` on an `https:` page and `ws:` otherwise. On the server it throws `Error: connectWebSocket runs in the browser only`. After a close the page did not ask for it connects again, after 500 ms doubling to 30 s with ±20 % jitter, and at once on the window's `online` event; `reconnect: false` stays closed. `close()` closes for good: no reconnect follows, and its timer and `online` listener are removed. `send` while the socket is not open queues the frame until the next `open`; once no reconnect can follow, it drops it. `status` is `"closed"` while a reconnect waits. On `pagehide` every open or connecting client closes the socket with `close(1000, "pagehide")`, the code a browser allows a page, and calls its `close` listeners with `1001` and `"pagehide"`: no reconnect timer starts and the backoff does not step. On `pageshow` with `persisted` set it opens again at once and sends the queued frames, so the page can enter the browser's back/forward cache. `on(event, cb)` returns the function that removes `cb`.

On a route whose `websocket` object literal sets `schema`, the client sends `JSON.stringify(data)` and hands `message` callbacks the parsed value; on any other route it sends and receives strings and `ArrayBuffer`s as the browser does. The build reads `schema` from the literal: a `websocket` it cannot read (a variable, a spread in the literal) is a plain socket to the client and to its types, and the build warns `websocket of /ws (server/chat.ts#chat) is not an object literal the build can read; connectWebSocket treats it as raw frames: write schema in the literal`. A frame that is not JSON on a JSON route is dropped with a warning.

`hamur typegen` writes `HamurWebSocketRoutes` into `.hamur/types/websocket.d.ts` when the app has a socket route: each route's path to `{ message, send }`, `message` what the client sends (the input of `schema.message`) and `send` what it receives (what `peer.send` takes). A path matches as a typed `$fetch` URL does. Then `send` takes that type, `message` callbacks get it, and a literal path no socket route matches fails to compile; a path in a `string` variable is not checked.

```ts
function connectWebSocket<P extends string>(path: P, options?: WebSocketClientOptions): WebSocketClient<P>
interface WebSocketClientOptions {
  protocols?: string | string[]
  reconnect?: boolean
} // reconnect: default true
interface WebSocketClient<P extends string = string> {
  readonly status: "connecting" | "open" | "closed"
  send(data: SendOf<P>): void // HamurWebSocketRoutes' message, else string | BufferSource | Blob
  close(code?: number, reason?: string): void
  on(event: "open", cb: () => void): () => void
  on(event: "message", cb: (data: MessageOf<P>) => void): () => void // HamurWebSocketRoutes' send, else string | ArrayBuffer
  on(event: "close", cb: (code: number, reason: string) => void): () => void
}
interface HamurWebSocketRoutes {
  static?: { [url: string]: { message: unknown; send: unknown } }
  dynamic?: Array<Array<{ path: string[]; entry: { message: unknown; send: unknown } }>> // in the router's order, 500 per chunk
}
```

### `syncedState`, `SyncedState`, `SyncedStateOptions`

The guide, with `server.syncedState` and its limits, is [Realtime](/realtime#synced-state).

The client of `server.syncedState` ([Synced state](/realtime#synced-state)): `syncedState(key, initial, { room? })` is the value of `key` in `room` (default `"default"`), shared by every page that uses the same room and key. A page keeps one socket, under `app.baseURL`, for every key; the first `subscribe` of any key opens it and it closes when the last key has no holder and nothing waits to be sent. `get()` is `initial` until the server sends a value or `set` is called. `set(value)` changes the local value and tells the subscribers at once, then sends the value; while the socket is not open it is sent after the next `open`. The server answers every subscriber with `val`, the writer included, so concurrent writers end on the value the server stored last. A key's first `subscribe` sends `sub` and its last `unsubscribe` sends `unsub`. After a drop the socket reconnects after 1 s, doubling to 30 s, and at once on the window's `online` event; each reconnect sends `sub` again for every key that has a holder. An `err` for a key is that key's `error` (a `HamurError` with the server's status and message) until its next `val`, and the socket stays open; an `err` without a known key is logged as a warning. `connected` is `true` while the socket is open; neither `connected` nor `error` notifies `subscribe`. On the server, where the browser has no `WebSocket`, and while `server.syncedState` is off, `get()` is `initial`, `set` does nothing, `subscribe` returns a no-op function and no socket opens. The socket goes to `server.syncedState.path` (default `/_hamur/synced`), which the build hands to the client; while `server.syncedState` is off the client opens nothing, `get()` stays `initial`, and one warning says `[hamur] syncedState needs server.syncedState: get() stays initial and nothing is sent`. The adapters wrap it as [`useSyncedState`](/api-reference/adapters#usesyncedstate).

```ts
function syncedState<T>(key: string, initial: T, options?: SyncedStateOptions): SyncedState<T>
interface SyncedStateOptions {
  room?: string
} // default "default"
interface SyncedState<T> {
  get(): T
  set(value: T): void
  subscribe(callback: (value: T) => void): () => void
  readonly connected: boolean
  readonly error: HamurError | undefined
}
```

### `$graphql`, `TypedDocument`

Runs one of the app's operations from `app/graphql/**/*.graphql`. Import the operation from `#hamur/graphql-operations`, which exports one `TypedDocument` per operation, named after it: its `documentId`, `operationName` and `kind`, never its text. `$graphql` sends `{ documentId, variables }` to the GraphQL endpoint (`server.graphql.path` under `app.baseURL`) through `$fetch`, so during SSR it is answered in process. It sends `POST` unless `method: "GET"` is given, which only a query may use. It returns the body of any GraphQL response, whatever its status, and throws a `FetchError` only when the response is not one. `Data` and `Variables` come from typegen; the variables argument is required when the operation has a required variable.

```ts
function $graphql<Data, Variables>(
  document: TypedDocument<Data, Variables>,
  variables?: Variables,
  options?: GraphQLRequestOptions,
): Promise<GraphQLResponse<Data>>
interface TypedDocument<Data, Variables> {
  readonly documentId: string
  readonly operationName: string
  readonly kind: "query" | "mutation" | "subscription"
}
```

```ts
import { $graphql } from "hamur/app"
import { PostPage } from "#hamur/graphql-operations"

const { data, errors } = await $graphql(PostPage, { id: "1" })
```

### `GraphQLResponse`, `GraphQLResponseError`, `GraphQLRequestOptions`

```ts
interface GraphQLResponse<Data> {
  data?: Data | null
  errors?: GraphQLResponseError[]
  extensions?: Record<string, unknown>
}
interface GraphQLResponseError {
  message: string
  locations?: Array<{ line: number; column: number }>
  path?: Array<string | number>
  extensions?: Record<string, unknown>
}
interface GraphQLRequestOptions {
  method?: "GET" | "POST"
  headers?: HeadersInit
  signal?: AbortSignal
}
```

## Async data

### `clearAsyncData`

`clearAsyncData(app, key?)` resets entries of an app context, one key, a list, or all, to `idle` with `default()`, aborting their runs; an entry no one subscribes to is deleted.

```ts
function clearAsyncData(app: { asyncData: AsyncData }, key?: string | string[]): void
function clearAsyncData(app: { asyncData: AsyncData }, fn: HandlerReference, input?: unknown): void
```

### `AsyncData`, `AsyncDataEntry`, `AsyncDataOptions`, `AsyncDataStatus`, `PickFrom`

`AsyncDataStatus` is `"idle" | "pending" | "success" | "error" | "redirect"`. An `AsyncDataEntry<T>` is a snapshot: `data`, `error`, `status`, `redirect` and `promise`, which resolves when the run ends and never rejects. A handler that throws `redirect()` leaves `data` as it was and `error` undefined, and the entry holds `status: "redirect"` and `redirect: { to, status }`. In a production build the error an entry holds, and the one the server HTML and the payload show, is a `createError` you threw, kept whole; any other error becomes a masked 500 `Internal Server Error` (or its own HTTP status with that status's text) with no `data`, and the original is logged on the server. `AsyncDataOptions<T, R>` has `server` (`false`: the browser runs the handler), `lazy`, `default`, `transform`, `immediate` (`false`: a new entry stays `idle` until `refresh`) and `dedupe` (`"cancel"`, the default, or `"defer"`: a `refresh` while a run is pending returns its promise) and `pick` (top-level keys of an object result to keep, applied after `transform`; a result that is not a plain object is stored as is). `PickFrom<T, K>` is the type of a picked result, `Pick<T, K>`, and `T` when no key is picked. The handler is called with a `ReadContext`, `{ signal, runtimeConfig }`: `signal` is an `AbortSignal` aborted when the run is superseded, cleared or purged, and `runtimeConfig` is what `useRuntimeConfig()` returns.

| `AsyncData` method                                         |                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fetch(key, handler, options?)`                            | returns the entry, starting the handler if the key is new; with `cached` in the options (a component's first call), a value is stored as `success` without running the handler and `undefined` runs a finished entry again. Subscribers hear of these changes in a microtask |
| `hydrating`                                                | `true` from restoring the server's entries until `app:mounted`                                                                                                                                                                                                               |
| `runtimeConfig()`                                          | the `runtimeConfig` each handler gets; `createAppContext` sets it to the one of the app                                                                                                                                                                                      |
| `endHydration()`                                           | ends hydration just before `app:mounted`: sets `hydrating` to `false` and starts the runs of the `server: false` entries first called while hydrating, which stayed `idle` so the first render matched the server's                                                          |
| `prime(entries)`                                           | stores the data of a payload file the navigator read: an entry a mounted component uses stays, and until `endHydration()` a component's first call of a stored one does not run its handler                                                                                  |
| `renewPrimed()`                                            | runs the handler of each entry that a component still uses and whose data is the build's, from `prime` or a prerendered page; the navigator calls it when a page it did not read from a payload file is on screen                                                            |
| `hasDeferred()`                                            | whether a `server: false` entry was called and left `idle` for the browser; the server then writes `$deferred: true` into the page data                                                                                                                                      |
| `get(key)`, `has(key)`, `isLazy(key)`                      | read                                                                                                                                                                                                                                                                         |
| `refresh(key, handler?)`                                   | run again, with `handler` replacing the stored one when given; resolves when the new run ends                                                                                                                                                                                |
| `clear(key?)`                                              | reset entries to `idle`                                                                                                                                                                                                                                                      |
| `setData(key, data)`                                       | replaces `data` of the entry and notifies its subscribers, leaving `status` and `error`; a key with no entry does nothing                                                                                                                                                    |
| `page`, `offer(key, value)`, `follows(key)`, `cachedByApp` | how an entry takes the value a [read](#reads) of the page has, except the keys in `cachedByApp`, which a component reads through its own `getCachedData`; the navigator and the adapters use them                                                                            |
| `onRefresh(key, hook)`, `refreshHook(key)`, `hookedKeys()` | what `router.refresh(key)` runs: an adapter registers a hook per mounted `useAsyncData` key; `onRefresh` returns the unregister function                                                                                                                                     |
| `subscribe(key, listener)`                                 | returns an unsubscribe function; in the browser an entry is deleted a microtask after its last subscriber left, unless one came back or the app is hydrating                                                                                                                 |
| `settled()`                                                | resolves when no entry is pending                                                                                                                                                                                                                                            |
| `neverHydrated(key, inside)`                               | an adapter tells the server store whether a call of `key` runs under a `"never"` lazy component; in dev, a key called from both places logs once and stays                                                                                                                   |
| `dump()`                                                   | what the server writes into the page, `{ data, live: true }` for a live handler's entry; a key called only under a `"never"` component is left out                                                                                                                           |

### `LiveQuery`

The guide is [Realtime](/realtime#live-handlers).

What a call of a [live handler](/handlers#live-handlers), `defineHandler({ live: true })`, returns. Every call with the same handler and input returns the same one and shares one `GET <baseURL>_hamur/fn/<id>` request, which opens at the first `subscribe` or `then` and closes a microtask after the last subscriber left and no `then` waits.

```ts
interface LiveQuery<T> extends PromiseLike<T> {
  // then() resolves with the first value, or current once there is one
  readonly current: T | undefined // the last value; kept after the stream ends
  readonly connected: boolean
  readonly error: HamurError | undefined // the last error the server sent; a later value clears it
  subscribe(callback: (value: T) => void): () => void // each later value; current is not replayed
  reconnect(): void // resets the backoff, forgets the last failure or end, and opens at once
}
```

A dropped connection reconnects after 1 s, doubling to 30 s, and at once on the window's `online` event; the generator starts again, so its first value replaces `current`. `event: end` sets `connected` to `false` and does not reconnect. An `event: error` (or an error answer) sets `error`: a status below 500 stops, a 5xx reconnects with the same backoff. `then` rejects with an error that comes before any value, and with a 500 `The live handler ended before its first value` when the stream ends without one. On the server the call runs the generator in process, takes its first value and calls `return()`; `subscribe` hears that value once. `useAsyncData(fn, input)` reads a live handler as any handler, and the entry follows each later value.

## Head

### `Head`, `HeadEntry`

The head manager that `useHead` pushes into. `push(input, { layer, server }?)` adds an entry and returns `{ patch(input), dispose() }`. `render()` returns the server HTML parts. With `document`, `apply()` brings the real document in line with the entries; without it, `apply` has nothing to change. The first `apply()`, and the first after `holdApply`'s `release()`, reads the tags marked `data-hamur-head` in the document; every later one compares the tags with the ones it wrote last and changes only those that differ, and writes again a tag whose element is no longer in the document. An attribute another script changed on a tag Hamur wrote stays.

```ts
interface Head {
  push(input: HeadInput, options?: HeadPushOptions): HeadEntry
  render(): HeadRender
  apply(): void
}
interface HeadPushOptions {
  layer?: HeadLayer
  server?: boolean
}
type HeadLayer = "base" | "config" | "files" | "plugin" | "route" | "component"
```

Entries resolve in layer order, then push order within a layer, later winning for the same key, so an entry's place does not depend on when it was pushed. In order, lowest first: `"base"` (the site defaults and the error page's title), `"config"` (`app.head`), `"files"` (the metadata files), `"plugin"` (entries an app plugin pushes), `"route"` (the `head` of each matched route's load file) and `"component"`, the default (`useHead`, `useSeoMeta`). `{ bottom: true }` is gone: use `{ layer: "base" }`.

### `HeadInput`

The input of `useHead` and `Head.push`. Entries merge: the later one wins for the same key, and `htmlAttrs` and `bodyAttrs` merge per attribute. A meta tag whose `name` or `property` is an arrayable key (`og:*`, `article:*`, `book:*`, `profile:*`, `author:*`, `theme-color`, `google-site-verification`, `twitter:image`, `twitter:image:*`) may repeat within one entry, and a later entry replaces the whole group. See [Head](/head) for the key rules.

| Key                      | Type                                                                                                                                                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`                  | `string`                                                                                                                                                                                                             |
| `titleTemplate`          | `string \| ((title?: string) => string)`                                                                                                                                                                             |
| `templateParams`         | `Record<string, string \| Record<string, string>>`                                                                                                                                                                   |
| `base`                   | `{ href?: string; target?: string }`                                                                                                                                                                                 |
| `meta`                   | `Array<Record<string, string> & { key?: string; tagPriority?: TagPriority }>`                                                                                                                                        |
| `link`                   | `Array<Record<string, string> & { key?: string; tagPosition?: TagPosition; tagPriority?: TagPriority }>`                                                                                                             |
| `script`                 | `Array<Record<string, string> & { innerHTML?: string; key?: string; tagPosition?: TagPosition; tagPriority?: TagPriority }>`, or with `innerHTML: () => void` and only `id`, `type`, `nonce` and `data-*` attributes |
| `style`                  | `Array<{ innerHTML: string; media?: string; key?: string; tagPosition?: TagPosition; tagPriority?: TagPriority }>`                                                                                                   |
| `noscript`               | `Array<{ innerHTML: string; key?: string; tagPosition?: TagPosition; tagPriority?: TagPriority }>`                                                                                                                   |
| `jsonLd`                 | `JsonLdThing \| JsonLdGraph \| Array<JsonLdThing \| JsonLdGraph>`                                                                                                                                                    |
| `htmlAttrs`, `bodyAttrs` | `Record<string, string>`                                                                                                                                                                                             |
| `hydrationSafe`          | `string[]`                                                                                                                                                                                                           |

A script whose `innerHTML` is a function is a pre-hydration script (no theme flash): the server writes `(<source>)()`, the function's source called with no argument, with the request's nonce or its hash in a hash policy, and marks the tag `data-hamur-head="s"`; the browser keeps the tag that ran and never writes one of its own. The function runs alone before the entry, so it may read only its own variables and the page's globals; in `hamur dev` a function that reads a variable from its closure fails the render with `head script innerHTML reads "theme" from its closure; it runs as a standalone script before hydration`. A script-free page (`scripts: false`) has the script too. `hydrationSafe` lists names of `htmlAttrs` and `bodyAttrs` (any case) the browser keeps as such a script set them: the first `apply()` does not write a listed name the server wrote, and a later one writes it only when the entry's value changed.

`key`, `tagPosition` and `tagPriority` are options and are never written as attributes. After charset, viewport and `base`, tags are sorted by `tagPriority` (`"critical"`, `"high"`, unset, `"low"`), then by weight (`http-equiv` meta, `title`, `preconnect`, async scripts, `@import` styles, classic scripts, stylesheets and styles, `preload` and `modulepreload`, `defer` and module scripts, `prefetch`, then everything else), then in the order written. Hamur's own asset links and the adapter's head stay after them.

`templateParams` merge across entries per key (a later `site` object merges per sub-key). `%name` and `%name.sub` in `title`, `titleTemplate` (a string) and every meta `content` are replaced; `%s` stays the title. `%separator` defaults to `|`, a repeated separator collapses to one and one at either end is removed. `%site.name`, `%site.url` and `%site.description` default to the site config and `templateParams.site` overrides them per key. An unset param, or an object named without `.sub`, stays as written. A string `titleTemplate` with no title renders when it used a param: `titleTemplate: "%s %separator %site.name"` gives `Hamur`.

### `PageScript`

What `import copy from "./copy.ts?script"` gives, an entry of `HeadInput`'s `script`: `{ type: "module"; src: string; "data-hamur-script": ""; integrity?: string; crossorigin?: "anonymous" | "use-credentials" }`. `src` is the URL of the built file, `integrity` its digest when `build.sri` is set (not in `hamur dev`), and `crossorigin` is `app.crossOrigin`. `key` and `tagPriority` go beside it: `{ ...copy, tagPriority: "high" }`. The tag is always in `<head>` and `tagPosition` is ignored, since a module runs after the HTML was parsed wherever its tag is. A page the client hydrates has a `modulepreload` with the same `data-hamur-script` in the tag's place, and the tag is added after hydration. The default export of the file runs once for every page shown and may return a cleanup: [A script of your own](/head#a-script-of-your-own). See also [Import queries](/directory-structure#import-queries-raw-url-and-inline).

### `HeadPushOptions`

The options of `Head.push`: `layer` (see `Head`) and `server`. A `server` entry is what `useServerHead` pushes: `render()` writes its tags with `data-hamur-head="s"` and does not use its `title` or `titleTemplate`; `apply()` leaves it out and removes an element so marked only when a tag it writes takes the same slot; and an `htmlAttrs` or `bodyAttrs` name only server entries set is not listed in `data-hamur-head-attrs`, so the browser keeps it.

### `HeadSafeInput`

The input of `useHeadSafe`: `title`, `titleTemplate` (a string), `meta` (`name`, `property`, `content`, `media`), `link` (`rel`, `href`, `hreflang`, `media`, `sizes`, `type`, `title`), `script` (`type` `"application/json" | "application/ld+json"`, `innerHTML`), `jsonLd`, `htmlAttrs` (`class`, `lang`, `dir`) and `bodyAttrs` (`class`), with `tagPosition` and `tagPriority` on tags (no `key`). Typed code cannot write a field `useHeadSafe` drops; the input is still checked at run time.

### `HeadLayer`

`"base" | "config" | "files" | "plugin" | "route" | "component"`, the `layer` option of `Head.push`, lowest first; see `Head`.

### `TagPosition`, `TagPriority`

`TagPosition` is `"head"` (the default), `"bodyOpen"` or `"bodyClose"`: a `bodyOpen` tag is written first in `<body>` and a `bodyClose` tag last, after the payload and entry scripts. `TagPriority` is `"critical" | "high" | "low"`: tags are written `critical`, `high`, unset, `low`, in insertion order within one, after the fixed start of `<head>` (charset, viewport, `base`, the CSP meta, the `csp-nonce` meta, the import map) and the title. `noscript` writes its `innerHTML` as given except that `</noscript` becomes `&lt;/noscript`; it takes no nonce. `base` writes one `<base>` per document, the last entry's, after the viewport meta and before the CSP meta and the import map; it moves every relative URL of the document, Hamur's chunk URLs included. `innerHTML` is the one body name of `script`, `style` and `noscript`; there is no `textContent`.

### `JsonLdThing`

One JSON-LD object of `jsonLd`: `{ "@context"?: string; "@type": string | string[]; "@id"?: string; [key: string]: unknown }`. Each object becomes one `<script type="application/ld+json">` in the head, its text escaped so no value can close the element, and it takes the request's CSP nonce. Without `@context` the object gets `"@context": "https://schema.org"` as its first key. Objects with the same `@id` keep one tag, the later entry's object at the first one's position; an object without `@id` is never merged. A value `JSON.stringify` refuses throws its `TypeError` when the head renders.

### `JsonLdGraph`

A graph for `jsonLd`: `{ "@context"?: string; "@graph": JsonLdThing[] }`. It becomes one `<script type="application/ld+json">` like a `JsonLdThing`, with `"@context": "https://schema.org"` first when it has none. It has no `@id`, so a graph is never merged with another.

### `HeadRender`, `HeadTag`, `HeadDocument`, `HeadElement`

`render()` returns a `HeadRender`: `htmlAttrs` and `bodyAttrs` as attribute text, each ending in `data-hamur-head-attrs="<names>"` (the attribute names written, lower-case, sorted, joined by `,`) when it holds any, so the first `apply()` in the browser owns them and removes the marker, and `head`, a list of tags as HTML. Every tag Hamur writes carries the attribute `data-hamur-head` (`HEAD_MARK` of `hamur/adapter`), so the browser can find and replace them. `render()` also returns `bodyOpen` and `bodyClose`, the tags of those positions as HTML, which the document writes at the start and the end of `<body>` (the `bodyPrepend` and `bodyAppend` parts of `render:html`). `HeadTag` is `{ tag: "meta" | "link" | "base" | "script" | "style" | "noscript"; attrs; innerHTML?; position?; priority?; server?; prehydrate? }`, `prehydrate` holding the function of a function `innerHTML`. `HeadDocument.body` needs `prepend`, `append` and `querySelectorAll` beside `head`'s `append` and `querySelectorAll`. `HeadElement.isConnected` is read when present, so a test double may leave it out. `HeadDocument` and `HeadElement` are the small part of the DOM that `apply()` needs, so it can run against a `document` or a test double.

### `SeoMetaInput`, `OgImage`

The flat keys of `useSeoMeta`. `SeoMetaInput` has `title`, `titleTemplate`, `description`, `robots`, `author`, `keywords`, `themeColor`, `colorScheme`, `og*` (`ogTitle`, `ogDescription`, `ogImage`, `ogUrl`, `ogType`, `ogSiteName`, `ogLocale`), `twitter*` (`twitterCard`, `twitterTitle`, `twitterDescription`, `twitterImage`, `twitterSite`, `twitterCreator`), the verification keys `googleSiteVerification`, `yandexVerification` and `bingVerification`, the `appleMobileWebApp*` keys (`appleMobileWebAppCapable`, `appleMobileWebAppTitle`, `appleMobileWebAppStatusBarStyle`) and the app link keys `alIosUrl`, `alIosAppStoreId`, `alIosAppName`, `alAndroidUrl`, `alAndroidPackage` and `alAndroidAppName`.

| Key                                                    | Type                                                                                             | Tag                                                                                                                                                                                                                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `themeColor`                                           | `string \| Array<{ media: string; color: string }>`                                              | `<meta name="theme-color" content media>`, one per entry                                                                                                                                                                                                       |
| `colorScheme`                                          | `"normal" \| "light" \| "dark" \| "light dark" \| "dark light" \| "only light" \| (string & {})` | `<meta name="color-scheme">`                                                                                                                                                                                                                                   |
| `ogImage`                                              | `string \| OgImage \| OgImage[]`                                                                 | per image: `og:image`, `og:image:secure_url`, `og:image:type`, `og:image:width`, `og:image:height`, `og:image:alt`; a later entry that sets `og:image` replaces the whole group, and the Open Graph image file of the page (see Head) is such an earlier entry |
| `twitterImage`                                         | `string \| { url: string; alt?: string }`                                                        | `twitter:image`, `twitter:image:alt`                                                                                                                                                                                                                           |
| `googleSiteVerification`                               | `string \| string[]`                                                                             | `<meta name="google-site-verification">`, one per value                                                                                                                                                                                                        |
| `yandexVerification`                                   | `string`                                                                                         | `<meta name="yandex-verification">`                                                                                                                                                                                                                            |
| `bingVerification`                                     | `string`                                                                                         | `<meta name="msvalidate.01">`                                                                                                                                                                                                                                  |
| `appleMobileWebAppCapable`                             | `boolean`                                                                                        | `<meta name="apple-mobile-web-app-capable" content="yes">` (`"no"` for `false`)                                                                                                                                                                                |
| `appleMobileWebAppTitle`                               | `string`                                                                                         | `<meta name="apple-mobile-web-app-title">`                                                                                                                                                                                                                     |
| `appleMobileWebAppStatusBarStyle`                      | `"default" \| "black" \| "black-translucent"`                                                    | `<meta name="apple-mobile-web-app-status-bar-style">`                                                                                                                                                                                                          |
| `alIosUrl`, `alIosAppStoreId`, `alIosAppName`          | `string`                                                                                         | `<meta property="al:ios:url">`, `al:ios:app_store_id`, `al:ios:app_name`                                                                                                                                                                                       |
| `alAndroidUrl`, `alAndroidPackage`, `alAndroidAppName` | `string`                                                                                         | `<meta property="al:android:url">`, `al:android:package`, `al:android:app_name`                                                                                                                                                                                |

`OgImage` is `{ url: string; secureUrl?: string; type?: string; width?: number; height?: number; alt?: string }`.

### `injectScript`

`injectScript(attributes: Record<string, string | true>): HTMLScriptElement`, browser only: creates a `<script>`, writes each attribute in order (`true` as an empty value), sets `.nonce` from the page's `<meta property="csp-nonce">` (a `nonce` in `attributes` is not written), appends it to `document.head` and returns it. Each value goes through `trustedAttribute`, so under `server.csp` with `trustedTypes` the `src` is a `TrustedScriptURL` and an `on*` handler a `TrustedScript` of the `hamur` policy. A script added any other way fails under that policy, or without the nonce under a nonce-based `script-src`; `@hamur/scripts` adds every tag through it.

```ts
import { injectScript } from "hamur/app"

const script = injectScript({ src: "https://cdn.example.com/widget.js", async: true, crossorigin: "anonymous" })
script.addEventListener("load", () => console.log("widget ready"))
```

## Server-only and client-only code

### `serverOnly`, `clientOnly`, `isomorphic`

`serverOnly(fn)` returns `fn` on the server; in the browser the build rewrites the call to a function that throws `HAMUR_E3055 serverOnly() function called in the browser`. `clientOnly(fn)` is the mirror: it throws `HAMUR_E3055 clientOnly() function called on the server` on the server. `isomorphic({ server, client })` is the `server` value on the server and the `client` value in the browser, written as an object literal so the build keeps only one of the two. After the rewrite, every import that nothing references any more is removed, so `db` in `serverOnly(() => db.query())` is not in the client bundle. A call the build did not see (a call from a package, an `isomorphic` argument that is not an object literal) does the same at run time and keeps its imports.

```ts
function serverOnly<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R
function clientOnly<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R
function isomorphic<T>(implementations: { server: T; client: T }): T
```

@include samples/api/app-sides.ts

The build rewrites calls in the files of your app and of its layers, imported from `hamur/app`, under their own name, renamed or through `import * as`. A module that exports a helper of `hamur/app` again fails the build: import it from `hamur/app` where you call it.

### Import guards, `hamur/server-only`, `hamur/client-only`

The client build fails, naming the file, the reason and the chain of imports that reached it (`<file> is server-only (<reason>) and cannot be imported from client code: app/pages/index.ts → app/utils/a.ts → <file>`), for a `.server` or `.server.<ext>` file (the suffix that marks a module server-only), any file under `serverDir` (a handler reaches the client only as a stub through `#server`, and the message then adds `client code reaches a handler through "#server"`), any file in a folder named `server` or `.server` below `srcDir` or `shared/`, `hamur/server`, a `node:` or `bun:` specifier, a module that imports `hamur/server-only` or `server-only`, and a specifier matched by `build.importProtection.client.deny`. The server build fails for a module that imports `hamur/client-only` or `client-only` and for `build.importProtection.server.deny`, and turns every `*.client.<ext>` module into a module with the same exports, all `undefined`. A match of a `deny` list reads `<file> is refused by importProtection.server.deny and cannot be imported from server code: <chain>`, or `importProtection.client.deny` and `client code`. `hamur dev` shows the same message in the overlay. The markers need no package: both names resolve to an empty module on their own side.

## The app context and plugins

### `AppContext`, `AppContextBase`, `AppConfigs`

The object that plugins and hooks receive: one per request on the server, one per page load in the browser. Apps get it from `useApp()` or a plugin; adapters and tests make one with `createAppContext` of [`hamur/adapter`](/api-reference/adapter).

`AppContext` is `AppContextBase & HamurAppProvides`; `AppContextBase` has these fields.

| `AppContextBase` field |                                                                                                                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `state`                | the `State` store                                                                                                                                                           |
| `asyncData`            | the `AsyncData` store                                                                                                                                                       |
| `hooks`                | the app hooks, see `AppHooks`                                                                                                                                               |
| `config`               | `{ public, runtimeApp? }`: the public runtime config, and the base URL and assets directory that `runtimeConfigOf` returns as `app`                                         |
| `head`                 | the `Head` manager                                                                                                                                                          |
| `cookies`              | the request's or the browser's cookies                                                                                                                                      |
| `fetch`                | on the server, a `$fetch` bound to the request: a URL starting with `/` carries its `cookie` and `authorization`; absent in the browser. Every adapter's `useFetch` uses it |
| `error`                | the browser's `ErrorStore`; absent on the server                                                                                                                            |
| `maskError`            | on the server, what a render error becomes before a component or the payload shows it (see `publicError` of `hamur/adapter`); absent in the browser                         |
| `adapter`              | the UI library's app instance, set before the first render: Vue's `App`, `null` in the other adapters                                                                       |
| plugin `provide` keys  | typed from `HamurAppProvides` once typegen ran; a key no plugin provides fails `tsc` (TS2339)                                                                               |

### `ClientRuntimeConfig`, `RuntimeApp`

What `useRuntimeConfig()` of every adapter returns: `public` is the public runtime config with its `env("NAME")` references resolved, typed as `ConfigShape<HamurPublicRuntimeConfig>` (a misspelt key fails `tsc` once `hamur typegen` ran), and `app` is `{ baseURL, buildAssetsDir }` of the config, each with a leading and a trailing slash. It is the same on the server and in the browser, so a component hydrates with what the server rendered, and it never holds a private key.

```ts
interface ClientRuntimeConfig {
  public: ConfigShape<HamurPublicRuntimeConfig>
  app: RuntimeApp
}
interface RuntimeApp {
  baseURL: string
  buildAssetsDir: string
}
```

### `SiteConfig`, `siteConfigOf`

What `useSiteConfig()` of every adapter returns: the `site` of the config as the server resolved it, frozen. The document carries it as `payload.config.site`, so the browser reads what the server rendered. `siteConfigOf(app)` builds it once per app context.

```ts
interface SiteConfig {
  readonly url: string | undefined
  readonly name: string | undefined
  readonly description: string | undefined
  readonly env: string
  readonly indexable: boolean
  readonly canonicalQuery: readonly string[]
  readonly headDefaults: boolean
  readonly tenant: string
}
function siteConfigOf(app: AppContext): SiteConfig
```

`tenant` is the id of the request's tenant (`site.tenants` or the tenant source), `"base"` for the base site, and `""` on the 503 of a tenant source that failed.

`canonicalQuery` and `headDefaults` drive the site defaults of the head: with `headDefaults` (default `true`) every page gets `<link rel="canonical">` and `og:url` (`url` set, and not on an error page: the app error page, a `_not-found` page, a route boundary or `404.html`), `og:site_name` (`name` set), `og:type` `website`, a default `description` (`description` set), the title template `<title> | <name>` (`name` set) and `twitter:card` `summary_large_image` beside an `og:image`. The canonical is `url` + `app.baseURL` + the path, its query reduced to the names in `canonicalQuery`, with a trailing slash only under `app.trailingSlash: "always"`. A page's own `useHead`, `useSeoMeta`, load `head` or `@hamur/i18n` canonical wins. A relative `og:image`, `twitter:image`, `og:url`, `canonical` or `alternate` URL is resolved against `url` + `app.baseURL` whether `headDefaults` is on or not.

### `defineSearchCodec`, `SearchCodec`

Types `app/search.ts`, whose default export replaces the search codec of the app on the server and in the browser. `parse` turns the search of a URL (no leading `?`) into the object the page's `search` schemas validate (or, without a schema, `useRoute().search`); `stringify` writes an object back, for `Link query`, `navigate({ query })` and `searchRetain`. The default codec is flat `URLSearchParams`; a key that the search schema's input JSON Schema types as object, array, number or boolean is written as JSON and parsed back.

```ts
function defineSearchCodec(codec: SearchCodec): SearchCodec
interface SearchCodec {
  parse(search: string): Record<string, unknown>
  stringify(value: Record<string, unknown>): string
}
```

A page module may export `searchRetain: string[]`: those keys, when the page on screen has them, are added to every `Link` and `navigate()` target built from that page or its children, unless the target sets them. For `Link query` and `navigate({ query })` the keys the updater does not set are carried too. A `parse` that throws makes the search invalid (a 400, as a schema failure).

### `definePlugin`, `AppPlugin`, `AppPluginObject`, `AppPluginResult`, `AppProvides`, `ProvidesOf`, `HamurAppProvides`, `HamurPluginNames`

A plugin is a function that receives the app context, or an object whose `setup` receives it. It runs once per request on the server and once per load in the browser, by `order` and `dependsOn` only. A returned `provide` object puts its keys on the app context; a key the context already has is an error.

```ts
function definePlugin<P extends AppProvides = {}>(plugin: AppPlugin<P>): AppPlugin<P>
function definePlugin<P extends AppProvides = {}>(plugin: AppPluginObject<P>): AppPluginObject<P>
type AppPlugin<P extends AppProvides = {}> = (
  app: AppContext,
) => void | AppPluginResult<P> | Promise<void | AppPluginResult<P>>
interface AppPluginObject<P extends AppProvides = {}> {
  name?: string
  order?: number
  parallel?: boolean
  dependsOn?: ([keyof HamurPluginNames] extends [never] ? string : keyof HamurPluginNames)[]
  hooks?: { [K in keyof AppHooks]?: AppHooks[K] }
  setup?(app: AppContext): void | AppPluginResult<P> | Promise<void | AppPluginResult<P>>
}
interface AppPluginResult<P extends AppProvides = AppProvides> {
  provide?: P
}
type AppProvides = Record<string, unknown> & { [K in keyof AppContextBase]?: never }
type ProvidesOf<T> =
  T extends AppPlugin<infer P>
    ? string extends keyof P
      ? {}
      : P
    : T extends AppPluginObject<infer P>
      ? string extends keyof P
        ? {}
        : P
      : {}
interface HamurAppProvides {}
interface HamurPluginNames {}
```

Every plugin module of the side is imported at once. The plugins are sorted by `order` (lower first, default `0`; ties keep the list order: the modules' plugins, then the app's and its layers' in file name order, which is only a tie-break), then each `dependsOn` moves a plugin after the plugins it names. All `hooks` objects are registered in that order before the first `setup`. Then the setups run in that order: a `parallel` one does not block the next, and a `dependsOn` one starts once each named plugin finished; a later plugin sees a parallel plugin's `provide` only through `dependsOn`. Every plugin has finished before `app:created`; the first that throws fails the start at once, no plugin starts after it, and plugins that failed together are thrown as one `AggregateError`. `name` defaults to the file name without `.client`/`.server`. A `dependsOn` name of a plugin that runs only on the other side is skipped. At start, a `dependsOn` name that no plugin has, a cycle, a name two plugins share (two modules' plugins of one file name pass unless one sets `name` or a `dependsOn` names it), and a default export that is neither a function nor an object each throw (see [Modules](/plugins-and-hooks#app-plugins)). Two plugins that provide one key fail naming the later one in plugin order.

`definePlugin` keeps the type of what the plugin provides. Typegen writes `.hamur/types/plugins.d.ts`, which makes `HamurAppProvides` extend `ProvidesOf<typeof plugin>` of each file in `app/plugins/`, so `useApp().track` has the provided function's type and a misspelt key fails `tsc`. A plugin that provides nothing adds nothing, `export default () => {}` included. A plugin that provides a key `AppContextBase` already has (`hooks`, `head`, `state`, ...) fails typegen with a message naming the plugin and the key. Typegen also fills `HamurPluginNames` with the name of each plugin, its `name` literal or else its file name without `.client`/`.server`, so a `dependsOn` name no plugin has fails `tsc`; while it is empty, `dependsOn` takes any string. A file in `app/plugins/` whose name starts with digits and a dot (`01.auth.ts`) fails the scan with [HAMUR_E1247](/errors/HAMUR_E1247). Before typegen ran `HamurAppProvides` is empty, so an app that reads a provided key fails `tsc` until `hamur typegen`, `hamur dev` or `hamur build` has run.

@include samples/plugins/app-plugin.ts

@include samples/plugins/app-plugin-object.ts

@include samples/api/app-plugin-result.ts

### `Transport`, `definePayloadReducer`, `definePayloadReviver`

Custom types for the serializer that writes the payload, payload files and the inputs and answers of handlers. A reduced value travels as `["$P", name, data]`, where `data` is serialized by the same rules.

```ts
type Transport = Record<string, { encode(value: unknown): unknown | false; decode(data: any): unknown }>
function definePayloadReducer(app: AppContext, name: string, reduce: (value: unknown) => unknown): void
function definePayloadReviver(app: AppContext, name: string, revive: (data: any) => unknown): void
```

`app/transport.ts` exports `transport = { Money: { encode, decode } } satisfies Transport`. The build registers it on both sides at load, so it covers every place the serializer runs; the files of the layers merge by key, and a key in two files fails the build with `transport "Money" is defined in app/transport.ts and layers/base/app/transport.ts`. The file is client code: importing a `*.server.ts` file from it fails the client build.

`encode` (and a reducer) runs for every value that is not a primitive, before the built-in types: transport entries first, then plugin reducers in registration order. The first that returns something other than `false` wins. Shared references to one value keep their identity; a reference back to the value inside its own data throws.

The two functions register a type from an app plugin, on the app context of the side that runs it. On the server plugins run only for page renders, so a plugin's type reaches the page payload; a type that must also reach handler calls belongs in `app/transport.ts`. For loader data to keep the type in TypeScript, the plugin augments `HamurTransported` ([`Serialized`](#serialized-jsonserialized-notserializable-hamurtransported)). In the browser a plugin's reviver also revives the first payload: until the plugins ran, its values are placeholders. What the browser sends uses `app/transport.ts` only, and a request carrying a type the server cannot revive answers `400 payload type "Tag" has no reviver on the server; define it in app/transport.ts`.

| Case                                                      | Result                                                                                                                    |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| a name registered twice, or already in `app/transport.ts` | `Error: payload type "Money" is already registered`                                                                       |
| a name not matching `/^[A-Za-z_$][\w$]*$/`                | `TypeError: payload type name "x y" must match /^[A-Za-z_$][\w$]*$/`                                                      |
| `encode` throws                                           | `TypeError: payload type "Money" could not reduce the value at data.price: <message>`                                     |
| `encode` returns a function, a symbol or a class instance | `TypeError: Cannot serialize a function at data.price.<payload Money>.fn`                                                 |
| no reviver for a name in the payload                      | the data is the value; the dev client logs once `[hamur] payload type "Money" has no reviver; the value stays plain data` |

### `useHydration`

Hands a value from the server render to the browser outside `useState`. Called in an app plugin.

```ts
function useHydration<T>(app: AppContext, key: string, get: () => T, set: (value: T) => void): void
```

The server calls `get()` after the render and stores the result in `payload.hydration[key]`, its own field of the payload, so `useState` and `clearState` never see it. In the browser `set(value)` is called while the plugin runs, before the first render, when the key is in the payload. Nothing is called on a client navigation, and a page that is not server-rendered has no value. The value is serialized like the rest of the payload, custom types included; one that cannot be serialized fails the render naming `payload.hydration.<key>`.

| Case                                | Result                                            |
| ----------------------------------- | ------------------------------------------------- |
| a key used twice in one app context | `Error: useHydration key "theme" is already used` |

### `AppHooks`, `Hooks`, `PageHookInfo`, `BeforeNavigateInfo`

The hooks on `app.hooks`, which is a `Hooks<AppHooks>`: `hook(name, fn)` and `hookOnce(name, fn)` register a function and return a function that removes it, `callHook` and `callHookParallel` call the registered functions, and `removeHook(name, fn)` removes one.

| Hook                                     | Called with                                 | When                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app:created`                            | `app`                                       | after every plugin ran                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `app:adapter`                            | `instance`, `app`                           | once per app context, before the first render: `instance` is `app.adapter`, so a Vue app can `instance.use(createPinia())` and an Angular app pushes providers into `instance.providers` (`AngularSetup`); a throw fails the render                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `app:mounted`                            | `app`                                       | in the browser, after the first render                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `page:beforeNavigate`                    | `{ from, to, type }`                        | in the browser, before the guards of a navigation, before `onBeforeNavigate`; it cannot cancel. A `BeforeNavigateInfo`: `type` is the `NavigationType`, `to` `null` for `leave` and a full load                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `page:start`                             | `route`, `info`                             | a page render or a browser navigation begins; in the browser `info` is a `PageHookInfo`: `{ action, startTime }`, where `action` is `"push"`, `"replace"`, `"pop"` or `"refresh"` and `startTime` the `performance.now()` the navigation started at; `refresh: true` is also set for `refresh()` and the revalidation after an action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `page:finish`                            | `route`, `info`                             | it ends; in the browser `info` also has `duration` in ms                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `page:data`                              | `{ route, data }`                           | once for the first page, in the browser and on the server, and once for each navigation that shows its page, after the page's reads resolved and before its render (server) or the adapter's `update` (browser); `data` is `payload.reads`, the values of the reads by route name, the name of a slot's page or `layout:<name>`, then by the name of the read (`data["blog-slug"].post`), and `{}` on a page without reads. The reads of a slot the page keeps are there, those of a slot that still shows its pending component are not. A lazy read's value is its promise; on the server and for the first page a hook that awaits it holds the page, and a navigation does not wait for the hook. The values are read-only. It is not called for a `refresh()`, for a navigation an intercepting route shows over the page, nor in the browser where the page ends in an error boundary or the error page. In the browser a throw is logged |
| `page:rendered`                          | `route`                                     | in the browser, after a client navigation committed and scrolled, before `onAfterNavigate`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `page:transition:finish`                 | `route`                                     | in the browser, once, after the enter of a page or layout transition ended (and not when a newer navigation cancelled it)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `page:view-transition:start`             | `transition`                                | in the browser, once per view transition, right after `document.startViewTransition` returned; `transition` is a `ViewTransitionHandle` (see [`ViewTransitionOption`](/api-reference/app#viewtransitionoption-viewtransitioncall-viewtransitionhandle))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `page:error`                             | `error`                                     | it fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `tools:change`                           | none                                        | in the browser with `experimental.webmcp` on and a model context, once per `toolchange` event: after this page or another script registered or unregistered a WebMCP tool                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `app:rendered`                           | `{ html?, payload, route, islandPlugins? }` | on the server, after the adapter rendered a page or the error page and before the document is joined; `html` is the rendered body, absent when it streams; `payload` is the page's payload, complete but for the values deferred ones settle to; `islandPlugins`, on an island page only, lists the `file` of each client plugin the page runs, as `addAppPlugin` returns it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `app:error`                              | `error`, `{ source, island? }`              | in the browser, an error reached the navigator, the adapter's root error hook, an island, a `window` `error` event or an unhandled promise rejection; `source` is `"render"`, `"navigation"`, `"plugin"`, `"hook"`, `"chunk"`, `"window"`, `"rejection"` or `"island"`, and `island` is the island's name (`Counter`, `vue/Chart`) for `"island"` only ([When an island fails](/islands-and-streaming#when-an-island-fails)). A hook that takes only `error` keeps working. The `window` and `island` sources neither prevent the default nor show the error page                                                                                                                                                                                                                                                                                                                                                                               |
| `app:chunkError`                         | `{ error, url, stage, reload }`             | in the browser, a chunk failed to load: a page, layout, app-root or first-route chunk after two tries (`stage` is `"startup"` or `"navigation"`), or an `import()` of your own code that nothing in Hamur loads (`stage` is `"lazy"`, once per failure, and the error still reaches the caller unchanged). `reload` says whether Hamur now reloads `url` (once per URL and 10 s). What follows depends on `app.chunkErrors`: `"reload"` (default) reloads after a navigation or start and, after a lazy error, checks for an app update; `"reload-immediate"` also reloads after a lazy error; `"manual"` reloads nothing (`reload` is `false`) and shows the 503 error page, or the page as it is. `hamur dev` reports `"startup"` and `"navigation"` only                                                                                                                                                                                     |
| `app:beforeMount`                        | `app`                                       | in the browser, once, after `app:adapter` and before the adapter's first `hydrate` or `mount`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `link:prefetch`                          | `to`                                        | in the browser, each prefetch that starts a fetch, from a `Link` or `useRouter().prefetch(to)`; `to` is the app path (below `app.baseURL`, with the query)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `page:loading:start`, `page:loading:end` | none                                        | in the browser, around a client navigation's loads: start when the navigator starts them, end when they settled, also on an error or a cancel. They do not wait for `app.navigation.pendingMs`, which delays only `useNavigation().pending`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `app:data:refresh`                       | `keys?`                                     | in the browser, when `refreshData(keys)` or `router.refresh(keys)` is called (`keys` as an array) and when `router.refresh()` is called (`undefined`), before the loads run again                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `app:error:cleared`                      | `{ redirect? }`                             | in the browser, after `clearError(options)` navigated to `redirect` or rendered the current URL again and the error store is clear                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `app:vital`                              | `metric`                                    | in the browser, each web vital once its value is final, after `reportWebVitals` or `server.clientReports.vitals` loaded the collector; `metric` is a [`WebVitalMetric`](/api-reference/app#reportwebvitals-webvitalmetric-webvitalnavigationtype). A throw is logged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `app:update`                             | `{ buildId, time }`                         | in a production browser, once per new build in a document, when `<baseURL>_version.json` names another build id than the one the tab runs; `time` is the new build's time in ms. A throw is logged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `app:ssrLogs`                            | `records`                                   | in the browser under `hamur dev` with `devServer.ssrLogs` on, after the first render, with the server log records of the document request (`WireLogRecord[]`: `time`, `level`, `msg`, `bindings`, `fields`), before they print as one `[ssr]` group. It is not called when the request logged nothing or `/_hamur/logs` refused the page (another device without the dev token)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

@include samples/api/app-hooks.ts
