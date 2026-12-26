/**
 * The `/ui` previews, each loaded when a page renders it. A React preview is a plain component of
 * `app/ui-previews/<id>.tsx`; Vue, Svelte, Solid and Angular previews are islands,
 * `app/islands/<library>/Ui<Id>.<ext>`, which import the styled layer as an app does and are shown
 * as the reader writes them (`shownExample`).
 */
import { Island } from '@hamur/adapter-react'
import type { IslandComponent } from 'hamur/adapter'
import { createElement, lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { FrameworkInfo } from '../../../ui-showcase/src/shared'
import { tried } from './later'

export type UiLibrary = FrameworkInfo['id']

const byName = <T>(files: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(files).map(([path, value]) => [path.replace(/^.*\/|\.\w+$/g, ''), value]))

const examples = {
  react: byName(import.meta.glob<ComponentType>('#app/ui-previews/*.tsx', { import: 'default' })),
  vue: byName(import.meta.glob<IslandComponent<'vue'>>('#app/islands/vue/Ui*.vue', { import: 'default' })),
  svelte: byName(import.meta.glob<IslandComponent<'svelte'>>('#app/islands/svelte/Ui*.svelte', { import: 'default' })),
  solid: byName(import.meta.glob<IslandComponent<'solid'>>('#app/islands/solid/Ui*.tsx', { import: 'default' })),
  angular: byName(import.meta.glob<IslandComponent<'angular'>>('#app/islands/angular/Ui*.ts', { import: 'default' })),
}

const sources = {
  react: byName(import.meta.glob<string>('#app/ui-previews/*.tsx', { query: '?raw', import: 'default' })),
  vue: byName(import.meta.glob<string>('#app/islands/vue/Ui*.vue', { query: '?raw', import: 'default' })),
  svelte: byName(import.meta.glob<string>('#app/islands/svelte/Ui*.svelte', { query: '?raw', import: 'default' })),
  solid: byName(import.meta.glob<string>('#app/islands/solid/Ui*.tsx', { query: '?raw', import: 'default' })),
  angular: byName(import.meta.glob<string>('#app/islands/angular/Ui*.ts', { query: '?raw', import: 'default' })),
}

/** The file's name without its extension: `button-variants` is `UiButtonVariants` outside React. */
const keyOf = (library: UiLibrary, id: string) =>
  library === 'react' ? id : `Ui${id.replace(/(?:^|-)([a-z0-9])/g, (_, c: string) => c.toUpperCase())}`

/** Whether the preview `id` exists in the library. */
export const hasUiExample = (library: UiLibrary, id: string): boolean => keyOf(library, id) in examples[library]

/** The preview's file as the Code tab shows it: the imports and the Angular class as an app has them. */
export function shownExample(text: string, library: UiLibrary): string {
  const own = `@hamur/ui/${library}/`
  return text
    .replaceAll(/(?:\.\.\/)+ui-examples\/app\/assets\//g, './')
    .replaceAll(`'${own}`, library === 'svelte' ? "'#lib/components/ui/" : "'@/components/ui/")
    .replace('export default class Example', 'export class Example')
}

/** The preview's file as the Code tab shows it; `''` when the library has none. */
export async function readUiExample(library: UiLibrary, id: string): Promise<string> {
  const read = sources[library][keyOf(library, id)]
  return read ? shownExample(await read(), library) : ''
}

const loaded = new Map<string, LazyExoticComponent<ComponentType>>()

/**
 * The preview `id` of `library` as a component, rendered once its module has loaded; null when the
 * library has none. An island mounts in the browser only, after the page hydrated (`on="only"`).
 */
export function uiExampleOf(library: UiLibrary, id: string): LazyExoticComponent<ComponentType> | null {
  const key = keyOf(library, id)
  const load = examples[library][key]
  if (!load) return null
  const at = `${library}/${key}`
  let component = loaded.get(at)
  if (!component) {
    const read = async () => {
      const example = await load()
      return {
        default:
          library === 'react'
            ? (example as ComponentType)
            : () => createElement(Island, { component: example as IslandComponent, on: 'only' }),
      }
    }
    component = lazy(() => tried(read, () => loaded.delete(at)))
    loaded.set(at, component)
  }
  return component
}
