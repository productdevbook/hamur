import { readFileSync, statSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mergeConfig, defineProject } from 'vitest/config'
// eslint-disable-next-line import/no-relative-packages
import sharedConfig from '../../scripts/ui/vitest.shared.mts'
// eslint-disable-next-line import/no-relative-packages
import {
  RETIRED_TOUCH_LONG_PRESS,
  UPSTREAM_BROWSER_RACES,
  skipPattern,
} from '../../tests/ui/vitest.neutral.mts'
import { portalRemoved } from '../../tests/ui/portalRemoved.mts'
import { createEntryResolver } from './vitest.entry.mts'

/**
 * Upstream tests whose React act warning depends on timing in a browser (BN-364): React's
 * `act` warning fails them through `vitest-fail-on-console`, so they fail with upstream React
 * too, on the same commit (`docs/design/log/verification.md`).
 */
const UPSTREAM_ACT_RACES = [
  // Ends right after its last `waitFor`. A commit of the closing menus lands outside any `act`
  // scope (React's own scheduler, after `waitFor` turned the act environment back on), and the
  // layout effects of that commit sync props into the menu stores (`useSyncedValues`): ten
  // "not wrapped in act(...)" errors.
  '<ContextMenu.Root /> > interactions > closes nested submenus when releasing the context menu pointer over an item',
]

/**
 * Upstream tests a decision retires for this package (02 · Adapters, API breaks, Tests): skipped in
 * jsdom and in the browser, each under its decision.
 */
const RETIRED = [
  // Decision 89: the package peers React 19, so React 17's `useId` fallback, which these tests
  // mock, is not an environment it runs in; the renderer's ids are React's `useId`.
  '<Checkbox.Root /> with the React 17 id fallback > assigns the label association once the fallback ids arrive',
  '<Menu.FilterProvider><Menu.Root/></Menu.FilterProvider> with the React 17 id fallback > omits partial ids during SSR and wires relationships after hydration',
  '<Menu.FilterProvider><Menu.Root/></Menu.FilterProvider> with the React 17 id fallback > registers a submenu trigger after fallback ids resolve',
  // BN-491: these spy on the mirror's `useAnchorPositioning`, which the primitive no longer has;
  // `test/menu-positioner.test.tsx` asserts the same options on the dom positioner.
  '<Menu.Positioner /> > enables lazy flipping for a filter menu',
  '<Menu.Positioner /> > collision avoidance > uses the dropdown default for a context menu',
  '<Menu.Positioner /> > collision avoidance > uses the dropdown default for a menubar menu',
  '<Menu.Positioner /> > collision avoidance > uses the popup default for a submenu',
  '<Menu.Positioner /> > collision avoidance > uses the collisionAvoidance prop over the default',
  '<Menu.Positioner /> > leaves lazy flipping off for a plain menu',
  '<Menu.Positioner /> > layout viewport > uses the layout viewport for a root context menu',
  '<Menu.Positioner /> > layout viewport > disables cross-axis shifting when side collision avoidance is flip',
  '<Menu.Positioner /> > layout viewport > preserves explicit context-menu placement and offsets',
  '<Menu.Positioner /> > layout viewport > uses the visual viewport for a context menu submenu',
  // BN-493: spies on the mirror's `useAnchorPositioning` as the Menu ones above;
  // `test/navigation-menu-positioner.test.tsx` reads the same option from the dom positioner.
  '<NavigationMenu.Positioner /> > uses the layout viewport',
  // Decision 91: a Positioner without its Portal renders in place, no throw.
  '<Popover.Positioner /> > throws a descriptive error when rendered outside <Popover.Portal>',
  '<Tooltip.Positioner /> > throws a descriptive error when rendered outside <Tooltip.Portal>',
  '<PreviewCard.Positioner /> > throws a descriptive error when rendered outside <PreviewCard.Portal>',
  '<Menu.Positioner /> > throws when rendered outside Menu.Portal',
  '<NavigationMenu.Positioner /> > throws a descriptive error when rendered outside <NavigationMenu.Portal>',
  // Decision 91: a Popup or Viewport without its Portal renders in place (BN-548).
  '<Dialog.Portal /> > throws a descriptive error when a portaled part is rendered without <Dialog.Portal>',
  // The server HTML names the Slider's input by its Label, which upstream leaves until hydration;
  // `test/slider.test.tsx` asserts the name in the served markup.
  '<Slider.Root /> > server-side rendering > does not link Slider.Label before hydration',
  ...RETIRED_TOUCH_LONG_PRESS,
]

