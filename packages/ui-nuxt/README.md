# @hamur/ui-nuxt

Nuxt module for [`@hamur/ui-vue`](../ui-vue): every component and composable is auto-imported, and an app's bundle
holds only the ones it uses.

## Install

```sh
npm install @hamur/ui-nuxt
```

and list it in `nuxt.config.ts`:

```ts
export default defineNuxtConfig({
  modules: ['@hamur/ui-nuxt'],
})
```

`nuxt` and `@nuxt/kit` `^4.7.1` are peer dependencies; `@hamur/ui-vue` installs with the module.

## Use

Each part is a component named after its namespace and part, with no import:

```vue
<template>
  <DialogRoot>
    <DialogTrigger>Open</DialogTrigger>
    <DialogPortal>
      <DialogBackdrop />
      <DialogPopup>
        <DialogTitle>Discard draft?</DialogTitle>
        <DialogClose>Keep editing</DialogClose>
      </DialogPopup>
    </DialogPortal>
  </DialogRoot>
</template>
```

`Dialog.Root` is `<DialogRoot>`, `Switch.Thumb` is `<SwitchThumb>`, and a component that is not a namespace keeps its
name (`<CheckboxGroup>`, `<Form>`). The composables are auto-imported by their names (`useToastManager()`). The
namespace imports of `@hamur/ui-vue/<component>` work beside them.

A component or composable of the app with the same name wins over the module's. `useColorMode` also gives way to the
one of `@nuxtjs/color-mode` (which `@nuxt/ui` installs) or VueUse; import it from `@hamur/ui-vue/color-mode` there.

## Options

```ts
export default defineNuxtConfig({
  modules: ['@hamur/ui-nuxt'],
  hamurUi: { prefix: 'H' },
})
```

| Option   | Default | What it does                                                                   |
| -------- | ------- | ------------------------------------------------------------------------------ |
| `prefix` | `''`    | Put before each component's name: with `'H'`, `DialogRoot` is `<HDialogRoot>`. |

The composables take no prefix. The components are headless and ship no CSS.

## Server rendering

The components render on the server and hydrate with no mismatch, popups (Dialog, Menu, Popover, Tooltip, Toast) and
generated ids included: a popup's content renders once the page is in the browser, and ids come from Vue's `useId`,
the same on the server and in the browser. Apps with `ssr: false` and `nuxt generate` work too.

## Tree-shaking

Nuxt imports a component from the entry point of `@hamur/ui-vue` that holds it, `@hamur/ui-vue/dialog`, and only
when a template uses it; the other entry points stay out of the bundle.

`bun scripts/ui/nuxt-check.ts` in this repository builds the starter (`apps/ui-nuxt-starter`) and checks both, and
that every Vue example of the docs hydrates in Nuxt with no warning.
