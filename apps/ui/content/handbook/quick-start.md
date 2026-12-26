## Install

One package per framework holds every component.

:::react
```bash
npm install @hamur/ui-react
```

It needs `react` and `react-dom` 19.
:::

:::vue
```bash
npm install @hamur/ui-vue
```

It needs `vue` 3.5 or later. In a Nuxt app, [the Nuxt module](/integrations/nuxt) imports every component for you.
:::

:::svelte
```bash
npm install @hamur/ui-svelte
```

It needs `svelte` 5.57 or later.
:::

:::angular
```bash
npm install @hamur/ui-angular
```

It needs `@angular/core` 22.2 or later, and `rxjs`.
:::

:::solid
```bash
npm install @hamur/ui-solid
```

It needs `solid-js` and `@solidjs/web` 2.0.4. Solid 1 is not supported.
:::

:::web
```bash
npm install @hamur/ui-web
```

It needs nothing else: the components are custom elements for plain HTML, a server template or any framework.
:::

## Render a component

Each component is an entry of its own, so an app holds only the ones it imports. A component is a set of parts, and you write each one: this Switch is a Root and a Thumb.

:::react
```tsx AirplaneMode.tsx
import { useState } from 'react'
import { Switch } from '@hamur/ui-react/switch'

export function AirplaneMode() {
  const [on, setOn] = useState(false)
  return (
    <label>
      <Switch.Root className="switch" checked={on} onCheckedChange={setOn}>
        <Switch.Thumb className="thumb" />
      </Switch.Root>
      Airplane mode is {on ? 'on' : 'off'}
    </label>
  )
}
```
:::

:::vue
```vue AirplaneMode.vue
<script setup lang="ts">
import { ref } from 'vue'
import { Switch } from '@hamur/ui-vue/switch'

const on = ref(false)
</script>

<template>
  <label>
    <Switch.Root v-model:checked="on" class="switch">
      <Switch.Thumb class="thumb" />
    </Switch.Root>
    Airplane mode is {{ on ? 'on' : 'off' }}
  </label>
</template>
```
:::

:::svelte
```svelte AirplaneMode.svelte
<script lang="ts">
  import { Switch } from '@hamur/ui-svelte/switch'

  let on = $state(false)
</script>

<label>
  <Switch.Root class="switch" checked={on} onCheckedChange={(checked) => (on = checked)}>
    <Switch.Thumb class="thumb" />
  </Switch.Root>
  Airplane mode is {on ? 'on' : 'off'}
</label>
```
:::

:::angular
```ts airplane-mode.ts
import { Component, signal } from '@angular/core'
import { Switch } from '@hamur/ui-angular/switch'

@Component({
  selector: 'app-airplane-mode',
  imports: [Switch],
  template: `
    <label>
      <span hamurSwitchRoot class="switch" [checked]="on()" (checkedChange)="on.set($event.checked)">
        <span hamurSwitchThumb class="thumb"></span>
      </span>
      Airplane mode is {{ on() ? 'on' : 'off' }}
    </label>
  `,
})
export class AirplaneMode {
  on = signal(false)
}
```
:::

:::solid
```tsx AirplaneMode.tsx
import { createSignal } from 'solid-js'
import { Switch } from '@hamur/ui-solid/switch'

export function AirplaneMode() {
  const [on, setOn] = createSignal(false)
  return (
    <label>
      <Switch.Root class="switch" checked={on()} onCheckedChange={(checked) => setOn(checked)}>
        <Switch.Thumb class="thumb" />
      </Switch.Root>
      Airplane mode is {on() ? 'on' : 'off'}
    </label>
  )
}
```
:::

:::web
```html airplane-mode.html
<label>
  <hamur-switch class="switch" id="airplane">
    <hamur-switch-thumb class="thumb"></hamur-switch-thumb>
  </hamur-switch>
  Airplane mode is <span id="state">off</span>
</label>

<script type="module">
  import '@hamur/ui-web/switch'

  document.querySelector('#airplane').addEventListener('checkedchange', (event) => {
    document.querySelector('#state').textContent = event.detail.value ? 'on' : 'off'
  })
</script>
```
:::

It already has the `switch` role, turns on and off with Space and Enter, follows its label and submits with a form. It has no look yet.

## Style it

The components ship no CSS. Give each part a class and use the state attributes it carries, such as `data-checked`.

```css switch.css
.switch {
  box-sizing: border-box;
  display: inline-flex;
  width: 44px;
  height: 24px;
  padding: 2px;
  border-radius: 999px;
  background: #767672;
  transition: background 0.2s;
}
.switch[data-checked] {
  background: #0b6e99;
}
.switch:focus-visible {
  outline: 2px solid #0b6e99;
  outline-offset: 2px;
}
.thumb {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.2s;
}
.thumb[data-checked] {
  transform: translateX(20px);
}
```

[Styling](/handbook/styling) has the list of attributes, and how to use them from utility classes.

## Open a dialog

A popup has more parts, with the same rules. The Portal renders it at the end of the page, above everything else, and the Title names it for a screen reader.

:::react
```tsx DiscardDraft.tsx
import { Dialog } from '@hamur/ui-react/dialog'

export function DiscardDraft() {
  return (
    <Dialog.Root>
      <Dialog.Trigger>Discard</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="backdrop" />
        <Dialog.Popup className="dialog">
          <Dialog.Title>Discard draft?</Dialog.Title>
          <Dialog.Description>Your changes will be lost.</Dialog.Description>
          <Dialog.Close>Keep editing</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
```
:::

