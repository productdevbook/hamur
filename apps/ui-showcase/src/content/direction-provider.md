# DirectionProvider

## Intro

Enables right-to-left behavior for the Base UI components inside it. Set `direction` to `"rtl"`; read it in your own components with `useDirection`.

## Pattern

Provider (renders no element)

## Keyboard

DirectionProvider adds no keys; it flips the arrow keys of the components inside, so `ArrowLeft` moves forward in a right-to-left slider or toolbar.

## Accessibility

| Part              | Sets                                                 | So that                                                                                 |
| ----------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------- |
| DirectionProvider | no attribute; set `dir="rtl"` on an element yourself | the browser lays out and reads text right to left, and the components move the same way |

## Focus order

1. DirectionProvider adds no element and no tab stop.

## Or something else

Pick by what the app needs from its root.

| Component                   | Pick it when                                  |
| --------------------------- | --------------------------------------------- |
| [CSPProvider](csp-provider) | the page runs under a Content Security Policy |

## Examples

| Example | How                                                            |
| ------- | -------------------------------------------------------------- |
| `hero`  | A slider inside a right-to-left provider fills from the right. |

## Animation

DirectionProvider renders nothing to animate.