const DIR = dirname(fileURLToPath(import.meta.url))
const UPSTREAM = resolve(DIR, '../../tests/ui-upstream/react/src')
const SOURCE = resolve(DIR, 'src')
// The helper of the FilterDropdown tests (BN-601): upstream's imports the removed `useMenuFilterPopup`.
const FILTER_DROPDOWN_HELPER = resolve(UPSTREAM, '../test/filterDropdown')
const FILTER_DROPDOWN_BRIDGE = resolve(DIR, 'test/filterDropdown.tsx')
const COMPONENTS = (process.env.HAMUR_COMPONENTS ?? 'switch,field,form,fieldset,merge-props').split(
  ',',
)

/**
 * Components that moved to a primitive (BN-439). `@base-ui/react/<id>` and a relative import from
 * an upstream test into the component's files resolve to `src/<id>/index.ts`; a test that imports
 * a name the entry does not export fails, naming the file and the import.
 */
const PRIMITIVE_COMPONENTS = new Set<string>([
  'switch',
  'popover',
  'separator',
  'button',
  'input',
  'toggle',
  'avatar',
  'progress',
  'meter',
  'collapsible',
  'direction-provider',
  'csp-provider',
  'checkbox',
  'checkbox-group',
  'radio',
  'slider',
  'field',
  'fieldset',
  'form',
  'number-field',
  'otp-field',
  'tooltip',
  'preview-card',
  'dialog',
  'alert-dialog',
  'drawer',
  'toast',
  'toggle-group',
  'radio-group',
  'toolbar',
  'tabs',
  'accordion',
  'scroll-area',
  'listbox',
  'menu',
  'context-menu',
  'select',
  'menubar',
  'combobox',
  'autocomplete',
  'navigation-menu',
  'password-input',
  'search-field',
  'masked-input',
  'currency-input',
  'textarea-autosize',
  'editable',
  'rating-display',
  'rating',
  'visually-hidden',
  'skip-nav-link',
  'sticky',
  'header',
  'drill-down-menu',
  'loading-overlay',
  'repeater',
  'rolling-number',
  'zoomable-view',
  'live-announcer',
  'clipboard',
  'qr-code',
  'agent-avatar',
  'meter-group',
  'progress-group',
  'breadcrumb',
  'pagination',
  'segment-group',
  'timer',
  'overflow-list',
  'stepper',
  'focus-trap',
  'composite',
  'splitter',
  'floating-panel',
  'carousel',
  'marquee',
  'color-swatch',
  'color-swatch-picker',
  'angle-slider',
  'tag-group',
  'tags-input',
  'signature-pad',
  'voice-recorder',
  'color-picker',
  'file-upload',
  'mention-input',
  'token-field',
  'phone-input',
  'date-field',
  'date-time-field',
  'time-field',
  'duration-field',
  'month-field',
  'year-field',
  'image-cropper',
  'infinite-scroll',
  'virtualizer',
  'grid-list',
  'emoji-picker',
  'sortable-list',
  'tree',
  'json-tree-view',
  'hotkeys',
  'popconfirm',
  'citation',
  'presence',

  'calendar',
  'range-calendar',
  'month-calendar',
  'month-range-calendar',
  'year-calendar',
  'year-range-calendar',
  'date-picker',
  'date-range-picker',
  'month-picker',
  'month-range-picker',
  'year-picker',
  'year-range-picker',
  'time-picker',
  'time-range-picker',
  'week-calendar',
  'week-picker',
  'tree-select',
  'cascader',
  'scheduler',
  'transfer-list',
  'data-table',
  'treegrid',
  'tour',
  'media-player',
  'spotlight',
  'sidebar',
  'lightbox',
  'calendar-heatmap',
  'availability-grid',
  'prompt-input',
  'image-compare',
  'bottom-navigation',
  'search-highlight',
  'inline-completion',
  'camera-capture',
  'stories',
  'announcement-banner',
  'animated-image',
  'section-nav',
  'log',
  'reasoning-disclosure',
  'message-thread',
  'link-card',
  'alphabet-index',
  'wheel-picker',
  'save-bar',
  'payment-card',
  'swipe-actions',
  'list-detail',
  'table-of-contents',
  'truncated-text',
])

