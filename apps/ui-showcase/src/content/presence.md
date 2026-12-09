# Presence

## Intro

An element that stays on screen while it animates out. `Presence` renders one `div` of your own while `present` is true, plays its enter animation, and when `present` turns false keeps the element until its exit animation has finished, then removes it. With `keepMounted` it hides the element with `hidden` instead of removing it. The part does no animating itself: it writes a starting-style and an ending-style attribute on the element and waits for the animations and transitions your CSS runs on them. There is no hook, provider or directive besides the part, and in Angular the part is the attribute directive `[hamurPresence]` on your own element.

`present` is required and yours: nothing inside the part changes it. Set it from state, show the element with `true`, hide it with `false`. The element has no role and no ARIA attribute, and takes `render` to become another element. Inside it, children render as usual.

On a client mount with `present` true, and each time `present` turns true, the element is in the document, marked open and with the starting-style attribute, in one commit; the starting style is removed on the next animation frame, so a transition on the element runs from the starting style to its normal one. When `present` turns false, the element is marked closed and gets the ending-style attribute and `inert` in one commit, and leaves when its animations have finished. The wait is for the element's own animations and transitions: a CSS transition, a keyframe animation, or one started with `element.animate()`. There is no timeout and no duration to give. An animation that writes styles on each frame is not seen: keep `present` true until it ends.

Presence has no group or list mode. To animate an item out of a list, keep the item in the list with `present` false and drop it from the list in `onPresentChangeComplete`; key each Presence by its item. A Presence inside one that is leaving is not told to leave and goes with its ancestor, so animate its content through the ancestor's ending-style attribute within the ancestor's own duration.

The attributes are plain `data-` attributes on the element, shown here for a panel that is shown, leaving, and kept hidden:

```html
<!-- shown, after its first frame -->
<div class="Panel" data-open="">...</div>
<!-- the first frame of an enter: data-starting-style="" is added -->
<!-- during an exit -->
<div class="Panel" data-closed="" data-ending-style="" inert="">...</div>
<!-- after an exit with keepMounted -->
<div class="Panel" data-closed="" hidden="">...</div>
```

## Pattern

[Success Criterion 2.3.3 Animation from Interactions](https://www.w3.org/TR/WCAG22/#animation-from-interactions); [inert](https://html.spec.whatwg.org/multipage/interaction.html#the-inert-attribute) and [hidden](https://html.spec.whatwg.org/multipage/interaction.html#the-hidden-attribute) in the HTML Living Standard

## Keyboard

Presence takes no focus and has no keys. The buttons in the examples are plain buttons: `Enter` and `Space` press them.

## Accessibility

| Part     | Sets                                                                                                    | So that                                                                          |
| -------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Presence | no role or ARIA; an open or closed mark; `inert` from the start of an exit; `hidden` with `keepMounted` | a leaving element cannot be reached while it fades, and a hidden one is not read |

- The element is `inert` from the start of its exit to its removal, or to `hidden`: Tab, a pointer and a screen reader's virtual cursor skip it while it fades. An `inert` you wrote yourself stays; the part never removes one it did not write. It writes no `aria-hidden`.
- Move focus out before you set `present` to false. When an exit starts with focus inside the element, the element becomes `inert` and the browser moves focus to the document body, so keyboard and screen reader users lose their place. The part moves no focus; in development it warns once per mounted part. Focus the control that comes next, usually the one that shows the element again, and then change `present`.
- Content that must be announced when it appears does not belong in a region inside the Presence: the element is new in the document, and a live region that appears with its text is often not read. Use `announce` from [Live Announcer](live-announcer) for the message.
- `keepMounted` keeps the element in the document, `hidden`, while it is not present: from the first render when it starts not present, and after each exit. Its content is not shown, not focusable and not read, and its children keep their state, such as an input's value or a scroll position.
- Reduced motion stays in your CSS. Presence writes no code for `prefers-reduced-motion`: wrap motion, such as a slide or a scale, in `@media (prefers-reduced-motion: no-preference)` and keep a fade, which the success criterion does not count as motion (see Animation). With no animation at all, the exit ends after one frame.
- Hydration: an element that was in the server HTML gets no starting-style attribute when it hydrates, and no completion: it was painted already, so it does not enter again. Every client mount with `present` true enters. With `present` false and no `keepMounted` the server writes nothing; with `keepMounted` it writes the element with `hidden` and the closed mark.
- `onPresentChangeComplete` is called once after each change of `present` whose enter or exit has settled, with the new value. It is not called for the first render or for hydration. When `present` changes again during an animation, the first change is canceled and only the new direction completes, so it never runs twice for one change. With no animations it runs after one frame.
- Screen readers: how VoiceOver, NVDA and JAWS treat the examples has not been tested by hand.

## Focus order

1. Presence is not focusable; its focusable children are tab stops while it is present.
2. A leaving element is `inert`: focus passes over it, and an element that held focus when the exit started loses it to the document body.
3. A `keepMounted` element that is hidden has no tab stops.

## Or something else

| Component                  | Pick it when                                                          |
| -------------------------- | --------------------------------------------------------------------- |
| [Collapsible](collapsible) | one section shows and hides with a button and animates its height     |
| [Popover](popover)         | the element floats over the page; popups run their own enter and exit |
| [Dialog](dialog)           | the element is modal and needs a focus trap and an inert page         |

## Examples

| Example        | How                                                                                                                                      |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`         | A button sets `present` on a panel that fades and scales in and out with transitions on the starting-style and ending-style attributes.  |
| `keep-mounted` | The same panel with `keepMounted`, so it stays in the document, hidden, and a status line reads what `onPresentChangeComplete` reported. |

## Animation

```css
.Panel {
  transition: opacity 200ms;
}

.Panel[data-starting-style],
.Panel[data-ending-style] {
  opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .Panel {
    transition:
      opacity 200ms,
      scale 200ms;
  }

  .Panel[data-starting-style],
  .Panel[data-ending-style] {
    scale: 0.96;
  }
}
```

With reduced motion the panel only fades, and the scale is skipped. A keyframe animation works the same way on the open and closed marks. A view transition needs no Presence: start it around your own state change, with `document.startViewTransition(() => setShown(true))`.
