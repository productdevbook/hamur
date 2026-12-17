## Parts, not props

A component gives you its parts, and the markup around them is yours. Leave out a part you do not need, put your own elements between them, and change their order where the design asks for it. The parts find each other through the Root, however deep they are.

The **Anatomy** of each component's page shows the parts it has and how they nest.

## Use your own element

A part renders a plain element, such as a `<button>` for a trigger. To use your design system's button, have the part render it.

:::react
```tsx OpenSettings.tsx
import type { ComponentProps } from 'react'
import { Dialog } from '@hamur/ui-react/dialog'

function PrimaryButton(props: ComponentProps<'button'>) {
  return <button {...props} className="button button-primary" />
}

export function OpenSettings() {
  return (
    <Dialog.Root>
      <Dialog.Trigger render={<PrimaryButton />}>Settings</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup>
          <Dialog.Title>Settings</Dialog.Title>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
```

Your component has to pass on the props it gets, `ref` included: they carry the handlers, the ARIA attributes and the state.
:::

:::vue
```vue PrimaryButton.vue
<template>
  <button class="button button-primary"><slot /></button>
</template>
```

```vue OpenSettings.vue
<script setup lang="ts">
import { h } from 'vue'
import { Dialog } from '@hamur/ui-vue/dialog'
import PrimaryButton from './PrimaryButton.vue'
</script>

<template>
  <Dialog.Root>
    <Dialog.Trigger :render="h(PrimaryButton)">Settings</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Popup>
        <Dialog.Title>Settings</Dialog.Title>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
</template>
```

The attributes and listeners fall through to your component's root element, as they do for any Vue component.
:::

:::svelte
```svelte PrimaryButton.svelte
<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements'

  let { children, ...props }: HTMLButtonAttributes = $props()
</script>

<button {...props} class="button button-primary">{@render children?.()}</button>
```

```svelte OpenSettings.svelte
<script lang="ts">
  import { Dialog } from '@hamur/ui-svelte/dialog'
  import PrimaryButton from './PrimaryButton.svelte'
</script>

<Dialog.Root>
  <Dialog.Trigger>
    {#snippet render(props)}
      <PrimaryButton {...props}>Settings</PrimaryButton>
    {/snippet}
  </Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Popup>
      <Dialog.Title>Settings</Dialog.Title>
    </Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
```

Your component has to spread the props it gets: they carry the handlers, the ARIA attributes and the state.
:::

:::angular
A part is a directive, so it goes on any element, beside your own directives.

```ts open-settings.ts
import { Component, Directive } from '@angular/core'
import { Dialog } from '@hamur/ui-angular/dialog'

@Directive({ selector: 'button[appPrimary]', host: { class: 'button button-primary' } })
export class Primary {}

@Component({
  selector: 'app-open-settings',
  imports: [Dialog, Primary],
  template: `
    <ng-container hamurDialogRoot>
      <button hamurDialogTrigger appPrimary>Settings</button>
      <ng-template hamurDialogPortal>
        <div hamurDialogPopup>
          <h2 hamurDialogTitle>Settings</h2>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export class OpenSettings {}
```
:::

:::solid
```tsx OpenSettings.tsx
import type { JSX } from '@solidjs/web'
import { Dialog } from '@hamur/ui-solid/dialog'

function PrimaryButton(props: JSX.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} class="button button-primary" />
}

