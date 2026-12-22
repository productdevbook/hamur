# `@hamur/adapter-<library>`

The adapters `@hamur/adapter-react`, `@hamur/adapter-preact`, `@hamur/adapter-vue`, `@hamur/adapter-solid`, `@hamur/adapter-svelte` and `@hamur/adapter-html` export the same names. `@hamur/adapter-angular` exports the `inject…` form of each one that reads the app, and the sections that say "Angular only" are its. Each name has one section here, and a table shows its form in each library: what it takes and what it returns. The examples are React unless the section says otherwise; [Adapters](/adapters) has the same page in every library.

Where a table cell says `—`, that adapter does not export the name. Types written `Accessor<T>` are Solid's, `Ref<T>`, `ComputedRef<T>` and `ShallowRef<T>` are Vue's.

Each package also has the entries in [Other entries](#other-entries).

## Components

### `Link`, `LinkProps`, `LinkSlot`

An `<a>` that Hamur turns into a client navigation. `to` is an app path or a [location](/api-reference/navigation-details#the-router): `{ name, params?, query?, hash? }`, `{ path, query?, hash? }` or `{ query, hash? }`, checked against the route names and paths once `hamur typegen` ran; a string `to` is a typed path ([`LinkTarget<T>`](/api-reference/app#apppath-externalurl-linktarget-hamurroutepaths-hamurlinkprotocols)), so a literal path the app does not answer, or a scheme `app.linkProtocols` does not list, fails `tsc` on that line. `LinkProps<T>` takes that string as `T`. For a path the `href` is `withBase(to, app.baseURL)`, and a target that does not start with a single `/` (a URL with a scheme, `//host`, a `?`/`#`-only or a relative target such as `../x`) stays as given; a location becomes its URL under `app.baseURL`, and an unknown name or a missing required param throws as `navigate` does. `replace` replaces the history entry. `prefetch` (boolean, default `true`) turns the prefetch on or off, `prefetch={false}` being the only way to say none; `prefetchOn` picks the trigger: `{ interaction: true, visibility: true, tap: true }` by default, `"interaction"` (hover and focus), `"visibility"` (in view; the chunks and a prerendered page's data file, never a `load`), `"tap"` (`pointerdown`, or `touchstart` without `PointerEvent`, before the click), `"render"` (as soon as the link is in the page, through the same idle queue as visible links) or `{ visibility?, interaction?, tap?, render? }` for several. The rendered attribute is `data-hamur-prefetch`, a list of `hover`, `visible`, `tap` and `render`, or `none`. Data-saver, a `2g` connection and `prefers-reduced-data: reduce` hold back every trigger but `tap`. `prefetchDelay` (ms, default `app.link.prefetchDelay`, `0`) makes a hover or focus wait before it prefetches, and one that ends sooner prefetches nothing; it is written as `data-hamur-prefetch-delay`, read from the closest element carrying it. `prefetch` takes no string (`prefetch="hover"` fails `tsc`) and there is no `noPrefetch`; at run time a string `prefetch` and `noPrefetch` are ignored and warn once in dev (`HAMUR_W3010`). `state` is a serializable object (at most 65 536 characters serialized) stored with the history entry the click pushes and read as `useRoute().state`, as `navigate(to, { state })` does; it is kept in memory for the `<a>` element and never written into the HTML, and a state that does not serialize is logged and the click navigates without it. In html the server writes the `<a>` with `data-hamur-link`, the occurrence of its `href` among the links with a state in the render; the client matches it by `href` and that number, removes it, and ignores one it does not know. A `ref` given to `Link` gets the `<a>` also when `state` is set. `mask` (an app path, put under `app.baseURL` like `to`) renders `to` while the address bar shows `mask`, as `navigate(to, { mask })` does, and `unmaskOnReload={false}` renders `to` again after a reload; both are written to the `<a>` as `data-hamur-mask` and `data-hamur-unmask`, so a masked link is never intercepted. `viewTransition` (`boolean | { types: readonly string[] }`) overrides `app.viewTransition` and `meta.viewTransition` for the navigation the click starts, as `navigate(to, { viewTransition })` does: `true` turns it on, `false` off and `{ types }` turns it on with those transition types added; it is written as `data-hamur-view-transition` (`""`, `"false"` or the types joined by spaces) and an unset prop writes none. `pendingClass` (default `"router-link-pending"`, `""` for none) is written as `data-hamur-pending-class` when it is not the default: while a navigation to the link's path and query is under way the navigator adds that class and sets `aria-busy="true"` on the `<a>`, and takes both off when it ends (see [`useLinkStatus`](#uselinkstatus)). Other props go to the `<a>`. `Link` has no `href` prop: it fails `tsc`, and at run time `href` is ignored and dev logs `Link received href; write to` once (`HAMUR_W3010`). `external` makes a plain link: `rel="external"` (before any `rel` you gave), `data-hamur-prefetch="false"` (so an ancestor's `data-hamur-prefetch` does not prefetch it), and the navigator never takes its click. A `to` that starts with `http://`, `https://` or `//`, or a `target="_blank"`, gets `rel="noopener noreferrer"` unless you give `rel` or `noRel`; `target`, `download` and the rest pass through. `prefetchedClass` is written as `data-hamur-prefetched-class`: the navigator adds that class once the prefetch of the link finished (`loaded` or `chunks`). `scroll={false}` writes `data-hamur-scroll="false"`, which the navigator reads from the closest element that has it (the anchor or an ancestor) as `scroll: false`, so the navigation keeps the scroll position; `keepFocus` writes `data-hamur-keepfocus=""`, read the same way as `keepFocus: true`; `scroll={true}` or no prop writes nothing. The same holds for `data-hamur-reload`, `data-hamur-replace`, `data-hamur-prefetch`, `data-hamur-keepfocus` and `data-hamur-view-transition`: each is read from the closest element carrying it, the anchor first, and the value `"false"` turns it off there, so `<body data-hamur-prefetch="hover">` prefetches the plain `<a>` of Markdown or CMS content and `<div data-hamur-reload>` makes every link inside it a document load. There is no `trailingSlash` prop: `app.trailingSlash: "always"` gives every `Link` href the slash form. `onBeforeNavigate(nav)` runs for a navigation this anchor started, after the `onBeforeNavigate` hooks, with the same `Navigation`; `nav.cancel()` stops it. It is kept with `setLinkState` (in html through `data-hamur-link`, like `state`), so it applies to the `<a>` `Link` renders and not to a custom render, whose `navigate()` goes through the router. Giving `children` a function (React, Preact, Solid, html), `custom` with a scoped default slot (Vue) or `custom` with a `children` snippet (Svelte) renders the link yourself: it is given a [`LinkSlot`](/api-reference/adapter#linkslot) and `Link` renders only what you return; Solid reads whether `children` is a function once, when the component is created. `to` is required in every adapter, so a component that wraps `Link` with a generic `LinkTarget<T>` prop type-checks.

`relative="route"` resolves a relative `to` (`./x`, `x`, `..`) against the path of the route the `Link` renders in, its pattern filled with its params, not against the URL; without it a relative target stays as written and the browser resolves it (see [`useResolvedPath`](#useresolvedpath)).

A link to the current page's path, or to a nested parent's (`route.matched`), is an active link and gets `activeClass` (default `"router-link-active"`) after the class you gave. On an alias of a page (`meta.alias`) a link to the page's own path counts as one to the current path. A link whose path equals `route.path` and whose query equals `route.query` (in any key order) is an exact-active link: it also gets `exactActiveClass` (default `"router-link-exact-active"`) and `aria-current` set to `ariaCurrentValue` (default `"page"`; one of `"page"`, `"step"`, `"location"`, `"date"`, `"time"`, `"true"`), unless you pass an `aria-current` yourself, which is kept. A link to the same path with another query is active only. The hash never counts, a trailing `/` is ignored, and a target that is external, relative or `?`/`#`-only is neither. The marks are right in the server HTML and follow every client navigation.

|               | React             | Preact            | Vue                           | Solid             | Svelte                       | html                        |
| ------------- | ----------------- | ----------------- | ----------------------------- | ----------------- | ---------------------------- | --------------------------- |
| form          | component         | component         | component                     | component         | component                    | function returning a string |
| content       | `children`        | `children`        | default slot                  | `children`        | `children` snippet           | `children` string           |
| `LinkProps`   | yes               | yes               | —                             | yes               | —                            | yes                         |
| custom render | children function | children function | scoped default slot, `custom` | children function | `children` snippet, `custom` | `children` callback         |

@include samples/react/api-link.tsx

The options, the prefetch triggers and what each costs, `defineLink`, `useLink` and the custom render are explained with samples in [Navigation](/api-reference/navigation-details#links).

### `@hamur/adapter-<library>/markdown`

The renderer of a Markdown document at run time, in a module of its own: only a page whose code imports it loads the list of the app's component files. It exports `MarkdownRenderer` and `MarkdownRendererProps`, which `@hamur/adapter-<library>` exported up to 0.3.

### `MarkdownRenderer`, `MarkdownRendererProps`

Renders a Markdown AST node, a list of nodes or a `MarkdownDocument` (its `ast`, [`hamur/markdown`](/api-reference/markdown)) as the library's own elements, so it hydrates like any other markup: each Markdown element as the element of that tag, a link to an app path (`/…`) as `Link`, so it navigates on the client, any other link as a plain `<a>`, an `html` node, only with the `raw` prop, as `<hamur-html style="display:contents">` with `raw(html)` as inner HTML (Svelte writes the string with `{@html}`); without it `html` nodes are left out. A Markdown page under config `markdown.html` passes the core's Trusted Types writer. A component node renders through the file `app/components/content/<PascalName>.<ext>` of its name (kebab case, as written: `::alert` is `alert` → `Alert`, `::MyCard` is `my-card` → `MyCard`), in the app or a layer, with its props as written, its default slot and its named slots in the library's own form (table below). The file needs no import and no registration. `components` names components of the page's own: a key there that is not `undefined` wins over the file, which is then not loaded, and `components={false}` uses no component at all. The schema beside a component, `Alert.props.ts`, is no component.

The files a document names load before it renders: on the server the render waits for them, the document links their stylesheets after the layout's and before the page's own, and a hydrated page preloads their chunks; after a client navigation, or when `value` changes, the old document stays on screen until the new one's files are there. A page requests the files its own documents name and no other. Render a document in the page itself: the files of one that first renders in a deferred part of a streamed answer are not linked or preloaded by the document.

A name with no file and no entry in `components` renders its default slot (a custom element name, such as `my-card`, as that element) and never throws. `hamur dev` logs `[markdown] no component for "alert": add app/components/content/Alert.<ext>, or pass it in components` once per name until the files change, the production server `[markdown] no component for "alert"`, and a production browser nothing. A file without a default export fails with [HAMUR_E3080](/errors/HAMUR_E3080). A file that does not load is the render's error on the server; in the browser it calls `app:chunkError` with the stage `"lazy"`, its component renders as an unknown name does, and the next document that names it tries again. Vue passes the props a component declares as written; the others fall through to its root element, so they pass the attribute rules below first. A `template` outside a component renders its children, and a value that is no node renders nothing. Attributes and URLs follow the same rules as `renderMarkdownAst`: lowercase HTML attribute names only (no `innerHTML`, `style`, `key` or `ref`), no event handler, and a scheme `app.linkProtocols` does not list gives `href="#"`. A Markdown page (`app/pages/**/*.md`) imports the files its document names and loads no list.

|                         | React                        | Preact                       | Vue                          | Solid                        | Svelte                       | html                         |
| ----------------------- | ---------------------------- | ---------------------------- | ---------------------------- | ---------------------------- | ---------------------------- | ---------------------------- |
| form                    | component                    | component                    | component                    | component                    | component                    | function returning a string  |
| props                   | `value`, `components`, `raw` | `value`, `components`, `raw` | `value`, `components`, `raw` | `value`, `components`, `raw` | `value`, `components`, `raw` | `{ value, components, raw }` |
| default slot            | `children`                   | `children`                   | default slot                 | `children`                   | `children` snippet           | `children` string            |
| named slot `title`      | prop `title` (nodes)         | prop `title` (nodes)         | slot `title`                 | prop `title` (JSX)           | snippet prop `title`         | string `title`               |
| `MarkdownRendererProps` | yes                          | yes                          | yes                          | yes                          | yes                          | yes                          |

```tsx
import type { ReactNode } from "react"
import { MarkdownRenderer } from "@hamur/adapter-react/markdown"

;<MarkdownRenderer value={["root", {}, ["p", {}, "See ", ["a", { href: "/blog" }, "the blog"]]]} />

const Alert = ({ type, title, children }: { type: string; title?: ReactNode; children?: ReactNode }) => (
  <aside data-type={type}>
    <strong>{title}</strong>
    {children}
  </aside>
)
;<MarkdownRenderer
  value={["alert", { type: "info" }, ["p", {}, "Body"], ["template", { slot: "title" }, "Heads up"]]}
  components={{ alert: Alert }}
/>
```

### `Form`, `FormProps`

A `<form>` that Hamur turns into a client submission, as `Link` does for an anchor. With a handler as `action` it renders a plain `<form method="post" action data-hamur-form>`, so the page works with JavaScript off: the browser posts to the page and the document path answers (`useAction(fn)` and `useForm(fn)` have the result). With JavaScript on, the form calls the handler through its stub, with no document request. Any other `action` renders a `GET` form that navigates with the fields as the query. A `POST` form to anything else throws `TypeError: Form posts through a POST handler in action={fn}, not method "post" without a handler`.

| Prop             | Default                                                | Does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `action`         | the page on screen (`route.fullPath` without the hash) | the `action` attribute; an app path gets `app.baseURL` as `Link`'s `to` does, and a route location `{ name, params? }` is built from the route table; a handler (`action={fn}`) renders `method="post"` and `action="<the page on screen, with its query>?_fn=<id>"` (`&_fn=` after a query; `:<instance>` follows the id when `instance` is set): with JavaScript the stub runs instead; without it the post runs the function and the same response renders the page, with the result in `useAction(fn).state`, `.failure` or `.error`. A `GET` handler throws `TypeError: Form posts through a POST handler in action={fn}, not the GET handler <label>`. On html the form is a document post (`data-hamur-reload`), as a hydrated html page runs no component code |
| `method`         | `"get"`, `"post"` with a handler                       | `"get"` for a path or a route location; `"post"` is the only method with a handler                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `encType`        | urlencoded                                             | `"application/x-www-form-urlencoded"` or `"multipart/form-data"`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `replace`        | `false`                                                | replace the history entry (`data-hamur-replace`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `reset`          | `false`                                                | reset the form after a `success` (`data-hamur-reset`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `reloadDocument` | `false`                                                | leave the form to the browser (`data-hamur-reload`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `refresh`        | `true`                                                 | `false` leaves the page's data alone after a `success` (`data-hamur-refresh`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `instance`       |                                                        | with `action={fn}`: the key of the `useAction(fn, { instance })` store this form belongs to, so one handler can sit in a list of forms; written after the id in `_fn`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `restore`        | `true`                                                 | `false` keeps the typed values out of a no-JavaScript failure page (`data-hamur-restore`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `scroll`         | `true`                                                 | `false` keeps the scroll position of the navigation the form starts: a `GET` form's, or the redirect of a post (`data-hamur-scroll`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `keepFocus`      | `false`                                                | leave the focus where it is for that navigation (`data-hamur-keepfocus`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `viewTransition` |                                                        | `true`, `false` or `{ types }` for that navigation (`data-hamur-view-transition`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `onSubmit`       |                                                        | `({ formData, submitter, cancel }) => void`, before the request; `cancel()` stops the submission                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

Other props go to the `<form>`. The component registers `onSubmit` with `enhance` (see [`hamur/app`](/api-reference/app#enhance-enhanceoptions-formsubmitargs)) after it mounts and removes it when it unmounts.

|             | React      | Preact     | Vue              | Solid      | Svelte             | html                                  |
| ----------- | ---------- | ---------- | ---------------- | ---------- | ------------------ | ------------------------------------- |
| form        | component  | component  | component        | component  | component          | function returning a string           |
| content     | `children` | `children` | default slot     | `children` | `children` snippet | the second argument, a string         |
| `onSubmit`  | prop       | prop       | prop (`@submit`) | prop       | prop               | — (call `enhance` from a page script) |
| `FormProps` | yes        | yes        | —                | yes        | —                  | yes                                   |

```tsx
<Form action={removeTodo} instance={todo.id}>
  <input type="hidden" name="id" value={todo.id} />
  <button>Remove</button>
</Form>
```

In html: `Form({ action: removeTodo }, '<button>Remove</button>')`.

### `Outlet`

Marks where the inner layout or the page goes. The root component `app/app.<ext>` renders it too. A layout also receives that content as `children` (a slot in Vue). See [Routing](/routing).

`context` hands a value to every entry below the `Outlet`; read it there with [`useOutletContext`](#useoutletcontext). A nearer `Outlet` with a `context` replaces it for the entries below that one, and an `Outlet` without `context` leaves the value from above.

`name` renders the slot of that name of the page that renders the `Outlet`: the chain of the `@<name>` folder beside it, matched with the same URL (see [Routing](/routing)). `useData()` inside the slot reads the slot route's data. Inside the slot of an intercepting route (`app/pages/feed/@modal/(..)photo/[id].<ext>`, see [Routing](/routing)) `useRoute()` is the intercepted route, while the page kept renders around it with its own. A name the page has no slot for renders nothing and logs in development `Outlet name "x" has no slot in <route>`.

```tsx
export default function Dash() {
  return (
    <>
      <Outlet />
      <aside>
        <Outlet name="team" />
      </aside>
    </>
  )
}
```

|      | React                                        | Preact    | Vue       | Solid                                          | Svelte    | html                               |
| ---- | -------------------------------------------- | --------- | --------- | ---------------------------------------------- | --------- | ---------------------------------- |
| form | `(props?: { context?, name? }) => ReactNode` | component | component | `(props?: { context?, name? }) => JSX.Element` | component | `({ context?, name? }?) => string` |

### `ClientOnly`

Renders `fallback` on the server and during hydration, and `children` after it. In the html adapter, `ClientOnly(children, { fallback })` takes a function returning the children's HTML: the server writes the fallback between `<!--hamur-client-->` and `<!--/hamur-client-->` comments and the children in a `<template data-hamur-client>` after it, the browser entry swaps them in once `app:mounted` ran, and a client render paints the children at once. A script-free page keeps the fallback and never calls `children`.

While a client-only component (`<Name>.client.<ext>`) below it loads its chunk, `ClientOnly` keeps showing `fallback`.

|       | React                  | Preact                 | Vue                           | Solid                  | Svelte                          | html                                                                |
| ----- | ---------------------- | ---------------------- | ----------------------------- | ---------------------- | ------------------------------- | ------------------------------------------------------------------- |
| props | `children`, `fallback` | `children`, `fallback` | default slot, `fallback` slot | `children`, `fallback` | `children`, `fallback` snippets | `ClientOnly(children: () => string, { fallback?: string }): string` |

@include samples/react/api-layout.tsx

### `ClientFallback`, `ClientFallbackProps`

Renders `children`; when they throw during SSR it renders `fallback` in the server HTML instead, and the page still answers 200. The boundary's id goes into `payload.clientFallback`, and the browser renders the children from scratch at that id instead of hydrating them: it hydrates the fallback, then swaps in the children after mount. The throw goes to `onSsrError` and to the server `error` hook with `handled: true`; a throw in `onSsrError` itself goes to the hook too. `keepFallback` keeps the fallback on screen until the children finish rendering where the library suspends (React, Preact and Solid `Suspense`, Vue `<Suspense>`); Svelte renders the children in one flush and ignores it. A throw on the client shows `fallback` and is not tried again. The html adapter has no `ClientFallback`, as it renders nothing in the browser.

|                            | React                                                | Preact                                               | Vue                                                         | Solid                                                | Svelte                                                       | html |
| -------------------------- | ---------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------ | ---- |
| props                      | `children`, `fallback`, `keepFallback`, `onSsrError` | `children`, `fallback`, `keepFallback`, `onSsrError` | default slot, `fallback` slot, `keepFallback`, `onSsrError` | `children`, `fallback`, `keepFallback`, `onSsrError` | `children`, `fallback` snippet, `keepFallback`, `onSsrError` | —    |
| `ClientFallbackProps` type | yes                                                  | yes                                                  | —                                                           | yes                                                  | —                                                            | —    |

### `DevOnly`

Renders `children` only under `import.meta.dev` and `fallback` otherwise. A production build removes the children's code: react, preact and solid empty the children of a `<DevOnly>` imported from the adapter, vue and svelte keep only the `fallback` slot or snippet, and html turns the first argument of `DevOnly(children, { fallback })` into `undefined`. A module an element's children import stays in the build in vue and svelte; it is dropped in react, preact, solid and html when nothing else in the file uses it. In an `.mdx` page the build empties the children of the `<DevOnly>` before MDX compiles, for every adapter that renders MDX, and leaves a fenced code block as written.

|       | React                  | Preact                 | Vue                           | Solid                  | Svelte                          | html                                                             |
| ----- | ---------------------- | ---------------------- | ----------------------------- | ---------------------- | ------------------------------- | ---------------------------------------------------------------- |
| props | `children`, `fallback` | `children`, `fallback` | default slot, `fallback` slot | `children`, `fallback` | `children`, `fallback` snippets | `DevOnly(children: () => string, { fallback?: string }): string` |

### `useHydrated`

`useHydrated()` is `false` on the server and in the hydration render, and `true` once `app:mounted` ran: the component that read it renders once more. A component that mounts after a client navigation, or on a page the browser rendered without server HTML, gets `true` at once. Use it for what the server HTML cannot do yet, such as a button that stays `disabled` until the page is interactive. The html adapter renders no component code in the browser, so its function gives `false` on the server and in the throwaway render of the hydration, and `true` in every later paint; the server HTML keeps what the first call wrote.

|         | React     | Preact    | Vue                      | Solid               | Svelte                          | html            |
| ------- | --------- | --------- | ------------------------ | ------------------- | ------------------------------- | --------------- |
| returns | `boolean` | `boolean` | `Readonly<Ref<boolean>>` | `Accessor<boolean>` | `{ readonly current: boolean }` | `() => boolean` |

```tsx
const hydrated = useHydrated()
;<button disabled={!hydrated}>Save</button>
```

### `onPrehydrate`

`onPrehydrate(fn)` runs `fn` in the browser before hydration, as an inline script the server writes right after the element that carries the returned mark, called with that element: a theme or a locale applied before the first paint. Write the return value on the component's first element. The server writes the request's nonce on the script, or adds its hash to a hash policy; the script removes the mark and itself before calling `fn`, and in the browser `onPrehydrate` does nothing, so hydration sees the markup the client renders. A script-free page writes no script. `fn` runs alone, with nothing but its parameter and the page's globals: in `hamur dev` one that reads a variable from its closure fails the render with `onPrehydrate callback reads "theme" from its closure; it runs as a standalone script before hydration`. For a script in `<head>`, give `useHead` a script whose `innerHTML` is a function, and list in `hydrationSafe` the `htmlAttrs` or `bodyAttrs` names it sets ([`HeadInput`](/api-reference/app#headinput)).

```tsx
const mark = onPrehydrate((el) => el.classList.toggle("dark", localStorage.getItem("theme") === "dark"))
return <section data-hamur-p={mark}>…</section>
```

|         | React                                     | Preact                                    | Vue                                        | Solid                                     | Svelte                                    | html                                                                      |
| ------- | ----------------------------------------- | ----------------------------------------- | ------------------------------------------ | ----------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------- |
| returns | `string \| undefined`, for `data-hamur-p` | `string \| undefined`, for `data-hamur-p` | `string \| undefined`, for `:data-hamur-p` | `string \| undefined`, for `data-hamur-p` | `string \| undefined`, for `data-hamur-p` | the attribute text `data-hamur-p="p0"` on the server, `""` in the browser |

### `useId`

`useId()` returns a string that is the same on the server and in hydration, for a `<label for>`/`<input id>` pair or an `aria-*` reference. Two calls give two ids. React and Preact re-export the library's `useId`, Vue re-exports `useId` of `vue`, Solid wraps `createUniqueId`; Svelte and html give `s-<n>`, counted in render order, and a lazy part in Svelte counts under one id of its parent (`s-<n>-<m>`). Call it where the component renders, not in an event handler. Svelte and html throw `useId() must be used inside a Hamur app` outside a render.

|         | React    | Preact   | Vue      | Solid    | Svelte   | html     |
| ------- | -------- | -------- | -------- | -------- | -------- | -------- |
| returns | `string` | `string` | `string` | `string` | `string` | `string` |

```tsx
const id = useId()
;<>
  <label htmlFor={id}>Name</label>
  <input id={id} />
</>
```

### `defineLazyHydrationComponent`

`defineLazyHydrationComponent(on, loader, options?)` returns a component that renders `loader`'s default export on the server inside `<hamur-hydrate on="…">` and hydrates it in the browser only when the trigger `on` fires: `"load"`, `"idle"`, `"visible"`, `"interaction"`, `{ media }`, `{ time }` or `"never"` (`HydrateOn` in `hamur/adapter`). Until then the server markup stays and the component's chunk is not requested. `options` are `rootMargin` (`"visible"`), `timeout` (`"idle"`) and `events` (`"interaction"`, default `pointerenter`, `focusin`, `click`); a click that fires `"interaction"` is replayed once on the hydrated element. The component takes the loaded component's props plus `onHydrated`, called once after it hydrated, or after it mounted when a client navigation rendered it, which mounts it at once. An unknown trigger or a `{ time }` that is not a non-negative number throws a `TypeError` when the component is defined. Define it once, at module level; in Svelte that is `<script module>`, since a definition in a component's instance script is made again on every render and the server never finds its module loaded, writing an empty `<hamur-hydrate>`. The html adapter has no client components: it renders the component's string inside the same element and ignores `on`.

```tsx
const Comments = defineLazyHydrationComponent("visible", () => import("../components/Comments"), {
  rootMargin: "200px",
})
;<Comments postId={id} onHydrated={() => track("comments")} />
```

|         | React                                                                                            | Preact                                                                                         | Vue                                                                                               | Solid                                                                 | Svelte                                                             | html                   |
| ------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------- |
| client  | `Suspense` around `use()` of a promise the trigger releases; React keeps the dehydrated boundary | `Suspense` around a child that throws the gated promise; Preact keeps the suspended server DOM | a per-instance `defineAsyncComponent` whose loader waits for the trigger; listen with `@hydrated` | the child created in its own hydration context once the trigger fired | `hydrate` of the component into the element once the trigger fired | none                   |
| returns | `ComponentType<P & { onHydrated? }>`                                                             | `ComponentType<P & { onHydrated? }>`                                                           | the loaded component's type                                                                       | `Component<P & { onHydrated? }>`                                      | `Component<P & { onHydrated? }>`                                   | `(props: P) => string` |

### `Island`, `IslandProps`

On an island page (`export const meta = { hydrate: "islands" }`, with `islands: true`), `<Island component={Counter} props={{ start: 2 }} on="visible" />` renders the default export of a file under `app/islands/` as a root of its own inside `<hamur-island>`, and only that component hydrates in the browser, as its island directive `on` says: `"load"` (the default) at once, `"idle"`, `"visible"`, `"interaction"`, `{ media: "(max-width: 600px)" }` or `{ time: 500 }` when that trigger of `defineLazyHydrationComponent` fires, its chunk requested only then; `"only"` renders `fallback` on the server and mounts the component in the browser at once. `on="never"` fails the render: an island that never hydrates ships no code, so render the component without `Island`. The page around it ships no JS and no app entry; a navigation to or from it loads the document. `props` must be serializable as loader data is. An `Island` on a fully hydrated page, a component from outside `app/islands/`, a function prop or an unknown directive fails the render with the messages of `renderIsland` (`hamur/adapter`). An island that throws while the server renders it shows the nearest route error boundary, as a page that throws does. React, Preact, Vue, Svelte, Solid and Angular; the html adapter writes an island with `island()` (below).

The islands of one page share one state store, made from the payload's `state`: `useState("count", 0)` in two islands reads one value, and a change in one shows in the other. An island's children are rendered by the page on the server only, as a root of their own, and given to the island inside `<hamur-slot>`, where it renders its children; they are not in the island's chunk or its props, and the browser keeps the nodes the server wrote, never hydrating or rendering them again (when the island removes the slot and renders it again, the server's HTML is written back through the Trusted Types policy). An island whose `on` is `"only"` takes no children: `Island Counter has children and on="only"; children need the island's server HTML, so give it another directive`.

`on` also takes a directive a module adds with `addIslandDirective` (`hamur/kit`): `on="hover"`, or `on={{ hover: options }}` to pass it options, typed once typegen ran; the directive's module decides when the island's chunk loads. `persist="player"` names the island across swaps, written `persist="player"` on `<hamur-island>`, and `persistProps` (written `persist-props`) keeps its old props there; two islands of one page with the same `persist` fail the render with `Island persist id "player" is used twice`. html's `island()` takes `persist` and `persistProps` in its options.

|                                          | react                                   | preact                                     | vue                           | svelte                          | solid                                         | angular                                        |
| ---------------------------------------- | --------------------------------------- | ------------------------------------------ | ----------------------------- | ------------------------------- | --------------------------------------------- | ---------------------------------------------- |
| `fallback` of `on="only"`                | `fallback` prop (`ReactNode`)           | `fallback` prop (`ComponentChild`)         | `#fallback` slot              | `fallback` snippet              | `fallback` prop (`JSX.Element`)               | `fallback` input (`TemplateRef`)               |
| children, and where the island gets them | `children` (`ReactNode`) → `children`   | `children` (`ComponentChild`) → `children` | default slot → default slot   | `children` snippet → `children` | `children` (`JSX.Element`) → `props.children` | none                                           |
| ids inside an island                     | `identifierPrefix` = the island's `uid` | `useId` gives `P<uid>-<n>`                 | `app.config.idPrefix` = `uid` | `idPrefix` = `uid`              | `renderId` = `<uid>-`                         | `APP_ID` = `uid`: `injectId` gives `<uid>-<n>` |
| `IslandProps`                            | exported                                | exported                                   | exported                      | —                               | exported                                      | —                                              |

```tsx
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Post() {
  return (
    <>
      <Island component={Counter} props={{ start: 2 }} on="visible" />
      <Island component={Globe} on="only" fallback={<p>Loading the globe</p>} />
      <Island component={Cart}>
        <p>Rendered on the server, never shipped as JS</p>
      </Island>
    </>
  )
}
```

```vue
<script lang="ts">
import type { PageMeta } from "hamur/app"

export const meta = { hydrate: "islands" } satisfies PageMeta
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Counter from "../islands/Counter.vue"
</script>
<template>
  <Island :component="Counter" :props="{ start: 2 }" on="visible" />
</template>
```

In Angular, `Island` is the component `hamur-island` with the inputs `component`, `props`, `on`, `fallback`, `persist` and `persistProps`, and each island is an Angular application of its own whose `APP_ID` is the island's `uid`. Angular's event replay of an island listens on its `<hamur-island>`, so a click made inside it before it hydrated is replayed there once, and in no other island.

```ts
import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

@Component({
  imports: [Island],
  template: `<hamur-island [component]="counter" [props]="{ start: 2 }" on="visible" />
    <hamur-island [component]="counter" on="only" [fallback]="loading" />
    <ng-template #loading><p>Loading the counter</p></ng-template>`,
})
export default class Post {
  readonly counter = Counter
}
```

### `defineIsland`, `island`, `HtmlIsland`, `IslandOptions`

html islands. `app/islands/<name>.ts` default-exports `defineIsland({ render(props): string, hydrate(el, props) })`: `render` writes the island's HTML on the server (and into the element under `on: "only"`), `hydrate` makes it live in the browser and may return a cleanup, which `unmountIsland` calls; an optional `update(el, props)` takes the new props when a swap keeps the island (`persist` without `persistProps`), and without one the island is written again from `render` and hydrated anew. An island page (`export const meta = { hydrate: "islands" }`, with `islands: true`) writes `island(counter, props, { on, fallback, persist, persistProps })` with the imported island and gets `<hamur-island>` around the island's HTML, as `Island` does in the other adapters: `on` takes the same directives (`"load"` by default, `"idle"`, `"visible"`, `"interaction"`, `{ media }`, `{ time }`, `"only"`), `fallback` is the string the server writes for `on: "only"`, and `props` go through the same serializer as loader data. The client loads the islands runtime and one chunk per island the page uses; the page itself ships no JS. `render` and `hydrate` take props only: an island reads no route or state. `defineIsland` returns its argument and costs the island's chunk nothing but itself: the package declares its modules free of side effects, so an import from `@hamur/adapter-html` bundles only the names it takes. `render` may return `""`, for an island whose `hydrate` attaches to the page's markup around `el` (`el.parentElement`): `<hamur-island>` has `display: contents` on every page that holds one, so it takes no place in the layout, and `on: "visible"` then watches its place in the page. Under `hamur dev` the islands hydrate, and an edit of an island file mounts its islands again with their props. An `island()` inside another island's `render` is its own element, hydrated on its own. `island()` fails with the messages of `renderIsland` (`hamur/adapter`) on a fully hydrated page, for a value from outside `app/islands/`, a function prop or an unknown directive, and an island whose `render` throws shows the nearest route error boundary.

```ts
// app/islands/counter.ts
import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<{ start: number }>({
  render: ({ start }) => `<button type="button">Likes ${start}</button>`,
  hydrate(el, { start }) {
    let count = start
    const button = el.querySelector("button")!
    const click = () => void (button.textContent = `Likes ${++count}`)
    button.addEventListener("click", click)
    return () => button.removeEventListener("click", click)
  },
})

// app/pages/blog/[slug].ts
import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import counter from "../../islands/counter.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default () => `<article>…${island(counter, { start: 2 }, { on: "visible" })}</article>`
```

Any app may hold islands of other UI libraries: `experimental.islandLibraries: ["react", "svelte"]` makes the files of `app/islands/react/` and `app/islands/svelte/` (of the app and every layer) islands of those libraries, rendered by that library's `renderComponent` and hydrated by its island entry. The folder names the library, so `react`, `preact` and `solid` `.tsx` islands sit in one app; each library's compiler plugins and transforms see only its folders, with its own JSX settings. A page imports such an island by its `imports` specifier without an extension (`#app/islands/react/Counter`) and gives it to its own `Island`, or to `island(Counter, props, { on })` in an html app, on island pages and on fully hydrated pages. In the browser that import is an island reference (`IslandComponent`), so the page's code holds none of the island's. `<hamur-island>` carries the island's library in `library`. `islandLibraries` names `react`, `preact`, `vue`, `svelte`, `solid`, `angular` or `html`; a library whose adapter is not installed is named (`experimental.islandLibraries lists react, whose adapter @hamur/adapter-react is not installed`), and listing the framework fails. The client loads a library's island entry as a chunk of its own, preloaded on the pages whose islands use that library and absent from the others. See [Islands and streaming](/islands-and-streaming#islands-of-other-libraries).

```ts
// hamur.config.ts
export default defineConfig(() => ({ framework: "html", islands: true, experimental: { islandLibraries: ["react"] } }))

// package.json: "imports": { "#app/*": "./app/*" }

// app/pages/index.ts
import { island } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import Counter from "#app/islands/react/Counter"
import { defineConfig } from "hamur"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default () => `<article>…${island(Counter, { start: 2 }, { on: "visible" })}</article>`
```

### `ServerIsland`, `ServerIslandProps`, `serverIsland`, `ServerIslandOptions`

With `islands: true`, `<ServerIsland name="Cart" props={{ id }} fallback={<CartSkeleton />} />` renders the component `app/server-islands/Cart.tsx` on the server in its own request, after the page arrived, so a cached or prerendered page can hold a personal or slow part. It works on fully hydrated pages and island pages. The page writes `<hamur-server-island name="Cart" uid="s0" p="…">` around the `fallback`, which the library renders; `p` is `props` sealed with the app key (`HAMUR_KEY`) for this island and this build, so the props are not readable in the page, and no `p` is written without props. Once the page hydrated, the browser requests `/_hamur/islands/Cart?p=…` and the core replaces the element's children with the answer's HTML. The library never renders or hydrates that HTML: a re-render of the parent leaves it as it is, and its head entries are added to the document head once. `props` must be serializable as loader data is (a function prop fails the render with `Prop "onClick" of server island Cart cannot be serialized`), and a `name` the build has not fails it with `Unknown server island Cart`.

A client render (a navigation to the page) has no server to seal the props, so the element carries them in the clear as `props` and the endpoint takes them only when the island exports `propsSchema`; without one it answers 400 and the fallback stays. A server island that hydrated with its page keeps its `name` and `props` until it is mounted again, as a changed `key` does; one a client render wrote follows them.

|                                          | react                                                     | preact                             | vue                                  | svelte                                     | solid                                | html                         | angular                                               |
| ---------------------------------------- | --------------------------------------------------------- | ---------------------------------- | ------------------------------------ | ------------------------------------------ | ------------------------------------ | ---------------------------- | ----------------------------------------------------- |
| fallback                                 | `fallback` prop (`ReactNode`)                             | `fallback` prop (`ComponentChild`) | `#fallback` slot                     | `fallback` snippet                         | `fallback` prop (`JSX.Element`)      | `fallback` option (a string) | `fallback` input (`TemplateRef`)                      |
| keeps the server's nodes while hydrating | `dangerouslySetInnerHTML` with `suppressHydrationWarning` | empty `dangerouslySetInnerHTML`    | an element with no props or children | the library hydrates the fallback it wrote | an element with no props or children | the page is not hydrated     | an empty template: it writes no node and no attribute |
| `ServerIslandProps`                      | exported                                                  | exported                           | exported                             | —                                          | exported                             | `ServerIslandOptions`        | —                                                     |

html writes it with `serverIsland(name, props?, { fallback? })`, which returns the element as a string. Every html paint replaces the page's HTML, so an element a repaint writes asks for its island again, with `props` in the clear.

```tsx
export default function Product() {
  return <ServerIsland name="Cart" fallback={<p>Loading the cart</p>} />
}
```

```ts
import { serverIsland } from "@hamur/adapter-html"
export default () => `<main>${serverIsland("Cart", {}, { fallback: "<p>Loading the cart</p>" })}</main>`
```

In Angular, `ServerIsland` is the component `hamur-server-island` with the inputs `name`, `props` and `fallback`:

```ts
@Component({
  imports: [ServerIsland],
  template: `<hamur-server-island name="Cart" [fallback]="loading" />
    <ng-template #loading><p>Loading the cart</p></ng-template>`,
})
export default class Product {}
```

### `Await`, `AwaitProps`, `AwaitOptions`, `useDeferred`, `Deferred`

Render a **deferred value**: a promise that is a top-level value of what a `load` returns. While the promise is pending the fallback shows; once it is settled the value shows, in the server's HTML too when it was settled by then. In Vue and Solid the fallback shows again for every new pending promise, one of a load file too. A rejected value renders `error`, or with no `error` throws into the nearest `ErrorBoundary`; it never shows the page's error page. A `resolve` that is not a promise renders as a fulfilled value. The html adapter has no `useDeferred`: an html page renders synchronously.

```tsx
const { reviews } = useData<"product-id">()
;<Await resolve={reviews} fallback={<p>Loading reviews</p>} error={(e) => <p>{e.message}</p>}>
  {(list) => <Reviews list={list} />}
</Await>
```

|                                     | React                                                                        | Preact                               | Vue                                                                        | Solid                               | Svelte                                                                   | html                                                                |
| ----------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `Await`                             | props `resolve`, `fallback?`, `error?(error)`, `children(value: Awaited<T>)` | same                                 | `resolve` prop, slots `default({ value })`, `fallback`, `error({ error })` | same props as React                 | `resolve` prop, snippets `children(value)`, `fallback()`, `error(error)` | `Await(promise, { fallback?, then(value), error?(error) }): string` |
| `useDeferred(promise)`              | `Awaited<T>`, suspends while pending                                         | `Awaited<T>`, suspends while pending | `Promise<Awaited<T>>`, `await` it in an async `setup` inside `Suspense`    | `Accessor<Awaited<T> \| undefined>` | `Deferred<Awaited<T>>`: `{ current, error, pending }` getters            | —                                                                   |
| pending on a streamed server render | the fallback, then the content                                               | the fallback, then the content       | no fallback: the bytes after `Await` wait                                  | the fallback, then the content      | the fallback; the client renders the value                               | the fallback                                                        |

`AwaitProps<T>` (React, Preact, Solid) and `AwaitOptions<T>` (html) type the props; `Deferred<T>` is Svelte's `useDeferred` result.

### `Time`, `TimeProps`

Renders `<time datetime="<ISO>" data-locale="<locale>" data-time-zone="<zone>">text</time>`. `datetime` is a `Date`, a number or a string; the `Intl.DateTimeFormatOptions` keys (`year`, `month`, `hour`, `dateStyle`, ...) choose the text, and every other prop goes to the element. The locale is `locale`, else the page's locale when `@hamur/i18n` is on, else the first `Accept-Language` tag, else `en`; the time zone is `timeZone`, else `i18n.timeZone`, else `UTC`. The server formats; the client starts from the same locale and render time, which `payload.state` carries, so the text matches and hydration finds no difference. On a cached path (the anonymous cache of [Storage and cache](/storage-and-cache)) the request has no `Accept-Language` unless the rule `varies` it, so the locale is `en` there.

`relative` prints `Intl.RelativeTimeFormat` text ("2 minutes ago", "in 3 days") with `numeric: "auto"`; the unit is the largest of year, month (30 days), day, hour, minute and second that fits, and the number is truncated. The browser refreshes it every `relativeInterval` milliseconds (default `60000`) after mount and stops when the component unmounts. An invalid `datetime` throws a `TypeError`. The html adapter returns the element with the server's text and does not refresh it: it has no component lifecycle.

```tsx
<Time datetime={post.publishedAt} dateStyle="long" />
<Time datetime={post.publishedAt} relative relativeInterval={30_000} />
<Time datetime={event.start} locale="ja-JP" timeZone="Asia/Tokyo" hour="numeric" minute="2-digit" />
```

|                  | React     | Preact    | Vue       | Solid     | Svelte    | html                  |
| ---------------- | --------- | --------- | --------- | --------- | --------- | --------------------- |
| form             | component | component | component | component | component | `Time(props): string` |
| `TimeProps` type | yes       | yes       | —         | yes       | —         | yes                   |

### `transitionName`

`transitionName(name)` gives an element a `view-transition-name`, so a view transition (`app.viewTransition`) morphs it between two pages instead of fading it with the page. It throws `TypeError('transitionName("1x") is not a CSS identifier')` for a name that is not a CSS `<custom-ident>`, and for `none`, `auto` and the CSS-wide keywords. Names are unique per page: two elements with the same name on one page make the browser skip the transition.

```tsx
<img src={post.cover} {...transitionName("hero")} />
```

|         | React                               | Preact                              | Vue                                 | Solid                                   | Svelte                      | html                        |
| ------- | ----------------------------------- | ----------------------------------- | ----------------------------------- | --------------------------------------- | --------------------------- | --------------------------- |
| returns | `{ style: { viewTransitionName } }` | `{ style: { viewTransitionName } }` | `{ style: { viewTransitionName } }` | `{ style: { "view-transition-name" } }` | `"view-transition-name: x"` | `"view-transition-name: x"` |
| use     | spread                              | spread                              | `v-bind`                            | spread                                  | `style={…}`                 | `style="${…}"`              |

### `LoadingIndicator`, `LoadingIndicatorProps`, `useLoadingIndicator`

`LoadingIndicator` renders one bar fixed at the top of the page, `<div data-hamur-loading-indicator aria-hidden="true">`, and shows the progress of a navigation or a form submission. Props: `color` (`"#2563eb"`), `errorColor` (`"#dc2626"`, used while `error` is true), `height` (`3`, pixels), `duration` (`2000`, ms the estimate takes to approach 100), `throttle` (`200`, ms a navigation runs before the bar shows) and `estimatedProgress(duration, elapsed)` (progress 0 to 100; the default is `(2 / Math.PI) * 100 * Math.atan((elapsed / duration) * 100 / 50)`). The server writes no `style` attribute, so a strict `style-src` is enough; the browser sets `position`, `width`, `height`, `background`, `opacity` and `view-transition-name: hamur-loading-indicator` through `element.style`. When a navigation ends the bar holds 100 for 500 ms, hides, and resets 400 ms later. A navigation that ends within `throttle` shows nothing, and `refresh()` and fetchers do not show it.

`useLoadingIndicator(options?)` returns the state and four methods. `options` are `duration`, `throttle`, `hideDelay` (`500`), `resetDelay` (`400`) and `estimatedProgress`. There is one state per app: the first `LoadingIndicator` or `useLoadingIndicator` call sets the options and later calls reuse it. `start()` begins, `finish({ force, error })` ends (`force` hides at once, `error` paints the bar with `errorColor`), `set(n)` sets the progress (0 to 100) and `clear()` stops everything and resets. On the server the state is `{ progress: 0, isLoading: false, error: false }` and the methods do nothing.

```tsx
;<LoadingIndicator color="#16a34a" height={4} />
const { progress, isLoading, error, start, finish, set, clear } = useLoadingIndicator()
```

|                                  | React     | Preact    | Vue           | Solid     | Svelte    | html                                                      |
| -------------------------------- | --------- | --------- | ------------- | --------- | --------- | --------------------------------------------------------- |
| `progress`, `isLoading`, `error` | values    | values    | readonly refs | accessors | getters   | getters read at paint                                     |
| `LoadingIndicator`               | component | component | component     | component | component | `LoadingIndicator(props): string`, no `estimatedProgress` |
| `LoadingIndicatorProps` type     | yes       | yes       | yes           | yes       | yes       | yes                                                       |

### `useAppUpdate`

`useAppUpdate()` tells a page that the server now runs another build of the app than the one the tab loaded. It returns `{ available, buildId, time, check }`: `available` is `true` while the last answer of the version file named another build id, and `false` again after a rollback to the tab's own; `buildId` and `time` (ms) are those of that other build, `undefined` while `available` is `false`. `check()` fetches `<baseURL>_version.json` now, resolves `available` and never rejects. The client checks on its own every `app.update.pollInterval` and when the tab becomes visible; `check()` is for a button. On the server and under `hamur dev` `available` is `false` and `check()` resolves `false`.

```tsx
const { available, check } = useAppUpdate()
```

|                                | React  | Preact | Vue           | Solid     | Svelte  | html                                                                                  |
| ------------------------------ | ------ | ------ | ------------- | --------- | ------- | ------------------------------------------------------------------------------------- |
| `available`, `buildId`, `time` | values | values | readonly refs | accessors | getters | getters, plus `subscribe(listener): () => void`; the page runs again when it hydrates |

The first read after hydration is `available: false` in every adapter. With `app.update.reloadOnNavigate` (default `true`) the next navigation after an update is known loads its target as a document, so the new build runs without a prompt.

### `RouteAnnouncer`, `useRouteAnnouncer`, `Announcer`, `useAnnouncer`, `RouteAnnouncerProps`

`RouteAnnouncer` renders the route announcer region, `<div id="__hamur_announcer" aria-live aria-atomic="true" role>`, inside the app, on the server too. `aria-live` is the `app.routeAnnouncer.politeness` (`"polite"` by default); `role` is `status` for `"polite"`, `alert` for `"assertive"` and absent for `"off"`. Props: `politeness` (pins `aria-live` and `role` over the configured one and the one `set` gives), `class` (`className` in React) and `style`. The server writes no `style` attribute of its own; the browser hides the region through `element.style` unless `class` or `style` is given. While one is mounted the navigator creates no region, and when the last one unmounts the navigator creates its own again.

`useRouteAnnouncer()` returns `{ message, politeness, set(message, politeness?), polite(message), assertive(message) }`. `message` is the text the region holds: empty during the 50 ms gap that clears it before every text, so the same text twice in a row is read twice. `set` without a `politeness` uses the configured one. During a navigation, before its announcement, a call replaces that navigation's text; at any other time it announces at once. On the server the calls do nothing.

`Announcer` renders two regions, `#__hamur_announcer_polite` (`aria-live="polite"`, `role="status"`) and `#__hamur_announcer_assertive` (`aria-live="assertive"`, `role="alert"`), both `aria-atomic="true"` and hidden the same way. `useAnnouncer({ politeness = "polite" })` returns `{ message, politeness, set(message, politeness = <option>), polite(message), assertive(message) }` for updates inside a page; `message` and `politeness` are those of the last call. The regions are created on `body` on the first call unless an `Announcer` is mounted. There is one announcer of each kind per app.

```tsx
;<RouteAnnouncer />
const { polite } = useRouteAnnouncer()
const { assertive } = useAnnouncer()
assertive("Saved")
```

|                               | React     | Preact    | Vue           | Solid     | Svelte    | html                                                   |
| ----------------------------- | --------- | --------- | ------------- | --------- | --------- | ------------------------------------------------------ |
| `message`, `politeness`       | values    | values    | readonly refs | accessors | getters   | getters                                                |
| `RouteAnnouncer`, `Announcer` | component | component | component     | component | component | `RouteAnnouncer(props): string`, `Announcer(): string` |
| `RouteAnnouncerProps` type    | —         | —         | —             | —         | —         | yes (`class` and `style` are strings)                  |

### `ErrorBoundary`, `ErrorBoundaryProps`

Catches render errors, in the browser and on the server, and renders the fallback with `{ error, reset }` (`ErrorBoundaryFallbackProps`). `reset` renders the children again; on the server it does nothing. The limits per library are in [Errors details](/api-reference/errors-details#errorboundary).

|                           | React                          | Preact   | Vue                          | Solid    | Svelte             | html                           |
| ------------------------- | ------------------------------ | -------- | ---------------------------- | -------- | ------------------ | ------------------------------ |
| form                      | class                          | class    | component                    | function | component          | function                       |
| `fallback`                | function returning `ReactNode` | function | function or `#fallback` slot | function | `fallback` snippet | function returning a string    |
| `ErrorBoundaryProps` type | yes                            | yes      | —                            | —        | —                  | yes (`children` is a function) |

Angular has no component for it: an Angular 22 `@boundary` is `ErrorBoundary`, and its `@error` block receives `$error` and `$reset`. The adapter's `ErrorHandler` reports an error that an `@boundary` caught to `app:error` once. On the server it also masks the error object `$error` is bound to, as `publicError` does for the other adapters' fallbacks: in a production build `error.message` is `Internal Server Error` for an error the app did not create, with no stack and no other own property. An `@boundary` catches no redirect and no `fatal` error: they fail the render, so the redirect is answered and the error page shows. The answer's status stays as it is, as with `ErrorBoundary` in the other adapters. On the client the `@error` block is created again, not hydrated (a limit of Angular 22.3), so its nodes are new ones.

```html
@boundary {
<app-chart />
} @error (let error = $error; let reset = $reset) {
<p>{{ error.message }}</p>
<button type="button" (click)="reset()">Retry</button>
}
```

@include samples/react/api-error-hooks.tsx

### `DefaultErrorPage`

The error page Hamur uses when the app has no `error` page: the status, the message and, in dev, the stack and a link to the page of the error's diagnostic code (`diagnosticURL` of `hamur/adapter`). Use it inside your own error page or boundary. It takes `{ error }`, an `ErrorPageProps` of `hamur/app`: the `status`, `message` and optional `stack` of the error.

### `rerunOnHydrate`

html only. `rerunOnHydrate(): void`, called during a server render, asks the browser to run the page function again when it hydrates, which a plain html page does not do (it adopts the server's HTML). A composable whose work happens only in the browser calls it: `useSyncedState` opens its socket, `@hamur/pwa/html`'s `usePwa()` attaches its listener, and `useHead`, `useSeoMeta` and `useHeadSafe` push their entries into the browser's head, so a later head update keeps their tags (`useServerHead` does not). It sets the app state key `hamur:rerun`; in the browser it does nothing.

### `HtmlProps`, `HtmlChildren`

html only. The props of a page or layout function: `route` (a `RouteValue`), `children` (the inner content, typed `string | HtmlChildren`), `error` and any prop a parent passed. `children` renders the inner level when it is turned into text, so a layout that destructures it can still wrap it in `ErrorBoundary`; use `${children}` or `String(children)` before you compare it or test it for emptiness, since `typeof children` is `"object"` and `children === "..."` is false. `HtmlChildren` is the exported type of that value: `toString()`, `valueOf()` and `toJSON()` return the text.

@include samples/api/adapters-html.ts

## Route and navigation

### `useRoute`

The current route: `path`, `fullPath` (`path` with `?query` and `#hash`, without `app.baseURL`), `params`, `query`, `hash`, `name`, `meta` and `matched`, a `RouteMatch[]` from `hamur/adapter`: one `{ name, path, meta }` per page from the outermost to the current one, where `path` is the pattern and `meta` that page's own `meta` export. `matched` is the same on the server and in the browser and holds no file path, so a page may render or serialise it. It also has `status`, `error` and `renderMode`. `status` is the error page's status while one is shown, else the status a loader set with `data(…, { status })`, else 200; a status a component sets with `setResponseStatus` is not reflected, so the server and the browser agree. `error` is what `useError()` gives, `undefined` unless an error page or a route boundary or not-found component is shown. `renderMode` is `"prerendered"` for a page the build wrote, `"spa"` for an SPA shell mounted in the browser and `"ssr"` otherwise, a client navigation of a server-rendered page included; on a static site a navigation that read a payload file says `"prerendered"`. They are set on the server and again after each navigation. `state` is the object stored with the history entry on screen by `navigate(to, { state })` or `pushState` (`{}` when none, and on the server), `key` that entry's history key (`""` on the server) and `navigationType` how it was reached: `"initial"` for the first page of the document (a reload too, which keeps `state`), `"push"`, `"replace"` or `"pop"`. `mask` is the path the address bar shows while the entry on screen is masked (`navigate(to, { mask })`), else `undefined`. It must be called inside a Hamur app or it throws.

`useRoute(name)` gives the route with the `params` and `search` of route `name` (`useRoute("blog-slug").params.slug` is a `string`); `name` is one of the route names `hamur typegen` wrote, else a `string`. It is type-only: it checks nothing at run time and never throws, so a page that is a child of `name`, a copy of it (an i18n locale) or on its way out still reads its route. Because of that, `route.name` keeps the type of any route name. `useRoute<"blog-slug">()` and `useRoute<Route.Name>()` are the same without an argument. `useRoute()` stays the union over all routes, narrowed by `route.name`, and `ReturnType<typeof useRoute>` is that union. A component that wraps `Link` types its prop as `LinkTarget<T>` (`NavItem<T extends string>(props: { to: LinkTarget<T> })`; Vue `generic="T extends string"`, Svelte `generics="T extends string"`), which checks as `Link` does.

|         | React        | Preact       | Vue                   | Solid                  | Svelte               | html                        |
| ------- | ------------ | ------------ | --------------------- | ---------------------- | -------------------- | --------------------------- |
| returns | `RouteValue` | `RouteValue` | reactive `RouteValue` | `Accessor<RouteValue>` | an object of getters | `RouteValue` of this render |

### `useResolvedPath`

`useResolvedPath(to, { relative? })` returns the app path (without `app.baseURL`) that a relative `to` leads to from the route: with `relative: "route"` against the path of the route's pattern filled with its params (on `/users/5/` with the pattern `/users/:id`, `".."` is `/users` and `"./edit"` is `/users/5/edit`; a catch-all adds its segments, an absent optional param none), else against `route.path` as a browser resolves a link. A `to` that starts with `/`, has a scheme, or is empty or `?`/`#`-only is returned as given. Inside an intercepted route's outlet the route is the outlet's.

|         | React    | Preact   | Vue                        | Solid                        | Svelte                       | html     |
| ------- | -------- | -------- | -------------------------- | ---------------------------- | ---------------------------- | -------- |
| `to`    | `string` | `string` | `MaybeRefOrGetter<string>` | `string \| Accessor<string>` | `string \| () => string`     | `string` |
| returns | `string` | `string` | `ComputedRef<string>`      | `Accessor<string>`           | `{ readonly value: string }` | `string` |

### `useRouter`

`navigate(to, { replace?, scroll?, external?, document?, shallow?, state?, refreshAll?, refresh?, keepFocus?, mask?, unmaskOnReload?, relative?, viewTransition?, block? })` and its alias `push`, `back()`, `forward()`, `go(delta)`, `replace(to, { scroll?, external? })`, `prefetch(to, { data? })`, `refresh()`, `revalidation`, `resolve(to)`, `beforeEach(guard)`, `afterEach(hook)`, `onError(handler)`, `isReady()`, `getRoutes()`, `hasRoute(name)`, `currentRoute`, `canGoBack()`, `pushState(url, state)` and `replaceState(url, state)`. `navigate`, `push` and `replace` resolve to `undefined` after the commit, the error page included, to `{ type: "cancelled" }` when a hook, a guard, a route middleware or a blocker stopped the navigation, and to `{ type: "superseded" }` when another one took over; a redirect gives the result of its target. `block: false` asks no [blocker](#useblocker-usepreventnavigate-blocker-blockerargs-useblockeroptions), nor the browser's dialog when the target loads as a document; guards still run. A target on another origin (`https://other.site`, `//other.site`, `\\other.site`) rejects with a `TypeError` unless `external: true` is given, which loads it in full; a scheme that is not in `app.linkProtocols` always rejects with a `HamurError` of status 400. `shallow: true` changes only the URL and `useRoute()` when the target is the page on screen. `refreshAll: true` runs every loader of the target, past a prefetched answer and the client data cache, and refreshes every mounted `useAsyncData`; `refresh: [key]` treats those loader dependencies as changed for this navigation, so a page on screen or a cached entry that declared one loads again; `keepFocus: true` leaves the focus where it is. `mask: "/photos"` (an app path, put under `app.baseURL` like `to`) renders `to` while the address bar shows `mask`; `useRoute()` is the route of `to`, with `mask` the path in the address bar. Back and forward to that entry render `to` again; a reload loads `mask` from the server, and with `unmaskOnReload: false` renders `to` again after it. A client navigation to a URL that an intercepting route (`app/pages/feed/@modal/(..)photo/[id].<ext>`) of a page on screen matches keeps that page, renders the intercepting route in its slot and shows the URL; back and forward restore it, a reload renders the URL's own page. `state` (also `replace(to, { state })`) is a serializable object (at most 65 536 characters serialized; the call rejects with a `TypeError` otherwise, before any guard) kept with the new history entry and read as `useRoute().state`; it survives a reload. Treat it as input: the user can replay or edit history entries. `prefetch(to, { data? })` resolves, never rejects, to `{ type: "loaded", data }` (a `load` or a read ran; `data` is the data of the `load` files that ran for this prefetch, so a layout or parent route the screen keeps is not in it), `{ type: "redirect", location }` or `{ type: "error", error }` (a `load` or a read redirected or failed), `{ type: "chunks" }` (the chunks are loaded and no `load` or read ran: `data: false`, neither on the route, reads that wait for the click, or a static build whose payload file says to reload) or `{ type: "skipped" }` (a target on another origin, no page, a malformed path, a route name or params that match no page, or a prefetch cancelled by a navigation to the same page); a chunk that fails to load gives `error` when no `load` ran. A prefetch of a URL a navigation is already loading joins that load and runs none. A target the navigator loads as a document (a `scripts: false` page, a path with a redirect rule) resolves to `{ type: "chunks" }` after adding one `<link rel="prefetch" as="document">` for its URL, runs no `load` of its own for a redirect rule or `data-hamur-reload`, and a link the speculation rules select adds none. The `load` result is held 30 seconds, or the `staleTime` of the page when that is longer, and the next `navigate()` to the same URL uses it once and runs no second `load`; a `redirect` or `error` result is not held. `data: false` loads the chunks only and calls no `load` and no handler. `canGoBack()` is false on the first entry of the session. `pushState(url, state)` (it throws for such a state, and for a scheme `app.linkProtocols` does not list) adds a history entry at the app path `url` (`""` keeps the URL) holding `state`, and `replaceState(url, state)` replaces the one on screen: no guard, middleware, loader or request runs, whatever page `url` matches, and the page on screen stays with `useRoute().state` set; back from it restores the earlier state, forward to it sets it again, and a reload of it loads its URL as a document. `to` is an app path, put under `app.baseURL` like a `Link`, or a `RouteLocation` (`{ name, params }`), which already carries the base; a string `to` of `navigate`, `push`, `replace` and `prefetch` is a typed path ([`LinkTarget`](/api-reference/app#apppath-externalurl-linktarget-hamurroutepaths-hamurlinkprotocols)), and `navigate`, `push` and `replace` take an external target only with `external: true`. `refresh()` runs the `load` files and the reads of the page on screen again and commits it in place, with no history entry, no scroll and the component state kept; two calls in a row share one request, and a call while a navigation or a submission runs does nothing. `refresh(key)` and `refresh([key, …])` re-run only the `load` files that declared one of the keys with `depends` (or fetched it with `ctx.fetch`) and refresh the async-data entries of those keys, and wait for a running navigation. `refresh(fn, input)` runs the reads on screen and refreshes the async-data entry of one call of a handler, or the reads of one call of a function of `app/`, `refresh(fn)` those of every input, and `refresh([fn, …])` those of several functions; a kept value of them that is not on screen is dropped. `revalidation` is `"loading"` while `refresh()` runs and `"idle"` otherwise; it is read when you access it, so use [`useNavigation`](#usenavigation), which follows it, for a view. `resolve(to)` gives `{ href, path, name?, params, query, hash }` of an app path or a `{ name, params }` location without navigating. `beforeEach(guard)` runs `guard(to, from)` on every client navigation after route middleware, in registration order: `false` cancels it (the URL and page stay; a back or forward is undone), an app path or a `{ name, params }` location redirects, a throw shows the error page. `afterEach((to, from, failure?) => …)` runs once per navigation, after the commit, or with `failure.type` `"cancelled"` or `"superseded"`; a hash-only `navigate`, a shallow one and `refresh()` run neither. `onError((error, to) => …)` gets every error a navigation shows or reloads for, before the error page. Each of the three returns its remover. `isReady()` resolves once the first page has hydrated or mounted. `getRoutes()` lists `{ name, path }` of every page route (no `meta`: it lives in the page module), `hasRoute(name)` checks one, `currentRoute` is the route on screen; there is no `addRoute`. On the server `prefetch` resolves to `{ type: "skipped" }`, `refresh` and `isReady()` resolve, `go` and the three registrations do nothing, `canGoBack()` is false, `resolve`, `getRoutes`, `hasRoute` and `currentRoute` work, and `revalidation` is `"idle"`; the other calls throw "only available in the browser". In html the calls throw `useRouter() navigates only in the browser` on the server.

|         | React       | Preact      | Vue         | Solid       | Svelte      | html        |
| ------- | ----------- | ----------- | ----------- | ----------- | ----------- | ----------- |
| returns | `RouterApi` | `RouterApi` | `RouterApi` | `RouterApi` | `RouterApi` | `RouterApi` |

@include samples/react/api-route.tsx

### `useNavigation`

`{ state, to?, type?, from?, complete?, revalidation? }`: whether a navigation is under way. While a navigation loads, `type`, `from` and `complete` are those of its [`Navigation`](#navigation-navigationtype-beforenavigatehook-navigatehook-afternavigatehook). `state` is `"idle"` or `"loading"`. `revalidation` is `"loading"` while `refresh()`, the refresh after a handler call, or the [background load](/api-reference/data-details#the-client-data-cache) of a page shown from kept data runs. A handler call from a `Form` or `useAction` is not a navigation: its state is `useAction(fn).pending`, `useForm(fn).pending` and `useFormStatus()`.

|         | React             | Preact            | Vue                                     | Solid                       | Svelte                      | html                             |
| ------- | ----------------- | ----------------- | --------------------------------------- | --------------------------- | --------------------------- | -------------------------------- |
| returns | `NavigationState` | `NavigationState` | `Readonly<ShallowRef<NavigationState>>` | `Accessor<NavigationState>` | `NavigationState` (getters) | `NavigationState` of this render |

@include samples/react/api-navigation.tsx

### `useLinkStatus`

`useLinkStatus()` returns `{ pending }` inside the children of a `Link`: whether a navigation is under way to that link, by the same rule as the marks the navigator puts on the `<a>` ([`linkPending`](/api-reference/adapter#linkpending-pendingclassattribute)): the navigation's target and the link's `href` have the same path and query, the hash left out. A redirect moves it to the links of the new target. It is false when no navigation runs, in the link of another target, outside any `Link`, and in the server render. html has no `useLinkStatus`: its link carries `aria-busy` and the pending class only.

|             | React                  | Preact                 | Vue                                 | Solid                            | Svelte                          | html |
| ----------- | ---------------------- | ---------------------- | ----------------------------------- | -------------------------------- | ------------------------------- | ---- |
| returns     | `{ pending: boolean }` | `{ pending: boolean }` | `{ pending: ComputedRef<boolean> }` | `{ pending: Accessor<boolean> }` | `{ readonly pending: boolean }` | —    |
| provided by | context                | context                | `provide` and `inject`              | context                          | context                         | —    |

```tsx
function Label({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus()
  return (
    <>
      {children}
      {pending ? " …" : null}
    </>
  )
}
// <Link to="/reports"><Label>Reports</Label></Link>
```

### `defineLink`, `useLink`, `LinkDefaults`, `UseLinkOptions`

`defineLink(defaults)` returns a `Link` with `defaults` over [`app.link`](/configuration): `activeClass`, `exactActiveClass`, `pendingClass`, `prefetchedClass`, `externalRelAttribute`, `prefetch`, `prefetchOn` and `prefetchDelay`. A prop on the element wins over both; a `Link` with neither `app.link` nor `defineLink` renders as it always did. `useLink(to, options?)` returns the [`LinkSlot`](/api-reference/adapter#linkslot) of a link to `to`, for an element that renders its own `<a>`: spread `attrs` on it (`href`, `data-hamur-prefetch`, `data-hamur-replace`, `aria-current`, the rest) and the navigator handles its click, or call `navigate(event)` from any element. `app.link` sets its defaults. `options` takes `replace`, `relative`, `query`, `state`, `scroll`, `keepFocus` and `viewTransition` (`UseLinkOptions`).

|                                 | React       | Preact      | Vue                                                                | Solid                                                     | Svelte                                                     | html                                                  |
| ------------------------------- | ----------- | ----------- | ------------------------------------------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------- |
| `useLink(to, options?)` returns | `LinkSlot`  | `LinkSlot`  | `ComputedRef<LinkSlot>`; `to` and `options` may be refs or getters | `Accessor<LinkSlot>`; `to` and `options` may be accessors | `LinkSlot` as getters; `to` and `options` may be functions | `LinkSlot`, a plain object read while the page paints |
| `defineLink(defaults)` returns  | a component | a component | a component                                                        | a component                                               | a component                                                | a function returning a string                         |

```tsx
const NavLink = defineLink({ activeClass: "current", prefetchOn: "visibility" })

function MyButtonLink({ to, children }: { to: string; children: ReactNode }) {
  const link = useLink(to)
  return (
    <a {...link.attrs} className="button">
      {children}
    </a>
  )
}
```

### `Navigate`, `NavigateProps`

`<Navigate to="/login" />` sends the visitor to `to`, an app path or a route location, checked like a `Link`'s `to`; `replace` replaces the history entry; `state` (`NavigateOptions["state"]`, a serializable object, as a `Link`'s `state`) is stored with the entry and the target reads it as `useRoute().state`. In the browser it calls [`navigateTo(to, { replace, state })`](#navigateto-navigatetooptions) once, after it mounted, and renders nothing. During server rendering it throws the redirect `navigateTo` throws there, so a document whose body has not started answers `302` with `location: <to>` under `app.baseURL` and no body; a `302` carries no state, so the target of a first request has `useRoute().state` `{}`. When a streamed React render already sent its shell and `Navigate` renders later (inside a `Suspense`), the stream ends with `<meta http-equiv="refresh" content="0; url=<to>">` and the client navigates when that part renders in the browser. `NavigateProps` is exported by React, Preact, Solid and html.

|      | React                     | Preact                    | Vue                                       | Solid                     | Svelte                                    | html                                                                        |
| ---- | ------------------------- | ------------------------- | ----------------------------------------- | ------------------------- | ----------------------------------------- | --------------------------------------------------------------------------- |
| form | component, renders `null` | component, renders `null` | component, props `to`, `replace`, `state` | component, renders `null` | component, props `to`, `replace`, `state` | `Navigate(props): string`, returns `""` and navigates once the page painted |

```tsx
export default function Old() {
  return <Navigate to="/new" replace state={{ from: "old" }} />
}
```

### `onBeforeNavigate`, `onNavigate`, `onAfterNavigate`

Run a function on each client navigation while the component is mounted, with the [`Navigation`](#navigation-navigationtype-beforenavigatehook-navigatehook-afternavigatehook). `onBeforeNavigate(fn)` runs before the guards of every navigation but the first, including `leave` when the document unloads; `navigation.cancel()` stops it, keeping the URL and the page (a back or forward is undone; for `leave` the browser asks the user to stay). `onNavigate(fn)` runs once the chunks and data are in, just before the new page is put on screen; a promise it returns is awaited. `onAfterNavigate(fn)` runs after the commit and the scroll, and once after the first page hydrated or mounted with `type: "enter"`. The order of one navigation is `page:beforeNavigate`, `onBeforeNavigate`, the guards, `page:start`, chunks and data, `onNavigate`, the history entry, the update, `page:finish`, the scroll, `page:rendered`, `onAfterNavigate`, `afterEach`. On the server they do nothing.

```ts
function onBeforeNavigate(fn: (navigation: Navigation) => void): void
function onNavigate(fn: (navigation: Navigation) => void | Promise<void>): void
function onAfterNavigate(fn: (navigation: Navigation) => void): void
```

|           | React              | Preact             | Vue         | Solid       | Svelte     | html                    |
| --------- | ------------------ | ------------------ | ----------- | ----------- | ---------- | ----------------------- |
| registers | in a layout effect | in a layout effect | `onMounted` | `onSettled` | `onMount`  | at once                 |
| removed   | on unmount         | on unmount         | on unmount  | on cleanup  | on destroy | by the returned remover |

```ts
onBeforeNavigate((navigation) => {
  if (dirty && !confirm("Leave without saving?")) navigation.cancel()
})
onAfterNavigate((navigation) => analytics.page(navigation.to?.path))
```

The same moments are DOM events on `document` for scripts outside the app: `hamur:beforenavigate` (cancelable, `preventDefault()` is `navigation.cancel()`), `hamur:navigate` and `hamur:afternavigate`, each a `CustomEvent` with `detail` `{ type, from, to, delta?, appId }`, `from` and `to` as full paths, `appId` the config `appId` of the app that navigated. See [Navigation](/api-reference/navigation-details#events).

### `onPageActivated`, `onPageDeactivated`

Run a function when the page the component belongs to is shown and hidden. `onPageActivated(fn)` runs after the component mounts and each time a **keep-alive page** (`meta.keepalive`, `app.keepalive`) is shown again; `onPageDeactivated(fn)` runs each time it is hidden by a navigation that keeps it, and when the component unmounts. A page that is not kept gets one of each, on mount and on unmount. Pause timers and subscriptions of a hidden page in `onPageDeactivated` and start them again in `onPageActivated`. On the server they do nothing.

```ts
function onPageActivated(fn: () => void): void
function onPageDeactivated(fn: () => void): void
```

|                | React                                                                                                       | Vue                                                     | Preact, Solid, Svelte                                                                                                                                                      |
| -------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a kept page    | inside `<Activity mode="hidden">`, which unmounts its effects: `fn` is a passive effect's setup and cleanup | inside `<KeepAlive>`: `onActivated` and `onDeactivated` | inside `<div hidden data-hamur-keepalive="<key>">`, still mounted: `fn` runs after the update that hides or shows the wrapper, and every hide of an update before any show |
| any other page | the same effect, on mount and unmount                                                                       | `onMounted` and `onUnmounted`                           | after mount (`useEffect`, `onSettled`, `onMount`) and on unmount                                                                                                           |

In Preact, Solid and Svelte a keep-alive page renders inside `<div data-hamur-keepalive="<key>" style="display:contents">` from the server render on, and the same `div` turns `hidden` (with no `style`) while the page is kept, so its effects, timers and subscriptions keep running: stop them in `onPageDeactivated`. The `div` is in the DOM, so a selector such as `main > article` does not match the page inside it. An html app keeps no page: `app.keepalive` warns at load with `app.keepalive has no effect in html apps (no component state)`, and a route with `meta.keepalive: true` logs once in the browser in dev `meta.keepalive of /x has no effect in html apps (no component state)`.

```ts
let timer: ReturnType<typeof setInterval> | undefined
onPageActivated(() => (timer = setInterval(tick, 1000)))
onPageDeactivated(() => clearInterval(timer))
```

### `disableScrollHandling`

Keeps the scroll position of the client navigation that runs: call it in `onNavigate`, `onAfterNavigate` or the setup of the page being navigated to. The same function as [`disableScrollHandling` of `hamur/app`](/api-reference/app#disablescrollhandling), re-exported by every adapter.

```ts
function disableScrollHandling(): void
```

### `onBeforeRouteLeave`, `onBeforeRouteUpdate`

Guard a navigation from a component while it is mounted (step 3 of the guards: after `onBeforeNavigate` and the blockers, before route middleware and `beforeEach`). `onBeforeRouteLeave(fn)` runs when the navigation leaves the route of the page the component belongs to (innermost route first); `onBeforeRouteUpdate(fn)` when that route stays with new own params or a new query (outermost first), also for a `shallow` navigation. `fn(to, from)` answers as a `beforeEach` guard: `false` cancels (the URL and the page stay; a back or forward is undone with `history.go`), an app path or a `{ name, params }` location redirects, a promise is awaited, a throw shows the error page. A hash-only navigation and a back or forward between entries of the page on screen run neither. A guard in a layout or the app root never runs; in html, where a page script registers it, it belongs to the page on screen when it registers. On the server they do nothing.

```ts
function onBeforeRouteLeave(
  fn: (to: ResolvedRoute, from: ResolvedRoute) => NavigationGuardResult | Promise<NavigationGuardResult>,
): void
function onBeforeRouteUpdate(
  fn: (to: ResolvedRoute, from: ResolvedRoute) => NavigationGuardResult | Promise<NavigationGuardResult>,
): void
```

|           | React              | Preact             | Vue         | Solid       | Svelte    | html        |
| --------- | ------------------ | ------------------ | ----------- | ----------- | --------- | ----------- |
| registers | in a layout effect | in a layout effect | `onMounted` | `onSettled` | `onMount` | at once     |
| returns   | `void`             | `void`             | `void`      | `void`      | `void`    | its remover |

```ts
onBeforeRouteLeave(() => !dirty || confirm("Leave without saving?"))
```

### `useBlocker`, `usePreventNavigate`, `Blocker`, `BlockerArgs`, `UseBlockerOptions`

Hold navigations away from the page while the component is mounted, usually while a form is dirty. `useBlocker(shouldBlock)` (or `{ shouldBlock, beforeUnload = true }`) asks `shouldBlock({ from, to, type })` before each navigation; when it is `true`, the navigation waits with `state` `"blocked"` and `location` the target route (`undefined` for a target that is no page) until you call `reset()` (it is cancelled: the URL and the page stay, a back or forward is undone, `state` turns `"unblocked"`) or `proceed()` (it goes on: `state` is `"proceeding"`, then `"unblocked"` once it ends). With `beforeUnload`, closing or reloading the tab while `shouldBlock({ from, to: null, type: "leave" })` is true shows the browser's own dialog; the listener is there only while it holds (asked again after each render, on input and after each navigation), and a form submission's own page load never shows it. A blocked navigation that another one replaces (a navigation let through, `refresh()`, a submission) turns `state` back to `"unblocked"`; a redirect of a navigation the blockers let go is not asked again. While a blocker waits, `useNavigation()` stays `idle`. `usePreventNavigate(fn)` registers `fn` itself: `true` blocks, `false` lets go, a promise is awaited. Blockers run after `onBeforeNavigate` and before `onBeforeRouteLeave`; every one must let a navigation go, the first that blocks ends the list. A form's navigation (a GET form, a submission and the navigation after it, `type: "form"`) is never blocked. On the server they do nothing.

```ts
interface BlockerArgs {
  from: ResolvedRoute
  to: ResolvedRoute | null
  type: NavigationType
}
interface UseBlockerOptions {
  shouldBlock: (args: BlockerArgs) => boolean
  beforeUnload?: boolean
}
interface Blocker {
  state: "unblocked" | "blocked" | "proceeding"
  location?: ResolvedRoute
  proceed(): void
  reset(): void
}
function useBlocker(options: ((args: BlockerArgs) => boolean) | UseBlockerOptions): Blocker
function usePreventNavigate(fn: (args: BlockerArgs) => boolean | Promise<boolean>): void
```

|                              | React     | Preact    | Vue                             | Solid               | Svelte              | html                                                                              |
| ---------------------------- | --------- | --------- | ------------------------------- | ------------------- | ------------------- | --------------------------------------------------------------------------------- |
| `useBlocker` returns         | `Blocker` | `Blocker` | `Readonly<ShallowRef<Blocker>>` | `Accessor<Blocker>` | `Blocker` (getters) | `Blocker` (getters) with `subscribe(listener)` and `remove()`, registered at once |
| `usePreventNavigate` returns | `void`    | `void`    | `void`                          | `void`              | `void`              | its remover                                                                       |

React and Preact read the newest `shouldBlock` of each render; Vue, Solid and Svelte the one given at setup, so read reactive state inside it. In html, `useBlocker`, `usePreventNavigate`, `onBeforeRouteLeave`, `onBeforeRouteUpdate` and `useSnapshot` called while a page renders in the browser are removed at the next paint (the next page or a repaint).

### `useSnapshot`, `SnapshotOptions`

Keep a value of the page per history entry, such as text typed into a form, while the component is mounted. When the page leaves an entry, `capture()` is stored under that entry and `key`; when back, forward or a reload of the tab brings the entry back, `restore(value)` runs once the page is on screen, or when the component mounts later (client-only, lazy, Suspense) before the next navigation. Values must be payload-serializable and at most 65 536 characters serialized; one that is not is logged and skipped. `capture()` decides what is stored in plain `sessionStorage`: never return secrets. A cookie change drops every stored value. They are kept in memory and, when the page is hidden, in `sessionStorage` item `hamur:snapshot`, for the last 100 entries; with no storage they live in memory only. On the server it does nothing.

```ts
interface SnapshotOptions<T> {
  capture: () => T
  restore: (value: T) => void
}
function useSnapshot<T>(key: string, options: SnapshotOptions<T>): void
```

|           | React              | Preact             | Vue         | Solid       | Svelte    | html        |
| --------- | ------------------ | ------------------ | ----------- | ----------- | --------- | ----------- |
| registers | in a layout effect | in a layout effect | `onMounted` | `onSettled` | `onMount` | at once     |
| returns   | `void`             | `void`             | `void`      | `void`      | `void`    | its remover |

```tsx
const note = useRef<HTMLTextAreaElement>(null)
useSnapshot("note", {
  capture: () => note.current?.value ?? "",
  restore: (value) => void (note.current && (note.current.value = value)),
})
```

```tsx
const blocker = useBlocker(() => dirty)
{
  blocker.state === "blocked" && (
    <dialog open>
      Leave without saving? <button onClick={blocker.proceed}>Leave</button>{" "}
      <button onClick={blocker.reset}>Stay</button>
    </dialog>
  )
}
```

### `usePoll`, `useOnline`

`usePoll(ms, { keys? })` calls `useRouter().refresh(keys)` every `ms` milliseconds while the document is visible and the browser is online, and stops when the component unmounts. Hiding the document stops the timer and showing it starts a new full interval; a tick while offline is skipped; a refresh that fails on the network keeps the page. Without `keys` it refreshes the loaders, the reads and the live `useAsyncData` entries; with `keys` it re-runs only the loaders that declared one of them. `ms` below 1000 throws `RangeError: usePoll() needs at least 1000 ms (got 200)` where the hook is called. On the server it starts nothing. `useOnline()` is `true` on the server and during hydration, then `navigator.onLine`, following the `online` and `offline` events.

|                     | React     | Preact    | Vue                      | Solid               | Svelte                        | html                                     |
| ------------------- | --------- | --------- | ------------------------ | ------------------- | ----------------------------- | ---------------------------------------- |
| `usePoll` returns   | `void`    | `void`    | `void`                   | `void`              | `void`                        | `() => void`, the stop function          |
| `useOnline` returns | `boolean` | `boolean` | `Readonly<Ref<boolean>>` | `Accessor<boolean>` | `{ readonly value }` (getter) | `{ readonly value }`, read when accessed |

```tsx
usePoll(5000, { keys: ["/api/todos"] })
const online = useOnline()
return online ? null : <p>You are offline.</p>
```

In html there is no unmount: keep the stop function and call it to end the poll. A second `usePoll` with the same `ms` and `keys` in the same app returns the running poll's stop function, so a page function that paints again does not start another timer; a navigation that leaves the page stops its polls, and on the server nothing is kept.

```ts
function usePoll(ms: number, options?: { keys?: string[] }): void // html: () => void
function useOnline(): boolean // see the table for the other shapes
```

### `useSyncedState`

The guide is [Realtime](/realtime#synced-state).

`useSyncedState(key, initial, { room? })` is the value of `key` in `room` shared through `server.syncedState` ([`syncedState`](/api-reference/app#syncedstate-syncedstate-syncedstateoptions) wrapped for each library); `room` defaults to `"default"`. A change in one page reaches every other page that uses the same room and key, and setting the value changes it locally at once. The server render shows `initial`, and so does hydration, so there is no mismatch; the shared value arrives after hydration, and no socket opens on the server. A component that unmounts stops receiving the key, and the last one to leave sends `unsub`.

|                             | React                     | Preact                    | Vue                | Solid                      | Svelte                                     | html                                                                 |
| --------------------------- | ------------------------- | ------------------------- | ------------------ | -------------------------- | ------------------------------------------ | -------------------------------------------------------------------- |
| `useSyncedState<T>` returns | `[T, (value: T) => void]` | `[T, (value: T) => void]` | `Ref<T>`, writable | `[Accessor<T>, Setter<T>]` | `{ value: T }`, reactive getter and setter | `{ get(): T; set(value: T): void; subscribe(callback): () => void }` |

```tsx
const [count, setCount] = useSyncedState("count", 0)
return <button onClick={() => setCount(count + 1)}>{count}</button>
```

In html there is no unmount: keep the function `subscribe` returns and call it to stop.

```ts
function useSyncedState<T>(key: string, initial: T, options?: { room?: string }): [T, (value: T) => void] // see the table for the other shapes
```

### `useSearch`

The validated search of the page on screen (`useRoute().search`) and a way to write it. `useSearch(select?)` returns `{ value, set }`: `value` is the search, or `select(search)` when given; a selection is compared by deep equality, so a component re-renders (react, preact) or a computed fires (vue, solid, svelte) only when the selected value changes. `set(next | (prev) => next, { replace = true })` navigates to the page on screen with that search, written through the search codec; a key is left out of the URL when validating the search without it gives the same value, so a key at its default never shows. `replace: false` pushes a history entry. The navigation runs guards and the loaders whose `searchKeys` changed. `useRouter().navigate({ query: (prev) => next })` does the same without the hook.

|         | React     | Preact    | Vue           | Solid      | Svelte | html                |
| ------- | --------- | --------- | ------------- | ---------- | ------ | ------------------- |
| `value` | the value | the value | `ComputedRef` | `Accessor` | getter | the value at render |

```tsx
const page = useSearch((search) => search.page)
return <button onClick={() => page.set((prev) => ({ ...prev, page: prev.page + 1 }))}>{page.value}</button>
```

`Link` takes `query={(prev) => next}` in all six: the href holds the query `next` makes from the search of the page on screen, with `to` as the path, and the link is marked `data-hamur-trim`. Clicking a marked link to the page on screen leaves out the keys at their default; the href itself keeps the whole query, which is correct and only longer, also with an asynchronous `search` schema.

```ts
function useSearch(select?: (search: Search) => S): {
  value: S
  set(
    next: Search | ((prev: Search) => Search),
    options?: { replace?: boolean },
  ): Promise<NavigationFailure | undefined>
}
```

### `useOptimistic`

`useOptimistic(value, reduce)` returns `reduce(value, pending)` while handler calls are pending, and `value` otherwise. `pending` is a list of [`PendingRun`](/api-reference/app#pendingrun), oldest first: every running `useAction` and `Form action={fn}` call (`{ fn, instance?, input, formData? }`). An entry stays until the refreshed data commits, so the value never falls back between the click and the new data; a `fail()`, an error or a redirect drops it at once. React passes the result through React's own `useOptimistic`. html has no `useOptimistic`; its scripts read `pendingRuns(app)` of `hamur/adapter`.

|         | React | Preact | Vue                   | Solid              | Svelte                  |
| ------- | ----- | ------ | --------------------- | ------------------ | ----------------------- |
| `value` | `T`   | `T`    | `MaybeRefOrGetter<T>` | `T \| Accessor<T>` | `T \| () => T`          |
| returns | `T`   | `T`    | `ComputedRef<T>`      | `Accessor<T>`      | `{ readonly value: T }` |

### `useAction`, `UseActionResult`

Calls a handler (`defineHandler`, see [`hamur/server`](/api-reference/server#definehandler-handler-handleroptions-handlermethod-batchhandleroptions-handlercache-handlerprerender-handlercontext-handlerinit-livehandleroptions-livehandler)) from a component and keeps its pending state, last value, last `fail()` and last error. `run(input)` calls the function and returns its value; calls of one hook run one after another, in the order of the `run` calls, and a failing call does not stop the ones behind it. After a success the route's loaders are fetched again (`useRouter().refresh()`) unless `refresh: false`; `pending` stays true until that has finished. `state` starts as `initial` (after a post without JavaScript to a `Form action={fn}` of this function, as that post's result, `failure` and `error` too) and is the value of the last successful call (the handler's value without its `fail()` results, `ActionValue<O>`), `failure` the `{ status, data }` of the last `fail()` (not an error, and nothing is refreshed; its type is the `fail()` calls in the handler's return, so `failure.data` has what they were given, and a handler that returns none gives `ActionFailure`, whose `data` is `unknown`), `error` the `HamurError` of the last failed call; the next call clears both; a redirect the function returns or throws is not an error (`error` and `onError` stay as they were, `run` rejects with the redirect). `reset()` returns `state` to `initial`, clears `error`, aborts the call that runs (its `signal`) and drops the ones waiting; none of them sets `state` or `error`, calls a callback or refreshes. A callback that throws is logged.

```ts
function useAction<I, O>(
  fn: Handler<I, O>,
  options?: {
    initial?: ActionValue<O>
    onSuccess?(value: ActionValue<O>): void
    onError?(error: HamurError): void
    refresh?: boolean
    instance?: string | number
  },
): {
  run(input: I): Promise<O>
  state: ActionValue<O> | undefined
  pending: boolean
  error: HamurError | undefined
  failure: FailureOf<O> | undefined
  reset(): void
}
```

|         | React              | Preact             | Vue             | Solid                                      | Svelte            | html                                         |
| ------- | ------------------ | ------------------ | --------------- | ------------------------------------------ | ----------------- | -------------------------------------------- |
| returns | object, re-renders | object, re-renders | reactive object | `run`, `reset` and an `Accessor` per field | object of getters | object at render, with `subscribe(listener)` |

```tsx
const add = useAction(addTodo)
return (
  <button disabled={add.pending} onClick={() => void add.run("Milk")}>
    Add
  </button>
)
```

`instance` keeps one store per (function id, instance); `Form action={fn} instance={key}` is the same store. `UseActionResult<I, O>` is the return type in React, Preact and Vue; Solid and Svelte return their own shapes. `run` rejects when the handler fails, so a call that does not read `error` ends with `.catch(() => {})`. On the server `state` is `initial` and `pending` is false. An html page has no component to keep the state in: `useAction(fn)` returns the same runner for the same function in one app, its options are the ones of the last call, and a script that wants to paint again calls `subscribe`.

### `useFormStatus`

The running submission of the `Form` the component is rendered in: `{ pending, data, action }`, `pending` true from the submit until the fresh data is on screen, `data` the `FormData` that was posted, `action` the app path and query it posted to. Outside a `Form`, for a form that is not posting and on the server it is `{ pending: false, data: null, action: null }`. html has no `useFormStatus`: the navigator sets `data-pending` on a `data-hamur-form` form while it posts, for CSS (`form[data-pending] button { opacity: .5 }`) or a page script.

```ts
function useFormStatus(): { pending: boolean; data: FormData | null; action: string | null }
```

|         | React  | Preact | Vue             | Solid                                      | Svelte            |
| ------- | ------ | ------ | --------------- | ------------------------------------------ | ----------------- |
| returns | object | object | reactive object | `{ pending, data, action }` of `Accessor`s | object of getters |

```tsx
function SaveButton() {
  const { pending } = useFormStatus()
  return <button disabled={pending}>Save</button>
}
```

### `useForm`

The field helpers and the runs of one handler: [`createForm(fn, options)`](/api-reference/app#createform-handlerform-handlerforminstance-handlerformoptions-fieldsof) over the adapter's state. `useForm(fn)` returns `{ fields, pending, result, for(key) }`. Spread `fields.title.as("text")` on an input to get `name`, `type`, the value of the last failed post and `aria-invalid="true"` while the field has an issue; `fields.title.issues()` lists them. `fields` is typed from `fn`'s input, `result` is what the last run returned (a `fail()` included), `pending` is true while a run of the handler is in flight, and `for(key)` is the store of `useAction(fn, { instance: key })`: with several forms of one handler on a page, give each `Form action={fn} instance={key}` and read `form.for(key).pending` and `.result`. A field's kind comes from `as()`. On the server `pending` is false.

```ts
function useForm<I, O>(
  fn: Handler<I, O>,
): {
  fields: FieldsOf<I>
  pending: boolean
  result: O | undefined
  for(key: string | number): { fields; pending; result }
}
```

|                     | React                                           | Preact             | Vue                                     | Solid              | Svelte             | html                                                 |
| ------------------- | ----------------------------------------------- | ------------------ | --------------------------------------- | ------------------ | ------------------ | ---------------------------------------------------- |
| `pending`, `result` | values                                          | values             | values (read in a render or a computed) | accessors          | getters            | values at render                                     |
| attributes          | `defaultValue`, `defaultChecked` (uncontrolled) | `value`, `checked` | `value`, `checked`                      | `value`, `checked` | `value`, `checked` | `value`, `checked`, written by you as `name="value"` |

React gives `defaultValue` and `defaultChecked` where the others give `value` and `checked`, because React reads a `value` without `onChange` as a read-only field; the server HTML has `value="kept"` all the same. html has no helper that writes the attributes: build the string from the object.

```tsx
const form = useForm(sendContact)
return (
  <Form action={sendContact}>
    <input {...form.fields.email.as("email")} />
    {form.fields.email.issues().map((issue) => (
      <p>{issue.message}</p>
    ))}
  </Form>
)
```

### `useData`

The data of the loader of the route that renders the component, `unknown` unless you pass the type. A route with no loader gets `null`. A layout without a `load` and the root component get `null`, and a parent route never sees the data of its child.

```ts
function useData<T = unknown>(...unknownRoute: UseDataArgs<T>): RouteLoaderData<T>
```

With the types `hamur typegen` wrote, a route name as the type argument gives that route's loader data: `useData<"blog-slug">().title` is what the `blog-slug` loader returns, and `useData<"nope">()` is a type error. Any other type argument is the data type, as before: `useData<{ a: string }>()`.

|         | React | Preact | Vue              | Solid         | Svelte                  | html |
| ------- | ----- | ------ | ---------------- | ------------- | ----------------------- | ---- |
| returns | `T`   | `T`    | `ComputedRef<T>` | `Accessor<T>` | `{ readonly value: T }` | `T`  |

`T` in the table is `RouteLoaderData<T>`.

@include samples/react/api-data.tsx

### `read`, `param`, `searchParam`, `Read`, `Reads`, `ReadSource`, `ReadInput`, `ReadContext`, `DataOf`

These are the names of [`hamur/app`](/api-reference/app#reads), exported by every adapter. `useData(reads)`, `injectData(reads)` in Angular, is typed as the data of the declaration, with no type written in the page. It gives that data in a page the server renders and in one the browser renders.

```ts
function useData<R extends Reads>(reads: R): DataOf<R>
```

It returns `DataOf<R>` in React, Preact and html, and the library's form of it elsewhere, as `useData()` does: `ComputedRef`, `Accessor`, `{ readonly value }`, or `Signal` in Angular.

### `useRouteData`, `useMatches`, `MatchedRoute`, `RouteDataName`, `RouteDataOf`

The explicit ways to read the loader data of a route other than your own: `useData()` stays scoped to the route that renders the component, and a layout or a parent page never sees its child's data through it. `useRouteData(name)` gives the loader data of the route `name` while that route is in the chain on screen, and `undefined` for a route that is not (a name that is no route included), so another page's data is never exposed. `useMatches()` gives `useRoute().matched`, outermost first, with each entry's `params` (the ones its path names) and `data` (its loader's data with the values of its [reads](/api-reference/app#reads) by name, `undefined` without either); layouts are not in the list. With the types `hamur typegen` wrote, `name` is checked against the routes that have a loader and the result is `LoaderData<name> | undefined`, so `useRouteData("nope")` is a type error; before that `name` is a `string` and the result `unknown`. The `data` of a `MatchedRoute` is loosely typed (`any`): check `name` before reading it. Both follow client navigations, a route kept across one, `refresh()` and `invalidate()`.

```ts
function useRouteData<N extends RouteDataName>(name: N): RouteDataOf<N>
function useMatches(): MatchedRoute[]
```

|                        | React            | Preact           | Vue                           | Solid                      | Svelte                               | html             |
| ---------------------- | ---------------- | ---------------- | ----------------------------- | -------------------------- | ------------------------------------ | ---------------- |
| `useRouteData` returns | `T`              | `T`              | `ComputedRef<T>`              | `Accessor<T>`              | `{ readonly value: T }`              | `T`              |
| `useMatches` returns   | `MatchedRoute[]` | `MatchedRoute[]` | `ComputedRef<MatchedRoute[]>` | `Accessor<MatchedRoute[]>` | `{ readonly value: MatchedRoute[] }` | `MatchedRoute[]` |

`T` in the table is `RouteDataOf<N>`. `MatchedRoute` is an entry of `route.matched` with `params` and `data`; `RouteDataName` and `RouteDataOf` are the types of `useRouteData` (see [`hamur/adapter`](/api-reference/adapter)).

```tsx
function Layout({ children }) {
  const titles = useMatches().map((match) => match.data?.title)
  return (
    <header>
      {titles.join(" / ")}
      {children}
    </header>
  )
}
```

### `useOutletContext`

The `context` of the nearest `Outlet` above the calling entry, `undefined` when none passed one. It is the way a layout hands a value to the pages and layouts below it without a route or a store. The type argument is not checked against what the `Outlet` passed.

```ts
function useOutletContext<T = unknown>(): T
```

|                            | React | Preact | Vue              | Solid         | Svelte                  | html |
| -------------------------- | ----- | ------ | ---------------- | ------------- | ----------------------- | ---- |
| `useOutletContext` returns | `T`   | `T`    | `ComputedRef<T>` | `Accessor<T>` | `{ readonly value: T }` | `T`  |

```tsx
function Layout() {
  return <Outlet context={{ user: "ada" }} />
}

function Page() {
  const { user } = useOutletContext<{ user: string }>()
  return <p>{user}</p>
}
```

### `useLayoutSegment`, `useLayoutSegments`

The path segments below the calling entry. `useLayoutSegments()` returns every one, outermost first, and `useLayoutSegment()` the first, or `null` when there is none: from the root layout at `/blog/hello` they are `["blog", "hello"]` and `"blog"`, from the `blog` page `["hello"]` and `"hello"`, from the `blog/[slug]` page `[]` and `null`. A pathless group between the entry and the page is reported as `(group)`. They follow client navigations.

With the name of a [slot](/api-reference/routing-details#slots) of the calling page they are the segments of the path that slot matched, below the page: on `dash.tsx` at `/dash/settings`, with a slot `team` that still shows `/dash/a`, `useLayoutSegments("team")` is `["a"]`. A slot that shows an intercepted page gives the whole path of that page (`["photo", "7"]`), and one that shows its `default` or nothing gives `[]` and `null`. So does a name with no slot, for which `hamur dev` warns `Outlet name "x" has no slot in <entry>`.

```ts
function useLayoutSegment(slot?: string): string | null
function useLayoutSegments(slot?: string): string[]
```

|                             | React            | Preact           | Vue                           | Solid                      | Svelte                               | html             |
| --------------------------- | ---------------- | ---------------- | ----------------------------- | -------------------------- | ------------------------------------ | ---------------- |
| `useLayoutSegment` returns  | `string \| null` | `string \| null` | `ComputedRef<string \| null>` | `Accessor<string \| null>` | `{ readonly value: string \| null }` | `string \| null` |
| `useLayoutSegments` returns | `string[]`       | `string[]`       | `ComputedRef<string[]>`       | `Accessor<string[]>`       | `{ readonly value: string[] }`       | `string[]`       |

### `useLayout`, `setPageLayout`

`useLayout()` is the layout the page renders in, `{ name, props }`: `name` is the layout's name, or `false` when the page renders without one, and `props` what the layout gets. The layout is the first that is set of a `setPageLayout` call of this navigation, the merged `meta.layout`, the route rule's `appLayout` and `"default"` when `app/layouts/default.<ext>` exists. It follows client navigations (html: the value at render).

`setPageLayout` is the function of `hamur/app`, re-exported by every adapter (see [`setPageLayout`](/api-reference/app#setpagelayout)). The layout gets `props` as its props: React, Preact and Solid props, Vue props (declare them with `defineProps`), Svelte `$props()`, and the html layout's argument.

```ts
function useLayout(): { name: string | false; props: Record<string, unknown> }
```

|                     | React             | Preact            | Vue                            | Solid                       | Svelte                                | html              |
| ------------------- | ----------------- | ----------------- | ------------------------------ | --------------------------- | ------------------------------------- | ----------------- |
| `useLayout` returns | `{ name, props }` | `{ name, props }` | `ComputedRef<{ name, props }>` | `Accessor<{ name, props }>` | `{ readonly value: { name, props } }` | `{ name, props }` |

### `useMarkdownPage`

`useMarkdownPage()` is the `markdownPage` of the Markdown or MDX page on screen, `{ frontmatter, headings, toc }`, for a layout or template that renders a table of contents. `headings` lists each heading as `{ depth, id, text }`, and `toc` nests those the `markdown.toc` depth keeps as `{ id, text, depth, children }`. It is `undefined` when the page is neither, and follows client navigations (html: the value at render). Outside an app it throws `useMarkdownPage() must be used inside a Hamur app`. A Markdown or MDX page sets it for the layout above it as for any component below; [Markdown](/markdown#mdx-imports) has a layout that renders it.

```ts
function useMarkdownPage(): { frontmatter: Record<string, unknown>; headings: MdHeading[]; toc: TocLink[] } | undefined
```

|                           | React                       | Preact                      | Vue                                      | Solid                                 | Svelte                                          | Qwik                                            | html                        |
| ------------------------- | --------------------------- | --------------------------- | ---------------------------------------- | ------------------------------------- | ----------------------------------------------- | ----------------------------------------------- | --------------------------- |
| `useMarkdownPage` returns | `MarkdownPage \| undefined` | `MarkdownPage \| undefined` | `ComputedRef<MarkdownPage \| undefined>` | `Accessor<MarkdownPage \| undefined>` | `{ readonly value: MarkdownPage \| undefined }` | `{ readonly value: MarkdownPage \| undefined }` | `MarkdownPage \| undefined` |

`MarkdownPage` stands for `{ frontmatter, headings, toc }`. In Angular, `injectMarkdownPage()` returns a signal of it, as the table of the Angular section shows.

### `addRouteMiddleware`

`addRouteMiddleware` is the function of `hamur/app`, re-exported by every adapter (see [`addRouteMiddleware`](/api-reference/app#addroutemiddleware)). Call it in an app plugin with the plugin's `{ app }`; it returns the function that removes the middleware.

### `injectRoute`, `injectRouter`, `injectNavigation`, `injectLink`, `injectLinkStatus`, `injectResolvedPath`, `injectOutletContext`, `injectLayout`, `injectLayoutSegment`, `injectLayoutSegments`, `injectMarkdownPage`, `injectSearch`, `injectBlocker`, `injectPreventNavigate`, `injectMatches`, `injectRouteData`

Angular only. Each is the `use…` name of the same section, called in an injection context (a constructor, a field initializer, a factory or `runInInjectionContext`); outside one it throws Angular's `NG0203: injectRoute() can only be used within an injection context …`, naming the function. What changes returns a signal that follows every navigation.

| `use…`                                                               | Angular                                                                                    |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `useRoute(name?)`                                                    | `injectRoute(name?): Signal<RouteValue>`; one signal per component                         |
| `useRouter()`                                                        | `injectRouter(): RouterApi`                                                                |
| `useNavigation()`                                                    | `injectNavigation(): Signal<NavigationState>`                                              |
| `useLink(to, options?)`                                              | `injectLink(to, options?): Signal<LinkSlot>`; `to` and `options` are values or functions   |
| `useLinkStatus()`                                                    | `injectLinkStatus(): { pending: Signal<boolean> }`, inside the content of a `Link`         |
| `useResolvedPath(to, { relative? })`                                 | `injectResolvedPath(to, { relative? }): Signal<string>`                                    |
| `useOutletContext<T>()`                                              | `injectOutletContext<T>(): Signal<T>`                                                      |
| `useLayout()`, `useLayoutSegment(slot?)`, `useLayoutSegments(slot?)` | `injectLayout()`, `injectLayoutSegment(slot?)`, `injectLayoutSegments(slot?)`, signals     |
| `useMarkdownPage()`                                                  | `injectMarkdownPage(): Signal<MarkdownPage \| undefined>`                                  |
| `useSearch(select?)`                                                 | `injectSearch(select?): { value: Signal<S>; set }`                                         |
| `useBlocker(options)`, `usePreventNavigate(fn)`                      | `injectBlocker(options): Signal<Blocker>`, `injectPreventNavigate(fn)`                     |
| `useMatches()`, `useRouteData(name)`                                 | `injectMatches(): Signal<MatchedRoute[]>`, `injectRouteData(name): Signal<RouteDataOf<N>>` |

`Link` is the directive `a[hamurLink]`: `hamurLink` takes the path or the route location, and `replace`, `prefetch`, `prefetchOn`, `prefetchDelay`, `viewTransition`, `query`, `state`, `relative`, `mask`, `unmaskOnReload`, `activeClass`, `exactActiveClass`, `pendingClass`, `prefetchedClass`, `ariaCurrentValue`, `external`, `noRel`, `scroll` and `keepFocus` are its inputs, `beforeNavigate` its output. `Outlet` is the component `hamur-outlet` with the inputs `name` and `context`, and `Navigate` the component `hamur-navigate` with `to`, `replace` and `state`. `onBeforeNavigate`, `onNavigate`, `onAfterNavigate`, `onBeforeRouteLeave`, `onBeforeRouteUpdate`, `injectBlocker` and `injectPreventNavigate` unregister when the component is destroyed.

### `injectData`, `injectAsyncData`, `injectFetch`, `injectLazyAsyncData`, `injectLazyFetch`, `injectNuxtData`, `AsyncDataResource`, `InjectAsyncDataOptions`, `InjectFetchOptions`

Angular only. The data functions of the sections above, in an injection context. `injectData<T>()` returns `Signal<RouteLoaderData<T>>`, `null` for a route with no loader. The keyed ones take what `useAsyncData` and `useFetch` take; a key, a `url`, an `input`, a `query` or a `body` may be a signal or a function, and `watch` is a list of them. They return an `AsyncDataResource<T>`.

```ts
interface AsyncDataResource<T, D = undefined> extends Resource<T | D> {
  refresh(): Promise<void>
  clear(): void
}
```

`AsyncDataResource` is Angular's `Resource` (`value`, `status`, `error`, `isLoading`, `snapshot`, `hasValue()`) with `refresh()` and `clear()`. The core's `idle`, `pending`, `success` and `error` are Angular's `idle`, `loading` (`reloading` while there is a value), `resolved` and `error`. As with Angular's own resources, `value()` throws the error of a failed entry; read `error()` or `hasValue()` first.

| `use…`                                                | Angular                                                                                |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `useData<T>()`                                        | `injectData<T>(): Signal<RouteLoaderData<T>>`                                          |
| `useData(reads)`                                      | `injectData(reads): Signal<DataOf<R>>`, not usable before the next release             |
| `useAsyncData(key \| fn, handler \| input, options?)` | `injectAsyncData(…): AsyncDataResource<T, D>`                                          |
| `useFetch(url, options?)`                             | `injectFetch(url, options?): AsyncDataResource<T, D>`                                  |
| `useLazyAsyncData(…)`, `useLazyFetch(…)`              | `injectLazyAsyncData(…)`, `injectLazyFetch(…)`: `lazy: true`                           |
| `useNuxtData(key \| fn, input?)`                      | `injectNuxtData(key \| fn, input?): AsyncDataResource<T>`: the entry another call made |

A page's data holds the render: the server HTML and the payload hold it, and a client navigation settles before `update` resolves. A `lazy` entry is waited for on the server and not in the browser; `server: false` runs in the browser only. `clearState` and `callOnce` keep their names and need an injection context.

### `injectState`, `injectCookie`

Angular only. `injectState<T>(key, init?): WritableSignal<T>` is `useState`: the value is in the payload, and a `set` or `update` writes the store, so every reader of the key follows. `injectCookie<T>(name, options?): WritableSignal<T | undefined>` is `useCookie` (`WritableSignal<T>` with `default`); a write sets the cookie and `undefined` deletes it. Neither takes the `watch` option of Vue's `useCookie`: a signal's value is replaced, not changed in place.

### `injectHead`, `injectSeoMeta`, `injectHeadSafe`, `injectServerHead`, `injectServerSeoMeta`

Angular only. They take the input or a function that returns it. A function is read in an `effect`, so the entry follows the signals it reads; in the browser the entry is removed when the component is destroyed. The `HeadTitle` to `BodyAttrs` components are not exported: each would add a host element, and `injectHead` is the form.

```ts
injectHead(() => ({ title: this.data().title }))
```

A script of its own is named the same way, with the import `./copy.ts?script` ([A script of your own](/head#a-script-of-your-own)):

```ts
import copy from "./copy.ts?script"

injectHead({ script: [copy] })
```

### `injectApp`, `injectRuntimeConfig`, `injectSiteConfig`, `injectRuntimeHook`, `injectReportWebVitals`, `injectPreviewMode`, `injectOnline`, `injectAppUpdate`, `injectRequestEvent`, `injectRequestHeaders`, `injectRequestHeader`, `injectRequestURL`, `injectRequestFetch`, `injectResponseHeader`

Angular only. The app, config and request functions in an injection context: `useApp`, `useRuntimeConfig`, `useSiteConfig`, `useRuntimeHook`, `useReportWebVitals`, `usePreviewMode`, `useOnline`, `useAppUpdate`, `useRequestEvent`, `useRequestHeaders`, `useRequestHeader`, `useRequestURL`, `useRequestFetch` and `useResponseHeader`. `injectRuntimeHook` and `injectReportWebVitals` end with the component; `injectOnline` and `injectAppUpdate` return signals that hold their first value until the first render is done, so the server HTML and the hydration agree. `injectResponseHeader(name)` is a `WritableSignal<string | undefined>`. `setResponseStatus(status, text?)` and `onAppReady(fn)` keep their names and need an injection context; `HttpStatusCode` and `HttpHeader` are not exported.

### `injectError`

Angular only. `injectError(): Signal<ErrorPageProps | null>` is `useError`, in an injection context: inside a route boundary or a not-found component and below it, the boundary's error; in the layout and the pages above it the error that boundary shows; elsewhere the app's error, `null` when there is none. `clearError`, `notFound`, `forbidden`, `unauthorized`, `permanentRedirect`, `showError` and `navigateTo` are the functions of `hamur/app`, re-exported as in the other adapters.

A route boundary (`dash.error.ts`) and a not-found component (`_not-found.ts`) are components like any page: they read the error with `injectError()` and may declare the inputs `error` and `clearError`. A level creates its page with `createComponent` and catches what its constructor or its checks throw; the covering boundary renders in the page's place, the layouts and parent pages above stay. A throw with no covering boundary goes up to the `@boundary` or the level above, and from the first level to the error page.

```ts
@Component({
  template: `<h2>{{ error()?.status }}</h2>
    <button type="button" (click)="retry()">Retry</button>`,
})
export default class DashError {
  readonly error = injectError()
  retry() {
    void clearError()
  }
}
```

### `injectForm`, `injectAction`, `injectOptimistic`, `injectFormStatus`, `injectPoll`, `injectSyncedState`, `injectSnapshot`, `InjectActionResult`, `InjectFormResult`, `InjectFormInstance`

Angular only. `Form` is the directive `form[hamurForm]`: `hamurForm` takes a handler, or the path or route location of a `GET` form (no value is the page on screen), and `method`, `encType`, `replace`, `reset`, `reloadDocument`, `refresh`, `restore`, `scroll`, `keepFocus`, `viewTransition` and `instance` are its inputs; a submission calls the handler the input holds at that moment. It writes the attributes the other adapters' `Form` writes, so a handler's form posts to the page with `_fn=<id>` without JavaScript, and with JavaScript the directive calls the handler's stub. A path with `method="post"` throws the `TypeError` of `Form`.

With `FormsModule` (or `ReactiveFormsModule`) in a component's `imports`, Angular's `NgForm` takes every `<form>` of that template: it prevents the submission and adds `novalidate`. A Hamur form there carries `ngNoForm`, so the submission reaches Hamur and the browser's validation stays:

```ts
@Component({
  imports: [FormsModule, Form],
  template: `<form [hamurForm]="createTodo" ngNoForm>
    <input name="title" required />
    <button>Add</button>
  </form>`,
})
export default class Todos {
  readonly createTodo = createTodo
}
```

The functions run in an injection context and return signals.

| `use…`                         | Angular                                                                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `useForm(fn)`                  | `injectForm(fn): InjectFormResult<I, O>`: `fields`, and `pending` and `result` as signals; `for(key)` is an `InjectFormInstance`. A field's reads follow the store |
| `useAction(fn, options?)`      | `injectAction(fn, options?): InjectActionResult<I, O>`: `run`, `reset`, and `state`, `pending`, `error` and `failure` as signals                                   |
| `useOptimistic(value, reduce)` | `injectOptimistic(value, reduce): Signal<T>`; `value` is a value or a function, read in a `computed`                                                               |
| `useFormStatus()`              | `injectFormStatus(): Signal<FormStatus>`, in a component inside the `Form`; idle elsewhere                                                                         |
| `usePoll(ms, { keys? })`       | `injectPoll(ms, { keys? })`: polls from the first render until the component is destroyed                                                                          |
| `useSyncedState(key, initial)` | `injectSyncedState(key, initial, options?): WritableSignal<T>`; `initial` until the first render is done                                                           |
| `useSnapshot(key, options)`    | `injectSnapshot(key, { capture, restore })`, registered from the first render until the component is destroyed                                                     |

### `DevOnly`, `Time`, `LoadingIndicator`, `RouteAnnouncer`, `Announcer`, `transitionName`, `onPrehydrate`, `onPageActivated`, `onPageDeactivated`, `injectDeferred`, `injectHydrated`, `injectId`, `injectLoadingIndicator`, `injectRouteAnnouncer`, `injectAnnouncer`, `LoadingIndicatorOptions`, `LoadingIndicatorProps`, `AnnouncerPoliteness`, `RouteAnnouncerPoliteness`

Angular only. The client parts of the other sections, in Angular's forms. There is no `ClientOnly`, `Await` or `defineLazyHydrationComponent`: Angular's `@defer` does their work.

| Name                                                | Angular                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ClientOnly`                                        | not exported: `@defer (on immediate) { … } @placeholder { fallback }`; the server writes the placeholder, the content renders after hydration and at once after a client navigation                                                                                                                                                                                                                                                                                               |
| `Await`, `useDeferred`                              | `injectDeferred<T>(promise): Resource<T>`, read with `@if (value.hasValue()) … @else if (value.error()) … @else …`; the server render waits for the value, so the fallback is never sent first                                                                                                                                                                                                                                                                                    |
| `defineLazyHydrationComponent`                      | not exported: `@defer (hydrate on viewport) { <app-comments /> }`. `load` is `hydrate on immediate`, `idle` is `hydrate on idle`, `visible` is `hydrate on viewport`, `interaction` is `hydrate on interaction`, `{ time }` is `hydrate on timer(<n>ms)`, `{ media }` is `hydrate when` a signal of `matchMedia`, `never` is `hydrate never`. There is no `onHydrated`: the deferred component's `afterNextRender` runs then. A fetch inside `hydrate never` stays in the payload |
| `DevOnly`                                           | the structural directive `[hamurDevOnly]`: `<p *hamurDevOnly>…</p>` renders only in a dev build. A production client keeps the code of what it names: a component in a template is a static import                                                                                                                                                                                                                                                                                |
| `useHydrated()`                                     | `injectHydrated(): Signal<boolean>`                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `useId()`                                           | `injectId(): string`, `<APP_ID>-<n>` from a counter of the app, the same in the server HTML and in hydration                                                                                                                                                                                                                                                                                                                                                                      |
| `onPrehydrate(fn)`                                  | `onPrehydrate(fn): string \| undefined` in an injection context; bind the result with `[attr.data-hamur-p]`                                                                                                                                                                                                                                                                                                                                                                       |
| `transitionName(name)`                              | `{ "view-transition-name": name }` for `[style]`; a name that is no CSS identifier throws `TypeError`                                                                                                                                                                                                                                                                                                                                                                             |
| `onPageActivated(fn)`, `onPageDeactivated(fn)`      | the same names, in an injection context. A page whose route has `meta.keepalive` is kept in `<div data-hamur-keepalive="<key>">`, `hidden` while kept, so its component instances stay; the hooks run after the page's first render and on each show, and on each hide and on destroy                                                                                                                                                                                             |
| `Time`                                              | the directive `time[hamurTime]`: `<time [hamurTime]="date" locale="en" dateStyle="medium" relative></time>`; `hamurTime` is a `Date`, a number or a string, and the other inputs are `locale`, `timeZone`, `relative`, `relativeInterval` and the `Intl.DateTimeFormat` options                                                                                                                                                                                                   |
| `LoadingIndicator`, `useLoadingIndicator(options?)` | the component `hamur-loading-indicator` (inputs `color`, `errorColor`, `height`, `duration`, `throttle`, `estimatedProgress`) and `injectLoadingIndicator(options?: LoadingIndicatorOptions)`: `progress`, `isLoading` and `error` as signals, and `start`, `finish`, `set`, `clear`                                                                                                                                                                                              |
| `RouteAnnouncer`, `useRouteAnnouncer()`             | the component `hamur-route-announcer` (input `politeness: RouteAnnouncerPoliteness`) and `injectRouteAnnouncer()`: `message` and `politeness` as signals, and `set`, `polite`, `assertive`                                                                                                                                                                                                                                                                                        |
| `Announcer`, `useAnnouncer(options?)`               | the component `hamur-announcer` and `injectAnnouncer({ politeness?: AnnouncerPoliteness })`: `message` and `politeness` as signals, and `set`, `polite`, `assertive`                                                                                                                                                                                                                                                                                                              |
| `MarkdownRenderer`, `MarkdownRendererProps`         | the component `hamur-markdown` with the inputs `value`, `components` and `raw` of `MarkdownRendererProps`. It makes the elements itself and the host is `ngSkipHydration`; a component node gets its props as inputs and its slots in the `ng-content` selected by `[name]` or `[slot=name]`                                                                                                                                                                                      |

`?component` SVG files and Markdown pages are generated standalone components that Angular compiles with the app. An SVG component has no selector and one input, `title`: render it with `NgComponentOutlet`, `*ngComponentOutlet="Logo; inputs: { title: 'Logo' }"`. A `<Name>.client.ts` or `<Name>.server.ts` component keeps its selector and inputs in templates; the build takes them from the compiled component, and the component is a default export.

```ts
@Component({
  imports: [Time],
  template: `
    <time [hamurTime]="post.date" dateStyle="medium"></time>
    @defer (hydrate on viewport) {
      <app-comments [post]="post.id" />
    } @placeholder {
      <p>Comments</p>
    }
  `,
})
export default class Post {}
```

## Errors

### `useError`

The error being shown, or `undefined`. An error page reads it, and so does a route boundary (`<page>.error.<ext>`), a not-found component (`<page>.not-found.<ext>`, `_not-found.<ext>`) and any component below them: there it is the boundary's error, whether a load or a render below the boundary failed. When the error is known before the render starts (a URL no page matches, or a load, middleware or search schema that failed), the layout and the pages above the boundary read it too, so a layout can drop its page chrome on a 404. An error a component throws while rendering is caught after the layout has rendered, and only the boundary and what is below it read it. Qwik's `useError` reads the boundary's error alone. Every adapter types it with `ErrorPageProps` of `hamur/app`: `{ status, message, data?, route?, stack? }`. Once a page exports `Errors`, the type is [`RouteError`](/api-reference/adapter#routeerror): checking `error.route` and `error.status` narrows `data` to what that page declares for that status.

|         | React                     | Preact                    | Vue                                   | Solid                               | Svelte                                        | html                      |
| ------- | ------------------------- | ------------------------- | ------------------------------------- | ----------------------------------- | --------------------------------------------- | ------------------------- |
| returns | `RouteError \| undefined` | `RouteError \| undefined` | `ShallowRef<RouteError \| undefined>` | `Accessor<RouteError \| undefined>` | `{ readonly value: RouteError \| undefined }` | `RouteError \| undefined` |

### `clearError`

The function of `hamur/app`, re-exported by every adapter: clears the error and navigates to `redirect` or renders the current URL again, its loads included. In a route boundary it is the retry: the page shows when the rerun succeeds, and the boundary again when it fails.

```ts
function clearError(options?: { redirect?: string }): Promise<void>
```

### `notFound`, `forbidden`, `unauthorized`, `permanentRedirect`

The functions of `hamur/app`, re-exported by every adapter (see [`notFound`, `forbidden`, `unauthorized`](/api-reference/app#notfound-forbidden-unauthorized) and [`permanentRedirect`](/api-reference/app#permanentredirect)); a route boundary shows what they throw.

### `showError`

The function of `hamur/app`, re-exported by every adapter: renders the error page without changing the URL; on the server it throws, so the error page answers.

```ts
function showError(error: unknown): void
```

### `navigateTo`, `NavigateToOptions`

The function of `hamur/app`, re-exported by every adapter.

`navigateTo(to, options?)` goes to `to`, an app path, a URL or a route location. `state` is a serializable object stored with the history entry, read at the target as `useRoute().state`, as in `navigate(to, { state })`; on the server a redirect carries none. In the browser it calls `navigate`, or `replace` with `replace: true`, and resolves when the navigation ends, with what `navigate` resolves to: `undefined`, or a `NavigationFailure` when it was cancelled or superseded; `block: false` asks no navigation blocker; a target on another origin throws a `TypeError` unless `external: true`; `document: true` loads the target with `location.assign` (`location.replace` with `replace`) instead. On an [island page](/islands-and-streaming#swaps-and-partials) it swaps when the page has `data-hamur-swap` and loads the document otherwise. During server rendering, and in route middleware on the server and in the browser, it throws the redirect that `redirect(to, { status: redirectCode, external })` returns, so `return navigateTo("/login")` and `await navigateTo("/login")` both end the middleware; `redirectCode` defaults to 302. With `open: { target, windowFeatures? }`, in the browser it calls `window.open(href, target, features)` instead and navigates nowhere: `href` is the target under `app.baseURL`, and the features are `key=value` joined with `,`, `true` written `yes` and `false` written `no` (`{ noopener: true, width: 400 }` is `"noopener=yes,width=400"`), led by `noopener=yes,noreferrer=yes` unless `windowFeatures` names `noopener` or `noreferrer`, so the new window gets no `window.opener`; the `external` rule still applies. On the server `open` is ignored (dev logs `[hamur] navigateTo() open is ignored on the server`).

```ts
function navigateTo(
  to: string | RouteLocation,
  options?: {
    replace?: boolean
    external?: boolean
    document?: true
    block?: boolean
    redirectCode?: number
    state?: Record<string, unknown>
    open?: { target: string; windowFeatures?: Record<string, string | number | boolean> }
  },
): Promise<NavigationFailure | undefined>
```

## App

### `useApp`

The app context. Returns `AppContext` in every library.

### `AngularSetup`

Angular only. What `app.adapter` is in an Angular app and what the `app:adapter` hook receives, once per request on the server and once per page load in the browser, before the application is created: `{ providers: Array<Provider | EnvironmentProviders>; readonly injector: EnvironmentInjector | undefined }`. A plugin pushes Angular providers into `providers`, and a page injects them; `injector` is the application's injector once it is bootstrapped.

```ts
export default definePlugin((app) => {
  app.hooks.hook("app:adapter", (setup) => {
    ;(setup as AngularSetup).providers.push(provideHttpClient(withFetch()))
  })
})
```

### `useRuntimeHook`

`useRuntimeHook(name, fn)` adds `fn` to `useApp().hooks` under `name` (a key of [`AppHooks`](/api-reference/app#apphooks-hooks-pagehookinfo-beforenavigateinfo)) and removes it when the caller goes away, so a component's `page:finish` hook is not called after a navigation unmounted it. `app.hooks.hook` in a component stays after it unmounted; this call does not. It returns nothing.

```tsx
useRuntimeHook("page:finish", (route) => track(route.name))
```

|              | React                | Preact               | Vue              | Solid       | Svelte      | html                                                                   |
| ------------ | -------------------- | -------------------- | ---------------- | ----------- | ----------- | ---------------------------------------------------------------------- |
| removed when | the effect cleans up | the effect cleans up | `onScopeDispose` | `onCleanup` | `onDestroy` | the navigator leaves the page, before the next page's `adapter.update` |

### `useReportWebVitals`

`useReportWebVitals(fn)` adds `fn` to the `app:vital` hook with `reportWebVitals` of [`hamur/app`](/api-reference/app#reportwebvitals-webvitalmetric-webvitalnavigationtype) and removes it when the caller goes away, as `useRuntimeHook` does. `fn` gets a `WebVitalMetric`. The first call loads the vitals collector; a value reported before the call is not replayed. It returns nothing, and does nothing on the server. In React and Preact the latest `fn` is called, so it may close over props.

```tsx
useReportWebVitals(({ name, value }) => track(name, value))
```

### `onAppReady`

`onAppReady(fn)` runs `fn` once in the browser after `app:mounted`, inside `requestIdleCallback(fn, { timeout: 2000 })` (`setTimeout(fn, 1)` where `requestIdleCallback` is missing), and at the next idle when the app is already mounted. On the server it does nothing. A throw or a rejected promise is logged as an error. `fn` returns `void` or a `Promise<void>`. In html the page function runs again on each repaint, so the calls of one render are counted and only the calls beyond the count already scheduled in this page visit run; each navigation, params-only ones included, starts a new visit.

```tsx
onAppReady(() => void import("./heavy-widget.ts"))
```

### `useRuntimeConfig`

The client runtime config, `{ public, app }`, as Nuxt's: `useRuntimeConfig().public.siteName` is the public runtime config, typed from `runtimeConfig.public` once `hamur typegen` ran, and `useRuntimeConfig().app` is `{ baseURL, buildAssetsDir }`. The private part never reaches the browser; read it with `useRuntimeConfig(event)` of `hamur/server`.

### `useSiteConfig`

The site's configuration, `SiteConfig` of `hamur/app`: `url`, `name`, `description`, `env`, `indexable`, `canonicalQuery` and `headDefaults`, frozen and the same on the server and in the browser. Read it on the server with `useSiteConfig(event)` of `hamur/server`.

## Head

### `useHead`

Pushes a `HeadInput` for as long as the component lives. In the browser the entry is pushed when the component commits and removed when it unmounts, or when it never commits. The same input rules apply in every library.

|       | React       | Preact      | Vue                                                                         | Solid                            | Svelte                           | html        |
| ----- | ----------- | ----------- | --------------------------------------------------------------------------- | -------------------------------- | -------------------------------- | ----------- |
| takes | `HeadInput` | `HeadInput` | `MaybeRefOrGetter<HeadInput>`, refs, computeds and getters also as any leaf | `HeadInput \| (() => HeadInput)` | `HeadInput \| (() => HeadInput)` | `HeadInput` |

A script of its own is one more entry, in every library: the import `./copy.ts?script` is a `PageScript`, a `script` entry of `HeadInput` ([A script of your own](/head#a-script-of-your-own)).

```ts
import copy from "./copy.ts?script"

useHead({ script: [copy] })
```

### `useSeoMeta`

`useHead` with the flat keys of `SeoMetaInput`. It takes the same forms as `useHead` of its library. In Vue a ref, a computed or a getter works at any depth (`useHead({ title: ref("A"), meta: [{ name: "x", content: computed(() => "y") }] })`), and a change to one patches the entry; a `titleTemplate` function is kept as a function.

@include samples/react/api-head-hooks.tsx

### `useHeadSafe`

`useHead` for head input that comes from outside the app, such as a CMS field or a user's profile: the input goes through `sanitizeHead` first, which keeps only an allow-list and drops the rest. Kept: `title` and `titleTemplate` as strings; `htmlAttrs` `class`, `lang`, `dir`; `bodyAttrs` `class`; meta `name`, `property`, `content`, `media` (a meta without `name` or `property` is dropped); link `rel`, `href`, `hreflang`, `media`, `sizes`, `type`, `title`, when every `rel` token is `alternate`, `author`, `help`, `icon`, `apple-touch-icon`, `license`, `me`, `next`, `prev` or `search` and the `href` has no scheme or `http:`/`https:` (read as the URL Standard reads it, so `java\tscript:` is a `javascript:` URL); script `type` `application/json` or `application/ld+json` with `innerHTML`; `jsonLd`; `tagPosition` and `tagPriority` on a kept tag. Dropped: `style`, `noscript`, `base`, `http-equiv`, `charset`, `key`, a script `id`, every `on*` attribute, `src`, and anything not listed. In `hamur dev` each drop logs one line, without the value: `[hamur] useHeadSafe dropped link[0].href: the scheme "javascript:" is not http: or https:`. It takes the same forms as `useHead` of its library, typed `HeadSafeInput`.

### `HeadTitle`, `HeadMeta`, `HeadLink`, `HeadScript`, `HeadStyle`, `HtmlAttrs`, `BodyAttrs`

Head tags as components, for a tag inside a conditional branch of the markup. Each takes props only (children are not read), pushes one entry through the adapter's `useHead` for its lifetime, server render included, and renders nothing. In every adapter but html. `HeadTitle` takes `title` and `template` (the `titleTemplate`); `HeadMeta`, `HeadLink`, `HeadScript` and `HeadStyle` take the attributes of one tag of `HeadInput` (`name` and `content`, `rel` and `href`, `type` and `innerHTML`, `innerHTML` and `media`, plus `key`, `tagPriority` and `tagPosition`); `HtmlAttrs` and `BodyAttrs` take any attributes. The `Head` prefix keeps them apart from `Link` and from your own components named `Title` or `Meta`.

```tsx
{
  post && <HeadMeta name="description" content={post.summary} />
}
;<HeadTitle title="About" />
```

### `useServerHead`, `useServerSeoMeta`

`useHead` and `useSeoMeta` for the server render only: the tags are written with `data-hamur-head="s"` and stay in the document after hydration and every navigation; in the browser the call does nothing. The client build removes the arguments of each call imported from `@hamur/adapter-<library>`, so its strings are not in the client chunks (a call through a re-export keeps them and does nothing). They take no `title` or `titleTemplate`: the browser never sees the input, so the title would change at hydration. They are for tags only a crawler or a link preview reads, such as Open Graph and site verification; a tag the user sees change, such as the title, belongs in `useHead`. A browser tag for the same slot (the same meta `name` or `property`, the canonical link) replaces the server one. They take the same forms as `useHead` and `useSeoMeta` of their library.

## State and cookies

### `useState`

A value in the shared state, keyed by name: the server's value is in the browser after hydration. `init` is a value or a function and is used only while the key is missing.

```ts
function useState<T>(key: StateKey<T>): ...   // defineState of hamur/app
function useState<T>(key: string, init?: T | (() => T)): ...
```

A `StateKey` from `defineState` carries the key, its type and its `init`, so `useState(userState)` is typed with no type argument and takes no second argument.

The key is always in the call, and a string as the first argument is always the key. One key is one value, so every component that names it shares the value. A call without a key, `useState(() => 1)`, is a type error and throws `useState() needs a key: useState("name", init) or useState(defineState("name", init))`.

|         | React                                           | Preact   | Vue      | Solid                                             | Svelte         | html                         |
| ------- | ----------------------------------------------- | -------- | -------- | ------------------------------------------------- | -------------- | ---------------------------- |
| returns | `[T, (value: T \| (previous: T) => T) => void]` | the same | `Ref<T>` | `[Accessor<T>, (next: T \| (prev: T) => T) => T]` | `{ value: T }` | `{ value: T }`, not reactive |

### `useCookie`

A cookie as a value of type `T` (default `string`). It takes the name and the options of `setCookie` of `hamur/server`, plus `default`, `encode`, `decode` and `readonly`. The value is JSON by default: `set({ theme: "dark" })` writes `%7B%22theme%22%3A%22dark%22%7D` and a read gives the object back; a raw cookie that is not JSON (`abc`) reads as the string `abc`, and `set("abc")` writes `%22abc%22`. `default: () => value` is the value while the cookie is absent and writes nothing until you set. `encode` and `decode` replace the codec (`encode: String, decode: String` for raw strings; the URI encoding stays with the cookie jar). `readonly: true` makes setting throw a `TypeError`. `signed: true` signs the cookie with the app key and reads only a verified value; the browser cannot sign, so setting it there throws `TypeError: signed cookies are written on the server only` (see `useCookie` in the `hamur/app` reference). Setting `undefined` deletes the cookie. The type is `T | undefined`, and `T` when `default` is given.

|         | React                                               | Preact   | Vue                   | Solid                                                        | Svelte                      | html                        |
| ------- | --------------------------------------------------- | -------- | --------------------- | ------------------------------------------------------------ | --------------------------- | --------------------------- |
| returns | `[T \| undefined, (value: T \| undefined) => void]` | the same | `Ref<T \| undefined>` | `[Accessor<T \| undefined>, (next: T \| undefined) => void]` | `{ value: T \| undefined }` | `{ value: T \| undefined }` |

### `refreshCookie`

`refreshCookie(name)` re-reads `document.cookie` and updates every `useCookie(name)` that read a different value; it is the function of `hamur/app` without `app`, and does nothing on the server.

### `UseCookieWatchOptions`

Vue only: `useCookie(name, { watch: true | "shallow" | false })`, default `true`. `true` writes the cookie when a property of an object value changes; `"shallow"` writes only when `.value` is assigned; `false` never writes (an assignment changes the ref until the cookie itself changes).

```ts
interface UseCookieWatchOptions {
  watch?: boolean | "shallow"
}
```

@include samples/react/api-state-hooks.tsx

## Request

### `useRequestEvent`, `useRequestHeaders`, `useRequestHeader`, `useRequestURL`, `useRequestFetch`

Read the request being rendered, in a component. They are the functions of `hamur/app` (see Request there) without the `app` argument, and they return plain values in every adapter.

```ts
function useRequestEvent(): HamurEvent | undefined
function useRequestHeaders(names?: readonly string[]): Record<string, string>
function useRequestHeader(name: string): string | undefined
function useRequestURL(): URL
function useRequestFetch(): $Fetch
```

On the server they give the event, the request's headers (lower-cased, only `names` when given), one header, `getRequestURL(event)` and the request-bound `$fetch`; in the browser `undefined`, `{}`, `undefined`, `new URL(location.href)` and `$fetch`. They throw outside a Hamur app, like `useApp`.

### `usePreviewMode`

Preview mode, in every adapter: the function of `hamur/app` (see `usePreviewMode` there) without the `app` argument. It returns a plain `{ enabled, state }` and throws outside a Hamur app, like `useApp`.

```ts
function usePreviewMode(): PreviewMode
```

### `setResponseStatus`, `useResponseHeader`, `HttpStatusCode`, `HttpHeader`

Set the status and headers of the document from a component. They are the functions of `hamur/app` (see Request there) without the `app` argument. `setResponseStatus(status, text?)` and `useResponseHeader(name)` are in every adapter; `<HttpStatusCode code text?>` and `<HttpHeader name value>` render nothing and make the call during the server render, in every adapter but html. In the browser all of them do nothing.

```ts
function setResponseStatus(status: number, statusText?: string): void
```

| `useResponseHeader(name)` | React                                                         | Preact   | Vue                        | Solid                                                                   | Svelte                           | html                             |
| ------------------------- | ------------------------------------------------------------- | -------- | -------------------------- | ----------------------------------------------------------------------- | -------------------------------- | -------------------------------- |
| returns                   | `[string \| undefined, (value: string \| undefined) => void]` | the same | `Ref<string \| undefined>` | `[Accessor<string \| undefined>, (value: string \| undefined) => void]` | `{ value: string \| undefined }` | `{ value: string \| undefined }` |

### `clearState`, `callOnce`

`clearState(keys?, { reset = true })` and `callOnce(key, fn, { mode })` are the functions of `hamur/app` (see State and cookies and `callOnce` there) without the `app` argument; they call `useApp()`, so they work only while a component renders or sets up (not in an event handler) and throw outside a Hamur app. In a handler, read `const app = useApp()` during render and call `clearState(app, …)` or `callOnce(app, …)` of `hamur/app`. `callOnce` returns the same promise.

```ts
function clearState(
  keys?: string | StateKey<unknown> | Array<string | StateKey<unknown>> | ((key: string) => boolean),
  options?: { reset?: boolean },
): void
function callOnce(
  key: string,
  fn: () => unknown | Promise<unknown>,
  options?: { mode?: "render" | "navigation" },
): Promise<void>
```

## Data in components

### `useAsyncDataEntry`, `useNuxtData`

The data of the async-data entry `key`, whichever component started it (`useFetch(url, { key })`, `useAsyncData(key, …)`), and a way to write it. Writing replaces `data` and tells the entry's subscribers without changing its `status` or `error`, an optimistic update that the next run of the handler replaces. A key with no entry reads `undefined`, and writing it does nothing. `useNuxtData` is Vue's name for the same function.

```ts
function useAsyncDataEntry<T = unknown>(key: string): ...
```

|         | React                                              | Preact   | Vue                             | Solid                                                        | Svelte                                            | html                                       |
| ------- | -------------------------------------------------- | -------- | ------------------------------- | ------------------------------------------------------------ | ------------------------------------------------- | ------------------------------------------ |
| returns | `{ data: T \| undefined, setData(data: T): void }` | the same | `{ data: Ref<T \| undefined> }` | `{ data: Accessor<T \| undefined>, setData(data: T): void }` | `{ data: T \| undefined }`, a getter and a setter | `{ data: T \| undefined }`, read at render |

### `useAsyncData`, `useFetch`, `UseAsyncDataOptions`, `UseAsyncDataResult`, `UseFetchOptions`, `PickFrom`

`useAsyncData(fn, input?, options?)` calls a handler of the app (imported from `#server`) when a component using the call mounts; the key is made from the handler and the input, `input` may be a function that returns it, and components with the same call share the entry. When a [read](/api-reference/app#reads) of the page on screen has the same handler and input, the first call takes its value with no request, and a `refresh()` of either gives both the new value. `useAsyncData(key, handler, options?)` runs `handler` for a key you write, for work that is not a handler call; a function first without a key is a type error and throws `useAsyncData() needs a key when its first argument is not a handler: useAsyncData("name", fn)`, and `useLazyAsyncData` and a `createUseAsyncData` function do the same; `useFetch(url, options?)` is `useAsyncData` with `$fetch` and a key made from the URL and the options. Both return `{ data, error, status, pending, refresh(), execute(), clear() }`; `pending` is `status === "pending"`, and also true for an `idle` entry with no data under `app.asyncData.pendingWhenIdle: true` (default `false`); `execute` is `refresh`, and `clear()` is `clearAsyncData` for the result's own key (the entry goes back to `idle`). Options are those of `AsyncDataOptions` (`server`, `lazy`, `default`, `transform`, `immediate`, `dedupe`) plus `pick`, `watch` and `getCachedData`; `useFetch` also takes `key` and every `FetchOptions` field (`UseFetchOptions`). `pick: ["id"]` keeps only those top-level keys of an object result, after `transform`, in the stored data, the payload and `data`, and types `data` as `PickFrom<T, K>` (name the keys in the type arguments, `useFetch<Post, Post, "id">`, or let a typed `useFetch("/api/x", { pick })` infer them). `useFetch(url, { key })` uses `key` as the store key instead of the one made from the URL and the options, and `key` is not sent with the request. In Vue, a `url`, `query` or `body` that is a ref or a getter re-fetches when it changes, also with a `key`; `watch: false` turns that off, and `refresh()` still reads the current values. The other adapters never watch implicitly, so `watch: false` is accepted and does nothing there (html has no `watch` list). The handler gets `{ signal, runtimeConfig }`; `useFetch` passes it to `$fetch`, combined with its own `signal` option. `refresh()`, `execute()` and `watch` run the handler of the latest render in React and Preact.

In a production build the `error` is the `createError` the handler threw, with its status, message and `data`. Any other error is masked: it becomes a 500 `Internal Server Error` (or its own HTTP status with that status's text, which the page's answer does not take) with no `data`, in the server HTML and in the payload alike, and the original is logged on the server. Throw `createError` for a message the visitor may see. While the server renders, `useFetch` of a URL that starts with `/` forwards the request's `cookie` and `authorization` headers, and the answer goes into the payload.

`key`, `url` and `useFetch`'s `query` and `body` may be getters (Vue: a ref or a getter; refs nested at any depth in `query` and `body` are unwrapped). When a getter's value changes, as on `/blog/a` → `/blog/b` with the same page instance, the composable moves to the new key: it fetches the new entry, its values follow it, and `refresh()` acts on it.

`getCachedData(key, app, { cause })` is a `GetCachedData<T>`; `cause` is a `GetCachedDataCause`. A value other than `undefined` becomes the data and the handler does not run. The default returns the server's data while the page hydrates, for the first call of a component what a read on screen has for the key, and `undefined` otherwise, so a page visited again after a client navigation fetches again; return `app.asyncData.get<T>(key)?.data` to keep the data fetched earlier. It returns what the handler (or `transform`) does, and never decides the type of `data`.

```ts
function useAsyncData<I, R, T = R, K extends keyof T & string = never>(
  fn: Handler<I, R>,
  input?: I | (() => I),
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): UseAsyncDataResult<PickFrom<T, K>> // and the overload with default
function useAsyncData<R, T = R, K extends keyof T & string = never, D = T>(
  key: string | (() => string),
  handler: (ctx: ReadContext) => R | Promise<R>,
  options: UseAsyncDataOptions<T, R, K, D> & { default: () => D },
): UseAsyncDataResult<PickFrom<T, K>, D>
function useAsyncData<R, T = R, K extends keyof T & string = never>(
  key: string | (() => string),
  handler: (ctx: ReadContext) => R | Promise<R>,
  options?: UseAsyncDataOptions<T, R, K, undefined>,
): UseAsyncDataResult<PickFrom<T, K>>
function useFetch<
  U extends string,
  M extends string = "GET",
  K extends keyof FetchData<U, M> & string = never,
  D = undefined,
  B extends string | undefined = undefined,
>(
  url: U | (() => U),
  options?: UseFetchOptions<FetchData<U, M>, FetchData<U, M>, K, D> & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<FetchData<U, M>, K>, D>
function useFetch<
  T,
  R = T,
  K extends keyof T & string = never,
  D = T,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  url: U | (() => U),
  options: UseFetchOptions<T, R, K, D> & { default: () => D } & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<T, K>, D>
function useFetch<
  T,
  R = T,
  K extends keyof T & string = never,
  U extends string = string,
  M extends string = "GET",
  B extends string | undefined = undefined,
>(
  url: U | (() => U),
  options?: UseFetchOptions<T, R, K, undefined> & FetchCall<U, M, B>,
): UseAsyncDataResult<PickFrom<T, K>>
```

`UseAsyncDataResult<T, D = undefined>` has `data` of `T | D`, where `T` is what the handler of `useAsyncData` returns, after `transform` and `pick`, and `D` is the type of `default`'s return: `useFetch<Post[]>(url, { default: () => [] }).data` is `Post[]`, without `default` it is `Post[] | undefined`. With your own `T`, a `default` that returns another type needs `D` named: `useFetch<Post[], Post[], never, null>(url, { default: () => null })` gives `Post[] | null`.

The first `useFetch` overload types `data` like `$fetch`: with the types `hamur typegen` wrote, `useFetch("/api/search").data` is what the `/api/search` handler returns (`FetchData` of `hamur/app`), `unknown` for a URL no server route matches. A call with your own type argument, `useFetch<Post>(url)`, or a `transform` that changes the type takes the second. In Vue `url` is a `MaybeRefOrGetter<U>`.

`useFetch` and `useLazyFetch` check `body` and `query` as `$fetch` does ([`RouteInput`](/api-reference/app)): only when `url` is a literal that a route matches (a getter or, in Vue, a ref of a literal counts), `method` is a literal or absent (without case, `HEAD` as `GET`) and the call has no `baseURL` and no type argument. A wrong or unknown field, a wrong type, a missing required field or a method the route does not take fails at the call, in every overload. `query` and `body` may still be a getter or accessor (in Vue also a ref, or refs inside), whose value is checked. Every other call stays loose: a `string` URL or method, a URL union, a `UseFetchOptions` variable, a `UseFetchOptions` with a `baseURL`, and every call of `createUseFetch`, whose defaults (`method`, `body`, `query`, `baseURL`) change what a call sends (it returns a `useFetch` that checks nothing). A generic wrapper that passes an object literal (`<U extends string>(url: U) => useFetch(url, { headers })`) fails, as for `$fetch`: pass a `UseFetchOptions` variable or call `useFetch<T>`. `FetchCall<U, M, B>` stands for `{ method?: M | string; baseURL?: B | string }` and, for a checked call, the `query` or `body` field typed from `RouteInput` (`FetchInputField`), with that key left out of `UseFetchOptions`. A call that omits `options` is not refused when the route has a required field, as for `$fetch`.

|                           | React                         | Preact                        | Vue                      | Solid                                   | Svelte                                  | html                                |
| ------------------------- | ----------------------------- | ----------------------------- | ------------------------ | --------------------------------------- | --------------------------------------- | ----------------------------------- |
| `data`, `error`, `status` | plain values                  | plain values                  | `ComputedRef`s           | `Accessor`s                             | getters                                 | getters, plus `subscribe(listener)` |
| `watch`                   | `readonly unknown[] \| false` | `readonly unknown[] \| false` | `WatchSource[] \| false` | `ReadonlyArray<() => unknown> \| false` | `ReadonlyArray<() => unknown> \| false` | `false`                             |
| first server HTML         | waits for the data            | waits for the data            | waits for the data       | waits for the data                      | waits for the data                      | waits for the data                  |

[Data details](/api-reference/data-details) has the details.

@include samples/react/api-async-data.tsx

### `createUseFetch`, `createUseAsyncData`, `useLazyFetch`, `useLazyAsyncData`

`createUseFetch(defaults, { $fetch }?)` returns a function that behaves as `useFetch` and checks no `body` or `query` (the overloads of `useFetch` without the literal-call check), with `defaults` under the options of every call. `defaults` is an options object, or a function that gets the call's options and returns the options to use. A call's option wins over a default; `headers` merge by name and `query` by key; every object of the defaults is copied for each call. The key still comes from `fetchKey` of the merged options, so two created functions that differ only in their `$fetch` share a key unless a call passes `key`. `$fetch` replaces the request-bound client (`useRequestFetch()`), for example with a `$fetch.create` one. `createUseAsyncData(defaults)` does the same for `useAsyncData`; its defaults are `UseAsyncDataOptions`. `useLazyFetch` and `useLazyAsyncData` are `useFetch` and `useAsyncData` with `lazy: true`: on the server they wait for the data like any entry, and in the browser a navigation shows the page with `pending` true and does not wait. Vue's `UseAsyncDataOptions` gain `deep`: with `true`, an object `data` is deeply reactive; the default `false` leaves it a shallow value that changes only when the entry's data is replaced.

```ts
function createUseFetch(
  defaults: UseFetchOptions | ((options: UseFetchOptions) => UseFetchOptions),
  options?: { $fetch?: $Fetch },
): UseFetchLoose // useFetch's overloads without the body and query check
function createUseAsyncData(
  defaults: UseAsyncDataOptions | ((options: UseAsyncDataOptions) => UseAsyncDataOptions),
): typeof useAsyncData
const useLazyFetch: typeof useFetch
const useLazyAsyncData: typeof useAsyncData
```

```ts
const useApi = createUseFetch({ baseURL: "/api", headers: { "x-k": "1" } })
const todos = useApi("/todos") // GET /api/todos with x-k: 1
```

## Shared types

### `Navigation`, `NavigationType`, `BeforeNavigateHook`, `NavigateHook`, `AfterNavigateHook`

Every adapter re-exports these from [`hamur/adapter`](/api-reference/adapter#navigation-navigationtype-beforenavigatehook-navigatehook-afternavigatehook): the navigation the three hooks above get, its `type` (`"enter"`, `"link"`, `"goto"`, `"popstate"`, `"form"`, `"leave"`) and the three function types.

### `RouteValue`, `RouterApi`, `NavigateOptions`, `NavigationState`, `GetCachedData`, `GetCachedDataCause`, `AsyncDataHandler`, `FetchRequest`, `ErrorBoundaryFallbackProps`

Every adapter exports these under these names; each is defined once, in [`hamur/adapter`](/api-reference/adapter#adapter-api-types), and the adapters re-export it. Vue exports no `FetchRequest`: its `UseFetchOptions` are its own.

| Name                         | Is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RouterApi`                  | what `useRouter()` gives: `navigate(to, options?)` (and `push`) and `replace(to, options?)` return `Promise<NavigationFailure \| undefined>`, and `prefetch(to, options?)` returns `Promise<PrefetchResult>` (see `useRouter`); `back()`, `forward()` and `go(delta)` return `void`; `refresh()` (re-runs the `load` files and the reads of the page on screen and refreshes the live async-data entries) and `revalidation` (`"loading"` while it runs); `resolve`, `beforeEach`, `afterEach`, `onError`, `isReady`, `getRoutes`, `hasRoute`, `currentRoute`, `canGoBack`, `pushState` and `replaceState` (see `useRouter`) |
| `RouteValue`                 | what `useRoute()` gives: `path`, `fullPath`, `params`, `query`, `hash`, `name`, `meta`, `matched` (`RouteMatch[]`), `search`, `status`, `error`, `renderMode`, `state`, `key`, `navigationType` and `mask`                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `NavigateOptions`            | `{ replace?, scroll?, external?, document?, shallow?, state?, refreshAll?, refresh?, keepFocus?, mask?, unmaskOnReload?, relative?, viewTransition?, block? }`, the options of `navigate`                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `NavigationState`            | `{ state: "idle" \| "loading"; pending: boolean; to?; type?; from?; complete?; revalidation? }`, what `useNavigation()` gives; `type`, `from` and `complete` are set while a navigation loads; `pending` is `true` from `app.navigation.pendingMs` after the navigation started until it ends, and while the pending state is shown (the pending component on screen, or `pending` read since the document loaded; always in Qwik) its commit waits `app.navigation.pendingMinMs` after it turned `true`                                                                                                                     |
| `GetCachedData<T>`           | `(key, app, { cause }) => T \| undefined`, the `getCachedData` option                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `GetCachedDataCause`         | `"initial"` (the first call), `"refresh:manual"` (`refresh()`, `execute()`), `"refresh:hook"` (`router.refresh(key)`), `"watch"`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `AsyncDataHandler<R>`        | `({ signal, runtimeConfig }) => R \| Promise<R>`, the handler of `useAsyncData`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `FetchRequest`               | the options of `useFetch` other than the `AsyncDataOptions`: `FetchOptions` whose `query` and `body` may be getters                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `ErrorBoundaryFallbackProps` | `{ error: unknown; reset: () => void }`, what an `ErrorBoundary` passes to its fallback                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

The wrappers stay each library's own: `Accessor<…>`, `Ref<…>`, `ShallowRef<…>`, `UseAsyncDataResult`, `UseAsyncDataOptions`, `UseFetchOptions`, `LinkProps` and `ErrorBoundaryProps`.

## Other entries

### `@hamur/adapter-<library>/adapter`

Default-exports the adapter `hamur` loads (see [`hamur/adapter`](/api-reference/adapter)).

### `@hamur/adapter-<library>/error-page`

Internal: an app never imports it, and any release may change it. Re-exports `DefaultErrorPage`.

### `@hamur/adapter-<library>/diagnostics`

Internal: an app never imports it, and any release may change it. The adapter's own table of diagnostic codes: `DIAGNOSTICS`, one row (`title`, `message`, `cause`, `fix`) for each code of its block. `hamur` reads it from the installed package when it shows a code of the adapter's block, so an adapter's new code needs no new `hamur`.

### `@hamur/adapter-<library>/jsx-runtime`, `@hamur/adapter-<library>/jsx-dev-runtime`

Internal: an app never imports it, and any release may change it. Vue only: the JSX runtime that MDX's output calls (`jsxImportSource: "@hamur/adapter-vue"`). It is `vue/jsx-runtime` except that a component gets its children as its default slot, since Vue warns in development about children a component receives as a plain value. The build imports it when an `.mdx` file is compiled.

### `@hamur/adapter-<library>/runtime/client`, `@hamur/adapter-<library>/runtime/server`, `@hamur/adapter-<library>/runtime/island`, `@hamur/adapter-<library>/runtime/keepalive`, `@hamur/adapter-<library>/runtime/component/client`, `@hamur/adapter-<library>/runtime/component/server`

Internal: an app never imports it, and any release may change it. The entries that the adapter object names by specifier: the code `hamur` puts in the browser bundle and in the server bundle, and, in the adapters that render island pages (all six), the island runtime an island page loads instead of the client entry. The fourth is the module that renders kept units (`Adapter.keepAliveOutlet`). The last two are what a server-only component's module imports in each build, apart from the client entry so that an app with no such component loads none of it.
