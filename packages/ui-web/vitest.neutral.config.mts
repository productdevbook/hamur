import { existsSync, readdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { neutralProject } from '../../tests/ui/vitest.neutral.mts'
import {
  browserDivergences,
  exclude,
  jsdomDivergences,
  knownDivergences,
} from './test/neutral/divergences.ts'

const DIR = dirname(fileURLToPath(import.meta.url))
const REACT_SRC = resolve(DIR, '../../tests/ui-upstream/react/src')

// Upstream's test files of the components the web package does not have yet (a wave, BN-554 to
// BN-558, adds `src/<id>/index.ts` and the id joins `neutral-web`'s list in `scripts/ui/test-all.ts`),
// so a run with no `NEUTRAL_COMPONENTS` (the default is `switch`) runs the layer's own tests only.
const unported = readdirSync(REACT_SRC, { withFileTypes: true })
  .filter(
    (entry) => entry.isDirectory() && !existsSync(resolve(DIR, 'src', entry.name, 'index.ts')),
  )
  .map((entry) => `src/${entry.name}/**`)

const browser = ['chromium', 'webkit', 'firefox', 'all-browsers'].includes(
  process.env.VITEST_ENV ?? '',
)

export default neutralProject({
  name: 'neutral-web',
  sourceDir: resolve(DIR, 'src'),
  adapterFile: resolve(DIR, '../../tests/ui/src/neutral/web-adapter.ts'),
  directionProviderFile: resolve(DIR, 'test/neutral/shims/direction-provider.ts'),
  optimizeDepsExclude: ['react-router'],
  knownDivergences: browser
    ? [...knownDivergences, ...browserDivergences]
    : [...knownDivergences, ...jsdomDivergences],
  // A layer file (`../behavior-tests/src/...`) is outside the root, so it is excluded by its path.
  exclude: [
    ...unported,
    ...exclude.map((glob) => (glob.startsWith('../') ? resolve(REACT_SRC, '..', glob) : glob)),
  ],
  include: [`${resolve(DIR, 'test/neutral')}/**/*.test.tsx`],
  plugins: [
    {
      // Aliases a plugin returns run before the project's.
      name: 'neutral-web-shims',
      config: () => ({
        resolve: {
          alias: [
            {
              find: /^.*\/(ToolbarRootContext|CompositeRootContext)$/,
              replacement: resolve(DIR, 'test/neutral/shims/$1.ts'),
            },
            {
              // The Combobox tests wrap a part in React's composite internals.
              find: /^.*\/internals\/composite\/(root\/CompositeRoot|item\/CompositeItem)$/,
              replacement: resolve(DIR, 'test/neutral/shims/CompositeRoot.ts'),
            },
            {
              // ScrollArea's tests import the provider by its source path.
              find: /^.*\/direction-provider\/DirectionProvider$/,
              replacement: resolve(DIR, 'test/neutral/shims/direction-provider.ts'),
            },
            {
              find: /^react-dom\/(client|server)$/,
              replacement: resolve(DIR, 'test/neutral/shims/react-dom-client.ts'),
            },
            {
              find: /^@base-ui\/react\/toast$/,
              replacement: resolve(DIR, 'test/neutral/shims/toast.ts'),
            },
            {
              // The Toast tests import React's hook, the provider's context and the root's mapping by path.
              find: /^\.{1,2}\/(?:.*\/)?(useToastManager|ToastProviderContext|ToastRoot)$/,
              replacement: resolve(DIR, 'test/neutral/shims/$1.ts'),
            },
            {
              find: /^react-router$/,
              replacement: resolve(DIR, 'test/neutral/shims/react-router.ts'),
            },
          ],
        },
      }),
    },
  ],
})
