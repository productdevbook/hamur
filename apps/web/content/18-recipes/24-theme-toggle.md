# Theme toggle

Goal: a button that switches between a light and a dark theme, remembers the choice, and never flashes the wrong one, without hydrating anything for it. It uses both kinds of head script: a function that runs before the first paint, and a [page script](/head#a-script-of-your-own) for the button.

1. Write the button's code as a page script. It changes `data-theme` on `<html>`, stores the choice and keeps `aria-pressed` of the button current:

@include samples/recipes/react/theme-toggle.ts

2. Name both scripts in the component that renders the button, and render the component in a layout. A `useHead` script whose `innerHTML` is [a function](/api-reference/app#headinput) is written into `<head>` and runs before the first paint, so the stored theme, or else the system's, is on `<html>` when the page first shows. A page script is a module and runs later, which would be too late for this:

@include samples/recipes/react/ThemeToggle.tsx

3. Style the two themes on the attribute, such as `:root[data-theme="dark"] { color-scheme: dark; }`.

Both scripts run on every page the layout wraps, also on an [island page](/rendering-modes#island-pages) and on a [script-free page](/rendering-modes#script-free-pages). In `hamur.config.ts`, write the first one as a string in the `innerHTML` of an `app.head` script; `app.head` takes no `?script` import.

See also: [Head](/head), [Hydration](/recipes/hydration).
