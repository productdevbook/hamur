import { addComponent, addImports, defineNuxtModule } from '@nuxt/kit'
import type { NuxtModule } from '@nuxt/schema'
import { components, composables } from './exports'

export interface ModuleOptions {
  /** Put before each component's name: with `'H'`, `DialogRoot` is `<HDialogRoot>`. */
  prefix: string
}

const source = (entry: string) => `@hamur/ui-nuxt/components/${entry}`

/**
 * Registers every component of `@hamur/ui-vue` for auto-import by its flat name (`DialogRoot`,
 * `SwitchThumb`), and its composables (`useToastManager`). Nuxt imports only the ones a component
 * uses, from the entry point that holds them. A component of the app's own with the same name wins.
 */
const module: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>({
  meta: { name: '@hamur/ui-nuxt', configKey: 'hamurUi', compatibility: { nuxt: '^4.7.1' } },
  defaults: { prefix: '' },
  setup(options) {
    for (const [entry, names] of Object.entries(components)) {
      for (const name of names) {
        addComponent({
          name: `${options.prefix}${name}`,
          export: name,
          filePath: source(entry),
          priority: -1,
        })
      }
    }
    addImports(
      Object.entries(composables).flatMap(([entry, names]) =>
        names.map((name) => ({ name, from: source(entry) })),
      ),
    )
  },
})

export default module
