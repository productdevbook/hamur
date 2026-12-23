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

- Kept: a tap on a button or on any other element, where a second tap straight after the first on the same element counts once, since it is usually the visitor trying again; each change of a checkbox or a radio button; the text typed in a field and the choices in a `select`, which hydration may reset; the reset of a form; the submission of a form that has no `action`, with the button that sent it. They are given back in the order they were made.
- Left to the browser, which answers at once: links, a form with an `action`, a button with a `formaction`, `summary`, labels, a player's `controls`, and buttons with `popovertarget` or `commandfor`.
- A tap is given back after the page's own scripts started, so a listener added there hears it too.
- On an island page each island keeps its own taps until it hydrates, and a [lazy part](/islands-and-streaming#lazy-hydration) keeps them until its trigger fired and its code ran. A part whose code still loads when the page around it hydrated, such as a `lazy` component of React or Preact in a `Suspense` or an async component of Vue, keeps its taps until it has hydrated too. React drops the server's HTML of such a part, and the tap with it, when the component that renders its `Suspense` changes state first.
- What will not hydrate keeps nothing: when the app's code fails to load, and for an island or a lazy part whose media query does not match, the browser and the page's other scripts get the tap instead.
- A tap or a submission that waited 10 seconds is let go in the same way. One whose element hydration replaced is dropped, and leaving the page drops them all, also when the visitor comes back to it.

A tap that is given back is not a tap of the visitor to the browser. For about five seconds after a real one, the APIs that ask for the visitor's own tap still work; later the browser refuses them as it does without a tap: `navigator.clipboard.writeText()`, `showPicker()`, `requestFullscreen()` and `play()` with sound reject or throw a `NotAllowedError` or a `TypeError`, and `window.open()` returns `null`. Handle the refusal, as on any page; the visitor's next tap works. An `<input type="file">`, a link with `target="_blank"` and a `<video controls>` need no code, so the browser answers them before hydration too.

It is a small inline script in `<head>`, with the request's nonce or its hash under a [content security policy](/sessions-and-security#content-security-policy). A page without client code has none, and neither has Qwik, which answers a tap without hydration.

A page that uses `useState` or `useAsyncData` needs none of this for its data: the value computed on the server travels in the payload, and the browser starts from it.

See also: [Islands and streaming](/islands-and-streaming#client-only-parts-and-hydration-helpers), [Dev server](/dev-server#hydration-mismatch-report), [State](/state).
