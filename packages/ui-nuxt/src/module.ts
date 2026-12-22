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
 * uses, from the entry point that holds them. A component or composable of the app's own with the
 * same name wins, and so does `useColorMode` of another module.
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
        names.map((name) => ({
          name,
          from: source(entry),
          // VueUse registers its own `useColorMode` at -1, and the module listed later wins a tie.
          priority: name === 'useColorMode' ? -2 : -1,
        })),
      ),
    )
  },
})

export default module
