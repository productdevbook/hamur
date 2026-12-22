# Nuxt check

What `bun scripts/ui/nuxt-check.ts` builds `@hamur/ui-nuxt` into, beside the starter (`apps/ui-nuxt-starter`):

- `fixture/`: a Nuxt app that installs the module. The check copies the Vue examples of `apps/ui-examples` into `app/examples/`
  and writes a page for each, `/vue/<Example>`, which `nuxt generate` prerenders.
  `HAMUR_NUXT_SSR=false` builds it with `ssr: false`. `HAMUR_NUXT_BEFORE=@vueuse/nuxt` lists that module before
  `@hamur/ui-nuxt`: the check does so with `@nuxtjs/color-mode` and `@vueuse/nuxt`, whose `useColorMode` has to win.
- `fixture/app/plugins/hamur-check.client.ts` marks `<html data-hydrated>` once Nuxt is ready, which the check waits for.
- `fixture/modules/hamur-check.ts` writes hidden client source maps, which the check reads for the starter's tree-shaking, and
  keeps Vue's hydration mismatch details in the production build. The check copies both into the starter too.
