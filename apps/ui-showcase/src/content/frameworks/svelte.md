# Svelte

## Intro

`@hamur/ui-svelte` is the Svelte 5 package, written with runes. Components are `.svelte` files with upstream's parts, props and data attributes.

## Parts

Each component is its own entry point and exports one namespace named after it.

```svelte
<script>
  import { Switch } from '@hamur/ui-svelte/switch'
</script>

<Switch.Root class="switch" onCheckedChange={(checked, details) => {}}>
  <Switch.Thumb class="thumb" />
</Switch.Root>
```

A part renders the same element as upstream. Content is the `children` snippet; where upstream's children are a function, the snippet takes the same argument (`{#snippet children({ payload })}`).

## Props and events

- Callbacks are props with upstream's names and arguments: `onCheckedChange(checked, details)`, `onOpenChange(open, details)`, `onValueChange(value, details)`, with `details.cancel()`, `reason` and `event`.
- Native event props use Svelte's names (`onclick`, `onkeydown`). They are merged with the part's handlers, so `event.preventBaseUIHandler()` works.
- A prop that takes a node upstream takes a string or a snippet.

## Styling

`class` replaces `className`. It takes a string, an array, an object or a function `(state) => ClassValue`. `style` takes a string, an object or a function of state. Both merge with the part's own values.

## render

`render` is a snippet that receives `(props, state)` and spreads `props` on its element:

```svelte
<Switch.Root>
  {#snippet render(props, state)}
    <button {...props} data-on={state.checked}><Switch.Thumb /></button>
  {/snippet}
</Switch.Root>
```

There is no element form.

## Refs

`ref` is bindable: `<Switch.Root bind:ref={element}>` sets the DOM element, and `null` on unmount. A `render` snippet that spreads `props` gets the ref with them. `actionsRef` is a plain prop; imperative handles are exported functions on the instance, such as `Form.validate(fieldName?)`.

## Binding

A part is controlled when `checked`, `open` or `value` is defined on the first render. There is no `bind:checked`, `bind:open` or `bind:value`: use the value with its change callback, so a canceled change never reaches your state.

## Coming from @base-ui/react

- Import from `@hamur/ui-svelte/<component>`.
- `className` becomes `class`.
- `onClick` becomes `onclick`; callbacks such as `onOpenChange` keep their names.
- `render={<a />}` becomes a `render` snippet that spreads `props`.
- `children` becomes the `children` snippet.
- `ref` becomes `bind:ref`.
