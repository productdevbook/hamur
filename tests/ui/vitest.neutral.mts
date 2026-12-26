import { existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineProject } from 'vitest/config'
import type { Plugin } from 'vite'
import { awaitEvents } from './awaitEvents.mts'
import { browserCommands } from './browser-commands.mts'
import { portalRemoved } from './portalRemoved.mts'
import { prebuilt } from '../../scripts/ui/prebuilt/plugin.mts'
import { playwright } from '@vitest/browser-playwright'

const DIR = dirname(fileURLToPath(import.meta.url))
const REACT = resolve(DIR, '../ui-upstream/react')
const NEUTRAL = resolve(DIR, 'src/neutral')

/** Components the React mirror has that the adapters port later; see `neutralProject`. */
const ROUTED_FORM_CONTROLS: string[] = [
  'checkbox',
  'checkbox-group',
  'radio',
  'radio-group',
  'toggle-group',
]

const supportedBrowsers = ['chromium', 'webkit', 'firefox'] as const
type Browser = (typeof supportedBrowsers)[number]

function getBrowserConfig() {
  const environment = process.env.VITEST_ENV
  const browsers: readonly Browser[] | undefined =
    environment === 'all-browsers'
      ? supportedBrowsers
      : (supportedBrowsers as readonly string[]).includes(environment ?? '')
        ? [environment as Browser]
        : undefined
  if (!browsers) {
    return undefined
  }
  return {
    enabled: true,
    provider: playwright({ contextOptions: { timezoneId: 'UTC' } }),
    screenshotFailures: false,
    headless: true,
    instances: browsers.map((browser) => ({ browser })),
    commands: browserCommands,
  }
}

/** Components every adapter but Solid has ported; routed to the stub where the port is missing. */
const ROUTED = [
  'switch',
  'field',
  'fieldset',
  'form',
  'dialog',
  'alert-dialog',
  'menu',
  'context-menu',
  'menubar',
  'popover',
  'tooltip',
  'separator',
  'button',
  'input',
  'toggle',
  'avatar',
  'progress',
  'meter',
  'collapsible',
  'csp-provider',
  'use-render',
  'unstable-use-media-query',
]

// Routed to the adapter's own part once it has one; the shim stands in until then, so the tests
// that render these still load and fail one by one instead of failing the whole file.
const ROUTED_WHEN_PORTED = [
  'number-field',
  'slider',
  'otp-field',
  'toolbar',
  'tabs',
  'accordion',
  'scroll-area',
  'preview-card',
  'drawer',
  'toast',
  'navigation-menu',
  'select',
  'combobox',
  'autocomplete',
  'listbox',
  'calendar',
  'range-calendar',
  'date-field',
  'time-field',
  'date-time-field',
  'date-picker',
  'date-range-picker',
  'pagination',
  'rating',
  'rating-display',
  'file-upload',
  'color-picker',
  'color-swatch',
  'color-swatch-picker',
  'tree',
  'tree-select',
  'carousel',
  'grid-list',
  'emoji-picker',
  'splitter',
  'data-table',
  'stepper',
  'breadcrumb',
  'password-input',
  'tags-input',
  'tag-group',
  'tour',
  'editable',
  'search-field',
  'cascader',
  'image-cropper',
  'signature-pad',
  'voice-recorder',
  'composite',
  'focus-trap',
  'meter-group',
  'progress-group',
  'angle-slider',
  'clipboard',
  'virtualizer',
  'qr-code',
  'agent-avatar',
  'timer',
  'floating-panel',
  'marquee',
  'scheduler',
  'segment-group',
  'media-player',
  'mention-input',
  'phone-input',
  'treegrid',
  'transfer-list',
  'masked-input',
  'currency-input',
  'month-calendar',
  'month-range-calendar',
  'year-calendar',
  'year-range-calendar',
  'month-field',
  'year-field',
  'month-picker',
  'month-range-picker',
  'year-picker',
  'year-range-picker',
  'textarea-autosize',
  'week-calendar',
  'week-picker',
  'sortable-list',
  'json-tree-view',
  'infinite-scroll',
  'overflow-list',
  'visually-hidden',
  'skip-nav-link',
  'live-announcer',
  'hotkeys',
  'presence',
  'popconfirm',
  'spotlight',
  'time-picker',
  'time-range-picker',
  'sidebar',
  'lightbox',
  'calendar-heatmap',
  'prompt-input',
  'image-compare',
  'bottom-navigation',
  'availability-grid',
  'payment-card',
  'sticky',
  'color-mode',
  'header',
  'announcement-banner',
  'drill-down-menu',
  'section-nav',
  'log',
  'link-card',
  'animated-image',
  'loading-overlay',
  'alphabet-index',
  'citation',
  'wheel-picker',
  'save-bar',
  'repeater',
  'search-highlight',
  'inline-completion',
  'reasoning-disclosure',
  'token-field',
  'rolling-number',
  'message-thread',
  'camera-capture',
  'stories',
  'swipe-actions',
  'list-detail',
  'zoomable-view',
  'table-of-contents',
  'truncated-text',
  'duration-field',
]

