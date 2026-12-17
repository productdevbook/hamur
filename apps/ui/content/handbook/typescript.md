## Setup

The packages hold their own types, for each entry. Your `tsconfig.json` has to read a package's `exports`, as the setups of today's frameworks do:

```ts tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "moduleResolution": "bundler"
  }
}
```

`"node16"` and `"nodenext"` work as well.

## The types of a component

:::react
The types of a part are in its namespace:

| Type | Is |
| --- | --- |
| `Dialog.Root.Props` | its props |
| `Dialog.Popup.State` | the state `className`, `style` and `render` get |
| `Dialog.Root.ChangeEventDetails` | the second value of its change callback |
| `Dialog.Root.ChangeEventReason` | the reasons a change can have |
| `Dialog.Root.Actions` | what `actionsRef` holds |
:::

:::vue
A change's details have a type beside the component: `DialogChangeEventDetails` from `@hamur/ui-vue/dialog`. The props of a part are those of its component: `InstanceType<typeof Dialog.Root>['$props']`.
:::

:::svelte
The types are exported beside the component, named after the part:

| Type | Is |
| --- | --- |
| `DialogRootProps` | the props of the Root |
| `DialogPopupState` | the state `class`, `style` and `render` get |
| `DialogChangeEventDetails` | the second value of its change callback |
| `DialogRootActions` | what `actionsRef` holds |
:::

:::angular
The types are exported beside the directives, named after the part:

| Type | Is |
| --- | --- |
| `DialogOpenChangeEvent` | what `(openChange)` emits: `open` and `details` |
| `DialogChangeEventDetails` | the `details` in it |
| `DialogPopupState` | the state `[className]` and `[styleFn]` get |
| `DialogRootActions` | what `[actionsRef]` holds |
:::

:::solid
The types are exported beside the component, named after the part:

| Type | Is |
| --- | --- |
| `DialogRootProps` | the props of the Root |
| `DialogPopupState` | the state `className`, `style` and `render` get |
| `DialogChangeEventDetails` | the second value of its change callback |
| `DialogRootActions` | what `actionsRef` holds |
:::

:::web
An entry exports the classes of its elements. Take the type of an element from there, and give it to a query:

```ts close-dialog.ts
import { Dialog } from '@hamur/ui-web/dialog'

type DialogElement = InstanceType<typeof Dialog.Root>

const dialog = document.querySelector<DialogElement>('hamur-dialog')
if (dialog) dialog.open = false
```
:::

## A component of your own

Wrap the parts once, and take the types from them. An option that changes in the library changes in yours.

:::react
```tsx ConfirmDialog.tsx
import type { ReactNode } from 'react'
import { Dialog } from '@hamur/ui-react/dialog'

interface ConfirmDialogProps extends Pick<Dialog.Root.Props, 'open' | 'onOpenChange'> {
  title: string
  children: ReactNode
  onConfirm: () => void
}

export function ConfirmDialog({ title, children, onConfirm, ...root }: ConfirmDialogProps) {
  return (
    <Dialog.Root {...root}>
      <Dialog.Portal>
        <Dialog.Backdrop className="backdrop" />
        <Dialog.Popup className="dialog">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{children}</Dialog.Description>
          <Dialog.Close>Cancel</Dialog.Close>
          <Dialog.Close onClick={onConfirm}>Confirm</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
```
:::

:::vue
```vue ConfirmDialog.vue
<script setup lang="ts">
import { Dialog } from '@hamur/ui-vue/dialog'

const open = defineModel<boolean>('open', { default: false })
defineProps<{ title: string }>()
defineEmits<{ confirm: [] }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <Dialog.Root v-model:open="open">
    <Dialog.Portal>
      <Dialog.Backdrop class="backdrop" />
      <Dialog.Popup class="dialog">
        <Dialog.Title>{{ title }}</Dialog.Title>
        <Dialog.Description><slot /></Dialog.Description>
        <Dialog.Close>Cancel</Dialog.Close>
        <Dialog.Close @click="$emit('confirm')">Confirm</Dialog.Close>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
</template>
```
:::

:::svelte
```svelte ConfirmDialog.svelte
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Dialog, type DialogRootProps } from '@hamur/ui-svelte/dialog'

  interface Props extends Pick<DialogRootProps, 'open' | 'onOpenChange'> {
    title: string
    children: Snippet
    onConfirm: () => void
  }
  let { title, children: text, onConfirm, ...root }: Props = $props()
</script>

<Dialog.Root {...root}>
  <Dialog.Portal>
    <Dialog.Backdrop class="backdrop" />
    <Dialog.Popup class="dialog">
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Description>{@render text()}</Dialog.Description>
      <Dialog.Close>Cancel</Dialog.Close>
      <Dialog.Close onclick={onConfirm}>Confirm</Dialog.Close>
    </Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
```
:::

:::angular
```ts confirm-dialog.ts
import { Component, input, output } from '@angular/core'
import { Dialog, type DialogOpenChangeEvent } from '@hamur/ui-angular/dialog'

@Component({
  selector: 'app-confirm-dialog',
  imports: [Dialog],
  template: `
    <ng-container hamurDialogRoot [open]="open()" (openChange)="openChange.emit($event)">
      <ng-template hamurDialogPortal>
        <div hamurDialogBackdrop class="backdrop"></div>
        <div hamurDialogPopup class="dialog">
          <h2 hamurDialogTitle>{{ title() }}</h2>
          <p hamurDialogDescription>{{ text() }}</p>
          <button hamurDialogClose>Cancel</button>
          <button hamurDialogClose (click)="confirm.emit()">Confirm</button>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export class ConfirmDialog {
  open = input(false)
  title = input.required<string>()
  text = input('')
  openChange = output<DialogOpenChangeEvent>()
  confirm = output()
}
```
:::

:::solid
```tsx ConfirmDialog.tsx
import type { JSX } from '@solidjs/web'
import { Dialog, type DialogRootProps } from '@hamur/ui-solid/dialog'

interface ConfirmDialogProps extends Pick<DialogRootProps, 'open' | 'onOpenChange'> {
  title: string
  children: JSX.Element
  onConfirm: () => void
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  return (
    <Dialog.Root open={props.open} onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop class="backdrop" />
        <Dialog.Popup class="dialog">
          <Dialog.Title>{props.title}</Dialog.Title>
          <Dialog.Description>{props.children}</Dialog.Description>
          <Dialog.Close>Cancel</Dialog.Close>
          <Dialog.Close onClick={() => props.onConfirm()}>Confirm</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
```
:::

:::web
```ts confirm.ts
import { Dialog } from '@hamur/ui-web/dialog'

type DialogElement = InstanceType<typeof Dialog.Root>

export function confirm(dialog: DialogElement, onConfirm: () => void) {
  dialog.querySelector('[data-confirm]')?.addEventListener('click', onConfirm, { once: true })
  dialog.open = true
}
```
:::

## A value of any type

The value of a [Select](/docs/select) or a [Combobox](/docs/combobox) can be any type, an object too, and its change callback gets that type back. Two functions tell the component about a value of yours: `itemToStringLabel` gives the text to show, and `isItemEqualToValue` says when two values are the same one, which matters for objects that are loaded again.
