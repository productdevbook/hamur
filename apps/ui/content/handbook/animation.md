## Transitions

A part that comes and goes has `data-starting-style` for the first frame and `data-ending-style` while it leaves. Write how it looks outside in those two, and a transition does the rest.

```css
.popover {
  transform-origin: var(--transform-origin);
  transition:
    opacity 0.15s,
    transform 0.15s;
}
.popover[data-starting-style],
.popover[data-ending-style] {
  opacity: 0;
  transform: scale(0.96);
}
```

The component waits for the transition before it takes the part out of the page, so there is no duration to repeat in code. A popup closed halfway through turns around from where it is.

The two do not have to match. This dialog comes up from below and only fades out:

```css
.dialog {
  transition:
    opacity 0.2s,
    translate 0.2s;
}
.dialog[data-starting-style] {
  opacity: 0;
  translate: 0 16px;
}
.dialog[data-ending-style] {
  opacity: 0;
}
```

## Keyframes

CSS animations work as well. Use `data-open` for the way in and `data-closed` for the way out.

```css
.menu[data-open] {
  animation: menu-in 0.15s ease-out;
}
.menu[data-closed] {
  animation: menu-out 0.1s ease-in;
}
@keyframes menu-in {
  from {
    opacity: 0;
  }
}
@keyframes menu-out {
  to {
    opacity: 0;
  }
}
```

Prefer transitions where both fit: a keyframe animation starts over when it is interrupted.

## Height

A panel that opens to the height of its content gives you that height as a variable.

```css
.panel {
  height: var(--collapsible-panel-height);
  overflow: hidden;
  transition: height 0.2s;
}
.panel[data-starting-style],
.panel[data-ending-style] {
  height: 0;
}
```

It is `--accordion-panel-height` for an Accordion.

## Moving between triggers

A Tooltip that moves from one button of a toolbar to the next should not fade again each time. It has `data-instant` for that moment:

```css
.tooltip[data-instant] {
  transition: none;
}
```

## Less motion

Some people have movement turned off in their system. Keep the fades, and drop what moves or grows.

```css
@media (prefers-reduced-motion: reduce) {
  .popover,
  .dialog,
  .panel {
    transition-property: opacity;
  }
}
```

## After an animation

`onOpenChangeComplete` runs once the part has finished coming in or going out: the place to reset a form after its dialog is gone.

:::react
```tsx
<Dialog.Root onOpenChangeComplete={(open) => !open && resetForm()}>
```
:::

:::vue
```vue
<Dialog.Root @open-change-complete="(open) => !open && resetForm()">
```
:::

:::svelte
```svelte
<Dialog.Root onOpenChangeComplete={(open) => !open && resetForm()}>
```
:::

:::angular
```html
<ng-container hamurDialogRoot (openChangeComplete)="$event || resetForm()">
```
:::

:::solid
```tsx
<Dialog.Root onOpenChangeComplete={(open) => !open && resetForm()}>
```
:::

:::web
```js
document.querySelector('hamur-dialog').onOpenChangeComplete = (open) => {
  if (!open) resetForm()
}
```
:::

## JavaScript animations

A library that animates with the Web Animations API needs nothing: the component waits for its animation as it does for a CSS one.

For any other, keep the popup in the page yourself and say when it can go. `preventUnmountOnClose()` in the change holds it, and `unmount()` of `actionsRef` lets it go.

:::react
```tsx AnimatedDialog.tsx
import { useRef } from 'react'
import { Dialog } from '@hamur/ui-react/dialog'

export function AnimatedDialog({ leave }: { leave: (popup: HTMLElement) => Promise<void> }) {
  const actions = useRef<Dialog.Root.Actions>(null)
  const popup = useRef<HTMLDivElement>(null)
  return (
    <Dialog.Root
      actionsRef={actions}
      onOpenChange={async (open, details) => {
        if (open || !popup.current) return
        details.preventUnmountOnClose()
        await leave(popup.current)
        actions.current?.unmount()
      }}
    >
      <Dialog.Trigger>Open</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup ref={popup}>
          <Dialog.Title>Saved</Dialog.Title>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
```
:::

