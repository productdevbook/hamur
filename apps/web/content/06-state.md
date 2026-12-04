# State

`useState(key, init)` is state that is shared by key and travels with the page. The server creates one store per request, writes it into the payload after rendering, and the browser restores it before hydration, so a value set during server rendering is the value the browser starts with.

@include samples/react/counter.tsx

- The key is always in the call: `useState("count", 0)`, or `useState(countState)` with a key from `defineState` ([API reference](/api-reference/app#definestate-statekey)), which also gives the value its type. A string as the first argument is always the key. A call without a key, such as `useState(() => 1)`, is a type error and throws `useState() needs a key: useState("name", init) or useState(defineState("name", init))`. Pick a short name that says what the value is; a composable that wraps `useState` takes the key from its caller or builds it from its own arguments.
- The key comes first, unlike React's `useState`. `@hamur/adapter-react` and React both export `useState`, so in a file that needs both, import one under another name, as the sample does.
- Every component that uses the same key reads and writes the same value.
- `init` is a value or a function. It runs only while the key has no value; `undefined` counts as a value.
- A write notifies the key's subscribers only when the value changed (`Object.is`).
- The value must be serializable, with the same rules as loader data: see [Data](/data).
- Nothing is shared between requests on the server. Do not keep per-user data in a module-level variable; keep it here.

The return value follows the library: React and Preact return `[value, set]`, Solid `[accessor, set]`, Vue a `Ref`, and Svelte and html an object with `value`.

Route middleware gets the same store as `ctx.state`, so a middleware can check or set a value before the page renders.

## Clearing, once-only work and config

@include samples/react/state-tools.tsx

- `clearState(keys?, { reset = true })` puts state keys back to the `init` their `useState` gave. `keys` is a key, a list or a function of the key; without it every key is matched. With `reset: false` the keys become `undefined`. A key that holds nothing is skipped. The adapter's `clearState` and `callOnce` call `useApp()`, so call them while the component renders. In an event handler, read `const app = useApp()` during render and call `clearState(app, keys)` from `hamur/app`, as the sample does. It does not touch async data; `clearAsyncData` does ([Data](/data#data-in-a-component)).
- `callOnce(key, fn, { mode })` runs `fn` once for `key` and returns a promise. The default mode `"render"` runs it once per page load: the server runs it, and the browser skips every key the server ran, in hydration and in later renders. `mode: "navigation"` runs it once per request on the server and once per client navigation; the first navigation after hydration runs it again, a refresh of the same page does not. Calls of one key while `fn` runs share its promise. If `fn` throws, the key is not done and the next call runs it again.

## Handing a value from the server to the browser

`useState` is the way for a component. A plugin that owns a value outside the store, such as the start of a session or a preference object, uses `useHydration(app, key, get, set)`. The server calls `get()` after the render and writes the result into the page; the browser calls `set(value)` while the plugin runs, before the first render.

@include samples/api/app-hydration.ts

The value is serialized like the rest of the page, custom types included. Nothing is called on a client navigation, and a page that is not server-rendered has no value. A key used twice in one app fails with `useHydration key "prefs" is already used`.

## Cookies

`useCookie(name, options)` has the same shape as `useState` but its value is a cookie. On the server it reads the request's `cookie` header and writes `set-cookie` on the response; in the browser it reads and writes `document.cookie`.

@include samples/react/theme-cookie.tsx

Values are JSON by default, so `useCookie<{ theme: string }>("prefs")` holds an object; a cookie that is not JSON reads as its string. `default`, `encode`, `decode` and `readonly` are in [Adapters](/api-reference/adapters). `set(undefined)` deletes the cookie. The options are those of `setCookie` in [Server](/server); `path` defaults to `/`. A cookie that is `httpOnly` is not visible in the browser. A cookie written after a streamed response has sent its headers is lost, so on a streamed page set the cookie in server middleware.

Where the browser has `cookieStore` (`app.cookieStore`, on by default), a cookie another tab wrote reaches `useCookie` by itself. Code outside the app that writes `document.cookie` tells the app with `refreshCookie(name)`, which re-reads the cookie and notifies the `useCookie(name)` readers whose value changed. It does nothing on the server, and it cannot read an `HttpOnly` cookie. In Vue, `useCookie(name, { watch })` writes the cookie when the ref changes; see [Adapters](/api-reference/adapters#usecookie).