/**
 * Upstream tests that race the browser's frame clock themselves, skipped in every adapter's
 * browser runs; jsdom still runs them (the races were seen in Chromium only). Each entry names the
 * race; BN-364 (`docs/design/log/verification.md`) has the evidence.
 */
export const UPSTREAM_BROWSER_RACES = [
  // The test blurs the input before the open-time initial focus (`enqueueFocus`, the next
  // animation frame after mount) has necessarily run. When a frame lands between its
  // `act(() => input.blur())` and `act(() => list.focus())`, the queued focus moves to the input
  // after the blur, and the list's focus handler (relatedTarget: the input) hands focus back.
  // Upstream React's own `act` ends in a task too, so the frame can land there as well.
  '<Menu.Popup /> filter input focus > leaves focus on the list when the input did not have it',
]

/**
 * Upstream drives the long press of ContextMenu.Trigger with touch events; it listens to Pointer
 * Events here (`apps/ui/BREAKING.md`). `src/context-menu/ContextMenuLongPress.test.tsx` has the
 * pointer version of each.
 */
export const RETIRED_TOUCH_LONG_PRESS = [
  'should open menu on long press on touchscreen devices',
  'should cancel long press when touch moves beyond threshold',
  'keeps a pending long press when touch movement stays within the threshold',
  'cancels a pending long press when the touch ends',
  'cancels a pending long press when the gesture becomes multi-touch',
  'delays outside-press dismissal after opening from a long press',
  'does not open on long press when disabled',
].map((name) => `<ContextMenu.Trigger /> > long press > ${name}`)

export function skipPattern(names: string[]) {
  return names.length
    ? `^(?!.*(?:${names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})).*$`
    : undefined
}

export interface NeutralProjectOptions {
  name: string
  /** The adapter's package source directory, e.g. `packages/ui-vue/src`. */
  sourceDir: string
  /** The file implementing `@hamur/ui-behavior-tests/adapter`. */
  adapterFile: string
  plugins?: Plugin[]
  conditions?: string[]
  /** Test names (full names) the adapter's API cannot express; they are skipped, not failed. */
  knownDivergences?: string[]
  setupFiles?: string[]
  /** Packages the browser optimizer must leave alone; the project root is `tests/ui-upstream/react`, so the framework adapters' dependencies are not found by the root scan. */
  /** The adapter's `DirectionProvider` (props: `direction`, children); the upstream module is a stub without it. */
  directionProviderFile?: string
  optimizeDepsExclude?: string[]
  /** Test files the adapter does not run yet (globs relative to `tests/ui-upstream/react`). */
  exclude?: string[]
  /** The adapter's own test files (absolute paths or globs), run next to the upstream ones. */
  include?: string[]
}

/**
 * Runs the upstream `@base-ui/react` Switch tests (the `.test.tsx` files, read from
 * `tests/ui-upstream/react`) against an adapter: the JSX is compiled to neutral elements, and `react`,
 * `@mui/internal-test-utils`, `#test-utils` and `@base-ui/react/*` are aliased.
 *
 * The loader also adds `await` before statement-level `fireEvent(...)`, `fireEvent.*(...)` and `act(...)` calls in async functions, and before a `fireEvent` call whose result is assigned or passed to `expect(...)` (`NEUTRAL_AWAIT_EVENTS=0` turns that off, run with `--no-fsModuleCache` when switching) while loading the test
 * files (the files on disk are not changed): upstream does not await them, and Vue and Svelte
 * update the DOM in a microtask.
 */
