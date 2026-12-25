# Adapters

One core runs every library. An adapter, `@hamur/adapter-<library>`, renders pages and layouts with its library and hands you the hooks. Routing, data, head, state and the server are the same everywhere. Pick the library in `hamur.config.ts` with `framework`, or install one `@hamur/adapter-<library>` and Hamur detects it. One app uses one library.

| Library    | Package                  | Install next to it                                                                                                                                                                             | Files     | Server rendering                                                |
| ---------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | --------------------------------------------------------------- |
| React 19   | `@hamur/adapter-react`   | `react` and `react-dom`, 19.3.1 or newer                                                                                                                                                       | `.tsx`    | streams                                                         |
| Vue 3.5    | `@hamur/adapter-vue`     | `vue`, 3.5.44 or newer                                                                                                                                                                         | `.vue`    | string; streams a page that sets `meta.rules: { stream: true }` |
| Preact 11  | `@hamur/adapter-preact`  | `preact`, 11.0.2 or newer, and `preact-render-to-string`, 6.8.1 or newer                                                                                                                       | `.tsx`    | streams, boundaries in the order they settle                    |
| Svelte 5   | `@hamur/adapter-svelte`  | `svelte`, 5.57.2 or newer                                                                                                                                                                      | `.svelte` | the string, sent as one chunk                                   |
| Solid 2    | `@hamur/adapter-solid`   | `solid-js` and `@solidjs/web`, 2.0.4 or newer, `@solidjs/babel-plugin`, 2.0.3 or newer, `@babel/core`, 8.1.4 or newer, and `@babel/preset-typescript`, 8.0.7 or newer                          | `.tsx`    | streams                                                         |
| Qwik 2 RC  | `@hamur/adapter-qwik`    | `@qwik.dev/core@2.0.0-rc.6`                                                                                                                                                                    | `.tsx`    | streams                                                         |
| Angular 22 | `@hamur/adapter-angular` | `@angular/core`, `@angular/common`, `@angular/compiler`, `@angular/platform-browser`, `@angular/platform-server`, `@angular/compiler-cli`, `rxjs`, and `typescript@~6.0.3` as a dev dependency | `.ts`     | the string, sent as one chunk                                   |
| html       | `@hamur/adapter-html`    | nothing                                                                                                                                                                                        | `.ts`     | string, sent as one chunk; no client library                    |

When adding modules to a Solid starter, keep `typescript: { tsConfig: { jsxImportSource: "@solidjs/web" } }` in `hamur.config.ts` so TypeScript can check the JSX.

