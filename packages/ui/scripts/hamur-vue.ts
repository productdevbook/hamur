/**
 * The Vue items for a Hamur app, under `hamur-vue/`. The shadcn CLI (4.23.0) copies a `.vue` file as
 * it is, so its `@/lib/utils` reaches the app unchanged, and a Hamur app has no `@/` alias: here the
 * imports are its `#app/*`. `meta` is the Vue item's, whose hashes cover the files before that.
 */
import type { Item } from './build-registry.ts'

export const HAMUR_VUE = 'hamur-vue'

export const hamurVueItem = (item: Item): Item => ({
  ...item,
  ...(item.registryDependencies && {
    registryDependencies: item.registryDependencies.map((url) =>
      url.replace('/r/vue/', `/r/${HAMUR_VUE}/`),
    ),
  }),
  ...(item.files && {
    files: item.files.map((file) => ({
      ...file,
      content: file.content.replace(/(['"])@\/(?=[^'"\n]*\1)/g, '$1#app/'),
    })),
  }),
})

/** The files by their path under `r/`, each a JSON string. */
export const hamurVueFiles = (items: Record<string, Item> = {}) =>
  new Map(
    Object.values(items).map((item) => [
      `${HAMUR_VUE}/${item.name}.json`,
      `${JSON.stringify(hamurVueItem(item), null, 2)}\n`,
    ]),
  )
