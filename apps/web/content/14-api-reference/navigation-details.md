# Navigation details

The rules, options and costs behind the [Navigation](/navigation) guide. The core runs all of them, so they are the same in every library unless a table says otherwise.

## The order of one navigation

1. A click on a link waits one animation frame and the task after it, so the click's own styles show first. `app.navigation.repaint: false` skips the wait. A `navigate()` from code, a hash-only click, back and forward never wait.
2. `page:beforeNavigate`, `onBeforeNavigate`, the `Link`'s own `onBeforeNavigate`, the `hamur:beforenavigate` event, the blockers, the leave and update guards, the route middleware, `beforeEach`, `page:start`.
3. The page chunks and the data load. `pending` turns true after `pendingMs` and the pending component shows.
4. `onNavigate` and the `hamur:navigate` event. While the pending state is shown (the pending component is on screen, or `useNavigation().pending` was read since the document loaded; always in a Qwik app), the navigation then waits until `pendingMinMs` have passed since `pending` turned true.
5. The history entry is written and the page changes: in a view transition, in a page or layout transition, or as a plain swap.
6. `page:finish`, the scroll, the focus, the announcement, `idle`, `page:rendered`, `onAfterNavigate`, the `hamur:afternavigate` event, `afterEach`, the route hooks, `onPageActivated` and `onPageDeactivated`, and `page:transition:finish` once the enter ended.

A key under `app` in `hamur.config.ts` is known at build time. A key in a page's `meta` is read in the browser after the route middleware, which may set it on `to.meta`. Only `speculation` in a route rule or `meta.rules` is read by the build.

@include samples/navigation/config.ts

## The router