:::vue
```vue AnimatedDialog.vue
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { Dialog, type DialogChangeEventDetails } from '@hamur/ui-vue/dialog'

const props = defineProps<{ leave: (popup: HTMLElement) => Promise<void> }>()
const actions: { current: { unmount: () => void } | null } = { current: null }
const popup = useTemplateRef<{ $el: HTMLElement }>('popup')

async function onOpenChange(open: boolean, details: DialogChangeEventDetails) {
  if (open || !popup.value) return
  details.preventUnmountOnClose()
  await props.leave(popup.value.$el)
  actions.current?.unmount()
}
</script>

<template>
  <Dialog.Root :actions-ref="actions" @open-change="onOpenChange">
    <Dialog.Trigger>Open</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Popup ref="popup">
        <Dialog.Title>Saved</Dialog.Title>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
</template>
```
:::

:::svelte
```svelte AnimatedDialog.svelte
<script lang="ts">
  import {
    Dialog,
    type DialogChangeEventDetails,
    type DialogRootActions,
  } from '@hamur/ui-svelte/dialog'

  let { leave }: { leave: (popup: HTMLElement) => Promise<void> } = $props()
  const actions: { current: DialogRootActions | null } = { current: null }
  let popup = $state<HTMLElement | null>(null)

  async function onOpenChange(open: boolean, details: DialogChangeEventDetails) {
    if (open || !popup) return
    details.preventUnmountOnClose()
    await leave(popup)
    actions.current?.unmount()
  }
</script>

<Dialog.Root actionsRef={actions} {onOpenChange}>
  <Dialog.Trigger>Open</Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Popup bind:ref={popup}>
      <Dialog.Title>Saved</Dialog.Title>
    </Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
```
:::

:::angular
```ts animated-dialog.ts
import { Component, ElementRef, input, viewChild } from '@angular/core'
import {
  Dialog,
  type DialogOpenChangeEvent,
  type DialogRootActions,
} from '@hamur/ui-angular/dialog'

@Component({
  selector: 'app-animated-dialog',
  imports: [Dialog],
  template: `
    <ng-container hamurDialogRoot [actionsRef]="actions" (openChange)="onOpenChange($event)">
      <button hamurDialogTrigger>Open</button>
      <ng-template hamurDialogPortal>
        <div hamurDialogPopup #popup>
          <h2 hamurDialogTitle>Saved</h2>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export class AnimatedDialog {
  leave = input.required<(popup: HTMLElement) => Promise<void>>()
  popup = viewChild<ElementRef<HTMLElement>>('popup')
  actions: { current: DialogRootActions | null } = { current: null }

  async onOpenChange({ open, details }: DialogOpenChangeEvent) {
    const popup = this.popup()
    if (open || !popup) return
    details.preventUnmountOnClose()
    await this.leave()(popup.nativeElement)
    this.actions.current?.unmount()
  }
}
```
:::

:::solid
```tsx AnimatedDialog.tsx
import { Dialog, type DialogRootActions } from '@hamur/ui-solid/dialog'

export function AnimatedDialog(props: { leave: (popup: HTMLElement) => Promise<void> }) {
  const actions: { current: DialogRootActions | null } = { current: null }
  let popup: HTMLElement | undefined
  return (
    <Dialog.Root
      actionsRef={actions}
      onOpenChange={async (open, details) => {
        if (open || !popup) return
        details.preventUnmountOnClose()
        await props.leave(popup)
        actions.current?.unmount()
      }}
    >
      <Dialog.Trigger>Open</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup ref={(element: HTMLElement) => (popup = element)}>
          <Dialog.Title>Saved</Dialog.Title>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
```
:::

:::web
```js
const dialog = document.querySelector('hamur-dialog')
const popup = document.querySelector('hamur-dialog-popup')
const actions = { current: null }
dialog.actionsRef = actions
dialog.onOpenChange = async (open, details) => {
  if (open) return
  details.preventUnmountOnClose()
  await leave(popup)
  actions.current?.unmount()
}
```
:::

`leave` stands for your library's call: it animates the popup and resolves when it is done.
