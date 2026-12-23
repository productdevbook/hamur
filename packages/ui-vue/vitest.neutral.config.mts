import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { neutralProject } from '../../tests/ui/vitest.neutral.mts'
import { knownDivergences } from './test/neutral/divergences.ts'
import { awaitServerRender } from './test/neutral/awaitServerRender.mts'
import { awaitEvents } from '../../tests/ui/awaitEvents.mts'

const DIR = dirname(fileURLToPath(import.meta.url))

export default neutralProject({
  name: 'neutral-vue',
  sourceDir: resolve(DIR, 'src'),
  knownDivergences,
  directionProviderFile: resolve(DIR, 'test/neutral/shims/direction-provider.ts'),
  // Reached by the optimizer's scan of `tests/ui-upstream/react`; it needs the real React.
  optimizeDepsExclude: ['react-router'],
  adapterFile: resolve(DIR, 'test/neutral/adapter.ts'),
  plugins: [
    {
      // Aliases a plugin returns run before the project's.
      name: 'neutral-vue-shims',
      config: () => ({
        resolve: {
          alias: [
            {
              find: /^.*\/(MenuGroupContext|MenuRadioGroupContext|CheckboxRootContext|NumberFieldScrubAreaContext|ToolbarRootContext|CompositeRootContext|DialogRootContext|DrawerRootContext|DrawerProviderContext|DrawerVirtualKeyboardContext|useDrawerSnapPoints|useToastManager|ToastProviderContext|ToastRoot|SelectRootContext|ComboboxRootContext|ComboboxPositionerContext|ComboboxPortalContext|ComboboxItemContext|ComboboxGroupContext|useFilter|CompositeRoot|CompositeItem)$/,
              replacement: resolve(DIR, 'test/neutral/shims/$1.ts'),
            },
            {
              // ScrollArea's tests import the provider by its source path.
              find: /^.*\/direction-provider\/DirectionProvider$/,
              replacement: resolve(DIR, 'test/neutral/shims/direction-provider.ts'),
            },
            {
              find: /^@base-ui\/react\/use-render$/,
              replacement: resolve(DIR, 'test/neutral/shims/use-render.ts'),
            },
            {
              find: /^@base-ui\/react\/virtualizer$/,
              replacement: resolve(DIR, 'test/neutral/shims/virtualizer.ts'),
            },
            {
              find: /^@base-ui\/react\/wheel-picker$/,
              replacement: resolve(DIR, 'test/neutral/shims/wheel-picker.ts'),
            },
            {
              find: /^@base-ui\/react\/unstable-use-media-query$/,
              replacement: resolve(DIR, 'test/neutral/shims/use-media-query.ts'),
            },
            { find: /^react-dom$/, replacement: resolve(DIR, 'test/neutral/shims/react-dom.ts') },
            {
              find: /^react-dom\/(client|server)$/,
              replacement: resolve(DIR, 'test/neutral/shims/react-dom-ssr.ts'),
            },
            {
              find: /^react-router$/,
              replacement: resolve(DIR, 'test/neutral/shims/react-router.ts'),
            },
            {
              find: /^vitest-browser-react$/,
              replacement: resolve(DIR, 'test/neutral/shims/vitest-browser-react.ts'),
            },
          ],
        },
      }),
    },
    {
      // React's `clock.tick` renders what a timer changed before it returns; Vue renders in a
      // microtask, so the Toast and NavigationMenu tests (which read the DOM straight after a tick) await the async
      // tick, which lets the microtasks of the timers that ran finish. Only the call is awaited.
      name: 'neutral-vue-await-clock',
      enforce: 'pre',
      transform: (code, id) =>
        /\/src\/(toast|navigation-menu)\/.*\.test\.tsx$/.test(id)
          ? code.replace(/^(\s*)clock\.tick\(/gm, '$1await clock.tickAsync(')
          : undefined,
    },
    {
      // Vue's server renderer is asynchronous; upstream's `renderToString` and `hydrate` are not.
      // A test made `async` for them gets its events awaited too (`await-events` ran before).
      name: 'neutral-vue-await-server-render',
      enforce: 'pre',
      transform(code, id) {
        if (!/\/tests\/ui-upstream\/react\/src\/.*\.test\.tsx$/.test(id)) {
          return undefined
        }
        const awaited = awaitServerRender(code, id)
        return awaited && process.env.NEUTRAL_AWAIT_EVENTS !== '0'
          ? awaitEvents(awaited, id)
          : awaited
      },
    },
    {
      // `fireEvent` flushes asynchronously here, and this suite reads its result in an expression
      // (`await-events` only covers statements in `.test.tsx` files).
      name: 'neutral-vue-await-result',
      enforce: 'pre',
      transform: (code, id) =>
        id.endsWith('popupListConformanceTests.tsx')
          ? code.replace('expect(fireEvent.keyDown(', 'expect(await fireEvent.keyDown(')
          : undefined,
    },
  ],
})
