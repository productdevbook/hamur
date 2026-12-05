# State

`useState` keeps a value that every component can read, on the server and in the browser.

@include samples/react/counter.tsx

The first argument is the name of the value, the second is where it starts. A value the server sets is there when the page opens in the browser.

> React has a `useState` too, for one component. This file imports Hamur's under another name, so that you can use both.

React and Preact get `[value, set]`, Solid an accessor and `set`, Vue a `Ref`. Svelte and html get an object with `value`, Angular a signal from `injectState`.

## Share state between components

Two components that use the same name share the value. Define it once, and both get its type:

@include samples/react/cart.tsx

> Do not keep a visitor's data in a variable outside a component. On the server, all visitors share that variable.

The value can hold what [the payload](/data#what-goes-into-the-payload) can hold. In route middleware, the same values are in `ctx.state`.

## Clear state

`clearState` puts a value back to where it started:

@include samples/react/state-tools.tsx

Without a name it clears everything. See [`clearState`](/api-reference/app#clearstate) for lists and patterns.

## Run code once

Code in a component runs on the server and again in the browser. `callOnce` runs it one time for each page load:

@include samples/react/call-once.tsx

To run it on every navigation, pass `{ mode: "navigation" }`. See [`callOnce`](/api-reference/app#callonce-calloncemode).

## Cookies

`useCookie` works like `useState`, but the value is kept in a cookie. With `maxAge`, it is still there when the visitor comes back.

@include samples/react/theme-cookie.tsx

A value is stored as JSON, so a string has quotes: `set("accepted")` writes `%22accepted%22`. When another service reads the cookie, pass `encode: String, decode: String`. A cookie can also hold an object. Set it to `undefined` to delete it. The browser cannot read a cookie that is `httpOnly`.

> On a [streamed page](/islands-and-streaming), set cookies in server middleware. A cookie set after the first part of the page was sent is lost.

When code outside Hamur changed a cookie, call `refreshCookie(name)`. All options are under [`useCookie`](/api-reference/adapters#usecookie).

## Handing a value from the server to the browser

An app plugin can own a value that is not in `useState`. `useHydration` sends it along with the page:

@include samples/api/app-hydration.ts

The server calls the first function and the browser the second, before the page renders. See [`useHydration`](/api-reference/app#usehydration).