/** The public entries that are not components (no parts, no docs page of parts). */
const UTILITY_ENTRIES = ['merge-props', 'use-render', 'unstable-use-media-query', 'color-mode']

/**
 * Imports that stay on the component's own mirror file although the entry lacks the name, each a
 * divergence recorded in `docs/design/log/break-from-upstream.md`. Keys are the test's path under
 * `tests/ui-upstream/react/src`.
 */
const PRIMITIVE_TEST_IMPORTS: Record<string, string[]> = {
  // Renders a part alone with a hand-built root state; the context is an internal of the mirror.
  'switch/thumb/SwitchThumb.test.tsx': ['../root/SwitchRootContext'],
  // Reads the root's validation through the context the parts read, an internal of the package.
  'field/root/FieldRoot.test.tsx': ['../../internals/field-root-context/FieldRootContext'],
  // The open delay is a constant of the mirror that the test advances its timers by.
  'popover/root/PopoverRoot.test.tsx': ['../utils/constants'],
  // The scrolling timeout is a constant of the mirror that the tests advance their timers by.
  // The re-render test reads the root's context, which is the instance's.
  'scroll-area/root/ScrollAreaRoot.test.tsx': ['../constants', './ScrollAreaRootContext'],
  'scroll-area/scrollbar/ScrollAreaScrollbar.test.tsx': ['../constants'],
  'scroll-area/viewport/ScrollAreaViewport.test.tsx': ['../constants'],
  'scroll-area/thumb/ScrollAreaThumb.test.tsx': ['../constants'],
  // Tests the handle store the popups share, a mirror internal; the test belongs to utils.
  'utils/popups/popupHandle.test.ts': [
    '../../popover/store/PopoverHandle',
    '../../tooltip/store/TooltipHandle',
    '../../preview-card/store/PreviewCardHandle',
    '../../dialog/store/DialogHandle',
    '../../alert-dialog/handle',
  ],
  // Render a part alone in a hand-built Toolbar context, or read the context that Menu and Select
  // read; the context is an internal of the mirror, kept for those readers.
  'toolbar/button/ToolbarButton.test.tsx': ['../root/ToolbarRootContext'],
  'toolbar/group/ToolbarGroup.test.tsx': ['../root/ToolbarRootContext'],
  'toolbar/input/ToolbarInput.test.tsx': ['../root/ToolbarRootContext'],
  'toolbar/link/ToolbarLink.test.tsx': ['../root/ToolbarRootContext'],
  'toolbar/root/ToolbarRoot.test.tsx': ['./ToolbarRootContext'],
  'menu/popup/MenuPopup.test.tsx': ['../../toolbar/root/ToolbarRootContext'],
  // Read the root's store (the runtime's) through the context the mirror keeps for its readers,
  // test the store alone, render a part in a hand-built group context, and unit-test the filter
  // input's key routing, which the mirror re-exports from dom.
  'menu/root/MenuRoot.test.tsx': ['./MenuRootContext'],
  'menu/root/MenuRoot.triggerless.test.tsx': ['./MenuRootContext'],
  'menu/submenu-trigger/MenuSubmenuTrigger.test.tsx': ['../root/MenuRootContext'],
  'menu/store/MenuStore.test.ts': ['./MenuStore'],
  'menu/radio-item/MenuRadioItem.test.tsx': ['../radio-group/MenuRadioGroupContext'],
  'menu/group-label/MenuGroupLabel.test.tsx': ['../group/MenuGroupContext'],
  'menu/filter-root/useMenuFilterKeyDown.test.ts': ['./useMenuFilterKeyDown'],
  // Reads the context the menus read, which the mirror keeps for them; the entry does not export it.
  'menubar/Menubar.test.tsx': ['./MenubarContext'],
  // Read the root's store as a probe; the context is the instance's, adapted to the store's shape.
  'select/root/SelectRoot.test.tsx': ['./SelectRootContext'],
  'select/store.test.tsx': ['./root/SelectRootContext'],
  // Upstream's generated prehydration script, which the test compares with the one the mirror runs.
  'tabs/indicator/TabsIndicator.test.tsx': ['./prehydrationScript.min'],
  // Mocks the Image's status hook to set the status the Fallback reads.
  'avatar/fallback/AvatarFallback.test.tsx': ['../image/useImageLoadingStatus'],
  // Renders the Indicator alone with a hand-built root state; the context is an internal of the mirror.
  'checkbox/indicator/CheckboxIndicator.test.tsx': ['../root/CheckboxRootContext'],
  // Touch and rect builders of the tests, and the value helpers the tests call directly.
  'slider/control/SliderControl.test.tsx': ['../utils/test-utils'],
  'slider/root/SliderRoot.test.tsx': ['../utils/test-utils'],
  'slider/thumb/SliderThumb.test.tsx': ['../utils/test-utils'],
  'slider/utils/getPushedThumbValues.test.ts': ['./getPushedThumbValues'],
  'slider/utils/getSliderValue.test.ts': ['./getSliderValue'],
  'slider/utils/resolveThumbCollision.test.ts': ['./resolveThumbCollision'],
  'slider/utils/roundValueToStep.test.ts': ['./roundValueToStep'],
  // The press-and-hold delays are constants of the mirror that the tests advance their timers by.
  'number-field/increment/NumberFieldIncrement.test.tsx': ['../utils/constants'],
  'number-field/root/useNumberFieldStepperButton.test.tsx': ['../utils/constants'],
  // Unit tests of the mirror's parsing, validation and viewport helpers, next to them.
  'number-field/utils/parse.test.ts': ['./parse'],
  'number-field/utils/validate.test.ts': ['./validate'],
  'number-field/utils/getViewportRect.test.ts': ['./getViewportRect'],
  // Renders the cursor in a hand-built scrub area context to force it shown.
  'number-field/scrub-area-cursor/NumberFieldScrubAreaCursor.test.tsx': [
    '../scrub-area/NumberFieldScrubAreaContext',
  ],
  // Tests the value helpers, which the mirror re-exports from core beside the parts.
  'otp-field/utils/otp.test.ts': ['./otp'],
  // The open and close delays are constants of the mirror that the tests advance their timers by.
  'tooltip/root/TooltipRoot.test.tsx': ['../utils/constants'],
  'tooltip/provider/TooltipProvider.test.tsx': ['../utils/constants'],
  'preview-card/root/PreviewCardRoot.test.tsx': ['../utils/constants'],
  'preview-card/root/PreviewCardRoot.detached-triggers.test.tsx': ['../utils/constants'],
  // Read the root's state and open changes through the mirror's root context, the store and the
  // nesting of a hand-built pair of stores; the three are internals of the mirror.
  'dialog/root/DialogRoot.test.tsx': [
    './DialogRootContext',
    '../store/DialogStore',
    './useDialogRoot',
  ],
  'alert-dialog/root/AlertDialogRoot.test.tsx': ['../../dialog/root/DialogRootContext'],
  // Read and patch the root's, the provider's and the dialog's contexts, which the runtime calls
  // through; the contexts are internals of the mirror.
  'drawer/popup/DrawerPopup.test.tsx': [
    '../../dialog/root/DialogRootContext',
    '../root/DrawerRootContext',
  ],
  'drawer/viewport/DrawerViewport.test.tsx': [
    '../../dialog/root/DialogRootContext',
    '../provider/DrawerProviderContext',
    '../root/DrawerRootContext',
  ],
  'drawer/swipe-area/DrawerSwipeArea.test.tsx': [
    '../../dialog/root/DialogRootContext',
    '../../dialog/store/DialogStore',
    '../provider/DrawerProviderContext',
    // Mocked so the swipe area sees a virtual click; the mirror file re-exports dom's module.
    '../../utils/popups/event',
  ],
  'drawer/root/DrawerRoot.test.tsx': ['../provider/DrawerProviderContext', './DrawerRootContext'],
  'drawer/provider/DrawerProvider.test.tsx': ['./DrawerProviderContext'],
  // The snap point hook and its helpers, which the mirror re-exports from core.
  'drawer/root/DrawerSnapPoints.test.tsx': ['./DrawerRootContext', './useDrawerSnapPoints'],
  'drawer/root/useDrawerSnapPoints.test.ts': ['./useDrawerSnapPoints'],
  'drawer/virtual-keyboard-provider/DrawerVirtualKeyboardProvider.test.tsx': [
    './DrawerVirtualKeyboardContext',
  ],
  // The tests' toast list and add button, an upstream helper the tests share.
  'toast/useToastManager.test.tsx': ['./useToastManager', './utils/test-utils'],
  'toast/createToastManager.test.tsx': ['./utils/test-utils'],
  'toast/viewport/ToastViewport.test.tsx': ['../utils/test-utils'],
  'toast/utils/useToastLabelPart.test.tsx': ['./test-utils'],
  'toast/close/ToastClose.test.tsx': ['../utils/test-utils'],
  'toast/action/ToastAction.test.tsx': ['../utils/test-utils'],
  // Also the swipe direction's data attribute, through the mirror's state mapping.
  'toast/root/ToastRoot.test.tsx': ['../utils/test-utils', './ToastRoot'],
  // Unit tests of the list's store and of the content check, and a read of the provider's state.
  'toast/store.test.ts': ['./store'],
  'toast/utils/isRenderableNode.test.ts': ['./isRenderableNode'],
  'toast/provider/ToastProvider.test.tsx': ['./ToastProviderContext'],
  // Read the root's store as a probe, and the missing-provider errors of the contexts the parts
  // provide; the root context is the instance's, adapted to the store's shape.
  'combobox/store.test.tsx': ['./root/ComboboxRootContext', './store'],
  'combobox/root/ComboboxRoot.test.tsx': ['./ComboboxRootContext'],
  'combobox/root/ComboboxRootContext.test.tsx': ['./ComboboxRootContext'],
  'combobox/item/ComboboxItem.test.tsx': ['../root/ComboboxRootContext'],
  'combobox/trigger/ComboboxTrigger.test.tsx': ['../root/ComboboxRootContext'],
  'combobox/item/ComboboxItemContext.test.tsx': ['./ComboboxItemContext'],
  'combobox/group/ComboboxGroupContext.test.tsx': ['./ComboboxGroupContext'],
  'combobox/positioner/ComboboxPositionerContext.test.tsx': ['./ComboboxPositionerContext'],
  'combobox/portal/ComboboxPortalContext.test.tsx': ['./ComboboxPortalContext'],
  // Unit tests of the filter and item helpers, and of the input press and chip helpers.
  'combobox/root/utils/useFilter.test.tsx': ['./useFilter'],
  'combobox/root/utils/index.test.ts': ['./index'],
  'combobox/utils/handleInputPress.test.ts': ['../store', './handleInputPress'],
  'combobox/utils/parts.test.ts': ['../store', './parts'],
  // The open delay the tests advance their timers by, and the root context's display name.
  'navigation-menu/root/NavigationMenuRoot.test.tsx': ['../utils/constants'],
  'navigation-menu/root/NavigationMenuRoot.webkit.test.tsx': ['../utils/constants'],
  'navigation-menu/root/NavigationMenuRootContext.test.ts': ['./NavigationMenuRootContext'],
}

