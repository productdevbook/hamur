import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import angular from '@analogjs/vite-plugin-angular'
import { knownDivergences } from './test/neutral/divergences'
import { neutralProject } from '../../tests/ui/vitest.neutral.mts'

const DIR = dirname(fileURLToPath(import.meta.url))

export default neutralProject({
  name: 'neutral-angular',
  sourceDir: resolve(DIR, 'test/neutral/parts'),
  knownDivergences,
  adapterFile: resolve(DIR, 'test/neutral/adapter.ts'),
  directionProviderFile: resolve(DIR, 'test/neutral/parts/direction-provider/index.ts'),
  // Reached by the optimizer's scan of `tests/ui-upstream/react`; it needs the real React.
  optimizeDepsExclude: ['react-router'],
  plugins: [
    angular({
      jit: true,
      tsconfig: resolve(DIR, 'tsconfig.json'),
      workspaceRoot: DIR,
      transformFilter: (code) => !code.startsWith('/* prebuilt */'),
    }),
    {
      // Aliases a plugin returns run before the project's, which stub the contexts for every adapter.
      name: 'neutral-angular-shims',
      config: () => ({
        resolve: {
          alias: [
            {
              find: /^.*\/(MenuGroupContext|MenuRadioGroupContext|ToolbarRootContext|CompositeRootContext)$/,
              replacement: resolve(DIR, 'test/neutral/shims/$1.ts'),
            },
            {
              // The ScrollArea tests import the provider by its file; the module of that name is
              // React's, which renders a context provider.
              find: /^.*\/direction-provider\/DirectionProvider$/,
              replacement: resolve(DIR, 'test/neutral/parts/direction-provider/index.ts'),
            },
            {
              // The hooks upstream's Drawer tests call from their own components.
              find: /^.*\/(DrawerProviderContext|DrawerRootContext|useDrawerSnapPoints|DialogRootContext)$/,
              replacement: resolve(DIR, 'test/neutral/shims/drawerContexts.ts'),
            },
            {
              // The hook upstream's Select tests call from their own components.
              find: /^.*\/SelectRootContext$/,
              replacement: resolve(DIR, 'test/neutral/shims/selectContexts.ts'),
            },
            {
              // The hooks upstream's Combobox tests call from their own components.
              find: /^.*\/(ComboboxRootContext|ComboboxPositionerContext|ComboboxPortalContext|ComboboxItemContext|ComboboxGroupContext)$/,
              replacement: resolve(DIR, 'test/neutral/shims/comboboxContexts.ts'),
            },
            {
              // React's composite components, which a Combobox test renders around the input.
              find: /^.*\/composite\/(root\/CompositeRoot|item\/CompositeItem)$/,
              replacement: resolve(DIR, 'test/neutral/shims/composite.ts'),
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
      // The Toast tests import React's internal modules by relative path (the hook, the provider's
      // context, the root's state mapping); they get the adapter's equivalents. Only the upstream
      // sources are redirected, not the adapter's own imports of the same names.
      name: 'neutral-angular-toast-internals',
      enforce: 'pre',
      resolveId(source, importer) {
        if (!importer?.includes('/tests/ui-upstream/react/src/toast/')) {
          return undefined
        }
        if (/^\.\/(useToastManager|ToastProviderContext|ToastRoot)$/.test(source)) {
          return resolve(DIR, 'test/neutral/shims/toast.ts')
        }
        return undefined
      },
    },
    {
      // A sibling item's `mousemove` focuses it and the hover-opened submenu closes with `focus-out`
      // in a microtask. Upstream does not yield between that event and `clock.tick`, so the
      // closeDelay timer wins; an awaited event would let the microtask close the submenu first.
      name: 'neutral-angular-sibling-move-sync',
      enforce: 'pre',
      transform: (code, id) =>
        id.endsWith('/menu/root/MenuRoot.test.tsx')
          ? code.replace(/await (fireEvent\.mouseMove\(siblingItem\))/g, '$1')
          : undefined,
    },
    {
      // `fireEvent` flushes asynchronously here, and this suite reads its result in an expression
      // (`await-events` only covers statements in `.test.tsx` files).
      name: 'neutral-angular-await-result',
      enforce: 'pre',
      transform: (code, id) =>
        id.endsWith('popupListConformanceTests.tsx')
          ? code.replace('expect(fireEvent.keyDown(', 'expect(await fireEvent.keyDown(')
          : undefined,
    },
  ],
  setupFiles: [resolve(DIR, 'test/neutral/setup.ts')],
})
