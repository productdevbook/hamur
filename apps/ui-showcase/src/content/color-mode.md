# ColorMode

## Intro

The reader's choice of light, dark or system, as state for a page that offers that choice: a page that only follows the system needs no script, because CSS `color-scheme: light dark` with `light-dark()` or a `prefers-color-scheme` query already does it. ColorMode has no part and renders nothing: each package exports `createColorMode`, `useColorMode`, `getColorModePrehydrationScript`, `getColorModeRootAttributes` and `readColorModeCookie`, and the control is yours, built from [SegmentGroup](segment-group), [Menu](menu) radio items or [Toggle](toggle). A menu in the header is the recommended compact one. Web components use the store itself.

Create one store in a module, `createColorMode(options)`, and import it where the control is. It keeps the choice, resolves `system` against the operating system, writes `<html>`, and follows the system and other tabs from the moment it is created in a browser, so a page with no control follows them too. `useColorMode(colorMode)` gives `preference`, `mode` (what is shown, undefined while the server cannot know it), `systemMode`, `forced` and `colorMode.setPreference`: plain values in React, refs in Vue, signals in Angular, accessors in Solid, and getters in Svelte, where you read them from the returned object instead of destructuring it. Do not call `colorMode.destroy()` from a component: the store belongs to the module.

On `<html>` it writes `[data-color-mode]` (`light` or `dark`), `[data-color-mode-preference]` (`light`, `dark` or `system`), the class of `darkClass` while dark (`dark` by default) and `style.colorScheme`. Style from these, not from a `prefers-color-scheme` query, which keeps reporting the system after the reader chose the other mode. Write `<meta name="color-scheme" content="light dark">` once in the page; the store never changes it.

**Before the first paint.** `getColorModePrehydrationScript(colorMode.options)` returns the text of a classic script. Put it in `<head>`, after any `theme-color` meta, without `async`, `defer` or `type="module"`, and with your page's nonce on the tag under a Content Security Policy: [CSPProvider](csp-provider) does not reach a tag you write. Do not render the script from a component. A framework that owns `<html>` must be told that the script writes its `class`, `style` and the two data attributes.

**With a server.** With `storage: 'cookie'` the server reads the choice with `readColorModeCookie(cookieHeader, key)`, writes `getColorModeRootAttributes(preference, options)` on `<html>`, and passes the same value to `useColorMode(colorMode, { serverPreference })`, which holds it for the server render and the first client render. The attributes are HTML: `class`, and `style` as a string. In React, do not spread them; write `className={root.class}` and `style={mode && { colorScheme: mode }}`, where `mode` is `root['data-color-mode']`, beside the two data attributes. Without it both use `defaultPreference`, and the client updates after it has mounted.

The other options are `storageKey` (`null` keeps nothing), `defaultPreference`, `forcedMode` (the page shows one mode, the stored choice is kept, and you disable the control), `themeColor` (the `content` of every `theme-color` meta; installed web apps use it, ordinary tabs of current browsers ignore it) and `onColorModeChange`, which reports a change and cannot cancel it. A choice is written only by `colorMode.setPreference`, so a changed default reaches readers who never chose. When storage is off or full the choice lasts for the page.

## Pattern

[Radio Group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/), [Menu Button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/) and [Button](https://www.w3.org/WAI/ARIA/apg/patterns/button/), WAI-ARIA Authoring Practices, for the three controls; [color-scheme](https://www.w3.org/TR/css-color-adjust-1/#color-scheme-prop), CSS Color Adjustment

## Keyboard

| Keys                                 | Does                                                                                                | Part         | Test                                                                                                            |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------- |
| `ArrowLeft`, `ArrowRight`            | In the segment recipe, checks the next choice and applies it at once                                | useColorMode | `../../ui/src/color-mode/ColorMode.test.tsx` "checks and applies each arrow press"                              |
| `ArrowUp`, `ArrowDown`, then `Enter` | In the menu recipe, the arrows only move; Enter applies, closes the menu and returns to the trigger | useColorMode | `../../ui/src/color-mode/ColorMode.test.tsx` "moves with the arrows, applies on Enter and gives the focus back" |

ColorMode itself handles no key and binds no shortcut.

## Accessibility

| Part            | Sets                                                                                  | So that                                                                      |
| --------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| createColorMode | two data attributes, a class and `color-scheme` on `<html>`; no role, id or live text | your CSS, the browser's form controls and its scrollbars show the same mode  |
| useColorMode    | nothing in the page                                                                   | the control you build states the choice with the role and state of its parts |

- Name the control "Color mode" and keep the name the same on every page. The two-state toggle is named "Dark mode" and keeps that name while `aria-pressed` changes; never give it `mixed` for the system.
- The toggle cannot say "system": its first press leaves it, and the toggle offers no way back. Use the menu or the segments when the reader should be able to return to it.
- A radio group applies every arrow press, so holding a key restyles the whole page quickly. The menu applies only on Enter or a press and is the calmer choice.
- Do not announce the change: the focused control already reports its state.
- Both modes have to meet the contrast criteria (WCAG 1.4.3 and 1.4.11), and the chosen option must not be shown by colour alone.
- Screen readers: how VoiceOver, NVDA and JAWS read the three controls has not been tested by hand.

## Focus order

1. ColorMode adds no element and no tab stop.
2. A change of mode never moves the focus.

## Or something else

| Component                     | Pick it when                                              |
| ----------------------------- | --------------------------------------------------------- |
| [SegmentGroup](segment-group) | the three choices sit in a settings row and apply at once |
| [Menu](menu)                  | the control is one compact button in a header             |
| [Toggle](toggle)              | light and dark are enough once the reader presses it      |

## Examples

| Example   | How                                                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------------------ |
| `hero`    | A "Color mode" button that opens a menu of three radio items which close it on a press; the card follows the mode. |
| `segment` | A SegmentGroup of Light, Dark and System that checks none until the mode is known.                                 |
| `toggle`  | A "Dark mode" Toggle, pressed while the mode is dark; a press stores light or dark.                                |

Each example keeps its choice under its own `storageKey`, so the three do not answer each other on one page, and sets `darkClass` to `null` because its card is styled from `mode`.

## Animation

ColorMode has no state to animate and injects no style. To cross-fade a change, call it inside a view transition, `document.startViewTransition(() => colorMode.setPreference('dark'))`: `<html>` is written before the call returns. CSS that follows the root changes with it; markup your framework renders from `mode` needs the framework to flush inside the callback. Skip it under `prefers-reduced-motion`. To keep your own CSS transitions from running during a change, turn them off for that frame in your app.
