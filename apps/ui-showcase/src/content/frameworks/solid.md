# Solid

## Intro

`@hamur/ui-solid` is the Solid 2 package; Solid 1.x is not supported. Parts are function components with upstream's names, props and data attributes, and they render on the server and hydrate.

## Parts

Each component is its own entry point and exports one namespace named after it.

```tsx
import { Switch } from '@hamur/ui-solid/switch'

export function Example() {
  return (
    <Switch.Root class="switch" onCheckedChange={(checked, details) => {}}>
      <Switch.Thumb class="thumb" />
    </Switch.Root>
  )
}
```

A part renders the same element as upstream. A function child that upstream calls with a value is called with a live value: read it in JSX, not by destructuring.

## Props and events

- Callbacks keep upstream's names and arguments: `onCheckedChange(checked, details)`, with `details.cancel()` and `details.event`.
- Native handlers are camelCase (`onClick`, `onKeyDown`), as Solid 2 requires.
- A part changes state through a signal; the DOM follows on the next flush.

## Styling

`class` takes a string. `className` takes the function form only, `(state) => string`; a string goes in `class`. `style` takes an object, text or a function of state. All merge with the part's own values.

## render

`render` takes a component or a function `(props, state) => JSX.Element` that spreads `props` on its element:

```tsx
<Switch.Root render={(props, state) => <button {...props} data-on={state.checked} />} />
```

`state` is live, not a snapshot. There is no element form: Solid's JSX creates the node at once and cannot be cloned with more props.

## Refs

`ref` is a normal prop that receives the element when it is created; it is not called with `null` on unmount. `inputRef` and `actionsRef` stay props, as upstream.

## Binding

A part is controlled when its value prop is defined, and the uncontrolled value is seeded once from the `default` prop. Solid has no two-way binding: pass the value with its change callback.

## Coming from @base-ui/react

- Import from `@hamur/ui-solid/<component>`.
- `render={<a />}` becomes `render={(props) => <a {...props} />}`.
- A `className` string becomes `class`; the function form stays `className`.
- Read props and function-child values in JSX; destructuring them reads them once.
- A `ref` is not called with `null` on unmount.
