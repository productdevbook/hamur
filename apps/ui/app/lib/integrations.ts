/** What the integration pages show: the code of the Nuxt module, and the addresses of the styled layer's steps. */

export const NUXT_CONFIG = `export default defineNuxtConfig({
  modules: ['@hamur/ui-nuxt'],
})`

export const NUXT_USE = `<template>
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
</template>`

export const NUXT_PREFIX = `export default defineNuxtConfig({
  modules: ['@hamur/ui-nuxt'],
  hamurUi: { prefix: 'H' },
})`

/** The styled layer's steps for an app of `packages/ui/docs/installation.ts`. */
export const installationHref = (app: string, fw: string) =>
  `/ui/installation?framework=${fw}&app=${app}`

/** The frameworks the styled layer is proven with in a Vite app. */
export const viteApp = (fw: string) => (['vue', 'solid'].includes(fw) ? fw : 'react')
