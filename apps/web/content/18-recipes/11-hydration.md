# Hydration

Goal: the first render in the browser produces the markup the server sent, so the library attaches to it without repairing anything. A mismatch comes from a value that differs between the two: `Date.now()`, `Math.random()`, a `typeof window` branch, a locale, or a browser extension that edits the page.

1. Find the mismatch. In `hamur dev` a page whose first browser render differs from the server's HTML is reported, the same for all six adapters: a line in the browser console and the terminal, and by default a panel with the server's and the client's markup side by side. See [Debugging](/recipes/debugging).
2. Fix it by making both renders read the same value. `useHydrated()` is `false` on the server and in the hydration render and `true` once the app mounted, so a browser-only value waits for it. `ClientOnly` renders its `fallback` in both and its children after mount. `useId()` gives an id that is equal on both sides, where `Math.random()` would not be:

@include samples/recipes/react/Hydration.tsx

3. For a value that must be right before the first paint, such as a theme class on `<html>`, use `onPrehydrate` or a `useHead` script with `hydrationSafe` on the attribute. The script runs before hydration, so there is no flash and no mismatch.
4. For a part that never needs to run in the browser, make it a [server-only component](/islands-and-streaming) (`<Name>.server.<ext>`): it is rendered on the server and never hydrated.

## Taps before hydration

The server's HTML is on screen before the page's code has loaded. What a visitor does in between is kept and answered once the page has hydrated, with nothing to write or to turn on:

@include samples/recipes/react/EarlyTaps.tsx

A tap on the first button counts, and a search sent early is answered with the text that was typed.

- Kept: a tap on a button or on any other element, once per element, since a second tap is usually the visitor trying again; each change of a checkbox or a radio button; the text typed in a field and the choice in a `select`, which hydration may reset; the submission of a form that has no `action`. They are given back in the order they were made.
- Left to the browser, which answers at once: links, a form or a button with an `action` or `formaction`, `summary`, labels, and buttons with `popovertarget` or `commandfor`.
- On an island page each island keeps its own taps until it hydrates, and a [lazy part](/islands-and-streaming#lazy-hydration) keeps them until its trigger fired and its code ran.
- A tap or a submission that waited 10 seconds is let go: the page's other scripts and the browser get it, as if nothing had kept it. One whose element hydration replaced is dropped. Loading another page drops them all.

It is a small inline script in `<head>`, with the request's nonce or its hash under a [content security policy](/sessions-and-security#content-security-policy). A page without client code has none, and neither has Qwik, which answers a tap without hydration.

A page that uses `useState` or `useAsyncData` needs none of this for its data: the value computed on the server travels in the payload, and the browser starts from it.

See also: [Islands and streaming](/islands-and-streaming#client-only-parts-and-hydration-helpers), [Dev server](/dev-server#hydration-mismatch-report), [State](/state).
