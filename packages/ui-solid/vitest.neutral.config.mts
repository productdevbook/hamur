import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import solid from '@solidjs/vite-plugin'
import { neutralProject } from '../../tests/ui/vitest.neutral.mts'
import { exclude, knownDivergences } from './test/neutral/divergences.ts'
import { SERVER_ID, solidServerGraph, solidServerOptions } from './test/ssr/serverGraph.mts'

const DIR = dirname(fileURLToPath(import.meta.url))
const REACT_SRC = `${resolve(DIR, '../../tests/ui-upstream/react/src')}/`
const OWN_TESTS = `${resolve(DIR, 'test/neutral')}/`
// The layer's suites of components upstream does not have (Calendar, DateField, ...).
const LAYER_TESTS = `${resolve(DIR, '../../tests/ui/src')}/`
const SERVER_LAYER = resolve(DIR, 'test/neutral/server.ts')

export default neutralProject({
  name: 'neutral-solid',
  sourceDir: resolve(DIR, 'src'),
  adapterFile: resolve(DIR, 'test/neutral/adapter.tsx'),
  directionProviderFile: resolve(DIR, 'test/neutral/shims/direction-provider.ts'),
  knownDivergences,
  exclude,
  // The layer's own tests: neutral JSX through the adapter, with the fixture parts; and the server
  // rendering of every part (`test/ssr`, Solid JSX), which needs the hydratable client copy and
  // the server copy this project builds.
  include: [
    `${resolve(DIR, 'test/neutral')}/**/*.test.tsx`,
    `${resolve(DIR, 'test/ssr')}/**/*.test.tsx`,
  ],
  plugins: [
    // The server copy of the package (`?bnssr`) is what `renderToString` renders with.
    solidServerGraph(),
    {
      // Upstream's popup store tests import `@hamur/ui-utils/store`. Its dependencies, found late
      // by the browser optimizer, reloaded the page mid-run (the run's file order decides when).
      name: 'neutral-solid-optimize',
      config: () => ({
        optimizeDeps: {
          include: [
            'reselect',
            'use-sync-external-store/shim',
            'use-sync-external-store/shim/with-selector',
          ],
        },
      }),
    },
    {
      // A test file that renders on the server loads the server copy of the layer (and of every
      // part) before its tests run, as upstream's `renderToString` is synchronous. Other files do
      // not pay for it. The shared calendar unit groups render on the server for the files that
      // call them.
      name: 'neutral-solid-load-server-copy',
      enforce: 'pre',
      transform(code, id) {
        if (
          !(id.startsWith(REACT_SRC) || id.startsWith(OWN_TESTS) || id.startsWith(LAYER_TESTS)) ||
          !id.endsWith('.test.tsx') ||
          !/renderToString|react-dom\/server|calendarUnitSuite/.test(code)
        ) {
          return undefined
        }
        return { code: `import ${JSON.stringify(`${SERVER_LAYER}?bnssr`)};\n${code}`, map: null }
      },
    },
    {
      // A sibling item's `mousemove` focuses it and the hover-opened submenu closes with `focus-out`
      // in a microtask. Upstream does not yield between that event and `clock.tick`, so the
      // closeDelay timer wins; an awaited event would let the microtask close the submenu first.
      name: 'neutral-solid-sibling-move-sync',
      enforce: 'pre',
      transform: (code, id) =>
        id.endsWith('/menu/root/MenuRoot.test.tsx')
          ? code.replace(/await (fireEvent\.mouseMove\(siblingItem\))/g, '$1')
          : undefined,
    },
    {
      // Aliases a plugin returns run before the project's, so the shim wins over the routing of a
      // ported `use-render`.
      name: 'neutral-solid-shims',
      config: () => ({
        resolve: {
          alias: [
            {
              find: /^@base-ui\/react\/use-render$/,
              replacement: resolve(DIR, 'test/neutral/shims/use-render.ts'),
            },
            {
              // Upstream's tests import the provider by its file.
              find: /^.*\/direction-provider\/DirectionProvider$/,
              replacement: resolve(DIR, 'test/neutral/shims/direction-provider.ts'),
            },
            {
              // Upstream's Select store tests read the root's context with its hook; the shim
              // returns the Solid context, which is the store.
              find: /^.*\/SelectRootContext$/,
              replacement: resolve(DIR, 'test/neutral/shims/SelectRootContext.ts'),
            },
            {
              // Upstream's Combobox tests read the root's store (with the React store's
              // `useState`) and the filtered items with its hooks.
              find: /^.*\/ComboboxRootContext$/,
              replacement: resolve(DIR, 'test/neutral/shims/ComboboxRootContext.ts'),
            },
            {
              // The Combobox context tests check the hooks' errors outside their part, and the
              // `useFilter` tests call the filter hook by its file.
              find: /^.*\/(ComboboxPositionerContext|ComboboxPortalContext|ComboboxItemContext|ComboboxGroupContext|useFilter)$/,
              replacement: resolve(DIR, 'test/neutral/shims/ComboboxPartContexts.ts'),
            },
            {
              // One Combobox test renders the input inside upstream's composite parts.
              find: /^.*\/composite\/(root\/CompositeRoot|item\/CompositeItem)$/,
              replacement: resolve(DIR, 'test/neutral/shims/Composite.ts'),
            },
            {
              // The FilterDropdown tests import a helper of React's mirror; the shim lets the file load.
              find: /^.*\/test\/filterDropdown$/,
              replacement: resolve(DIR, 'test/neutral/shims/filterDropdown.ts'),
            },
            {
              find: /^react-router$/,
              replacement: resolve(DIR, 'test/neutral/shims/react-router.ts'),
            },
            {
              find: /^@base-ui\/react\/unstable-use-media-query$/,
              replacement: resolve(DIR, 'test/neutral/shims/use-media-query.ts'),
            },
            {
              // Upstream's Drawer tests read the drawer's contexts with React hooks; these return
              // the Solid contexts, which are objects with the same members.
              find: /^.*\/(DrawerRootContext|DrawerProviderContext|DrawerVirtualKeyboardContext|useDrawerSnapPoints|DialogRootContext|useToastManager|ToastProviderContext)$/,
              replacement: resolve(DIR, 'test/neutral/shims/$1.ts'),
            },
            {
              // The SwipeArea test mocks `isVirtualClick` of upstream's event utilities. The
              // adapter uses the one of `@hamur/ui-dom`, so the path resolves to that file and
              // the mock reaches every module that imports it.
              find: /^.*\/utils\/popups\/event$/,
              replacement: resolve(DIR, '../ui-dom/src/popups/event.ts'),
            },
          ],
        },
      }),
    },
    // Solid's compiler builds the package's parts and the layer's fixtures only; the test files
    // (upstream's and the layer's) are neutral JSX. The client copy is compiled for hydration
    // (`hydratable`, which the plugin turns off in test mode), so it can adopt the server copy's
    // markup; the `solid` project keeps the plain client output.
    solid({
      include: [
        `${resolve(DIR, 'src')}/**/*.tsx`,
        `${resolve(DIR, 'test/neutral/fixtures')}/**/*.tsx`,
        `${resolve(DIR, 'test/ssr')}/**/*.tsx`,
      ],
      exclude: [SERVER_ID],
      solid: { hydratable: true },
      // No hot reload in a test run; its runtime would be a dependency the optimizer finds late.
      refresh: false,
    }),
    // The server copy: the same files, compiled with `generate: 'ssr'`.
    solid(solidServerOptions),
    {
      // Upstream's tests import `flushSync` from `react-dom`; the real module does not load beside
      // the neutral `react`. The shim flushes Solid instead.
      name: 'neutral-solid-react-dom',
      enforce: 'pre',
      resolveId(id, importer) {
        // The Toast tests import the state mapping of the root by its relative path; an alias would
        // also catch the Solid toast's own `./ToastRoot`.
        if (id === './ToastRoot' && importer?.includes('/tests/ui-upstream/react/')) {
          return resolve(DIR, 'test/neutral/shims/ToastRoot.ts')
        }
        if (id === 'react-dom/client' || id === 'react-dom/server') {
          return resolve(DIR, 'test/neutral/shims/react-dom-client.ts')
        }
        return id === 'react-dom' ? resolve(DIR, 'test/neutral/shims/react-dom.ts') : undefined
      },
    },
  ],
  // `@solidjs/web` resolves `browser` to the client runtime (without it, `server.js` runs) and
  // `development` to the build with the dev diagnostics; the Solid plugin adds both in test mode.
  conditions: ['solid', 'browser', 'development'],
  optimizeDepsExclude: [
    // Reached by the optimizer's scan of `tests/ui-upstream/react`; it needs the real React.
    'react-router',
    'react-dom',
    // The project root is `tests/ui-upstream/react`, which cannot resolve Solid, so the plugin's pre-bundling
    // list fails and the browser optimizer finds Solid only when a test imports it, then reloads
    // the page mid-run (two copies of Vitest's runner). Served as source (ES modules), there is one
    // copy and no reload.
    'solid-js',
    '@solidjs/web',
    '@solidjs/signals',
    // What the server build of `@solidjs/web` imports; found late, it would reload the page too.
    'seroval',
    'seroval-plugins/web',
  ],
  // Fails a test that leaves a Solid dev diagnostic behind, as the `solid` project does.
  setupFiles: [resolve(DIR, 'test/setup.ts')],
})