[`useRouter()`](/api-reference/adapters#userouter) documents each function and option. On the server `resolve`, `getRoutes`, `hasRoute` and `currentRoute` work, and `navigate` throws `only available in the browser`. In an island of an island page it throws too: call [`navigateTo`](/api-reference/app#navigateto-navigatetooptions).

| To                                   | Call                                                                                                        |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| go to a page                         | `navigate(to, options)`, also named `push`, or `replace(to, options)`                                       |
| move in the history                  | `back()`, `forward()`, `go(delta)`, `canGoBack()`                                                           |
| get the URL of a route               | `resolve(to)`                                                                                               |
| run code around every navigation     | `beforeEach(guard)`, `afterEach(hook)`, `onError(handler)`                                                  |
| run every `load` again on the way    | `navigate(to, { refreshAll: true })`, or `refresh: ["posts:list"]` for [some keys](/data#refreshing-by-key) |
| load the target as a document        | `navigate(to, { document: true })`                                                                          |
| know whether it arrived              | `await navigate(to)`: `undefined`, or `{ type: "cancelled" }` or `{ type: "superseded" }`                   |
| leave without the blocker's question | `navigate(to, { block: false })`                                                                            |
| know the routes                      | `getRoutes()`, `hasRoute(name)`, `currentRoute`                                                             |

@include samples/react/router-api.tsx

Every `to` of this page, `redirect`, `navigateTo`, a guard's answer and `resolve` also take a location in place of a string:

| Location                           | Goes to                                                                                                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{ name, params?, query?, hash? }` | the page of that name, its path filled with `params`                                                                                                            |
| `{ path, query?, hash? }`          | the app path, which holds no query and no hash itself                                                                                                           |
| `{ query, hash? }`                 | the page on screen with this whole query: the keys of `searchRetain` stay and the defaults of its `search` schema are left out, as with `query: (prev) => next` |

A `query` value that is `null` or `undefined` is left out. In a middleware or a `load`, `redirect({ query })` stays on the URL being answered, as the address bar shows it, and writes exactly the query you give. `rewrite` takes the first two forms.

- `to` is an app path: Hamur adds `app.baseURL` to a path that starts with `/`. [`withBase`](/api-reference/app#withbase-withoutbase) builds such an `href` yourself.
- A target on another origin rejects with a `TypeError` unless you pass `external: true`. `clearError({ redirect })` takes no `external`.
- `navigate`, `push`, `replace`, [`navigateTo`](/api-reference/app#navigateto-navigatetooptions) and the `navigate` of a [`LinkSlot`](/api-reference/adapter#linkslot) resolve to `undefined` once the page is on screen, the error page included. They resolve to `{ type: "cancelled" }` when a hook, a guard, a route middleware or a blocker stopped the navigation, and to `{ type: "superseded" }` when another navigation took over. A redirect gives the result of its target.
- `shallow: true` to another route runs a full navigation. `history.pushState` and `replaceState` to a URL of the same route act as a shallow navigation.
- [`navigateTo`](/api-reference/app#navigateto-navigatetooptions) does the same outside components, and [`redirect`](/api-reference/app#redirect-isredirect-hamurredirect) with `{ document: true }` from a `load` or middleware makes the browser load the target as a document.
- [`onBeforeNavigate`, `onNavigate` and `onAfterNavigate`](/api-reference/adapters#onbeforenavigate-onnavigate-onafternavigate) run in a component, [`onEnter`, `onStay` and `onLeave`](/api-reference/app#page-exports-onenter-onstay-onleave) are exports of a page.
- [`useRoute()`](/api-reference/adapters#useroute) also has `status`, `renderMode` and `navigationType`.

## Links

[`Link`](/api-reference/adapters#link-linkprops-linkslot) documents its path, `replace`, `state`, `relative` and active classes. These props belong to navigation:

| Prop                                      | What it does                                                                                                     |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `external`                                | a plain link: `rel="external"`, no prefetch, never intercepted                                                   |
| `target`, `noRel`                         | `_blank` or another origin gets `rel="noopener noreferrer"` (`app.link.externalRelAttribute`); `noRel` adds none |
| `prefetch`, `prefetchOn`, `prefetchDelay` | [the prefetch](#prefetch)                                                                                        |
| `prefetchedClass`                         | a class the link gets once its prefetch is done                                                                  |
| `pendingClass`                            | the class while a navigation to it is under way                                                                  |
| `scroll`                                  | `false` keeps the scroll position                                                                                |
| `keepFocus`                               | leaves the focus where it is                                                                                     |
| `viewTransition`                          | `true`, `false` or `{ types }` ([View transitions](#view-transitions))                                           |
| `onBeforeNavigate(nav)`                   | runs for a navigation this link started, after the component hooks; `nav.cancel()` stops it                      |

- The same options work on a hand-written link or on an element around it: `data-hamur-reload`, `-replace`, `-prefetch`, `-prefetch-delay`, `-scroll`, `-keepfocus` and `-view-transition`. The closest element counts, and `"false"` turns one off. `<body data-hamur-prefetch="hover">` covers the links of a Markdown page.
- An `<area>`, an SVG `<a>` and a link inside an open shadow root are links too, and an option is also read from the elements around the shadow host. A link in a closed shadow root is the browser's. A link in a shadow root is not prefetched when it scrolls into view.
- A link to a `#hash` of the page on screen goes to the browser, unless it carries `replace`, `scroll={false}`, `state` or `onBeforeNavigate`: then Hamur changes only the hash, as `navigate("#hash", options)` does, and runs no hook but the link's own `onBeforeNavigate`.
- [`defineLink` and `useLink`](/api-reference/adapters#definelink-uselink-linkdefaults-uselinkoptions) make your own link. A children function (a scoped slot in Vue, a snippet in Svelte, a callback in html) gets the same `LinkSlot`, and `Link` renders only what it returns.
- [`Navigate`](/api-reference/adapters#navigate-navigateprops) redirects when it renders, and takes `replace` and `state` as `navigate` does; the `302` of a first request carries no state.
- In `hamur dev` a link whose path matches no page, no `GET` server route, no `public/` file and no `proxy`, `redirect` or `rewrite` rule logs [HAMUR_W3014](/errors/HAMUR_W3014) once per path. A path the reroute file's `input` maps is checked as the path it maps to. The server checks the links it renders, the browser those after a navigation. `external` links and other origins are not checked.

@include samples/react/navigation.tsx

@include samples/navigation/link.tsx

[`Time`](/api-reference/adapters#time-timeprops) writes a date with the same text on the server and in the browser:

@include samples/navigation/time.tsx

### Links the browser loads itself

A link is a normal page load when:

- it has a `target` other than `_self`, `download`, `rel="external"` or `data-hamur-reload`, or is clicked with a modifier key;
- it points to another origin or to a path outside `app.baseURL`;
- its path is a `GET` server route that no page shares, a file in `public/`, or a path with a `proxy` rule;
- its path ends in a file extension, as in `/feed.xml`, and no page claims it;
- a `redirect` rule may answer its path, so the server decides: a rule without a condition, an entry whose `host` and `query` conditions hold for the link's URL, or one with a `header` or `cookie` condition, which the browser cannot read. A path the reroute file or a `rewrite` rule maps to is not tested, since the server redirects no rewritten request;
- no route matches it, or the chunk of its page fails to load.

### Link protocols

A target may carry only a scheme of `app.linkProtocols`: `http`, `https`, `mailto`, `tel` and `sms` by default. The scheme is read as the browser reads it, so `" JaVa\tScript:x"` is `javascript`.

| Where                                                      | A refused target                                                                                                     |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `Link`                                                     | renders `href="#"`; `hamur dev` logs [HAMUR_W3003](/errors/HAMUR_W3003) once per scheme                              |
| `navigate()`, `navigateTo()`, `redirect()`, `sendRedirect` | throws [HAMUR_E3015](/errors/HAMUR_E3015) with status 400; a `load` that returns such a `redirect` shows a 400 error |

A listed scheme other than `http` and `https`, such as `mailto:`, needs `{ external: true }` in `navigate()`. Add a scheme in the [config](/configuration#hosts-links-and-more).

## Prefetch

| `prefetchOn`                                 | Starts                                                                              | Fetches                                                                                                                            | Held back by                             |
| -------------------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `{ visibility, interaction, tap }` (default) | each of the three rows below                                                        | as each of the three rows below                                                                                                    | as each of the three rows below          |
| `"interaction"`                              | on hover or focus, after `prefetchDelay` ms                                         | the page's JavaScript and CSS, and its data: the `load` files and the `reads`                                                      | data saver, `2g`, `prefers-reduced-data` |
| `"visibility"`                               | when the link scrolls into view                                                     | JavaScript and CSS, and the prerendered page's data file; at most 4 at a time and 32 data files per page, when the browser is idle | the same                                 |
| `"render"`                                   | when the link is in the page, after hydration or a navigation                       | as `"visibility"`                                                                                                                  | the same                                 |
| `"tap"`                                      | on `pointerdown` (`touchstart` without `PointerEvent`), about 100 ms before a click | what the click would fetch                                                                                                         | nothing                                  |

An object, such as `{ visibility: true, interaction: true }`, turns on several. A link in view never runs a `load` or a read, so a long list of links on screen sends your server no request; only a hover, focus or tap does. `prefetchOn="interaction"` prefetches on hover and focus only, a `prefetchDelay` suits a menu the mouse crosses, and `prefetch={false}` a page with a side effect. A link that leaves the view before its turn waits until it is back.

@include samples/navigation/prefetch.tsx

- A prefetched `load` answer lives 30 seconds, or the page's [`staleTime`](/api-reference/data-details) when that is longer, and is used once; a link in view whose `href` changes is prefetched again; a prerendered page's data file is kept until the tab closes. An error or redirect answer is not kept: the navigation asks again, so a refused prefetch is never shown. The focus that a mouse press gives a link prefetches nothing, since the hover already did.
- The reads of a page are fetched ahead unless code of the app runs between the hover and the click, such as route middleware that does not say [`readsWait: false`](/api-reference/app#defineroutemiddleware-routemiddlewareoptions); [`read`](/api-reference/app#reads) lists what holds them back. The click takes what the hover sent, finished or not, and a click that goes elsewhere does not cancel it.
- A hover, focus, tap or `router.prefetch(to)` that reads a prerendered page's data file also preloads the chunks and stylesheets of the islands of other libraries that file names, those that start at once; `"visibility"` and `"render"` do not, and the click does. A hover, focus, tap or `router.prefetch(to)` also reads the params list of a page with `dynamicParams = false`.
- `router.prefetch(to)` always runs; `{ data: false }` loads the chunks only. [`useRouter`](/api-reference/adapters#userouter) lists its results.
- A link to a page the browser loads as a document adds one `<link rel="prefetch" as="document">` instead. A `dynamicParams = false` page [behind an access rule](/api-reference/data-details#entries) that a link enters by a document is not fetched ahead: no `prefetch` trigger loads it, `router.prefetch(to)` answers `{ type: "skipped" }`, and the [speculation rules](#speculation-rules) leave its paths out.
- A production build also prefetches, when idle, the chunks that the page on screen loads with `import()`, as `<link rel="prefetch">`, once per file, unless `app.link.prefetch` is `false`; a chunk that [`serviceWorker.exclude`](/pwa#files-left-out-of-the-lists-serviceworkerexclude) leaves out is not prefetched. It sets `crossorigin` where `app.crossOrigin` does.
- The navigator's code for navigations and prefetches is a chunk of its own: the client loads it at the first navigation, prefetch or `refresh()`, so a page that does none of them never loads it. When it fails to load twice, a navigation loads its target as a document (back and forward reload the page) and a prefetch answers `{ type: "error" }`.
- `hamur dev` prefetches chunks only, on hover, focus and tap, unless `devServer.prefetch` is `true`.
- A hand-written link takes `data-hamur-prefetch` with `hover`, `visible`, `tap` or `render`, also when it is added later; an empty value means `hover visible tap`.

## Speculation Rules

`app.speculationRules: { prefetch?, prerender? }` lets the browser load documents ahead. Each is `"conservative"`, `"moderate"`, `"eager"`, `"immediate"` or `false`. It writes one `<script type="speculationrules">` in every page document, with the request's nonce or hash.

| Document                                                                                | Links the rules cover                                                                    |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| without a client (`scripts: false`, or an [island page](/rendering-modes#island-pages)) | every same-origin link below `app.baseURL`                                               |
| with a client                                                                           | `a[data-hamur-reload]` and `a[rel~="external"]`; every other link is a client navigation |

- On an island page with an island the rules leave out the links inside [`data-hamur-swap`](/islands-and-streaming#swaps-and-partials), which the swap prefetches itself; `data-hamur-swap="false"` keeps the links inside it.
- Left out: `<baseURL>_hamur/*`, `GET` server routes, public files, `proxy`, `redirect` and `rewrite` rules, `[data-hamur-prefetch="none"]`, routes with `speculation: false`, and a `dynamicParams = false` page [behind an access rule](/api-reference/data-details#entries); with `app.caseSensitive: false` that page is left out as its files spell it and in lower case.
- The request carries `Sec-Purpose: prefetch` and the visitor's cookies, and runs middleware and `load` as a click would.
- The navigator does not prefetch a link the rules cover.

A page whose `GET` has a side effect must set `speculation: false`, in a route rule or on the page. The page then gets no rules script either. `meta.speculation` is [HAMUR_E1051](/errors/HAMUR_E1051).

@include samples/navigation/speculation.tsx

## Page and layout transitions

`app.pageTransition` and `app.layoutTransition` are `false` or `{ name, mode?, appear?, duration? }` ([`PageTransition`](/api-reference/app#pagetransition-transitionmode)). `meta.pageTransition` and `meta.layoutTransition` of the target page override them: `false` is off, `true` is the app's value, an object is merged over it.

| Option     | Values                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `name`     | the class prefix: `<name>-enter-from`, `<name>-enter-active`, `<name>-enter-to`, and the same three with `leave`                     |
| `mode`     | `"default"` (both at once), `"out-in"` (the old page leaves first) or `"in-out"` (the new page enters first)                         |
| `appear`   | `true` also animates the first page the browser renders, never a hydrated one                                                        |
| `duration` | milliseconds, or `{ enter, leave }`; without it, the first `transitionend` or `animationend` of the element, or its longest CSS time |

@include samples/navigation/page-transition.tsx

| Change on screen                                                                                                          | Runs                                                       |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| another page, or the same with new params                                                                                 | the page transition                                        |
| another layout or app root                                                                                                | the layout transition; none when `layoutTransition` is off |
| another query or hash                                                                                                     | none                                                       |
| the first load, a shallow navigation, `refresh()`, an intercepted route, the error page, `prefers-reduced-motion: reduce` | none                                                       |

- **The old page** animates as a copy without ids, marked `inert`, `aria-hidden` and `data-hamur-ghost`. The copy cannot submit, play or run anything. An element that is or holds a custom element leaves without an animation.
- **An element that should not animate** carries `data-hamur-transition="none"`, such as a breadcrumb the layout mounts on every navigation.
- **A page that stays mounted** while its params change has no element to animate, and `hamur dev` logs [HAMUR_W3002](/errors/HAMUR_W3002). Give it a [`meta.key`](/api-reference/routing-details#remounting-a-page) that changes with the param.
- **A newer navigation** ends the running transition and removes its classes and copies.
- `page:transition:finish(route)` is an app hook in the browser that runs once, after the last enter.
- A wrong config value fails at load: `app.pageTransition must be false or { name, mode?, appear?, duration? } (got "fade")`. A wrong `meta` value logs [HAMUR_W3001](/errors/HAMUR_W3001) and the page swaps.

In html the elements to animate come from the comments `<!--hamur-page-->` and `<!--hamur-layout-->` around the page and layout, because each update replaces the whole root. In the other libraries the core observes what the update added and removed.

## View transitions

`app.viewTransition` is `false`, `true`, `"always"` or `{ enabled?, types? }` ([`ViewTransitionOption`](/api-reference/app#viewtransitionoption-viewtransitioncall-viewtransitionhandle)). The option of `navigate` or `Link` comes first, then `meta.viewTransition`, then the config.

@include samples/navigation/view-transition.tsx

- Where the browser has no View Transitions, the page or layout transition runs instead. The two never run together.
- `prefers-reduced-motion: reduce` turns it off, unless the value is `"always"`.
- It does not run for the first load, a hash-only or shallow navigation or `refresh()`. It does for another query of the same page.
- Its types are the app's, the page's, the link's, and `"forward"` or `"back"`. `<html data-hamur-direction>` holds the same word for CSS.

[`transitionName(name)`](/api-reference/adapters#transitionname) names an element that moves between two pages. The name must be a CSS identifier and unique on the page: two elements with one name make the browser skip the transition.

@include samples/navigation/view-transition.css

[`hamur/transitions.css`](/api-reference/app#hamurtransitionscss) has ready-made `fade` and `slide` animations for both kinds of transition.

- The browser holds the page's paint until the update is done, so a `scrollBehavior` promise must not wait for a frame or for `page:transition:finish`.
- The app hook `page:view-transition:start(transition)` gets `ready`, `finished`, `updateCallbackDone` and `skipTransition()`.
- A back or forward the browser already animated (`PopStateEvent.hasUAVisualTransition`, a swipe in Safari or Chrome on Android) runs no view, page or layout transition, also under `"always"`.
- A newer navigation skips the running transition.
- React's own `<ViewTransition>` does nothing during a Hamur navigation.

## Keep-alive

`app.keepalive: true`, or `{ max }` with a default of `10`, keeps every page hidden with its state. `meta.keepalive` overrides it per page. A kept page still runs its `load` as the [client data cache](/data#the-client-data-cache) decides.

A kept page is dropped when the entry above it leaves the screen, when the layout changes, or when more than `max` pages are kept, the least recently shown first. All pages share one count.

| Library               | A kept page                                                                                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React                 | is in `<Activity mode="hidden">`, which unmounts its effects                                                                                                   |
| Vue                   | is in `<KeepAlive>`                                                                                                                                            |
| Preact, Svelte, Solid | is in `<div data-hamur-keepalive="<key>">`, hidden; its effects keep running. The `div` is there from the server render on, so `main > article` does not match |
| html                  | is not kept: there is no component state. `app.keepalive` warns with [HAMUR_W0197](/errors/HAMUR_W0197)                                                        |

[`onPageActivated` and `onPageDeactivated`](/api-reference/adapters#onpageactivated-onpagedeactivated) run when the page is shown and hidden, and on mount and unmount. The html adapter has neither.

## The loading indicator

[`LoadingIndicator`](/api-reference/adapters#loadingindicator-loadingindicatorprops-useloadingindicator) lists its props and `useLoadingIndicator`, which draws your own bar. It also shows for a form submission, not for `refresh()`. A strict `style-src` allows it, and a view transition does not freeze it.

@include samples/navigation/root.tsx

## Pending thresholds and the link state

| Setting                                               | Default | What it does                                                                      |
| ----------------------------------------------------- | ------- | --------------------------------------------------------------------------------- |
| `app.navigation.pendingMs`, or `meta.pendingMs`       | `1000`  | after this time `useNavigation().pending` is true and the pending component shows |
| `app.navigation.pendingMinMs`, or `meta.pendingMinMs` | `500`   | once pending, the new page waits at least this long, so nothing flashes           |

- The wait applies only while the pending state is shown: the pending component is on screen at the commit, or `useNavigation().pending` was read since the document loaded. A Qwik app always counts, as its navigation store copies `pending` on every change. An app that shows neither commits when its loaders end.
- Any read of `pending` counts, a spread or a log of the navigation state included, and it counts until the document unloads, whether or not the component that read it is still mounted.
- The read is checked when the navigation's loaders end. A component that first reads `pending` after that, such as an island that hydrates lazily later, does not hold that navigation, only the next ones.
- A navigation that ends before `pendingMs` is never held. The clock starts after the leave guards and blockers let it go on.
- A navigation that replaces a pending one starts pending, so a redirect chain does not flash.
- The link that started it is marked at once: `aria-busy="true"` and the pending class, `router-link-pending` by default and none for `""`. A redirect moves the mark to the links of the new target.
- `Link`s are marked, and hand-written links with `data-hamur-prefetch` or `data-hamur-pending-class`. [`useLinkStatus()`](/api-reference/adapters#uselinkstatus) reads the state inside a `Link`.
- A link is found by its `href`: the target's path, the origin and path, `#/path` under the hash history, or a page-relative `href`. A hand-written `href` that spells the path otherwise (raw non-ASCII, another case) is not marked; a `Link` never writes one.

@include samples/navigation/pending.tsx

## Focus after a navigation

After the scroll the focus moves, without scrolling, to the first of these that can take it:

1. the element the `#hash` names, by `id` or `name`;
2. an element with `autofocus` in the new part of the page;
3. the first `h1` in the new part of the page, else the first `h1` of the app;
4. the app root.

An element that cannot take the focus gets `tabindex="-1"` until it loses it. `app.navigation.focus` is `"heading"` (the order above), `"root"` (always the app root) or `"none"`.

The focus stays where it is:

- for another query or hash of the same page, `shallow`, `refreshAll` and `refresh`, `keepFocus: true` and `scroll: false`;
- for a link inside `data-hamur-keepfocus`; `"false"` on a closer element turns it back on;
- while the visitor is in a text field, a `select`, a `contenteditable` element or a `textbox`, `searchbox` or `combobox` role;
- when your own code focused an element of the new page;
- when the app runs in an `<iframe>` that does not have the focus, so a preview or an embedded form never pulls the keyboard out of the page around it. The announcement is unchanged.

## Announcing a page

After the focus the navigator writes the page's title into a hidden live region, `#__hamur_announcer`, so a screen reader reads it. Without a title it is the first `h1` of the new part, else the path.

| `app.routeAnnouncer`                 | The region                              |
| ------------------------------------ | --------------------------------------- |
| `{ politeness: "polite" }` (default) | `aria-live="polite"`, `role="status"`   |
| `{ politeness: "assertive" }`        | `aria-live="assertive"`, `role="alert"` |
| `{ politeness: "off" }`              | `aria-live="off"`, no role              |
| `false`                              | none, and nothing is announced          |

- The text is cleared and written 50 ms later, so the same text is read twice. The title and the `h1` are read then, not at the commit. In a view transition the focus and the text wait for the update.
- Nothing is announced on the first load, for another query or hash only, `shallow`, `refreshAll` and `refresh`.
- `useRouteAnnouncer().set("3 results")` replaces the text of the navigation under way. `<RouteAnnouncer />` places the region in your layout. Render it once ([HAMUR_W3004](/errors/HAMUR_W3004)).
- [`useAnnouncer()`](/api-reference/adapters#routeannouncer-userouteannouncer-announcer-useannouncer-routeannouncerprops) is for changes inside a page.

@include samples/navigation/announcer.tsx

## Scroll

A navigation scrolls by the first rule that fits:

1. Back and forward go to the saved position.
2. `scroll: false` keeps the position.
3. A `#hash` goes to its element, found by `id` and then by `name`. A fragment that names none stays put on the page on screen and goes to the top on another page. An empty fragment and `#top` go to the top when no element has that id.
4. `meta.scrollToTop: false`, or a function that returns `false`, keeps the position.
5. Otherwise the page goes to the top.

- `scrollToTop: (to, from) => boolean` also works in a [folder config](/api-reference/routing-details#folder-config), for a whole section.
- `data-hamur-scroll-restore="<id>"` saves the position of an element that scrolls, such as a sidebar, and restores it on back, forward and reload. At most 16 per history entry.
- The positions of the last 100 history entries live as long as the tab does. They are written to the `sessionStorage` item `hamur:scroll` (`<appId>:scroll` under an `appId`) every time the page is hidden, beside `hamur:snapshot` and `hamur:reload`, and read when the app starts, so Back lands in place after a reload, a return from another site or a link that loads the document. A storage that is not there leaves them in memory.
- `data-hamur-scroll="false"` on a link or around it is `scroll={false}`.
- `app.navigation.scrollKey: "path"` saves positions per path, so a link to a page you left scrolled restores it, unless the link has a `#hash` or `scroll: false`.
- On a page the server rendered and that has a client, a reload or a return to a history entry scrolls the window to its saved position from a small inline script right after the app root (the same size and text on every page, with the request's nonce or its hash in the policy), before the first frame, the client entry, the plugins and the hydration. An app with an `appId` has its own, which turns `history.scrollRestoration` back to `"auto"` after `load`, since it may share the document. An island page, a page without scripts, an SPA shell and a page that starts on the first event (Qwik) have none, and their window is restored by the browser or when the app is mounted. The start of the app then moves nothing the visitor has moved since: the window only if it is still where that scroll left it, a container only if it is still at its start.
- A saved position and the top are reached at once, also under `html { scroll-behavior: smooth }`; a `#hash` target follows the page's CSS as a plain link does. A `behavior` that `scrollBehavior` returns is used as it is.
- With a page or layout transition the scroll runs when the leave ended, with a view transition inside its update.
- [`disableScrollHandling()`](/api-reference/app#disablescrollhandling) keeps the position of the navigation that runs.

## Router options

`app/router.options.ts` replaces the scroll rule with your own. [`defineRouterOptions`](/api-reference/app#definerouteroptions-routeroptions-scrollaction-scrollposition) lists what `scrollBehavior` may return. It is client code; the server never imports it.

@include samples/routing/router.options.ts

The other router settings are config keys, which the server and the build read too:

| Setting        | Key                                                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| history mode   | `app.history: "browser"` (default) or `"hash"`, which keeps the path in `location.hash` (`#/about`) and needs `ssr: false`. The static presets then serve `index.html` for every path |
| slash and case | `app.trailingSlash` and `app.caseSensitive` ([Trailing slashes and case](/api-reference/routing-details#trailing-slashes-and-case))                                                   |

[`memoryHistory`](/api-reference/app#memoryhistory-history) keeps the history in memory, for tests and embedded widgets:

@include samples/routing/memory-history.ts

## Leaving a page

| Tool                                                                                                                              | What it does                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [`onBeforeRouteLeave`, `onBeforeRouteUpdate`](/api-reference/adapters#onbeforerouteleave-onbeforerouteupdate)                     | run when the page is left, or stays with new params or a new query; `false` cancels. Never in a layout or the root |
| [`useBlocker`, `usePreventNavigate`](/api-reference/adapters#useblocker-usepreventnavigate-blocker-blockerargs-useblockeroptions) | hold the navigation until your dialog answers, and show the browser's dialog when the tab closes                   |
| [`onBeforeNavigate`](/api-reference/adapters#onbeforenavigate-onnavigate-onafternavigate)                                         | `navigation.cancel()` stops any navigation                                                                         |

@include samples/react/leave-guards.tsx

To leave on purpose, after "discard" or a save, navigate with `block: false`: no blocker is asked, and the browser shows no dialog when the target loads as a document. Guards still run.
Every guard must let a navigation go; the first that blocks ends the list. A form's own navigation is never blocked, and a hash-only navigation runs none of these. They guard no data: that check is in the handler.

## History state and snapshots

| To keep                                               | Use                                                                                             |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| a value with a new history entry                      | `navigate(to, { state })` or `<Link state={…}>`, read with `useRoute().state`                   |
| a modal or a step with its own entry, loading nothing | `router.pushState(url, state)` and `router.replaceState(url, state)`; `""` keeps the URL        |
| what was typed, for back, forward and reload          | [`useSnapshot(key, { capture, restore })`](/api-reference/adapters#usesnapshot-snapshotoptions) |

@include samples/react/history-state.tsx

Each value is at most 65,536 characters serialized. A user can edit history entries, so treat the state as input. A snapshot is kept in `sessionStorage`, so `capture()` must never return a secret. [`useRouter`](/api-reference/adapters#userouter) has the exact rules.

## Events

A script outside the app, such as analytics, listens on `document`. Each event is a `CustomEvent` that does not bubble, with `detail` `{ type, from, to, delta?, appId }`. `from` and `to` are full paths, or `null` when there is no page on that side; `appId` tells several apps on one page apart.

| Event                  | When                                                                                | Cancelable |
| ---------------------- | ----------------------------------------------------------------------------------- | ---------- |
| `hamur:beforenavigate` | after `onBeforeNavigate`; `preventDefault()` is `nav.cancel()`                      | yes        |
| `hamur:navigate`       | after `onNavigate`, before the page changes                                         | no         |
| `hamur:afternavigate`  | after `onAfterNavigate`, and once with `type: "enter"` after the first page mounted | no         |

A hash-only or shallow navigation fires none. The events are typed once the app imports `hamur`.

@include samples/navigation/events.ts

## Clicks during hydration

In React, Preact and Solid a click on a link before the page hydrated is held and becomes a client navigation, which replaces the hydration in progress. `app:mounted` still runs once. In Vue, Svelte and html such a click loads the document.