Hamur has no dependencies of its own. The library and its compiler are peers that your app installs. [Angular](#angular) needs more of them than the others and TypeScript 6.0.

## The same page in each library

Replace the starter’s `app/pages/blog/[slug]` file, keeping its extension and the `getPost` handler in `server/post.ts`. Open `/blog/hello`. The page reads data, sets the title and keeps a counter in shared state. Every library has `useData`, `useHead` and `useState`; the form of the value differs.

React:

@include samples/my-app/app/pages/blog/[slug].tsx

Preact:

@include samples/preact/post-state.tsx

Solid reads values through accessors:

@include samples/solid/post-state.tsx

Vue uses `<script setup lang="ts">` and refs:

@include samples/vue/post-state.vue

Svelte 5 uses `<script lang="ts">` and objects with `value`:

@include samples/svelte/post-state.svelte

Svelte reserves the `$` prefix, so import `$fetch` under another name: `import { $fetch as api } from "hamur/app"`.

Qwik reads and writes signals through `value`:

@include samples/qwik/post-state.tsx

Angular uses a standalone component, and its inject functions return signals:

@include samples/angular/post-state.ts

html returns a string. It does not escape what a template literal interpolates, so an html page must escape every value it interpolates: route parameters, data and state. Only the HTML that `Link` and `Outlet` return goes in as it is.

@include samples/post-state-html.ts

## What differs

|                                                                        | React, Preact            | Vue                            | Svelte                  | Solid                      | html                                                                  | Angular                                                                     |
| ---------------------------------------------------------------------- | ------------------------ | ------------------------------ | ----------------------- | -------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Layout content                                                         | `children`               | default slot                   | `children` snippet      | `props.children`           | `children`, a string                                                  | `<hamur-outlet />`                                                          |
| `Outlet`                                                               | component                | component                      | component               | component                  | function returning a string                                           | component, `<hamur-outlet />`                                               |
| `useRoute()`                                                           | the route                | a reactive object              | an object of getters    | an accessor                | the route of this render                                              | a `Signal`, `injectRoute()`                                                 |
| `useData(reads)`                                                       | the data                 | `ComputedRef`                  | `{ value }`             | accessor                   | the data                                                              | a `Signal`, `injectData(reads)`                                             |
| `useState()`                                                           | `[value, set]`           | `Ref`                          | `{ value }`             | `[accessor, set]`          | `{ value }`, not reactive                                             | a `WritableSignal`, `injectState()`                                         |
| `useHead()` takes                                                      | an object                | object, ref or getter          | object or getter        | object or accessor         | an object                                                             | an object or a function; a function is read in an `effect`                  |
| `useRouter()`                                                          | yes                      | yes                            | yes                     | yes                        | yes                                                                   | yes, `injectRouter()`                                                       |
| `ClientOnly`                                                           | yes                      | yes                            | yes                     | yes                        | yes, `ClientOnly(children, { fallback })` with a function and strings | no component: `@defer (on immediate)`                                       |
| `ClientFallback`                                                       | yes                      | yes                            | yes                     | yes                        | no, an html page has no client rendering                              | no, see [What Angular cannot do](#what-angular-cannot-do)                   |
| `DevOnly`                                                              | yes                      | yes                            | yes                     | yes                        | yes, `DevOnly(children, { fallback })` with a function and strings    | yes, the directive `*hamurDevOnly`                                          |
| `useHydrated`                                                          | yes                      | yes                            | yes                     | yes                        | yes, a function returning the flag at paint time                      | a `Signal`, `injectHydrated()`                                              |
| `useId`                                                                | yes                      | yes                            | yes                     | yes                        | yes, `s-<n>` in render order                                          | yes, `injectId()`, a string                                                 |
| `Time`                                                                 | yes                      | yes                            | yes                     | yes                        | yes, a function returning a string                                    | yes, the directive `time[hamurTime]`                                        |
| `LoadingIndicator`, `useLoadingIndicator()`                            | yes                      | yes                            | yes                     | yes                        | yes, a function returning a string                                    | yes, `hamur-loading-indicator` and `injectLoadingIndicator()`               |
| `useLinkStatus()`                                                      | `{ pending }`, a boolean | `{ pending }`, a `ComputedRef` | `{ pending }`, a getter | `{ pending }`, an accessor | no, the attribute only                                                | `{ pending }`, a `Signal`, `injectLinkStatus()`                             |
| `RouteAnnouncer`, `useRouteAnnouncer()`, `Announcer`, `useAnnouncer()` | yes                      | yes                            | yes                     | yes                        | yes, functions returning a string                                     | yes, `hamur-route-announcer`, `hamur-announcer` and the `inject…` functions |

`useCookie`, `useRuntimeConfig`, `useApp`, `useError`, `useNavigation`, `Link`, `ErrorBoundary` and `DefaultErrorPage` exist in every library. `useNavigation()` tells you whether a navigation is `idle` or `loading`, and whether `refresh()` is revalidating. `useAction()`, `useForm()` and `useFormStatus()` run a [handler](/handlers) from a component and a form; they exist in every library too. `useRuntimeConfig()` returns `{ public, app }`: the public runtime config and the base URL and assets directory. In Angular each `use…` name is `inject…` (`injectCookie()`, `injectRuntimeConfig()`, `injectApp()`, `injectError()`, `injectNavigation()`, `injectAction()`, `injectForm()`, `injectFormStatus()`), the form of `ErrorBoundary` is `@boundary`, and `DefaultErrorPage` is exported.

`Link` takes `to`, `replace`, `prefetch`, `prefetchOn`, `viewTransition`, `pendingClass`, `external`, `noRel`, `prefetchedClass`, `scroll`, `prefetchDelay` and `onBeforeNavigate`; other props go to the `<a>`. A link to another origin or with `target="_blank"` gets `rel="noopener noreferrer"` unless you give `rel` or `noRel`, and `external` renders a plain `rel="external"` link. Pass a function as `children` (a scoped slot with `custom` in Vue, a snippet with `custom` in Svelte) to render the link yourself from its `LinkSlot`. See the [`Link` reference](/api-reference/adapters#link-linkprops-linkslot). `app.link` in the [config](/configuration) sets the defaults of every `Link` (class names, the `rel` of an external link, the prefetch); `defineLink(defaults)` returns a `Link` with its own defaults, and `useLink(to)` returns the `LinkSlot` for a link component of your own. See [`defineLink` and `useLink`](/api-reference/adapters#definelink-uselink-linkdefaults-uselinkoptions).

While a navigation to a link is under way, the navigator sets `aria-busy="true"` on that link and adds its `pendingClass` (default `router-link-pending`), and takes both off when the navigation ends, is cancelled or is replaced. A link matches when its path and query equal the target of the navigation; the hash does not count, and a redirect moves the marks to the links of the new target. An `aria-busy` or a class you set yourself is left alone. This works in every library, html included, and for a hand-written `<a data-hamur-pending-class="busy">`. Inside a `Link`'s children, `useLinkStatus()` returns `{ pending }` for a spinner next to the text: `const { pending } = useLinkStatus()` in React and Preact, `pending.value` in Vue, `pending()` in Solid, `status.pending` in Svelte. Outside a `Link` it is always false.

`Time` prints a date the same on the server and in the browser: `<Time datetime={post.publishedAt} dateStyle="long" />` renders `<time datetime="..." data-locale="..." data-time-zone="...">`. The server formats with `locale`, else the `@hamur/i18n` locale, else the first `Accept-Language` tag, else `en`, in `timeZone`, else `i18n.timeZone`, else `UTC`, and the browser starts from the same values, so there is no hydration warning. `relative` prints "2 minutes ago" and refreshes it every `relativeInterval` milliseconds (`60000`) while the component is mounted; the html adapter's `Time(props)` returns a string and does not refresh it.

`LoadingIndicator` draws a thin bar fixed at the top of the page while a navigation or a form submission runs: `<LoadingIndicator />` once, in the app's root layout. It shows nothing for a navigation shorter than `throttle` (200 ms), fills toward 100 over `duration` (2000 ms), holds 100 for 500 ms when the navigation ends and fades. It is `aria-hidden`, and it follows `useNavigation().state`, so `refresh()` does not show it. The server writes the element without a `style` attribute, so a strict `style-src` is enough; the browser sets the styles through `element.style`. `useLoadingIndicator()` gives `{ progress, isLoading, error }` (values in React and Preact, refs in Vue, getters in Svelte, accessors in Solid) and `start()`, `finish({ force, error })`, `set(n)` and `clear()` to drive it yourself. There is one bar state per app: the first `LoadingIndicator` or `useLoadingIndicator(options)` sets the options.

`RouteAnnouncer` and `Announcer` render the live regions of [Announcing a page](/api-reference/navigation-details#announcing-a-page) inside your app, on the server too, so a screen reader finds them before the first message. `useRouteAnnouncer()` and `useAnnouncer()` give `{ message, politeness }` (values in React and Preact, refs in Vue, getters in Svelte and html, accessors in Solid) and `set(message, politeness?)`, `polite(message)` and `assertive(message)`. There is one announcer per app, and on the server the calls do nothing.

## Page meta

`meta` is a named export of the page module. In React, Preact, Solid, Angular and html it is `export const meta` in the page file. In Vue it goes in a plain `<script lang="ts">` block next to `<script setup>`; in Svelte it goes in `<script module>`.

@include samples/vue/page-meta.vue

@include samples/svelte/page-meta.svelte

@include samples/angular/page-meta.ts

## Page and layout transitions

`app.pageTransition` and `app.layoutTransition` (see [Configuration](/configuration)) work the same in every library: the core finds the elements the navigation added and removed under the app root, puts a clone of each leaving element where it was, and adds the `<name>-enter-*` and `<name>-leave-*` classes. Nothing is written per library: a page or layout component needs no `Transition` and no wrapper. The page must render an element and unmount the old one: the same page component with the same `meta.key` (a `/blog/:slug` page going from one slug to another) patches its elements in place, so it neither enters nor leaves. In `hamur dev` the console says `pageTransition on /blog/b needs an element: the update added or removed none` once per route; give the page a `meta.key` that changes with the param to animate it. In html the renders carry `<!--hamur-page-->` and `<!--hamur-layout-->` comments around the page and the layout, which `update` needs because it rewrites the whole root; leave them where they are if you build the HTML yourself.

## Transitions: names and presets

`hamur/transitions.css` holds two ready animations, `fade` and `slide`. Import it once, for instance in the root layout:

```ts
import "hamur/transitions.css"
```

For a page or layout transition set the name in the config, `pageTransition: { name: "fade" }`; the file defines the classes the core adds (`fade-enter-active`, `fade-leave-to`, and so on). For a view transition turn it on with `viewTransition: true`; the root fades, and `viewTransition: { types: ["slide"] }` slides it, the other way on a back navigation. All of it is off under `prefers-reduced-motion: reduce`.

`transitionName(name)` names one element so a view transition moves it from the old page to the new one. It returns what the library spreads onto an element:

| React, Preact                         | Vue                                       | Solid                                 | Svelte, html                                                                                  |
| ------------------------------------- | ----------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------- |
| `<img {...transitionName("hero")} />` | `<img v-bind="transitionName('hero')" />` | `<img {...transitionName("hero")} />` | `<img style={transitionName("hero")} />` (Svelte), `style="${transitionName("hero")}"` (html) |

Give the element the same name on both pages. A name that is not a CSS identifier throws a `TypeError`. Without View Transitions in the browser the page transition runs, and the named elements just swap. In Angular, `transitionName(name)` returns `{ "view-transition-name": name }` for `[style]`: keep the function in a field of the component and write `<img [style]="transitionName('hero')" />`.

## Data in components

`useFetch` and `useAsyncData` return `{ data, error, status, refresh }` in every library, in the form of the library's values: plain values in React and Preact, `ComputedRef`s in Vue, accessors in Solid, getters in Svelte, and plain values with `subscribe` in html. Angular's `injectFetch` and `injectAsyncData` return an `AsyncDataResource`, Angular's `Resource` (`value()`, `status()`, `error()`, `isLoading()`) with `refresh()` and `clear()`. `watch` is a list of values in React and Preact, watch sources in Vue, and accessors or getters in Solid and Svelte; html has no `watch`.

The server waits for the data in every library, as the table in [Data details](/api-reference/data-details#server-rendering) says, so it is in the first HTML.

In Vue the server waits without an `await`. Write `const { data } = await useFetch(url)` when the setup itself reads the value, as in `if (!data.value) throw createError(404)`: the code after it runs once the call has its data or its `error`. In the browser a lazy call does not wait. An `await` at the top of `<script setup>` makes the component async, and Vue needs a `Suspense` above it. Hamur puts one around every page, so a page and the components below it may await. `app.vue`, a layout and the components they render have none: wrap such a component in `<Suspense>`, or Vue warns `setup function returned a promise, but no <Suspense> boundary was found` and renders nothing for it.

@include samples/vue/layout-suspense.vue

@include samples/vue/notifications.vue

## Error boundaries

`ErrorBoundary` catches render errors, in the browser and on the server, and gives its fallback `{ error, reset }`. React, Preact and Solid take a `fallback` function. Vue takes a `fallback` function or a `#fallback` slot. Svelte takes a `fallback` snippet. html takes `children` and `fallback` functions that return strings. Angular has no component: its `@boundary` block is `ErrorBoundary`, see [`@boundary`](#boundary).

## Angular

Pages, layouts, the app root, the error page and islands are standalone `@Component` classes in `.ts` files. The adapter compiles them ahead of time with Angular's own compiler, in the same build as the rest of the app, and links Angular's partial-compiled packages. Routing, data, head, state and the server come from Hamur: the adapter does not use `@angular/router` or `@angular/ssr`. The adapter links partially compiled dependencies from their current source, including edits that leave the file size unchanged.

Install the peers:

@include samples/angular/install.sh

The Angular compiler runs on the JavaScript API of TypeScript 6.0, which TypeScript 7 does not ship. Keep `typescript` at `~6.0.3` in `devDependencies`; with TypeScript 7 the build stops with `@hamur/adapter-angular needs typescript 6.0 for the Angular compiler (its range is ">=6.0 <6.1"); typescript 7.0.2 is installed in <dir>. Install it with: bun add -d typescript@~6.0.3`, and `hamur typecheck` says the same about `ngc`. The adapter adds no zone: Angular 22 is zoneless.

The default export of a page, layout, app root or error page must be a class with `@Component`. Anything else fails the build: `app/pages/about.ts: the default export of an Angular page must be a class with @Component (found: function)`. A page needs no `selector`. A layout, or a parent page, puts the next level in `<hamur-outlet />`; `<ng-content />` never receives one.

The app's host element, `<hamur-app>`, is a custom element, which a browser lays out as an inline box. Every document of an Angular app holds `<style>hamur-app:not(hamur-island > hamur-app){display:contents}</style>` in its head, so the host is no box of its own (an island's own `<hamur-app>` keeps its box, which the `visible` directive observes) and a layout's `main` is a child of the app's root element for CSS. The style is written through the head, so under `server.csp` it carries the request's nonce, and a page that is not server rendered gets it when the client mounts.

@include samples/angular/app-root.ts

### Inject functions

Each `useX(args)` of the other adapters is `injectX(args)` in Angular, with the same arguments: `injectRoute()`, `injectData(reads)`, `injectHead()`, `injectState()`, `injectI18n()`. The rule is Angular's: call it in an injection context, which is a constructor, a field initializer, a factory, or a function you run with `runInInjectionContext`. Anywhere else it throws Angular's `NG0203: injectRoute() can only be used within an injection context such as a constructor, a factory function, a field initializer, or a function used with runInInjectionContext`. The name is `inject…` because Angular names its own calls that read the injector so; `use…` would teach React's rule.

What changes returns a `Signal`; a value you write returns a `WritableSignal`; async data returns an `AsyncDataResource<T>`, Angular's `Resource` with `refresh()` and `clear()`. The `onX(fn)` registrations keep their names, need an injection context and end with the component. `clearState`, `callOnce`, `showError`, `clearError`, `notFound`, `forbidden`, `unauthorized`, `permanentRedirect` and `navigateTo` keep their names too. Each one is in the [reference](/api-reference/adapters).

### Directives and components

Where the other libraries have a component with props, Angular has an element or attribute selector with inputs:

| Name                                                                        | Selector                                                              |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `Link`                                                                      | `a[hamurLink]`, the target as the `hamurLink` input                   |
| `Outlet`                                                                    | `hamur-outlet`                                                        |
| `Navigate`                                                                  | `hamur-navigate`                                                      |
| `Form`                                                                      | `form[hamurForm]`                                                     |
| `Time`                                                                      | `time[hamurTime]`                                                     |
| `DevOnly`                                                                   | `[hamurDevOnly]`, as `<p *hamurDevOnly>`                              |
| `LoadingIndicator`, `RouteAnnouncer`, `Announcer`                           | `hamur-loading-indicator`, `hamur-route-announcer`, `hamur-announcer` |
| `MarkdownRenderer` of `@hamur/adapter-angular/markdown`                     | `hamur-markdown`                                                      |
| `Island`, `ServerIsland`                                                    | `hamur-island`, `hamur-server-island`                                 |
| `Img`, `Picture` of `@hamur/image/angular`, `Icon` of `@hamur/icon/angular` | `img[hamurImg]`, `hamur-picture`, `hamur-icon`                        |
| `AuthState` of `@hamur/auth/angular`                                        | `hamur-auth-state`                                                    |

Import each class in the component's `imports`. The inputs are the props of the other libraries (`replace`, `prefetch`, `pendingClass` and the rest of `Link`); the [reference](/api-reference/adapters) lists them.

@include samples/angular/image-hero.ts

### `@defer`: client-only and lazy hydration

Angular's `@defer` does the work of `ClientOnly` and `defineLazyHydrationComponent`, so neither is exported. `@defer (on immediate)` with a `@placeholder` is `ClientOnly`: the server writes the placeholder, and the content renders after hydration, and at once after a client navigation. `@defer (hydrate on viewport)` is lazy hydration: the server renders the content, and the browser hydrates it when it is in view. `defineLazyHydrationComponent` of the other adapters takes `hydrate`, and each value has a trigger: `load` is `hydrate on immediate`, `idle` is `hydrate on idle`, `visible` is `hydrate on viewport`, `interaction` is `hydrate on interaction`, `never` is `hydrate never`.

@include samples/angular/client-parts.ts

### `@boundary`

Angular's `@boundary` and `@error` blocks are `ErrorBoundary`. The `@error` block gets `$error` and `$reset`. An error it catches goes to the `app:error` hook once, and on the server `error.message` is `Internal Server Error` for an error your app did not create, in a production build. A redirect and a `fatal` error are not caught: they fail the render, so the redirect is answered and the error page shows.

@include samples/angular/error-boundary.ts

### Providers

`app.adapter` is an `AngularSetup`, `{ providers, injector }`. The `app:adapter` hook gets it before the application is created, once per request on the server and once per page load in the browser. A plugin pushes Angular providers into `providers`, and a component injects them. No other file holds providers: plugins are the one place that configures the library's app instance, as for Vue's `App`. `injector` is set once the application is bootstrapped. See [`AngularSetup`](/api-reference/adapters#angularsetup).

@include samples/angular/app-providers.ts

### What Angular cannot do

- **Stream.** `renderApplication` returns a string, so the page is complete when it is sent: a page whose rule says `stream: true` gets the string as one chunk. `injectDeferred` waits for its promise on the server, so the fallback is never sent first.
- **`onHydrated`.** A `@defer` block has no callback; use `afterNextRender` in the deferred component.
- **`ClientFallback`.** An `@error` block that came from the server cannot render its children fresh in the browser. Put a part that may fail on the server in `@defer (on immediate)`.
- **Drop `DevOnly`'s children from a production client.** `*hamurDevOnly` renders only in a dev build, but a component named in its template is a static import of the compiled one.
- **Keep the data of a `hydrate never` part out of the payload.** Nothing says when its component is created that it sits in `@defer (hydrate never)`, so its `injectFetch` entry is in the payload.
- **Teleports on the server.** Angular core has no portal.
- **A hash `Content-Security-Policy` for styles.** Angular writes its component styles inline; a nonce covers them, a hash does not.
- **`defineLink` and the `Head*` components.** Set the defaults with `app.link`, and use `injectHead()`.
- **Modules without an Angular entry.** `@hamur/auth`, `@hamur/cms`, `@hamur/content`, `@hamur/i18n`, `@hamur/icon` and `@hamur/image` have an `./angular` entry. `@hamur/seo`, `@hamur/scripts` and `@hamur/pwa` have none: what their options in `hamur.config.ts` ask for works, and their component calls (`useSchemaOrg()`, `useScript()`, `usePwa()`) do not exist. `@hamur/og-image` and `@hamur/test-utils` have nothing without an entry, so `hamur module add` refuses them.

## A third-party adapter

An adapter Hamur does not publish is registered by a module: its `setup` calls `addAdapter({ name, from })` of `hamur/kit`, where `from` is the file whose default export is the adapter, as an absolute path or a package specifier. The app lists the module in `use` and sets `framework` to `name` itself, since detection only looks for `@hamur/adapter-<library>` packages.

@include samples/api/kit-add-adapter.ts

The adapter is a `defineAdapter` object like the eight above, and it renders with the core's routing, payload, head and state through its `serverEntry` and `clientEntry`. It sets `contract` to the `ADAPTER_CONTRACT` of `hamur/adapter` it was written for, `2` today. Hamur loads it only when the two are equal: an adapter without `contract` fails with `<from> (<file>) sets no contract; this hamur supports adapter contract 2`, another value with `Adapter "lit" (<file>) implements contract 1; this hamur supports adapter contract 2`. The number goes up only when the contract changes in a way that breaks an adapter that type-checked before. Its `name` must be the `framework` value and its `peers` installed, as for a first-party adapter. A first-party name fails with `hamur/kit: addAdapter name "react" is a first-party adapter; install @hamur/adapter-react`, and two modules adding one name with `hamur/kit: addAdapter "lit" is already registered by module "a", and module "b" adds it again`. See [`addAdapter`](/api-reference/kit#addadapter) and [`Adapter`](/api-reference/adapter#adapter).
