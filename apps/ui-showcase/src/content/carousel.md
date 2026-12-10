# Carousel

## Intro

Slides in a row that scrolls, with buttons to the previous and next page, a tab per page and an optional rotation. The `Viewport` is a real scroll container with CSS scroll snap, so touch, a trackpad, the scroll wheel and the browser's own scrolling of a focused element all work; `Previous`, `Next`, the tabs, rotation and `actionsRef` scroll it for you. `value` is the index of the current slide, 0-based (`defaultValue` 0); `onValueChange` reports a change with its reason (`previous-press`, `next-press`, `item-press`, `keyboard`, `scroll`, `drag`, `autoplay`, `imperative-action`, or `missing` when the current slide is removed) and the page in its event details, and `onValueChangeComplete` fires once the scroll that brought it has settled. A change from a press can be canceled; one from a scroll or a drag scrolls back, as a controlled `value` that does not follow does.

A page is the slides fully in view: with several per view, `Previous` and `Next` move by a page (`slidesPerMove` set to a number moves by that many), and the `TabList` has one `Tab` per page, named "Slide 3" or "Slides 4 to 6". The slides are `Slide`s in document order, with no index prop; the pages appear once they are measured, after hydration. `align` places a slide at the start, center or end; `snapType` sets mandatory or proximity snapping; `orientation` scrolls on y; `loop` rewinds from the last page to the first and back, by scrolling, with no copies of the slides. A slide with no part in view is inert, so Tab, find and a screen reader's reading skip it; `offscreenSlides="interactive"` keeps every slide reachable, for a row of cards that is a list. `mouseDrag` lets a mouse drag the `Viewport`, and a click at the end of a drag does not follow the link under it.

`autoplay` rotates the slides every `autoplayInterval` (5000 ms) and needs an `AutoplayControl` to stop it. Hovering the Root holds the rotation (`data-paused`); keyboard focus inside, a press on a control or a scroll stops it until the `AutoplayControl` starts it again; it starts stopped under the system's reduced motion setting, and without `loop` it stops on the last page. `playing`, `defaultPlaying` and `onPlayingChange` hold that state. `labels` sets every text (the role descriptions, the slide and tab names, the control names and the `Value` text "2 of 5").

## Pattern

Carousel (the APG pattern), with tabs as the slide picker

## Keyboard

