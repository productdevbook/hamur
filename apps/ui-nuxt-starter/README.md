# hamur ui Nuxt starter

A Nuxt 4 app with `@hamur/ui-nuxt`: every component of `@hamur/ui-vue` auto-imported, rendered on the
server and hydrated. `app/app.vue` uses Field, Switch, Tooltip and Dialog with no import.

```sh
npm install
npm run dev        # http://localhost:3000
npm run build      # .output, served with node .output/server/index.mjs
npm run generate   # .output/public, every page prerendered
```

`bun scripts/ui/nuxt-check.ts` (from the repository root) installs this app with the packages built from
this repository, builds it, and checks that the page hydrates with no console warning and that the
client bundle holds only the components the page uses.