export function neutralProject(options: NeutralProjectOptions) {
  const exact = (name: string) => new RegExp(`^${name.replace(/[/.#@-]/g, '\\$&')}$`)
  const awaitEventsPlugin: Plugin = {
    name: 'neutral-await-events',
    enforce: 'pre',
    transform(code, id) {
      if (
        process.env.NEUTRAL_AWAIT_EVENTS === '0' ||
        !id.startsWith(REACT) ||
        !id.endsWith('.test.tsx')
      ) {
        return undefined
      }
      return awaitEvents(code, id)
    },
  }
  return defineProject({
    root: REACT,
    // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache, so parallel runs cannot share one.
    cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
    plugins: [...prebuilt(), awaitEventsPlugin, portalRemoved(), ...(options.plugins ?? [])],
    optimizeDeps: options.optimizeDepsExclude
      ? { exclude: options.optimizeDepsExclude }
      : undefined,
    resolve: {
      conditions: options.conditions,
      alias: [
        { find: '#controls', replacement: options.sourceDir },
        { find: exact('react'), replacement: resolve(NEUTRAL, 'react.ts') },
        {
          find: exact('@mui/internal-test-utils'),
          replacement: resolve(NEUTRAL, 'mui-test-utils.ts'),
        },
        { find: exact('#test-act'), replacement: resolve(NEUTRAL, 'mui-test-utils.ts') },
        { find: exact('#test-utils'), replacement: resolve(NEUTRAL, 'test-utils.ts') },
        {
          find: exact('@testing-library/react'),
          replacement: resolve(NEUTRAL, 'shims/testing-library-react.ts'),
        },
        { find: exact('@hamur/ui-behavior-tests/adapter'), replacement: options.adapterFile },
        {
          find: exact('@hamur/ui-behavior-tests/neutral'),
          replacement: resolve(NEUTRAL, 'index.ts'),
        },
        {
          find: exact('@hamur/ui-behavior-tests/jsx-runtime'),
          replacement: resolve(NEUTRAL, 'jsx-runtime.ts'),
        },
        {
          find: exact('@hamur/ui-behavior-tests/jsx-dev-runtime'),
          replacement: resolve(NEUTRAL, 'jsx-runtime.ts'),
        },
        // A hook's result differs per framework, so an adapter's shim hosts it and stands in for the
        // entry (Angular's is under its `sourceDir`, which the entry below routes to).
        ...(existsSync(resolve(options.sourceDir, '../test/neutral/shims/color-mode.ts'))
          ? [
              {
                find: exact('@base-ui/react/color-mode'),
                replacement: resolve(options.sourceDir, '../test/neutral/shims/color-mode.ts'),
              },
            ]
          : []),
        ...routedWhenPorted(options.sourceDir),
        {
          find: /^@base-ui\/react\/(select|combobox|autocomplete|listbox|calendar|range-calendar|date-field|time-field|date-time-field|date-picker|date-range-picker|pagination|rating|rating-display|file-upload|color-picker|color-swatch|color-swatch-picker|tree|tree-select|carousel|grid-list|emoji-picker|splitter|data-table|stepper|breadcrumb|password-input|tags-input|tag-group|tour|editable|search-field|cascader|image-cropper|signature-pad|composite|focus-trap|meter-group|progress-group|angle-slider|clipboard|virtualizer|qr-code|agent-avatar|timer|floating-panel|marquee|segment-group|media-player|scheduler|navigation-menu|toast|drawer|preview-card|number-field|scroll-area|toolbar|slider|tabs|accordion|media-player|mention-input|transfer-list|masked-input|currency-input|month-calendar|month-range-calendar|year-calendar|year-range-calendar|month-field|year-field|month-picker|month-range-picker|year-picker|year-range-picker|textarea-autosize|week-calendar|week-picker|sortable-list|json-tree-view|infinite-scroll|overflow-list|visually-hidden|skip-nav-link|live-announcer|hotkeys|presence|popconfirm|time-picker|time-range-picker|sidebar|lightbox|calendar-heatmap|prompt-input|image-compare|inline-completion|bottom-navigation|section-nav|availability-grid|citation|sticky|phone-input|treegrid|swipe-actions|announcement-banner|loading-overlay|drill-down-menu|list-detail|log|table-of-contents|truncated-text|animated-image|zoomable-view|stories|camera-capture|payment-card|message-thread|rolling-number|reasoning-disclosure|repeater|save-bar|wheel-picker|alphabet-index|duration-field)$/,
          replacement: resolve(NEUTRAL, 'shims/unported.tsx'),
        },
        // The form controls the React mirror has (BN-075 to BN-095). An adapter that has the port
        // gets it; until then they stay the stubs, so the tests that render them fail one by one.
        ...ROUTED_FORM_CONTROLS.map((name) => ({
          find: exact(`@base-ui/react/${name}`),
          replacement: existsSync(resolve(options.sourceDir, name, 'index.ts'))
            ? `${options.sourceDir}/${name}/index.ts`
            : resolve(NEUTRAL, 'shims/unported.tsx'),
        })),
        {
          find: /^.*\/(DialogRootContext|store\/DialogStore|useDialogRoot|FieldRootContext|FieldsetRootContext|MenuRootContext|MenubarContext|MenuGroupContext|MenuRadioGroupContext|ToolbarRootContext|store\/MenuStore)$/,
          replacement: resolve(NEUTRAL, 'shims/unported.tsx'),
        },
        // Toggle's upstream test imports `../toggle-group/ToggleGroup` directly.
        {
          find: /^.*\/toggle-group\/ToggleGroup$/,
          replacement: existsSync(resolve(options.sourceDir, 'toggle-group', 'index.ts'))
            ? `${options.sourceDir}/toggle-group/index.ts`
            : resolve(NEUTRAL, 'shims/unported.tsx'),
        },
        {
          find: /^.*\/SwitchRootContext$/,
          replacement: resolve(NEUTRAL, 'shims/SwitchRootContext.tsx'),
        },
        {
          find: exact('@base-ui/react/direction-provider'),
          replacement: options.directionProviderFile ?? resolve(NEUTRAL, 'shims/unported.tsx'),
        },
        // An adapter without the port (Solid before its ports) gets the stub, so a test file that
        // imports the module still loads and the tests that render it fail one by one.
        ...ROUTED.map((name) => ({
          find: exact(`@base-ui/react/${name}`),
          replacement: existsSync(resolve(options.sourceDir, name, 'index.ts'))
            ? `${options.sourceDir}/${name}/index.ts`
            : resolve(NEUTRAL, 'shims/unported.tsx'),
        })),
      ],
    },
    oxc: { jsx: { runtime: 'automatic', importSource: '@hamur/ui-behavior-tests' } },
    test: {
      name: options.name,
      testNamePattern: skipPattern([
        ...RETIRED_TOUCH_LONG_PRESS,
        ...(options.knownDivergences ?? []),
        ...(getBrowserConfig() ? UPSTREAM_BROWSER_RACES : []),
      ]),
      environment: 'jsdom',
      globals: true,
      setupFiles: [resolve(NEUTRAL, 'setup.ts'), ...(options.setupFiles ?? [])],
      // An empty list runs no upstream file (an adapter with no port yet runs its own files only).
      include: [
        ...(process.env.NEUTRAL_COMPONENTS ?? 'switch')
          .split(',')
          .filter(Boolean)
          .flatMap((name) => [
            `src/${name}/**/*.test.tsx`,
            // Components upstream does not have keep their tests in the layer (`src/<id>/`).
            resolve(DIR, `src/${name}/**/*.test.tsx`),
          ]),
        ...(options.include ?? []),
      ],
      exclude: [
        '**/node_modules/**',
        // A module mock in the browser adds a request-interception probe that times out under load (vitest-dev/vitest#8339); the layer's Android files need no layout.
        ...(getBrowserConfig() ? [resolve(DIR, 'src/**/*.android.test.tsx')] : []),
        ...(options.exclude ?? []),
      ],
      browser: getBrowserConfig(),
      // One jsdom per worker instead of one per test file: about half the CPU of a jsdom run.
      pool: getBrowserConfig() ? undefined : 'vmThreads',
    },
  })
}

function routedWhenPorted(sourceDir: string) {
  const ported = ROUTED_WHEN_PORTED.filter((id) => existsSync(resolve(sourceDir, id, 'index.ts')))
  return ported.length === 0
    ? []
    : [
        {
          find: new RegExp(`^@base-ui/react/(${ported.join('|')})$`),
          replacement: `${sourceDir}/$1/index.ts`,
        },
      ]
}