| Keys                      | Does                                                                            | Part            | Test                                                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space`          | Presses Previous or Next; focus stays on the button                             | Next            | `../behavior-tests/src/carousel/CarouselNavigation.test.tsx` "presses Next with Enter and Space, keeping focus on it"                                                |
| `Tab`                     | Moves from Next into the current slide, never into a slide out of view          | Slide           | `../behavior-tests/src/carousel/CarouselScroll.test.tsx` "Tab from Next reaches the first focusable element of the current slide, never one in an off-screen slide"  |
| `Tab`                     | Reaches the tab of the current page, the list's one Tab stop                    | Tab             | `../behavior-tests/src/carousel/CarouselTabs.test.tsx` "renders Tabs as role="tab" buttons, the current one selected and the only Tab stop"                          |
| `ArrowLeft`, `ArrowRight` | Move focus to the previous or next tab and show its page, wrapping at both ends | TabList         | `../behavior-tests/src/carousel/CarouselTabs.test.tsx` "arrows move focus and select, wrapping at both ends, with reason keyboard"                                   |
| `ArrowLeft`, `ArrowRight` | Are mirrored in a right-to-left layout                                          | TabList         | `../behavior-tests/src/carousel/CarouselTabs.test.tsx` "mirrors Left and Right in RTL"                                                                               |
| `ArrowUp`, `ArrowDown`    | Move between the tabs when `orientation` is vertical                            | TabList         | `../behavior-tests/src/carousel/CarouselTabs.test.tsx` "uses Up and Down when vertical"                                                                              |
| `Home`, `End`             | Show the first or the last page                                                 | TabList         | `../behavior-tests/src/carousel/CarouselTabs.test.tsx` "Home and End select the first and the last page"                                                             |
| `Enter`, `Space`          | Stops or starts the rotation; the button's name switches                        | AutoplayControl | `../behavior-tests/src/carousel/CarouselAutoplay.test.tsx` "stops and restarts rotation when pressed, with reason autoplay-press, switching its name"                |
| `Tab` into the carousel   | Keyboard focus inside stops the rotation; leaving does not restart it           | Root            | `../behavior-tests/src/carousel/CarouselAutoplay.test.tsx` "keyboard focus entering the Root stops rotation with reason focus-in; focus leaving does not restart it" |

## Accessibility

| Part            | Sets                                                                                                                                                                          | So that                                                                                        |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Root            | `role="region"` with the role description "carousel", named by `aria-label` or `aria-labelledby` (a development warning without one); `role="group"` from the app replaces it | the carousel is a landmark with its name, said as a carousel                                   |
| Slide           | `role="group"` with the role description "slide" and the name "3 of 5"; with a TabList, `role="tabpanel"` without a role description and the same name                        | each slide says where it is; the tab panels are not given a second role                        |
| Slide           | `inert` on a slide with no part in view, decided when a scroll settles and never on a slide that holds focus                                                                  | Tab, find and the reading order reach only what is shown                                       |
| Viewport        | `aria-live="off"` while rotating and `polite` otherwise, `aria-busy="true"` while scrolling, an `id` the controls point to                                                    | a slide the reader brings in is announced once, and rotation is not read out every few seconds |
| Previous        | a `button` named "Previous slide" unless it has text or `aria-label`, `aria-controls` the Viewport; on the first page `aria-disabled` and still focusable                     | focus is not lost when the button stops working                                                |
| Next            | the same, named "Next slide", disabled on the last page                                                                                                                       | as Previous                                                                                    |
| AutoplayControl | a `button` named "Stop automatic slide show" while rotating and "Start automatic slide show" otherwise, with no `aria-pressed`                                                | the name says what a press does; moving content can be stopped (WCAG 2.2.2)                    |
| TabList         | `role="tablist"` named "Choose slide to display", one Tab stop, `aria-orientation="vertical"` when vertical                                                                   | the pages are one control, crossed with the arrow keys                                         |
| Tab             | `role="tab"`, `aria-selected` on the current page, `aria-controls` the page's slides, named "Slide 2" or "Slides 4 to 6" unless it has text                                   | each tab says which slides it shows                                                            |
| Value           | the text "2 of 5", not a live region                                                                                                                                          | the position can be shown without being announced twice                                        |

- Pausing (WCAG 2.2.2): rotation is off unless `autoplay` is set, and then the `AutoplayControl` stops it; hover holds it, keyboard focus stops it, and the system's reduced motion setting starts it stopped.
- Dragging (WCAG 2.5.7): `mouseDrag` is opt-in, and `Previous`, `Next` and the tabs reach every slide without a drag.
- Target size (WCAG 2.5.8): the examples' dot tabs draw an 8 px dot in a 24 by 24 px button; the arrows are 40 px.
- Scrolling by keyboard: the examples give the `Viewport` `tabindex="0"` (but the cards example, whose links are focusable), so a scroller with no focusable content is still reachable and scrolls with the arrow keys.
- Focus not obscured (WCAG 2.4.11): the Viewport is a real scroller, so the browser scrolls a focused element into view.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack speak the role descriptions, the "3 of 5" names, the tabs over tab panels and a slide that leaves `inert` inside the polite Viewport has not been tested by hand.

## Focus order

1. In document order. The examples follow the pattern's order: the `AutoplayControl` first, then `Previous` and `Next`, then the current slide's content, then the tab of the current page. Nothing takes focus on mount.
2. `Previous` and `Next` keep focus when they scroll, and when they are disabled at either end.
3. Slides out of view are skipped until they scroll in; with `offscreenSlides="interactive"` every slide's content is reachable and the browser scrolls a focused one into view.
4. The `TabList` is one Tab stop: the tab of the current page, or the tab that last had focus while focus stays in the list.

## Or something else

| Component                  | Pick it when                                                             |
| -------------------------- | ------------------------------------------------------------------------ |
| [Tabs](tabs)               | the panels have names of their own and only the selected one is rendered |
| [Scroll Area](scroll-area) | the content only scrolls, with no pages or position to report            |
| [Pagination](pagination)   | the pages are separate views or requests, not slides side by side        |

## Examples

| Example      | How                                                                                                                                                |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | Five slides, one per view, with `Value`, `Previous` and `Next` above the `Viewport` and dot tabs from the `TabList` function under it.             |
| `multiple`   | Eight slides three to a view with the fourth peeking: `Previous` and `Next` move by three, and there are three tabs, the last one "Slides 7 to 8". |
| `autoplay`   | `autoplay` with `loop`, the `AutoplayControl` first in the bar, and a note that the rotation starts stopped under reduced motion.                  |
| `thumbnails` | A `Tab` per slide with a picture and the slide's title, which names it.                                                                            |
| `vertical`   | `orientation` vertical: the slides scroll up and down, and the tabs sit between `Previous` and `Next` in a column.                                 |
| `loop`       | `loop` on three slides: `Previous` on the first goes to the last and `Next` on the last to the first.                                              |
| `controlled` | `value` in the example's state: `onValueChange` writes it and its reason, and First and Last outside the carousel set it.                          |
| `cards`      | Six linked cards two to a view with `offscreenSlides="interactive"` and `mouseDrag`.                                                               |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .carousel-tab::before {
    transition: width 0.2s;
  }
}
.carousel-slide:not([data-active]) {
  opacity: 0.6;
}
```

Scrolls the component starts are smooth by default (`scrollBehavior`) and instant under reduced motion; a swipe is the browser's own scroll.