const LISTED = new Set([...PRIMITIVE_COMPONENTS, ...UTILITY_ENTRIES])

const entries = createEntryResolver({
  upstream: UPSTREAM,
  source: SOURCE,
  components: LISTED,
  allowed: PRIMITIVE_TEST_IMPORTS,
})

function findMirror(path: string) {
  const candidates = [path, `${path}.ts`, `${path}.tsx`, `${path}/index.ts`, `${path}/index.tsx`]
  return candidates
    .map((file) => file.replace(UPSTREAM, SOURCE))
    .find((file) => statSync(file, { throwIfNoEntry: false })?.isFile())
}

/** The mirror file of an import `PRIMITIVE_TEST_IMPORTS` records for an upstream test. */
function recordedMirror(source: string, importer: string) {
  const file = importer.split('?')[0]
  if (!PRIMITIVE_TEST_IMPORTS[relative(UPSTREAM, file)]?.includes(source)) return undefined
  return findMirror(resolve(dirname(file), source))
}

function isUnlistedTest(importer: string) {
  const file = importer.split('?')[0]
  return (
    file.startsWith(UPSTREAM) &&
    /\.test\.tsx?$/.test(file) &&
    !LISTED.has(relative(UPSTREAM, file).split('/')[0])
  )
}

// Upstream's tests reach this package through the public entries (`PRIMITIVE_COMPONENTS`) and the
// imports `PRIMITIVE_TEST_IMPORTS` records; any other upstream module is upstream's own file.
const redirectToMirror = {
  name: 'redirect-to-mirror',
  enforce: 'pre' as const,
  resolveId(
    this: { resolve: (source: string, importer: string, options: object) => Promise<unknown> },
    source: string,
    importer: string | undefined,
  ) {
    let path: string | undefined
    // A test outside the listed components (`internals/composite`) runs upstream's own files, so
    // its imports of a listed component stay upstream's too and share their contexts.
    if (importer && isUnlistedTest(importer)) return undefined
    if (source.startsWith('.') && importer?.startsWith(UPSTREAM)) {
      const entry = entries.relative(source, importer)
      if (entry) return entry
      const mirror = recordedMirror(source, importer)
      // A mirror file that only re-exports a core or dom module is that module, so a test's
      // `vi.mock` of it reaches what the runtime imports (Drawer's `isVirtualClick`).
      const target =
        mirror && /^export \* from '(@hamur\/[^']+)';?\n?$/.exec(readFileSync(mirror, 'utf8'))
      if (target) return this.resolve(target[1], mirror, { skipSelf: true })
      if (mirror) return mirror
    }
    if (source.startsWith(UPSTREAM)) {
      // The shared `@base-ui/react` alias runs first and hands over an absolute path.
      path = source
    } else if (source.startsWith('@base-ui/react/')) {
      path = resolve(UPSTREAM, source.slice('@base-ui/react/'.length))
    } else if (source.startsWith('.') && importer?.startsWith(UPSTREAM)) {
      path = resolve(dirname(importer), source)
    }
    if (path === FILTER_DROPDOWN_HELPER) return FILTER_DROPDOWN_BRIDGE
    return path?.startsWith(UPSTREAM) ? entries.entryForPath(path) : undefined
  },
}

