# CSPProvider

## Intro

Configures how Base UI components render inline `<style>` and `<script>` tags under a Content Security Policy: a `nonce` for each tag, or `disableStyleElements` to leave the styles out.

## Pattern

Provider (renders no element)

## Keyboard

CSPProvider renders nothing you interact with and has no keys.

## Accessibility

| Part        | Sets                                                                     | So that                                                                           |
| ----------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| CSPProvider | nothing in the page; `nonce` on the inline tags of the components inside | the components keep working under a strict policy, with no change to what is read |

## Focus order

1. CSPProvider adds no element and no tab stop.

## Or something else

Pick by what the app needs from its root.

| Component                               | Pick it when                                               |
| --------------------------------------- | ---------------------------------------------------------- |
| [DirectionProvider](direction-provider) | the components inside should follow a right-to-left layout |

## Examples

CSPProvider has no live example: it changes the tags the components render, not how they look or behave.

## Animation

CSPProvider renders nothing to animate.