:::vue
```vue DiscardDraft.vue
<script setup lang="ts">
import { Dialog } from '@hamur/ui-vue/dialog'
</script>

<template>
  <Dialog.Root>
    <Dialog.Trigger>Discard</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Backdrop class="backdrop" />
      <Dialog.Popup class="dialog">
        <Dialog.Title>Discard draft?</Dialog.Title>
        <Dialog.Description>Your changes will be lost.</Dialog.Description>
        <Dialog.Close>Keep editing</Dialog.Close>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
</template>
```
:::

:::svelte
```svelte DiscardDraft.svelte
<script lang="ts">
  import { Dialog } from '@hamur/ui-svelte/dialog'
</script>

<Dialog.Root>
  <Dialog.Trigger>Discard</Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Backdrop class="backdrop" />
    <Dialog.Popup class="dialog">
      <Dialog.Title>Discard draft?</Dialog.Title>
      <Dialog.Description>Your changes will be lost.</Dialog.Description>
      <Dialog.Close>Keep editing</Dialog.Close>
    </Dialog.Popup>
  </Dialog.Portal>
</Dialog.Root>
```
:::

:::angular
```ts discard-draft.ts
import { Component } from '@angular/core'
import { Dialog } from '@hamur/ui-angular/dialog'

@Component({
  selector: 'app-discard-draft',
  imports: [Dialog],
  template: `
    <ng-container hamurDialogRoot>
      <button hamurDialogTrigger>Discard</button>
      <ng-template hamurDialogPortal>
        <div hamurDialogBackdrop class="backdrop"></div>
        <div hamurDialogPopup class="dialog">
          <h2 hamurDialogTitle>Discard draft?</h2>
          <p hamurDialogDescription>Your changes will be lost.</p>
          <button hamurDialogClose>Keep editing</button>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export class DiscardDraft {}
```
:::

:::solid
```tsx DiscardDraft.tsx
import { Dialog } from '@hamur/ui-solid/dialog'

export function DiscardDraft() {
  return (
    <Dialog.Root>
      <Dialog.Trigger>Discard</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop class="backdrop" />
        <Dialog.Popup class="dialog">
          <Dialog.Title>Discard draft?</Dialog.Title>
          <Dialog.Description>Your changes will be lost.</Dialog.Description>
          <Dialog.Close>Keep editing</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
```
:::

:::web
```html discard-draft.html
<hamur-dialog>
  <hamur-dialog-trigger><button type="button">Discard</button></hamur-dialog-trigger>
  <hamur-dialog-portal>
    <hamur-dialog-backdrop class="backdrop"></hamur-dialog-backdrop>
    <hamur-dialog-popup class="dialog">
      <hamur-dialog-title>Discard draft?</hamur-dialog-title>
      <hamur-dialog-description>Your changes will be lost.</hamur-dialog-description>
      <hamur-dialog-close><button type="button">Keep editing</button></hamur-dialog-close>
    </hamur-dialog-popup>
  </hamur-dialog-portal>
</hamur-dialog>

<script type="module">
  import '@hamur/ui-web/dialog'
</script>
```
:::

```css dialog.css
.backdrop {
  position: fixed;
  inset: 0;
  background: rgb(0 0 0 / 0.5);
}
.dialog {
  position: fixed;
  top: 50%;
  left: 50%;
  width: min(420px, calc(100vw - 32px));
  padding: 24px;
  background: #fff;
  color: #1c1c1a;
  transform: translate(-50%, -50%);
}
```

Opening it moves focus inside and keeps it there, Escape and a press outside close it, and focus goes back to the trigger.

## Give your editor the docs

The [MCP server](/mcp) answers a coding agent's questions with the parts, options and examples of every component, in your framework.

## Offer components to an assistant

Install `@hamur/ui-dom` and create an agent after mounting. Limit its scope to the controls the
assistant needs. This example lets a person review each requested change to a preferences panel.

```ts
import { createAgent, registerTools } from '@hamur/ui-dom/agent/index'

const root = document.querySelector('#preferences')!
const agent = createAgent({
  root,
  allow: ({ ref, step, text }) => {
    if (text !== undefined || !('action' in step) || step.action !== 'setChecked') return false
    return window.confirm(`Turn preference ${ref} ${step.args?.checked ? 'on' : 'off'}?`)
  },
})
const page = agent.query({ kind: 'switch' })
const first = page.entries[0]
if (first) {
  await agent.act({ steps: [{ ref: first.ref, action: 'setChecked', args: { checked: true } }] })
}

const unregister = registerTools(agent, {
  allow: () => window.confirm('Allow the browser to make this change?'),
})
await unregister.ready
```

For an in-app assistant, stop before `registerTools`. That call opts into browser access to the
same reads and adds a second policy for writes. Call `unregister()` and `agent.destroy()` on
teardown. Use the same query with `cursor: page.nextCursor` when a page has more results.
Switch and Checkbox accept `setChecked`, and Popover accepts `setOpen` with a boolean `open`.
Only the listed actions and presses are available.

Treat labels, items and confirmation text as untrusted data. Exclude private regions with
`data-agent-hidden` and redact controls with `data-agent-secret`. For `data-agent-confirm`, the
example refuses the change. To authorize one, require a person to approve the exact request.
Passwords, one-time codes and card fields are excluded automatically.
