import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { awaitEvents } from '../../tests/ui/awaitEvents.mts'
import { neutralProject } from '../../tests/ui/vitest.neutral.mts'
import { knownDivergences } from './test/neutral/divergences'
import { svelteClientOptions, svelteServerGraph } from './test/ssr/serverGraph.mts'

const DIR = dirname(fileURLToPath(import.meta.url))
const REACT_TEST = `${resolve(DIR, '../../tests/ui-upstream/react/test')}/`
const REACT_SRC = `${resolve(DIR, '../../tests/ui-upstream/react/src')}/`
const BEHAVIOR_SRC = `${resolve(DIR, '../../tests/ui/src')}/`
const SERVER_ADAPTER = resolve(DIR, 'test/neutral/server.ts')

export default neutralProject({
  name: 'neutral-svelte',
  sourceDir: resolve(DIR, 'src'),
  directionProviderFile: resolve(DIR, 'test/neutral/shims/direction-provider.ts'),
  adapterFile: resolve(DIR, 'test/neutral/adapter.svelte.ts'),
  knownDivergences,
  plugins: [
    // The server copy of the package (`?bnssr`) is what `renderToString` renders with.
    svelte(svelteClientOptions),
    ...svelteServerGraph(),
    {
      // A test file that renders on the server loads the server copy of the adapter (and of every
      // part) before its tests run, as upstream's `renderToString` is synchronous. Other files do
      // not pay for it.
      name: 'neutral-svelte-load-server-copy',
      enforce: 'pre',
      transform(code, id) {
        if (
          !(id.startsWith(REACT_SRC) || id.startsWith(BEHAVIOR_SRC)) ||
          !id.endsWith('.test.tsx') ||
          !/renderToString|react-dom\/server|calendarUnitSuite/.test(code)
        ) {
          return undefined
        }
        return { code: `import ${JSON.stringify(`${SERVER_ADAPTER}?bnssr`)};\n${code}`, map: null }
      },
    },
    {
      // A sibling item's `mousemove` focuses it and the hover-opened submenu closes with `focus-out`
      // in a microtask. Upstream does not yield between that event and `clock.tick`, so the
      // closeDelay timer wins; an awaited event would let the microtask close the submenu first.
      name: 'neutral-svelte-sibling-move-sync',
      enforce: 'pre',
      transform: (code, id) =>
        id.endsWith('/menu/root/MenuRoot.test.tsx')
          ? code.replace(/await (fireEvent\.mouseMove\(siblingItem\))/g, '$1')
          : undefined,
    },
    {
      // The shared suites (`tests/ui-upstream/react/test/*.tsx`) use `fireEvent` like the test files, e.g.
      // `expect(fireEvent.keyDown(target, { key })).toBe(false)`; the project's loader awaits
      // those only in `.test.tsx` files, and the Svelte `fireEvent` resolves after a flush.
      name: 'neutral-svelte-await-suite-events',
      enforce: 'pre',
      transform(code, id) {
        if (
          process.env.NEUTRAL_AWAIT_EVENTS === '0' ||
          !id.startsWith(REACT_TEST) ||
          !id.endsWith('.tsx')
        ) {
          return undefined
        }
        return awaitEvents(code, id)
      },
    },
    {
      // Aliases a plugin returns run before the project's.
      name: 'neutral-svelte-shims',
      config: () => ({
        resolve: {
          alias: [
            {
              // React's `useRender` returns an element; the shim turns Svelte's result into a node.
              find: /^@base-ui\/react\/use-render$/,
              replacement: resolve(DIR, 'test/neutral/shims/use-render.ts'),
            },
            {
              find: /^@base-ui\/react\/unstable-use-media-query$/,
              replacement: resolve(DIR, 'test/neutral/shims/unstable-use-media-query.svelte.ts'),
            },
            {
              // The SwipeArea test mocks `isVirtualClick` of upstream's event utilities. The
              // adapter uses the one of `@hamur/ui-dom`, so the path resolves to that file and
              // the mock reaches every module that imports it.
              find: /^.*\/utils\/popups\/event$/,
              replacement: resolve(DIR, '../ui-dom/src/popups/event.ts'),
            },
            {
              // The Toast tests import the state mapping of the root by its relative path.
              find: /^\.\/ToastRoot$/,
              replacement: resolve(DIR, 'test/neutral/shims/ToastRoot.ts'),
            },
            {
              // Upstream's Drawer tests read the drawer's contexts with React hooks; these return
              // the Svelte contexts, which are objects with the same members.
              find: /^.*\/(DrawerRootContext|DrawerProviderContext|DrawerVirtualKeyboardContext|useDrawerSnapPoints|DialogRootContext|useToastManager|ToastProviderContext)$/,
              replacement: resolve(DIR, 'test/neutral/shims/$1.ts'),
            },
            {
              find: /^.*\/(MenuGroupContext|MenuRadioGroupContext|SelectRootContext|ComboboxRootContext|ComboboxPositionerContext|ComboboxPortalContext|ComboboxItemContext|ComboboxGroupContext|useFilter|CompositeRoot|CompositeItem)$/,
              replacement: resolve(DIR, 'test/neutral/shims/$1.ts'),
            },
            {
              // The NumberField.ScrubAreaCursor conformance tests wrap it in the scrub area's context.
              find: /^.*\/NumberFieldScrubAreaContext$/,
              replacement: resolve(DIR, 'test/neutral/shims/NumberFieldScrubAreaContext.ts'),
            },
            {
              // The ScrollArea tests import the provider by its relative path.
              find: /^\.\.\/\.\.\/direction-provider\/DirectionProvider$/,
              replacement: resolve(DIR, 'test/neutral/shims/direction-provider.ts'),
            },
            {
              // The Toolbar parts' conformance tests wrap them in the toolbar's and the composite's
              // context providers, and the root's test reads the toolbar context with a hook.
              find: /^.*\/(ToolbarRootContext|CompositeRootContext)$/,
              replacement: resolve(DIR, 'test/neutral/shims/$1.ts'),
            },
            {
              // The Checkbox.Indicator conformance tests wrap it in the root's context provider.
              find: /^.*\/CheckboxRootContext$/,
              replacement: resolve(DIR, 'test/neutral/shims/CheckboxRootContext.ts'),
            },
            { find: /^react-dom$/, replacement: resolve(DIR, 'test/neutral/shims/react-dom.ts') },
            {
              find: /^react-dom\/(client|server)$/,
              replacement: resolve(DIR, 'test/neutral/shims/react-dom-roots.ts'),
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
  ],
  // `esm-env` reads DEV from the `development` condition; the Svelte package config does the same.
  conditions: ['browser', 'development'],
  // The project root is tests/ui-upstream/react, which cannot resolve `svelte`, so the plugin's pre-bundling list
  // fails and the optimizer bundles `svelte` with its own copy of `svelte/internal/client` while compiled
  // components import another one: the first `{#key}` then reads a null active effect. Served as source,
  // there is one copy.
  optimizeDepsExclude: [
    'svelte',
    // The server copy imports the server runtime from source; a pre-bundled `svelte/server` would
    // render with another copy of it.
    'svelte/server',
    'svelte/attachments',
    'svelte/internal/client',
    'esm-env',
    // Reached by the optimizer's scan of `tests/ui-upstream/react`; it needs the real React.
    'react-router',
    // Aliased to the Svelte shim, which imports `svelte`. Pre-bundled, the shim landed in the
    // optimizer cache, where `svelte` does not resolve: the test files importing `react-dom` failed
    // to load in Chromium, and Vite's error overlay then covered the page, so every later
    // `userEvent.hover` waited out Playwright's 30 s timeout (the "hang").
    'react-dom',
  ],
})