// Runs the upstream @base-ui/react tests, unchanged, against this package.
export default mergeConfig(
  sharedConfig,
  defineProject({
    root: resolve(DIR, '../../tests/ui-upstream/react'),
    // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache, so parallel runs cannot share one.
    cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
    plugins: [portalRemoved(), redirectToMirror],
    // The neutral layer's own tests sit outside `tests/ui-upstream/react`, which owns this import.
    resolve: {
      alias: {
        '#controls': resolve(DIR, 'src'),
        '#test-act': 'react',
        '#test-utils': resolve(DIR, '../../tests/ui-upstream/react/test/index.ts'),
      },
    },
    define: { 'process.env.NODE_ENV': JSON.stringify('test') },
    test: {
      name: 'react-next-upstream',
      // One jsdom per worker instead of one per test file: about half the CPU of a jsdom run.
      pool: sharedConfig.test?.browser ? undefined : 'vmThreads',
      include: COMPONENTS.flatMap((name) => [
        `src/${name}/**/*.test.{ts,tsx}`,
        // Components upstream does not have keep their tests in the neutral layer.
        resolve(DIR, `../../tests/ui/src/${name}/**/*.test.tsx`),
      ]),
      // The retired tests, and in the browser the upstream tests that race the browser themselves
      // (BN-364), as in the neutral runs, and the ones only React's act warnings make racy.
      testNamePattern: skipPattern([
        ...RETIRED,
        ...(process.env.VITEST_ENV ? [...UPSTREAM_BROWSER_RACES, ...UPSTREAM_ACT_RACES] : []),
      ]),
    },
  }),
)
