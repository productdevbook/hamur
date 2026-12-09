# Vue

## Intro

`@hamur/ui-vue` is the Vue 3.5 package. Components are written with `defineComponent` and render functions, so they work in single-file components and in `h()` alike, with upstream's parts, props and data attributes.

## Parts

Each component is its own entry point and exports one namespace named after it.

```vue
<script setup lang="ts">
import { Switch } from '@hamur/ui-vue/switch'
</script>

<template>
  <Switch.Root class="switch" :default-checked="true">
    <Switch.Thumb class="thumb" />
  </Switch.Root>
</template>
```

A part renders the same element as upstream. Content is the default slot; where upstream's children are a function, the slot is scoped with the same argument (`<Dialog.Root v-slot="{ payload }">`).

## Props and events

- Props keep upstream's names and can be written in kebab case in a template (`:default-checked`, `:side-offset`).
- Upstream's callbacks are Vue events with the same arguments: `checkedChange(checked, details)`, `openChange(open, details)`, `valueChange(value, details)`. Listen with `@checked-change`, or pass `onCheckedChange` to `h()`.
- `details` is upstream's object, and `details.cancel()` in the listener works, since events are emitted synchronously.
- Native events are Vue listeners (`@click`, `@keydown`), merged with the part's handlers, so `event.preventBaseUIHandler()` works.

## Styling

- `class` is Vue's own and takes a string, an array or an object.
- `className` takes a string or a function `(state) => string`. Write it in camel case in a template, `:className="(state) => …"`: Vue drops a function `class`, and `:class-name` is not read.
- `style` takes an object or a function `(state) => object`.

## render

`render` takes a VNode, cloned with the part's props, or a function `(props, state) => VNode` that spreads `props` on its element. When the VNode has no children, the part's slot content goes into it.

## Refs

- A template ref on a part is the component instance; its `$el` is the part's element.
- Imperative handles are on the instance (`inputRef` on `Switch.Root`, `validate()` on `Field.Root` and `Form`).
- `actionsRef` is a prop that takes a plain `{ current: null }` object, not `ref()`: a template unwraps a top-level ref.

## Binding

A part is controlled when its value is defined on the first render. `v-model` exists where the package lists it: `v-model:checked` (Switch, `Menu.CheckboxItem`), `v-model:open` (Dialog, AlertDialog, Menu, Popover, Tooltip, PreviewCard, Drawer), `v-model:snapPoint` (Drawer) and `v-model:value` (NavigationMenu, `Field.Control`, `Menu.RadioGroup`, `Menu.FilterProvider`). The `update:*` event comes after the change event and only when the change was not canceled.

## Coming from @base-ui/react

- Import from `@hamur/ui-vue/<component>`.
- `onOpenChange={fn}` becomes `@open-change="fn"`; the arguments are the same.
- `children` becomes the default slot; a function child becomes a scoped slot.
- `className={(state) => …}` becomes `:className="(state) => …"`; a plain string can be `class`.
- `render={<a />}` becomes `:render="h('a')"`.
- `ref` gives the instance; read the element from `$el`.
