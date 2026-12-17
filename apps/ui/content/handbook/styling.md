## Classes

Every part takes a class, and nothing else on it is styled. Use the CSS you have: plain files, CSS Modules, utility classes or scoped styles.

:::react
```tsx
<Switch.Root className="switch">
  <Switch.Thumb className="thumb" />
</Switch.Root>
```
:::

:::vue
```vue
<Switch.Root class="switch">
  <Switch.Thumb class="thumb" />
</Switch.Root>
```
:::

:::svelte
```svelte
<Switch.Root class="switch">
  <Switch.Thumb class="thumb" />
</Switch.Root>
```

Svelte scopes a component's `<style>` to the elements it writes itself, and a part is another component: write the rule as `:global(.switch)`, or in a plain CSS file.
:::

:::angular
```html
<span hamurSwitchRoot class="switch">
  <span hamurSwitchThumb class="thumb"></span>
</span>
```

The elements are in your own template, so the component's `styles` reach them.
:::

:::solid
```tsx
<Switch.Root class="switch">
  <Switch.Thumb class="thumb" />
</Switch.Root>
```
:::

:::web
```html
<hamur-switch class="switch">
  <hamur-switch-thumb class="thumb"></hamur-switch-thumb>
</hamur-switch>
```

There is no shadow root: the CSS of the page reaches every part. A custom element is `display: inline` until you say otherwise.
:::

## State attributes

A part writes its state on its element, so a style for a state is an attribute selector.

```css
.switch[data-checked] {
  background: #0b6e99;
}
.menu-item[data-highlighted] {
  background: #e9e9e5;
}
.input[data-invalid][data-touched] {
  border-color: #b3261e;
}
```

These are the ones you meet most. The page of each component lists all of its own, part by part.

| Attribute | When |
| --- | --- |
| `data-open`, `data-closed` | a popup or a panel is open, or closed |
| `data-popup-open` | on a trigger, while its popup is open |
| `data-checked`, `data-unchecked` | a switch, a checkbox, a radio |
| `data-pressed` | a toggle is on, or a trigger's popup is open |
| `data-selected` | the chosen item of a list |
| `data-highlighted` | the item the pointer or the arrow keys are on |
| `data-disabled`, `data-readonly`, `data-required` | the option of that name is on |
| `data-valid`, `data-invalid`, `data-touched`, `data-dirty`, `data-filled`, `data-focused` | a control in a [Field](/docs/field) |
| `data-pending` | an async action is saving |
| `data-side`, `data-align` | where a popup ended up beside its trigger |
| `data-orientation` | `horizontal` or `vertical` |
| `data-starting-style`, `data-ending-style` | a part is coming in, or going out ([Animation](/handbook/animation)) |

Every part also has `data-slot` with its name, such as `switch-thumb`, for a style that covers a part across the whole app.

With Tailwind CSS the same attributes are variants:

```html
<!-- on the switch -->
class="bg-neutral-500 data-checked:bg-sky-700"
<!-- on a menu item -->
class="data-highlighted:bg-neutral-200 data-disabled:opacity-50"
```

## A class from the state

When the class itself depends on the state, compute it.

:::react
```tsx
<Switch.Root className={(state) => (state.checked ? 'switch switch-on' : 'switch')}>
  <Switch.Thumb className="thumb" />
</Switch.Root>
```

`style` takes a function of the state too.
:::

:::vue
```vue
<Switch.Root :className="(state) => (state.checked ? 'switch switch-on' : 'switch')">
  <Switch.Thumb class="thumb" />
</Switch.Root>
```

Write `className` in camel case here. `style` takes a function of the state too.
:::

:::svelte
```svelte
<Switch.Root class={(state) => (state.checked ? 'switch switch-on' : 'switch')}>
  <Switch.Thumb class="thumb" />
</Switch.Root>
```

`style` takes a function of the state too.
:::

:::angular
```ts status.ts
import { Component } from '@angular/core'
import { Switch, type SwitchRootState } from '@hamur/ui-angular/switch'

@Component({
  selector: 'app-status',
  imports: [Switch],
  template: `
    <span hamurSwitchRoot aria-label="Online" [className]="switchClass">
      <span hamurSwitchThumb class="thumb"></span>
    </span>
  `,
})
export class Status {
  switchClass = (state: SwitchRootState) => (state.checked ? 'switch switch-on' : 'switch')
}
```

`[styleFn]` does the same for styles.
:::

:::solid
```tsx
<Switch.Root className={(state) => (state.checked ? 'switch switch-on' : 'switch')}>
  <Switch.Thumb class="thumb" />
</Switch.Root>
```

A plain string goes in `class`; `className` is for the function. `style` takes a function of the state too.
:::

:::web
Custom elements have no function form: use the state attributes, or set the class in the change event.
:::

## CSS variables

A part that measures something gives you the size as a variable. These are on the Positioner of every popup:

| Variable | Is |
| --- | --- |
| `--anchor-width`, `--anchor-height` | the size of the trigger |
| `--available-width`, `--available-height` | the room between the trigger and the edge of the window |
| `--transform-origin` | the point the popup grows from |

```css
.select-popup {
  min-width: var(--anchor-width);
  max-height: var(--available-height);
  overflow: auto;
  transform-origin: var(--transform-origin);
}
```

Others belong to one component, such as `--collapsible-panel-height`; its page lists them.

## Popups and stacking

The Portal renders a popup at the end of `<body>`, so no `overflow: hidden` of your page cuts it off. Give your app's root its own stacking context, and popups stay above it whatever `z-index` you use inside:

```css
#app {
  isolation: isolate;
}
```
