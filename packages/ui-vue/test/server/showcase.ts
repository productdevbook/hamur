import { h } from 'vue'
import type { Component } from 'vue'
import type { Composition } from './compositions'
import examplesCss from '../../../../apps/ui-examples/app/examples.css?inline'

// The site's stylesheet, as the page loads it: an Overflow List's Root is a flex container there,
// and its controller measures it (and warns when it is not one).
if (typeof document !== 'undefined' && !document.getElementById('showcase-examples-css')) {
  const style = document.createElement('style')
  style.id = 'showcase-examples-css'
  style.textContent = examplesCss
  document.head.append(style)
}

/**
 * The Vue showcase examples (`apps/ui-showcase/src/examples/vue` and `apps/ui-examples/app/islands/vue`), read where they are, as
 * compositions for the server rendering tests. `vitest.config.mts` compiles the single-file
 * components.
 */
const modules = import.meta.glob<{ default: Component }>(
  [
    '../../../../apps/ui-showcase/src/examples/vue/*.vue',
    '../../../../apps/ui-examples/app/islands/vue/*.vue',
  ],
  { eager: true },
)

/**
 * The props an example requires, as the page that renders it passes them. The compare page
 * controls its dialog and portals it into an element of its own; the server has no element, so
 * it gets an empty container ref there (the portal renders nothing on the server either way).
 */
const REQUIRED_PROPS: Record<string, () => Record<string, unknown>> = {
  'CompareDialog.vue': () => ({
    open: false,
    container: typeof document === 'undefined' ? { current: null } : document.body,
  }),
}

export const showcaseExamples: Composition[] = Object.entries(modules)
  .map(([path, module]) => {
    const file = path.slice(path.lastIndexOf('/') + 1)
    return {
      name: `showcase ${file}`,
      render: () => h(module.default, REQUIRED_PROPS[file]?.()),
    }
  })
  .toSorted((a, b) => (a.name < b.name ? -1 : 1))
