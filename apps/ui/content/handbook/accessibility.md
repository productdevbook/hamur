## What the components do

Each component follows the matching [WAI-ARIA pattern](https://www.w3.org/WAI/ARIA/apg/patterns/) where there is one, and a native control where HTML has one.

- **Roles and states.** The parts write their roles and keep `aria-expanded`, `aria-checked`, `aria-selected` and the others in step with what is on the screen.
- **Names.** A part that names another is connected to it: `Dialog.Title` to the dialog, `Field.Label` to the control, `Field.Description` and `Field.Error` to its description.
- **Keyboard.** Everything a pointer does has a key. Arrow keys follow the reading direction when the page is right to left.
- **Focus.** A dialog moves focus inside, keeps it there and gives it back when it closes. A list, a menu or a toolbar is one Tab stop.

The **Keyboard** and **Accessibility** sections of each component's page list its keys, the attributes each part sets and the order of focus. [Dialog](/docs/dialog) and [Combobox](/docs/combobox) are good ones to start with.

## What stays yours

### Name every control

A visible label is best. A control that shows only an icon needs its name in `aria-label`.

:::react
```tsx
<Dialog.Close aria-label="Close">
  <CloseIcon />
</Dialog.Close>
```
:::

:::vue
```vue
<Dialog.Close aria-label="Close">
  <CloseIcon />
</Dialog.Close>
```
:::

:::svelte
```svelte
<Dialog.Close aria-label="Close">
  <CloseIcon />
</Dialog.Close>
```
:::

:::angular
```html
<button hamurDialogClose aria-label="Close">
  <app-close-icon />
</button>
```
:::

:::solid
```tsx
<Dialog.Close aria-label="Close">
  <CloseIcon />
</Dialog.Close>
```
:::

:::web
```html
<hamur-dialog-close>
  <button type="button" aria-label="Close"><svg aria-hidden="true">…</svg></button>
</hamur-dialog-close>
```
:::

### Keep focus visible

The components ship no CSS, so a focus ring is yours to draw. Use `:focus-visible`, and `data-highlighted` for the item the arrow keys are on.

```css
.button:focus-visible {
  outline: 2px solid #0b6e99;
  outline-offset: 2px;
}
.menu-item[data-highlighted] {
  background: #e9e9e5;
}
```

### Contrast and size

WCAG 2.2 level AA asks for these:

| What | At least |
| --- | --- |
| Text | 4.5:1 against its background |
| Text of 24px, or 18.66px in bold | 3:1 |
| The edge or fill that shows a control and its state | 3:1 |
| The area a pointer can press | 24 by 24 CSS pixels |

### Respect reduced motion

Turn movement off for the people who asked for it. [Animation](/handbook/animation) has the rule.

### Say what changed

Text that appears on its own, such as "Saved", is silent for a screen reader until something announces it. [Toast](/docs/toast) does it for its messages, and [Live Announcer](/docs/live-announcer) for any text of yours.

## Help for a page

- [Skip Nav Link](/docs/skip-nav-link) takes a keyboard user past the navigation.
- [Visually Hidden](/docs/visually-hidden) keeps text for screen readers only.
- [Direction Provider](/docs/direction-provider) tells the components that the page is right to left.
- [Focus Trap](/docs/focus-trap) keeps Tab inside a region of yours.

## Check your page

1. Put the mouse away. Reach and use everything with Tab, the arrow keys, Enter, Space and Escape, and see where focus is at every step.
2. Zoom to 200%, then make the window 320 pixels wide. Nothing should be cut off.
3. Run an automated checker. It finds missing names and low contrast, not a confusing order.
4. Listen to the main flow with a screen reader: VoiceOver on a Mac or an iPhone, NVDA on Windows, TalkBack on Android.

Something wrong in a component itself? [Open an issue](https://github.com/productdevbook/hamur/issues/new) with the browser and the screen reader you used.