export function OpenSettings() {
  return (
    <Dialog.Root>
      <Dialog.Trigger render={(props) => <PrimaryButton {...props} />}>Settings</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup>
          <Dialog.Title>Settings</Dialog.Title>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
```

Your component has to spread the props it gets: they carry the handlers, the ARIA attributes and the state.
:::

:::web
A part that is a native control wraps the element you write, so it takes any button of yours.

```html
<hamur-dialog-trigger>
  <button type="button" class="button button-primary">Settings</button>
</hamur-dialog-trigger>
```
:::

Keep the kind of element: a trigger is a button, and a link to a page is an `<a>`. Where a component has a part for links, such as `Menu.LinkItem` or `Breadcrumb.Link`, give it your router's link in the same way. [Breadcrumb](/docs/breadcrumb) has the whole example.

## Content from the state

A part's state is there to read when the content depends on it.

:::react
```tsx
<Dialog.Trigger
  render={(props, state) => <button {...props}>{state.open ? 'Close' : 'Settings'}</button>}
/>
```
:::

:::vue
```vue SettingsTrigger.vue
<script setup lang="ts">
import { ref } from 'vue'
import { Dialog } from '@hamur/ui-vue/dialog'

const open = ref(false)
</script>

<template>
  <Dialog.Root v-model:open="open">
    <Dialog.Trigger>{{ open ? 'Close' : 'Settings' }}</Dialog.Trigger>
    <slot />
  </Dialog.Root>
</template>
```

A function `render` gets the state as well: `(props, state) => h('button', props)`.
:::

:::svelte
```svelte
<Dialog.Trigger>
  {#snippet render(props, state)}
    <button {...props}>{state.open ? 'Close' : 'Settings'}</button>
  {/snippet}
</Dialog.Trigger>
```
:::

:::angular
Keep the value in a signal of your component: bind it, and set it in the change.

```html
<ng-container hamurDialogRoot [open]="open()" (openChange)="open.set($event.open)">
  <button hamurDialogTrigger>{{ open() ? 'Close' : 'Settings' }}</button>
</ng-container>
```
:::

:::solid
```tsx
<Dialog.Trigger
  render={(props, state) => <button {...props}>{state.open ? 'Close' : 'Settings'}</button>}
/>
```
:::

:::web
Write both texts and show one with the state attribute.

```css
[data-popup-open] .when-closed,
:not([data-popup-open]) > .when-open {
  display: none;
}
```
:::

## Decide on a change

A change callback runs before anything happens. Its details say why (`reason`) and can stop it (`cancel()`). This dialog stays open when the press was outside it:

:::react
```tsx StayOpen.tsx
import type { ReactNode } from 'react'
import { Dialog } from '@hamur/ui-react/dialog'

export function StayOpen({ children }: { children: ReactNode }) {
  return (
    <Dialog.Root
      onOpenChange={(open, details) => {
        if (details.reason === 'outside-press') details.cancel()
      }}
    >
      {children}
    </Dialog.Root>
  )
}
```
:::

:::vue
```vue StayOpen.vue
<script setup lang="ts">
import { Dialog, type DialogChangeEventDetails } from '@hamur/ui-vue/dialog'

function onOpenChange(open: boolean, details: DialogChangeEventDetails) {
  if (details.reason === 'outside-press') details.cancel()
}
</script>

<template>
  <Dialog.Root @open-change="onOpenChange">
    <slot />
  </Dialog.Root>
</template>
```
:::

:::svelte
```svelte StayOpen.svelte
<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Dialog } from '@hamur/ui-svelte/dialog'

  let { children: content }: { children: Snippet } = $props()
</script>

<Dialog.Root
  onOpenChange={(open, details) => {
    if (details.reason === 'outside-press') details.cancel()
  }}
>
  {@render content()}
</Dialog.Root>
```
:::

:::angular
```ts stay-open.ts
import { Component } from '@angular/core'
import { Dialog, type DialogOpenChangeEvent } from '@hamur/ui-angular/dialog'

@Component({
  selector: 'app-stay-open',
  imports: [Dialog],
  template: `
    <ng-container hamurDialogRoot (openChange)="onOpenChange($event)">
      <button hamurDialogTrigger>Edit</button>
      <ng-template hamurDialogPortal>
        <div hamurDialogPopup>
          <h2 hamurDialogTitle>Edit profile</h2>
          <button hamurDialogClose>Done</button>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export class StayOpen {
  onOpenChange({ details }: DialogOpenChangeEvent) {
    if (details.reason === 'outside-press') details.cancel()
  }
}
```
:::

:::solid
```tsx StayOpen.tsx
import type { JSX } from '@solidjs/web'
import { Dialog } from '@hamur/ui-solid/dialog'

export function StayOpen(props: { children: JSX.Element }) {
  return (
    <Dialog.Root
      onOpenChange={(open, details) => {
        if (details.reason === 'outside-press') details.cancel()
      }}
    >
      {props.children}
    </Dialog.Root>
  )
}
```
:::

:::web
```js
document.querySelector('hamur-dialog').addEventListener('openchange', (event) => {
  const { details } = event.detail
  if (details.reason === 'outside-press') details.cancel()
})
```
:::

For a popup the reason is mostly one of `'trigger-press'`, `'outside-press'`, `'escape-key'`, `'close-press'` and `'focus-out'`.

## A trigger somewhere else

A popup's trigger does not have to be inside its Root, and several triggers can open the same popup. Create a handle and give it to both sides. [Dialog](/docs/dialog), [Popover](/docs/popover), [Menu](/docs/menu) and [Tooltip](/docs/tooltip) have examples under "Detached triggers".
