/**
 * Verifies the showcase (apps/ui-showcase, a Hamur app): every example of every framework renders
 * on its own page, `/<framework>/<Example>`, interacts, and logs no console errors.
 * The check builds the showcase with `hamur build --preset bun` and serves it with `hamur preview`
 * on a free port, and stops it when it ends; `--url` uses a server that already runs.
 *   bun scripts/ui/showcase-check.ts [--url http://127.0.0.1:5198] [--only Slider,Tabs]
 *     [--frameworks solid,vue] [--viewports desktop] [--changed <ref>]
 *
 * `--changed <ref>` checks only the examples a change since `ref` can affect (`showcase-select.ts`).
 *
 * `--ssr` also holds the examples to what server rendering promises: the build logs no warning
 * while it prerenders the pages, the browser hydrates each page with no hydration warning or
 * console error, and the client did not replace the elements the server rendered (the example was
 * hydrated, not rendered again), in each of the six libraries.
 *   bun scripts/ui/showcase-check.ts --ssr [--only Dialog] [--frameworks solid] [--viewports desktop]
 *
 * `--docs` checks the docs site instead (`scripts/ui/showcase-docs-check.ts`), `apps/ui`
 * built with `hamur build --preset bun` and served with `hamur preview` the same way (or at `--url`):
 * the shell and each page at 1440 dark in full and at 390 light for layout and axe-core, counts
 * against `scripts/ui/reports/docs`, the status card against `scripts/ui/reports/`, no release date
 * and Tab reach. `--all` adds 1024 and the other theme at every width. `--only` takes ids there.
 *   bun scripts/ui/showcase-check.ts --docs [--only dialog] [--shots <dir>] [--url http://127.0.0.1:5200]
 * `--docs --compare` checks the docs site's Compare pages (`/compare/<id>`, each component with a
 * popup) at 1440 and 390 in both themes: the tiles in rows, axe, and every tile opened and
 * closed with Sync on and off against the events rows and the rendered popups.
 *   bun scripts/ui/showcase-check.ts --docs --compare [--only dialog] [--shots <dir>]
 * `--docs --popups` opens every popup demo in the docs pages' preview and checks each popup is in
 * the viewport and next to its trigger
 * (`scripts/ui/showcase-popups-check.ts`); every `--docs` run does this in Chromium too.
 *   bun scripts/ui/showcase-check.ts --docs --popups [--only select] [--frameworks vue]
 *     [--browser chromium|webkit|all]
 */
import { withTypescript6 } from './lib/sources'
import { chromium, type Locator, type Page } from '@playwright/test'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { AsyncLocalStorage } from 'node:async_hooks'
import { availableParallelism } from 'node:os'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { acquire, priorityOf, yieldIfWanted } from './lib/lock.ts'
import { selectionSince } from './showcase-select.ts'

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? fallback : process.argv[i + 1]
}
// `--url`: a server that already runs, else the check builds and serves the app itself.
let base = arg('url', '')
const shots = arg('shots', '')
// `--only`: just these components (the navigation, home and compare checks still run).
const only = arg('only', '').split(',').filter(Boolean)
// `--frameworks`: just these frameworks' examples (the navigation, home and compare checks still run).
const onlyFrameworks = arg('frameworks', '').split(',').filter(Boolean)
// `--viewports`: just these (`desktop`, `mobile`); both by default.
const onlyViewports = arg('viewports', '').split(',').filter(Boolean)
const ssr = process.argv.includes('--ssr')
/** The framework of the example being checked: the html column's elements differ in structure, never in what they promise. */
const htmlScope = new AsyncLocalStorage<boolean>()
const isHtml = () => htmlScope.getStore() === true
/** A calendar's Heading: web renders `<hamur-…-heading role="heading" aria-level="2">`, the others an `<h2>`. */
const HEADING = 'h2, [role=heading][aria-level="2"]'
const ROOT = resolve(import.meta.dirname, '../..')
process.env.NODE_OPTIONS = withTypescript6()
const frameworks = [
  ['react', 'tsx'],
  ['vue', 'vue'],
  ['svelte', 'svelte'],
  ['angular', 'ts'],
  ['solid', 'tsx'],
  ['html', 'html'],
] as const
const components = [
  'Switch',
  'SwitchForm',
  'SwitchAction',
  'Field',
  'FieldAsyncValidation',
  'Form',
  'FormAction',
  'FormZod',
  'Dialog',
  'DialogNested',
  'DialogFocusManagement',
  'DialogOutsideScroll',
  'DialogInsideScroll',
  'DialogUncontained',
  'DialogDetachedTriggersSimple',
  'DialogDetachedTriggersControlled',
  'DialogOpenFromMenu',
  'Menu',
  'FilterableMenu',
  'MenuOpenOnHover',
  'MenuCheckboxItems',
  'MenuRadioItems',
  'MenuGroupLabels',
  'MenuSubmenu',
  'MenuDetachedTriggersSimple',
  'MenuDetachedTriggersControlled',
  'MenuArrow',
  'MenuDetachedTriggersFull',
  'MenuFilter',
  'ContextMenu',
  'ContextMenuSubmenu',
  'Menubar',
  'MenubarCheckboxItems',
  'AlertDialog',
  'AlertDialogDetachedTriggersSimple',
  'AlertDialogDetachedTriggersControlled',
  'AlertDialogOpenFromMenu',
  'Popover',
  'PopoverOpenOnHover',
  'PopoverToggletip',
  'PopoverDetachedTriggersSimple',
  'PopoverDetachedTriggersControlled',
  'PopoverDetachedTriggersFull',
  'Tooltip',
  'TooltipDetachedTriggersSimple',
  'TooltipDetachedTriggersControlled',
  'TooltipDetachedTriggersFull',
  'Separator',
  'SeparatorLabelled',
  'Button',
  'ButtonLoading',
  'Clipboard',
  'ClipboardLink',
  'ClipboardGenerated',
  'Input',
  'InputStates',
  'Toggle',
  'ToggleControlled',
  'ToggleAction',
  'Avatar',
  'AvatarGroup',
  'QRCode',
  'QRCodeLogo',
  'QRCodeDownload',
  'QRCodeOverflow',
  'AgentAvatar',
  'AgentAvatarStates',
  'AgentAvatarCustom',
  'Timer',
  'TimerStopwatch',
  'TimerTarget',
  'TimerExtend',
  'Marquee',
  'MarqueeVertical',
  'MarqueeReverse',
  'MarqueeOverflow',
  'MarqueeLoop',
  'Scheduler',
  'SchedulerDrag',
  'SchedulerMonth',
  'SchedulerAgenda',
  'SchedulerUnavailable',
  'Progress',
  'ProgressUpload',
  'Meter',
  'MeterFormat',
  'MeterGroup',
  'MeterGroupOverflow',
  'ProgressGroup',
  'ProgressGroupIndeterminate',
  'Collapsible',
  'CollapsibleControlled',
  'CollapsibleHiddenUntilFound',
  'Checkbox',
  'CheckboxIndeterminate',
  'CheckboxForm',
  'CheckboxGroup',
  'CheckboxGroupParent',
  'CheckboxGroupNested',
  'Radio',
  'RadioGroup',
  'RadioGroupCards',
  'RadioGroupForm',
  'ToggleGroup',
  'ToggleGroupMultiple',
  'SegmentGroup',
  'SegmentGroupVertical',
  'SegmentGroupDisabled',
  'SegmentGroupControlled',
  'SegmentGroupForm',
  'NumberField',
  'NumberFieldFormat',
  'NumberFieldSteps',
  'Slider',
  'SliderRangeSlider',
  'SliderRangeSliderHistogram',
  'SliderSteps',
  'SliderMarks',
  'SliderEdgeAlignment',
  'SliderVertical',
  'AngleSlider',
  'AngleSliderControlled',
  'AngleSliderForm',
  'OTPField',
  'OTPFieldAlphanumeric',
  'OTPFieldGrouped',
  'OTPFieldCustomSanitize',
  'OTPFieldPassword',
  'MaskedInput',
  'MaskedInputCard',
  'MaskedInputExpiry',
  'MaskedInputCode',
  'MaskedInputFormatOnBlur',
  'MaskedInputControlled',
  'MaskedInputForm',
  'CurrencyInput',
  'CurrencyInputTransfer',
  'CurrencyInputLocale',
  'CurrencyInputOutside',
  'CurrencyInputAccounting',
  'CurrencyInputFixedDecimal',
  'CurrencyInputValidation',
  'CurrencyInputForm',
  'TextareaAutosize',
  'TextareaAutosizeControlled',
  'TextareaAutosizeChat',
  'TextareaAutosizeActions',
  'TextareaAutosizeForm',
  'Accordion',
  'AccordionMultiple',
  'AccordionHiddenUntilFound',
  'Tabs',
  'TabsAnimatedPanels',
  'Toolbar',
  'ToolbarVertical',
  'ToolbarMenu',
  'ScrollArea',
  'ScrollAreaBoth',
  'ScrollAreaScrollFade',
  'PreviewCard',
  'PreviewCardDetachedTriggersSimple',
  'PreviewCardDetachedTriggersControlled',
  'PreviewCardDetachedTriggersFull',
  'Drawer',
  'DrawerPosition',
  'DrawerNested',
  'DrawerSnapPoints',
  'DrawerVirtualKeyboardAware',
  'DrawerIndentProvider',
  'DrawerNonModal',
  'DrawerSwipeArea',
  'Toast',
  'ToastAnchored',
  'ToastPosition',
  'ToastUndo',
  'ToastPromise',
  'ToastCustom',
  'ToastDeduplicate',
  'ToastVaryingHeights',
  'NavigationMenu',
  'NavigationMenuNested',
  'NavigationMenuNestedInline',
  'Select',
  'SelectGrouped',
  'SelectMultiple',
  'SelectObjectValues',
  'Listbox',
  'ListboxMultiple',
  'ListboxGrouped',
  'ListboxControlled',
  'ListboxHorizontal',
  'ListboxDisabled',
  'ListboxReadOnly',
  'ListboxDisallowEmpty',
  'ListboxEmpty',
  'ListboxForm',
  'ListboxObjectValues',
  'ListboxHighlight',
  'ListboxVirtualized',
  'TransferList',
  'TransferListFilter',
  'TransferListReorder',
  'TransferListControlled',
  'TransferListForm',
  'SortableList',
  'SortableListItemDrag',
  'SortableListHorizontal',
  'SortableListGrid',
  'SortableListMoveButtons',
  'SortableListLocked',
  'SortableListControlled',
  'SortableListForm',
  'InfiniteScroll',
  'InfiniteScrollManual',
  'InfiniteScrollStart',
  'InfiniteScrollVirtualized',
  'InfiniteScrollEnd',
  'OverflowList',
  'OverflowListStart',
  'OverflowListPriority',
  'OverflowListMax',
  'OverflowListToolbar',
  'VisuallyHidden',
  'VisuallyHiddenCaption',
  'VisuallyHiddenLabel',
  'SkipNavLink',
  'SkipNavLinkSticky',
  'LiveAnnouncer',
  'LiveAnnouncerDialog',
  'Hotkeys',
  'HotkeysSetting',
  'Presence',
  'PresenceKeepMounted',
  'Popconfirm',
  'PopconfirmAsync',
  'Spotlight',
  'SpotlightActions',
  'SpotlightAsync',
  'JsonTreeView',
  'JsonTreeViewToolbar',
  'JsonTreeViewSearch',
  'JsonTreeViewControlled',
  'JsonTreeViewLarge',
  'JsonTreeViewVirtualized',
  'JsonTreeViewTypes',
  'Calendar',
  'CalendarLimits',
  'CalendarMultiple',
  'CalendarTwoMonths',
  'CalendarForm',
  'CalendarLocale',
  'CalendarControlledMonth',
  'RangeCalendar',
  'RangeCalendarTwoMonths',
  'RangeCalendarUnavailable',
  'WeekCalendar',
  'WeekCalendarIso',
  'WeekCalendarLimits',
  'WeekCalendarForm',
  'DateField',
  'DateFieldBirthday',
  'DateFieldLimits',
  'DateFieldLocale',
  'DateFieldForm',
  'DateFieldAutoAdvanceOff',
  'TimeField',
  'TimeField24hSeconds',
  'DurationField',
  'DurationFieldUnits',
  'DurationFieldForm',
  'TimePicker',
  'TimePickerColumns',
  'TimeRangePicker',
  'TimeRangePickerLimits',
  'DateTimeField',
  'DateTimeFieldForm',
  'DateTimeField24hSeconds',
  'DatePicker',
  'DatePickerLimits',
  'DatePickerForm',
  'DateRangePicker',
  'DateRangePickerPresets',
  'DateRangePickerTwoMonths',
  'MonthCalendar',
  'MonthCalendarMultiple',
  'MonthCalendarLimits',
  'MonthRangeCalendar',
  'MonthRangeCalendarLimits',
  'YearCalendar',
  'YearCalendarMultiple',
  'YearRangeCalendar',
  'YearRangeCalendarControlled',
  'MonthField',
  'MonthFieldForm',
  'YearField',
  'YearFieldLimits',
  'MonthPicker',
  'MonthPickerLimits',
  'MonthRangePicker',
  'MonthRangePickerLimits',
  'YearPicker',
  'YearPickerPages',
  'YearRangePicker',
  'YearRangePickerLimits',
  'CalendarViews',
  'DatePickerViews',
  'CalendarMonthSelect',
  'WeekPicker',
  'WeekPickerForm',
  'Pagination',
  'PaginationButtons',
  'PaginationCompact',
  'PaginationPageSize',
  'PaginationRoving',
  'PaginationUnknownTotal',
  'Rating',
  'RatingHalf',
  'RatingForm',
  'RatingReadOnly',
  'RatingCustom',
  'RatingDisplay',
  'RatingDisplayHalves',
  'DirectionProvider',
  'FileUpload',
  'FileUploadImages',
  'FileUploadForm',
  'FileUploadCompact',
  'ColorPicker',
  'ColorPickerInline',
  'ColorPickerOklch',
  'ColorPickerWheel',
  'ColorPickerChannels',
  'ColorPickerForm',
  'ColorSwatch',
  'ColorSwatchLabels',
  'ColorSwatchPicker',
  'ColorSwatchPickerForm',
  'ColorSwatchPickerGrid',
  'Tree',
  'TreeCheckbox',
  'TreeLazy',
  'TreeMove',
  'TreeVirtualized',
  'TreeSelect',
  'TreeSelectFilter',
  'TreeSelectForm',
  'EmojiPicker',
  'EmojiPickerPopover',
  'GridList',
  'GridListMultiple',
  'GridListLayout',
  'GridListMove',
  'GridListVirtualized',
  'DataTable',
  'DataTableSelection',
  'DataTableGrid',
  'DataTablePagination',
  'DataTableVirtualized',
  'Treegrid',
  'TreegridControlled',
  'Stepper',
  'StepperTabs',
  'StepperForm',
  'StepperVertical',
  'TagsInput',
  'TagsInputForm',
  'TagsInputEditable',
  'TagsInputSuggestions',
  'TagGroup',
  'TagGroupFilters',
  'Tour',
  'TourCentered',
  'TourControlled',
  'TourLateTarget',
  'FloatingPanel',
  'FloatingPanelMove',
  'MediaPlayer',
  'MediaPlayerAudio',
  'Editable',
  'EditableMultiline',
  'EditableTriggers',
  'EditableForm',
  'SearchField',
  'SearchFieldFilter',
  'SearchFieldControlled',
  'SearchFieldForm',
  'Cascader',
  'CascaderMultiple',
  'CascaderSearch',
  'CascaderLazy',
  'ImageCompare',
  'ImageCompareVertical',
  'ImageCompareControlled',
  'PhoneInput',
  'PhoneInputForm',
  'PhoneInputCountries',
  'PaymentCard',
  'PaymentCardAutoAdvance',
  'PaymentCardForm',
  'AnnouncementBanner',
  'AnnouncementBannerOutage',
  'AnnouncementBannerArrival',
  'BottomNavigation',
  'Sticky',
  'StickyStacked',
  'StickySidebar',
  'StickyReveal',
  'StickySmall',
  'StickyBackToTop',
  'StickyBackToTopButton',
  'TableOfContents',
  'TableOfContentsScroller',
  'TableOfContentsCompact',
  'TableOfContentsHash',
  'ColorMode',
  'ColorModeSegment',
  'ColorModeToggle',
  'Header',
  'HeaderCode',
  'HeaderCompact',
  'HeaderPhone',
  'HeaderSmall',
  'SectionNav',
  'SectionNavMore',
  'SectionNavScroll',
  'LoadingOverlay',
  'LoadingOverlayRefresh',
  'LoadingOverlayProgress',
  'RollingNumber',
  'RollingNumberFormat',
  'RollingNumberLive',
  'CameraCapture',
  'CameraCaptureAvatar',
  'CameraCaptureDocument',
  'CameraCaptureScan',
  'CameraCaptureDialog',
  'Stories',
  'StoriesVideo',
  'StoriesDialog',
  'StoriesControlled',
  'ZoomableView',
  'ZoomableViewControlled',
  'ZoomableViewDiagram',
  'BottomNavigationRouter',
  'BottomNavigationMore',
  'BottomNavigationFloating',
  'BottomNavigationChat',
  'DrillDownMenu',
  'DrillDownMenuDrawer',
  'DrillDownMenuResponsive',
  'Log',
  'LogChat',
  'LogSearch',
  'LogGroups',
  'MessageThread',
  'MessageThreadBranches',
  'MessageThreadHistory',
  'LinkCard',
  'LinkCardTable',
  'LinkCardRouter',
  'SwipeActions',
  'SwipeActionsGridList',
  'SwipeActionsControlled',
  'AnimatedImage',
  'AnimatedImageStill',
  'AnimatedImageControlled',
  'ListDetail',
  'ListDetailRouter',
  'ListDetailSplitter',
  'TruncatedText',
  'TruncatedTextTable',
  'TruncatedTextPopover',
  'ImageCropper',
  'ImageCropperAvatar',
  'ImageCropperControlled',
  'ImageCropperForm',
  'SignaturePad',
  'SignaturePadForm',
  'SignaturePadDrawOrType',
  'SignaturePadExport',
  'Composite',
  'CompositeListbox',
  'CompositeGrid',
  'CompositeControlled',
  'Virtualizer',
  'VirtualizerListbox',
  'VirtualizerDataTable',
  'VirtualizerChat',
  'VirtualizerScrollToIndex',
  'FocusTrap',
  'FocusTrapInline',
  'FocusTrapInside',
  'FocusTrapNested',
  'Carousel',
  'CarouselMultiple',
  'CarouselAutoplay',
  'CarouselThumbnails',
  'CarouselVertical',
  'CarouselLoop',
  'CarouselControlled',
  'CarouselCards',
  'Lightbox',
  'LightboxVideo',
  'LightboxControlled',
  'CalendarHeatmap',
  'CalendarHeatmapRange',
  'CalendarHeatmapControlled',
  'PromptInput',
  'PromptInputAttachments',
  'Splitter',
  'Sidebar',
  'SidebarRight',
  'SidebarPersisted',
  'SidebarRailTooltips',
  'SplitterVertical',
  'SplitterThree',
  'SplitterCollapsible',
  'SplitterNested',
  'SplitterPixel',
  'SplitterControlled',
  'SplitterPersist',
  'Breadcrumb',
  'BreadcrumbCollapsed',
  'BreadcrumbCustomSeparator',
  'BreadcrumbRouter',
  'PasswordInput',
  'PasswordInputControlled',
  'PasswordInputNewPassword',
  'Combobox',
  'ComboboxMultiple',
  'ComboboxGrouped',
  'ComboboxCreateItems',
  'ComboboxInputInsidePopup',
  'ComboboxAsyncSingle',
  'ComboboxAsyncMultiple',
  'ComboboxVirtualized',
  'Autocomplete',
  'AutocompleteAutoHighlight',
  'AutocompleteInline',
  'AutocompleteLimit',
  'AutocompleteGrouped',
  'AutocompleteAsync',
  'AutocompleteFuzzyMatching',
  'AutocompleteVirtualized',
  'MentionInput',
  'MentionInputTriggers',
  'TokenField',
  'TokenFieldForm',
  'TokenFieldTokenize',
]
/** Waits until the nth range input in the example reports `aria-valuenow` = `want`. */
async function rangeValue(page: Page, nth: number, want: string) {
  await page
    .waitForFunction(
      ([i, w]) =>
        document.querySelectorAll('.host input[type=range]')[i]?.getAttribute('aria-valuenow') ===
        w,
      [nth, want] as const,
      { timeout: 3000 },
    )
    .catch(async () => {
      const got = await page
        .locator('.host input[type=range]')
        .nth(nth)
        .getAttribute('aria-valuenow')
      throw new Error(`thumb ${nth} is at ${got}, expected ${want}`)
    })
}

/**
 * Waits until the open popup points at the element with this id: its arrow is centered on it (the
 * popup itself may shift away from the viewport's edge) and the element has `data-popup-open`.
 */
function popupCenteredOn(page: Page, popup: string, id: string) {
  return page.waitForFunction(
    ([selector, triggerId]) => {
      const trigger = document.getElementById(triggerId)
      const t = trigger?.getBoundingClientRect()
      const a = document.querySelector(`${selector} .arrow`)?.getBoundingClientRect()
      return (
        !!t &&
        !!a &&
        trigger!.hasAttribute('data-popup-open') &&
        Math.abs(t.left + t.width / 2 - (a.left + a.width / 2)) < 2
      )
    },
    [popup, id] as const,
    { timeout: 3000 },
  )
}

/** Waits until the popup at `selector` has entered and its transitions are over. */
async function settled(page: Page, selector: string) {
  await page.waitForFunction(
    (s) => {
      const el = document.querySelector(s)
      return !!el && !el.hasAttribute('data-starting-style') && el.getAnimations().length === 0
    },
    selector,
    { timeout: 3000 },
  )
}

/**
 * Runs `act` while recording 40 animation frames of the NavigationMenu popup, then fails
 * if the popup changed side, its positioner collapsed or moved more than once (one move: another
 * trigger), or the page or any scroll container scrolled. A positioner its CSS does not size
 * collapses once the popup is pinned to its far edge (side `top`), then fits below, then does not:
 * the side flips every frame and keyboard focus scrolls the page to whichever side is drawn.
 */
async function navStaysPlaced(
  page: Page,
  step: string,
  act: () => Promise<void>,
  entering = false,
) {
  await page.evaluate(() => {
    const frames: {
      side: string
      pos: number[]
      opacity: number
      width: number
      scroll: string
    }[] = []
    const w = window as any
    w.navCheckFrames = frames
    w.navCheckDone = new Promise<void>((done) => {
      const tick = () => {
        const popup = document.querySelector('.nav-popup')
        const positioner = popup?.parentElement
        const scrolled = [...document.querySelectorAll('*')]
          .filter((el) => el.scrollTop || el.scrollLeft)
          .map((el) => `${el.tagName}:${el.scrollLeft},${el.scrollTop}`)
        if (popup && positioner) {
          const r = positioner.getBoundingClientRect()
          frames.push({
            side: popup.getAttribute('data-side') ?? '',
            pos: [r.x, r.y, r.width, r.height].map(Math.round),
            opacity: Number(getComputedStyle(popup).opacity),
            width: Math.round(popup.getBoundingClientRect().width),
            scroll: `${window.scrollX},${window.scrollY} ${scrolled.join(' ')}`,
          })
        } else
          frames.push({
            side: '',
            pos: [],
            opacity: 0,
            width: 0,
            scroll: `${window.scrollX},${window.scrollY} ${scrolled.join(' ')}`,
          })
        if (frames.length < 40) requestAnimationFrame(tick)
        else done()
      }
      requestAnimationFrame(tick)
    })
  })
  await act()
  await page.evaluate(() => (window as any).navCheckDone)
  const frames = (await page.evaluate(() => (window as any).navCheckFrames)) as {
    side: string
    pos: number[]
    opacity: number
    width: number
    scroll: string
  }[]
  const shown = frames.filter((f) => f.side)
  if (shown.length < 10) throw new Error(`${step}: the popup showed in ${shown.length} frames`)
  const sides = shown.map((f) => f.side).filter((s, i, all) => i === 0 || s !== all[i - 1])
  if (sides.length > 1)
    throw new Error(
      `${step}: the popup changed side ${sides.length - 1} times in 40 frames (${sides.slice(0, 6).join(' > ')}; ${shown
        .slice(0, 12)
        .map((f) => `${f.side} ${f.pos.join(',')}`)
        .join(' | ')})`,
    )
  const collapsed = shown.findIndex((f) => f.pos[2] === 0 || f.pos[3] === 0)
  if (collapsed !== -1)
    throw new Error(`${step}: the positioner collapsed to 0 in frame ${collapsed}`)
  const moves = shown.filter(
    (f, i) => i > 0 && f.pos.slice(0, 2).some((n, k) => Math.abs(n - shown[i - 1].pos[k]) > 1),
  ).length
  if (moves > 1) throw new Error(`${step}: the positioner moved in ${moves} frames`)
  const scrolls = new Set(frames.map((f) => f.scroll))
  if (scrolls.size > 1) throw new Error(`${step}: the page scrolled (${[...scrolls].join(' > ')})`)
  if (entering) {
    // The example fades and scales the popup in: some frame is part way, and the first frame
    // already has the open size (the scale aside), not the empty popup's.
    if (!shown.some((f) => f.opacity > 0.05 && f.opacity < 0.95))
      throw new Error(
        `${step}: the popup appeared without its enter transition (opacity ${shown
          .slice(0, 8)
          .map((f) => f.opacity.toFixed(2))
          .join(' > ')})`,
      )
    const last = shown.at(-1)!.width
    if (shown[0].width < last * 0.9)
      throw new Error(`${step}: the popup opened ${shown[0].width}px wide and grew to ${last}px`)
  }
}

/** Drags from `selector` (its middle, at most `from` px down) in 8 steps of (dx, dy), 16 ms apart. */
async function swipe(page: Page, selector: string, dx: number, dy: number, from = 40) {
  const box = (await page.locator(selector).first().boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + Math.min(box.height / 2, from)
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(x + i * dx, y + i * dy)
    await page.waitForTimeout(16)
  }
  await page.mouse.up()
}
/** Waits until the OTP slots of the example hold `want`, in order. */
const otpSlotsAre = (page: Page, want: string) =>
  page
    .waitForFunction(
      (w) =>
        [...document.querySelectorAll<HTMLInputElement>('.host input.otp-input')]
          .map((el) => el.value)
          .join('') === w,
      want,
      { timeout: 3000 },
    )
    .catch(async () => {
      const shown = await page
        .locator('.host input.otp-input')
        .evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value).join(''))
      throw new Error(`the slots never held "${want}" (they hold "${shown}")`)
    })

/** Waits until the Select example's value reads `text`. */
const selectValueIs = (page: Page, text: string) =>
  page
    .waitForFunction(
      // Spaces between a rendered value's elements differ by framework.
      (t) =>
        document.querySelector('.host .select-value')?.textContent?.replace(/\s+/g, '') ===
        t.replace(/\s+/g, ''),
      text,
      { timeout: 3000 },
    )
    .catch(async () => {
      const shown = await page.evaluate(
        () => document.querySelector('.host .select-value')?.textContent,
      )
      throw new Error(`the value never became "${text}" (it shows "${shown}")`)
    })
/** Waits for the Select trigger's aria-expanded (its list stays mounted after it closes). */
const selectExpanded = (page: Page, state: 'true' | 'false', step: string) =>
  page
    .waitForFunction(
      (s) => document.querySelector('.host .select')?.getAttribute('aria-expanded') === s,
      state,
      { timeout: 3000 },
    )
    .catch(() => {
      throw new Error(`${step}: aria-expanded never became ${state}`)
    })

// Listbox: an option by its exact text (Apple, not Pineapple), and waits on its ARIA state.
const listboxOption = (list: ReturnType<Page['locator']>, text: string, attribute = '') =>
  list.locator(`[role=option]${attribute}`).filter({
    has: list.page().locator('.listbox-item-text, :scope.listbox-chip > *', {
      hasText: new RegExp(`^\\s*${text}(\\s|$)`),
    }),
  })
const reachOption = (
  list: ReturnType<Page['locator']>,
  text: string,
  attribute: string,
  state: string,
  error: string,
) =>
  listboxOption(list, text, `[${attribute}="${state}"]`)
    .waitFor({ timeout: 3000 })
    .catch(() => {
      throw new Error(error)
    })
const listboxBy = (page: Page, labelId: string) =>
  page.locator(`.host [role=listbox][aria-labelledby="${labelId}"]`)
const readoutShows = (page: Page, text: string, step: string) =>
  page
    .locator('.host .muted', { hasText: text })
    .first()
    .waitFor({ timeout: 3000 })
    .catch(async () => {
      const shown = await page.locator('.host .muted').allTextContents()
      throw new Error(
        `${step}: the readout does not show "${text}", it shows "${shown.join(' | ')}"`,
      )
    })
const focusedOptionIs = (
  page: Page,
  text: string,
  step: string,
  textClass = '.listbox-item-text',
) =>
  page
    .waitForFunction(
      ([want, cls]) =>
        document.activeElement?.getAttribute('role') === 'option' &&
        (cls
          ? document.activeElement.querySelector(cls)?.textContent
          : document.activeElement.textContent
        )?.trim() === want,
      [text, textClass] as const,
      { timeout: 3000 },
    )
    .catch(() => {
      throw new Error(`${step} did not move focus to ${text}`)
    })

// Calendar: the focus holder of a date is its gridcell; a hidden duplicate that another visible
// month shows is skipped.
const calendarCell = (page: Page, date: string) =>
  page.locator(`.host [role=gridcell][data-value="${date}"]:not([aria-hidden])`)
const cellAttribute = (
  page: Page,
  date: string,
  attribute: string,
  want: string | null,
  step: string,
) =>
  page
    .waitForFunction(
      ([d, a, w]) => {
        const cell = document.querySelector(
          `.host [role=gridcell][data-value="${d}"]:not([aria-hidden])`,
        )
        return !!cell && cell.getAttribute(a!) === w
      },
      [date, attribute, want] as const,
      { timeout: 3000 },
    )
    .catch(() => {
      throw new Error(`${step}: ${date} does not have ${attribute}=${want}`)
    })
const focusedDateIs = (page: Page, date: string, step: string) =>
  page
    .waitForFunction(
      (d) =>
        document.activeElement?.getAttribute('role') === 'gridcell' &&
        document.activeElement.getAttribute('data-value') === d,
      date,
      { timeout: 3000 },
    )
    .catch(async () => {
      const got = await page.evaluate(() => document.activeElement?.getAttribute('data-value'))
      throw new Error(`${step} focused ${got ?? 'no cell'}, expected ${date}`)
    })
const headingsAre = (page: Page, want: string[], step: string) =>
  page
    .waitForFunction(
      (w) =>
        JSON.stringify(
          [...document.querySelectorAll('.host .calendar-heading')].map((h) =>
            h.textContent?.replace(/\s+/g, ' ').trim(),
          ),
        ) === JSON.stringify(w),
      want,
      { timeout: 3000 },
    )
    .catch(async () => {
      const got = await page.locator('.host .calendar-heading').allTextContents()
      throw new Error(`${step}: the headings read ${got.join(', ')}, expected ${want.join(', ')}`)
    })
/** The first column header's name, against the locale's long name of `weekday` (0 is Sunday). */
const firstWeekdayIs = (page: Page, locale: string, weekday: number, step: string) =>
  page
    .waitForFunction(
      ([l, w]) => {
        const want = new Intl.DateTimeFormat(l as string, { weekday: 'long', timeZone: 'UTC' })
          // 2026-11-01 is a Sunday.
          .format(Date.UTC(2026, 10, 1 + (w as number)))
        return (
          document.querySelector('.host .calendar-weekday')?.getAttribute('aria-label') === want
        )
      },
      [locale, weekday] as const,
      { timeout: 3000 },
    )
    .catch(async () => {
      const got = await page.locator('.host .calendar-weekday').first().getAttribute('aria-label')
      throw new Error(
        `${step}: the week starts on ${got}, expected weekday ${weekday} in ${locale}`,
      )
    })
type CalendarNavName =
  | 'Previous month'
  | 'Next month'
  | 'Previous year'
  | 'Next year'
  | 'Previous years'
  | 'Next years'
const calendarNav = (page: Page, which: CalendarNavName) =>
  page.locator(`.host button[aria-label="${which}"]`)
/** The accessible name a ViewTrigger or Trigger carries, its spaces normalized. */
const ariaLabelOf = async (locator: ReturnType<Page['locator']>) =>
  ((await locator.getAttribute('aria-label')) ?? '').replace(/\s+/g, ' ').trim()
const labelIs = (locator: ReturnType<Page['locator']>, want: string, step: string, page: Page) =>
  until(
    page,
    () => ariaLabelOf(locator),
    want,
    (got) => `${step}: the name is "${got}", expected "${want}"`,
  )
/** The root's `data-view`: `day`, `month` or `year`. */
const viewIs = (page: Page, root: string, want: string, step: string) =>
  until(
    page,
    () => page.locator(root).first().getAttribute('data-view'),
    want,
    (got) => `${step}: the view is ${got}, expected ${want}`,
  )

// DateField, TimeField and DateTimeField. The page callbacks see a segment through `SegmentNode`
// (the scripts are type-checked without the DOM library); a wait polls from here.
interface SegmentNode {
  tagName: string
  value?: string
  textContent: string | null
  getAttribute(name: string): string | null
  getBoundingClientRect(): { width: number; height: number }
}
const fieldRoot = (page: Page, field = 0) => page.locator('.host .date-field').nth(field)
/** The nth field's editable segment of `type` (an input with that `data-type`). */
const fieldSegment = (page: Page, type: string, field = 0) =>
  fieldRoot(page, field).locator(`input[data-type="${type}"]`)
/** Every segment of the nth field in DOM order, literals included. */
const segmentsOf = (page: Page, field = 0) =>
  fieldRoot(page, field)
    .locator('[data-type]')
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[]).map((el) => ({
        type: el.getAttribute('data-type') ?? '',
        text: el.tagName === 'INPUT' ? (el.value ?? '') : (el.textContent ?? ''),
      })),
    )
const editableTypes = async (page: Page, field = 0) =>
  (await segmentsOf(page, field)).filter((s) => s.type !== 'literal').map((s) => s.type)
/** Polls `read` until it returns `want`, for 3 seconds; then fails with what it read last. */
async function until<T>(page: Page, read: () => Promise<T>, want: T, fail: (got: T) => string) {
  const end = Date.now() + 3000
  let got = await read()
  while (JSON.stringify(got) !== JSON.stringify(want) && Date.now() < end) {
    await page.waitForTimeout(50)
    got = await read()
  }
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(fail(got))
}
/** Waits until the editable segments of the nth field read `want` (`['11', '12', '2026']`). */
const segmentValuesAre = (page: Page, want: string[], step: string, field = 0) =>
  until(
    page,
    async () =>
      (await segmentsOf(page, field)).filter((s) => s.type !== 'literal').map((s) => s.text),
    want,
    (got) =>
      `${step}: the segments read ${got.map((t) => t || '_').join(' ')}, expected ${want.join(' ')}`,
  )
/** The hidden native input of the nth field (inside its root, or the root's next input). */
const hiddenInput = (page: Page, field = 0) =>
  fieldRoot(page, field)
    .locator('input:not([data-type])')
    .or(fieldRoot(page, field).locator('xpath=following-sibling::input[1]'))
    .first()
interface ValueNode {
  localName: string
  value?: unknown
  parentElement: ValueNode | null
}
/** What a web control submits: its own `value`, or its nearest web ancestor's (a picker's Control). */
const formValue = (control: Scope) =>
  control.evaluate((node) => {
    for (let el = node as unknown as ValueNode | null; el; el = el.parentElement)
      if (el.localName.startsWith('hamur-') && 'value' in el) return String(el.value ?? '')
    return ''
  })
// The html Root is form-associated and has no hidden input: it holds the value the form gets.
/** What a single-value calendar form holds: the hidden input's value, or in html the root's. */
const calendarFormValue = (page: Page, name: string) =>
  isHtml()
    ? formValue(page.locator('.host [data-slot$="calendar"]').first())
    : page.locator(`.host input[name="${name}"]`).inputValue()
const hiddenValueIs = (page: Page, want: string, step: string, field = 0) =>
  until(
    page,
    () => (isHtml() ? formValue(fieldRoot(page, field)) : hiddenInput(page, field).inputValue()),
    want,
    (got) => `${step}: the hidden input holds "${got}", expected "${want}"`,
  )
const focusedSegmentIs = (page: Page, type: string, step: string) =>
  until(
    page,
    async () =>
      (await page.locator('.host .date-field input[data-type]:focus').count())
        ? await page.locator('.host .date-field input[data-type]:focus').getAttribute('data-type')
        : null,
    type,
    (got) => `${step} focused the ${got ?? 'no'} segment, expected ${type}`,
  )
/** WCAG 2.5.8 and iOS zoom: every editable segment is at least 24 by 32 px, at 16px or more. */
async function segmentTargetsOk(page: Page) {
  const small = await page.locator('.host .date-field input[data-type]').evaluateAll((els) =>
    (els as unknown as SegmentNode[])
      .map((el) => ({
        type: el.getAttribute('data-type'),
        r: el.getBoundingClientRect(),
        font: parseFloat(
          (globalThis as unknown as Record<string, any>).getComputedStyle(el).fontSize,
        ),
      }))
      .filter(({ r, font }) => r.width < 24 || r.height < 32 || font < 16)
      .map(
        ({ type, r, font }) => `${type} ${Math.round(r.width)}x${Math.round(r.height)} ${font}px`,
      ),
  )
  if (small.length) throw new Error(`segments under 24x32 or 16px: ${small.join(', ')}`)
}
/** The text of the elements whose ids are listed in `ids` (an `aria-labelledby` value). */
const textsOf = (page: Page, ids: string | null) =>
  Promise.all(
    (ids ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .map(async (id) => ((await page.locator(`[id="${id}"]`).first().textContent()) ?? '').trim()),
  )
/** The group is named by the Field label (`aria-labelledby` holds its id). */
async function fieldNamedBy(page: Page, text: string) {
  const group = fieldRoot(page)
  if ((await group.getAttribute('role')) !== 'group') throw new Error('the root is not a group')
  const names = await textsOf(page, await group.getAttribute('aria-labelledby'))
  if (!names.includes(text))
    throw new Error(`the group is labelled by ${names.join(' + ') || 'nothing'}, not ${text}`)
}

// DatePicker and DateRangePicker. The Control is the `.date-field` group, so the DateField helpers
// above read its segments; the popup is portaled out of `.host`, so its locators are page-wide.
const pickerTrigger = (page: Page) => page.locator('.host .date-picker-trigger')
const pickerDialog = (page: Page) => page.locator('[role=dialog]')
const pickerCellAttribute = (
  page: Page,
  date: string,
  attribute: string,
  want: string | null,
  step: string,
) =>
  page
    .waitForFunction(
      ([d, a, w]) => {
        const cell = document.querySelector(
          `[role=dialog] [role=gridcell][data-value="${d}"]:not([aria-hidden])`,
        )
        return !!cell && cell.getAttribute(a!) === w
      },
      [date, attribute, want] as const,
      { timeout: 3000 },
    )
    .catch(() => {
      throw new Error(`${step}: ${date} does not have ${attribute}=${want}`)
    })
const pickerCell = (page: Page, date: string) =>
  page.locator(`[role=dialog] [role=gridcell][data-value="${date}"]:not([aria-hidden])`)
async function openPicker(page: Page, step: string) {
  await pickerTrigger(page).click()
  await pickerDialog(page)
    .waitFor({ timeout: 3000 })
    .catch(() => {
      throw new Error(`${step}: the popup did not open`)
    })
}
const pickerClosed = (page: Page, step: string) =>
  pickerDialog(page)
    .waitFor({ state: 'detached', timeout: 3000 })
    .catch(() => {
      throw new Error(`${step}: the popup stayed open`)
    })
const pickerHeadingsAre = (page: Page, want: string[], step: string) =>
  until(
    page,
    async () =>
      (await page.locator('[role=dialog] .calendar-heading').allTextContents()).map((h) =>
        h.replace(/\s+/g, ' ').trim(),
      ),
    want,
    (got) => `${step}: the headings read ${got.join(', ')}, expected ${want.join(', ')}`,
  )
type RangeInputName = `${'Start' | 'End'} ${'date' | 'month' | 'year'}`
/** The range's start or end input: a group named "Start date" or "End date" inside the Control. */
const rangeInput = (page: Page, which: RangeInputName) =>
  fieldRoot(page).locator(`[role=group][aria-label="${which}"]`)
const rangeSegment = (page: Page, which: RangeInputName, type: string) =>
  rangeInput(page, which).locator(`input[data-type="${type}"]`)
const rangeValuesAre = (page: Page, which: RangeInputName, want: string[], step: string) =>
  until(
    page,
    () =>
      rangeInput(page, which)
        .locator('input[data-type]')
        .evaluateAll((els) => (els as unknown as SegmentNode[]).map((el) => el.value ?? '')),
    want,
    (got) => `${step}: the ${which} segments read ${got.join(' ')}, expected ${want.join(' ')}`,
  )

// WeekCalendar and WeekPicker. The row is the focus holder; `within` is `.host` for an inline
// calendar and `[role=dialog]` for the picker's popup, which is portaled out of `.host`.
interface WeekNode {
  textContent: string | null
  getAttribute(name: string): string | null
  getBoundingClientRect(): { width: number; height: number }
}
/** Text with its runs of spaces (the thin spaces of a formatted range too) made one space. */
const oneSpaced = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim()
const weekRow = (page: Page, start: string, within = '.host') =>
  page.locator(`${within} tr[role=row][data-value="${start}"]`)
const weekCell = (page: Page, date: string, within = '.host') =>
  page.locator(`${within} [role=gridcell][data-value="${date}"]`)
const weekRowIs = (
  page: Page,
  start: string,
  attribute: string,
  want: string | null,
  step: string,
  within = '.host',
) =>
  until(
    page,
    () => weekRow(page, start, within).getAttribute(attribute),
    want,
    (got) => `${step}: the row of ${start} has ${attribute}=${got}, expected ${want}`,
  )
const focusedWeekIs = (page: Page, start: string, step: string) =>
  until(
    page,
    async () => {
      const focused = page.locator('tr[role=row]:focus')
      return (await focused.count()) ? await focused.getAttribute('data-value') : null
    },
    start,
    (got) => `${step} focused the row of ${got ?? 'nothing'}, expected ${start}`,
  )
const weekTextIs = (el: Scope, want: string, step: string) =>
  until(
    el.page(),
    async () => oneSpaced(await el.textContent()),
    want,
    (got) => `${step}: reads "${got}", expected "${want}"`,
  )
/** The column headers' names: the week number column's, then the weekdays'. */
const weekHeadersAre = (page: Page, want: string[], step: string, within = '.host') =>
  until(
    page,
    () =>
      page
        .locator(`${within} [role=grid] thead th`)
        .evaluateAll((els) =>
          (els as unknown as WeekNode[]).map((el) => el.getAttribute('aria-label')),
        ),
    want,
    (got) => `${step}: the column headers are ${got.join(', ')}, expected ${want.join(', ')}`,
  )
const weekTabStops = (page: Page, within = '.host') =>
  page.locator(`${within} tr[role=row][tabindex="0"]`).count()
/** WCAG 2.5.8: every day cell and week number is at least 32 by 32 here (24 is the minimum). */
async function weekTargetsOk(page: Page, within = '.host') {
  const small = await page
    .locator(`${within} [role=gridcell], ${within} [role=rowheader]`)
    .evaluateAll(
      (els) =>
        (els as unknown as WeekNode[])
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width < 32 || r.height < 32).length,
    )
  if (small) throw new Error(`${small} week targets are smaller than 32 by 32`)
}
const weekTrigger = (page: Page) => page.locator('.host .week-picker-trigger')
async function openWeekPicker(page: Page, step: string) {
  await weekTrigger(page).click()
  await pickerDialog(page)
    .waitFor({ timeout: 3000 })
    .catch(() => {
      throw new Error(`${step}: the popup did not open`)
    })
}
const weekTriggerFocused = (page: Page, step: string) =>
  until(
    page,
    () => page.locator('.host .week-picker-trigger:focus').count(),
    1,
    () => `${step}: focus is not on the trigger`,
  )

// Pagination. A control is found by its name ("Page 4", "Next page"), the current page by
// aria-current; the range reads the Items and the Ellipsis in order ("1 … 4 5 6 … 10").
const pager = (page: Page) =>
  page.locator(isHtml() ? '.host hamur-pagination' : '.host nav').first()
const pagerControl = (page: Page, name: string) => pager(page).locator(`[aria-label="${name}"]`)
const pagerRange = (page: Page) =>
  pager(page)
    .locator('.pagination-item, .pagination-ellipsis')
    .evaluateAll((els) => (els as unknown as SegmentNode[]).map((el) => el.textContent?.trim()))
    .then((texts) => texts.join(' '))
const rangeIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () => pagerRange(page),
    want,
    (got) => `${step}: the range reads ${got}, expected ${want}`,
  )
const currentPageIs = (page: Page, name: string, step: string) =>
  until(
    page,
    () =>
      pager(page)
        .locator('[aria-current="page"]')
        .evaluateAll((els) =>
          (els as unknown as SegmentNode[]).map((el) => el.getAttribute('aria-label')),
        ),
    [name],
    (got) => `${step}: the current page is ${got.join(', ') || 'none'}, expected ${name}`,
  )
const focusedControlIs = (page: Page, name: string, step: string) =>
  until(
    page,
    () =>
      page.evaluate(
        () =>
          (
            globalThis as unknown as { document: { activeElement: SegmentNode | null } }
          ).document.activeElement?.getAttribute('aria-label') ?? null,
      ),
    name,
    (got) => `${step}: focus is on ${got ?? 'nothing named'}, expected ${name}`,
  )
async function boundIs(page: Page, name: string, disabled: boolean, step: string) {
  await until(
    page,
    () => pagerControl(page, name).getAttribute('aria-disabled'),
    disabled ? 'true' : null,
    (got) => `${step}: ${name} has aria-disabled=${got}`,
  )
}
/** WCAG 2.5.8: the controls are at least 40 by 40 px, as the docs say. */
async function pagerTargetsOk(page: Page) {
  const small = await pager(page)
    .locator('.pagination-control, .pagination-item, .pagination-page-size')
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[])
        .map((el) => ({ name: el.getAttribute('aria-label'), r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width < 40 || r.height < 40)
        .map(({ name, r }) => `${name} ${Math.round(r.width)}x${Math.round(r.height)}`),
    )
  if (small.length) throw new Error(`controls under 40x40px: ${small.join(', ')}`)
}
async function pagerNamed(page: Page, name: string) {
  const got = await pager(page).getAttribute('aria-label')
  if (got !== name) throw new Error(`the nav is named ${got}, not ${name}`)
}

// Rating. A star is found by its name ("3 stars", "2.5 stars"), the value by the one aria-checked
// star, the fill by each star's data-fill and --rating-item-fill.
const ratingGroup = (page: Page, n = 0) => page.locator('.host [role=radiogroup]').nth(n)
const ratingStar = (page: Page, name: string, n = 0) =>
  ratingGroup(page, n).locator(`[role=radio][aria-label="${name}"]`)
const ratingNames = (page: Page, n = 0) =>
  ratingGroup(page, n)
    .locator('[role=radio]')
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[]).map((el) => el.getAttribute('aria-label')),
    )
const checkedStarIs = (page: Page, want: string | null, step: string, n = 0) =>
  until(
    page,
    () =>
      ratingGroup(page, n)
        .locator('[role=radio][aria-checked="true"]')
        .evaluateAll((els) =>
          (els as unknown as SegmentNode[]).map((el) => el.getAttribute('aria-label')),
        ),
    want ? [want] : [],
    (got) => `${step}: the checked star is ${got.join(', ') || 'none'}, expected ${want ?? 'none'}`,
  )
const ratingFills = (page: Page, root: ReturnType<typeof ratingGroup>) =>
  root
    .locator('.rating-item')
    .evaluateAll((els) =>
      (els as unknown as (SegmentNode & { style: { getPropertyValue(n: string): string } })[]).map(
        (el) =>
          `${el.getAttribute('data-fill')}:${el.style.getPropertyValue('--rating-item-fill')}`,
      ),
    )
const fillsAre = (page: Page, want: string, step: string, n = 0) =>
  until(
    page,
    async () => (await ratingFills(page, ratingGroup(page, n))).join(' '),
    want,
    (got) => `${step}: the stars are ${got}, expected ${want}`,
  )
const ratingValueIs = (page: Page, want: string, step: string, n = 0) =>
  until(
    page,
    async () => (await ratingGroup(page, n).locator('.rating-value').textContent())?.trim() ?? null,
    want,
    (got) => `${step}: Value reads "${got}", expected "${want}"`,
  )
const activeName = (page: Page) =>
  page.evaluate(() => {
    const el = (globalThis as unknown as { document: { activeElement: SegmentNode | null } })
      .document.activeElement
    return el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? null
  })
const focusedStarIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () => activeName(page),
    want,
    (got) => `${step}: focus is on ${got}, expected ${want}`,
  )
/** The group's name, from the element its aria-labelledby points to. */
async function ratingNamedBy(page: Page, want: string, n = 0) {
  const ids = (await ratingGroup(page, n).getAttribute('aria-labelledby')) ?? ''
  const texts: string[] = []
  for (const id of ids.split(/\s+/).filter(Boolean)) {
    texts.push(((await page.locator(`[id="${id}"]`).textContent()) ?? '').trim())
  }
  if (texts.join(' ') !== want)
    throw new Error(`the group is named "${texts.join(' ')}", not "${want}"`)
}
const tabStops = (page: Page, n = 0) =>
  ratingGroup(page, n)
    .locator('[role=radio][tabindex="0"]')
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[]).map((el) => el.getAttribute('aria-label')),
    )
/** WCAG 2.5.8: the docs say 32 by 32 px for a star and 40 px high for a face. */
async function ratingTargetsOk(page: Page) {
  const small = await page.locator('.host .rating-item, .host .rating-face').evaluateAll((els) =>
    (els as unknown as SegmentNode[])
      .map((el) => ({
        face: el.getAttribute('class')?.includes('rating-face'),
        name: el.getAttribute('aria-label'),
        r: el.getBoundingClientRect(),
      }))
      .filter(({ face, r }) =>
        face ? r.height < 40 || r.width < 24 : r.width < 32 || r.height < 32,
      )
      .map(({ name, r }) => `${name} ${Math.round(r.width)}x${Math.round(r.height)}`),
  )
  if (small.length) throw new Error(`targets under their size: ${small.join(', ')}`)
}
/** Moves the mouse to a fraction of a star's width, as a hover. */
async function hoverStar(page: Page, star: ReturnType<typeof ratingStar>, fraction: number) {
  const box = await star.boundingBox()
  if (!box) throw new Error('the star has no box')
  await page.mouse.move(box.x + box.width * fraction, box.y + box.height / 2, { steps: 2 })
}

// File Upload. Files go in through the one hidden input (Playwright's setInputFiles fires its
// change, as the picker does); a list is read as the names of its items, in order.
// A preview whose image fails to load is not shown, so a PNG is a real one, padded to its size.
const onePixel = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
)
const fileInput = (page: Page) => page.locator('.host input[type=file]')
const pick = (page: Page, files: { name: string; type: string; bytes: number }[]) =>
  fileInput(page).setInputFiles(
    files.map((f) => ({
      name: f.name,
      mimeType: f.type,
      buffer:
        f.type === 'image/png'
          ? Buffer.concat([onePixel, Buffer.alloc(Math.max(0, f.bytes - onePixel.length))])
          : Buffer.alloc(f.bytes, 1),
    })),
  )
const fileNames = (page: Page, list: string) =>
  page
    .locator(`.host ${list}${isHtml() ? '' : ' > li'} .file-upload-name`)
    .evaluateAll((els) => (els as unknown as SegmentNode[]).map((el) => el.textContent ?? ''))
const fileNamesAre = (page: Page, list: string, want: string[], step: string) =>
  until(
    page,
    () => fileNames(page, list),
    want,
    (got) => `${step}: ${list} lists ${got.join(', ') || 'nothing'}, expected ${want.join(', ')}`,
  )
const announced = (page: Page, want: RegExp, step: string) =>
  until(
    page,
    async () => want.test((await page.locator('.host [role=status]').textContent()) ?? ''),
    true,
    () => `${step}: the status region does not say ${want}`,
  )
/** The hidden input is no Tab stop and is hidden from assistive technology (decision 3). */
async function fileInputHidden(page: Page) {
  const input = fileInput(page)
  if ((await input.count()) !== 1) throw new Error(`${await input.count()} file inputs`)
  if ((await input.getAttribute('aria-hidden')) !== 'true')
    throw new Error('the file input is not aria-hidden')
  if ((await input.getAttribute('tabindex')) !== '-1')
    throw new Error('the file input is a Tab stop')
}
// Color Picker. A range input is found by the end of its name ("Saturation", "Background,
// Saturation"), so the check reads the same input whether a Field label or the Root's aria-label
// names the picker; the color is read from Value, Input or a readout.
type Scope = ReturnType<Page['locator']>
const colorRange = (scope: Scope, channel: string) =>
  scope.locator(`input[type=range][aria-label$="${channel}"]`)
const valueNow = (input: Scope) => input.getAttribute('aria-valuenow')
const valueNowIs = (input: Scope, want: string, step: string) =>
  until(
    input.page(),
    () => valueNow(input),
    want,
    (got) => `${step}: aria-valuenow is ${got}, expected ${want}`,
  )
const textIs = (el: Scope, want: string, step: string) =>
  until(
    el.page(),
    async () => (await el.textContent())?.trim() ?? null,
    want,
    (got) => `${step}: reads "${got}", expected "${want}"`,
  )
const inputValueIs = (el: Scope, want: string, step: string) =>
  until(
    el.page(),
    () => el.inputValue(),
    want,
    (got) => `${step}: the input holds "${got}", expected "${want}"`,
  )
/** Presses at a fraction of an element's box, as a mouse press and release. */
async function pressAt(el: Scope, fx: number, fy: number) {
  const box = await el.boundingBox()
  if (!box) throw new Error('the element has no box')
  await el.page().mouse.click(box.x + box.width * fx, box.y + box.height * fy)
}
/** WCAG 2.5.8: the swatches are 32 by 32 px and the thumbs 24 by 24. */
async function colorTargetsOk(page: Page, scope = '.host') {
  const small = await page
    .locator(`${scope} .color-swatch-picker-item, ${scope} .color-picker-thumb`)
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[])
        .map((el) => ({
          item: el.getAttribute('class')?.includes('color-swatch-picker-item'),
          name: el.getAttribute('aria-label') ?? el.getAttribute('class'),
          r: el.getBoundingClientRect(),
        }))
        .filter(({ item, r }) => (item ? r.width < 32 || r.height < 32 : r.width < 24))
        .map(({ name, r }) => `${name} ${Math.round(r.width)}x${Math.round(r.height)}`),
    )
  if (small.length) throw new Error(`targets under their size: ${small.join(', ')}`)
}
const checkedSwatchIs = (scope: Scope, want: string | null, step: string) =>
  until(
    scope.page(),
    () =>
      scope
        .locator('[role=radio][aria-checked="true"]')
        .evaluateAll((els) =>
          (els as unknown as SegmentNode[]).map((el) => el.getAttribute('aria-label')),
        ),
    want ? [want] : [],
    (got) =>
      `${step}: the checked swatch is ${got.join(', ') || 'none'}, expected ${want ?? 'none'}`,
  )
const computed = (el: Scope, property: string) =>
  el.evaluate(
    (node, p) => (globalThis as unknown as Record<string, any>).getComputedStyle(node)[p] as string,
    property,
  )
// Tree: an item is named by its row (ItemContent); its own text is the first `.tree-text` inside it.
const treeItem = (scope: Pick<Page, 'getByRole'>, name: string) =>
  scope.getByRole('treeitem', { name, exact: true })
const treeTexts = (scope: Scope) =>
  scope
    .locator('[role=treeitem]:visible')
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[]).map(
        (el) =>
          (el as unknown as { querySelector(s: string): SegmentNode | null })
            .querySelector('.tree-text')
            ?.textContent?.trim() ?? '',
      ),
    )
const focusedTreeItemIs = (page: Page, text: string, step: string) =>
  page
    .waitForFunction(
      (want) => {
        const active = (globalThis as unknown as Record<string, any>).document.activeElement
        return (
          active?.getAttribute('role') === 'treeitem' &&
          active.querySelector('.tree-text')?.textContent?.trim() === want
        )
      },
      text,
      { timeout: 3000 },
    )
    .catch(() => {
      throw new Error(`${step} did not move focus to ${text}`)
    })
const treeAttributeIs = (item: Scope, name: string, want: string | null, step: string) =>
  until(
    item.page(),
    () => item.getAttribute(name),
    want,
    (got) => `${step}: ${name} is ${got}, not ${want}`,
  )
// Grid List: a row is named by its ItemText only; its own text is the `.grid-list-text` inside it.
const gridRow = (scope: Pick<Page, 'getByRole'>, name: string) =>
  scope.getByRole('row', { name, exact: true })
const gridTexts = (scope: Scope) =>
  scope
    .locator('[role=row]')
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[]).map(
        (el) =>
          (el as unknown as { querySelector(s: string): SegmentNode | null })
            .querySelector('.grid-list-text')
            ?.textContent?.trim() ?? '',
      ),
    )
const focusedRowIs = (page: Page, text: string, step: string) =>
  page
    .waitForFunction(
      (want) => {
        const active = (globalThis as unknown as Record<string, any>).document.activeElement
        return (
          active?.getAttribute('role') === 'row' &&
          active.querySelector('.grid-list-text')?.textContent?.trim() === want
        )
      },
      text,
      { timeout: 3000 },
    )
    .catch(() => {
      throw new Error(`${step} did not move focus to the row ${text}`)
    })
// Data Table: the first cell of each body row is its RowHeader; the focused element is a cell, or
// the only control of one.
const tableRowHeaders = (scope: Scope) =>
  scope
    .locator('tbody [role=rowheader]')
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[]).map((el) => el.textContent?.trim() ?? ''),
    )
const focusedCellIs = (page: Page, text: string, step: string) =>
  until(
    page,
    () =>
      page.evaluate(() => {
        const active = (globalThis as unknown as Record<string, any>).document.activeElement
        return (active?.textContent?.trim() ?? '') as string
      }),
    text,
    (got) => `${step}: focus is on "${got}", not "${text}"`,
  )
const focusedRole = (page: Page) =>
  page.evaluate(
    () =>
      ((globalThis as unknown as Record<string, any>).document.activeElement?.getAttribute(
        'role',
      ) ??
        (globalThis as unknown as Record<string, any>).document.activeElement?.tagName) as string,
  )
// Carousel. The Value reads "page of pages"; the current slide has `data-active`; a slide is
// placed when its edge meets the Viewport's on the scroll axis and the Root is no longer scrolling.
const carousel = (page: Page) => page.locator('.host [aria-roledescription=carousel]').first()
const carouselValueIs = (page: Page, want: string, step: string) =>
  textIs(page.locator('.host .carousel-value').first(), want, step)
const carouselControl = (page: Page, name: string) =>
  page.locator(`.host button[aria-label="${name}"]`).first()
const activeSlideIs = (page: Page, want: string, step: string) =>
  until(
    page,
    async () =>
      (
        await page
          .locator('.host .carousel-slide[data-active] .carousel-slide-title')
          .allTextContents()
      ).map((t) => t.trim()),
    [want],
    (got) => `${step}: the current slide is ${got.join(', ') || 'none'}, expected ${want}`,
  )
const slidePlaced = (page: Page, title: string, step: string) =>
  until(
    page,
    () =>
      page.locator('.host .carousel-slide').evaluateAll((els, want) => {
        type Box = { getBoundingClientRect(): { left: number; top: number } }
        const nodes = els as unknown as (Box & {
          textContent: string | null
          closest(selector: string): (Box & { hasAttribute(n: string): boolean }) | null
        })[]
        const slide = nodes.find((el) => el.textContent?.includes(want as string))
        const viewport = slide?.closest('.carousel-viewport')
        const root = slide?.closest('[aria-roledescription=carousel]')
        if (!slide || !viewport || root?.hasAttribute('data-scrolling')) return false
        const s = slide.getBoundingClientRect()
        const v = viewport.getBoundingClientRect()
        return Math.abs(s.left - v.left) + Math.abs(s.top - v.top) <= 1
      }, title),
    true,
    () => `${step}: ${title} is not scrolled to the Viewport's start`,
  )
const inertSlides = (page: Page) =>
  page
    .locator('.host .carousel-slide')
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[]).map((el) => el.getAttribute('inert') !== null),
    )
const inertAre = (page: Page, want: boolean[], step: string) =>
  until(
    page,
    () => inertSlides(page),
    want,
    (got) => `${step}: inert slides are ${got.map((i) => (i ? 1 : 0)).join('')}`,
  )
const carouselSettled = (page: Page, step: string) =>
  until(
    page,
    async () => (await carousel(page).getAttribute('data-scrolling')) !== null,
    false,
    () => `${step}: the carousel is still scrolling`,
  )
const carouselTabs = (page: Page) => page.locator('.host [role=tab]')
const selectedTabIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () =>
      carouselTabs(page).evaluateAll((els) =>
        (els as unknown as SegmentNode[])
          .filter((el) => el.getAttribute('aria-selected') === 'true')
          .map((el) => el.getAttribute('aria-label') ?? el.textContent?.trim() ?? ''),
      ),
    [want],
    (got) => `${step}: the selected tab is ${got.join(', ') || 'none'}, expected ${want}`,
  )
const disabledIs = (page: Page, name: string, want: boolean, step: string) =>
  until(
    page,
    async () => (await carouselControl(page, name).getAttribute('aria-disabled')) === 'true',
    want,
    () => `${step}: ${name} is ${want ? 'not ' : ''}disabled`,
  )
/** WCAG 2.5.8: the dot tabs are 24 by 24 px, the arrows and the rotation control 40. */
async function carouselTargetsOk(page: Page) {
  const small = await page
    .locator('.host [role=tab], .host .carousel-arrow, .host .carousel-play')
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[])
        .map((el) => ({
          name: el.getAttribute('aria-label') ?? el.textContent?.trim(),
          r: el.getBoundingClientRect(),
        }))
        .filter(({ r }) => r.width < 24 || r.height < 24)
        .map(({ name, r }) => `${name} ${Math.round(r.width)}x${Math.round(r.height)}`),
    )
  if (small.length) throw new Error(`targets under 24px: ${small.join(', ')}`)
}
// Splitter. A Separator reports its primary panel's size in aria-valuenow once the panels around it
// are known (it is static before); a drag is a mouse press on its centre moved in five steps.
const splitterSeparator = (page: Page, n = 0) => page.locator('.host [role=separator]').nth(n)
const splitterPanel = (page: Page, n = 0) => page.locator('.host .splitter-panel').nth(n)
interface SplitterNode {
  clientWidth: number
  clientHeight: number
  getBoundingClientRect(): { left: number; top: number; width: number; height: number }
  matches(selector: string): boolean
  closest(selector: string): SplitterNode | null
  querySelectorAll(selector: string): ArrayLike<SplitterNode>
  ownerDocument: {
    activeElement: unknown
    elementFromPoint(x: number, y: number): SplitterNode | null
  }
}
/** The space a Separator's Root shares among its panels, in px: its content box less the lines. */
const splitterShared = (separator: Scope) =>
  separator.evaluate((el) => {
    const node = el as unknown as SplitterNode
    const root = node.closest('[data-orientation]:not([role=separator])')!
    const vertical = root.matches('[data-orientation=vertical]')
    const lines = Array.from(root.querySelectorAll(':scope > [role=separator]'))
    const total = lines.reduce(
      (sum, line) => sum + line.getBoundingClientRect()[vertical ? 'height' : 'width'],
      0,
    )
    return (vertical ? root.clientHeight : root.clientWidth) - total
  })
const valueNearIs = (separator: Scope, want: number, step: string) =>
  until(
    separator.page(),
    async () => Math.abs(Number(await valueNow(separator)) - want) <= 1.5,
    true,
    () => `${step}: aria-valuenow is not about ${want}`,
  )
async function dragSeparator(page: Page, separator: Scope, dx: number, dy: number) {
  const box = (await separator.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= 5; i++) await page.mouse.move(x + (dx * i) / 5, y + (dy * i) / 5)
  await page.mouse.up()
}
/** After a press: focus on the Separator, without the focus ring. */
async function separatorFocusedQuietly(separator: Scope, step: string) {
  const [focused, visible] = await separator.evaluate((el) => {
    const node = el as unknown as SplitterNode
    return [node.ownerDocument.activeElement === el, node.matches(':focus-visible')]
  })
  if (!focused) throw new Error(`${step}: the Separator does not have focus`)
  if (visible) throw new Error(`${step}: the Separator shows a focus ring after a press`)
}
/** WCAG 2.5.8: the line is 1px; its hit area reaches 4px to each side. */
async function separatorHitAreaOk(separator: Scope, vertical: boolean) {
  await separator.scrollIntoViewIfNeeded()
  const hit = await separator.evaluate((el, stacked) => {
    const node = el as unknown as SplitterNode
    const r = node.getBoundingClientRect()
    const x = r.left + r.width / 2 + (stacked ? 0 : 4)
    const y = r.top + r.height / 2 + (stacked ? 4 : 0)
    return node.ownerDocument.elementFromPoint(x, y) === node
  }, vertical)
  if (!hit) throw new Error('the Separator is not hit 4px off its line')
}
/** Whether the element is the focused element of its document. */
const hasFocus = (el: Scope) =>
  el.evaluate(
    (node) =>
      node ===
      (node as unknown as { ownerDocument: { activeElement: unknown } }).ownerDocument
        .activeElement,
  )
const focusIs = (el: Scope, want: boolean, step: string) =>
  until(
    el.page(),
    () => hasFocus(el),
    want,
    () => `${step}: the element ${want ? 'is not' : 'is'} focused`,
  )
/** The Input and the Toggle of the first Password Input of the example. */
const passwordParts = (page: Page, label: string) => ({
  input: page.locator('.host').getByLabel(label, { exact: true }),
  toggle: page.locator('.host').getByRole('button', { name: 'Show password' }),
  indicator: page.locator('.host .password-input-indicator').first(),
})
interface PadNode {
  ownerDocument: {
    activeElement: unknown
    getElementById(id: string): { textContent: string | null } | null
  }
  getAttribute(name: string): string | null
  closest(selector: string): unknown
}
const padControl = (page: Page) => page.locator('.host [role=application]').first()
const padPaths = (page: Page) =>
  page.locator(
    isHtml() ? '.host [role=application] svg path' : '.host [role=application] > svg path',
  )
/** Draws one stroke across the pad, `width` CSS px wide, in 12 moves. */
async function drawStroke(page: Page, width = 200) {
  const box = (await padControl(page).boundingBox())!
  const x = box.x + Math.max(16, (box.width - width) / 2)
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(x + (width * i) / 12, y + Math.sin(i / 2) * 20)
    await page.waitForTimeout(16)
  }
  await page.mouse.up()
}
const padPathsAre = (page: Page, want: number, step: string) => countIs(padPaths(page), want, step)
/** The visually hidden state text the Control's `aria-describedby` names first. */
const padStateText = (page: Page) =>
  padControl(page).evaluate((el) => {
    const node = el as unknown as PadNode
    const id = (node.getAttribute('aria-describedby') ?? '').split(' ')[0]
    return node.ownerDocument.getElementById(id)?.textContent ?? ''
  })
const padFocused = (page: Page) =>
  padControl(page).evaluate((el) => (el as unknown as PadNode).ownerDocument.activeElement === el)
const padAnnounces = (page: Page, text: string, step: string) =>
  until(
    page,
    async () =>
      ((await page.locator('.host [role=status]').first().textContent()) ?? '')
        .replace(/\u2060/g, '')
        .trim(),
    text,
    (got) => `${step}: the status says "${got}", expected "${text}"`,
  )
const padOutput = async (page: Page) => {
  const output = page.locator('.host .output')
  await output.waitFor({ timeout: 3000 })
  return (await output.textContent()) ?? ''
}
const errorShows = (page: Page, text: string, step: string) =>
  page
    .locator('.host .error', { hasText: text })
    .first()
    .waitFor({ timeout: 3000 })
    .catch(() => {
      throw new Error(`${step}: no "${text}"`)
    })
/** The focused element's `aria-label`, or its text. */
const compositeFocused = (page: Page) =>
  page.evaluate(() => {
    const el = (globalThis as unknown as { document: { activeElement: SegmentNode | null } })
      .document.activeElement
    return el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? ''
  })
/** Presses each key in turn and reads where focus is after each. */
async function compositePath(page: Page, keys: string[]) {
  const path: string[] = []
  for (const key of keys) {
    await page.keyboard.press(key)
    path.push(await compositeFocused(page))
  }
  return path.join(',')
}
const compositeStops = (root: Scope) => root.locator('[tabindex="0"]').count()
const compositeShows = (page: Page, text: string, step: string) =>
  page
    .locator('.host .muted', { hasText: text })
    .first()
    .waitFor({ timeout: 3000 })
    .catch(() => {
      throw new Error(`${step}: no "${text}"`)
    })

interface TrapNode {
  tagName: string
  textContent: string | null
  closest(selector: string): TrapNode | null
}
/** What has focus: `button Save`, or a field by its label's text (`input Title`). */
const trapFocus = (page: Page) =>
  page.evaluate(() => {
    const el = (globalThis as unknown as { document: { activeElement: TrapNode | null } }).document
      .activeElement
    if (!el) return ''
    const tag = el.tagName.toLowerCase()
    const named = tag === 'input' || tag === 'textarea' ? el.closest('label') : el
    return `${tag} ${(named?.textContent ?? '').trim()}`
  })
const trapFocusIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () => trapFocus(page),
    want,
    (got) => `${step}: focus is on "${got}", expected "${want}"`,
  )
/** Whether a trap's `inert` marks are on the page (they land a frame after activation). */
const trapMarked = (page: Page, want: boolean, step: string) =>
  until(
    page,
    async () => (await page.locator('[data-base-ui-inert]').count()) > 0,
    want,
    () => `${step}: the page is ${want ? 'not marked' : 'still marked'} inert`,
  )
const inertIs = (el: Scope, want: boolean, step: string) =>
  until(
    el.page(),
    () => el.evaluate((node) => (node as unknown as TrapNode).closest('[inert]') !== null),
    want,
    () => `${step}: the element is ${want ? 'not' : ''} inert`,
  )
interface GroupNode {
  getAttribute(name: string): string | null
  style: { width: string }
}
interface GroupDocument {
  getElementById(id: string): { textContent: string | null } | null
}
/** The `aria-valuenow` of each range element (`meter`, `progressbar`) of a group, in DOM order. */
const groupNowIs = (page: Page, role: string, want: (string | null)[], step: string) =>
  until(
    page,
    () =>
      page
        .locator(`.host [role=${role}]`)
        .evaluateAll((items) =>
          (items as unknown as GroupNode[]).map((item) => item.getAttribute('aria-valuenow')),
        ),
    want,
    (got) => `${step}: aria-valuenow ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`,
  )
/** Each segment's inline width in percent, to one decimal (`null` without one). */
const groupWidthsAre = (page: Page, want: (number | null)[], step: string) =>
  until(
    page,
    () =>
      page.locator('.host .range-group-fill').evaluateAll((fills) =>
        (fills as unknown as GroupNode[]).map((fill) => {
          const width = fill.style.width
          return width ? Math.round(Number.parseFloat(width) * 10) / 10 : null
        }),
      ),
    want,
    (got) =>
      `${step}: the segments are ${JSON.stringify(got)}% wide, expected ${JSON.stringify(want)}`,
  )
/** The text of the element each range element of a group is labelled by. */
const groupNamesAre = async (page: Page, role: string, want: string[]) => {
  const got = await page.locator(`.host [role=${role}]`).evaluateAll((items) => {
    const doc = (globalThis as unknown as { document: GroupDocument }).document
    return (items as unknown as GroupNode[]).map(
      (item) => doc.getElementById(item.getAttribute('aria-labelledby') ?? '')?.textContent ?? '',
    )
  })
  if (JSON.stringify(got) !== JSON.stringify(want))
    throw new Error(
      `the ${role}s are named ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`,
    )
}
/** The group is labelled by `want`. */
const groupLabelIs = async (page: Page, want: string) => {
  const group = page.locator('.host [role=group]')
  await group.waitFor({ timeout: 5000 })
  const label = await group.getAttribute('aria-labelledby')
  if (!label || (await page.locator(`#${label}`).textContent())?.trim() !== want)
    throw new Error(`the group is not labelled by "${want}"`)
  return group
}
interface ClipboardNode {
  id: string
  textContent: string | null
  readOnly: boolean
  selectionStart: number
  selectionEnd: number
  value: string
  getAttribute(name: string): string | null
  ownerDocument: {
    activeElement: unknown
    getElementById(id: string): ClipboardNode | null
    querySelector(selector: string): ClipboardNode | null
  }
}
interface ClipboardStubWindow {
  navigator: object
  clipboardWrites: string[]
  DOMException: new (message: string, name: string) => Error
}
/**
 * A clipboard on the page whose `writeText` records the text and resolves, or rejects as a
 * browser that refuses the write does: the browsers the check runs in grant no clipboard write to
 * a page in the background, so the examples' copied and failed states are both driven here.
 */
const stubPageClipboard = (page: Page, refuse: boolean) =>
  page.evaluate((no) => {
    const win = globalThis as unknown as ClipboardStubWindow
    win.clipboardWrites = []
    Object.defineProperty(win.navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText(text: string) {
          win.clipboardWrites.push(text)
          return no
            ? Promise.reject(new win.DOMException('Write permission denied.', 'NotAllowedError'))
            : Promise.resolve()
        },
      },
    })
  }, refuse)
const copiedTextsAre = (page: Page, want: string[], step: string) =>
  until(
    page,
    () => page.evaluate(() => (globalThis as unknown as ClipboardStubWindow).clipboardWrites),
    want,
    (got) => `${step}: wrote ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`,
  )
/** The Indicator's icon on show: `copy`, `copied` or `failed`, read from the computed display. */
const clipboardIconIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () =>
      page
        .locator('.host .clipboard-indicator svg')
        .evaluateAll((icons) =>
          (icons as unknown as ClipboardNode[])
            .filter(
              (icon) =>
                (globalThis as unknown as Record<string, any>).getComputedStyle(icon).display !==
                'none',
            )
            .map((icon) => (icon.getAttribute('class') ?? '').replace('clipboard-icon-', '')),
        ),
    [want],
    (got) => `${step}: the Indicator shows ${JSON.stringify(got)}, expected ${want}`,
  )
/** The Trigger's accessible name from `aria-labelledby`, or its `aria-label`, or its text. */
const clipboardTriggerName = (trigger: Scope) =>
  trigger.evaluate((node) => {
    const el = node as unknown as ClipboardNode
    const doc = el.ownerDocument
    const ids = el.getAttribute('aria-labelledby')
    if (ids)
      return ids
        .split(/\s+/)
        .map((id: string) =>
          id === el.id
            ? (el.getAttribute('aria-label') ?? el.textContent ?? '').trim()
            : (doc.getElementById(id)?.textContent ?? '').trim(),
        )
        .join(' ')
    return (el.getAttribute('aria-label') ?? el.textContent ?? '').trim()
  })
interface QrCodeNode {
  namespaceURI: string | null
  getAttribute(name: string): string | null
}
interface QrCodeStubWindow {
  qrDownloads: { name: string; href: string }[]
  qrErrors: string[]
  HTMLAnchorElement: { prototype: { click(this: { download: string; href: string }): void } }
  console: { error(...args: unknown[]): void }
}
const SVG_NS = 'http://www.w3.org/2000/svg'
const stubPageDownloads = (page: Page) =>
  page.evaluate(() => {
    const win = globalThis as unknown as QrCodeStubWindow
    win.qrDownloads = []
    const proto = win.HTMLAnchorElement.prototype
    const click = proto.click
    proto.click = function () {
      if (this.download) win.qrDownloads.push({ name: this.download, href: this.href })
      else click.call(this)
    }
  })
const downloadsAre = (page: Page, want: { name: string; start: string }[], step: string) =>
  until(
    page,
    () =>
      page.evaluate(() =>
        (globalThis as unknown as QrCodeStubWindow).qrDownloads.map((d) => ({
          name: d.name,
          start: d.href.slice(0, d.href.indexOf(',') + 1),
        })),
      ),
    want,
    (got) => `${step}: downloaded ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`,
  )
const catchQrCodeErrors = (page: Page) =>
  page.evaluate(() => {
    const win = globalThis as unknown as QrCodeStubWindow
    win.qrErrors = []
    const error = win.console.error
    win.console.error = (...args: unknown[]) => {
      if (String(args[0]).includes('QR Code cannot encode')) win.qrErrors.push(String(args[0]))
      else error(...args)
    }
  })
async function listDetailRoundTrip(
  page: Page,
  check: (step: 'open' | 'Back') => Promise<void> = async () => {},
) {
  const host = page.locator('.host')
  const root = host.locator('.list-detail')
  const list = host.locator('.list-detail-list')
  const detail = host.locator('.list-detail-detail')
  const focusIs = (selector: string, step: string) =>
    until(
      page,
      () => page.evaluate(`!!document.activeElement?.closest('${selector}')`),
      true,
      () => `${step}: the focus is not on ${selector}`,
    )
  await countIs(host.locator('.list-detail-item'), 3, 'the Items')
  await host.locator('.list-detail-box').evaluate((el) => {
    ;(el as unknown as { style: { width: string } }).style.width = '340px'
  })
  await attributeIs(root, 'data-stacked', '', 'a narrow box')
  if (await detail.isVisible()) throw new Error('a narrow box shows both panes')
  await host.locator('.list-detail-item').nth(1).click()
  await attributeIs(root, 'data-view', 'detail', 'a press on an Item')
  await textIs(host.locator('.list-detail-title'), 'Found the fault', 'a press on an Item')
  await focusIs('.list-detail-title', 'a press on an Item')
  if (await list.isVisible()) throw new Error('the list stays beside the detail in a narrow box')
  await check('open')
  await host.locator('.list-detail-back').click()
  await attributeIs(root, 'data-view', 'list', 'a press on Back')
  await focusIs('li:nth-child(2) .list-detail-item', 'a press on Back')
  if (await detail.isVisible()) throw new Error('the detail stays beside the list in a narrow box')
  await check('Back')
}

async function qrCodeFrameIs(page: Page, value: string, size: number, step: string) {
  const frame = page.locator('.host .qr-code-frame')
  await frame.waitFor({ timeout: 3000 })
  await attributeIs(frame, 'role', 'img', step)
  await attributeIs(frame, 'aria-label', `QR code: ${value}`, step)
  await attributeIs(frame, 'aria-hidden', null, step)
  await attributeIs(frame, 'viewBox', `0 0 ${size} ${size}`, step)
  const path = frame.locator('path')
  await attributeIs(path, 'fill', 'currentColor', step)
  const drawn = await path.evaluate((node, ns) => {
    const el = node as unknown as QrCodeNode
    return el.namespaceURI === ns && (el.getAttribute('d') ?? '').startsWith('M4 4h7v1H4z')
  }, SVG_NS)
  if (!drawn) throw new Error(`${step}: the Pattern is not an SVG path starting at the quiet zone`)
  return frame
}
/**
 * The Timer examples run on Playwright's clock, installed before the page loads at this time
 * (2026-01-01 10:00 UTC) and flowing until a check pauses it; each step then moves it by hand.
 */
const TIMER_CLOCK_START = Date.UTC(2026, 0, 1, 10)
const clockedComponents = new Set(['Timer', 'TimerStopwatch', 'TimerTarget', 'TimerExtend'])
/** Examples that measure frames or timing and fail when other pages share the CPU. */
// The three keep their choice in localStorage, which the pages of a context share and hear.
const serialComponents = new Set<string>([
  'ColorMode',
  'ColorModeSegment',
  'ColorModeToggle',
  // The pages of a browser share its test camera.
  'CameraCapture',
  'CameraCaptureAvatar',
  'CameraCaptureDocument',
  'CameraCaptureScan',
  'CameraCaptureDialog',
  'AnnouncementBanner',
])
interface TimerNode {
  textContent: string | null
  getAttribute(name: string): string | null
  ownerDocument: {
    activeElement: unknown
    getElementById(id: string): TimerNode | null
  }
}
/**
 * Lets the page render after a step: 3 ms, as Playwright's clock moves a timeout of 0 started in a
 * timer callback 1 ms later, and Angular's zoneless scheduler renders from one, then runs its
 * effects (the Timer's `sync`) from the next.
 */
const timerSettle = (page: Page) => page.clock.runFor(3)
const timerAdvance = async (page: Page, ms: number) => {
  await page.clock.runFor(ms)
  await timerSettle(page)
}
/** Moves the clock to `at` (ms on the page's clock), then lets the page render. */
const timerAdvanceTo = async (page: Page, at: number) =>
  timerAdvance(page, at - (await page.evaluate(() => Date.now())))
const timerPauseClock = async (page: Page, at?: number) => {
  await page.clock.pauseAt(at ?? (await page.evaluate(() => Date.now())) + 1000)
  await timerSettle(page)
}
const timerPress = async (trigger: Scope) => {
  await trigger.click()
  await timerSettle(trigger.page())
}
const timerDrawn = (page: Page) => page.locator('.host .timer-value > [aria-hidden="true"]')
/** The Value's drawn text and the visually hidden long form a screen reader reads. */
async function timerTextIs(page: Page, drawn: string, spoken: string, step: string) {
  await textIs(timerDrawn(page), drawn, step)
  await textIs(page.locator('.host .timer-value > :not([aria-hidden])'), spoken, step)
}
/** The Value's role, live setting and name from the Label. */
async function timerValueIs(page: Page, label: string) {
  const value = page.locator('.host .timer-value')
  await value.waitFor({ timeout: 3000 })
  await attributeIs(value, 'role', 'timer', 'on mount')
  await attributeIs(value, 'aria-live', 'off', 'on mount')
  await attributeIs(value, 'aria-atomic', 'true', 'on mount')
  const name = await value.evaluate((node) => {
    const el = node as unknown as TimerNode
    const id = el.getAttribute('aria-labelledby')
    return id ? (el.ownerDocument.getElementById(id)?.textContent ?? '').trim() : null
  })
  if (name !== label) throw new Error(`the Value is named "${name}", expected "${label}"`)
  return value
}
/** The units and texts of the Segments (or the SegmentLabels) in the Value, in order. */
const timerUnitsAre = (page: Page, selector: string, want: string[][], step: string) =>
  until(
    page,
    () =>
      page
        .locator(`.host .timer-value ${selector}`)
        .evaluateAll((nodes) =>
          (nodes as unknown as TimerNode[]).map((n) => [
            n.getAttribute('data-unit') ?? '',
            (n.textContent ?? '').trim(),
          ]),
        ),
    want,
    (got) => `${step}: the units read ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`,
  )
/** The toggle Trigger's icon on show, `play` or `pause`, read from the computed display. */
const timerIconIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () =>
      page
        .locator('.host .timer-toggle svg')
        .evaluateAll((icons) =>
          (icons as unknown as TimerNode[])
            .filter(
              (icon) =>
                (globalThis as unknown as Record<string, any>).getComputedStyle(icon).display !==
                'none',
            )
            .map((icon) => (icon.getAttribute('class') ?? '').replace('timer-icon-', '')),
        ),
    [want],
    (got) => `${step}: the toggle shows ${JSON.stringify(got)}, expected ${want}`,
  )
const timerFocused = async (trigger: Scope, step: string) => {
  const focused = await trigger.evaluate(
    (node) => node === (node as unknown as TimerNode).ownerDocument.activeElement,
  )
  if (!focused) throw new Error(`${step}: the Trigger lost focus`)
}
interface MarqueeAnimation {
  currentTime: number | null
  playState: string
  pending: boolean
  effect: { getComputedTiming(): { duration: number } } | null
}
interface MarqueeBox {
  left: number
  top: number
  width: number
  height: number
}
interface MarqueeNode {
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  getAnimations(): MarqueeAnimation[]
  getBoundingClientRect(): MarqueeBox
  querySelectorAll(selector: string): ArrayLike<MarqueeNode>
  parentElement: MarqueeNode | null
}
interface MarqueeContentRead {
  index: string | null
  copy: boolean
  hidden: string | null
  name: string
  direction: string
  iterations: string
  state: string | null
  pending: boolean
  time: number | null
  duration: number | null
  tabStops: number
  links: number
  x: number
  y: number
  width: number
  height: number
}
/**
 * Every Content of the example's Viewport in order (the original first): its marks, its CSS
 * animation as `getAnimations()` reports it, its focusable elements left in the Tab order, and its
 * drawn box relative to the Viewport's.
 */
const marqueeContents = (page: Page) =>
  page.locator('.host .marquee-viewport > [data-index]').evaluateAll((nodes) =>
    (nodes as unknown as MarqueeNode[]).map((el): MarqueeContentRead => {
      const view = globalThis as unknown as {
        getComputedStyle(el: MarqueeNode): Record<string, string>
      }
      const style = view.getComputedStyle(el)
      const animation = el.getAnimations()[0]
      const box = el.getBoundingClientRect()
      const frame = el.parentElement!.getBoundingClientRect()
      const focusable = Array.from(el.querySelectorAll('a[href], button'))
      return {
        index: el.getAttribute('data-index'),
        copy: el.hasAttribute('data-copy'),
        hidden: el.getAttribute('aria-hidden'),
        name: style.animationName,
        direction: style.animationDirection,
        iterations: style.animationIterationCount,
        state: animation?.playState ?? null,
        pending: animation?.pending ?? false,
        time: animation?.currentTime == null ? null : Number(animation.currentTime),
        duration: animation?.effect ? animation.effect.getComputedTiming().duration : null,
        tabStops: focusable.filter((node) => node.getAttribute('tabindex') !== '-1').length,
        links: focusable.length,
        x: box.left - frame.left,
        y: box.top - frame.top,
        width: box.width,
        height: box.height,
      }
    }),
  )
/** Waits until `ok` holds for the Contents, and returns them. */
async function marqueeUntil(
  page: Page,
  ok: (contents: MarqueeContentRead[]) => boolean,
  step: string,
): Promise<MarqueeContentRead[]> {
  const end = Date.now() + 3000
  let contents = await marqueeContents(page)
  while (!ok(contents) && Date.now() < end) {
    await page.waitForTimeout(50)
    contents = await marqueeContents(page)
  }
  if (!ok(contents)) {
    const shown = contents.map(
      (c) =>
        `#${c.index} ${c.name} ${c.state} t=${c.time === null ? '-' : Math.round(c.time)} x=${Math.round(c.x)} y=${Math.round(c.y)} tab=${c.tabStops}/${c.links}`,
    )
    throw new Error(`${step}: the Contents read ${shown.join(', ') || 'nothing'}`)
  }
  return contents
}
/** Sets every Content's animation to the same `currentTime`: `fraction` of its duration plus `offset` ms. */
const marqueeSeek = (page: Page, fraction: number, offset = 0) =>
  page.locator('.host .marquee-viewport > [data-index]').evaluateAll(
    (nodes, [share, extra]) => {
      for (const el of nodes as unknown as MarqueeNode[]) {
        const animation = el.getAnimations()[0]
        if (animation?.effect) {
          animation.currentTime = animation.effect.getComputedTiming().duration * share + extra
        }
      }
    },
    [fraction, offset],
  )
/** Every Content's animation is at the same `currentTime`, within 1 ms. */
const marqueeInStep = (contents: MarqueeContentRead[]) =>
  contents.every((c) => c.time !== null && Math.abs(c.time - contents[0].time!) <= 1)
/** The copies' focusable elements are all out of the Tab order. */
const marqueeCopiesUntabbable = (contents: MarqueeContentRead[]) =>
  contents.slice(1).every((c) => c.tabStops === 0)
const marqueeMoving = (contents: MarqueeContentRead[]) =>
  contents.length > 0 &&
  contents.every((c) => c.name === 'base-ui-marquee' && c.state === 'running') &&
  marqueeInStep(contents)
const marqueeHeld = (contents: MarqueeContentRead[]) =>
  contents.length > 0 &&
  contents.every((c) => c.name === 'base-ui-marquee' && c.state === 'paused' && !c.pending) &&
  marqueeInStep(contents)
/** The copies are hidden, marked and out of the Tab order; the original is none of these. */
function marqueeCopiesHidden(contents: MarqueeContentRead[], step: string) {
  const [original, ...copies] = contents
  if (original.index !== '0' || original.copy || original.hidden !== null)
    throw new Error(`${step}: the original is marked as a copy`)
  if (original.tabStops !== original.links)
    throw new Error(`${step}: the original's links left the Tab order`)
  copies.forEach((copy, i) => {
    if (copy.index !== String(i + 1) || !copy.copy || copy.hidden !== 'true')
      throw new Error(`${step}: copy ${i + 1} is not aria-hidden with data-copy`)
    if (copy.tabStops !== 0)
      throw new Error(`${step}: copy ${i + 1} has ${copy.tabStops} Tab stops`)
  })
}
/** The Root's name, from its `aria-labelledby` or its `aria-label`. */
const marqueeName = (root: Scope) =>
  root.evaluate((node) => {
    const el = node as unknown as TimerNode
    const id = el.getAttribute('aria-labelledby')
    return id
      ? (el.ownerDocument.getElementById(id)?.textContent ?? '').trim()
      : el.getAttribute('aria-label')
  })
async function marqueeRootIs(page: Page, name: string) {
  const root = page.locator('.host .marquee')
  await root.waitFor({ timeout: 3000 })
  await page.evaluate(
    () =>
      (globalThis as unknown as { document: { fonts: { ready: Promise<unknown> } } }).document.fonts
        .ready,
  )
  await attributeIs(root, 'role', 'marquee', 'on mount')
  await attributeIs(root, 'aria-live', 'off', 'on mount')
  const got = await marqueeName(root)
  if (got !== name) throw new Error(`the Root is named "${got}", expected "${name}"`)
  const control = root.locator('.marquee-control')
  await attributeIs(control, 'type', 'button', 'on mount')
  await attributeIs(control, 'aria-pressed', null, 'on mount')
  const first = await control.evaluate((node) => {
    const el = node as unknown as MarqueeNode & {
      compareDocumentPosition(other: unknown): number
      ownerDocument: { querySelector(selector: string): unknown }
    }
    return (
      (el.compareDocumentPosition(el.ownerDocument.querySelector('.host .marquee-viewport')) &
        4) !==
      0
    )
  })
  if (!first) throw new Error('the PlayControl does not come before the Viewport')
  return { root, control }
}
/** The PlayControl's icon on show, `play` or `pause`, read from the computed display. */
const marqueeIconIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () =>
      page
        .locator('.host .marquee-control svg')
        .evaluateAll((icons) =>
          (icons as unknown as TimerNode[])
            .filter(
              (icon) =>
                (globalThis as unknown as Record<string, any>).getComputedStyle(icon).display !==
                'none',
            )
            .map((icon) => (icon.getAttribute('class') ?? '').replace('marquee-icon-', '')),
        ),
    [want],
    (got) => `${step}: the PlayControl shows ${JSON.stringify(got)}, expected ${want}`,
  )
/** The Viewport's computed CSS variable `property`. */
const marqueeVar = (page: Page, property: string) =>
  page
    .locator('.host .marquee-viewport')
    .evaluate(
      (node, name) =>
        (globalThis as unknown as Record<string, any>)
          .getComputedStyle(node)
          .getPropertyValue(name)
          .trim() as string,
      property,
    )
/**
 * Whether the original's progress through its pass changed between two reads. Progress, not the
 * drawn offset: a late web font changes the pitch, and the controller rescales `currentTime` to
 * keep the same fraction of the pass.
 */
const marqueeProgressMoved = (before: MarqueeContentRead[], after: MarqueeContentRead[]) =>
  Math.abs(before[0].time! / before[0].duration! - after[0].time! / after[0].duration!) > 0.001
/** One Content and no animation: no copies and no motion. */
const marqueeStill = (c: MarqueeContentRead[]) => c.length === 1 && c[0].state === null
/** How far the original moves on `axis` in 250 ms. */
async function marqueeMovesBy(page: Page, axis: 'x' | 'y') {
  const before = (await marqueeContents(page))[0][axis]
  await page.waitForTimeout(250)
  const after = (await marqueeContents(page))[0][axis]
  return after - before
}
/** The example's Root, once it is drawn. */
async function schedulerRoot(page: Page) {
  const root = page.locator('.host .scheduler').first()
  await root.waitFor({ timeout: 5000 })
  return root
}
/** The Heading's text for a range of days, as en-US `Intl.DateTimeFormat#formatRange` writes it. */
const schedulerRangeText = (page: Page, from: string, to: string) =>
  page.evaluate(
    ([a, b]) => {
      const day = (iso: string) =>
        new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8)))
      return new Intl.DateTimeFormat('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }).formatRange(day(a), day(b))
    },
    [from, to],
  )
/**
 * The Heading reads the range for `from` to `to`. Whitespace is compared as plain spaces: a server
 * render writes the ICU of its runtime, whose spaces around the dash can differ from the browser's.
 */
const schedulerHeadingIs = async (root: Scope, from: string, to: string, step: string) => {
  const plain = (text: string | null) => text?.replace(/\s/g, ' ').trim() ?? null
  const want = plain(await schedulerRangeText(root.page(), from, to))
  await until(
    root.page(),
    async () => plain(await root.locator(HEADING).textContent()),
    want,
    (got) => `${step}: the Heading reads "${got}", expected "${want}"`,
  )
}
/** An Event by the start of its name ("Standup"). */
const schedulerEvent = (root: Scope, title: string) =>
  root.locator(`[role=button][aria-label^="${title},"]`)
/** A computed CSS variable of an element. */
const schedulerVar = (el: Scope, name: string) =>
  el.evaluate(
    (node, property) =>
      (globalThis as unknown as Record<string, any>)
        .getComputedStyle(node)
        .getPropertyValue(property)
        .trim() as string,
    name,
  )
/** The MoveHandle or a ResizeHandle of an Event, found through its `aria-labelledby`. */
async function schedulerHandle(event: Scope, which: 'move' | 'start' | 'end') {
  const id = await event.getAttribute('id')
  const root = event.page().locator('.host .scheduler')
  const kind = which === 'move' ? ':not([data-edge])' : `[data-edge="${which}"]`
  return root.locator(`button[aria-labelledby$=" ${id}"]${kind}`)
}
/** The log line under an example. */
const schedulerLog = (page: Page) => page.locator('.host .scheduler-log')
interface SegmentNode {
  textContent: string | null
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  getBoundingClientRect(): MarqueeBox
  nextElementSibling: SegmentNode | null
  tagName: string
  ownerDocument: { activeElement: unknown }
}
interface SegmentRead {
  name: string
  checked: string | null
  tabindex: string | null
  disabled: string | null
  focused: boolean
  input: string | null
  box: MarqueeBox
}
/** Every Item of the example's group in order: its name, ARIA, Tab stop, focus, the hidden input beside it and its box. */
const segmentItems = (page: Page) =>
  page.locator('.host .segment-group [role=radio]').evaluateAll((nodes) =>
    (nodes as unknown as SegmentNode[]).map((el): SegmentRead => {
      const next = el.nextElementSibling
      const box = el.getBoundingClientRect()
      return {
        name: el.getAttribute('aria-label') ?? (el.textContent ?? '').trim(),
        checked: el.getAttribute('aria-checked'),
        tabindex: el.getAttribute('tabindex'),
        disabled: el.getAttribute('aria-disabled'),
        focused: el === el.ownerDocument.activeElement,
        input:
          next && next.tagName === 'INPUT' && next.getAttribute('type') === 'radio'
            ? `${next.getAttribute('name') ?? ''}=${next.getAttribute('value') ?? ''}`
            : null,
        box: { left: box.left, top: box.top, width: box.width, height: box.height },
      }
    }),
  )
/**
 * Waits until the checked Item is `name` and the only one, and, with `tabStop`, holds the only Tab
 * stop. A change from outside (the app's value, a form reset) leaves the Tab stop where focus last
 * was, as Radio Group does.
 */
const segmentCheckedIs = (page: Page, name: string, step: string, tabStop = true) =>
  until(
    page,
    async () =>
      (await segmentItems(page))
        .filter((item) => item.checked === 'true' || (tabStop && item.tabindex === '0'))
        .map((item) => `${item.name}:${item.checked}${tabStop ? `:${item.tabindex}` : ''}`),
    [`${name}:true${tabStop ? ':0' : ''}`],
    (got) =>
      `${step}: the checked Items and Tab stops read ${JSON.stringify(got)}, expected ${name}`,
  )
const segmentFocusedIs = (page: Page, name: string, step: string) =>
  until(
    page,
    async () => (await segmentItems(page)).find((item) => item.focused)?.name ?? null,
    name,
    (got) => `${step}: focus is on ${got}, expected ${name}`,
  )
/**
 * Waits until the Indicator is shown over the Item `name`, within 1px on every edge, and reads
 * `direction` in `data-activation-direction`.
 */
async function segmentIndicatorOn(page: Page, name: string, direction: string, step: string) {
  const indicator = page.locator('.host .segment-group-indicator')
  await attributeIs(indicator, 'data-activation-direction', direction, step)
  await until(
    page,
    async () => {
      const item = (await segmentItems(page)).find((x) => x.name === name)
      const pill = await indicator.evaluate((node) => {
        const el = node as unknown as SegmentNode
        const box = el.getBoundingClientRect()
        return {
          hidden: el.hasAttribute('hidden'),
          box: { left: box.left, top: box.top, width: box.width, height: box.height },
        }
      })
      if (!item || pill.hidden) return false
      return (['left', 'top', 'width', 'height'] as const).every(
        (edge) => Math.abs(item.box[edge] - pill.box[edge]) <= 1,
      )
    },
    true,
    () => `${step}: the Indicator is not over ${name}`,
  )
}
/** The Root: its role, orientation and name, and `data-orientation` on every part. */
async function segmentRootIs(page: Page, name: string, orientation: string) {
  const root = page.locator('.host .segment-group')
  await root.waitFor({ timeout: 3000 })
  await attributeIs(root, 'role', 'radiogroup', 'on mount')
  await attributeIs(root, 'aria-orientation', orientation, 'on mount')
  const got = await marqueeName(root)
  if (got !== name) throw new Error(`the Root is named "${got}", expected "${name}"`)
  const marks = await page
    .locator(
      '.host .segment-group, .host .segment-group [role=radio], .host .segment-group-indicator',
    )
    .evaluateAll((nodes) =>
      (nodes as unknown as SegmentNode[]).map((el) => el.getAttribute('data-orientation')),
    )
  if (!marks.every((mark) => mark === orientation))
    throw new Error(`data-orientation reads ${JSON.stringify(marks)}, expected ${orientation}`)
  await attributeIs(
    page.locator('.host .segment-group-indicator'),
    'role',
    'presentation',
    'on mount',
  )
  return root
}
/**
 * The Items' names, and a hidden radio input after each, named `field`; in html the form-associated
 * Root holds the value and the name.
 */
async function segmentItemsAre(page: Page, names: string[], field: string | null) {
  const items = await segmentItems(page)
  const got = items.map((item) => item.name)
  if (JSON.stringify(got) !== JSON.stringify(names))
    throw new Error(`the Items are ${JSON.stringify(got)}, expected ${JSON.stringify(names)}`)
  if (isHtml()) {
    const name = await page.locator('.host hamur-segment-group').getAttribute('name')
    if (field !== null && name !== field)
      throw new Error(`the Root is named ${name}, expected the name ${field}`)
    return items
  }
  for (const item of items) {
    if (item.input === null) throw new Error(`${item.name} has no hidden radio input after it`)
    if (field !== null && !item.input.startsWith(`${field}=`))
      throw new Error(`${item.name}'s input is ${item.input}, expected the name ${field}`)
  }
  return items
}
/** Presses `key` and waits until `name` is focused and checked, with the Indicator over it. */
async function segmentKey(page: Page, key: string, name: string, direction: string) {
  await page.keyboard.press(key)
  await segmentFocusedIs(page, name, key)
  await segmentCheckedIs(page, name, key)
  await segmentIndicatorOn(page, name, direction, key)
}
interface TransferNode {
  textContent: string | null
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  querySelector(selector: string): TransferNode | null
  closest(selector: string): TransferNode | null
  ownerDocument: {
    activeElement: TransferNode | null
    getElementById(id: string): TransferNode | null
  }
}
interface TransferOption {
  name: string
  selected: string | null
  tabindex: string | null
  disabled: string | null
  focused: boolean
}
type TransferSide = 'source' | 'target'
const transferList = (page: Page, side: TransferSide) =>
  page.locator(`.host .transfer-list [role=listbox][data-side=${side}]`)
const transferOption = (page: Page, side: TransferSide, name: string) =>
  transferList(page, side).locator('[role=option]', {
    has: page.locator('.transfer-list-item-text', {
      hasText: new RegExp(`^\\s*${name.replace(/[()]/g, '\\$&')}\\s*$`),
    }),
  })
/** Every option of one side in order: its text, `aria-selected`, Tab stop, `aria-disabled` and focus. */
const transferOptions = (page: Page, side: TransferSide) =>
  transferList(page, side)
    .locator('[role=option]')
    .evaluateAll((nodes) =>
      (nodes as unknown as TransferNode[]).map((el): TransferOption => ({
        name: (el.querySelector('.transfer-list-item-text')?.textContent ?? '').trim(),
        selected: el.getAttribute('aria-selected'),
        tabindex: el.getAttribute('tabindex'),
        disabled: el.getAttribute('aria-disabled'),
        focused: el === el.ownerDocument.activeElement,
      })),
    )
/** Waits until the side's options read `names`, in order. */
const transferNamesAre = (page: Page, side: TransferSide, names: string[], step: string) =>
  until(
    page,
    async () => (await transferOptions(page, side)).map((option) => option.name),
    names,
    (got) => `${step}: ${side} reads ${JSON.stringify(got)}, expected ${JSON.stringify(names)}`,
  )
/** Waits until the selected options of the side are `names`. */
const transferSelectedAre = (page: Page, side: TransferSide, names: string[], step: string) =>
  until(
    page,
    async () =>
      (await transferOptions(page, side))
        .filter((option) => option.selected === 'true')
        .map((option) => option.name),
    names,
    (got) =>
      `${step}: ${side} has ${JSON.stringify(got)} selected, expected ${JSON.stringify(names)}`,
  )
/** What holds focus: `<side>:<option>`, `<side>:list` for an empty List, else its text or name. */
const transferFocus = (page: Page) =>
  page.evaluate(() => {
    const doc = (globalThis as unknown as { document: { activeElement: TransferNode | null } })
      .document
    const el = doc.activeElement
    if (!el) return null
    const role = el.getAttribute('role')
    const side = el.closest('[role=listbox]')?.getAttribute('data-side')
    if (role === 'option')
      return `${side}:${(el.querySelector('.transfer-list-item-text')?.textContent ?? '').trim()}`
    if (role === 'listbox') return `${el.getAttribute('data-side')}:list`
    return el.getAttribute('aria-label') ?? (el.textContent ?? '').trim()
  })
const transferFocusIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () => transferFocus(page),
    want,
    (got) => `${step}: focus is on ${got}, expected ${want}`,
  )
/** Waits until the Root's status region says `want`, without the marker a repeated text gets. */
const transferStatusIs = (page: Page, want: string, step: string) =>
  until(
    page,
    async () =>
      ((await page.locator('.host .transfer-list [role=status]').textContent()) ?? '')
        .replace(/⁠/g, '')
        .trim(),
    want,
    (got) => `${step}: the status says "${got}", expected "${want}"`,
  )
/** An Action by its name: its text, else its `aria-label`. */
const transferAction = (page: Page, name: string) =>
  page.locator('.host .transfer-list').getByRole('button', { name, exact: true })
/** The Root: `role="group"` and its name; each List named by its Label and multiselectable. */
async function transferRootIs(page: Page, name: string, labels: [string, string]) {
  const root = page.locator('.host .transfer-list')
  await root.waitFor({ timeout: 3000 })
  await attributeIs(root, 'role', 'group', 'on mount')
  const got = await marqueeName(root)
  if (got !== name) throw new Error(`the Root is named "${got}", expected "${name}"`)
  for (const [i, side] of (['source', 'target'] as const).entries()) {
    const list = transferList(page, side)
    await attributeIs(list, 'aria-multiselectable', 'true', `the ${side} List`)
    const listName = await marqueeName(list)
    if (listName !== labels[i])
      throw new Error(`the ${side} List is named "${listName}", expected "${labels[i]}"`)
  }
  return root
}
/** An empty side: its List is a Tab stop described by the shown Empty, with `data-empty`. */
async function transferEmptyIs(page: Page, side: TransferSide, text: string, step: string) {
  const list = transferList(page, side)
  await transferNamesAre(page, side, [], step)
  await attributeIs(list, 'tabindex', '0', step)
  await attributeIs(list, 'data-empty', '', step)
  await until(
    page,
    () =>
      list.evaluate((node) => {
        const el = node as unknown as TransferNode
        const id = el.getAttribute('aria-describedby')
        return id ? (el.ownerDocument.getElementById(id)?.textContent ?? '').trim() : null
      }),
    text,
    (got) => `${step}: the empty ${side} List is described by "${got}", expected "${text}"`,
  )
}
/**
 * Drags `from` with the mouse to the middle of `to`'s width at `at` of its height, with the Root
 * centred first and no scroll while the button is held (Playwright's hover would scroll, and a
 * drag over a part of the stage scrolled out of view, or under the docs sidebar at the stage's
 * left edge, lands on the page instead); waits until `to` reads `data-drop-target` `want`, then
 * drops.
 */
async function transferDrag(
  page: Page,
  from: Scope,
  to: Scope,
  at: number,
  want: string,
  step: string,
) {
  await page.locator('.host .transfer-list').evaluate((node) =>
    (node as unknown as { scrollIntoView(options: object): void }).scrollIntoView({
      block: 'center',
    }),
  )
  await from.hover()
  const box = (await to.boundingBox())!
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * at, { steps: 8 })
  await page.mouse.move(box.x + box.width / 2 + 4, box.y + box.height * at)
  try {
    await attributeIs(to, 'data-drop-target', want, `dragging ${step}`)
  } catch (error) {
    const marks = await page
      .locator('.host .transfer-list [data-dragging], .host .transfer-list [data-drop-target]')
      .evaluateAll((nodes) =>
        (nodes as unknown as TransferNode[]).map(
          (el) => `${el.getAttribute('role')} ${el.getAttribute('data-drop-target') ?? 'dragging'}`,
        ),
      )
    throw new Error(`${(error as Error).message}; marked: ${JSON.stringify(marks)}`, {
      cause: error,
    })
  } finally {
    await page.mouse.up()
  }
}
/** Polls `aria-disabled` of the named Action: `true` while it has nothing to move. */
const transferActionDisabled = (page: Page, name: string, want: boolean, step: string) =>
  until(
    page,
    async () => (await transferAction(page, name).getAttribute('aria-disabled')) === 'true',
    want,
    () => `${step}: ${name} is ${want ? 'not ' : ''}aria-disabled`,
  )
/** The Items' names in the order they are shown. */
const sortableOrder = (page: Page) =>
  page
    .locator('.host .sortable-list-item .sortable-list-text')
    .evaluateAll((nodes) =>
      (nodes as unknown as TransferNode[]).map((el) => (el.textContent ?? '').trim()),
    )
/** Waits until the Items read `names`, in order. */
const sortableOrderIs = (page: Page, names: string[], step: string) =>
  until(
    page,
    () => sortableOrder(page),
    names,
    (got) => `${step}: the list reads ${JSON.stringify(got)}, expected ${JSON.stringify(names)}`,
  )
/** An Item's Handle by the item's name: "Reorder {name}". */
const sortableHandle = (page: Page, name: string) =>
  page.locator('.host').getByRole('button', { name: `Reorder ${name}`, exact: true })
/** A MoveButton by its name, such as "Move Espresso up". */
const sortableMoveButton = (page: Page, name: string) =>
  page.locator('.host').getByRole('button', { name, exact: true })
/** The `aria-label` of what holds focus. */
const sortableFocus = (page: Page) =>
  page.evaluate(() => {
    const doc = (globalThis as unknown as { document: { activeElement: TransferNode | null } })
      .document
    return doc.activeElement?.getAttribute('aria-label') ?? null
  })
const sortableFocusIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () => sortableFocus(page),
    want,
    (got) => `${step}: focus is on "${got}", expected "${want}"`,
  )
/** Waits until the Root's status region says `want`, without the marker a repeated text gets. */
const sortableStatusIs = (page: Page, want: string, step: string) =>
  until(
    page,
    async () =>
      ((await page.locator('.host .sortable-list [role=status]').textContent()) ?? '')
        .replace(/\u2060/g, '')
        .trim(),
    want,
    (got) => `${step}: the status says "${got}", expected "${want}"`,
  )
/** The hidden inputs the form example submits for `names`, in order. */
const sortableFormEntries = (names: string[]) => names.map((name) => `priorities=${name}`)
/** Presses `from`, moves the mouse over `to` and holds it there until `data-sorting` shows, then releases. */
async function sortableDrag(page: Page, from: Scope, to: Scope, at: number, step: string) {
  await page.locator('.host .sortable-list').evaluate((node) =>
    (node as unknown as { scrollIntoView(options: object): void }).scrollIntoView({
      block: 'center',
    }),
  )
  await from.hover()
  const box = (await to.boundingBox())!
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * at, { steps: 8 })
  await page.mouse.move(box.x + box.width / 2 + 4, box.y + box.height * at)
  try {
    await attributeIs(
      page.locator('.host .sortable-list-list'),
      'data-sorting',
      '',
      `dragging ${step}`,
    )
  } finally {
    await page.mouse.up()
  }
}
/** The keys of the JSON Tree View's visible items in order; a keyless item reads as its value. */
const jsonKeys = (page: Page) =>
  page.locator('.host [role=tree] [role=treeitem]').evaluateAll((nodes) =>
    (nodes as unknown as TransferNode[]).map((el) => {
      const key = el.querySelector('.json-tree-key')
      return (key ?? el.querySelector('.json-tree-value'))?.textContent?.trim() ?? ''
    }),
  )
const jsonKeysAre = (page: Page, want: string[], step: string) =>
  until(
    page,
    () => jsonKeys(page),
    want,
    (got) => `${step}: the items read ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`,
  )
/** The row of the item whose key is `key`: the row holds no nested item, so the key is the item's own. */
const jsonRow = (page: Page, key: string) =>
  page
    .locator('.host .json-tree-row')
    .filter({ has: page.locator('.json-tree-key', { hasText: new RegExp(`^${key}$`) }) })
    .first()
const jsonItem = (page: Page, key: string) => jsonRow(page, key).locator('xpath=..')
const jsonFocusIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () =>
      page.evaluate(() => {
        const active = (globalThis as unknown as Record<string, any>).document.activeElement
        return active?.getAttribute('role') === 'treeitem'
          ? (active.querySelector('.json-tree-key')?.textContent?.trim() ?? null)
          : null
      }),
    want,
    (got) => `${step}: focus is on ${got ?? 'nothing'}, expected ${want}`,
  )
const jsonValueText = async (page: Page, key: string) =>
  ((await jsonRow(page, key).locator('.json-tree-value').textContent()) ?? '').trim()
const jsonValueColor = (page: Page, key: string) =>
  jsonRow(page, key)
    .locator('.json-tree-value')
    .evaluate(
      (node) =>
        (globalThis as unknown as Record<string, any>).getComputedStyle(node).color as string,
    )
/** The readout paragraph of a JSON Tree View example. */
const jsonReadout = (page: Page) => page.locator('.host .json-tree-readout')
interface MaskedNode {
  textContent: string | null
  value: string
  setSelectionRange(start: number, end: number): void
  getAttribute(name: string): string | null
  ownerDocument: {
    activeElement: unknown
    getElementById(id: string): MaskedNode | null
  }
}
/** The hidden input's attributes: the web Root is form-associated and renders no hidden input. */
const hiddenAttributeIs = (...args: Parameters<typeof attributeIs>) =>
  isHtml() ? Promise.resolve() : attributeIs(...args)
/** The example's parts: the Root, its Input, its Guide and the hidden input it renders last. */
function maskedParts(page: Page) {
  const root = page.locator('.host .masked-input')
  return {
    root,
    input: root.locator('input.masked-input-input'),
    guide: root.locator('.masked-input-guide'),
    hidden: root.locator('input[aria-hidden=true]'),
  }
}
/** Waits until the Input shows `text` and the hidden input holds `value`. */
async function maskedIs(page: Page, text: string, value: string, step: string) {
  const { input, hidden } = maskedParts(page)
  await inputValueIs(input, text, step)
  await until(
    page,
    () =>
      isHtml()
        ? formValue(maskedParts(page).root)
        : hidden.evaluate((node) => (node as unknown as MaskedNode).value),
    value,
    (got) => `${step}: the hidden input holds "${got}", expected "${value}"`,
  )
}
/** Waits until the Guide's `[data-typed]` and `[data-remaining]` read `typed` and `remaining`. */
const maskedGuideIs = (page: Page, typed: string, remaining: string, step: string) =>
  until(
    page,
    async () => {
      const { guide } = maskedParts(page)
      return [
        (await guide.locator('[data-typed]').textContent()) ?? '',
        (await guide.locator('[data-remaining]').textContent()) ?? '',
      ]
    },
    [typed, remaining],
    (got) =>
      `${step}: the Guide reads ${JSON.stringify(got)}, expected ${JSON.stringify([typed, remaining])}`,
  )
/** The Input's name from `aria-labelledby` and its description from `aria-describedby`. */
const maskedNameAndDescription = (page: Page) =>
  maskedParts(page).input.evaluate((node) => {
    const el = node as unknown as MaskedNode
    const read = (attr: string) =>
      (el.getAttribute(attr) ?? '')
        .split(' ')
        .filter(Boolean)
        .map((id) => (el.ownerDocument.getElementById(id)?.textContent ?? '').trim())
        .join(' | ')
    return [read('aria-labelledby'), read('aria-describedby')]
  })
/** Waits until the shown Field.Error texts are `want`. */
const maskedErrorsAre = (page: Page, want: string[], step: string) =>
  until(
    page,
    async () =>
      (await page.locator('.host .error').allTextContents()).map((t) => t.trim()).filter(Boolean),
    want,
    (got) => `${step}: the errors are ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`,
  )
/** Puts the caret at the start or the end of the Input's text (Home and End do not on macOS). */
const maskedCaretAt = (page: Page, at: 'start' | 'end') =>
  maskedParts(page).input.evaluate((node, end) => {
    const el = node as unknown as MaskedNode
    const offset = end ? el.value.length : 0
    el.setSelectionRange(offset, offset)
  }, at === 'end')
/** Selects the Input's whole text and deletes it. */
async function maskedClear(page: Page) {
  await maskedParts(page).input.click()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.press('Backspace')
}
/** The Input's markup: its type, derived hints and the attributes it must not have. */
async function maskedInputAttributesAre(
  page: Page,
  want: { inputmode: string; autocapitalize: string; autocomplete: string },
) {
  const { input, guide, hidden } = maskedParts(page)
  await input.waitFor({ timeout: 3000 })
  await attributeIs(input, 'type', 'text', 'on mount')
  for (const [name, value] of Object.entries(want))
    await attributeIs(input, name, value, 'on mount')
  await attributeIs(input, 'autocorrect', 'off', 'on mount')
  await attributeIs(input, 'spellcheck', 'false', 'on mount')
  for (const name of ['role', 'name', 'placeholder', 'aria-placeholder', 'pattern', 'required'])
    await attributeIs(input, name, null, 'on mount')
  await attributeIs(guide, 'aria-hidden', 'true', 'on mount')
  await attributeIs(guide, 'role', null, 'on mount')
  await hiddenAttributeIs(hidden, 'tabindex', '-1', 'on mount')
}
interface CurrencyNode {
  value: string
  selectionStart: number | null
  setSelectionRange(start: number, end: number): void
  getAttribute(name: string): string | null
  ownerDocument: {
    activeElement: unknown
    getElementById(id: string): { textContent: string | null } | null
  }
}
/** The example's parts: the Root, its Input, its Symbol and the hidden input it renders last. */
function currencyParts(page: Page) {
  const root = page.locator('.host .currency-input')
  return {
    root,
    input: root.locator('input.currency-input-input'),
    symbol: root.locator('.currency-input-symbol'),
    hidden: root.locator('input[aria-hidden=true]'),
  }
}
/** Waits until the Input shows `text` and the hidden input holds `value`. */
async function currencyIs(page: Page, text: string, value: string, step: string) {
  const { input, hidden } = currencyParts(page)
  await inputValueIs(input, text, step)
  await until(
    page,
    () =>
      isHtml()
        ? formValue(currencyParts(page).root)
        : hidden.evaluate((node) => (node as unknown as CurrencyNode).value),
    value,
    (got) => `${step}: the hidden input holds "${got}", expected "${value}"`,
  )
}
/** An amount as `Intl.NumberFormat` writes it in the page, the text a positive amount shows. */
const currencyText = (
  page: Page,
  amount: number,
  currency: string,
  locale: string,
  options: Intl.NumberFormatOptions = {},
) =>
  page.evaluate(
    ([a, c, l, o]) => new Intl.NumberFormat(l, { ...o, style: 'currency', currency: c }).format(a),
    [amount, currency, locale, options] as const,
  )
/** Puts the caret at `offset` of the Input's text, or at its end (End does not on macOS). */
const currencyCaretAt = (page: Page, offset: number | 'end') =>
  currencyParts(page).input.evaluate((node, at) => {
    const el = node as unknown as CurrencyNode
    const to = at === 'end' ? el.value.length : at
    el.setSelectionRange(to, to)
  }, offset)
/** Waits until the caret of the Input is collapsed at `offset`. */
const currencyCaretIs = (page: Page, offset: number, step: string) =>
  until(
    page,
    () =>
      currencyParts(page).input.evaluate(
        (node) => (node as unknown as CurrencyNode).selectionStart,
      ),
    offset,
    (got) => `${step}: the caret is at ${got}, expected ${offset}`,
  )
/** Selects the Input's whole text and deletes it. */
async function currencyClear(page: Page) {
  await currencyParts(page).input.click()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.press('Backspace')
}
/** The Input's name from `aria-labelledby` and its description from `aria-describedby`. */
const currencyNameAndDescription = (page: Page) =>
  currencyParts(page).input.evaluate((node) => {
    const el = node as unknown as CurrencyNode
    const read = (attr: string) =>
      (el.getAttribute(attr) ?? '')
        .split(' ')
        .filter(Boolean)
        .map((id) => (el.ownerDocument.getElementById(id)?.textContent ?? '').trim())
        .join(' | ')
    return [read('aria-labelledby'), read('aria-describedby')]
  })
/** The Input's markup and the hidden input's: types, derived hints and what they must not have. */
async function currencyInputAttributesAre(page: Page, autocomplete: string) {
  const { input, hidden } = currencyParts(page)
  await input.waitFor({ timeout: 3000 })
  await attributeIs(input, 'type', 'text', 'on mount')
  await attributeIs(input, 'inputmode', 'decimal', 'on mount')
  await attributeIs(input, 'autocomplete', autocomplete, 'on mount')
  await attributeIs(input, 'autocorrect', 'off', 'on mount')
  await attributeIs(input, 'spellcheck', 'false', 'on mount')
  for (const name of [
    'role',
    'aria-roledescription',
    'aria-valuenow',
    'name',
    'min',
    'max',
    'step',
    'required',
  ])
    await attributeIs(input, name, null, 'on mount')
  await hiddenAttributeIs(hidden, 'type', 'number', 'on mount')
  await hiddenAttributeIs(hidden, 'tabindex', '-1', 'on mount')
  await hiddenAttributeIs(hidden, 'step', 'any', 'on mount')
}
interface AutosizeNode {
  value: string
  offsetHeight: number
  scrollHeight: number
  clientHeight: number
  scrollTop: number
  style: { overflow: string; height: string }
  setSelectionRange(start: number, end: number): void
  getAttribute(name: string): string | null
  ownerDocument: {
    activeElement: unknown
    getElementById(id: string): { textContent: string | null } | null
  }
}
/** The example's textarea, styled with the demo's 20 px lines, 8 px padding and 1 px border. */
const autosizeTextarea = (page: Page) => page.locator('.host textarea.textarea-autosize')
/** The border-box height of `rows` lines: 20 px each, plus 16 px of padding and 2 px of border. */
const autosizeHeight = (rows: number) => rows * 20 + 18
/** Waits until the textarea is `rows` lines tall. */
const autosizeRowsAre = (page: Page, rows: number, step: string) =>
  until(
    page,
    () => autosizeTextarea(page).evaluate((node) => (node as unknown as AutosizeNode).offsetHeight),
    autosizeHeight(rows),
    (got) =>
      `${step}: the textarea is ${got} px tall, expected ${autosizeHeight(rows)} (${rows} rows)`,
  )
/** Waits until the textarea holds `want`. */
const autosizeValueIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () => autosizeTextarea(page).evaluate((node) => (node as unknown as AutosizeNode).value),
    want,
    (got) => `${step}: the textarea holds ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`,
  )
/** Whether the textarea's text is taller than its box, so that it scrolls. */
const autosizeScrolls = (page: Page) =>
  autosizeTextarea(page).evaluate((node) => {
    const el = node as unknown as AutosizeNode
    return el.scrollHeight > el.clientHeight
  })
/** Puts the caret at the end of the textarea's text. */
const autosizeCaretAtEnd = (page: Page) =>
  autosizeTextarea(page).evaluate((node) => {
    const el = node as unknown as AutosizeNode
    el.setSelectionRange(el.value.length, el.value.length)
  })
/** Types each line, with Enter between them. */
async function autosizeTypeLines(page: Page, lines: string[]) {
  for (const [index, line] of lines.entries()) {
    if (index > 0) await page.keyboard.press('Enter')
    await page.keyboard.type(line)
  }
}
/** Selects the textarea's whole text and deletes it. */
async function autosizeClear(page: Page) {
  await autosizeTextarea(page).click()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.press('Backspace')
}
/** The textarea's name from `aria-labelledby` and its description from `aria-describedby`. */
const autosizeNameAndDescription = (page: Page) =>
  autosizeTextarea(page).evaluate((node) => {
    const el = node as unknown as AutosizeNode
    const read = (attr: string) =>
      (el.getAttribute(attr) ?? '')
        .split(' ')
        .filter(Boolean)
        .map((id) => (el.ownerDocument.getElementById(id)?.textContent ?? '').trim())
        .join(' | ')
    return [read('aria-labelledby'), read('aria-describedby')]
  })
/** Neither a role, `aria-multiline` nor an `overflow` of the component's: the native textarea's. */
async function autosizeNativeIs(page: Page, rows: string) {
  const textarea = autosizeTextarea(page)
  await textarea.waitFor({ timeout: 3000 })
  await attributeIs(textarea, 'rows', rows, 'on mount')
  await attributeIs(textarea, 'role', null, 'on mount')
  await attributeIs(textarea, 'aria-multiline', null, 'on mount')
  const overflow = await textarea.evaluate(
    (node) => (node as unknown as AutosizeNode).style.overflow,
  )
  if (overflow) throw new Error(`the textarea has an inline overflow of ${overflow}`)
}
/** An angle as the page's runtime locale writes it, with the unit `narrow` ("90°") or `long`. */
const angleText = (page: Page, value: number, unitDisplay: 'narrow' | 'long') =>
  page.evaluate(
    ([v, display]) =>
      new Intl.NumberFormat(undefined, {
        style: 'unit',
        unit: 'degree',
        unitDisplay: display as 'narrow' | 'long',
      }).format(v as number),
    [value, unitDisplay],
  )
interface AngleNode {
  hasAttribute(name: string): boolean
  style: { left: string; getPropertyValue(name: string): string }
}
/** How many markers have `data-filled`, and the `--angle-slider-marker-angle` of the active one. */
const angleMarkersAre = (page: Page, filled: number, active: number | null, step: string) =>
  until(
    page,
    () =>
      page.locator('.host .angle-slider-marker').evaluateAll((markers) => {
        const all = markers as unknown as AngleNode[]
        const on = all.find((marker) => marker.hasAttribute('data-active'))
        return {
          filled: all.filter((marker) => marker.hasAttribute('data-filled')).length,
          active: on
            ? Number.parseFloat(on.style.getPropertyValue('--angle-slider-marker-angle'))
            : null,
        }
      }),
    { filled, active },
    (got) =>
      `${step}: ${got.filled} filled markers and the active one at ${got.active}, expected ${filled} and ${active}`,
  )
/** What the Virtualizer checks read of an element in the page. */
interface VirtualizerNode {
  scrollTop: number
  scrollLeft: number
  scrollHeight: number
  clientHeight: number
  getAttribute(name: string): string | null
  getBoundingClientRect(): { height: number }
}
/** The `aria-posinset` of every row a Virtualizer renders, in document order. */
const virtualizerPositions = (list: Scope) =>
  list
    .locator('[aria-posinset]')
    .evaluateAll((els) =>
      (els as unknown as VirtualizerNode[]).map((el) => Number(el.getAttribute('aria-posinset'))),
    )
/** The scroller's offsets. */
const virtualizerScroll = (scroller: Scope) =>
  scroller.evaluate((node) => {
    const el = node as unknown as VirtualizerNode
    return {
      top: Math.round(el.scrollTop),
      left: Math.round(el.scrollLeft),
      bottom: Math.round(el.scrollHeight - el.clientHeight - el.scrollTop),
    }
  })
/** Where `el` sits in the scroller's padding box: its top, centre and bottom edges, in px. */
async function virtualizerPlace(el: Scope, scroller: Scope) {
  const a = await el.boundingBox()
  const b = await scroller.boundingBox()
  if (!a || !b) return null
  return {
    top: Math.round(a.y - b.y - 1),
    center: Math.round(a.y + a.height / 2 - (b.y + b.height / 2)),
    bottom: Math.round(b.y + b.height - 1 - (a.y + a.height)),
  }
}
/** Waits until `el`'s `edge` is within 2px of the scroller's. */
const virtualizerAligned = (
  el: Scope,
  scroller: Scope,
  edge: 'top' | 'center' | 'bottom',
  step: string,
) =>
  until(
    el.page(),
    async () => {
      const place = await virtualizerPlace(el, scroller)
      return place !== null && Math.abs(place[edge]) <= 2
    },
    true,
    () => `${step}: the row's ${edge} is not at the scroller's ${edge}`,
  )
/** The focused element's `aria-colindex` and its row's `aria-rowindex`. */
const virtualizerFocusedCell = (page: Page) =>
  page.evaluate(() => {
    const active = (globalThis as unknown as Record<string, any>).document.activeElement
    return `${active?.closest('[role=row]')?.getAttribute('aria-rowindex')},${active?.getAttribute('aria-colindex')}`
  })
const cropArea = (page: Page) => page.locator('.host [aria-roledescription="crop area"]')
/** The crop readout `x 1, y 2, width 3, height 4` as numbers. */
const cropReadout = async (page: Page) => {
  const text =
    (await page.locator('.host .muted', { hasText: 'width' }).first().textContent()) ?? ''
  const m = text.match(/x (\d+), y (\d+), width (\d+), height (\d+)/)
  return m ? { x: +m[1], y: +m[2], width: +m[3], height: +m[4] } : null
}
const searchParts = (page: Page, label: string) => ({
  host: page.locator('.host'),
  input: page.locator('.host').getByRole('searchbox', { name: label }),
  clear: page.locator('.host').getByRole('button', { name: 'Clear search' }),
})
const clearCountIs = (clear: Scope, want: number, step: string) =>
  until(
    clear.page(),
    () => clear.count(),
    want,
    (got) => `${step}: ${got} Clear buttons, expected ${want}`,
  )
// Cascader: an item is named by its text; a column's items read from its `.cascader-item-text`s.
const cascaderItem = (scope: Pick<Page, 'getByRole'>, name: string) =>
  scope.getByRole('treeitem', { name, exact: true })
const cascaderColumnsAre = (tree: Scope, want: string[][], step: string) =>
  until(
    tree.page(),
    () =>
      tree
        .locator('.cascader-column')
        .evaluateAll((columns) =>
          columns.map((column) =>
            [...column.querySelectorAll('.cascader-item-text')].map(
              (text) => text.textContent?.trim() ?? '',
            ),
          ),
        ),
    want,
    (got) => `${step}: the columns show ${JSON.stringify(got)}`,
  )
const cascaderFocusIs = (page: Page, text: string, step: string) =>
  page
    .waitForFunction(
      (want) => {
        const active = (globalThis as unknown as Record<string, any>).document.activeElement
        return (
          active?.getAttribute('role') === 'treeitem' &&
          active.querySelector('.cascader-item-text')?.textContent?.trim() === want
        )
      },
      text,
      { timeout: 3000 },
    )
    .catch(() => {
      throw new Error(`${step} did not move focus to ${text}`)
    })
/** The Input's selection as `start,end`. */
const selectionOf = (input: Scope) =>
  input.evaluate((el) => {
    const field = el as unknown as { selectionStart: number; selectionEnd: number }
    return `${field.selectionStart},${field.selectionEnd}`
  })
const forget = (page: Page, key: string) => page.evaluate((k) => localStorage.removeItem(k), key)
/** A choice an earlier page of the context kept is dropped, and the page is loaded again. */
const fromSystem = async (page: Page, key: string) => {
  await forget(page, key)
  await page.reload()
}
const attributeIs = (el: Scope, name: string, want: string | null, step: string) =>
  until(
    el.page(),
    () => el.getAttribute(name),
    want,
    (got) => `${step}: ${name} is ${got}, expected ${want}`,
  )
/** The inputs of a PaymentCard example, by their autofill tokens. */
const cardParts = (page: Page) => {
  const input = (token: string) => page.locator(`.host input[autocomplete=${token}]`)
  return {
    number: input('cc-number'),
    expiry: input('cc-exp'),
    cvc: input('cc-csc'),
    brand: page.locator('.host .payment-card-brand-line'),
    error: (text: string, step: string) =>
      page
        .locator('.host .error:visible', { hasText: text })
        .waitFor({ timeout: 3000 })
        .catch(() => {
          throw new Error(`${step}: no message "${text}"`)
        }),
    focusIs: (el: Scope, step: string) =>
      until(
        page,
        () =>
          el.evaluate((node) => node === (node as unknown as MaskedNode).ownerDocument.activeElement),
        true,
        () => `${step}: focus is elsewhere`,
      ),
  }
}
/** A date a year from now, as the expiry input shows it. */
const cardExpiry = () => `12/${String(new Date().getFullYear() + 1).slice(2)}`
const focusedReads = (page: Page, want: string, step: string) =>
  until(
    page,
    () => page.evaluate('document.activeElement?.textContent?.trim()') as Promise<string>,
    want,
    (got) => `${step}: focus is on "${got}", expected "${want}"`,
  )
const textIncludes = (el: Scope, want: string, step: string) =>
  until(
    el.page(),
    async () => ((await el.textContent()) ?? '').includes(want),
    true,
    () => `${step}: the text does not include "${want}"`,
  )
const panelWidthNear = (panel: Scope, want: number, step: string) =>
  until(
    panel.page(),
    async () => Math.abs((await panel.boundingBox())!.width - want) <= 1.5,
    true,
    () => `${step}: the panel is not ${want}px wide`,
  )
/** The class list of the focused element, for a stepper's Panel taking focus after a move. */
const focusedHasClass = (page: Page, name: string, step: string) =>
  until(
    page,
    () =>
      page.evaluate(
        (n) =>
          (
            globalThis as unknown as { document: { activeElement: SegmentNode | null } }
          ).document.activeElement
            ?.getAttribute('class')
            ?.split(' ')
            .includes(n) ?? false,
        name,
      ),
    true,
    () => `${step}: focus is not on the .${name}`,
  )
/** A stepper Title's text without the visually hidden state text (", completed"). */
const stepTitle = (el: unknown) =>
  ((el as SegmentNode).textContent ?? '').trim().replace(/(, (completed|error|optional))+$/, '')
const stepperCurrent = (page: Page) =>
  page.locator('.host .stepper-item[data-current] .stepper-title').first().evaluate(stepTitle)
/** The Title of the focused stepper Trigger. */
const focusedStepIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () =>
      page.evaluate(() => {
        const el = (globalThis as unknown as { document: { activeElement: unknown } }).document
          .activeElement as { querySelector?(selector: string): SegmentNode | null } | null
        const text = (el?.querySelector?.('.stepper-title')?.textContent ?? '').trim()
        return text.replace(/(, (completed|error|optional))+$/, '')
      }),
    want,
    (got) => `${step}: focus is on "${got}", expected ${want}`,
  )
const stepperCurrentIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () => stepperCurrent(page),
    want,
    (got) => `${step}: the current step is ${got}, expected ${want}`,
  )
interface BreadcrumbNode {
  tagName: string
  textContent: string | null
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
  querySelector(selector: string): unknown
  contains(node: unknown): boolean
  ownerDocument: { activeElement: unknown }
}
const breadcrumbNav = (page: Page) =>
  page.locator('.host').getByRole('navigation', { name: 'Breadcrumb' })
const breadcrumbLevels = (page: Page) =>
  breadcrumbNav(page)
    .getByRole('listitem')
    .evaluateAll((items) =>
      (items as unknown as BreadcrumbNode[]).map((item) => (item.textContent ?? '').trim()),
    )
const breadcrumbLevelsAre = (page: Page, want: string[], step: string) =>
  until(
    page,
    () => breadcrumbLevels(page),
    want,
    (got) => `${step}: the levels are ${got.join(' / ')}, expected ${want.join(' / ')}`,
  )
const breadcrumbCurrent = (page: Page) =>
  breadcrumbNav(page)
    .locator('[aria-current]')
    .evaluateAll(
      (els, html) =>
        (els as unknown as BreadcrumbNode[]).map(
          (el) =>
            `${html && el.tagName === 'HAMUR-BREADCRUMB-PAGE' ? 'span' : el.tagName.toLowerCase()} ${el.getAttribute('aria-current')} ${(el.textContent ?? '').trim()}`,
        ),
      isHtml(),
    )
async function breadcrumbSeparatorsOk(page: Page, count: number, text: string | null) {
  const separators = await breadcrumbNav(page)
    .locator(isHtml() ? 'hamur-breadcrumb-separator' : 'ol > li[aria-hidden]')
    .evaluateAll((els) =>
      (els as unknown as BreadcrumbNode[]).map(
        (el) =>
          [
            el.getAttribute('aria-hidden'),
            (el.textContent ?? '').trim(),
            !!el.querySelector('svg'),
          ] as const,
      ),
    )
  if (separators.length !== count)
    throw new Error(`${separators.length} hidden separators, expected ${count}`)
  for (const [hidden, got, icon] of separators) {
    if (hidden !== 'true') throw new Error(`a Separator has aria-hidden="${hidden}"`)
    if (text !== null && got !== text)
      throw new Error(`a Separator reads "${got}", expected "${text}"`)
    if (text === null && (!icon || got !== '')) throw new Error('a Separator is not the icon alone')
  }
}
async function breadcrumbTabOrder(page: Page, names: string[]) {
  await breadcrumbNav(page).locator('a, button').first().focus()
  for (const [i, name] of names.entries()) {
    if (i > 0) await page.keyboard.press('Tab')
    const got = await activeName(page)
    if (got !== name) throw new Error(`Tab stop ${i + 1} is ${got}, expected ${name}`)
  }
  await page.keyboard.press('Tab')
  const inside = await breadcrumbNav(page).evaluate((el) => {
    const nav = el as unknown as BreadcrumbNode
    return nav.contains(nav.ownerDocument.activeElement)
  })
  if (inside) throw new Error(`Tab after ${names.at(-1)} stays in the trail`)
}
// Tags Input and Tag Group: a tag is a row named by its text; the focused element is a row or the
// TagEditInput inside one.
const tagTexts = (scope: Scope) =>
  scope
    .locator('[role=row]')
    .evaluateAll((els) =>
      (els as unknown as SegmentNode[]).map(
        (el) =>
          (el as unknown as { querySelector(s: string): SegmentNode | null })
            .querySelector('.tags-input-text, .tag-group-text')
            ?.textContent?.trim() ?? '',
      ),
    )
const tagsAre = (scope: Scope, want: string[], step: string) =>
  until(
    scope.page(),
    () => tagTexts(scope),
    want,
    (got) => `${step}: the tags are ${got.join(', ') || 'none'}, expected ${want.join(', ')}`,
  )
const focusedTagIs = (page: Page, text: string, step: string) =>
  page
    .waitForFunction(
      (want) => {
        const active = (globalThis as unknown as Record<string, any>).document.activeElement
        return (
          active?.getAttribute('role') === 'row' &&
          active.querySelector('.tags-input-text, .tag-group-text')?.textContent?.trim() === want
        )
      },
      text,
      { timeout: 3000 },
    )
    .catch(() => {
      throw new Error(`${step} did not move focus to the tag ${text}`)
    })
const isFocused = (el: Scope) =>
  el.evaluate(
    (node) =>
      node ===
      (node as unknown as { ownerDocument: { activeElement: unknown } }).ownerDocument
        .activeElement,
  )
const focusIsOn = (el: Scope, step: string) =>
  until(
    el.page(),
    () => isFocused(el),
    true,
    () => `${step}: focus is elsewhere`,
  )
// Tour: the popup is `.tour-popup` in the Portal; a step is read from its Title and Progress.
const tourStepIs = async (page: Page, title: string, progress: string, step: string) => {
  const popup = page.locator('.tour-popup')
  await textIs(popup.locator('.popover-title'), title, step)
  await textIs(popup.locator('.tour-progress'), progress, step)
}
const tourClosed = (page: Page, step: string) =>
  page
    .locator('.tour-popup')
    .waitFor({ state: 'detached', timeout: 3000 })
    .catch(() => {
      throw new Error(`${step} did not close the tour`)
    })
const countIs = (scope: Scope, want: number, step: string) =>
  until(
    scope.page(),
    () => scope.count(),
    want,
    (got) => `${step}: ${got} found, expected ${want}`,
  )
/** The Spotlight sits on the target's box grown by the Root's 8px `spotlightPadding`, clamped to
the viewport. */
const spotlightAround = (page: Page, target: Scope, step: string) =>
  until(
    page,
    async () => {
      const [s, t] = await Promise.all([
        page.locator('.tour-spotlight').boundingBox(),
        target.boundingBox(),
      ])
      const view = page.viewportSize()
      if (!s || !t || !view) return false
      const left = Math.max(0, t.x - 8)
      const top = Math.max(0, t.y - 8)
      const right = Math.min(view.width, t.x + t.width + 8)
      const bottom = Math.min(view.height, t.y + t.height + 8)
      return (
        Math.abs(s.x - left) <= 1 &&
        Math.abs(s.y - top) <= 1 &&
        Math.abs(s.x + s.width - right) <= 1 &&
        Math.abs(s.y + s.height - bottom) <= 1
      )
    },
    true,
    () => `${step}: the spotlight is not on the target grown by 8px`,
  )
const describedBy = (popup: Scope, target: Scope, want: boolean, step: string) =>
  until(
    target.page(),
    async () => {
      const id = await popup.locator('.muted').first().getAttribute('id')
      const tokens = ((await target.getAttribute('aria-describedby')) ?? '').split(' ')
      return !!id && tokens.includes(id)
    },
    want,
    () => `${step}: the target is ${want ? 'not ' : ''}described by the step's Description`,
  )
// Floating Panel: the Popup is `.floating-panel` in the Portal, placed by its inline `left` and
// `top` in the viewport; boxes are compared to the pixel, as a drag lands on whole pixels.
interface PanelBox {
  x: number
  y: number
  width: number
  height: number
}
const panelBox = async (panel: Scope) => {
  const box = (await panel.boundingBox())!
  return { x: box.x, y: box.y, width: box.width, height: box.height }
}
const panelBoxIs = (panel: Scope, want: Partial<PanelBox>, step: string) =>
  until(
    panel.page(),
    async () => {
      const box = await panelBox(panel)
      return Object.entries(want).every(
        ([key, value]) => Math.abs(box[key as keyof PanelBox] - value!) <= 1,
      )
    },
    true,
    () => `${step}: the panel is not at ${JSON.stringify(want)}`,
  )
const panelViewport = (page: Page) =>
  page.evaluate(() => {
    const root = (globalThis as unknown as Record<string, any>).document.documentElement
    return { width: root.clientWidth as number, height: root.clientHeight as number }
  })
/** A mouse drag from the middle of `from` by `dx`, `dy`, in steps so the pointer moves. */
async function panelDrag(page: Page, from: Scope, dx: number, dy: number, fx = 0.5, fy = 0.5) {
  const box = (await from.boundingBox())!
  const x = box.x + box.width * fx
  const y = box.y + box.height * fy
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 5 })
  await page.mouse.up()
}
// Media Player: the Root is `.media-player` in the host, over the example's own media element;
// the element is read for what the parts must have written to it.
interface MediaNode {
  tagName: string
  querySelector(selector: string): unknown
}
const mediaRead = (root: Scope, path: string) =>
  root.evaluate(
    (el, keys) =>
      keys
        .split('.')
        .reduce<unknown>(
          (value, key) => (value as Record<string, unknown> | null)?.[key],
          (el as unknown as MediaNode).querySelector('video, audio'),
        ),
    path,
  )
const mediaIs = (root: Scope, path: string, want: unknown, step: string) =>
  until(
    root.page(),
    () => mediaRead(root, path),
    want,
    (got) => `${step}: the media's ${path} is ${got}, expected ${want}`,
  )
const mediaTimeIs = (root: Scope, type: string, want: string, step: string) =>
  until(
    root.page(),
    async () =>
      (
        await root
          .locator(`${isHtml() ? '' : 'time'}[data-type=${type}] [aria-hidden=true]`)
          .first()
          .textContent()
      )?.trim() ?? null,
    want,
    (got) => `${step}: the ${type} time reads "${got}", expected "${want}"`,
  )
async function mediaPlayPause(root: Scope) {
  const button = root.getByRole('button', { name: 'Play', exact: true })
  await button.click()
  await attributeIs(root, 'data-playing', '', 'Play')
  await mediaIs(root, 'paused', false, 'Play')
  const pause = root.getByRole('button', { name: 'Pause', exact: true })
  await pause.click()
  await attributeIs(root, 'data-paused', '', 'Pause')
  await mediaIs(root, 'paused', true, 'Pause')
  await attributeIs(root, 'data-idle', null, 'Pause')
}
async function mediaMute(root: Scope) {
  await root.getByRole('button', { name: 'Mute', exact: true }).click()
  await attributeIs(root, 'data-muted', '', 'Mute')
  await mediaIs(root, 'muted', true, 'Mute')
  await root.getByRole('button', { name: 'Unmute', exact: true }).click()
  await attributeIs(root, 'data-muted', null, 'Unmute')
  await mediaIs(root, 'muted', false, 'Unmute')
}
async function mediaVolume(root: Scope) {
  const volume = root.getByRole('slider', { name: 'Volume' })
  await inputValueIs(volume, '1', 'on mount')
  await volume.focus()
  await volume.press('ArrowLeft')
  await volume.press('ArrowLeft')
  await inputValueIs(volume, '0.9', 'ArrowLeft twice on the Volume')
  await mediaIs(root, 'volume', 0.9, 'ArrowLeft twice on the Volume')
}
const mediaNoError = async (root: Scope, step: string) => {
  const error = isHtml() ? '.media-player-error:not([hidden])' : '.media-player-error'
  if (await root.locator(error).count()) throw new Error(`${step}: the Error is rendered`)
  await attributeIs(root, 'data-error', null, step)
}
// Mention Input: the popup is portalled, so the listbox is read from the page.
interface FocusNode {
  ownerDocument: { activeElement: unknown }
}
// Whitespace is the template's: Vue, Svelte and Angular keep the spaces around an item's text.
const mentionOptionsAre = (page: Page, want: string[], step: string) =>
  until(
    page,
    async () =>
      (await page.locator('[role=listbox] [role=option]').allTextContents()).map((t) =>
        t.replace(/\s+/g, ''),
      ),
    want.map((t) => t.replace(/\s+/g, '')),
    (got) => `${step}: the options are ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`,
  )
const mentionClosed = (page: Page, step: string) =>
  until(
    page,
    () => page.locator('[role=listbox]').count(),
    0,
    () => `${step}: the suggestions are still open`,
  )
/** Waits until a Token Field holds `text` with just `tokens` in it; its zero-width guards are left out. */
const tokenFieldIs = (field: Scope, text: string, tokens: string[], step: string) =>
  until(
    field.page(),
    async () => [
      ((await field.textContent()) ?? '').replaceAll('\u200b', ''),
      ...(await field.locator('[data-token]').allTextContents()),
    ],
    [text, ...tokens],
    (got) =>
      `${step}: the field and its tokens are ${JSON.stringify(got)}, expected ${JSON.stringify([text, ...tokens])}`,
  )
interface InfiniteNode {
  textContent: string | null
  scrollTop: number
  scrollHeight: number
  clientHeight: number
  getAttribute(name: string): string | null
  querySelector(selector: string): InfiniteNode | null
  getBoundingClientRect(): { top: number }
  ownerDocument: { activeElement: InfiniteNode | null }
}
const infiniteArticles = (page: Page) =>
  page.locator(`.host .infinite-scroll [role=feed] ${isHtml() ? '[role=article]' : 'article'}`)
const infiniteScroller = (page: Page) => page.locator('.host .infinite-scroll-scroller')
const infiniteCountIs = (page: Page, want: number, step: string) =>
  until(
    page,
    () => infiniteArticles(page).count(),
    want,
    (got) => `${step}: ${got} articles, expected ${want}`,
  )
const infiniteToBottom = (page: Page) =>
  infiniteScroller(page).evaluate((node) => {
    const box = node as unknown as InfiniteNode
    box.scrollTop = box.scrollHeight
  })
const infiniteToTop = (page: Page) =>
  infiniteScroller(page).evaluate((node) => {
    ;(node as unknown as InfiniteNode).scrollTop = 0
  })
/** The title of the article that holds focus. */
const infiniteFocusTitle = (page: Page) =>
  page.evaluate(() => {
    const doc = (globalThis as unknown as { document: { activeElement: InfiniteNode | null } })
      .document
    return doc.activeElement?.querySelector('h4')?.textContent?.trim() ?? null
  })
const infiniteFocusIs = (page: Page, want: string, step: string) =>
  until(
    page,
    () => infiniteFocusTitle(page),
    want,
    (got) => `${step}: focus is on "${got}", expected "${want}"`,
  )
const infiniteStatus = async (page: Page) =>
  ((await page.locator('.host .infinite-scroll [role=status]').textContent()) ?? '').replace(
    /\u2060/g,
    '',
  )
const infiniteStatusHas = (page: Page, want: string, step: string) =>
  until(
    page,
    async () => (await infiniteStatus(page)).includes(want),
    true,
    () => `${step}: the status region does not say "${want}"`,
  )
/** Scrolls to the bottom until `count` articles are shown, one load at a time. */
async function infiniteLoadTo(page: Page, counts: number[], step: string) {
  for (const count of counts) {
    await infiniteToBottom(page)
    await infiniteCountIs(page, count, `${step} (${count})`)
  }
}

interface OverflowNode {
  children: ArrayLike<OverflowNode>
  textContent: string | null
  style: { width: string }
  hasAttribute(name: string): boolean
  querySelector(selector: string): OverflowNode | null
}
/** Sets the width of the frame, which the reader would drag. */
const overflowResize = (page: Page, width: number) =>
  page
    .locator('.host .overflow-list-frame')
    .evaluate((node, px) => ((node as unknown as OverflowNode).style.width = `${px}px`), width)
/** The Items the Root shows, then the ones it hides, by their text. */
const overflowSplit = (page: Page) =>
  page.locator('.host .overflow-list-frame').evaluate((node) => {
    const root = (node as unknown as OverflowNode).querySelector(
      '.overflow-list, .overflow-list-toolbar',
    )!
    const shown: string[] = []
    const hidden: string[] = []
    for (let i = 0; i < root.children.length; i++) {
      const child = root.children[i]
      if (child.querySelector('[aria-haspopup]') || child.hasAttribute('data-hidden-count'))
        continue
      ;(child.hasAttribute('hidden') ? hidden : shown).push(child.textContent!.trim())
    }
    return { shown, hidden }
  })
const overflowIndicator = (page: Page) => page.locator('.host [data-hidden-count]')
const overflowMenuItems = (page: Page) =>
  page
    .locator('[role=menu] [role=menuitem]')
    .evaluateAll((nodes) =>
      nodes.map((node) => (node as unknown as OverflowNode).textContent!.trim()),
    )
/** The split once it has held for four reads in a row: a pass may take a few frames to converge. */
async function overflowSettled(page: Page) {
  let last = JSON.stringify(await overflowSplit(page))
  let same = 0
  const end = Date.now() + 3000
  while (same < 4 && Date.now() < end) {
    await page.waitForTimeout(60)
    const now = JSON.stringify(await overflowSplit(page))
    same = now === last ? same + 1 : 0
    last = now
  }
  return JSON.parse(last) as Awaited<ReturnType<typeof overflowSplit>>
}
/** Narrows the frame until the Root hides at least one Item, and returns the settled split. */
async function overflowNarrow(page: Page, width: number, step: string) {
  await overflowResize(page, width)
  await until(
    page,
    async () => (await overflowSplit(page)).hidden.length > 0,
    true,
    () => `${step}: no Item is hidden at ${width}px`,
  )
  return overflowSettled(page)
}
/** Opens the Indicator's menu with a click and checks that it lists the hidden Items in order. */
async function overflowOpenMenu(page: Page, hidden: string[], step: string) {
  await overflowIndicator(page).locator('button').click()
  await page.waitForSelector('[role=menu]', { timeout: 3000 })
  await until(
    page,
    () => overflowMenuItems(page),
    hidden,
    (got) => `${step}: the menu lists ${got.join(', ')}, expected ${hidden.join(', ')}`,
  )
}
async function overflowCloseMenu(page: Page) {
  await page.keyboard.press('Escape')
  await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
}

/** The hidden part's box: one pixel, clipped and out of the flow, with the words still in the DOM. */
async function visuallyHiddenBox(hidden: Scope, words: string, step: string) {
  const box = await hidden.boundingBox()
  if (!box || box.width > 1.5 || box.height > 1.5)
    throw new Error(`${step}: the box is ${box?.width} by ${box?.height}, expected 1 by 1`)
  const style = await hidden.evaluate((el) => {
    const css = getComputedStyle(el)
    return `${css.position} ${css.clipPath} ${css.overflow}`
  })
  if (style !== 'absolute inset(50%) hidden') throw new Error(`${step}: style ${style}`)
  const text = (await hidden.textContent())?.trim()
  if (text !== words) throw new Error(`${step}: text "${text}", expected "${words}"`)
}

/** Angular schedules its change detection a frame later, so the reveal is waited for. */
async function skipNavSettle(link: Scope, revealed: boolean) {
  await link.evaluate(
    (el, want) =>
      new Promise<void>((done) => {
        const start = Date.now()
        const poll = () =>
          el.hasAttribute('data-revealed') === want || Date.now() - start > 2000
            ? done()
            : requestAnimationFrame(poll)
        poll()
      }),
    revealed,
  )
}

/** The skip link shown: no longer one pixel, a real box on top of what is under its centre. */
async function skipNavRevealed(link: Scope, step: string) {
  await skipNavSettle(link, true)
  const box = await link.boundingBox()
  if (!box || box.width < 40 || box.height < 16)
    throw new Error(`${step}: the box is ${box?.width} by ${box?.height}, expected a shown link`)
  const revealed = await link.getAttribute('data-revealed')
  if (revealed === null) throw new Error(`${step}: no data-revealed`)
  const top = await link.evaluate((el) => {
    const rect = el.getBoundingClientRect()
    return document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2) === el
  })
  if (!top) throw new Error(`${step}: something covers the shown link`)
  const focused = await link.evaluate((el) => el === document.activeElement)
  if (!focused) throw new Error(`${step}: the link does not have focus`)
}

/** The text of a live region of the example, polled: the part writes it in a microtask or after 200 ms. */
async function liveRegionText(page: Page, role: 'status' | 'alert', within: string, want: string) {
  const region = page.locator(`${within} [role="${role}"][aria-live]`)
  await region.waitFor({ state: 'attached', timeout: 3000 })
  await page
    .waitForFunction(
      ([selector, text]) => document.querySelector(selector)?.textContent?.trim() === text,
      [`${within} [role="${role}"][aria-live]`, want] as const,
      { timeout: 3000 },
    )
    .catch(async () => {
      const got = (await region.textContent())?.trim()
      throw new Error(`the ${role} region holds "${got}", expected "${want}"`)
    })
}

async function liveRegionEmpty(page: Page, role: 'status' | 'alert', within: string, step: string) {
  const text = (await page.locator(`${within} [role="${role}"][aria-live]`).textContent())?.trim()
  if (text) throw new Error(`${step}: the ${role} region holds "${text}", expected it empty`)
}

/** After activation: the focus is on the target, which holds tabindex -1 until it blurs. */
async function skipNavTarget(page: Page, id: string) {
  const state = await page.evaluate((targetId) => {
    const el = document.getElementById(targetId)!
    return {
      focused: el === document.activeElement,
      tabindex: el.getAttribute('tabindex'),
      ring: el.matches(':focus-visible'),
    }
  }, id)
  if (!state.focused) throw new Error(`the focus is not on #${id} after Enter`)
  if (state.tabindex !== '-1') throw new Error(`#${id} has tabindex ${state.tabindex}, expected -1`)
  return `tabindex ${state.tabindex}, focus-visible ${state.ring}`
}

const scrollFrame = (frame: ReturnType<Page['locator']>, top: number) =>
  frame.evaluate((el, to) => {
    ;(el as unknown as { scrollTop: number }).scrollTop = to
  }, top)

const storiesOf = (page: Page) => {
  const root = page.locator('.stories')
  const shown = root.locator('.stories-slide:not([hidden])')
  const button = (name: string) => root.getByRole('button', { name, exact: true })
  return {
    root,
    button,
    isShown: (index: number, count: number, step: string) =>
      attributeIs(shown, 'aria-label', `Story ${index} of ${count}`, step),
    /** How much of the item with this segment has passed. */
    progress: async (index: number) =>
      Number(
        await root
          .locator('.stories-segment')
          .nth(index)
          .evaluate((el) => el.style.getPropertyValue('--stories-progress')),
      ),
  }
}
const loadingOverlayOf = (page: Page) => {
  const root = page.locator('.host .loading-overlay')
  return {
    root,
    content: root.locator('.loading-overlay-content'),
    overlay: root.locator('.loading-overlay-veil, .loading-overlay-veil-tall'),
    status: root.locator('[role=status]'),
    note: page.locator('.host .loading-overlay-note').last(),
  }
}
const rollingNumberIs = (page: Page, root: Locator, text: string) =>
  until(
    page,
    () =>
      root.evaluate((el) =>
        el.hasAttribute('data-changing')
          ? 'moving'
          : [
              el.querySelector('[data-slot=rolling-number-value]')?.textContent,
              el.querySelector('[data-slot=rolling-number-display]')?.textContent?.replace(/\s/g, ''),
            ].join('|'),
      ),
    `${text}|${text}`,
    (got) => `the rolling number reads ${got}`,
  )

const cameraOf = (page: Page) => {
  const root = page.locator('.camera-capture')
  const button = (name: string) => root.getByRole('button', { name, exact: true })
  const statusIs = (want: string, step: string) => attributeIs(root, 'data-status', want, step)
  const take = async () => {
    await statusIs('live', 'the camera')
    await attributeIs(button('Take photo'), 'aria-disabled', null, 'the first frame')
    await button('Take photo').click()
    await statusIs('captured', 'Take photo')
    await root.getByRole('img').waitFor()
  }
  return { button, statusIs, take }
}
const zoomableViewOf = (page: Page) => {
  const root = page.locator('.host .zoomable-view')
  const button = (name: string) => root.getByRole('button', { name, exact: true })
  return {
    viewport: root.locator('.zoomable-view-viewport'),
    content: root.locator('.zoomable-view-content'),
    zoomIn: button('Zoom in'),
    zoomOut: button('Zoom out'),
    reset: button('Reset zoom'),
    pan: (direction: string) => button(`Pan ${direction}`),
  }
}
const zoomIs = (content: Scope, want: string, step: string) =>
  until(
    content.page(),
    () =>
      content.evaluate((node) =>
        (
          node as unknown as { style: { getPropertyValue(name: string): string } }
        ).style.getPropertyValue('--zoomable-view-zoom'),
      ),
    want,
    (got) => `${step}: the zoom is ${got}, expected ${want}`,
  )
const headerOf = (page: Page) => ({
  frame: page.locator('.host .header-frame'),
  rows: page.locator('.host .header-row'),
})

const headerRowIsAtTop = (page: Page, index: number) => {
  const { frame, rows } = headerOf(page)
  return until(
    page,
    async () => {
      const outer = await frame.boundingBox()
      const row = await rows.nth(index).boundingBox()
      return outer && row ? Math.round(row.y - outer.y) : null
    },
    1,
    (got) => `row ${index} is ${got}px below the top of the frame`,
  )
}

async function stickyBackToTop(page: Page, role: 'link' | 'button') {
  const control = page.locator('.host .sticky-top')
  const frame = page.locator('.host .sticky-frame')
  await attributeIs(control, 'data-hidden', '', 'on mount')
  await scrollFrame(frame, 500)
  await attributeIs(control, 'data-hidden', null, 'a scroll past the sentinel')
  await page.locator('.host').getByRole(role, { name: 'Back to top' }).click()
  await attributeIs(control, 'data-hidden', '', 'back at the top')
  const focused = await page.locator('.host h3').evaluate((el) => el.matches(':focus'))
  if (!focused) throw new Error('the heading did not take focus')
  return `hidden at the top, shown past the sentinel; the ${role} leads back and focuses the heading`
}

/** The Sidebar examples' parts, inside the example. */
const sidebarOf = (page: Page) => {
  const host = page.locator('.host')
  return {
    root: host.locator('.sidebar').first(),
    panel: host.locator('.sidebar-panel').first(),
    handle: host.getByRole('separator'),
    trigger: host.getByRole('button', { name: 'Sidebar', exact: true }),
  }
}
const isNarrow = (page: Page) => page.viewportSize()!.width < 768
/** Under the drawer query: the Trigger opens a modal dialog that keeps Tab inside and closes on Escape back to the Trigger. */
async function sidebarDrawer(
  page: Page,
  trigger: Scope,
  name: string,
  inside?: (dialog: Scope) => Promise<void>,
) {
  const dialog = page.getByRole('dialog', { name })
  if (await dialog.count()) throw new Error('the drawer is open on load')
  await attributeIs(trigger, 'aria-haspopup', 'dialog', 'under the drawer query')
  await trigger.click()
  await dialog.waitFor({ timeout: 3000 })
  await attributeIs(dialog, 'aria-modal', 'true', 'the open drawer')
  await until(
    page,
    () => dialog.evaluate((el) => el.contains(el.ownerDocument.activeElement)),
    true,
    () => 'focus did not move into the open drawer',
  )
  await inside?.(dialog)
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    if (!(await dialog.evaluate((el) => el.contains(el.ownerDocument.activeElement))))
      throw new Error(`Tab ${i + 1} left the drawer`)
  }
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden', timeout: 3000 })
  if (!(await trigger.evaluate((el) => el === el.ownerDocument.activeElement)))
    throw new Error('Escape did not return focus to the Trigger')
}
/** A CalendarHeatmap's day cell, padding included. */
const heatmapCell = (page: Page, date: string) =>
  page.locator(`.host [role=grid] [role=gridcell][data-date="${date}"]`)
/** Focuses `from`, presses `key` and checks focus moved to `to`. */
async function heatmapKey(page: Page, from: string, key: string, to: string) {
  await heatmapCell(page, from).focus()
  await page.keyboard.press(key)
  await until(
    page,
    () => isFocused(heatmapCell(page, to)),
    true,
    () => `${key} from ${from} did not focus ${to}`,
  )
}
/** The open Lightbox: the modal dialog its Popup is, and its parts. */
const lightboxOf = (page: Page) => {
  const dialog = page.getByRole('dialog', { name: 'Image viewer' })
  return {
    dialog,
    value: dialog.locator('.lightbox-value'),
    viewport: dialog.locator('.lightbox-viewport'),
    status: dialog.locator('[role=status]'),
    image: dialog
      .locator(
        '.lightbox-slide[data-current] img.lightbox-image, .lightbox-slide[data-current] .lightbox-image img',
      )
      .first(),
    control: (name: string) => dialog.getByRole('button', { name, exact: true }),
    /** Next, or ArrowRight where the example hides the arrows (a narrow screen swipes instead). */
    async next() {
      const next = dialog.getByRole('button', { name: 'Next image', exact: true })
      if (await next.isVisible()) await next.click()
      else await page.keyboard.press('ArrowRight')
    },
  }
}
const lightboxTrigger = (page: Page, name: string) =>
  page.locator('.host').getByRole('button', { name, exact: true })
/** A touch swipe on `target` by `dx`, `dy`, in steps, as the screen sends it. */
async function touchSwipe(page: Page, target: Scope, dx: number, dy: number) {
  const box = (await target.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let step = 1; step <= 8; step++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + (dx * step) / 8, y: y + (dy * step) / 8 }],
    })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await cdp.detach()
}
/** Opens the viewer from the Trigger named `name` and checks the dialog, its focus and its Value. */
async function lightboxOpen(page: Page, name: string, value: string) {
  const trigger = lightboxTrigger(page, name)
  await trigger.click()
  const box = lightboxOf(page)
  await box.dialog.waitFor({ timeout: 3000 })
  await attributeIs(box.dialog, 'aria-modal', 'true', `open from ${name}`)
  await textIs(box.value, value, `open from ${name}`)
  await until(
    page,
    () => isFocused(box.dialog),
    true,
    () => 'the Popup does not have focus on open',
  )
  return box
}
/** Closes the viewer with `close` and checks focus went back to the Trigger named `name`. */
async function lightboxClosed(page: Page, name: string, step: string) {
  await lightboxOf(page).dialog.waitFor({ state: 'hidden', timeout: 3000 })
  await until(
    page,
    () => isFocused(lightboxTrigger(page, name)),
    true,
    () => `${step}: focus is not back on the thumbnail ${name}`,
  )
}
const zoomOf = (image: Scope) =>
  image.evaluate((node) =>
    Number((node as HTMLElement).style.getPropertyValue('--lightbox-zoom') || 1),
  )
const interactions: Record<string, (page: Page) => Promise<string>> = {
  async Switch(page) {
    const root = page.locator('.host [role=switch]').first()
    const before = await root.getAttribute('aria-checked')
    await root.click()
    await page.waitForFunction(
      (b) => document.querySelector('.host [role=switch]')!.getAttribute('aria-checked') !== b,
      before,
    )
    return `aria-checked ${before} -> ${await root.getAttribute('aria-checked')}`
  },
  async SwitchForm(page) {
    const switches = page.locator('.host [role=switch]')
    if ((await switches.count()) !== 2)
      throw new Error(`${await switches.count()} switches, expected 2`)
    const [alerts, digest] = [switches.nth(0), switches.nth(1)]
    const output = page.locator('.host .output')
    const save = page.locator('.host button[type=submit]')
    await attributeIs(alerts, 'aria-checked', 'true', 'on mount')
    await attributeIs(digest, 'aria-checked', 'false', 'on mount')
    await save.click()
    await textIs(output, 'alerts=on', 'Save with the defaults')
    await alerts.click()
    await digest.click()
    await save.click()
    await textIs(output, 'alerts=off&digest=weekly', 'Save with both flipped')
    await digest.focus()
    await page.keyboard.press('Space')
    await attributeIs(digest, 'aria-checked', 'false', 'Space on the digest')
    await save.click()
    await textIs(output, 'alerts=off', 'Save with the digest off')
    return 'on sends alerts=on, off sends alerts=off, the digest sends weekly only when on, Space flips it'
  },
  async SwitchAction(page) {
    const switches = page.locator('.host [role=switch]')
    if ((await switches.count()) !== 2)
      throw new Error(`${await switches.count()} switches, expected 2`)
    const [email, sms] = [switches.nth(0), switches.nth(1)]
    const status = page.locator('.host [role=status]')
    const error = page.locator('.host [role=alert]:visible')
    const pending = (el: Scope) => el.evaluate((node) => node.hasAttribute('data-pending'))
    await attributeIs(email, 'aria-checked', 'true', 'on mount')
    await attributeIs(sms, 'aria-checked', 'false', 'on mount')
    await email.click()
    await attributeIs(email, 'aria-checked', 'false', 'Email pressed, saving')
    await until(
      page,
      () => pending(email),
      true,
      () => 'Email pressed: no data-pending while saving',
    )
    await until(
      page,
      () => pending(email.locator('.thumb')),
      true,
      () => 'Email pressed: the thumb has no data-pending while saving',
    )
    await textIs(status, 'Saving Email alerts…', 'Email pressed')
    await textIs(status, 'Email alerts saved', 'Email saved')
    await until(
      page,
      () => pending(email),
      false,
      () => 'Email saved: data-pending stayed',
    )
    await attributeIs(email, 'aria-checked', 'false', 'Email saved')
    await sms.click()
    await attributeIs(sms, 'aria-checked', 'true', 'SMS pressed, saving')
    await until(
      page,
      () => pending(sms),
      true,
      () => 'SMS pressed: no data-pending while saving',
    )
    await textIs(status, 'SMS alerts not saved', 'SMS failed')
    await attributeIs(sms, 'aria-checked', 'false', 'SMS failed: the switch did not go back')
    await until(
      page,
      () => pending(sms),
      false,
      () => 'SMS failed: data-pending stayed',
    )
    await textIs(
      error,
      'Could not save SMS alerts. The switch is back to its last saved value.',
      'SMS failed',
    )
    await email.focus()
    await page.keyboard.press('Space')
    await attributeIs(email, 'aria-checked', 'true', 'Space on Email')
    await textIs(status, 'Email alerts saved', 'Email saved by keyboard')
    await until(
      page,
      () => error.count(),
      0,
      () => 'a new save left the error showing',
    )
    return 'a switch shows its new value with data-pending while saving, keeps it when saved, goes back with an alert when the save fails'
  },
  async Field(page) {
    const input = page.locator('.host input[type=email]')
    await input.fill('not an email')
    await input.blur()
    await page.waitForSelector('.host .error', { timeout: 3000 })
    const text = (await page.locator('.host .error').first().textContent())?.trim()
    if (!text) throw new Error('the error did not show')
    return `error "${text}"`
  },
  async FieldAsyncValidation(page) {
    const input = page.locator('.host input')
    await attributeIs(input, 'aria-invalid', null, 'on mount')
    await input.click()
    await page.keyboard.type('ab')
    await errorShows(page, 'Use at least 3 characters.', 'typing ab')
    await attributeIs(input, 'aria-invalid', 'true', 'typing ab')
    await page.keyboard.type('a')
    await maskedErrorsAre(page, [], 'typing aba')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('ada')
    await errorShows(page, '"ada" is taken. Try another name.', 'typing ada')
    await attributeIs(input, 'aria-invalid', 'true', 'typing ada')
    await page.keyboard.type('2')
    await maskedErrorsAre(page, [], 'typing ada2')
    await attributeIs(input, 'aria-invalid', null, 'typing ada2')
    return 'ab says at least 3 characters, aba passes, ada waits for the async check and says it is taken with aria-invalid, ada2 clears the error'
  },
  async Form(page) {
    await page.locator('.host input').first().fill('Ada')
    await page.locator('.host button[type=submit]').click()
    await page.waitForSelector('.host .output', { timeout: 3000 })
    return `output ${await page.locator('.host .output').textContent()}`
  },
  async FormAction(page) {
    const input = page.locator('.host input[name=username]')
    if ((await input.inputValue()) !== 'admin')
      throw new Error(`the input starts at "${await input.inputValue()}"`)
    const button = page.locator('.host button[type=submit]')
    await button.click()
    // While the request runs the button is disabled and stays focusable.
    await page.locator('.host button[type=submit][data-disabled]').waitFor({ timeout: 3000 })
    if ((await button.getAttribute('aria-disabled')) !== 'true')
      throw new Error('the pending button is not aria-disabled')
    const error = page.locator('.host .error', { hasText: "'admin' is reserved for system use" })
    await error.waitFor({ timeout: 5000 })
    if ((await input.getAttribute('aria-invalid')) !== 'true')
      throw new Error('the input is not aria-invalid with a server error')
    await page.locator('.host button[type=submit]:not([data-disabled])').waitFor({ timeout: 3000 })
    // Editing the field clears its server error.
    await input.fill('ada')
    await error.waitFor({ state: 'detached', timeout: 3000 })
    return 'pending button disabled, the server error shows on the field, an edit clears it'
  },
  async FormZod(page) {
    const errors = () =>
      page.locator('.host .error').evaluateAll((els) =>
        els
          .map((el) => el.textContent?.trim())
          .filter(Boolean)
          .join(' | '),
      )
    const errorsAre = (want: string) =>
      page
        .waitForFunction(
          (w) =>
            [...document.querySelectorAll('.host .error')]
              .map((el) => el.textContent?.trim())
              .filter(Boolean)
              .join(' | ') === w,
          want,
          { timeout: 3000 },
        )
        .catch(async () => {
          throw new Error(`the errors never read "${want}" (they read "${await errors()}")`)
        })
    const submit = page.locator('.host button[type=submit]')
    await submit.click()
    await errorsAre('Name is required | Age must be a positive number')
    await page.locator('.host').getByRole('textbox', { name: 'Name' }).fill('Ada')
    await page.locator('.host').getByRole('textbox', { name: 'Age' }).fill('abc')
    await submit.click()
    await errorsAre('Age must be a number')
    await page.locator('.host').getByRole('textbox', { name: 'Age' }).fill('36')
    await submit.click()
    await errorsAre('')
    return 'empty fields, a word for the age and a valid form give the schema errors by field'
  },
  async Dialog(page) {
    await page.locator('.host button.button').first().click()
    await page.waitForSelector('[role=dialog]', { timeout: 3000 })
    return 'opened'
  },
  async DialogNested(page) {
    await page.locator('.host button', { hasText: 'View notifications' }).click()
    const dialogs = page.locator('[role=dialog]')
    await dialogs.first().waitFor({ timeout: 3000 })
    await page.locator('[role=dialog] button', { hasText: 'Customize' }).click()
    await page.waitForFunction(() => document.querySelectorAll('[role=dialog]').length === 2)
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('[role=dialog]')].some(
          (d) =>
            d.hasAttribute('data-nested-dialog-open') &&
            getComputedStyle(d).getPropertyValue('--nested-dialogs').trim() === '1',
        ),
      undefined,
      { timeout: 3000 },
    )
    return 'child opens over the parent (data-nested-dialog-open, --nested-dialogs 1)'
  },
  async DialogFocusManagement(page) {
    await page.locator('.host button', { hasText: 'Open feedback' }).click()
    await page.waitForSelector('[role=dialog]', { timeout: 3000 })
    // initialFocus: the second field, not the first tabbable one.
    await page
      .waitForFunction(
        () => document.activeElement?.getAttribute('placeholder') === 'Enter your feedback',
        undefined,
        { timeout: 3000 },
      )
      .catch(() => {
        throw new Error('initial focus is not on the Feedback field')
      })
    return 'opens with focus on the Feedback field'
  },
  async DialogOutsideScroll(page) {
    await page.locator('.host button', { hasText: 'Open dialog' }).click()
    const popup = page.locator('[role=dialog]')
    await popup.waitFor({ timeout: 3000 })
    // initialFocus is the popup itself, so the corner close button is not focused.
    await page.waitForFunction(
      () => document.activeElement?.getAttribute('role') === 'dialog',
      undefined,
      { timeout: 3000 },
    )
    const viewport = page.locator('.outside-scroll-viewport')
    const overflow = await viewport.evaluate((el) => el.scrollHeight - el.clientHeight)
    if (overflow <= 0) throw new Error('the viewport does not scroll')
    await viewport.evaluate((el) => el.scrollTo(0, el.scrollHeight))
    await page.waitForFunction(
      () => (document.querySelector('.outside-scroll-viewport')?.scrollTop ?? 0) > 0,
    )
    await popup.getByRole('button', { name: 'Close' }).click()
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return `popup focused on open, the viewport scrolls ${overflow}px, closed with the corner button`
  },
  async DialogInsideScroll(page) {
    await page.locator('.host button', { hasText: 'Open dialog' }).click()
    const popup = page.locator('[role=dialog]')
    await popup.waitFor({ timeout: 3000 })
    await page.waitForFunction(
      () => !document.querySelector('[role=dialog]')?.hasAttribute('data-starting-style'),
    )
    const box = (await popup.boundingBox())!
    const height = page.viewportSize()!.height
    if (box.y < 0 || box.y + box.height > height + 1)
      throw new Error(`the popup leaves the screen (${box.y} to ${box.y + box.height})`)
    const body = page.locator('.inside-scroll-body')
    const overflow = await body.evaluate((el) => el.scrollHeight - el.clientHeight)
    if (overflow <= 0) throw new Error('the body does not scroll')
    await body.evaluate((el) => el.scrollTo(0, el.scrollHeight))
    await page.waitForFunction(
      () => (document.querySelector('.inside-scroll-body')?.scrollTop ?? 0) > 0,
    )
    await popup.getByRole('button', { name: 'Close' }).click()
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return `popup on screen, its body scrolls ${overflow}px, closed with Close`
  },
  async DialogUncontained(page) {
    await page.locator('.host button', { hasText: 'Open dialog' }).click()
    const popup = page.locator('[role=dialog]')
    await popup.waitFor({ timeout: 3000 })
    // The close button sits outside the visible box, but inside Popup: Tab reaches it.
    const close = popup.getByRole('button', { name: 'Close' })
    await page.waitForFunction(
      () => document.activeElement?.getAttribute('aria-label') === 'Close',
      undefined,
      { timeout: 3000 },
    )
    // The box scales in from 1.05; measure it once the transition is over.
    await page.waitForFunction(
      () => document.querySelector('.uncontained-popup')?.getAnimations().length === 0,
      undefined,
      { timeout: 3000 },
    )
    const [c, p] = await Promise.all([
      close.boundingBox(),
      page.locator('.uncontained-popup').boundingBox(),
    ])
    if (!c || !p) throw new Error('the popup did not render')
    const outside = c.y + c.height <= p.y + 1 || c.x >= p.x + p.width - 1
    if (!outside) throw new Error('the close button is inside the visible popup box')
    await close.click()
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return 'close button outside the box but inside Popup (focused on open), closes the dialog'
  },
  async DialogDetachedTriggersSimple(page) {
    const trigger = page.locator('.host button', { hasText: 'View notifications' })
    await trigger.click()
    const popup = page.locator('[role=dialog]', { hasText: 'Notifications' })
    await popup.waitFor({ timeout: 3000 })
    if ((await trigger.getAttribute('data-popup-open')) === null)
      throw new Error('the detached trigger has no data-popup-open')
    await popup.getByRole('button', { name: 'Close' }).click()
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    await page.waitForFunction(
      () => document.activeElement?.textContent?.trim() === 'View notifications',
    )
    return 'the trigger outside Root opens it (data-popup-open), Close returns focus to it'
  },
  async DialogDetachedTriggersControlled(page) {
    await page.locator('.host button', { hasText: 'Open 3' }).click()
    const title = page.locator('[role=dialog] h2')
    await page.locator('[role=dialog]', { hasText: 'Dialog 3' }).waitFor({ timeout: 3000 })
    await page.keyboard.press('Escape')
    await page.waitForSelector('[role=dialog]', { state: 'detached', timeout: 3000 })
    await page.locator('.host button', { hasText: 'Open programmatically' }).click()
    await page.locator('[role=dialog]', { hasText: 'Dialog 2' }).waitFor({ timeout: 3000 })
    if ((await page.locator('.host #trigger-2').getAttribute('data-popup-open')) === null)
      throw new Error('triggerId did not make Open 2 the active trigger')
    const shown = await title.textContent()
    await page.locator('[role=dialog] button', { hasText: 'Close' }).click()
    await page.waitForSelector('[role=dialog]', { state: 'detached', timeout: 3000 })
    return `Open 3 shows "Dialog 3"; Open programmatically shows "${shown}" with Open 2 active`
  },
  async DialogOpenFromMenu(page) {
    await page.locator('.host button', { hasText: 'Playlist' }).click()
    await page.waitForSelector('[role=menu]', { timeout: 3000 })
    await page.locator('[role=menuitem]', { hasText: 'Details' }).click()
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    const popup = page.locator('[role=dialog]', { hasText: 'Playlist details' })
    await popup.waitFor({ timeout: 3000 })
    return 'the Details item closes the menu and opens the dialog'
  },
  async Menu(page) {
    await page.locator('.host button.button').first().click()
    await page.waitForSelector('[role=menu]', { timeout: 3000 })
    const count = await page.locator('[role=menu] [role=menuitem]').count()
    await page.locator('[role=menuitem]', { hasText: 'Rename' }).click()
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    return `${count} items, closed on item click`
  },
  async FilterableMenu(page) {
    await page.locator('.host button.button').first().click()
    const input = page.getByRole('searchbox', { name: 'Filter labels' })
    await input.waitFor({ timeout: 3000 })
    // The popup focuses the input after it opens (an effect), not in the same frame.
    await page
      .waitForFunction(
        () => document.activeElement?.getAttribute('aria-label') === 'Filter labels',
        undefined,
        { timeout: 3000 },
      )
      .catch(() => {
        throw new Error('the input is not focused on open')
      })
    const before = await page.locator('[role=menu] [role=menuitem]').count()
    await page.keyboard.type('doc')
    await page.waitForFunction(
      () => document.querySelectorAll('[role=menu] [role=menuitem]').length === 1,
      undefined,
      { timeout: 3000 },
    )
    await page.keyboard.type('zzz')
    const empty = page.locator('.muted', { hasText: 'No labels found' })
    await empty.waitFor({ timeout: 3000 })
    return `${before} items, 1 after "doc", empty state after "doczzz"`
  },
  // Upstream's Menu demos.
  async MenuOpenOnHover(page) {
    await page.locator('.host button.button').first().hover()
    const menu = page.locator('[role=menu]')
    await menu.waitFor({ timeout: 3000 })
    const count = await menu.getByRole('menuitem').count()
    return `opened on hover with ${count} items`
  },
  async MenuCheckboxItems(page) {
    await page.locator('.host button.button').first().click()
    const menu = page.locator('[role=menu]')
    const sidebar = menu.getByRole('menuitemcheckbox', { name: 'Sidebar' })
    await sidebar.waitFor({ timeout: 3000 })
    const before = await sidebar.getAttribute('aria-checked')
    await sidebar.click()
    await page.waitForFunction(
      (b) =>
        [...document.querySelectorAll('[role=menuitemcheckbox]')]
          .find((e) => e.textContent?.trim() === 'Sidebar')
          ?.getAttribute('aria-checked') !== b,
      before,
      { timeout: 3000 },
    )
    // A checkbox item keeps the menu open.
    if (!(await menu.count())) throw new Error('the menu closed on a checkbox item')
    const after = await sidebar.getAttribute('aria-checked')
    return `Sidebar aria-checked ${before} -> ${after}, stayed open`
  },
  async MenuRadioItems(page) {
    await page.locator('.host button.button').first().click()
    const menu = page.locator('[role=menu]')
    const name = menu.getByRole('menuitemradio', { name: 'Name' })
    await name.waitFor({ timeout: 3000 })
    const date = menu.getByRole('menuitemradio', { name: 'Date' })
    if ((await date.getAttribute('aria-checked')) !== 'true') throw new Error('Date is not checked')
    await name.click()
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('[role=menuitemradio]')]
          .find((e) => e.textContent?.trim() === 'Name')
          ?.getAttribute('aria-checked') === 'true',
      undefined,
      { timeout: 3000 },
    )
    if ((await date.getAttribute('aria-checked')) !== 'false')
      throw new Error('Date stayed checked')
    return 'Date -> Name, one checked at a time'
  },
  async MenuGroupLabels(page) {
    await page.locator('.host button.button').first().click()
    const menu = page.locator('[role=menu]')
    await menu.waitFor({ timeout: 3000 })
    // Each label names its group.
    const sort = menu.getByRole('group', { name: 'Sort' })
    const workspace = menu.getByRole('group', { name: 'Workspace' })
    const radios = await sort.getByRole('menuitemradio').count()
    const boxes = await workspace.getByRole('menuitemcheckbox').count()
    if (radios !== 3 || boxes !== 3) throw new Error(`${radios} radio and ${boxes} checkbox items`)
    return `group "Sort" with ${radios} radio items, group "Workspace" with ${boxes} checkbox items`
  },
  async MenuSubmenu(page) {
    await page.locator('.host button.button').first().click()
    const trigger = page.getByRole('menuitem', { name: 'Add to Playlist' })
    await trigger.waitFor({ timeout: 3000 })
    await trigger.focus()
    await page.keyboard.press('ArrowRight')
    const item = page.getByRole('menuitem', { name: 'Inside Out' })
    await item.waitFor({ timeout: 3000 })
    const menus = await page.locator('[role=menu]').count()
    if (menus !== 2) throw new Error(`${menus} menus open`)
    await item.click()
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    return 'ArrowRight opened the submenu, its item closed both menus'
  },
  async MenuDetachedTriggersSimple(page) {
    const trigger = page.locator('.host').getByRole('button', { name: 'Project actions' })
    await trigger.click()
    const menu = page.locator('[role=menu]')
    await menu.getByRole('menuitem', { name: 'Move to folder' }).waitFor({ timeout: 3000 })
    if ((await trigger.getAttribute('aria-expanded')) !== 'true')
      throw new Error('the detached trigger is not expanded')
    return 'the detached trigger opened the menu through its handle'
  },
  async MenuDetachedTriggersControlled(page) {
    const host = page.locator('.host')
    const menu = page.locator('[role=menu]')
    await host.getByRole('button', { name: 'Share' }).click()
    await menu.getByRole('menuitem', { name: 'Copy link' }).waitFor({ timeout: 3000 })
    await page.keyboard.press('Escape')
    await menu.waitFor({ state: 'detached', timeout: 3000 })
    // The outside button opens the menu on the Playback trigger, with that trigger's payload.
    await host.getByRole('button', { name: 'Open playback (controlled)' }).click()
    await menu.getByRole('menuitem', { name: 'Add to queue' }).waitFor({ timeout: 3000 })
    const playback = host.getByRole('button', { name: 'Playback', exact: true })
    if ((await playback.getAttribute('aria-expanded')) !== 'true')
      throw new Error('the controlled open is not on the Playback trigger')
    return 'Share opened its items; the outside button opened Playback, controlled'
  },
  async MenuArrow(page) {
    await page.locator('.host button.button').first().click()
    const menu = page.locator('[role=menu]')
    await menu.waitFor({ timeout: 3000 })
    const arrow = menu.locator('.arrow')
    const side = await arrow.getAttribute('data-side')
    if (!side) throw new Error('the arrow has no side')
    return `arrow on side ${side}`
  },
  async MenuDetachedTriggersFull(page) {
    const host = page.locator('.host')
    const menu = page.locator('[role=menu]')
    await host.getByRole('button', { name: 'Library' }).click()
    await menu.getByRole('menuitem', { name: 'Create station' }).waitFor({ timeout: 3000 })
    // The menu is not modal: another trigger moves the same popup and swaps its content.
    await host.getByRole('button', { name: 'Playback' }).click()
    await menu.getByRole('menuitem', { name: 'Sleep timer' }).waitFor({ timeout: 3000 })
    await menu
      .getByRole('menuitem', { name: 'Create station' })
      .waitFor({ state: 'detached', timeout: 3000 })
    const menus = await menu.count()
    if (menus !== 1) throw new Error(`${menus} menus open`)
    return 'Library -> Playback in one popup'
  },
  async MenuFilter(page) {
    await page.locator('.host button.button').first().click()
    // The popup holds the field, the empty state and the list (`role=menu`).
    const popup = page.locator('.menu-filter')
    const input = popup.getByRole('searchbox', { name: 'Filter actions' })
    await input.waitFor({ timeout: 3000 })
    await page
      .waitForFunction(
        () => document.activeElement?.getAttribute('aria-label') === 'Filter actions',
        undefined,
        { timeout: 3000 },
      )
      .catch(() => {
        throw new Error('the input is not focused on open')
      })
    const visible = () =>
      page.evaluate(
        () =>
          [...document.querySelectorAll('[role=menu] [role^=menuitem]')].filter(
            (e) => !(e as HTMLElement).closest('[hidden]'),
          ).length,
      )
    const before = await visible()
    await page.keyboard.type('save')
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('[role=menu] [role^=menuitem]')].filter(
          (e) => !(e as HTMLElement).closest('[hidden]'),
        ).length === 2,
      undefined,
      { timeout: 3000 },
    )
    await page.keyboard.type('zzz')
    await popup.getByText('No actions found.').waitFor({ timeout: 3000 })
    // Clear is hidden from assistive technology (`aria-hidden`), so it is found by its class.
    await popup.locator('.menu-filter-clear').click()
    await page.waitForFunction(
      (count) =>
        [...document.querySelectorAll('[role=menu] [role^=menuitem]')].filter(
          (e) => !(e as HTMLElement).closest('[hidden]'),
        ).length === count,
      before,
      { timeout: 3000 },
    )
    return `${before} items, 2 after "save", empty after "savezzz", ${before} after Clear`
  },
  async ContextMenu(page) {
    const area = page
      .locator('.host', { hasText: 'Right click here' })
      .getByText('Right click here')
    // Room on every side, so the menu has no reason to flip away from the pointer.
    await area.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const box = await area.boundingBox()
    if (!box) throw new Error('the trigger area did not render')
    await area.click({ button: 'right', position: { x: 20, y: 12 } })
    const menu = page.locator('[role=menu]')
    await menu.waitFor({ timeout: 3000 })
    const popup = await menu.boundingBox()
    // The menu opens at the pointer, not against the area's edge.
    if (!popup || Math.abs(popup.x - (box.x + 20)) > 12 || Math.abs(popup.y - (box.y + 12)) > 12)
      throw new Error(`the menu did not open at the pointer (${popup?.x},${popup?.y})`)
    const count = await menu.locator('[role=menuitem]').count()
    await menu.getByRole('menuitem', { name: 'Reload' }).click()
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    return `${count} items at the pointer, closed on item click`
  },
  // Upstream's Context Menu demo.
  async ContextMenuSubmenu(page) {
    const area = page.locator('.host .context-area')
    await area.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await area.click({ button: 'right', position: { x: 20, y: 12 } })
    const sub = page.getByRole('menuitem', { name: 'Add to Playlist' })
    await sub.waitFor({ timeout: 3000 })
    // The menu opens under the pointer; move it away so hover does not compete with the keys.
    await page.mouse.move(2, 2)
    if ((await sub.getAttribute('aria-haspopup', { timeout: 3000 })) !== 'menu')
      throw new Error('Add to Playlist is not a submenu trigger')
    await sub.focus({ timeout: 3000 })
    await page.keyboard.press('ArrowRight')
    const item = page.getByRole('menuitem', { name: 'Inside Out' })
    await item.waitFor({ timeout: 3000 })
    const menus = await page.locator('[role=menu]').count()
    if (menus !== 2) throw new Error(`${menus} menus open`)
    // Upstream leaves `aria-expanded` off a submenu trigger (VoiceOver), so the state is the data.
    if ((await sub.getAttribute('data-popup-open', { timeout: 3000 })) === null)
      throw new Error('the submenu trigger is not marked open')
    await item.click({ timeout: 3000 })
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    return 'ArrowRight opened the submenu, its item closed both menus'
  },
  async Menubar(page) {
    const bar = page.locator('.host [role=menubar]')
    await bar.waitFor({ timeout: 3000 })
    const triggers = bar.getByRole('menuitem')
    const count = await triggers.count()
    if (count !== 3) throw new Error(`${count} menubar triggers`)
    // One tab stop: the arrow keys move focus between the triggers.
    await triggers.nth(0).focus()
    await page.keyboard.press('ArrowRight')
    if (!(await triggers.nth(1).evaluate((element) => element === document.activeElement)))
      throw new Error('ArrowRight did not move focus to Edit')
    await triggers.nth(0).click()
    const menu = page.locator('[role=menu]')
    await menu.getByRole('menuitem', { name: 'New file' }).waitFor({ timeout: 3000 })
    // While a menu is open, hovering another trigger opens its menu instead.
    await triggers.nth(1).hover()
    await menu.getByRole('menuitem', { name: 'Undo' }).waitFor({ timeout: 3000 })
    return `${count} triggers, arrow focus, hover hand-off File -> Edit`
  },
  async MenubarCheckboxItems(page) {
    const host = page.locator('.host')
    const bar = host.locator('[role=menubar]')
    await bar.waitFor({ timeout: 3000 })
    const summary = host.locator('.muted')
    await textIs(summary, 'Shown: Status bar, Line numbers', 'on mount')
    await bar.getByRole('menuitem', { name: 'View' }).click()
    const menu = page.locator('[role=menu]')
    const wrap = menu.getByRole('menuitemcheckbox', { name: 'Word wrap' })
    const statusBar = menu.getByRole('menuitemcheckbox', { name: 'Status bar' })
    await wrap.waitFor({ timeout: 3000 })
    await attributeIs(wrap, 'aria-checked', 'false', 'before the click')
    await attributeIs(statusBar, 'aria-checked', 'true', 'before the click')
    await wrap.click()
    await attributeIs(wrap, 'aria-checked', 'true', 'a click on Word wrap')
    await textIs(summary, 'Shown: Status bar, Line numbers, Word wrap', 'a click on Word wrap')
    if (!(await menu.count())) throw new Error('the menu closed on a checkbox item')
    await statusBar.focus()
    await page.keyboard.press('Space')
    await attributeIs(statusBar, 'aria-checked', 'false', 'Space on Status bar')
    await textIs(summary, 'Shown: Line numbers, Word wrap', 'Space on Status bar')
    if (!(await menu.count())) throw new Error('the menu closed on Space')
    await page.keyboard.press('Escape')
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    return 'a View menu of three checkbox items: a click and Space toggle aria-checked and the Shown line, the menu stays open until Escape'
  },
  async AlertDialog(page) {
    await page.locator('.host button.button').first().click()
    await page.waitForSelector('[role=alertdialog]', { timeout: 3000 })
    // An alert dialog stays open on an outside press; it needs an answer.
    await page.mouse.click(5, 5)
    await page.waitForTimeout(300)
    if (!(await page.locator('[role=alertdialog]').count()))
      throw new Error('closed on an outside press')
    await page.locator('[role=alertdialog] button', { hasText: 'Cancel' }).click()
    await page.waitForSelector('[role=alertdialog]', { state: 'detached', timeout: 3000 })
    return 'stayed open on an outside press, closed with Cancel'
  },
  async AlertDialogDetachedTriggersSimple(page) {
    const trigger = page.locator('.host button', { hasText: 'Discard draft' })
    await trigger.click()
    const popup = page.locator('[role=alertdialog]', { hasText: 'Discard draft?' })
    await popup.waitFor({ timeout: 3000 })
    if ((await trigger.getAttribute('data-popup-open')) === null)
      throw new Error('the detached trigger has no data-popup-open')
    await page.mouse.click(5, 5)
    await page.waitForTimeout(300)
    if (!(await popup.count())) throw new Error('closed on an outside press')
    await popup.getByRole('button', { name: 'Cancel' }).click()
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return 'the trigger outside Root opens it, an outside press does not close it, Cancel does'
  },
  async AlertDialogDetachedTriggersControlled(page) {
    await page.locator('.host button', { hasText: 'Sign out' }).click()
    const popup = page.locator('[role=alertdialog]')
    await popup.filter({ hasText: 'Sign out?' }).waitFor({ timeout: 3000 })
    await popup.getByRole('button', { name: 'Cancel' }).click()
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    await page.locator('.host button', { hasText: 'Open programmatically' }).click()
    await popup.filter({ hasText: 'Delete project?' }).waitFor({ timeout: 3000 })
    if ((await page.locator('.host #alert-trigger-2').getAttribute('data-popup-open')) === null)
      throw new Error('triggerId did not make Delete the active trigger')
    await popup.getByRole('button', { name: 'Confirm' }).click()
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return 'Sign out shows "Sign out?"; Open programmatically shows "Delete project?" with Delete active'
  },
  async AlertDialogOpenFromMenu(page) {
    await page.locator('.host button', { hasText: 'Playlist' }).click()
    await page.waitForSelector('[role=menu]', { timeout: 3000 })
    await page.locator('[role=menuitem]', { hasText: 'Delete' }).click()
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    const popup = page.locator('[role=alertdialog]', { hasText: 'Delete playlist?' })
    await popup.waitFor({ timeout: 3000 })
    await popup.getByRole('button', { name: 'Cancel' }).click()
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return 'the Delete item closes the menu and opens the alert dialog, Cancel closes it'
  },
  async Popover(page) {
    await page.locator('.host button.button').first().click()
    await page.waitForSelector('[role=dialog]', { timeout: 3000 })
    return 'opened on click'
  },
  async Popconfirm(page) {
    const trigger = page.locator('.host button.button', { hasText: 'Delete' }).first()
    const popup = page.locator('[role=alertdialog]')
    await trigger.click()
    await popup.waitFor({ timeout: 3000 })
    await page
      .waitForFunction(
        () => {
          const active = document.activeElement
          return active?.textContent?.trim() === 'Cancel' && !!active.closest('[role=alertdialog]')
        },
        undefined,
        { timeout: 3000 },
      )
      .catch(async () => {
        throw new Error(
          `focus is on "${await page.evaluate(() => document.activeElement?.textContent?.trim())}", not Cancel`,
        )
      })
    await page.keyboard.press('Escape')
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    await trigger.click()
    await popup.waitFor({ timeout: 3000 })
    await popup.locator('button', { hasText: 'Delete' }).click()
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return 'opens as an alertdialog with focus on Cancel; Escape closes it; Confirm closes it'
  },
  async PopconfirmAsync(page) {
    const trigger = page.locator('.host button.button', { hasText: 'Delete' }).first()
    const status = page.locator('.host .muted')
    const popup = page.locator('[role=alertdialog]')
    const confirm = popup.locator('button', { hasText: 'Delete' })
    const cancel = popup.locator('button', { hasText: 'Cancel' })
    await trigger.click()
    await popup.waitFor({ timeout: 3000 })
    await page
      .waitForFunction(() => document.activeElement?.textContent?.trim() === 'Cancel', undefined, {
        timeout: 3000,
      })
      .catch(() => {
        throw new Error('focus is not on Cancel when the popup opens')
      })
    if ((await confirm.getAttribute('data-pending')) !== null)
      throw new Error('Confirm has data-pending before it is pressed')
    await confirm.click()
    await confirm.waitFor({ timeout: 3000 })
    await page
      .waitForFunction(
        () => {
          const buttons = [...document.querySelectorAll('[role=alertdialog] button')]
          const button = buttons.find((el) => el.textContent?.trim() === 'Delete')
          return !!button && button.hasAttribute('data-pending')
        },
        undefined,
        { timeout: 3000 },
      )
      .catch(() => {
        throw new Error('Confirm has no data-pending after it is pressed')
      })
    if ((await confirm.getAttribute('aria-disabled')) !== 'true')
      throw new Error('a pending Confirm has no aria-disabled="true"')
    if ((await cancel.getAttribute('disabled')) !== null || (await cancel.isDisabled()))
      throw new Error('Cancel is disabled while pending')
    if ((await status.textContent()) !== 'Nothing deleted yet')
      throw new Error(`the status reads "${await status.textContent()}" while pending`)
    await page.waitForFunction(
      () => document.querySelector('.host .muted')?.textContent === 'Deleted',
      undefined,
      { timeout: 5000 },
    )
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    await trigger.click()
    await popup.waitFor({ timeout: 3000 })
    await confirm.click()
    await page
      .waitForFunction(
        () => !!document.querySelector('[role=alertdialog] button[data-pending]'),
        undefined,
        { timeout: 3000 },
      )
      .catch(() => {
        throw new Error('the second Confirm has no data-pending')
      })
    await cancel.click()
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return 'Confirm shows data-pending and aria-disabled until the promise settles, then the popup closes and the status reads Deleted; Cancel closes it while pending'
  },
  async Spotlight(page) {
    const trigger = page.getByRole('button', { name: 'Open command palette', exact: true })
    const dialogs = page.locator('[role="dialog"]')
    const status = page.locator('.host .muted')
    await trigger.waitFor({ timeout: 3000 })
    const attribute = await trigger.getAttribute('aria-keyshortcuts')
    if (attribute !== 'Control+K' && attribute !== 'Meta+K')
      throw new Error(
        `the Trigger has aria-keyshortcuts "${attribute}", expected Control+K or Meta+K`,
      )
    const shortcut = attribute === 'Meta+K' ? 'Meta+k' : 'Control+k'
    const hint = await trigger.locator('kbd').evaluate((kbd) => ({
      hidden: kbd.getAttribute('aria-hidden'),
      text: kbd.textContent,
    }))
    if (hint.hidden !== 'true') throw new Error('the shown shortcut is not aria-hidden')
    if (hint.text !== (attribute === 'Meta+K' ? '⌘K' : 'Ctrl+K'))
      throw new Error(`the shown shortcut reads "${hint.text}" for ${attribute}`)
    const lastCommand = (want: string, step: string) =>
      page
        .waitForFunction(
          (text) => document.querySelector('.host .muted')?.textContent === text,
          want,
          { timeout: 3000 },
        )
        .catch(async () => {
          throw new Error(
            `${step}: the status reads "${await status.textContent()}", expected "${want}"`,
          )
        })
    await lastCommand('Last command: none', 'on mount')
    if ((await dialogs.count()) !== 0)
      throw new Error('a dialog is on the page before it is opened')

    const dialog = page.getByRole('dialog', { name: 'Command palette' })
    const input = dialog.getByRole('combobox', { name: 'Search commands' })
    const options = dialog.getByRole('option')
    const closed = (step: string) =>
      dialogs
        .first()
        .waitFor({ state: 'detached', timeout: 3000 })
        .catch(() => {
          throw new Error(`${step}: the dialog is still on the page`)
        })
    const focusOn = (selector: string, step: string) =>
      page
        .waitForFunction((css) => document.activeElement?.matches(css) ?? false, selector, {
          timeout: 3000,
        })
        .catch(async () => {
          const active = await page.evaluate(
            () => document.activeElement?.outerHTML.slice(0, 120) ?? 'nothing',
          )
          throw new Error(`${step}: focus is on ${active}, expected ${selector}`)
        })
    const activeOption = async (want: string, step: string) => {
      await page
        .waitForFunction(
          ([name]) => {
            const field = document.querySelector('[role="dialog"] [role="combobox"]')
            const id = field?.getAttribute('aria-activedescendant')
            const option = id ? document.getElementById(id) : null
            return option?.textContent?.trim() === name && option.hasAttribute('data-highlighted')
          },
          [want],
          { timeout: 3000 },
        )
        .catch(async () => {
          const got = await page.evaluate(() => {
            const field = document.querySelector('[role="dialog"] [role="combobox"]')
            const id = field?.getAttribute('aria-activedescendant')
            return id
              ? (document.getElementById(id)?.textContent?.trim() ?? 'a missing element')
              : 'none'
          })
          throw new Error(`${step}: aria-activedescendant names "${got}", expected "${want}"`)
        })
    }
    const optionCount = async (want: number, step: string) => {
      await page
        .waitForFunction(
          (n) => document.querySelectorAll('[role="dialog"] [role="option"]').length === n,
          want,
          { timeout: 3000 },
        )
        .catch(async () => {
          throw new Error(`${step}: ${await options.count()} options, expected ${want}`)
        })
    }
    // Status renders its children only once the query has settled.
    const statusLine = () =>
      page.evaluate(
        () => document.querySelector('[role="dialog"] .combobox-status')?.textContent ?? '',
      )

    // 2
    await trigger.click()
    await dialog.waitFor({ timeout: 3000 })
    const described = await dialog.evaluate((el) => {
      const id = el.getAttribute('aria-describedby')
      return id ? (document.getElementById(id)?.textContent?.trim() ?? null) : null
    })
    const wantDescription =
      'Type to filter. Up and Down move through the commands, Enter runs one, Escape closes.'
    if (described !== wantDescription)
      throw new Error(`the dialog is described by "${described}", expected "${wantDescription}"`)
    await input.waitFor({ timeout: 3000 })
    await focusOn('[role="dialog"] [role="combobox"]', 'on open')
    await attributeIs(input, 'aria-expanded', 'true', 'on open')
    await attributeIs(input, 'aria-autocomplete', 'list', 'on open')
    const listbox = dialog.getByRole('listbox')
    const listboxId = await listbox.getAttribute('id')
    await attributeIs(input, 'aria-controls', listboxId, 'on open')

    // 3
    const groups = listbox.getByRole('group')
    if ((await groups.count()) !== 2) throw new Error(`${await groups.count()} groups, expected 2`)
    for (const [index, name] of ['Navigation', 'Actions'].entries()) {
      const label = await groups.nth(index).evaluate((el) => {
        const id = el.getAttribute('aria-labelledby')
        return id ? (document.getElementById(id)?.textContent?.trim() ?? null) : null
      })
      if (label !== name)
        throw new Error(`group ${index + 1} is labelled "${label}", expected "${name}"`)
    }
    await optionCount(7, 'on open')
    await activeOption('Go to Dashboard', 'on open')

    // 4
    const statuses = dialog.locator('[role="status"]')
    if ((await statuses.count()) !== 2)
      throw new Error(`${await statuses.count()} status elements in the dialog, expected 2`)
    const inside = await statuses.evaluateAll(
      (els) => els.filter((el) => el.closest('[role="listbox"]')).length,
    )
    if (inside !== 0) throw new Error(`${inside} status elements are inside the listbox`)

    // 5
    await input.pressSequentially('go', { delay: 30 })
    await optionCount(3, 'after typing "go"')
    await activeOption('Go to Dashboard', 'after typing "go"')
    const early = await statusLine()
    if (early !== '')
      throw new Error(`the Status reads "${early}" right after typing, expected nothing`)
    await page
      .waitForFunction(
        () =>
          document.querySelector('[role="dialog"] .combobox-status')?.textContent === '3 results',
        undefined,
        { timeout: 3000 },
      )
      .catch(async () => {
        throw new Error(`the Status reads "${await statusLine()}", expected "3 results" within 3 s`)
      })

    // 6
    await page.keyboard.press('ArrowDown')
    await activeOption('Go to Projects', 'after ArrowDown')
    await focusOn('[role="dialog"] [role="combobox"]', 'after ArrowDown')

    // 7
    await page.keyboard.press('Enter')
    await closed('after Enter')
    await lastCommand('Last command: Go to Projects', 'after Enter')
    await focusOn('.host button', 'after Enter')
    if (!(await trigger.evaluate((el) => el === document.activeElement)))
      throw new Error('focus is not on the Trigger after Enter')

    // 8
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press(shortcut)
    await dialog.waitFor({ timeout: 3000 })
    await focusOn('[role="dialog"] [role="combobox"]', `after ${shortcut}`)
    if ((await input.inputValue()) !== '')
      throw new Error(`the Input reads "${await input.inputValue()}" after reopening`)

    // 9
    await input.pressSequentially('zzz', { delay: 30 })
    await optionCount(0, 'after typing "zzz"')
    await dialog
      .locator('.combobox-empty', { hasText: 'No commands match "zzz".' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('the Empty does not read: No commands match "zzz".')
      })
    await page.waitForTimeout(1200)
    const late = await statusLine()
    if (late !== '') throw new Error(`the Status reads "${late}" with nothing matching`)

    // 10
    await page.evaluate(() => {
      const w = window as unknown as { spotlightPrevented?: boolean }
      window.addEventListener('keydown', (event) => {
        w.spotlightPrevented = event.defaultPrevented
      })
    })
    await page.keyboard.press(shortcut)
    await closed(`after ${shortcut} in the Input`)
    const prevented = await page.evaluate(
      () => (window as unknown as { spotlightPrevented?: boolean }).spotlightPrevented,
    )
    if (prevented !== true)
      throw new Error(`defaultPrevented was ${prevented} for ${shortcut}, expected true`)

    // 11
    await trigger.click()
    await dialog.waitFor({ timeout: 3000 })
    await page.keyboard.press('Escape')
    await closed('after Escape')
    await focusOn('.host button', 'after Escape')
    if (!(await trigger.evaluate((el) => el === document.activeElement)))
      throw new Error('focus is not on the Trigger after Escape')

    // 12
    await trigger.click()
    await dialog.waitFor({ timeout: 3000 })
    await dialog.getByRole('option', { name: 'Toggle theme' }).click()
    await closed('after clicking an option')
    await lastCommand('Last command: Toggle theme', 'after clicking an option')

    // 13
    await trigger.click()
    await dialog.waitFor({ timeout: 3000 })
    await dialog.getByRole('button', { name: 'Close' }).click()
    await closed('after clicking Close')

    // 14
    await attributeIs(trigger, 'aria-keyshortcuts', attribute, 'after the last close')
    return `${attribute} opens and closes the palette (defaultPrevented), the first command is highlighted, "go" lists 3 and the count settles to "3 results", Enter, a click, Escape and Close each close it`
  },
  async SpotlightActions(page) {
    const trigger = page.getByRole('button', { name: 'Open actions', exact: true })
    const dialog = page.getByRole('dialog', { name: 'Actions' })
    const input = dialog.getByRole('combobox', { name: 'Search actions' })
    const options = dialog.getByRole('option')
    await trigger.waitFor({ timeout: 3000 })
    await readoutShows(page, 'Font size: 16 px', 'on mount')
    await readoutShows(page, 'Last command: none', 'on mount')
    const stillOpen = async (step: string) => {
      await page.waitForTimeout(400)
      if ((await dialog.count()) !== 1) throw new Error(`${step}: the palette closed`)
    }
    const closed = (step: string) =>
      dialog.waitFor({ state: 'detached', timeout: 3000 }).catch(() => {
        throw new Error(`${step}: the palette is still open`)
      })

    await trigger.click()
    await dialog.waitFor({ timeout: 3000 })
    await until(
      page,
      () => options.allTextContents().then((texts) => texts.map((text) => text.trim())),
      ['Increase font size', 'Decrease font size', 'Reset font size', 'Copy link'],
      (got) => `the actions are ${got.join()}`,
    )
    await dialog.getByRole('option', { name: 'Increase font size' }).click()
    await readoutShows(page, 'Font size: 18 px', 'a press on Increase font size')
    await readoutShows(page, 'Last command: Increase font size', 'a press on Increase font size')
    await stillOpen('after a press on Increase font size')
    await dialog.getByRole('option', { name: 'Increase font size' }).click()
    await readoutShows(page, 'Font size: 20 px', 'a second press on Increase font size')
    await dialog.getByRole('option', { name: 'Decrease font size' }).click()
    await readoutShows(page, 'Font size: 18 px', 'a press on Decrease font size')
    await stillOpen('after a press on Decrease font size')

    await dialog.getByRole('option', { name: 'Reset font size' }).click()
    await closed('after a press on Reset font size')
    await readoutShows(page, 'Font size: 16 px', 'a press on Reset font size')
    await readoutShows(page, 'Last command: Reset font size', 'a press on Reset font size')
    await until(
      page,
      () => trigger.evaluate((el) => el === document.activeElement),
      true,
      () => 'focus is not on the Trigger after Reset font size',
    )

    await page.keyboard.press('Enter')
    await dialog.waitFor({ timeout: 3000 })
    await input.pressSequentially('decrease', { delay: 30 })
    await until(
      page,
      () => options.count(),
      1,
      (got) => `${got} actions match "decrease", expected 1`,
    )
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Font size: 14 px', 'Enter on Decrease font size')
    await stillOpen('after Enter on Decrease font size')
    await page.keyboard.press('Escape')
    await closed('after Escape')

    await trigger.click()
    await dialog.waitFor({ timeout: 3000 })
    await input.pressSequentially('copy', { delay: 30 })
    await until(
      page,
      () => options.count(),
      1,
      (got) => `${got} actions match "copy", expected 1`,
    )
    await page.keyboard.press('Enter')
    await closed('after Enter on Copy link')
    await readoutShows(page, 'Last command: Copy link', 'Enter on Copy link')
    await readoutShows(page, 'Font size: 14 px', 'Enter on Copy link')
    return 'Increase and Decrease font size run on a press and on Enter and leave the palette open; Reset font size and Copy link run and close it, returning focus to the Trigger'
  },
  async SpotlightAsync(page) {
    const trigger = page.getByRole('button', { name: 'Search pages', exact: true })
    const dialog = page.getByRole('dialog', { name: 'Search pages' })
    const input = dialog.getByRole('combobox', { name: 'Search pages' })
    const options = dialog.getByRole('option')
    const searching = dialog.locator('.spotlight-searching')
    const texts = async () => (await options.allTextContents()).map((text) => text.trim())
    await trigger.waitFor({ timeout: 3000 })
    await readoutShows(page, 'Opened: none', 'on mount')

    await trigger.click()
    await dialog.waitFor({ timeout: 3000 })
    await until(
      page,
      () => options.count(),
      8,
      (got) => `${got} pages on open, expected 8`,
    )
    await until(
      page,
      () => searching.textContent(),
      '',
      (got) => `on open the line reads "${got}"`,
    )

    await input.pressSequentially('dia', { delay: 30 })
    await until(
      page,
      () => searching.textContent(),
      'Searching…',
      (got) => `after typing the line reads "${got}", expected Searching…`,
    )
    if ((await options.count()) !== 8)
      throw new Error(
        `${await options.count()} pages while searching, the list should wait for the server`,
      )
    await until(page, texts, ['Dialog'], (got) => `the results for "dia" are ${got.join()}`)
    await until(
      page,
      () => searching.textContent(),
      '',
      (got) => `the line reads "${got}" after the results`,
    )
    await dialog
      .locator('.combobox-status', { hasText: '1 result' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('the Status does not read "1 result"')
      })

    await input.fill('')
    await until(
      page,
      () => options.count(),
      8,
      (got) => `${got} pages after clearing, expected 8`,
    )
    await input.pressSequentially('access', { delay: 60 })
    await until(
      page,
      texts,
      ['Accessibility'],
      (got) => `the results for "access" are ${got.join()}, an earlier search answered late`,
    )

    await input.fill('')
    await input.pressSequentially('zzz', { delay: 30 })
    await until(
      page,
      () => options.count(),
      0,
      (got) => `${got} pages for "zzz", expected 0`,
    )
    await dialog
      .locator('.combobox-empty', { hasText: 'No pages match your search.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('the Empty does not read: No pages match your search.')
      })

    await input.fill('')
    await input.pressSequentially('pop', { delay: 30 })
    await until(page, texts, ['Popover'], (got) => `the results for "pop" are ${got.join()}`)
    await page.keyboard.press('Enter')
    await dialog.waitFor({ state: 'detached', timeout: 3000 }).catch(() => {
      throw new Error('Enter on Popover did not close the palette')
    })
    await readoutShows(page, 'Opened: Popover', 'Enter on Popover')

    await trigger.click()
    await dialog.waitFor({ timeout: 3000 })
    await until(
      page,
      () => input.inputValue(),
      '',
      (got) => `the Input reads "${got}" after reopening`,
    )
    await until(
      page,
      () => options.count(),
      8,
      (got) => `${got} pages after reopening, expected 8`,
    )
    return 'typing shows Searching… while the old list waits for the server, then the matching pages, an Empty and a Status; a keystroke aborts the earlier search; Enter opens the page and closes; reopening starts from every page'
  },
  async PopoverOpenOnHover(page) {
    const trigger = page.locator('.host button.button', { hasText: 'Notifications' })
    await trigger.hover()
    const popup = page.locator('[role=dialog]', { hasText: 'You are all caught up' })
    await popup.waitFor({ timeout: 3000 })
    if ((await trigger.getAttribute('data-popup-open')) === null)
      throw new Error('the trigger has no data-popup-open')
    await page.mouse.move(5, 5)
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return 'opened on hover without a click, closed when the pointer left'
  },
  async PopoverToggletip(page) {
    const trigger = page.locator('.host button.toggletip-button')
    const popup = page.locator('[role=note]', { hasText: 'Charged on the first' })
    const status = page.locator('.host [role=status]')
    await trigger.focus()
    await page.keyboard.press('Enter')
    await popup.waitFor({ timeout: 3000 })
    await until(
      page,
      () => status.textContent(),
      'Charged on the first of each month.',
      (got) => `the status region holds "${got}" after the press`,
    )
    if (!(await trigger.evaluate((el) => el === el.ownerDocument.activeElement)))
      throw new Error('focus left the trigger')
    await page.keyboard.press('Escape')
    await popup.waitFor({ state: 'hidden', timeout: 3000 })
    await until(
      page,
      () => status.textContent(),
      '',
      (got) => `the status region keeps "${got}" after Escape`,
    )
    return 'Enter opens the note and speaks it, focus stays on the button, Escape closes it'
  },
  async PopoverDetachedTriggersSimple(page) {
    const trigger = page.locator('.host button.button', { hasText: 'Notifications' })
    await trigger.click()
    const popup = page.locator('[role=dialog]', { hasText: 'You are all caught up' })
    await popup.waitFor({ timeout: 3000 })
    await page.keyboard.press('Escape')
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    await page
      .waitForFunction(
        () => document.activeElement?.textContent?.trim() === 'Notifications',
        undefined,
        { timeout: 3000 },
      )
      .catch(() => {
        throw new Error('focus did not return to the detached trigger')
      })
    return 'the detached trigger opens it, Escape closes it and focus returns to the trigger'
  },
  async PopoverDetachedTriggersControlled(page) {
    const popup = page.locator('[role=dialog]', { hasText: 'You are all caught up' })
    await page.locator('.host button.button', { hasText: 'Open programmatically' }).click()
    await popup.waitFor({ timeout: 3000 })
    await popupCenteredOn(page, '.popover', 'trigger-2').catch(() => {
      throw new Error('the programmatic open is not on Trigger 2')
    })
    await page.locator('#trigger-3').click()
    await popupCenteredOn(page, '.popover', 'trigger-3').catch(() => {
      throw new Error('a press on Trigger 3 does not move the popover to it')
    })
    if ((await page.locator('#trigger-3').getAttribute('data-popup-open')) === null)
      throw new Error('Trigger 3 has no data-popup-open')
    return 'the button opens it on Trigger 2, Trigger 3 takes it over'
  },
  async PopoverDetachedTriggersFull(page) {
    await page.locator('.host button.button', { hasText: 'Notifications' }).click()
    const popup = page.locator('[role=dialog]')
    await popup.filter({ hasText: 'You are all caught up' }).waitFor({ timeout: 3000 })
    await page.locator('.host button.button', { hasText: 'Profile' }).click()
    // One popup: the viewport swaps the panel in place.
    await page.waitForFunction(
      () =>
        document.querySelectorAll('[role=dialog]').length === 1 &&
        document
          .querySelector('[role=dialog] [data-current]')
          ?.textContent?.includes('Jason Eventon'),
      undefined,
      { timeout: 3000 },
    )
    return 'one popover follows the pressed trigger and shows its panel in the viewport'
  },
  async Tooltip(page) {
    await page.locator('.host button.button').first().hover()
    const tip = page.locator('.tooltip')
    await tip.waitFor({ timeout: 3000 })
    const text = (await tip.textContent())?.trim()
    if (text !== 'Bold') throw new Error(`tooltip text "${text}"`)
    await page.mouse.move(5, 5)
    await tip.waitFor({ state: 'detached', timeout: 3000 })
    return 'showed "Bold" on hover and hid on leave'
  },
  async TooltipDetachedTriggersSimple(page) {
    // The trigger is outside Root; the handle ties them.
    await page.locator('.host [aria-label="Delete"]').hover()
    const tip = page.locator('.tooltip')
    await tip.waitFor({ timeout: 3000 })
    const text = (await tip.textContent())?.trim()
    if (text !== 'Delete') throw new Error(`tooltip text "${text}"`)
    await page.mouse.move(5, 5)
    await tip.waitFor({ state: 'detached', timeout: 3000 })
    return 'the detached trigger shows "Delete" on hover and hides it on leave'
  },
  async TooltipDetachedTriggersControlled(page) {
    const tip = page.locator('.tooltip', { hasText: 'Controlled tooltip' })
    const centeredOn = (id: string) => popupCenteredOn(page, '.tooltip', id)
    await page.locator('.host button.button', { hasText: 'Open programmatically' }).click()
    await tip.waitFor({ timeout: 3000 })
    await centeredOn('trigger-2').catch(() => {
      throw new Error('the programmatic open is not on Trigger 2')
    })
    if ((await page.locator('#trigger-2').getAttribute('data-popup-open')) === null)
      throw new Error('Trigger 2 has no data-popup-open')
    await page.locator('.host [aria-label="Trigger 1"]').hover()
    await centeredOn('trigger-1').catch(() => {
      throw new Error('hovering Trigger 1 does not move the tooltip to it')
    })
    await page.mouse.move(5, 5)
    await tip.waitFor({ state: 'detached', timeout: 3000 })
    return 'the button opens it on Trigger 2, hovering Trigger 1 moves it there, leaving closes it'
  },
  async TooltipDetachedTriggersFull(page) {
    const tip = page.locator('.tooltip')
    await page.locator('.host [aria-label="Listen to audio preview"]').hover()
    await tip.filter({ hasText: 'Listen to audio preview' }).waitFor({ timeout: 3000 })
    await page.locator('.host [aria-label="Delete: This action cannot be undone"]').hover()
    // One popup: the viewport swaps the payload in place.
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.tooltip').length === 1 &&
        document.querySelector('.tooltip [data-current]')?.textContent?.trim() ===
          'Delete: This action cannot be undone',
      undefined,
      { timeout: 3000 },
    )
    await page.mouse.move(5, 5)
    await tip.waitFor({ state: 'detached', timeout: 3000 })
    return 'one tooltip follows the hovered trigger and shows its payload in the viewport'
  },
  async Separator(page) {
    const separators = page.locator('.host [role=separator]')
    const count = await separators.count()
    if (count !== 3) throw new Error(`${count} separators, expected 3`)
    const orientations = await separators.evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-orientation')),
    )
    if (orientations.join() !== 'horizontal,vertical,vertical')
      throw new Error(`orientations ${orientations.join()}`)
    // A vertical separator announces its orientation; a horizontal one is the default.
    const aria = await separators.nth(1).getAttribute('aria-orientation')
    if (aria !== 'vertical') throw new Error(`aria-orientation ${aria}`)
    // Not focusable: Tab goes past it.
    await page.keyboard.press('Tab')
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('role'))
    if (focused === 'separator') throw new Error('a separator took focus')
    const box = await separators.nth(1).boundingBox()
    if (!box || box.height < 8 || box.width > 3)
      throw new Error('the vertical separator has no size')
    return `${count} separators, orientations ${orientations.join('/')}, not focusable`
  },
  async SeparatorLabelled(page) {
    const separators = page.locator('.host [role=separator]')
    const count = await separators.count()
    if (count !== 2) throw new Error(`${count} separators, expected 2`)
    for (let i = 0; i < 2; i++) {
      const orientation = await separators.nth(i).getAttribute('data-orientation')
      if (orientation !== 'horizontal') throw new Error(`separator ${i} is ${orientation}`)
    }
    const word = page.locator('.host .separator-or .muted')
    if ((await word.textContent())?.trim() !== 'or') throw new Error('the word between is not "or"')
    const [first, middle, last] = await Promise.all([
      separators.nth(0).boundingBox(),
      word.boundingBox(),
      separators.nth(1).boundingBox(),
    ])
    if (!first || !middle || !last) throw new Error('a separator or the word has no box')
    if (first.width < 40 || last.width < 40) throw new Error('a line is shorter than 40px')
    if (Math.abs(first.width - last.width) > 2) throw new Error('the two lines differ in length')
    if (first.x + first.width > middle.x || middle.x + middle.width > last.x)
      throw new Error('the lines are not on either side of the word')
    if (Math.abs(first.y - (middle.y + middle.height / 2)) > 4)
      throw new Error('the lines are not centred on the word')
    // Tab goes from one button to the next and skips both separators.
    await page.locator('.host button', { hasText: 'Sign in with a passkey' }).focus()
    await page.keyboard.press('Tab')
    const focused = await page.evaluate(() => document.activeElement?.textContent?.trim())
    if (focused !== 'Send a sign-in link') throw new Error(`Tab reached "${focused}"`)
    return 'two horizontal separators of equal length either side of "or", centred on it, skipped by Tab'
  },
  async Button(page) {
    const buttons = page.locator('.host button.button')
    if ((await buttons.count()) !== 3) throw new Error('expected 3 buttons')
    await buttons.nth(0).click()
    await page.locator('.host', { hasText: 'Saved 1 times' }).waitFor({ timeout: 3000 })
    // A disabled button ignores a click.
    await buttons.nth(1).click({ force: true })
    await buttons.nth(2).click({ force: true })
    await page.waitForTimeout(150)
    if (!(await page.locator('.host', { hasText: 'Saved 1 times' }).count()))
      throw new Error('a disabled button reacted to a click')
    // Tab skips the disabled button and stops on the one that stays focusable.
    await buttons.nth(0).focus()
    await page.keyboard.press('Tab')
    const focused = await page.evaluate(() => document.activeElement?.textContent?.trim())
    if (focused !== 'Focusable') throw new Error(`Tab landed on "${focused}"`)
    if ((await buttons.nth(2).getAttribute('aria-disabled')) !== 'true')
      throw new Error('the focusable disabled button is not aria-disabled')
    await buttons.nth(0).focus()
    await page.keyboard.press('Enter')
    await page.locator('.host', { hasText: 'Saved 2 times' }).waitFor({ timeout: 3000 })
    return 'click and Enter counted, disabled ignored, focusableWhenDisabled kept in the Tab order'
  },
  // Upstream's Button demo.
  async ButtonLoading(page) {
    const button = page.locator('.host button.button')
    await button.waitFor({ timeout: 3000 })
    if ((await button.getAttribute('aria-disabled')) === 'true')
      throw new Error('the button starts disabled')
    await button.click()
    await button.getByText('Submitting').waitFor({ timeout: 3000 })
    // While it loads it is disabled but keeps focus, and its label follows the text.
    if ((await button.getAttribute('aria-disabled')) !== 'true')
      throw new Error('the loading button is not aria-disabled')
    if (!(await button.evaluate((el) => el === document.activeElement)))
      throw new Error('the loading button lost focus')
    const name = await button.evaluate(
      (el) =>
        el.ownerDocument.getElementById(el.getAttribute('aria-labelledby') ?? '')?.textContent,
    )
    if (name !== 'Submitting') throw new Error(`the button is labelled "${name}"`)
    // The action ends and the button comes back.
    await button.getByText('Submit', { exact: true }).waitFor({ timeout: 6000 })
    if ((await button.getAttribute('aria-disabled')) === 'true')
      throw new Error('the button stayed disabled')
    return 'click shows Submitting, disabled but focused, then Submit again'
  },
  async Clipboard(page) {
    const trigger = page.locator('.host button')
    await trigger.waitFor({ timeout: 3000 })
    const root = page.locator('.host .clipboard')
    const region = root.locator('[role=status]')
    await textIs(page.locator('.host .clipboard-command'), 'npm create vite@latest', 'on mount')
    await attributeIs(trigger, 'aria-label', 'Copy the command', 'on mount')
    await attributeIs(trigger, 'aria-labelledby', null, 'on mount')
    await attributeIs(page.locator('.host .clipboard-indicator'), 'aria-hidden', 'true', 'on mount')
    await attributeIs(region, 'aria-live', 'polite', 'on mount')
    await textIs(region, '', 'on mount')
    await clipboardIconIs(page, 'copy', 'on mount')
    await stubPageClipboard(page, false)
    await trigger.click()
    await copiedTextsAre(page, ['npm create vite@latest'], 'a press')
    await attributeIs(root, 'data-copied', '', 'a press')
    await clipboardIconIs(page, 'copied', 'a press')
    await textIs(region, 'Copied', 'a press')
    const focused = await trigger.evaluate(
      (node) => node === (node as unknown as ClipboardNode).ownerDocument.activeElement,
    )
    if (!focused) throw new Error('the Trigger lost focus on a press')
    await attributeIs(root, 'data-copied', null, 'after the timeout')
    await clipboardIconIs(page, 'copy', 'after the timeout')
    await textIs(region, '', 'after the timeout')
    await stubPageClipboard(page, true)
    await trigger.click()
    await attributeIs(root, 'data-failed', '', 'a refused write')
    await clipboardIconIs(page, 'failed', 'a refused write')
    await textIs(region, 'Copy failed', 'a refused write')
    await attributeIs(trigger, 'aria-label', 'Copy the command', 'a refused write')
    return 'named "Copy the command"; a press writes the command, shows the check and says "Copied", back to idle after the timeout; a refused write shows the cross and says "Copy failed"'
  },
  async ClipboardLink(page) {
    const trigger = page.locator('.host button')
    await trigger.waitFor({ timeout: 3000 })
    const root = page.locator('.host .clipboard')
    const input = page.locator('.host input')
    const log = page.locator('.host .clipboard-log')
    const region = root.locator('[role=status]')
    await attributeIs(trigger, 'aria-label', 'Copy', 'on mount')
    const name = await clipboardTriggerName(trigger)
    if (name !== 'Copy Share link') throw new Error(`the Trigger is named "${name}"`)
    await inputValueIs(input, 'https://example.com/r/42', 'on mount')
    if (!(await input.evaluate((el) => (el as unknown as ClipboardNode).readOnly)))
      throw new Error('the Input is not read-only')
    const labelled = await input.evaluate((node) => {
      const el = node as unknown as ClipboardNode
      return el.ownerDocument.querySelector(`label[for="${el.id}"]`)?.textContent?.trim() ?? null
    })
    if (labelled !== 'Share link') throw new Error(`the Input is labelled "${labelled}"`)
    await textIs(log, 'status idle', 'on mount')
    await input.focus()
    const selected = await input.evaluate((el) => {
      const field = el as unknown as ClipboardNode
      return field.selectionStart === 0 && field.selectionEnd === field.value.length
    })
    if (!selected) throw new Error('focus does not select the whole link')
    await stubPageClipboard(page, false)
    await trigger.click()
    await copiedTextsAre(page, ['https://example.com/r/42'], 'a press')
    await textIs(log, 'status copied', 'a press')
    await textIs(region, 'Copied', 'a press')
    await textIs(log, 'status idle', 'after the timeout')
    await stubPageClipboard(page, true)
    await trigger.click()
    await textIs(log, 'status failed · not-allowed', 'a refused write')
    await attributeIs(trigger, 'data-failed', '', 'a refused write')
    await clipboardIconIs(page, 'failed', 'a refused write')
    await textIs(region, 'Copy failed', 'a refused write')
    return 'named "Copy Share link"; focus selects the read-only link; a press writes it (status copied, "Copied"), idle after the timeout; a refused write: failed · not-allowed, the cross, "Copy failed"'
  },
  async ClipboardGenerated(page) {
    const trigger = page.locator('.host button')
    await trigger.waitFor({ timeout: 3000 })
    const log = page.locator('.host .clipboard-log')
    await attributeIs(trigger, 'aria-label', null, 'on mount')
    const name = await clipboardTriggerName(trigger)
    if (name !== 'Copy a new ticket number') throw new Error(`the Trigger is named "${name}"`)
    await textIs(log, 'none issued · idle', 'on mount')
    await stubPageClipboard(page, false)
    await trigger.click()
    await copiedTextsAre(page, ['TICKET-1042'], 'a press')
    await textIs(log, 'TICKET-1042 · copied', 'a press')
    await trigger.click()
    await copiedTextsAre(page, ['TICKET-1042', 'TICKET-1043'], 'a press while copied')
    await textIs(log, 'TICKET-1043 · copied', 'a press while copied')
    await stubPageClipboard(page, true)
    await trigger.click()
    await textIs(log, 'TICKET-1044 · failed', 'a refused write')
    await clipboardIconIs(page, 'failed', 'a refused write')
    return 'named by its text; each press calls the value function once: TICKET-1042, then 1043 while copied; a refused write still issues 1044 and shows failed'
  },
  async Input(page) {
    const input = page.locator('.host input[aria-label=Name]')
    await input.click()
    await page.keyboard.type('Ada')
    await page.locator('.host', { hasText: 'You typed: Ada' }).waitFor({ timeout: 3000 })
    const disabled = page.locator('.host input[aria-label=Disabled]')
    if (!(await disabled.isDisabled())) throw new Error('the disabled input is enabled')
    if ((await disabled.getAttribute('data-disabled')) === null)
      throw new Error('the disabled input has no data-disabled')
    return `typed "${await input.inputValue()}", disabled input is not editable`
  },
  async InputStates(page) {
    const input = page.locator('.host input')
    const filled = page.locator('.host .input-state-filled')
    const lit = async () => (await computed(filled, 'backgroundColor')) !== 'rgba(0, 0, 0, 0)'
    for (const name of ['data-focused', 'data-filled', 'data-touched', 'data-dirty'])
      await attributeIs(input, name, null, `on mount ${name}`)
    if (await lit()) throw new Error('the Filled badge is lit on mount')
    await input.click()
    await attributeIs(input, 'data-focused', '', 'clicking the input')
    await page.keyboard.type('Ada')
    await attributeIs(input, 'data-filled', '', 'typing')
    await attributeIs(input, 'data-dirty', '', 'typing')
    await until(page, lit, true, () => 'typing: the Filled badge is not lit')
    await page.keyboard.press('Tab')
    await attributeIs(input, 'data-touched', '', 'leaving the input')
    await attributeIs(input, 'data-focused', null, 'leaving the input')
    await input.focus()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.press('Backspace')
    await attributeIs(input, 'data-filled', null, 'clearing')
    await until(page, lit, false, () => 'clearing: the Filled badge is still lit')
    return 'focus, filled and dirty show while typing and light their badges, touched shows after Tab, clearing the text removes filled'
  },
  async Toggle(page) {
    const bold = page.locator('.host button[aria-label=Bold]')
    const before = await bold.getAttribute('aria-pressed')
    await bold.click()
    await page.locator('.host', { hasText: 'Bold is on' }).waitFor({ timeout: 3000 })
    if ((await bold.getAttribute('data-pressed')) === null) throw new Error('no data-pressed')
    // The keyboard toggles it back.
    await page.keyboard.press('Space')
    await page.locator('.host', { hasText: 'Bold is off' }).waitFor({ timeout: 3000 })
    await page.keyboard.press('Enter')
    await page.locator('.host', { hasText: 'Bold is on' }).waitFor({ timeout: 3000 })
    const italic = page.locator('.host button[aria-label=Italic]')
    await italic.click({ force: true })
    await page.waitForTimeout(150)
    if ((await italic.getAttribute('aria-pressed')) !== 'false')
      throw new Error('the disabled toggle was pressed')
    return `aria-pressed ${before} -> true by click, false by Space, true by Enter; disabled ignored`
  },
  async ToggleControlled(page) {
    const host = page.locator('.host')
    const mute = host.getByRole('button', { name: 'Mute', exact: true })
    const unmute = host.getByRole('button', { name: 'Unmute', exact: true })
    const notifications = (want: string) =>
      host.filter({ hasText: `Notifications are ${want}` }).waitFor({ timeout: 3000 })
    await attributeIs(mute, 'aria-pressed', 'false', 'on mount')
    await notifications('on')
    await mute.click()
    await attributeIs(mute, 'aria-pressed', 'true', 'Mute pressed')
    await notifications('muted')
    await unmute.click()
    await attributeIs(mute, 'aria-pressed', 'false', 'Unmute pressed')
    await notifications('on')
    await mute.focus()
    await page.keyboard.press('Space')
    await attributeIs(mute, 'aria-pressed', 'true', 'Space on Mute')
    await notifications('muted')
    await page.keyboard.press('Enter')
    await attributeIs(mute, 'aria-pressed', 'false', 'Enter on Mute')
    await notifications('on')
    return 'Mute presses and releases by pointer and keyboard, and the Unmute button releases the controlled toggle'
  },
  async ToggleAction(page) {
    const follow = page.locator('.host').getByRole('button', { name: 'Follow', exact: true })
    const status = page.locator('.host [role=status]')
    const error = page.locator('.host [role=alert]:visible')
    const pending = () => follow.evaluate((node) => node.hasAttribute('data-pending'))
    await attributeIs(follow, 'aria-pressed', 'false', 'on mount')
    await follow.click()
    await attributeIs(follow, 'aria-pressed', 'true', 'first press, saving')
    await until(page, pending, true, () => 'first press: no data-pending while saving')
    await textIs(status, 'Saving…', 'first press')
    await textIs(status, 'Saved', 'first save')
    await until(page, pending, false, () => 'first save: data-pending stayed')
    await attributeIs(follow, 'aria-pressed', 'true', 'first save')
    await follow.click()
    await attributeIs(follow, 'aria-pressed', 'false', 'second press, saving')
    await until(page, pending, true, () => 'second press: no data-pending while saving')
    await textIs(status, 'Not saved', 'second save')
    await attributeIs(follow, 'aria-pressed', 'true', 'second save: the toggle did not go back')
    await until(page, pending, false, () => 'second save: data-pending stayed')
    await textIs(
      error,
      'Could not save. The toggle is back to its last saved state.',
      'second save',
    )
    await follow.focus()
    await page.keyboard.press('Space')
    await attributeIs(follow, 'aria-pressed', 'false', 'Space on Follow')
    await textIs(status, 'Saved', 'third save')
    await until(
      page,
      () => error.count(),
      0,
      () => 'a new save left the error showing',
    )
    return 'pressed with data-pending while saving, kept when saved, back to pressed with an alert when the save fails'
  },
  async Avatar(page) {
    const avatars = page.locator('.host .profile')
    const count = await avatars.count()
    if (count !== 3) throw new Error(`${count} avatars, expected 3`)
    // The first image loads: the image shows, its initials do not.
    const image = avatars.nth(0).locator('img')
    await image.waitFor({ timeout: 3000 })
    await page.waitForFunction(
      () => {
        const img = document.querySelector<HTMLImageElement>('.host .profile img')
        return !!img && img.complete && img.naturalWidth > 0
      },
      undefined,
      { timeout: 3000 },
    )
    if (await avatars.nth(0).getByText('AL').count()) throw new Error('"AL" shows beside the image')
    // The second fails to load: no image element, the initials instead.
    await avatars.nth(1).getByText('GH').waitFor({ timeout: 3000 })
    // The html Image wraps the author's `<img>`: a failed one is hidden, not removed.
    if (
      await avatars
        .nth(1)
        .locator(isHtml() ? 'img:not([hidden])' : 'img')
        .count()
    )
      throw new Error('a failed image stays in the DOM')
    // The third has no image and shows its initials once the delay has passed.
    await avatars.nth(2).getByText('KJ').waitFor({ timeout: 3000 })
    return 'image shown without initials, failed image shows "GH", "KJ" shows after its 600 ms delay'
  },
  async AvatarGroup(page) {
    const group = page.locator('.host [role=group]')
    if ((await group.getAttribute('aria-label')) !== 'Project members')
      throw new Error('the group is not named Project members')
    const avatars = group.locator('.profile')
    const count = await avatars.count()
    if (count !== 4) throw new Error(`${count} avatars, expected 4`)
    await page.waitForFunction(
      () => {
        const img = document.querySelector<HTMLImageElement>('.host .profile img')
        return !!img && img.complete && img.naturalWidth > 0
      },
      undefined,
      { timeout: 3000 },
    )
    if (await avatars.nth(0).getByText('AL').count()) throw new Error('"AL" shows beside the image')
    for (const [index, text] of [
      [1, 'GH'],
      [2, 'KJ'],
      [3, '+2'],
    ] as const)
      await avatars.nth(index).getByText(text).waitFor({ timeout: 3000 })
    const boxes = await avatars.evaluateAll((els) =>
      els.map((el) => {
        const box = el.getBoundingClientRect()
        return { x: box.x, width: box.width, height: box.height }
      }),
    )
    for (const [index, box] of boxes.entries()) {
      if (Math.round(box.width) !== 44 || Math.round(box.height) !== 44)
        throw new Error(`avatar ${index} is ${box.width}x${box.height}`)
      const before = boxes[index - 1]
      if (before && !(box.x > before.x && box.x < before.x + before.width))
        throw new Error(`avatar ${index} does not overlap the one before it`)
    }
    return 'four 44px avatars in a named group, each overlapping the one before; the image replaces "AL", initials and "+2" show'
  },
  async QRCode(page) {
    const frame = await qrCodeFrameIs(page, 'https://example.com/r/42', 33, 'on mount')
    const box = await frame.boundingBox()
    if (!box || Math.abs(box.width - 160) > 1 || Math.abs(box.height - 160) > 1)
      throw new Error(`the Frame is ${box?.width} by ${box?.height}, expected 160 by 160`)
    await attributeIs(page.locator('.host .qr-code'), 'data-overflow', null, 'on mount')
    return 'an svg image named "QR code: https://example.com/r/42", 33 modules with the quiet zone, 160px, the path in currentColor'
  },
  async QRCodeLogo(page) {
    const frame = await qrCodeFrameIs(page, 'https://example.com/r/42', 37, 'at level H')
    const overlay = page.locator('.host .qr-code-overlay')
    await attributeIs(overlay, 'aria-hidden', 'true', 'on mount')
    const f = (await frame.boundingBox())!
    const o = (await overlay.boundingBox())!
    const dx = Math.abs(f.x + f.width / 2 - (o.x + o.width / 2))
    const dy = Math.abs(f.y + f.height / 2 - (o.y + o.height / 2))
    if (dx > 1 || dy > 1) throw new Error(`the Overlay is ${dx}px, ${dy}px off the Frame's centre`)
    if (o.width * o.height > 0.09 * f.width * f.height)
      throw new Error('the Overlay covers more than 9% of the code')
    return 'level H gives 37 modules; the hidden Overlay is centred over the Frame and covers under 9%'
  },
  async QRCodeDownload(page) {
    await qrCodeFrameIs(page, 'https://example.com/r/42', 33, 'on mount')
    const png = page.locator('.host button', { hasText: 'Download PNG' })
    const svg = page.locator('.host button', { hasText: 'Download SVG' })
    await attributeIs(png, 'aria-label', null, 'on mount')
    await attributeIs(svg, 'aria-label', null, 'on mount')
    await attributeIs(png, 'type', 'button', 'on mount')
    await stubPageDownloads(page)
    await png.click()
    await downloadsAre(
      page,
      [{ name: 'ticket-42.png', start: 'data:image/png;base64,' }],
      'the PNG button',
    )
    await svg.click()
    await downloadsAre(
      page,
      [
        { name: 'ticket-42.png', start: 'data:image/png;base64,' },
        { name: 'ticket-42.svg', start: 'data:image/svg+xml,' },
      ],
      'the SVG button',
    )
    const file = await page.evaluate(() => {
      const { href } = (globalThis as unknown as QrCodeStubWindow).qrDownloads[1]
      return decodeURIComponent(href.slice(href.indexOf(',') + 1))
    })
    if (
      !file.startsWith('<svg') ||
      !file.includes('viewBox="0 0 33 33"') ||
      !file.includes('<path')
    )
      throw new Error(`the SVG file is not the code: ${file.slice(0, 80)}`)
    return 'named by their text; PNG saves ticket-42.png as a PNG data URL, SVG saves ticket-42.svg with the 33-module viewBox'
  },
  async QRCodeOverflow(page) {
    const frame = await qrCodeFrameIs(page, 'https://example.com/r/42', 33, 'on mount')
    const root = page.locator('.host .qr-code')
    const download = page.locator('.host .qr-code button')
    const note = page.locator('.host .qr-code-note')
    const log = page.locator('.host .qr-code-log')
    const swap = page.locator('.host button', { hasText: /Use a (long|short) text/ })
    await attributeIs(download, 'disabled', null, 'on mount')
    if (await note.isVisible()) throw new Error('the note shows while the text fits')
    await textIs(log, '24 characters', 'on mount')
    await catchQrCodeErrors(page)
    await swap.click()
    await textIs(log, '3000 characters', 'the long text')
    await attributeIs(root, 'data-overflow', '', 'the long text')
    await attributeIs(frame, 'data-overflow', '', 'the long text')
    await attributeIs(frame, 'aria-hidden', 'true', 'the long text')
    await attributeIs(frame, 'role', null, 'the long text')
    await attributeIs(frame, 'aria-label', null, 'the long text')
    await attributeIs(frame.locator('path'), 'd', '', 'the long text')
    await attributeIs(download, 'disabled', '', 'the long text')
    await attributeIs(download, 'data-overflow', '', 'the long text')
    if (!(await note.isVisible())) throw new Error('the note does not show past capacity')
    const errors = await page.evaluate(() => (globalThis as unknown as QrCodeStubWindow).qrErrors)
    if (errors.length !== 1 || !errors[0].includes('3000 bytes'))
      throw new Error(`the capacity message was ${JSON.stringify(errors)}`)
    await swap.click()
    await textIs(log, '24 characters', 'the short text again')
    await qrCodeFrameIs(page, 'https://example.com/r/42', 33, 'the short text again')
    await attributeIs(root, 'data-overflow', null, 'the short text again')
    await attributeIs(download, 'disabled', null, 'the short text again')
    return 'past capacity every part has data-overflow, the Frame is hidden and empty, the download disabled, the note shown and one capacity message; the short text draws again'
  },
  async AgentAvatar(page) {
    const root = page.locator('.host .agent-avatar')
    await root.waitFor({ timeout: 3000 })
    const face = page.locator('.host .agent-avatar-face')
    const region = root.locator('[role=status]')
    await attributeIs(root, 'role', 'img', 'on mount')
    await attributeIs(root, 'aria-label', 'Researcher is thinking', 'on mount')
    await attributeIs(root, 'data-state', 'thinking', 'on mount')
    await attributeIs(face, 'aria-hidden', 'true', 'on mount')
    await attributeIs(region, 'aria-live', 'polite', 'on mount')
    await textIs(region, '', 'on mount')
    await page.locator('.host button', { hasText: 'error' }).click()
    await attributeIs(root, 'data-state', 'error', 'the error button')
    await attributeIs(root, 'aria-label', 'Researcher had an error', 'the error button')
    await page.locator('.host button', { hasText: 'asleep' }).click()
    await attributeIs(root, 'data-state', 'asleep', 'the asleep button')
    await attributeIs(root, 'aria-label', 'Researcher is asleep', 'the asleep button')
    return 'an image named by the agent and its state; the buttons change data-state and the name; the canvas is hidden and the status region starts empty'
  },
  async AgentAvatarStates(page) {
    const roots = page.locator('.host .agent-avatar')
    await roots.first().waitFor({ timeout: 3000 })
    const want = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']
    const count = await roots.count()
    if (count !== want.length) throw new Error(`${count} avatars, expected ${want.length}`)
    for (let i = 0; i < want.length; i++) {
      await attributeIs(roots.nth(i), 'data-state', want[i], `avatar ${i}`)
      await attributeIs(roots.nth(i), 'role', 'img', `avatar ${i}`)
    }
    return 'eight avatars, each an image with its own data-state'
  },
  async AgentAvatarCustom(page) {
    const roots = page.locator('.host .agent-avatar')
    await roots.first().waitFor({ timeout: 3000 })
    const names = ['Cat', 'Lamp', 'Voice']
    const count = await roots.count()
    if (count !== names.length) throw new Error(`${count} avatars, expected ${names.length}`)
    if ((await page.locator('.host .agent-avatar canvas').count()) !== 0)
      throw new Error('a canvas is drawn, expected no Face')
    const labelsAre = async (text: string, when: string) => {
      for (let i = 0; i < names.length; i++)
        await attributeIs(roots.nth(i), 'aria-label', `${names[i]} ${text}`, when)
    }
    const shown = (selector: string) =>
      page.locator(`.host ${selector}`).evaluate((el) => getComputedStyle(el).display !== 'none')
    for (let i = 0; i < names.length; i++) {
      await attributeIs(roots.nth(i), 'role', 'img', 'on mount')
      await attributeIs(roots.nth(i), 'data-state', 'thinking', 'on mount')
      await attributeIs(roots.nth(i).locator('svg'), 'aria-hidden', 'true', 'on mount')
    }
    await labelsAre('is thinking', 'on mount')
    if (!(await shown('.agent-avatar-custom-voice-dot')))
      throw new Error('the voice shows no travelling dot while it thinks')
    await page.locator('.host button', { hasText: 'done' }).click()
    await labelsAre('is done', 'the done button')
    if (!(await shown('.agent-avatar-custom-cat-happy')))
      throw new Error('the cat is not happy in done')
    if (!(await shown('.agent-avatar-custom-lamp-rays')))
      throw new Error('the lamp shows no rays in done')
    if (!(await shown('.agent-avatar-custom-voice-check')))
      throw new Error('the voice shows no check in done')
    await page.locator('.host button', { hasText: 'error' }).click()
    await labelsAre('had an error', 'the error button')
    if (!(await shown('.agent-avatar-custom-voice-cross')))
      throw new Error('the voice shows no x in error')
    if (await shown('.agent-avatar-custom-voice-check'))
      throw new Error('the voice still shows the check in error')
    return 'three Roots with no Face, Cat, Lamp and Voice, each an aria-hidden SVG; the buttons change every data-state and name, and the CSS swaps each picture'
  },
  async Timer(page) {
    const value = await timerValueIs(page, 'Focus session')
    const root = page.locator('.host .timer')
    const toggle = root.locator('button.timer-toggle')
    const reset = root.locator('button.timer-reset')
    const region = root.locator('[role=status]')
    await timerTextIs(page, '25:00', '25 minutes', 'on mount')
    await attributeIs(value, 'datetime', 'PT25M', 'on mount')
    await attributeIs(root, 'data-idle', '', 'on mount')
    await attributeIs(toggle, 'aria-label', 'Start', 'on mount')
    await attributeIs(toggle, 'aria-pressed', null, 'on mount')
    await attributeIs(reset, 'aria-label', 'Reset', 'on mount')
    await attributeIs(reset, 'aria-disabled', 'true', 'on mount')
    await attributeIs(region, 'aria-live', 'polite', 'on mount')
    await textIs(region, '', 'on mount')
    await timerIconIs(page, 'play', 'on mount')
    await timerPauseClock(page)
    await timerPress(toggle)
    await attributeIs(root, 'data-running', '', 'Start')
    await attributeIs(toggle, 'aria-label', 'Pause', 'Start')
    await attributeIs(reset, 'aria-disabled', null, 'Start')
    await timerIconIs(page, 'pause', 'Start')
    await timerAdvance(page, 1000)
    await timerTextIs(page, '24:59', '24 minutes, 59 seconds', 'one second later')
    await attributeIs(value, 'datetime', 'PT24M59S', 'one second later')
    await timerPress(toggle)
    await attributeIs(root, 'data-paused', '', 'Pause')
    await attributeIs(toggle, 'aria-label', 'Resume', 'Pause')
    await timerIconIs(page, 'play', 'Pause')
    await timerFocused(toggle, 'Pause')
    await timerAdvance(page, 5000)
    await timerTextIs(page, '24:59', '24 minutes, 59 seconds', 'five seconds paused')
    await timerPress(reset)
    await attributeIs(root, 'data-idle', '', 'Reset')
    await timerTextIs(page, '25:00', '25 minutes', 'Reset')
    await attributeIs(toggle, 'aria-label', 'Start', 'Reset')
    await attributeIs(reset, 'aria-disabled', 'true', 'Reset')
    await timerFocused(reset, 'Reset')
    await timerPress(toggle)
    await page.clock.fastForward(1500000)
    await timerSettle(page)
    await attributeIs(root, 'data-completed', '', 'at the end')
    await timerTextIs(page, '0:00', '0 seconds', 'at the end')
    await textIs(region, 'Time is up', 'at the end')
    await attributeIs(toggle, 'aria-label', 'Restart', 'at the end')
    await attributeIs(reset, 'aria-disabled', null, 'at the end')
    return 'a timer named Focus session at 25:00 ("25 minutes"); Start runs it (Pause, 24:59 after a second), Pause holds it for 5 s (Resume), Reset back to 25:00 (Start, reset unavailable and still focused); at the end 0:00, completed, "Time is up", Restart'
  },
  async TimerStopwatch(page) {
    await timerValueIs(page, 'Stopwatch')
    const root = page.locator('.host .timer')
    const toggle = root.locator('button.timer-toggle')
    const reset = root.locator('button', { hasText: 'Reset' })
    const lap = page.locator('.host button', { hasText: 'Lap' })
    const laps = () => page.locator('.host .timer-laps li').allTextContents()
    const lapsAre = (want: string[], step: string) =>
      until(
        page,
        async () => (await laps()).map((text) => text.replace(/\s+/g, ' ').trim()),
        want,
        (got) => `${step}: the laps read ${JSON.stringify(got)}`,
      )
    await timerTextIs(page, '0:00.00', '0 seconds', 'on mount')
    await timerUnitsAre(
      page,
      '[data-unit]',
      [
        ['minutes', '0'],
        ['seconds', '00'],
        ['milliseconds', '00'],
      ],
      'on mount',
    )
    await attributeIs(toggle, 'aria-label', 'Start', 'on mount')
    const name = await clipboardTriggerName(reset)
    if (name !== 'Reset') throw new Error(`the reset Trigger is named "${name}"`)
    await attributeIs(reset, 'aria-disabled', 'true', 'on mount')
    await timerPauseClock(page)
    const started = await page.evaluate(() => Date.now())
    await timerPress(toggle)
    await attributeIs(root, 'data-running', '', 'Start')
    await timerAdvanceTo(page, started + 2000)
    await timerPress(lap)
    await lapsAre(['Lap 1 · 2.00 s'], 'Lap at two seconds')
    await timerAdvanceTo(page, started + 5300)
    await timerPress(toggle)
    await attributeIs(root, 'data-paused', '', 'Pause')
    await timerTextIs(page, '0:05.30', '5 seconds', 'Pause at 5.3 s')
    await timerUnitsAre(
      page,
      '[data-unit]',
      [
        ['minutes', '0'],
        ['seconds', '05'],
        ['milliseconds', '30'],
      ],
      'Pause at 5.3 s',
    )
    await attributeIs(toggle, 'aria-label', 'Resume', 'Pause')
    await timerPress(lap)
    await lapsAre(['Lap 1 · 2.00 s', 'Lap 2 · 5.30 s'], 'Lap while paused')
    await timerAdvance(page, 5000)
    await timerTextIs(page, '0:05.30', '5 seconds', 'five seconds paused')
    await timerPress(reset)
    await attributeIs(root, 'data-idle', '', 'Reset')
    await timerTextIs(page, '0:00.00', '0 seconds', 'Reset')
    await lapsAre([], 'Reset')
    return 'a stopwatch in Segments at 0:00.00; Start, a Lap at 2.00 s from actionsRef.getTime(), Pause at 0:05.30 ("5 seconds"; 0 / 05 / 30), a second Lap, held for 5 s; Reset clears the time and the laps'
  },
  async TimerTarget(page) {
    const value = await timerValueIs(page, 'The sale ends at midnight UTC, in')
    const root = page.locator('.host .timer')
    const toggle = root.locator('button.timer-toggle')
    const region = root.locator('[role=status]')
    const segments = '[data-unit]:not(.timer-unit)'
    await timerPauseClock(page, TIMER_CLOCK_START + 2 * 3600000)
    await attributeIs(root, 'data-running', '', 'at 12:00 UTC')
    await attributeIs(root, 'data-pending', null, 'at 12:00 UTC')
    await timerUnitsAre(
      page,
      segments,
      [
        ['hours', '12'],
        ['minutes', '00'],
        ['seconds', '00'],
      ],
      'at 12:00 UTC',
    )
    await timerUnitsAre(
      page,
      '.timer-unit',
      [
        ['hours', 'hr'],
        ['minutes', 'min'],
        ['seconds', 'sec'],
      ],
      'at 12:00 UTC',
    )
    await textIs(value.locator(':scope > span:not([aria-hidden])'), '12 hours', 'at 12:00 UTC')
    await attributeIs(value, 'datetime', 'PT12H', 'at 12:00 UTC')
    await attributeIs(toggle, 'aria-label', 'Pause', 'at 12:00 UTC')
    await timerAdvance(page, 1000)
    await timerUnitsAre(
      page,
      segments,
      [
        ['hours', '11'],
        ['minutes', '59'],
        ['seconds', '59'],
      ],
      'one second later',
    )
    await textIs(
      value.locator(':scope > span:not([aria-hidden])'),
      '11 hours, 59 minutes, 59 seconds',
      'one second later',
    )
    await timerPress(toggle)
    await attributeIs(root, 'data-paused', '', 'Pause')
    await attributeIs(toggle, 'aria-label', 'Resume', 'Pause')
    await timerAdvance(page, 5000)
    await timerUnitsAre(
      page,
      segments,
      [
        ['hours', '11'],
        ['minutes', '59'],
        ['seconds', '59'],
      ],
      'five seconds paused',
    )
    await timerPress(toggle)
    await attributeIs(root, 'data-running', '', 'Resume')
    await timerUnitsAre(
      page,
      segments,
      [
        ['hours', '11'],
        ['minutes', '59'],
        ['seconds', '54'],
      ],
      'Resume jumps to the clock',
    )
    await page.clock.fastForward(Date.UTC(2026, 0, 2) - (TIMER_CLOCK_START + 2 * 3600000 + 6000))
    await timerSettle(page)
    await attributeIs(root, 'data-completed', '', 'at midnight')
    await timerUnitsAre(
      page,
      segments,
      [
        ['hours', '0'],
        ['minutes', '00'],
        ['seconds', '00'],
      ],
      'at midnight',
    )
    await textIs(region, 'Time is up', 'at midnight')
    await attributeIs(toggle, 'aria-disabled', 'true', 'at midnight')
    return 'counts down to midnight UTC from mount: at 12:00 12 hr 00 min 00 sec ("12 hours", PT12H); Pause holds 11:59:59 for 5 s, Resume jumps to 11:59:54; at midnight completed, "Time is up", the toggle unavailable'
  },
  async TimerExtend(page) {
    await timerValueIs(page, 'You will be signed out in')
    const root = page.locator('.host .timer')
    const add = root.locator('button')
    const region = root.locator('[role=status]')
    const log = page.locator('.host .timer-log')
    await attributeIs(root, 'data-running', '', 'on mount')
    await textIs(log, 'last change imperative-action', 'on mount')
    const name = await clipboardTriggerName(add)
    if (name !== 'Add 1 minute') throw new Error(`the add Trigger is named "${name}"`)
    await timerPauseClock(page)
    const drawnText = async () => ((await timerDrawn(page).textContent()) ?? '').trim()
    const before = await drawnText()
    for (let i = 0; i < 120 && (await drawnText()) === before; i++) await timerAdvance(page, 7)
    const shown = /^(\d+):(\d\d)$/.exec(await drawnText())
    const left = shown ? Number(shown[1]) * 60 + Number(shown[2]) : 0
    if (left <= 60 || left > 120) throw new Error(`the countdown shows ${shown?.[0]} after mount`)
    await timerAdvance(page, (left - 60) * 1000)
    await timerTextIs(page, '1:00', '1 minute', 'one minute left')
    await textIs(region, '1 minute left', 'one minute left')
    await timerPress(add)
    await timerTextIs(page, '2:00', '2 minutes', 'Add 1 minute')
    await textIs(log, 'last change trigger-press', 'Add 1 minute')
    await timerAdvance(page, 120000)
    await attributeIs(root, 'data-completed', '', 'at the end')
    await timerTextIs(page, '0:00', '0 seconds', 'at the end')
    await textIs(region, 'You are signed out', 'at the end')
    await textIs(log, 'last change signed out', 'at the end')
    await attributeIs(add, 'aria-disabled', 'true', 'at the end')
    return 'starts on mount (imperative-action); at 1:00 the region says "1 minute left"; Add 1 minute gives 2:00 (trigger-press); at the end 0:00, "You are signed out", onComplete, the add Trigger unavailable'
  },
  async Marquee(page) {
    const { root, control } = await marqueeRootIs(page, 'Partners')
    const viewport = page.locator('.host .marquee-viewport')
    await attributeIs(control, 'aria-label', 'Pause scrolling', 'on mount')
    await attributeIs(root, 'data-playing', '', 'on mount')
    await marqueeIconIs(page, 'pause', 'on mount')
    const moving = await marqueeUntil(
      page,
      (c) => c.length > 1 && marqueeMoving(c) && marqueeCopiesUntabbable(c),
      'once measured',
    )
    marqueeCopiesHidden(moving, 'once measured')
    const frame = (await viewport.boundingBox())!
    const pitch = moving[0].width + 32
    const copies = Math.ceil(frame.width / pitch)
    if (moving.length - 1 !== copies)
      throw new Error(`${moving.length - 1} copies for a pitch of ${pitch}px, expected ${copies}`)
    const gap = await marqueeVar(page, '--marquee-gap')
    if (gap !== '32px') throw new Error(`--marquee-gap is ${gap}, expected 32px`)
    const duration = parseFloat(await marqueeVar(page, '--marquee-duration'))
    if (Math.abs(duration - pitch / 50) > 0.01)
      throw new Error(`--marquee-duration is ${duration}s, expected ${pitch / 50}s at 50 px/s`)
    if (!/^calc\(-100% - 32px\) 0(px)?$/.test(await marqueeVar(page, '--marquee-translate')))
      throw new Error('--marquee-translate does not move toward the inline start')
    await marqueeSeek(page, 0.25)
    const quarter = (await marqueeContents(page))[0]
    if (Math.abs(quarter.x + pitch / 4) > 3)
      throw new Error(`a quarter in, the original is at ${quarter.x}px, expected ${-pitch / 4}px`)
    const moved = await marqueeMovesBy(page, 'x')
    if (!(moved < -5))
      throw new Error(`the original moved ${moved}px in 250 ms, expected about -12`)
    await viewport.hover({ timeout: 3000 })
    await attributeIs(root, 'data-paused', '', 'hover')
    await attributeIs(root, 'data-playing', '', 'hover')
    const held = await marqueeUntil(page, marqueeHeld, 'hover')
    await page.waitForTimeout(250)
    if (marqueeProgressMoved(held, await marqueeContents(page)))
      throw new Error('hover: the strip moved while held')
    const size = page.viewportSize()!
    await page.mouse.move(size.width - 1, size.height - 1)
    await attributeIs(root, 'data-paused', null, 'pointer leaves')
    await marqueeUntil(page, marqueeMoving, 'pointer leaves')
    await control.click()
    await attributeIs(root, 'data-playing', null, 'Pause')
    await attributeIs(control, 'aria-label', 'Start scrolling', 'Pause')
    await marqueeIconIs(page, 'play', 'Pause')
    const focused = await control.evaluate(
      (node) => node === (node as unknown as TimerNode).ownerDocument.activeElement,
    )
    if (!focused) throw new Error('Pause: the PlayControl lost focus')
    const stopped = await marqueeUntil(page, marqueeHeld, 'Pause')
    await page.waitForTimeout(250)
    const later = await marqueeContents(page)
    if (marqueeProgressMoved(stopped, later))
      throw new Error(
        `Pause: the strip moved from ${stopped[0].time} to ${later[0].time} ms while stopped`,
      )
    await control.click()
    await attributeIs(root, 'data-playing', '', 'Start')
    await attributeIs(control, 'aria-label', 'Pause scrolling', 'Start')
    await attributeIs(root, 'data-paused', null, 'Start under the pointer')
    await marqueeUntil(page, marqueeMoving, 'Start under the pointer')
    return `a marquee named Partners, ${copies} hidden copies in step at ${duration}s a pass (gap 32px, 50 px/s); a hover holds it in place; Pause scrolling stops it (Start scrolling, focus kept), Start runs it under the pointer`
  },
  async MarqueeVertical(page) {
    const { root, control } = await marqueeRootIs(page, 'Headlines')
    const viewport = page.locator('.host .marquee-viewport')
    await attributeIs(root, 'data-orientation', 'vertical', 'on mount')
    const moving = await marqueeUntil(
      page,
      (c) => c.length > 1 && marqueeMoving(c) && marqueeCopiesUntabbable(c),
      'once measured',
    )
    marqueeCopiesHidden(moving, 'once measured')
    const frame = (await viewport.boundingBox())!
    if (Math.round(frame.height) !== 120)
      throw new Error(`the Viewport is ${frame.height}px high, expected 120`)
    const clip = await viewport.evaluate(
      (node) =>
        (globalThis as unknown as Record<string, any>).getComputedStyle(node).overflowY as string,
    )
    if (clip !== 'clip') throw new Error(`the Viewport's overflow-y is ${clip}, expected clip`)
    const pitch = moving[0].height + 12
    const copies = Math.ceil(120 / pitch)
    if (moving.length - 1 !== copies)
      throw new Error(`${moving.length - 1} copies for a pitch of ${pitch}px, expected ${copies}`)
    if (!/^0(px)? calc\(-100% - 12px\)$/.test(await marqueeVar(page, '--marquee-translate')))
      throw new Error('--marquee-translate does not move on the block axis')
    await control.click()
    await attributeIs(control, 'aria-label', 'Start scrolling', 'Pause')
    await marqueeUntil(page, marqueeHeld, 'Pause')
    await marqueeSeek(page, 0.5)
    const half = await marqueeContents(page)
    if (Math.abs(half[0].y + pitch / 2) > 1.5 || Math.abs(half[0].x) > 0.5)
      throw new Error(
        `half way, the original is at ${half[0].x}, ${half[0].y}; expected 0, ${-pitch / 2}`,
      )
    if (Math.abs(half[1].y - half[0].y - pitch) > 1)
      throw new Error(
        `the first copy is ${half[1].y - half[0].y}px below the original, expected ${pitch}`,
      )
    return `a vertical marquee named Headlines in a Viewport 120px high (overflow-y clip), ${copies} hidden copy below the original; stopped and sought half way, it is ${pitch / 2}px up on the block axis only`
  },
  async MarqueeReverse(page) {
    const { root, control } = await marqueeRootIs(page, 'Departures')
    const reverse = page.locator('.host .marquee-reverse')
    await attributeIs(root, 'data-reverse', null, 'on mount')
    const moving = await marqueeUntil(
      page,
      (c) => c.length > 1 && marqueeMoving(c) && c.every((x) => x.direction === 'normal'),
      'on mount',
    )
    const pitch = moving[0].width + 32
    await control.click()
    await marqueeUntil(page, marqueeHeld, 'Pause')
    await marqueeSeek(page, 0.25)
    const before = (await marqueeContents(page))[0]
    if (Math.abs(before.x + pitch / 4) > 1)
      throw new Error(`a quarter in, the original is at ${before.x}px, expected ${-pitch / 4}px`)
    await reverse.click()
    await attributeIs(reverse, 'aria-pressed', 'true', 'Reverse')
    await attributeIs(root, 'data-reverse', '', 'Reverse')
    const after = await marqueeUntil(
      page,
      (c) =>
        marqueeHeld(c) &&
        c.every((x) => x.direction === 'reverse') &&
        Math.abs(c[0].time! - c[0].duration! * 0.75) < 2,
      'Reverse',
    )
    if (Math.abs(after[0].x - before.x) > 2)
      throw new Error(`Reverse: the original jumped from ${before.x}px to ${after[0].x}px`)
    await control.click()
    await attributeIs(control, 'aria-label', 'Pause scrolling', 'Start')
    await marqueeUntil(page, marqueeMoving, 'Start')
    const moved = await marqueeMovesBy(page, 'x')
    if (!(moved > 5))
      throw new Error(`reversed, the original moved ${moved}px in 250 ms, expected about 12`)
    return `stopped a quarter in (${Math.round(before.x)}px), Reverse sets data-reverse and animation-direction reverse at currentTime 0.75 of the pass with the content in place; Start moves it toward the inline end`
  },
  async MarqueeOverflow(page) {
    const { root, control } = await marqueeRootIs(page, 'Now playing')
    const toggle = page.locator('.host .marquee-length')
    await attributeIs(control, 'aria-disabled', 'true', 'short title')
    await attributeIs(root, 'data-overflowing', null, 'short title')
    await marqueeUntil(page, (c) => marqueeStill(c) && c[0].name === 'none', 'short title')
    await control.click({ force: true })
    await attributeIs(control, 'aria-label', 'Pause scrolling', 'a press while it fits')
    await marqueeUntil(page, marqueeStill, 'a press while it fits')
    await toggle.click()
    await attributeIs(toggle, 'aria-pressed', 'true', 'long title')
    await attributeIs(root, 'data-overflowing', '', 'long title')
    await attributeIs(control, 'aria-disabled', null, 'long title')
    const moving = await marqueeUntil(
      page,
      (c) => c.length > 1 && marqueeMoving(c) && marqueeCopiesUntabbable(c),
      'long title',
    )
    marqueeCopiesHidden(moving, 'long title')
    await toggle.click()
    await attributeIs(root, 'data-overflowing', null, 'short title again')
    await attributeIs(control, 'aria-disabled', 'true', 'short title again')
    await marqueeUntil(page, (c) => marqueeStill(c) && c[0].name === 'none', 'short title again')
    return `while the title fits no copies and no animation, the PlayControl aria-disabled and its press ignored; the long title overflows (data-overflowing, ${moving.length - 1} hidden copies, running); the short one again stops it`
  },
  async MarqueeLoop(page) {
    const { root, control } = await marqueeRootIs(page, 'Announcement')
    const log = page.locator('.host .marquee-log')
    await textIs(log, '0 of 3 passes', 'on mount')
    await marqueeUntil(
      page,
      (c) => c.length > 1 && marqueeMoving(c) && c.every((x) => x.iterations === '3'),
      'on mount',
    )
    for (const pass of [1, 2]) {
      await marqueeSeek(page, pass, -80)
      await textIs(log, `${pass} of 3 passes`, `pass ${pass}`)
      await attributeIs(root, 'data-completed', null, `pass ${pass}`)
    }
    await marqueeSeek(page, 3, -80)
    await attributeIs(root, 'data-completed', '', 'the third pass')
    await textIs(log, 'Done after 3 passes', 'the third pass')
    await attributeIs(root, 'data-playing', null, 'the third pass')
    await attributeIs(control, 'aria-label', 'Start scrolling', 'the third pass')
    await marqueeUntil(
      page,
      (c) => c.every((x) => x.state === null || x.state === 'finished'),
      'the third pass',
    )
    await control.click()
    await attributeIs(root, 'data-completed', null, 'Start')
    await attributeIs(control, 'aria-label', 'Pause scrolling', 'Start')
    await textIs(log, '0 of 3 passes', 'Start')
    const again = await marqueeUntil(page, marqueeMoving, 'Start')
    if (again[0].time! > 1000)
      throw new Error(`Start: the run restarted at ${again[0].time}ms, expected the beginning`)
    return 'loopCount 3: each pass counted by onLoopComplete (1, 2), the third ends it (data-completed, onComplete, Start scrolling); Start runs it again from the beginning'
  },
  async Scheduler(page) {
    const root = await schedulerRoot(page)
    const heading = root.locator(HEADING)
    const grid = root.locator('[role=grid]')
    const headingId = await heading.getAttribute('id')
    await attributeIs(root, 'role', 'group', 'on mount')
    await attributeIs(root, 'aria-labelledby', headingId, 'on mount')
    await attributeIs(grid, 'aria-labelledby', headingId, 'on mount')
    await attributeIs(heading, 'aria-live', 'polite', 'on mount')
    await schedulerHeadingIs(root, '2026-11-08', '2026-11-14', 'on mount')
    const headers = root.locator('[role=columnheader]')
    if ((await headers.count()) !== 8)
      throw new Error(`${await headers.count()} column headers, expected 8`)
    await attributeIs(
      root.locator('[role=columnheader][aria-current=date]'),
      'aria-label',
      'Tuesday, November 10',
      'on mount',
    )
    const stops = root.locator('[role=gridcell][tabindex="0"]')
    if ((await stops.count()) !== 1) throw new Error(`${await stops.count()} slots are Tab stops`)
    await attributeIs(
      stops,
      'aria-label',
      'Tuesday, November 10, 10:30 AM',
      'the tab stop holds now',
    )
    // Design review (9:00 to 10:30) and Standup (9:30 to 10:00) share Tuesday in two columns.
    const design = schedulerEvent(root, 'Design review')
    const standup = schedulerEvent(root, 'Standup')
    for (const [event, column] of [
      [design, '0'],
      [standup, '1'],
    ] as const) {
      if ((await schedulerVar(event, '--scheduler-event-columns')) !== '2')
        throw new Error('the overlapping Events are not laid out in two columns')
      if ((await schedulerVar(event, '--scheduler-event-column')) !== column)
        throw new Error(`an overlapping Event is not in column ${column}`)
    }
    const a = (await design.boundingBox())!
    const b = (await standup.boundingBox())!
    if (b.x < a.x + a.width - 1) throw new Error('Standup is drawn over Design review')
    if (Math.abs(a.width - b.width) > 1) throw new Error('the two columns differ in width')
    if (Math.abs(a.height - 3 * b.height) > 3)
      throw new Error(
        `Design review is ${a.height}px high, expected three of Standup's ${b.height}px`,
      )
    const now = root.locator('.scheduler-now')
    const slot = (await stops.boundingBox())!
    const line = (await now.boundingBox())!
    if (Math.abs(line.y - (slot.y + slot.height / 3)) > 2)
      throw new Error(`the NowIndicator is at ${line.y}, expected a third into the 10:30 slot`)
    await stops.focus()
    await root.locator('button[aria-label="Next week"]').click()
    await schedulerHeadingIs(root, '2026-11-15', '2026-11-21', 'Next week')
    await root.locator('button', { hasText: 'Today' }).click()
    await schedulerHeadingIs(root, '2026-11-08', '2026-11-14', 'Today')
    await attributeIs(root.locator('button[aria-label="Next week"]'), 'type', 'button', 'Today')
    await root.locator('button', { hasText: 'Work week' }).click()
    await attributeIs(root, 'data-view', 'workWeek', 'Work week')
    await until(
      page,
      () => headers.count(),
      6,
      (n) => `Work week: ${n} column headers, expected 6`,
    )
    await root.locator('button', { hasText: /^Day$/ }).click()
    await attributeIs(root, 'data-view', 'day', 'Day')
    await until(
      page,
      () => headers.count(),
      2,
      (n) => `Day: ${n} column headers, expected 2`,
    )
    await textIs(heading, 'Tuesday, November 10, 2026', 'Day')
    await attributeIs(root.locator('button[aria-label="Next day"]'), 'type', 'button', 'Day')
    return 'a group and a grid named by the Heading (November 8 – 14, 2026), today’s column aria-current, the tab stop on the slot holding now; Design review and Standup in two equal columns, the NowIndicator a third into 10:30; Next week moves a week, Today back; Work week 5 days, Day 1'
  },
  async SchedulerDrag(page) {
    const root = await schedulerRoot(page)
    const log = schedulerLog(page)
    await textIs(log, 'Drag an event, or a handle at its edge.', 'on mount')
    await attributeIs(root.locator('[role=grid]'), 'aria-label', 'Team week', 'on mount')
    const standup = schedulerEvent(root, 'Standup')
    const move = await schedulerHandle(standup, 'move')
    await attributeIs(move, 'aria-label', 'Move event', 'on mount')
    await attributeIs(move, 'aria-pressed', 'false', 'on mount')
    const focus = schedulerEvent(root, 'Focus time')
    const end = await schedulerHandle(focus, 'end')
    await attributeIs(end, 'aria-label', 'Resize end of event', 'on mount')
    const retro = schedulerEvent(root, 'Retro')
    await retro.scrollIntoViewIfNeeded()
    const box = (await retro.boundingBox())!
    const slot = (await root.locator('[role=gridcell]').first().boundingBox())!
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    for (let step = 1; step <= 8; step++) await page.mouse.move(x, y + (step * 2 * slot.height) / 8)
    await page.mouse.up()
    await textIs(log, 'Retro: 2026-11-12 12:00 to 2026-11-12 13:00', 'a pointer drag of two slots')
    return 'the handles are named and not pressed; a pointer drag of two slots moves Retro an hour, each change written into the app’s events'
  },
  async SchedulerMonth(page) {
    const root = await schedulerRoot(page)
    await attributeIs(root, 'data-view', 'month', 'on mount')
    await textIs(root.locator(HEADING), 'November 2026', 'on mount')
    const headers = root.locator('[role=columnheader]')
    if ((await headers.count()) !== 7) throw new Error(`${await headers.count()} weekday headers`)
    const cells = root.locator('[role=gridcell]')
    if ((await cells.count()) !== 35)
      throw new Error(`${await cells.count()} day cells, expected 35`)
    const tuesday = root.locator('[role=gridcell][aria-label^="Tuesday, November 10"]')
    await attributeIs(tuesday, 'aria-current', 'date', 'on mount')
    const more = tuesday.locator('button')
    await attributeIs(more, 'aria-label', '2 more events on Tuesday, November 10', 'on mount')
    await attributeIs(more, 'data-count', '2', 'on mount')
    await textIs(more, '+2', 'on mount')
    const events = tuesday.locator('[role=button]')
    if ((await events.count()) !== 2)
      throw new Error(`${await events.count()} Events drawn on the 10th`)
    if ((await schedulerEvent(root, 'Team offsite').count()) !== 2)
      throw new Error('Team offsite is not drawn on both of its days')
    await more.click()
    await until(
      page,
      () => events.count(),
      4,
      (n) => `MoreButton: ${n} Events on the 10th, expected 4`,
    )
    await until(
      page,
      () => more.count(),
      0,
      () => 'MoreButton: it is still there',
    )
    await root.locator('button[aria-label="Next month"]').click()
    await textIs(root.locator(HEADING), 'December 2026', 'Next month')
    return 'a month of 35 cells under 7 weekdays; the 10th draws two Events and a MoreButton (+2, "2 more events on Tuesday, November 10"), whose press shows all four; Team offsite on both its days; Next month moves to December 2026'
  },
  async SchedulerAgenda(page) {
    const root = await schedulerRoot(page)
    await attributeIs(root, 'data-view', 'agenda', 'on mount')
    await schedulerHeadingIs(root, '2026-11-10', '2026-11-16', 'on mount')
    const days = root.locator('.scheduler-agenda [role=group]')
    if ((await days.count()) !== 3) throw new Error(`${await days.count()} agenda days, expected 3`)
    const first = days.first()
    const labelledBy = await first.getAttribute('aria-labelledby')
    await attributeIs(first.locator('h3'), 'id', labelledBy, 'on mount')
    await textIs(first.locator('h3'), 'Tuesday, November 10, 2026', 'on mount')
    const events = root.locator('.scheduler-agenda [role=button]')
    if ((await events.count()) !== 4) throw new Error(`${await events.count()} agenda Events`)
    for (let i = 0; i < 4; i++) await attributeIs(events.nth(i), 'tabindex', '0', `Event ${i + 1}`)
    if ((await root.locator('.scheduler-agenda > .muted').count()) !== 0)
      throw new Error('Empty is drawn while there are events')
    await root.locator('button[aria-label="Next 7 days"]').click()
    await schedulerHeadingIs(root, '2026-11-17', '2026-11-23', 'Next 7 days')
    await until(
      page,
      () => days.count(),
      0,
      (n) => `Next 7 days: ${n} agenda days`,
    )
    await textIs(
      root.locator('.scheduler-agenda > .muted'),
      'No events in these days.',
      'Next 7 days',
    )
    return 'three day groups named by their headings, four Events each a Tab stop; Next 7 days shows Empty'
  },
  async SchedulerUnavailable(page) {
    const root = await schedulerRoot(page)
    const log = schedulerLog(page)
    await textIs(log, 'Nothing selected', 'on mount')
    const unavailable = root.locator('[role=gridcell][aria-disabled=true]')
    if ((await unavailable.count()) !== 12)
      throw new Error(`${await unavailable.count()} unavailable slots, expected 12`)
    const noon = root.locator('[role=gridcell][aria-label="Tuesday, November 10, 12:00 PM"]')
    await attributeIs(noon, 'data-unavailable', '', 'on mount')
    await attributeIs(noon, 'aria-selected', null, 'on mount')
    const stop = root.locator('[role=gridcell][tabindex="0"]')
    await attributeIs(stop, 'aria-label', 'Tuesday, November 10, 8:00 AM', 'on mount')
    await stop.focus()
    await page.keyboard.press('Enter')
    await textIs(log, 'Selected 2026-11-10 08:00 to 2026-11-10 09:00', 'Enter')
    await until(
      page,
      () => root.locator('[role=gridcell][aria-selected=true]').count(),
      2,
      (n) => `Enter: ${n} slots selected, expected 2`,
    )
    return 'twelve unavailable slots (aria-disabled, data-unavailable, no aria-selected); Enter on 8:00 selects an hour (two slots, onValueChange)'
  },
  async Progress(page) {
    const bar = page.locator('.host [role=progressbar]')
    const now = () => bar.getAttribute('aria-valuenow')
    if ((await now()) !== '20') throw new Error(`starts at ${await now()}`)
    const add = page.locator('.host button', { hasText: 'Add 20' })
    await add.click()
    await page.waitForFunction(
      () =>
        document.querySelector('.host [role=progressbar]')?.getAttribute('aria-valuenow') === '40',
      undefined,
      { timeout: 3000 },
    )
    const label = await bar.getAttribute('aria-labelledby')
    if (!label || (await page.locator(`#${label}`).textContent())?.trim() !== 'Uploading')
      throw new Error('the bar is not labelled by "Uploading"')
    const fill = page.locator('.host .range-fill')
    const width = await fill.evaluate((el) => (el as HTMLElement).style.width)
    if (width !== '40%') throw new Error(`the indicator is ${width} wide`)
    // Back-to-back clicks past the end stop at 100 and mark the bar complete.
    for (let i = 0; i < 5; i++) await add.click()
    await page.waitForFunction(
      () =>
        document.querySelector('.host [role=progressbar]')?.getAttribute('aria-valuenow') === '100',
      undefined,
      { timeout: 3000 },
    )
    if ((await bar.getAttribute('data-complete')) === null)
      throw new Error('no data-complete at 100')
    await page.locator('.host button', { hasText: 'Indeterminate' }).click()
    await page.waitForFunction(
      () =>
        document.querySelector('.host [role=progressbar]')?.hasAttribute('aria-valuenow') === false,
      undefined,
      { timeout: 3000 },
    )
    if ((await bar.getAttribute('data-indeterminate')) === null)
      throw new Error('no data-indeterminate without a value')
    // The keyboard works the same way.
    await page.locator('.host button', { hasText: 'Reset' }).focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction(
      () =>
        document.querySelector('.host [role=progressbar]')?.getAttribute('aria-valuenow') === '20',
      undefined,
      { timeout: 3000 },
    )
    return 'aria-valuenow 20 -> 40 by click, 100 after five quick clicks (data-complete), indeterminate without a value, 20 by Enter on Reset'
  },
  async ProgressUpload(page) {
    const bar = page.locator('.host [role=progressbar]')
    const now = async () => Number(await bar.getAttribute('aria-valuenow'))
    const button = page.locator('.host .row button')
    const status = page.locator('.host [role=status]')
    const text = async (el: typeof button) => (await el.textContent())?.trim()
    if ((await now()) !== 0) throw new Error(`starts at ${await now()}`)
    if ((await text(button)) !== 'Start') throw new Error(`the button reads ${await text(button)}`)
    if ((await text(status)) !== 'Ready to upload')
      throw new Error('the status is not Ready to upload')
    await button.click()
    await page.waitForFunction(
      () =>
        Number(document.querySelector('.host [role=progressbar]')?.getAttribute('aria-valuenow')) >
        0,
      undefined,
      { timeout: 3000 },
    )
    if ((await text(button)) !== 'Pause')
      throw new Error('the button does not read Pause while running')
    if ((await text(status)) !== 'Uploading…') throw new Error('the status is not Uploading…')
    // Pause by keyboard: the value stops where it is.
    await button.focus()
    await page.keyboard.press('Enter')
    await page.locator('.host .row button', { hasText: 'Resume' }).waitFor({ timeout: 3000 })
    await page.waitForTimeout(100)
    const held = await now()
    await page.waitForTimeout(800)
    if ((await now()) !== held)
      throw new Error(`the value moved from ${held} to ${await now()} while paused`)
    if ((await text(status)) !== 'Paused') throw new Error('the status is not Paused')
    await button.click()
    await page.waitForFunction(
      () =>
        document.querySelector('.host [role=progressbar]')?.getAttribute('aria-valuenow') === '100',
      undefined,
      { timeout: 8000 },
    )
    if ((await bar.getAttribute('data-complete')) === null)
      throw new Error('no data-complete at 100')
    const width = await page
      .locator('.host .range-fill')
      .evaluate((el) => (el as HTMLElement).style.width)
    if (width !== '100%') throw new Error(`the indicator is ${width} wide at 100`)
    if ((await text(status)) !== 'Upload complete')
      throw new Error('the status is not Upload complete')
    if ((await text(button)) !== 'Restart') throw new Error('the button does not read Restart')
    await button.focus()
    await page.keyboard.press('Space')
    await page.waitForFunction(
      () => {
        const value = document
          .querySelector('.host [role=progressbar]')
          ?.getAttribute('aria-valuenow')
        return value !== null && value !== undefined && Number(value) < 100
      },
      undefined,
      { timeout: 3000 },
    )
    if ((await text(button)) !== 'Pause') throw new Error('Restart does not run the upload again')
    return 'Start runs the value up, Enter pauses it (held for 800 ms), a click resumes to 100 (data-complete, "Upload complete"), Space on Restart runs it again'
  },
  async Meter(page) {
    const meter = page.locator('.host [role=meter]')
    const now = () => meter.getAttribute('aria-valuenow')
    if ((await now()) !== '24') throw new Error(`starts at ${await now()}`)
    const use = page.locator('.host button', { hasText: 'Use 10' })
    await use.click()
    await page.waitForFunction(
      () => document.querySelector('.host [role=meter]')?.getAttribute('aria-valuenow') === '34',
      undefined,
      { timeout: 3000 },
    )
    const label = await meter.getAttribute('aria-labelledby')
    if (!label || (await page.locator(`#${label}`).textContent())?.trim() !== 'Storage used')
      throw new Error('the meter is not labelled by "Storage used"')
    const width = await page
      .locator('.host .range-fill')
      .evaluate((el) => (el as HTMLElement).style.width)
    if (width !== '34%') throw new Error(`the indicator is ${width} wide`)
    const text = await meter.getAttribute('aria-valuetext')
    if (text !== '34%') throw new Error(`aria-valuetext ${text}`)
    // Quick clicks to the other end stop at 0.
    const free = page.locator('.host button', { hasText: 'Free 10' })
    for (let i = 0; i < 5; i++) await free.click()
    await page.waitForFunction(
      () => document.querySelector('.host [role=meter]')?.getAttribute('aria-valuenow') === '0',
      undefined,
      { timeout: 3000 },
    )
    await use.focus()
    await page.keyboard.press('Space')
    await page.waitForFunction(
      () => document.querySelector('.host [role=meter]')?.getAttribute('aria-valuenow') === '10',
      undefined,
      { timeout: 3000 },
    )
    return 'aria-valuenow 24 -> 34 (labelled, "34%", indicator 34%), 0 after five quick clicks, 10 by Space'
  },
  async MeterFormat(page) {
    const meters = page.locator('.host [role=meter]')
    await meters.first().waitFor({ timeout: 3000 })
    const count = await meters.count()
    if (count !== 2) throw new Error(`${count} meters, expected 2`)
    const read = (n: number) =>
      meters.nth(n).evaluate((el) => ({
        now: el.getAttribute('aria-valuenow'),
        min: el.getAttribute('aria-valuemin'),
        max: el.getAttribute('aria-valuemax'),
        text: el.getAttribute('aria-valuetext'),
        label: document
          .getElementById(el.getAttribute('aria-labelledby') ?? '')
          ?.textContent?.trim(),
      }))
    const temperature = await read(0)
    if (temperature.label !== 'Room temperature')
      throw new Error(`first meter is "${temperature.label}"`)
    if (temperature.now !== '21' || temperature.min !== '10' || temperature.max !== '30')
      throw new Error(`the scale is ${temperature.min}..${temperature.max} at ${temperature.now}`)
    if (!/^21\s?°C$/.test(temperature.text ?? ''))
      throw new Error(`aria-valuetext "${temperature.text}"`)
    const budget = await read(1)
    if (budget.label !== 'Budget spent') throw new Error(`second meter is "${budget.label}"`)
    if (budget.now !== '340' || budget.min !== '0' || budget.max !== '500')
      throw new Error(`the scale is ${budget.min}..${budget.max} at ${budget.now}`)
    if (budget.text !== '$340') throw new Error(`aria-valuetext "${budget.text}"`)
    const shown = await page.locator('.host .range-head .muted').allTextContents()
    if (shown[0]?.trim() !== temperature.text || shown[1]?.trim() !== budget.text)
      throw new Error(`the visible values read ${shown.join(' / ')}`)
    const widths = await page
      .locator('.host .range-fill')
      .evaluateAll((els) => els.map((el) => (el as HTMLElement).style.width))
    if (widths.join() !== '55%,68%')
      throw new Error(`the indicators are ${widths.join(' / ')} wide`)
    return `"${temperature.text}" on 10..30 (indicator 55%) and "${budget.text}" on 0..500 (indicator 68%), as aria-valuetext and as visible text`
  },
  async MeterGroup(page) {
    await groupLabelIs(page, 'Storage used')
    const total = page.locator('.host .range-head .muted')
    await groupNowIs(page, 'meter', ['20', '35', '12'], 'on mount')
    await groupNamesAre(page, 'meter', ['Apps', 'Photos', 'System'])
    await attributeIs(
      page.locator('.host [role=meter]').nth(1),
      'aria-valuetext',
      '35%',
      'on mount',
    )
    await groupWidthsAre(page, [20, 35, 12], 'on mount')
    await textIs(total, '67%', 'on mount')
    const add = page.locator('.host button', { hasText: 'Import photos' })
    await add.click()
    await groupNowIs(page, 'meter', ['20', '45', '12'], 'Import photos')
    await groupWidthsAre(page, [20, 45, 12], 'Import photos')
    // Quick clicks past the capacity stop at what is free.
    for (let i = 0; i < 5; i++) await add.click()
    await groupNowIs(page, 'meter', ['20', '68', '12'], 'five quick imports')
    await textIs(total, '100%', 'five quick imports')
    await page.locator('.host button', { hasText: 'Delete photos' }).focus()
    await page.keyboard.press('Enter')
    await groupNowIs(page, 'meter', ['20', '58', '12'], 'Enter on Delete photos')
    await groupWidthsAre(page, [20, 58, 12], 'Enter on Delete photos')
    return 'a group labelled "Storage used" with a meter per kind named by its legend; Photos 35 -> 45 by click, 68 after five quick clicks (total 100%), 58 by Enter; the segments follow'
  },
  async MeterGroupOverflow(page) {
    const group = await groupLabelIs(page, 'Spent of $2,000')
    const total = page.locator('.host .range-group-value')
    const money = (amount: number) =>
      page.evaluate(
        (n) =>
          new Intl.NumberFormat(undefined, {
            style: 'currency',
            currency: 'USD',
            maximumFractionDigits: 0,
          }).format(n),
        amount,
      )
    await groupNowIs(page, 'meter', ['1200', '500', '200'], 'on mount')
    await groupNamesAre(page, 'meter', ['Rent', 'Food', 'Travel'])
    await groupWidthsAre(page, [60, 25, 10], 'on mount')
    await attributeIs(group, 'data-overflow', null, 'on mount')
    await textIs(total, await money(1900), 'on mount')
    await page.locator('.host button', { hasText: 'Book a trip' }).click()
    await groupNowIs(page, 'meter', ['1200', '500', '600'], 'Book a trip')
    await attributeIs(group, 'data-overflow', '', 'Book a trip')
    await attributeIs(total, 'data-overflow', '', 'Book a trip')
    await textIs(total, await money(2300), 'Book a trip')
    // Past max the segments keep their proportions and fill the track.
    await groupWidthsAre(page, [52.2, 21.7, 26.1], 'Book a trip')
    await page.locator('.host button', { hasText: 'Cancel the trip' }).focus()
    await page.keyboard.press('Space')
    await attributeIs(group, 'data-overflow', null, 'Space on Cancel the trip')
    await groupWidthsAre(page, [60, 25, 10], 'Space on Cancel the trip')
    return 'meters at 1200, 500 and 200 of 2000 (60%, 25%, 10% wide); Book a trip: 2300, data-overflow on the group and the total, segments scaled to the total (52.2%, 21.7%, 26.1%); Space on Cancel the trip undoes it'
  },
  async ProgressGroup(page) {
    const group = await groupLabelIs(page, 'Publishing the video')
    const next = page.locator('.host button', { hasText: 'Next step' })
    await groupNowIs(page, 'progressbar', ['20', '0', '0'], 'on mount')
    await groupNamesAre(page, 'progressbar', ['Upload', 'Process', 'Publish'])
    await groupWidthsAre(page, [20, 0, 0], 'on mount')
    await attributeIs(group, 'data-progressing', '', 'on mount')
    await attributeIs(page.locator('.host .range-group-fill').nth(1), 'data-empty', '', 'on mount')
    await next.click()
    await groupNowIs(page, 'progressbar', ['40', '0', '0'], 'Next step')
    // Quick clicks past the last step stop there and complete the group.
    for (let i = 0; i < 6; i++) await next.click()
    await groupNowIs(page, 'progressbar', ['40', '35', '25'], 'six quick steps')
    await groupWidthsAre(page, [40, 35, 25], 'six quick steps')
    await attributeIs(group, 'data-complete', '', 'six quick steps')
    await textIs(page.locator('.host .range-head .muted'), '100%', 'six quick steps')
    await page.locator('.host button', { hasText: 'Reset' }).focus()
    await page.keyboard.press('Enter')
    await groupNowIs(page, 'progressbar', ['20', '0', '0'], 'Enter on Reset')
    await attributeIs(group, 'data-progressing', '', 'Enter on Reset')
    return 'a group labelled "Publishing the video" with a progress bar per stage; 20 -> 40 by click, 40, 35, 25 after six quick clicks (data-complete, 100%), back to 20 by Enter on Reset'
  },
  async ProgressGroupIndeterminate(page) {
    const group = await groupLabelIs(page, 'Backing up')
    const bars = page.locator('.host [role=progressbar]')
    await groupNowIs(page, 'progressbar', [null, null], 'on mount')
    await groupNamesAre(page, 'progressbar', ['Photos', 'Documents'])
    await attributeIs(bars.nth(0), 'aria-valuetext', 'indeterminate progress', 'on mount')
    await attributeIs(group, 'data-indeterminate', '', 'on mount')
    await attributeIs(
      page.locator('.host .range-group-track'),
      'data-indeterminate',
      '',
      'on mount',
    )
    await groupWidthsAre(page, [null, null], 'on mount')
    await page.locator('.host button', { hasText: 'Finish scanning' }).click()
    await groupNowIs(page, 'progressbar', ['30', '20'], 'Finish scanning')
    await groupWidthsAre(page, [30, 20], 'Finish scanning')
    await attributeIs(group, 'data-progressing', '', 'Finish scanning')
    await attributeIs(bars.nth(1), 'aria-valuetext', '20%', 'Finish scanning')
    await page.locator('.host button', { hasText: 'Scan again' }).focus()
    await page.keyboard.press('Enter')
    await groupNowIs(page, 'progressbar', [null, null], 'Enter on Scan again')
    await attributeIs(group, 'data-indeterminate', '', 'Enter on Scan again')
    return 'two indeterminate progress bars (no aria-valuenow, "indeterminate progress", no segment width); Finish scanning: 30 and 20 (data-progressing); Enter on Scan again: indeterminate again'
  },
  async Collapsible(page) {
    const trigger = page.locator('.host button', { hasText: 'Recovery keys' })
    const expanded = () => trigger.getAttribute('aria-expanded')
    if ((await expanded()) !== 'false')
      throw new Error(`starts with aria-expanded ${await expanded()}`)
    const panel = page.locator('.host .collapsible-panel')
    // The html Panel is the author's element: closed, it stays in the page, hidden and empty.
    if (
      await (
        isHtml() ? page.locator('.host .collapsible-panel:not([hidden]), .host .keys') : panel
      ).count()
    )
      throw new Error('the closed panel is in the DOM')
    await trigger.click()
    await page.locator('.host', { hasText: 'Panel is open' }).waitFor({ timeout: 3000 })
    await panel.getByText('alien-bean-pasta').waitFor({ timeout: 3000 })
    if ((await expanded()) !== 'true') throw new Error('aria-expanded is not true when open')
    if ((await trigger.getAttribute('aria-controls')) !== (await panel.getAttribute('id')))
      throw new Error('aria-controls does not point at the panel')
    // The panel animates to its measured height and ends at it.
    await page.waitForFunction(
      () => {
        const el = document.querySelector<HTMLElement>('.host .collapsible-panel')
        return (
          !!el && !el.hasAttribute('data-starting-style') && el.getBoundingClientRect().height > 40
        )
      },
      undefined,
      { timeout: 3000 },
    )
    await trigger.click()
    await page.locator('.host', { hasText: 'Panel is closed' }).waitFor({ timeout: 3000 })
    if (isHtml()) await page.locator('.host .keys').waitFor({ state: 'detached', timeout: 3000 })
    else await panel.waitFor({ state: 'detached', timeout: 3000 })
    // Back-to-back key presses: an odd number leaves it open, once the animation has settled.
    for (let i = 0; i < 3; i++) await page.keyboard.press('Enter')
    await page.locator('.host', { hasText: 'Panel is open' }).waitFor({ timeout: 3000 })
    await page.waitForTimeout(400)
    if ((await expanded()) !== 'true' || !(await panel.count()))
      throw new Error('three Enter presses did not leave the panel open')
    return 'closed panel absent, opened and closed by click, open after three quick Enter presses'
  },
  async CollapsibleControlled(page) {
    const trigger = page.locator('.host button', { hasText: 'Delivery notes' })
    const note = page.locator('.host').getByText('Leave the parcel')
    const button = (name: string) =>
      page.locator('.host').getByRole('button', { name, exact: true })
    const state = (word: string) =>
      page.locator('.host', { hasText: `Panel is ${word}` }).waitFor({ timeout: 3000 })
    const expanded = () => trigger.getAttribute('aria-expanded')
    if ((await expanded()) !== 'false')
      throw new Error(`starts with aria-expanded ${await expanded()}`)
    if (await note.count()) throw new Error('the closed panel shows its text')
    // A button outside the panel opens it.
    await button('Open').click()
    await state('open')
    await note.waitFor({ timeout: 3000 })
    if ((await expanded()) !== 'true') throw new Error('Open left aria-expanded false')
    // A button inside it closes it.
    await button('Done').click()
    await state('closed')
    await note.waitFor({ state: 'detached', timeout: 3000 })
    if ((await expanded()) !== 'false') throw new Error('Done left aria-expanded true')
    // The trigger still works, and the Close button outside closes it by keyboard.
    await trigger.focus()
    await page.keyboard.press('Enter')
    await state('open')
    await note.waitFor({ timeout: 3000 })
    await button('Close').focus()
    await page.keyboard.press('Space')
    await state('closed')
    await note.waitFor({ state: 'detached', timeout: 3000 })
    if ((await expanded()) !== 'false') throw new Error('Close left aria-expanded true')
    return 'Open, Done, Enter on the trigger and Space on Close each change the state the text reads and aria-expanded'
  },
  async CollapsibleHiddenUntilFound(page) {
    const trigger = page.locator('.host button', { hasText: 'Billing details' })
    const panel = page.locator('.host .collapsible-panel')
    const expanded = () => trigger.getAttribute('aria-expanded')
    if ((await panel.getAttribute('hidden')) !== 'until-found')
      throw new Error(`the closed panel is hidden="${await panel.getAttribute('hidden')}"`)
    if ((await expanded()) !== 'false') throw new Error('the panel starts open')
    if (!(await panel.getByText('bank transfer').count()))
      throw new Error('the closed panel is not in the page')
    // A find-in-page match fires beforematch on the panel, which opens it.
    await panel.evaluate((el) => el.dispatchEvent(new Event('beforematch', { bubbles: true })))
    await page.locator('.host', { hasText: 'Panel is open' }).waitFor({ timeout: 3000 })
    if ((await expanded()) !== 'true') throw new Error('a match left aria-expanded false')
    if ((await panel.getAttribute('hidden')) !== null) throw new Error('the found panel is hidden')
    await trigger.click()
    await page.locator('.host', { hasText: 'Panel is closed' }).waitFor({ timeout: 3000 })
    await page.waitForFunction(
      () =>
        document.querySelector('.host .collapsible-panel')?.getAttribute('hidden') ===
        'until-found',
      undefined,
      { timeout: 3000 },
    )
    return 'closed panel is hidden="until-found" and in the page, a match opened it, the trigger closed it back to hidden="until-found"'
  },
  async Checkbox(page) {
    const boxes = page.locator('.host [role=checkbox]')
    if ((await boxes.count()) !== 3)
      throw new Error(`${await boxes.count()} checkboxes, expected 3`)
    const [terms, updates, disabled] = [boxes.nth(0), boxes.nth(1), boxes.nth(2)]
    const checked = (box: typeof terms) => box.getAttribute('aria-checked')
    if ((await checked(terms)) !== 'false') throw new Error('the terms start ticked')
    if ((await checked(updates)) !== 'true') throw new Error('defaultChecked did not tick')
    await terms.click()
    await page.locator('.host', { hasText: 'The terms are accepted' }).waitFor({ timeout: 3000 })
    if ((await terms.getAttribute('data-checked')) === null) throw new Error('no data-checked')
    if ((await terms.locator('.checkbox-indicator').count()) !== 1) throw new Error('no indicator')
    await terms.click()
    await page
      .locator('.host', { hasText: 'The terms are not accepted' })
      .waitFor({ timeout: 3000 })
    // The label ticks it too, and three quick clicks leave it ticked.
    await page.locator('.host').getByText('Accept the terms').click()
    await page.locator('.host', { hasText: 'The terms are accepted' }).waitFor({ timeout: 3000 })
    await terms.click()
    await terms.click()
    await terms.click()
    await page
      .locator('.host', { hasText: 'The terms are not accepted' })
      .waitFor({ timeout: 3000 })
    await page.locator('.host').getByText('Send me updates').click()
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.host [role=checkbox]')[1].getAttribute('aria-checked') ===
        'false',
    )
    await disabled.click({ force: true })
    await page.waitForTimeout(150)
    if (
      (await checked(disabled)) !== 'false' ||
      (await disabled.getAttribute('data-disabled')) === null
    )
      throw new Error('the disabled checkbox was ticked or has no data-disabled')
    return 'ticked and unticked by click, label ticks, three quick clicks, disabled ignored'
  },
  async CheckboxIndeterminate(page) {
    const boxes = page.locator('.host [role=checkbox]')
    if ((await boxes.count()) !== 4)
      throw new Error(`${await boxes.count()} checkboxes, expected 4`)
    const [all, report, budget, notes] = [0, 1, 2, 3].map((i) => boxes.nth(i))
    const states = (want: string, step: string) =>
      until(
        page,
        () =>
          boxes.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-checked')).join(' ')),
        want,
        (got) => `${step}: aria-checked reads "${got}", expected "${want}"`,
      )
    const selected = (want: string, step: string) =>
      textIs(page.locator('.host .muted'), `${want} of 3 selected`, step)
    await states('mixed false true false', 'on mount')
    await selected('1', 'on mount')
    await report.click()
    await states('mixed true true false', 'report ticked')
    await selected('2', 'report ticked')
    await notes.click()
    await states('true true true true', 'notes ticked')
    await selected('3', 'notes ticked')
    await all.click()
    await states('false false false false', 'Select all unticked')
    await selected('0', 'Select all unticked')
    await budget.click()
    await states('mixed false true false', 'budget ticked')
    await all.click()
    await states('true true true true', 'Select all pressed while mixed')
    await selected('3', 'Select all pressed while mixed')
    await budget.focus()
    await page.keyboard.press('Space')
    await states('mixed true false true', 'Space on budget')
    await selected('2', 'Space on budget')
    return 'Select all is mixed while some are ticked, ticks all from mixed, clears all from ticked, and follows each file'
  },
  async CheckboxForm(page) {
    const boxes = page.locator('.host [role=checkbox]')
    if ((await boxes.count()) !== 3)
      throw new Error(`${await boxes.count()} checkboxes, expected 3`)
    const [releases, security, events] = [boxes.nth(0), boxes.nth(1), boxes.nth(2)]
    const output = page.locator('.host .output')
    const save = page.locator('.host button[type=submit]')
    await attributeIs(releases, 'aria-checked', 'true', 'on mount')
    await attributeIs(security, 'aria-checked', 'true', 'on mount')
    await attributeIs(events, 'aria-checked', 'false', 'on mount')
    await save.click()
    await textIs(output, 'topics=releases&topics=security', 'Subscribe with the defaults')
    await security.click()
    await events.click()
    await save.click()
    await textIs(output, 'topics=releases&topics=events', 'Subscribe after swapping two')
    await releases.click()
    await events.click()
    await save.click()
    await textIs(output, 'no topics', 'Subscribe with none ticked')
    await releases.focus()
    await page.keyboard.press('Space')
    await attributeIs(releases, 'aria-checked', 'true', 'Space on releases')
    await save.click()
    await textIs(output, 'topics=releases', 'Subscribe with releases only')
    return 'each ticked box sends topics=value, unticked ones send nothing, Space ticks'
  },
  async CheckboxGroup(page) {
    const boxes = page.locator('.host [role=checkbox]')
    if ((await boxes.count()) !== 4)
      throw new Error(`${await boxes.count()} checkboxes, expected 4`)
    const [parent, apple, banana, cherry] = [boxes.nth(0), boxes.nth(1), boxes.nth(2), boxes.nth(3)]
    const selectedIs = (want: string) =>
      page.waitForFunction(
        (expected) => {
          const text = document.querySelector('.host .muted')?.textContent ?? ''
          const items = text
            .replace('Selected:', '')
            .split(',')
            .map((v) => v.trim())
            .filter((v) => v && v !== 'none')
          return items.toSorted().join(',') === expected
        },
        want,
        { timeout: 3000 },
      )
    const checked = (box: typeof parent) => box.getAttribute('aria-checked')
    await page.locator('.host', { hasText: 'Selected: banana' }).waitFor({ timeout: 3000 })
    if ((await checked(parent)) !== 'mixed')
      throw new Error('the parent is not mixed with one ticked')
    await parent.click()
    await page
      .locator('.host', { hasText: 'Selected: apple, banana, cherry' })
      .waitFor({ timeout: 3000 })
    if ((await checked(parent)) !== 'true')
      throw new Error('the parent is not ticked with all ticked')
    await parent.click()
    await page.locator('.host', { hasText: 'Selected: none' }).waitFor({ timeout: 3000 })
    if ((await checked(parent)) !== 'false')
      throw new Error('the parent is ticked with none ticked')
    await apple.click()
    await cherry.click()
    await page.locator('.host', { hasText: 'Selected: apple, cherry' }).waitFor({ timeout: 3000 })
    if ((await checked(parent)) !== 'mixed')
      throw new Error('the parent is not mixed with two ticked')
    // The keyboard ticks the focused one; quick clicks on the children end in the parent ticked.
    await banana.focus()
    await page.keyboard.press('Space')
    await selectedIs('apple,banana,cherry')
    await apple.click()
    await banana.click()
    await apple.click()
    await banana.click()
    await selectedIs('apple,banana,cherry')
    return 'parent mixed, ticks all and none; children by click and Space; quick clicks keep the value'
  },
  async CheckboxGroupParent(page) {
    const boxes = page.locator('.host [role=checkbox]')
    if ((await boxes.count()) !== 4)
      throw new Error(`${await boxes.count()} checkboxes, expected 4`)
    const states = (want: string) =>
      page
        .waitForFunction(
          (w) =>
            [...document.querySelectorAll('.host [role=checkbox]')]
              .map((b) => b.getAttribute('aria-checked'))
              .join() === w,
          want,
          { timeout: 3000 },
        )
        .catch(async () => {
          const shown = await boxes.evaluateAll((els) =>
            els.map((b) => b.getAttribute('aria-checked')).join(),
          )
          throw new Error(`aria-checked never became ${want} (it is ${shown})`)
        })
    await states('false,false,false,false')
    await boxes.nth(1).click()
    await states('mixed,true,false,false')
    // The mixed dash shows, the tick does not.
    if (!(await page.locator('.host .checkbox-dash').first().isVisible()))
      throw new Error('the mixed parent shows no dash')
    await boxes.nth(0).click()
    await states('true,true,true,true')
    await boxes.nth(0).click()
    await states('false,false,false,false')
    return 'one apple makes the parent mixed, the parent ticks all and clears all'
  },
  async CheckboxGroupNested(page) {
    const boxes = page.locator('.host [role=checkbox]')
    if ((await boxes.count()) !== 8)
      throw new Error(`${await boxes.count()} checkboxes, expected 8`)
    // User Permissions, View Dashboard, Access Reports, Manage Users, then its four.
    const states = (want: string) =>
      page
        .waitForFunction(
          (w) =>
            [...document.querySelectorAll('.host [role=checkbox]')]
              .map((b) => b.getAttribute('aria-checked'))
              .map((s) => (s === 'true' ? 'x' : s === 'mixed' ? '-' : '.'))
              .join('') === w,
          want,
          { timeout: 3000 },
        )
        .catch(async () => {
          const shown = await boxes.evaluateAll((els) =>
            els
              .map((b) => b.getAttribute('aria-checked'))
              .map((s) => (s === 'true' ? 'x' : s === 'mixed' ? '-' : '.'))
              .join(''),
          )
          throw new Error(`the boxes never read ${want} (they read ${shown})`)
        })
    await states('........')
    // Manage Users ticks its four, which makes the top parent mixed.
    await boxes.nth(3).click()
    await states('-..xxxxx')
    // One permission off: both parents are mixed.
    await boxes.nth(5).click()
    await states('-..-x.xx')
    // The top parent ticks everything, nested ones included.
    await boxes.nth(0).click()
    await states('xxxxxxxx')
    await boxes.nth(0).click()
    await states('........')
    return 'Manage Users ticks its four, one off mixes both parents, the top parent ticks and clears all'
  },
  async Radio(page) {
    const radios = page.locator('.host [role=radio]')
    if ((await radios.count()) !== 3) throw new Error(`${await radios.count()} radios, expected 3`)
    const [small, medium, large] = [radios.nth(0), radios.nth(1), radios.nth(2)]
    const checked = (radio: typeof small) => radio.getAttribute('aria-checked')
    await page.locator('.host', { hasText: 'Size: medium' }).waitFor({ timeout: 3000 })
    if ((await checked(medium)) !== 'true') throw new Error('defaultValue did not check Medium')
    await small.click()
    await page.locator('.host', { hasText: 'Size: small' }).waitFor({ timeout: 3000 })
    if ((await small.getAttribute('data-checked')) === null) throw new Error('no data-checked')
    if ((await checked(medium)) !== 'false') throw new Error('Medium stayed checked')
    await large.click({ force: true })
    await page.waitForTimeout(150)
    if ((await checked(large)) !== 'false' || (await large.getAttribute('data-disabled')) === null)
      throw new Error('the disabled radio was checked or has no data-disabled')
    await page.locator('.host').getByText('Small', { exact: true }).click()
    await page.locator('.host', { hasText: 'Size: small' }).waitFor({ timeout: 3000 })
    return 'default checked, click moves the value, the disabled radio is ignored'
  },
  async RadioGroup(page) {
    const radios = page.locator('.host [role=radio]')
    if ((await radios.count()) !== 3) throw new Error(`${await radios.count()} radios, expected 3`)
    const [free, pro, team] = [radios.nth(0), radios.nth(1), radios.nth(2)]
    const checked = (radio: typeof free) => radio.getAttribute('aria-checked')
    await page.locator('.host', { hasText: 'Plan: pro' }).waitFor({ timeout: 3000 })
    await free.click()
    await page.locator('.host', { hasText: 'Plan: free' }).waitFor({ timeout: 3000 })
    await team.click()
    await page.locator('.host', { hasText: 'Plan: team' }).waitFor({ timeout: 3000 })
    // The hidden inputs carry the name for a form; in html the form-associated group holds it.
    if (isHtml()) {
      const group = page.locator('.host [role=radiogroup]')
      const held = `${await group.getAttribute('name')}=${await formValue(group)}`
      if (held !== 'plan=team') throw new Error(`the group holds ${held}, expected plan=team`)
    } else {
      const inputs = await page.locator('.host input[type=radio][name=plan]').count()
      if (inputs !== 3) throw new Error(`${inputs} inputs named plan, expected 3`)
    }
    // Locked, the group keeps its value.
    await page.locator('.host').getByText('Lock the choice').click()
    await page.waitForFunction(() =>
      document.querySelector('.host [role=radiogroup]')?.hasAttribute('data-readonly'),
    )
    await free.click()
    await page.waitForTimeout(150)
    if ((await checked(team)) !== 'true') throw new Error('a read-only group changed its value')
    await page.locator('.host').getByText('Lock the choice').click()
    await page.waitForFunction(
      () => !document.querySelector('.host [role=radiogroup]')?.hasAttribute('data-readonly'),
    )
    await free.click()
    await pro.click()
    await free.click()
    await page.locator('.host', { hasText: 'Plan: free' }).waitFor({ timeout: 3000 })
    return 'click changes the value, named inputs, read-only keeps it, quick clicks end on the last'
  },
  async RadioGroupCards(page) {
    const radios = page.locator('.host [role=radio]')
    if ((await radios.count()) !== 3) throw new Error(`${await radios.count()} radios, expected 3`)
    const cards = page.locator('.host .radio-card')
    const states = (want: string, step: string) =>
      until(
        page,
        () =>
          radios.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-checked')).join(' ')),
        want,
        (got) => `${step}: aria-checked reads "${got}", expected "${want}"`,
      )
    const borders = () =>
      cards.evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).borderTopColor))
    const marked = async (index: number, step: string) => {
      const colors = await borders()
      const others = colors.filter((_, i) => i !== index)
      if (others.some((color) => color === colors[index]) || new Set(others).size !== 1)
        throw new Error(
          `${step}: the card borders read ${JSON.stringify(colors)}, card ${index} should stand out`,
        )
    }
    await textIs(page.locator('.host .muted').last(), 'Delivery: standard', 'on mount')
    await states('true false false', 'on mount')
    await marked(0, 'on mount')
    await page.locator('.host').getByText('Express', { exact: true }).click()
    await textIs(page.locator('.host .muted').last(), 'Delivery: express', 'Express card pressed')
    await states('false true false', 'Express card pressed')
    await marked(1, 'Express card pressed')
    await radios.nth(1).focus()
    await page.keyboard.press('ArrowDown')
    await textIs(page.locator('.host .muted').last(), 'Delivery: overnight', 'ArrowDown')
    await states('false false true', 'ArrowDown')
    await marked(2, 'ArrowDown')
    await page.keyboard.press('ArrowUp')
    await states('false true false', 'ArrowUp')
    return 'the whole card checks its radio, the checked card has its own border, the arrow keys move the choice'
  },
  async RadioGroupForm(page) {
    const radios = page.locator('.host [role=radio]')
    if ((await radios.count()) !== 4) throw new Error(`${await radios.count()} radios, expected 4`)
    const [large, extra] = [radios.nth(2), radios.nth(3)]
    const states = (want: string, step: string) =>
      until(
        page,
        () =>
          radios.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-checked')).join(' ')),
        want,
        (got) => `${step}: aria-checked reads "${got}", expected "${want}"`,
      )
    const output = page.locator('.host .output')
    const order = page.locator('.host button[type=submit]')
    await states('false true false false', 'on mount')
    await order.click()
    await textIs(output, 'size=m', 'Order with the default')
    await large.click()
    await states('false false true false', 'Large pressed')
    await order.click()
    await textIs(output, 'size=l', 'Order with Large')
    await extra.click({ force: true })
    await page.waitForTimeout(150)
    await states('false false true false', 'the sold out size pressed')
    if ((await extra.getAttribute('data-disabled')) === null)
      throw new Error('the sold out radio has no data-disabled')
    await large.focus()
    await page.keyboard.press('ArrowDown')
    await states('true false false false', 'ArrowDown past the disabled radio')
    await order.click()
    await textIs(output, 'size=s', 'Order with Small')
    return 'the group submits size=value, the disabled radio is ignored by click and by the arrow keys'
  },
  // Upstream's Toggle Group demo.
  async ToggleGroupMultiple(page) {
    const group = page.locator('.host [aria-label="Text formatting options"]')
    await group.waitFor({ timeout: 3000 })
    const pressed = (name: string) =>
      group.getByRole('button', { name, exact: true }).getAttribute('aria-pressed')
    // Waits for a toggle to reach a state: a framework may render it on its next tick.
    const reach = (name: string, state: 'true' | 'false', error: string) =>
      group
        .locator(`[aria-label="${name}"][aria-pressed="${state}"]`)
        .waitFor({ timeout: 3000 })
        .catch(() => {
          throw new Error(error)
        })
    await reach('Bold', 'true', 'Bold does not start pressed')
    await reach('Italic', 'true', 'Italic does not start pressed')
    // Several stay pressed: pressing Underline keeps Bold and Italic.
    await group.getByRole('button', { name: 'Underline' }).click()
    await reach('Underline', 'true', 'Underline did not press')
    if ((await pressed('Bold')) !== 'true') throw new Error('pressing Underline released Bold')
    await group.getByRole('button', { name: 'Italic' }).click()
    await reach('Italic', 'false', 'a press did not release Italic')
    if ((await pressed('Bold')) !== 'true') throw new Error('releasing Italic released Bold')
    return 'Bold and Italic start pressed, Underline added, Italic released'
  },
  async ToggleGroup(page) {
    const group = (label: string) => page.locator(`.host [aria-label="${label}"]`)
    const item = (label: string, name: string) => group(label).getByRole('button', { name })
    await page.locator('.host', { hasText: 'Align: left' }).waitFor({ timeout: 3000 })
    if ((await item('Alignment', 'Left').getAttribute('aria-pressed')) !== 'true')
      throw new Error('Left starts unpressed')
    await item('Alignment', 'Center').click()
    await page.locator('.host', { hasText: 'Align: center' }).waitFor({ timeout: 3000 })
    if ((await item('Alignment', 'Left').getAttribute('aria-pressed')) !== 'false')
      throw new Error('a single group kept two pressed')
    await item('Alignment', 'Center').click()
    await page.locator('.host', { hasText: 'Align: none' }).waitFor({ timeout: 3000 })
    await item('Text style', 'Bold').click()
    await item('Text style', 'Italic').click()
    await page.locator('.host', { hasText: 'Styles: bold, italic' }).waitFor({ timeout: 3000 })
    await item('Text style', 'Bold').click()
    await page.locator('.host', { hasText: 'Styles: italic' }).waitFor({ timeout: 3000 })
    await item('Text style', 'Underline').click({ force: true })
    await page.waitForTimeout(150)
    if ((await item('Text style', 'Underline').getAttribute('aria-pressed')) !== 'false')
      throw new Error('the disabled item was pressed')
    return 'single group keeps one, multiple keeps several, disabled item ignored'
  },
  async SegmentGroup(page) {
    await segmentRootIs(page, 'View', 'horizontal')
    await segmentItemsAre(page, ['Day', 'Week', 'Month'], null)
    await segmentCheckedIs(page, 'Week', 'on mount')
    await segmentIndicatorOn(page, 'Week', 'none', 'on mount')
    const radio = (name: string) =>
      page.locator('.host .segment-group [role=radio]', { hasText: name })
    await radio('Day').click()
    await segmentFocusedIs(page, 'Day', 'a click on Day')
    await segmentCheckedIs(page, 'Day', 'a click on Day')
    await segmentIndicatorOn(page, 'Day', 'left', 'a click on Day')
    await segmentKey(page, 'ArrowLeft', 'Month', 'right')
    await segmentKey(page, 'ArrowRight', 'Day', 'left')
    await segmentKey(page, 'ArrowRight', 'Week', 'right')
    await page.keyboard.press('Tab')
    await until(
      page,
      async () => (await segmentItems(page)).some((item) => item.focused),
      false,
      () => 'Tab: focus stayed in the group',
    )
    return 'a radiogroup named View, Week checked with the only Tab stop and the Indicator over it; a click checks and focuses Day (left), ArrowLeft wraps to Month (right), ArrowRight wraps to Day and moves to Week; Tab leaves'
  },
  async SegmentGroupVertical(page) {
    await segmentRootIs(page, 'Row density', 'vertical')
    const items = await segmentItemsAre(page, ['Compact', 'Comfortable', 'Spacious'], null)
    for (let i = 1; i < items.length; i++) {
      const [above, below] = [items[i - 1].box, items[i].box]
      if (Math.abs(above.left - below.left) > 1 || below.top < above.top + above.height - 1)
        throw new Error(`${items[i].name} is not stacked below ${items[i - 1].name}`)
    }
    await segmentCheckedIs(page, 'Comfortable', 'on mount')
    await segmentIndicatorOn(page, 'Comfortable', 'none', 'on mount')
    await page.locator('.host .segment-group [role=radio]', { hasText: 'Comfortable' }).click()
    await segmentFocusedIs(page, 'Comfortable', 'a click on the checked Item')
    await segmentKey(page, 'ArrowDown', 'Spacious', 'down')
    await segmentKey(page, 'ArrowUp', 'Comfortable', 'up')
    await segmentKey(page, 'ArrowRight', 'Spacious', 'down')
    await segmentKey(page, 'ArrowDown', 'Compact', 'up')
    return 'aria-orientation and data-orientation vertical, the Items stacked; ArrowDown moves the Indicator down to Spacious, ArrowUp up to Comfortable, ArrowRight also moves on, and ArrowDown wraps to Compact'
  },
  async SegmentGroupDisabled(page) {
    await segmentRootIs(page, 'Billing', 'horizontal')
    const items = await segmentItemsAre(page, ['Monthly', 'Yearly', 'Lifetime'], null)
    const disabled = items.filter((item) => item.disabled === 'true').map((item) => item.name)
    if (JSON.stringify(disabled) !== '["Lifetime"]')
      throw new Error(`the disabled Items are ${JSON.stringify(disabled)}, expected Lifetime`)
    const radio = (name: string) =>
      page.locator('.host .segment-group [role=radio]', { hasText: name })
    await attributeIs(radio('Lifetime'), 'data-disabled', '', 'on mount')
    await segmentCheckedIs(page, 'Monthly', 'on mount')
    await radio('Yearly').click()
    await segmentCheckedIs(page, 'Yearly', 'a click on Yearly')
    await segmentIndicatorOn(page, 'Yearly', 'right', 'a click on Yearly')
    await segmentKey(page, 'ArrowRight', 'Monthly', 'left')
    await segmentKey(page, 'ArrowLeft', 'Yearly', 'right')
    await radio('Lifetime').click({ force: true })
    await page.waitForTimeout(150)
    await segmentCheckedIs(page, 'Yearly', 'a click on Lifetime')
    await segmentIndicatorOn(page, 'Yearly', 'right', 'a click on Lifetime')
    return 'Lifetime aria-disabled with data-disabled; ArrowRight from Yearly skips it to Monthly, ArrowLeft skips it back to Yearly; a click on it changes nothing'
  },
  async SegmentGroupControlled(page) {
    await segmentRootIs(page, 'Text alignment', 'horizontal')
    await segmentItemsAre(page, ['Align left', 'Align center', 'Align right'], null)
    const value = page.locator('.host .segment-group-value')
    const preview = page.locator('.host .segment-group-preview')
    const alignIs = (want: string, step: string) =>
      until(
        page,
        () =>
          preview.evaluate(
            (node) =>
              (globalThis as unknown as Record<string, any>).getComputedStyle(node)
                .textAlign as string,
          ),
        want,
        (got) => `${step}: the preview is aligned ${got}, expected ${want}`,
      )
    await textIs(value, 'Alignment: left', 'on mount')
    await segmentCheckedIs(page, 'Align left', 'on mount')
    await segmentIndicatorOn(page, 'Align left', 'none', 'on mount')
    await page.locator('.host .segment-group [aria-label="Align center"]').click()
    await textIs(value, 'Alignment: center', 'a click on Align center')
    await alignIs('center', 'a click on Align center')
    await segmentIndicatorOn(page, 'Align center', 'right', 'a click on Align center')
    await segmentKey(page, 'ArrowRight', 'Align right', 'right')
    await textIs(value, 'Alignment: right', 'ArrowRight')
    await page.locator('.host .segment-group-reset').click()
    await textIs(value, 'Alignment: left', 'Reset')
    await alignIs('left', 'Reset')
    await segmentCheckedIs(page, 'Align left', 'Reset', false)
    await segmentIndicatorOn(page, 'Align left', 'left', 'Reset')
    return 'icon Items named by aria-label; a click on Align center sets the state (Alignment: center, the preview centred), ArrowRight checks Align right; Reset sets left from outside and the Indicator follows'
  },
  async SegmentGroupForm(page) {
    await segmentRootIs(page, 'Default view', 'horizontal')
    await segmentItemsAre(page, ['Day', 'Week', 'Month'], 'view')
    await segmentCheckedIs(page, 'Week', 'on mount')
    const output = page.locator('.host .output')
    const submit = page.locator('.host button[type=submit]')
    const submitted = async (want: string, step: string) => {
      await submit.click()
      await textIs(output, want, step)
    }
    await submitted('view=week', 'Save')
    await page.locator('.host .segment-group [role=radio]', { hasText: 'Month' }).click()
    await segmentCheckedIs(page, 'Month', 'a click on Month')
    await segmentIndicatorOn(page, 'Month', 'right', 'a click on Month')
    await submitted('view=month', 'Save after Month')
    await page.locator('.host button[type=reset]').click()
    await until(
      page,
      () => output.count(),
      0,
      () => 'Reset: the output stayed',
    )
    await segmentCheckedIs(page, 'Week', 'Reset', false)
    await segmentIndicatorOn(page, 'Week', 'left', 'Reset')
    await submitted('view=week', 'Save after Reset')
    return 'named Default view by the Field label, hidden inputs named view; Save submits view=week, Month then view=month; Reset brings back Week with the Indicator, and Save submits view=week'
  },
  async NumberField(page) {
    const inputs = page.locator('.host input.nf-input')
    const quantity = inputs.nth(0)
    const price = inputs.nth(1)
    await page.locator('.host', { hasText: 'Quantity is 2' }).waitFor({ timeout: 3000 })
    await page.getByRole('button', { name: 'Increase', exact: true }).click()
    await page.locator('.host', { hasText: 'Quantity is 3' }).waitFor({ timeout: 3000 })
    await page.getByRole('button', { name: 'Decrease', exact: true }).click()
    await page.getByRole('button', { name: 'Decrease', exact: true }).click()
    await page.locator('.host', { hasText: 'Quantity is 1' }).waitFor({ timeout: 3000 })
    await page.getByRole('button', { name: 'Decrease', exact: true }).click({ force: true })
    await page.waitForTimeout(150)
    if ((await quantity.inputValue()) !== '1') throw new Error('the value went below the minimum')
    // The keys step, and a typed value is clamped when the input loses focus.
    await quantity.focus()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('99')
    await page.keyboard.press('Tab')
    await page.locator('.host', { hasText: 'Quantity is 10' }).waitFor({ timeout: 3000 })
    // The formatted field steps by 0.5.
    if (!/\$19\.99/.test(await price.inputValue())) throw new Error('the price is not formatted')
    await price.focus()
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Tab')
    await page.waitForFunction(() =>
      /\$20\.49/.test(
        document.querySelectorAll<HTMLInputElement>('.host input.nf-input')[1]?.value ?? '',
      ),
    )
    if ((await page.locator('.host .scrub').count()) !== 1) throw new Error('no scrub area')
    return 'steppers step, minimum and maximum clamp, typed value commits on blur, currency format steps by 0.5'
  },
  async NumberFieldFormat(page) {
    const inputs = page.locator('.host input.nf-input')
    const temperature = inputs.nth(0)
    const discount = inputs.nth(1)
    const compact = (el: typeof temperature) => el.inputValue().then((v) => v.replace(/\s/g, ''))
    const shows = (el: typeof temperature, want: string, step: string) =>
      until(
        page,
        () => compact(el),
        want,
        (got) => `${step}: reads "${got}", expected "${want}"`,
      )
    await shows(temperature, '21°C', 'on mount')
    await shows(discount, '15%', 'on mount')
    await temperature.focus()
    await page.keyboard.press('ArrowUp')
    await shows(temperature, '21.5°C', 'ArrowUp')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('99')
    await page.keyboard.press('Tab')
    await shows(temperature, '45°C', 'typing 99 past the maximum')
    await page.getByRole('button', { name: 'Decrease temperature', exact: true }).click()
    await shows(temperature, '44.5°C', 'Decrease temperature')
    await discount.focus()
    await page.keyboard.press('ArrowUp')
    await shows(discount, '16%', 'ArrowUp on the percent')
    await page.keyboard.press('End')
    await shows(discount, '100%', 'End')
    return 'celsius reads 21°C and steps by 0.5, 99 is clamped to 45°C; the percent reads 15%, steps by 1% and End jumps to 100%'
  },
  async NumberFieldSteps(page) {
    const input = page.locator('.host input.nf-input')
    const volumeIs = (n: number, step: string) =>
      page
        .locator('.host', { hasText: `Volume is ${n}` })
        .waitFor({ timeout: 3000 })
        .catch(async () => {
          const shown = await page.locator('.host p.muted').last().textContent()
          throw new Error(`${step}: the volume is not ${n}, the page says "${shown}"`)
        })
    await volumeIs(40, 'on mount')
    await input.focus()
    await page.keyboard.press('ArrowUp')
    await volumeIs(45, 'ArrowUp')
    await page.keyboard.press('Shift+ArrowUp')
    await volumeIs(50, 'Shift+ArrowUp')
    await page.keyboard.press('Alt+ArrowUp')
    await volumeIs(51, 'Alt+ArrowUp')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('42')
    await page.keyboard.press('Tab')
    await volumeIs(42, 'typing 42')
    await input.focus()
    await page.keyboard.press('ArrowUp')
    await volumeIs(45, 'ArrowUp from the typed 42')
    return 'ArrowUp steps by 5, Shift goes from 45 to the next multiple of 25, Alt steps by 1, and a typed 42 becomes 45 on the next ArrowUp'
  },
  async Slider(page) {
    const thumbs = page.locator('.host input[type=range]')
    if ((await thumbs.count()) !== 3) throw new Error(`${await thumbs.count()} thumbs, expected 3`)
    const volume = thumbs.nth(0)
    const now = (thumb: typeof volume) => thumb.getAttribute('aria-valuenow')
    const waitNow = (thumb: typeof volume, want: string) =>
      thumb.evaluate(
        (el, expected) =>
          new Promise<void>((done, reject) => {
            const start = Date.now()
            const tick = () => {
              if (el.getAttribute('aria-valuenow') === expected) done()
              else if (Date.now() - start > 3000) reject(new Error(`value is not ${expected}`))
              else setTimeout(tick, 30)
            }
            tick()
          }),
        want,
      )
    if ((await now(volume)) !== '30') throw new Error('the volume does not start at 30')
    await volume.focus()
    await page.keyboard.press('ArrowRight')
    await waitNow(volume, '31')
    // A click on the track jumps to it.
    const control = page.locator('.host .slider-control').first()
    await control.scrollIntoViewIfNeeded()
    const box = (await control.boundingBox())!
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height / 2)
    await page.waitForFunction(
      () =>
        document.querySelector('.host input[type=range]')?.getAttribute('aria-valuenow') !== '31',
      undefined,
      { timeout: 3000 },
    )
    const jumped = Number(await now(volume))
    if (jumped < 45 || jumped > 55) throw new Error(`a click at 50% gave ${jumped}`)
    return 'a key and a click on the track move the thumb'
  },
  async SliderRangeSlider(page) {
    const thumbs = page.locator('.host input[type=range]')
    if ((await thumbs.count()) !== 2) throw new Error(`${await thumbs.count()} thumbs, expected 2`)
    await rangeValue(page, 0, '25')
    await rangeValue(page, 1, '45')
    await thumbs.nth(0).focus()
    await page.keyboard.press('ArrowRight')
    await rangeValue(page, 0, '26')
    await thumbs.nth(1).focus()
    await page.keyboard.press('ArrowLeft')
    await rangeValue(page, 1, '44')
    // The indicator spans the two thumbs.
    const span = await page.evaluate(() => {
      const [a, b] = [...document.querySelectorAll('.host .slider-thumb')].map((t) => {
        const r = t.getBoundingClientRect()
        return r.left + r.width / 2
      })
      const i = document.querySelector('.host .slider-indicator')!.getBoundingClientRect()
      return [Math.abs(i.left - a), Math.abs(i.right - b)]
    })
    if (span.some((d) => d > 1.5)) throw new Error(`the indicator is off the thumbs by ${span}`)
    return 'starts at 25 and 45, each thumb steps on its own, the indicator spans them'
  },
  async SliderRangeSliderHistogram(page) {
    await rangeValue(page, 0, '80')
    await rangeValue(page, 1, '260')
    const status = page.locator('.host .price-status')
    const summary = page.locator('.host .price-summary')
    const said = async () => (await status.textContent())?.trim() ?? ''
    if ((await said()) !== '') throw new Error(`the status says "${await said()}" before a change`)
    await textIs(summary, '167 stays from $80 to $260', 'the summary')
    if ((await page.locator('.host [aria-hidden="true"] .price-bar').count()) !== 50)
      throw new Error('the bars are not two hidden layers of 25')
    // A clipped part of an element takes no hit, so hit testing reads the painted edges.
    const painted = () =>
      page.evaluate(() => {
        const layer = document.querySelector('.host .price-bars-selected')!
        layer.scrollIntoView({ block: 'center' })
        const box = layer.getBoundingClientRect()
        const hit = (x: number) =>
          layer.contains(document.elementFromPoint(x, box.top + box.height - 1))
        return [...document.querySelectorAll('.host .slider-thumb')].map((thumb) => {
          const r = thumb.getBoundingClientRect()
          const centre = r.left + r.width / 2
          return [hit(centre - 3), hit(centre + 3)]
        })
      })
    const edges = await painted()
    if (JSON.stringify(edges) !== '[[false,true],[true,false]]')
      throw new Error(`the colored bars do not end at the thumbs: ${JSON.stringify(edges)}`)
    // Before the script runs, what is visible says what the slider shows.
    const plain = await page.context().browser()!.newContext({ javaScriptEnabled: false })
    try {
      const served = await plain.newPage()
      await served.goto(page.url())
      const style = await served.locator('.price-slider').getAttribute('style')
      if (
        (await served.locator('.price-summary').isVisible()) &&
        !/--slider-range-start: ?16%; ?--slider-range-end: ?52%/.test(style ?? '')
      )
        throw new Error(`the server's summary is visible over a slider with the style "${style}"`)
    } finally {
      await plain.close()
    }
    // While dragging nothing is announced; the release says the count once.
    const control = page.locator('.host .slider-control')
    await control.scrollIntoViewIfNeeded()
    const box = (await control.boundingBox())!
    const y = box.y + box.height / 2
    await page.mouse.move(box.x + box.width * 0.52, y)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.8, y, { steps: 4 })
    const dragged = Number(
      await page.locator('.host input[type=range]').nth(1).getAttribute('aria-valuenow'),
    )
    if (Math.abs(dragged - 400) > 2) throw new Error(`the drag to 400 gave ${dragged}`)
    await textIs(summary, `209 stays from $80 to $${dragged}`, 'the summary while dragging')
    if ((await said()) !== '') throw new Error(`the status says "${await said()}" while dragging`)
    await page.mouse.up()
    await textIs(status, `209 stays from $80 to $${dragged}`, 'the status after the release')
    await page.locator('.host input[type=range]').nth(1).focus()
    await page.keyboard.press('End')
    await rangeValue(page, 1, '500')
    await textIs(status, '221 stays from $80 to $500 or more', 'the status at the open top')
    // Any amount a field takes is one the thumb holds and steps from.
    const lowest = page.getByRole('textbox', { name: 'Minimum price' })
    await lowest.fill('83.4')
    await lowest.press('Tab')
    const thumb = page.locator('.host input[type=range]').first()
    await rangeValue(page, 0, '83')
    if ((await thumb.inputValue()) !== '83' || (await lowest.inputValue()) !== '$83')
      throw new Error(
        `83 in the field is ${await thumb.inputValue()} on the thumb and ${await lowest.inputValue()} in the field`,
      )
    await thumb.focus()
    await page.keyboard.press('ArrowRight')
    await rangeValue(page, 0, '84')
    await lowest.fill('80')
    await lowest.press('Tab')
    const highest = page.getByRole('textbox', { name: 'Maximum price' })
    await highest.fill('200')
    await highest.press('Tab')
    await rangeValue(page, 1, '200')
    await textIs(status, '129 stays from $80 to $200', 'the status after the field')
    // A part of a bar counts the stays in that part.
    await highest.fill('85')
    await highest.press('Tab')
    await textIs(status, '5 stays from $80 to $85', 'the status of a part of a bar')
    return 'the bars are hidden and colored between the thumb centres; the summary follows a drag and the status says the count of the prices once on release; the fields and the thumbs hold the same amounts'
  },
  async SliderSteps(page) {
    const thumb = page.locator('.host input[type=range]')
    const value = page.locator('.host output')
    await rangeValue(page, 0, '400')
    await thumb.focus()
    await page.keyboard.press('ArrowRight')
    await rangeValue(page, 0, '500')
    if ((await value.textContent())?.trim() !== '500')
      throw new Error(`Value shows "${await value.textContent()}"`)
    return 'ArrowRight steps by 100, Value follows'
  },
  async SliderMarks(page) {
    // Five marks on the track, each label centered under its mark.
    const offsets = await page.evaluate(() => {
      const marks = [...document.querySelectorAll('.host .slider-mark')]
      const labels = [...document.querySelectorAll('.host .slider-mark-label')]
      // Each mark's center minus its label's center.
      const off = [...marks, ...labels]
        .map((e) => e.getBoundingClientRect())
        .map((r) => r.left + r.width / 2)
        .map((c, i, all) => (i < marks.length ? Math.abs(c - all[i + marks.length]) : 0))
        .slice(0, marks.length)
      return {
        count: [marks.length, labels.length],
        text: labels.map((l) => l.textContent?.trim()).join(' '),
        off,
      }
    })
    if (offsets.count.join() !== '5,5') throw new Error(`${offsets.count} marks and labels`)
    if (offsets.text !== '0 25 50 75 100') throw new Error(`labels "${offsets.text}"`)
    if (offsets.off.some((d) => d > 1)) throw new Error(`labels off their marks by ${offsets.off}`)
    await rangeValue(page, 0, '40')
    await page.locator('.host input[type=range]').focus()
    await page.keyboard.press('ArrowRight')
    await rangeValue(page, 0, '41')
    return 'five marks with labels 0 to 100 centered under them; the thumb starts at 40 and steps'
  },
  async SliderEdgeAlignment(page) {
    const input = page.locator('.host input[type=range]')
    await rangeValue(page, 0, '25')
    const inside = () =>
      page.evaluate(() => {
        const c = document.querySelector('.host .slider-control')!.getBoundingClientRect()
        const t = document.querySelector('.host .slider-thumb')!.getBoundingClientRect()
        return [t.left - c.left, c.right - t.right]
      })
    await input.focus()
    await page.keyboard.press('Home')
    await rangeValue(page, 0, '0')
    const atMin = await inside()
    await page.keyboard.press('End')
    await rangeValue(page, 0, '100')
    await page.waitForTimeout(50)
    const atMax = await inside()
    // Edge alignment: the thumb's edge meets the control's edge at the minimum and maximum.
    if (Math.abs(atMin[0]) > 1) throw new Error(`at 0 the thumb is ${atMin[0]}px from the left`)
    if (Math.abs(atMax[1]) > 1) throw new Error(`at 100 the thumb is ${atMax[1]}px from the right`)
    return 'at 0 and 100 the thumb stays inside the control, flush with its edges'
  },
  async SliderVertical(page) {
    const input = page.locator('.host input[type=range]')
    if ((await input.getAttribute('aria-orientation')) !== 'vertical')
      throw new Error(`aria-orientation ${await input.getAttribute('aria-orientation')}`)
    const control = (await page.locator('.host .slider-control').boundingBox())!
    if (control.height <= control.width) throw new Error('the control is not vertical')
    await rangeValue(page, 0, '35')
    const thumbY = () =>
      page.locator('.host .slider-thumb').evaluate((t) => t.getBoundingClientRect().top)
    const before = await thumbY()
    await input.focus()
    await page.keyboard.press('ArrowUp')
    await rangeValue(page, 0, '36')
    await page.keyboard.press('End')
    await rangeValue(page, 0, '100')
    if ((await thumbY()) >= before) throw new Error('the thumb did not move up')
    return 'a vertical control; ArrowUp steps to 36, End moves the thumb to the top'
  },
  async AngleSlider(page) {
    await groupLabelIs(page, 'Rotation')
    const input = page.locator('.host input[type=range]')
    await valueNowIs(input, '120', 'on mount')
    await attributeIs(input, 'max', '359', 'on mount')
    await attributeIs(input, 'aria-valuetext', await angleText(page, 120, 'long'), 'on mount')
    await textIs(
      page.locator(isHtml() ? '.host hamur-angle-slider-value' : '.host output'),
      await angleText(page, 120, 'narrow'),
      'on mount',
    )
    await angleMarkersAre(page, 5, 120, 'on mount')
    await input.focus()
    await page.keyboard.press('End')
    await valueNowIs(input, '359', 'End')
    await page.keyboard.press('ArrowRight')
    await valueNowIs(input, '0', 'ArrowRight at 359')
    await page.keyboard.press('Shift+ArrowLeft')
    await valueNowIs(input, '345', 'Shift+ArrowLeft at 0')
    await angleMarkersAre(page, 12, null, 'at 345')
    const control = page.locator('.host .angle-slider-control')
    await pressAt(control, 0.95, 0.5)
    await valueNowIs(input, '90', "a press at 3 o'clock")
    const focused = await input.evaluate(
      (el) =>
        el ===
        (globalThis as unknown as { document: { activeElement: unknown } }).document.activeElement,
    )
    if (!focused) throw new Error('a press on the dial does not focus the input')
    const thumb = page.locator('.host .angle-slider-thumb')
    const left = await thumb.evaluate((el) => (el as unknown as AngleNode).style.left)
    if (left !== '100%') throw new Error(`90° puts the thumb at left ${left}`)
    const box = (await control.boundingBox())!
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.95)
    await page.mouse.down()
    await valueNowIs(input, '180', 'a press at 6 o’clock')
    await page.mouse.move(box.x + box.width * 0.05, box.y + box.height * 0.5, { steps: 4 })
    await valueNowIs(input, '270', 'a drag to 9 o’clock')
    await page.mouse.up()
    return 'labelled Rotation, 120 ("120 degrees", "120°", 5 filled ticks, the 120 one active); End 359, ArrowRight wraps to 0, Shift+ArrowLeft 345; a press at 3 o’clock sets 90 and focuses; a drag from 6 to 9 o’clock 180 -> 270'
  },
  async AngleSliderControlled(page) {
    await groupLabelIs(page, 'Wind direction')
    const input = page.locator('.host input[type=range]')
    const log = page.locator('.host .angle-slider-log')
    await valueNowIs(input, '225', 'on mount')
    await textIs(log, 'value 225 · reason none', 'on mount')
    await input.focus()
    await page.keyboard.press('ArrowRight')
    await valueNowIs(input, '230', 'ArrowRight')
    await textIs(log, 'value 230 · reason keyboard', 'ArrowRight')
    await pressAt(page.locator('.host .angle-slider-control'), 0.95, 0.5)
    await valueNowIs(input, '90', "a press at 3 o'clock")
    await textIs(log, 'value 90 · reason track-press', "a press at 3 o'clock")
    await page.locator('.host button', { hasText: 'Point north' }).click()
    await valueNowIs(input, '0', 'Point north')
    await textIs(log, 'value 0 · reason track-press', 'Point north')
    return 'controlled at 225; ArrowRight 230 (keyboard), a press at 3 o’clock 90 (track-press); Point north sets 0 and reports no reason'
  },
  async AngleSliderForm(page) {
    const input = page.locator('.host input[type=range]')
    await input.waitFor({ state: 'attached', timeout: 3000 })
    const textOf = async (ids: string | null) => {
      const texts: string[] = []
      for (const id of (ids ?? '').split(/\s+/).filter(Boolean))
        texts.push(((await page.locator(`[id="${id}"]`).textContent()) ?? '').trim())
      return texts.join(' ')
    }
    const name = await textOf(await input.getAttribute('aria-labelledby'))
    if (name !== 'Heading') throw new Error(`the slider is named "${name}"`)
    const description = await textOf(await input.getAttribute('aria-describedby'))
    if (description !== 'Arrows turn it by 5°, Shift and Page Up or Down by 15°.')
      throw new Error(`the slider is described by "${description}"`)
    await valueNowIs(input, '90', 'on mount')
    const submit = page.locator('.host button[type=submit]')
    const output = page.locator('.host .output')
    await submit.click()
    await textIs(output, 'heading=90', 'Send')
    await input.focus()
    await page.keyboard.press('ArrowRight')
    await valueNowIs(input, '95', 'ArrowRight')
    await submit.click()
    await textIs(output, 'heading=95', 'Send after ArrowRight')
    return 'named Heading by the Field label and described by its description; Send submits heading=90, then heading=95 after ArrowRight'
  },
  async Toolbar(page) {
    const bar = page.locator('.host [role=toolbar]')
    await bar.waitFor({ timeout: 3000 })
    if ((await bar.getAttribute('aria-orientation')) !== 'horizontal')
      throw new Error('the toolbar is not horizontal')
    // One tab stop: only one item is in the tab order.
    const stops = await bar.evaluate(
      (el) =>
        el.querySelectorAll('button[tabindex="0"], input[tabindex="0"], a[tabindex="0"]').length,
    )
    if (stops !== 1) throw new Error(`${stops} items in the tab order`)
    await bar.getByRole('button', { name: 'Bold' }).click()
    await page.locator('.host', { hasText: 'Last pressed: Bold' }).waitFor({ timeout: 3000 })
    await bar.getByRole('button', { name: 'Italic' }).click()
    await page.locator('.host', { hasText: 'Last pressed: Italic' }).waitFor({ timeout: 3000 })
    const strike = bar.getByRole('button', { name: 'Strike' })
    if ((await strike.getAttribute('aria-disabled')) !== 'true')
      throw new Error('the disabled button is not aria-disabled')
    await strike.click({ force: true })
    await page.waitForTimeout(150)
    if (!(await page.locator('.host', { hasText: 'Last pressed: Italic' }).count()))
      throw new Error('the disabled button reacted to a click')
    const separators = await bar
      .locator('[role=separator]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-orientation')))
    if (separators.join() !== 'vertical,vertical')
      throw new Error(`separator orientations ${separators.join()}`)
    return 'one tab stop, click presses, disabled ignored'
  },
  async ToolbarVertical(page) {
    const bar = page.locator('.host [role=toolbar]')
    await bar.waitFor({ timeout: 3000 })
    await attributeIs(bar, 'aria-orientation', 'vertical', 'the Root')
    if ((await compositeStops(bar)) !== 1) throw new Error('not one tab stop')
    const separators = await bar
      .locator('[role=separator]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-orientation')))
    if (separators.join() !== 'horizontal')
      throw new Error(`separator orientations ${separators.join()}`)
    await bar.getByRole('button', { name: 'Select' }).focus()
    const down = await compositePath(page, Array(5).fill('ArrowDown'))
    if (down !== 'Pen,Eraser,Zoom in,Zoom out,Select') throw new Error(`ArrowDown visited ${down}`)
    const up = await compositePath(page, ['ArrowUp', 'ArrowRight', 'ArrowLeft'])
    if (up !== 'Zoom out,Zoom out,Zoom out')
      throw new Error(`ArrowUp, ArrowRight, ArrowLeft visited ${up}`)
    const pen = bar.getByRole('button', { name: 'Pen' })
    await pen.click()
    await compositeShows(page, 'Last pressed: Pen', 'a click on Pen')
    await attributeIs(pen, 'tabindex', '0', 'the click')
    if ((await compositeStops(bar)) !== 1) throw new Error('not one tab stop after the click')
    return 'a vertical toolbar named Drawing tools with one tab stop and horizontal separators; ArrowDown and ArrowUp move through the buttons and loop, ArrowRight and ArrowLeft leave focus where it is; a click presses and moves the tab stop'
  },
  async ToolbarMenu(page) {
    const bar = page.locator('.host [role=toolbar]')
    await bar.waitFor({ timeout: 3000 })
    const insert = bar.getByRole('button', { name: 'Insert' })
    await attributeIs(insert, 'aria-haspopup', 'menu', 'the Insert button')
    if ((await compositeStops(bar)) !== 1) throw new Error('not one tab stop')
    await bar.getByRole('button', { name: 'Bold' }).focus()
    const right = await compositePath(page, Array(3).fill('ArrowRight'))
    if (right !== 'Italic,Insert,Bold') throw new Error(`ArrowRight visited ${right}`)
    await insert.focus()
    await page.keyboard.press('Enter')
    const menu = page.locator('[role=menu]')
    await menu.getByRole('menuitem', { name: 'Image' }).waitFor({ timeout: 3000 })
    await countIs(menu.getByRole('menuitem'), 3, 'the menu')
    await menu.getByRole('menuitem', { name: 'Image' }).click()
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    await compositeShows(page, 'Last pressed: Insert Image', 'the Image item')
    await focusIs(insert, true, 'the menu closing')
    await insert.click()
    await menu.getByRole('menuitem', { name: 'Table' }).waitFor({ timeout: 3000 })
    await page.keyboard.press('Escape')
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    await focusIs(insert, true, 'Escape')
    return 'the Insert button is a Toolbar Button and a Menu trigger in the single tab stop and the arrow order; Enter opens the menu of three items, Image presses "Insert Image" and Escape and a choice both return focus to Insert'
  },
  async Tabs(page) {
    const tabs = page.locator('.host [role=tab]')
    if ((await tabs.count()) !== 4) throw new Error(`${await tabs.count()} tabs, expected 4`)
    const panel = page.locator('.host [role=tabpanel]:not([hidden])')
    const shown = (await panel.textContent())?.trim()
    if (shown !== 'Workspace stats and activity.')
      throw new Error(`the first panel shows "${shown}"`)
    const indicator = page.locator('.host .tabs-indicator')
    const left = () => indicator.evaluate((el) => el.getBoundingClientRect().left)
    const start = await left()
    await tabs.nth(1).click()
    await page
      .locator('.host [role=tabpanel]:not([hidden])', { hasText: 'Milestones and deadlines.' })
      .waitFor({ timeout: 3000 })
    if ((await tabs.nth(1).getAttribute('aria-selected')) !== 'true')
      throw new Error('the clicked tab is not selected')
    const projects = page.locator('.host [role=tabpanel]', { hasText: 'Milestones and deadlines.' })
    if ((await tabs.nth(1).getAttribute('aria-controls')) !== (await projects.getAttribute('id')))
      throw new Error('aria-controls does not point at the shown panel')
    // The indicator moves to the active tab once its transition has run.
    await page.waitForFunction(
      (from) => {
        const el = document.querySelector('.host .tabs-indicator')
        return !!el && el.getBoundingClientRect().left > from + 20
      },
      start,
      { timeout: 3000 },
    )
    return 'a click shows Projects, points aria-controls at its panel and moves the indicator'
  },
  // Upstream's Tabs demo.
  async TabsAnimatedPanels(page) {
    const tabs = page.locator('.host [role=tab]')
    if ((await tabs.count()) !== 3) throw new Error(`${await tabs.count()} tabs, expected 3`)
    const shown = (text: string) =>
      page.locator('.host [role=tabpanel]:not([hidden])', { hasText: text })
    await shown('Workspace stats and activity.').waitFor({ timeout: 3000 })
    // The panel that comes in is marked with the side of the tab that was activated.
    await tabs.nth(2).click()
    const account = shown('Profile and preferences.')
    await account.waitFor({ timeout: 3000 })
    if ((await account.getAttribute('data-activation-direction')) !== 'right')
      throw new Error('the panel does not come in from the right')
    await shown('Workspace stats and activity.').waitFor({ state: 'detached', timeout: 3000 })
    await tabs.nth(0).click()
    const overview = shown('Workspace stats and activity.')
    await overview.waitFor({ timeout: 3000 })
    if ((await overview.getAttribute('data-activation-direction')) !== 'left')
      throw new Error('the panel does not come in from the left')
    // The panel ends where it started: the slide has run to the end.
    await page.waitForFunction(
      () => {
        const el = document.querySelector('.host [role=tabpanel]:not([hidden])')
        return (
          !!el && !el.hasAttribute('data-starting-style') && getComputedStyle(el).opacity === '1'
        )
      },
      undefined,
      { timeout: 3000 },
    )
    return 'Account came in from the right, Overview from the left, the old panel left'
  },
  async Accordion(page) {
    const triggers = page.locator('.host .accordion-trigger')
    if ((await triggers.count()) !== 3) throw new Error(`${await triggers.count()} triggers`)
    const expanded = (i: number) => triggers.nth(i).getAttribute('aria-expanded')
    if ((await expanded(0)) !== 'true') throw new Error('the first item does not start open')
    const panel = (text: string) => page.locator('.host .accordion-panel', { hasText: text })
    await panel('A library of unstyled components').waitFor({ timeout: 3000 })
    // One open at a time: opening the second closes the first.
    await triggers.nth(1).click()
    await panel('Install the package').waitFor({ timeout: 3000 })
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.host .accordion-trigger')[0]?.getAttribute('aria-expanded') ===
        'false',
      undefined,
      { timeout: 3000 },
    )
    await panel('A library of unstyled components').waitFor({ state: 'detached', timeout: 3000 })
    const id = await triggers.nth(1).getAttribute('aria-controls')
    if (!id || (await page.locator(`.host #${id}`).getAttribute('role')) !== 'region')
      throw new Error('aria-controls does not point at a region')
    await triggers.nth(0).click()
    await panel('A library of unstyled components').waitFor({ timeout: 3000 })
    // The panel animates to its measured height and ends at it.
    await page.waitForFunction(
      () => {
        const el = document.querySelector<HTMLElement>('.host .accordion-panel')
        return (
          !!el && !el.hasAttribute('data-starting-style') && el.getBoundingClientRect().height > 20
        )
      },
      undefined,
      { timeout: 3000 },
    )
    await triggers.nth(0).click()
    // The html Panel is the author's element: closed, it stays in the page, hidden and empty.
    await page.waitForFunction(
      (selector) => document.querySelectorAll(selector).length === 0,
      isHtml() ? '.host .accordion-panel:not([hidden])' : '.host .accordion-panel',
      { timeout: 3000 },
    )
    return 'starts with one open, a click opens another and closes it, the panel animates'
  },
  // Upstream's Accordion demos.
  async AccordionMultiple(page) {
    const triggers = page.locator('.host .accordion-trigger')
    if ((await triggers.count()) !== 3) throw new Error(`${await triggers.count()} triggers`)
    const panel = (text: string) => page.locator('.host .accordion-panel', { hasText: text })
    await triggers.nth(0).click()
    await panel('high-quality unstyled React components').waitFor({ timeout: 3000 })
    // Several open at once: opening the second keeps the first.
    await triggers.nth(1).click()
    await panel('Quick start').waitFor({ timeout: 3000 })
    if ((await triggers.nth(0).getAttribute('aria-expanded')) !== 'true')
      throw new Error('opening the second item closed the first')
    await triggers.nth(0).click()
    await panel('high-quality unstyled React components').waitFor({
      state: 'detached',
      timeout: 3000,
    })
    if ((await triggers.nth(1).getAttribute('aria-expanded')) !== 'true')
      throw new Error('closing the first item closed the second')
    return 'two items open at once, closing one keeps the other'
  },
  async AccordionHiddenUntilFound(page) {
    const triggers = page.locator('.host .accordion-trigger')
    if ((await triggers.count()) !== 4) throw new Error(`${await triggers.count()} triggers`)
    // Closed panels stay in the page, hidden until the browser's find-in-page reaches them.
    const panel = page.locator('.host .accordion-panel', { hasText: 'restocking fee' })
    if ((await panel.getAttribute('hidden')) !== 'until-found')
      throw new Error(`the closed panel is hidden="${await panel.getAttribute('hidden')}"`)
    if ((await triggers.nth(1).getAttribute('aria-expanded')) !== 'false')
      throw new Error('the item starts open')
    // A find-in-page match fires beforematch on the panel, which opens its item.
    await panel.evaluate((el) => el.dispatchEvent(new Event('beforematch', { bubbles: true })))
    await page
      .locator('.host .accordion-trigger[aria-expanded="true"]', { hasText: 'return policy' })
      .waitFor({ timeout: 3000 })
    if ((await panel.getAttribute('hidden')) !== null) throw new Error('the found panel is hidden')
    return 'closed panels are hidden="until-found", a match opened its item'
  },
  // Upstream's Scroll Area demos.
  async ScrollAreaBoth(page) {
    const root = page.locator('.host .scroll-area')
    const viewport = page.locator('.host .scroll-viewport')
    await viewport.waitFor({ timeout: 3000 })
    await page.waitForFunction(
      () => {
        const el = document.querySelector('.host .scroll-area')
        return !!el?.hasAttribute('data-has-overflow-x') && el.hasAttribute('data-has-overflow-y')
      },
      undefined,
      { timeout: 3000 },
    )
    const bars = page.locator('.host .scrollbar')
    if ((await bars.count()) !== 2) throw new Error(`${await bars.count()} scrollbars`)
    if ((await page.locator('.host .scrollbar[data-orientation=horizontal]').count()) !== 1)
      throw new Error('no horizontal scrollbar')
    // Scrolling sideways moves the horizontal thumb.
    const thumb = page.locator('.host .scrollbar[data-orientation=horizontal] .scroll-thumb')
    const left = () => thumb.evaluate((el) => el.getBoundingClientRect().left)
    await viewport.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const before = await left()
    await viewport.evaluate((el) => el.scrollTo({ left: 200 }))
    await page.waitForFunction(
      (from) => {
        const el = document.querySelector(
          '.host .scrollbar[data-orientation=horizontal] .scroll-thumb',
        )
        return !!el && el.getBoundingClientRect().left > from
      },
      before,
      { timeout: 3000 },
    )
    if ((await root.getAttribute('data-has-overflow-x')) === null)
      throw new Error('the area lost its horizontal overflow')
    return 'overflows both ways, two scrollbars, the horizontal thumb follows a sideways scroll'
  },
  async ScrollAreaScrollFade(page) {
    const viewport = page.locator('.host .scroll-viewport')
    await viewport.waitFor({ timeout: 3000 })
    const start = () =>
      viewport.evaluate((el) =>
        getComputedStyle(el).getPropertyValue('--scroll-area-overflow-y-start').trim(),
      )
    // At the top nothing is above, so the top edge does not fade.
    if (parseFloat(await start()) !== 0)
      throw new Error(`overflow above at the top: ${await start()}`)
    await viewport.evaluate((el) => el.scrollTo({ top: 60 }))
    await page.waitForFunction(
      () => {
        const el = document.querySelector('.host .scroll-viewport')
        if (!el) return false
        return (
          parseFloat(getComputedStyle(el).getPropertyValue('--scroll-area-overflow-y-start')) > 0
        )
      },
      undefined,
      { timeout: 3000 },
    )
    const mask = await viewport.evaluate(
      (el) => getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage,
    )
    if (!mask.includes('linear-gradient')) throw new Error('the viewport has no fade mask')
    return 'no fade at the top, the overflow above grows on scroll and the mask fades it'
  },
  async ScrollArea(page) {
    const viewport = page.locator('.host .scroll-viewport')
    const scrollbar = page.locator('.host .scrollbar')
    const thumb = page.locator('.host .scroll-thumb')
    await viewport.waitFor({ timeout: 3000 })
    if ((await page.locator('.host .scroll-area').getAttribute('data-has-overflow-y')) === null)
      throw new Error('the area does not report vertical overflow')
    const thumbTop = () => thumb.evaluate((el) => el.getBoundingClientRect().top)
    await viewport.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const before = await thumbTop()
    const box = (await viewport.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await scrollbar.evaluate((el) => {
      if (!el.hasAttribute('data-hovering')) throw new Error('no data-hovering on the scrollbar')
    })
    await page.mouse.wheel(0, 120)
    await page.waitForFunction(
      () => (document.querySelector('.host .scroll-viewport')?.scrollTop ?? 0) > 0,
      undefined,
      { timeout: 3000 },
    )
    await page.waitForFunction(
      () => document.querySelector('.host .scrollbar')?.hasAttribute('data-scrolling'),
      undefined,
      { timeout: 3000 },
    )
    const after = await thumbTop()
    if (after <= before) throw new Error('the thumb did not move with the scroll')
    // data-scrolling goes once the scrolling stops.
    await page.waitForFunction(
      () => !document.querySelector('.host .scrollbar')?.hasAttribute('data-scrolling'),
      undefined,
      { timeout: 3000 },
    )
    // Dragging the thumb to the bottom scrolls to the end.
    const bar = (await scrollbar.boundingBox())!
    const t = (await thumb.boundingBox())!
    await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2)
    await page.mouse.down()
    await page.mouse.move(t.x + t.width / 2, bar.y + bar.height + 40, { steps: 8 })
    await page.mouse.up()
    await page.waitForFunction(
      () => {
        const el = document.querySelector('.host .scroll-viewport')
        return !!el && Math.abs(el.scrollTop + el.clientHeight - el.scrollHeight) < 2
      },
      undefined,
      { timeout: 3000 },
    )
    if ((await page.locator('.host .scroll-area').getAttribute('data-overflow-y-end')) !== null)
      throw new Error('data-overflow-y-end stays at the end')
    return 'reports overflow, hover shows the scrollbar, the wheel scrolls and moves the thumb (data-scrolling while it scrolls), a thumb drag reaches the end'
  },
  async PreviewCard(page) {
    const link = page.locator('.host .preview-link')
    await link.scrollIntoViewIfNeeded()
    const box = (await link.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 })
    const card = page.locator('.preview-card')
    // Upstream's open delay is 600 ms: nothing shows right away.
    await page.waitForTimeout(250)
    if (await card.count()) throw new Error('the card opened before the delay')
    await card.waitFor({ timeout: 3000 })
    if ((await link.getAttribute('data-popup-open')) === null)
      throw new Error('the link has no data-popup-open')
    // Moving into the card keeps it open.
    const c = (await card.boundingBox())!
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2, { steps: 6 })
    await page.waitForTimeout(500)
    if (!(await card.count())) throw new Error('the card closed when the pointer moved onto it')
    await page.mouse.move(2, 2)
    await card.waitFor({ state: 'detached', timeout: 3000 })
    // Focus opens it too; Escape closes it.
    await link.focus()
    await card.waitFor({ timeout: 3000 })
    return 'opens after the hover delay, stays open over the card, closes on leave; focus opens'
  },
  async PreviewCardDetachedTriggersSimple(page) {
    const link = page.locator('.host .preview-link', { hasText: 'typography' })
    await link.scrollIntoViewIfNeeded()
    const box = (await link.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 })
    // The root declared after the paragraph opens for the detached link.
    const card = page.locator('.pc-popup')
    await card.waitFor({ timeout: 3000 })
    if (!(await card.getByAltText('Station Hofplein signage in Rotterdam, Netherlands').count()))
      throw new Error('the card has no image')
    if ((await link.getAttribute('data-popup-open')) === null)
      throw new Error('the link has no data-popup-open')
    await page.mouse.move(2, 2)
    await card.waitFor({ state: 'detached', timeout: 3000 })
    await link.focus()
    await card.waitFor({ timeout: 3000 })
    return 'hovering the detached link opens the card, leaving closes it; focus opens'
  },
  async PreviewCardDetachedTriggersControlled(page) {
    const card = page.locator('.pc-popup')
    const design = page.locator('.host #trigger-2')
    // Hovering a link opens the card with that link's payload.
    const art = page.locator('.host #trigger-3')
    await art.scrollIntoViewIfNeeded()
    const box = (await art.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 })
    await card.getByAltText('Mona Lisa').waitFor({ timeout: 3000 })
    if ((await art.getAttribute('data-popup-open')) === null)
      throw new Error('the hovered link has no data-popup-open')
    await page.mouse.move(2, 2)
    await card.waitFor({ state: 'detached', timeout: 3000 })
    // The button opens it on the second link, through open and triggerId.
    await page.locator('.host button', { hasText: 'Open programmatically' }).click()
    await card.getByAltText('Braun ABW30').waitFor({ timeout: 3000 })
    if ((await design.getAttribute('data-popup-open')) === null)
      throw new Error('the card opened from the button is not on the second link')
    return 'a hovered link opens its own card; the button opens the second link’s card'
  },
  async PreviewCardDetachedTriggersFull(page) {
    const links = page.locator('.host .preview-link')
    const card = page.locator('.pc-popup')
    const hover = async (index: number) => {
      const box = (await links.nth(index).boundingBox())!
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 })
    }
    await links.first().scrollIntoViewIfNeeded()
    await hover(0)
    await card.getByAltText('Station Hofplein signage in Rotterdam, Netherlands').waitFor({
      timeout: 3000,
    })
    const first = await card.elementHandle()
    // Moving to another link swaps the content in the same card.
    await hover(2)
    await card.locator('[data-current]').getByAltText('Mona Lisa').waitFor({ timeout: 3000 })
    if (!(await first!.evaluate((el) => el.isConnected)))
      throw new Error('the card was replaced, not reused')
    if ((await links.nth(2).getAttribute('data-popup-open')) === null)
      throw new Error('the third link has no data-popup-open')
    await page.mouse.move(2, 2)
    await card.waitFor({ state: 'detached', timeout: 3000 })
    return 'one card opens on the first link, then moves to the third with its content in the viewport, and closes on leave'
  },
  async Drawer(page) {
    const trigger = page.locator('.host button.button', { hasText: 'Open drawer' })
    await trigger.click()
    const drawer = page.locator('.drawer')
    await drawer.waitFor({ timeout: 3000 })
    if ((await drawer.getAttribute('role')) !== 'dialog') throw new Error('the drawer is no dialog')
    // Once the slide in is over, the drawer sits at the right edge.
    await page.waitForFunction(
      () => {
        const el = document.querySelector('.drawer')
        return (
          !!el &&
          !el.hasAttribute('data-starting-style') &&
          Math.abs(el.getBoundingClientRect().right - window.innerWidth) < 2
        )
      },
      undefined,
      { timeout: 3000 },
    )
    // A swipe to the right dismisses it.
    await page.waitForTimeout(350)
    const d = (await drawer.boundingBox())!
    const y = d.y + d.height / 2
    await page.mouse.move(d.x + 40, y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(d.x + 40 + i * 30, y)
      await page.waitForTimeout(16)
    }
    await page.mouse.up()
    await drawer.waitFor({ state: 'detached', timeout: 3000 })
    // The Done button closes it.
    await trigger.click()
    await page.locator('.drawer button', { hasText: 'Done' }).click()
    await drawer.waitFor({ state: 'detached', timeout: 3000 })
    return 'opens at the right edge, a swipe right dismisses, Done closes'
  },
  async DrawerPosition(page) {
    const trigger = page.locator('.host button', { hasText: 'Open bottom drawer' })
    await trigger.click()
    const sheet = page.locator('.sheet[role=dialog]')
    await sheet.waitFor({ timeout: 3000 })
    await settled(page, '.sheet')
    // The sheet sits on the bottom edge, its bleed below it.
    const height = page.viewportSize()!.height
    const box = (await sheet.boundingBox())!
    if (box.y + box.height < height) throw new Error('the sheet does not reach the bottom edge')
    // A swipe down dismisses it.
    await swipe(page, '.sheet-handle', 0, 20)
    await sheet.waitFor({ state: 'detached', timeout: 3000 })
    return 'opens on the bottom edge, a swipe down dismisses'
  },
  async DrawerNested(page) {
    await page.locator('.host button', { hasText: 'Open drawer stack' }).click()
    const count = (n: number) =>
      page.waitForFunction((c) => document.querySelectorAll('[role=dialog]').length === c, n, {
        timeout: 3000,
      })
    await count(1)
    await page.locator('[role=dialog] button', { hasText: 'Security settings' }).click()
    await count(2)
    await page.locator('[role=dialog] button', { hasText: 'Advanced options' }).click()
    await count(3)
    // The drawers behind know how many are in front of them.
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('[role=dialog]')]
          .map((d) => getComputedStyle(d).getPropertyValue('--nested-drawers').trim())
          .join() === '2,1,0',
      undefined,
      { timeout: 3000 },
    )
    const open = await page.locator('[role=dialog][data-nested-drawer-open]').count()
    if (open !== 2) throw new Error(`${open} drawers have data-nested-drawer-open, not 2`)
    await page.keyboard.press('Escape')
    await count(2)
    return 'three drawers stack (--nested-drawers 2, 1, 0), Escape closes the front one'
  },
  async DrawerSnapPoints(page) {
    await page.locator('.host button', { hasText: 'Open snap drawer' }).click()
    const sheet = page.locator('.snap-sheet[role=dialog]')
    await sheet.waitFor({ timeout: 3000 })
    await settled(page, '.snap-sheet')
    const offset = () =>
      sheet.evaluate((el) =>
        parseFloat((el as HTMLElement).style.getPropertyValue('--drawer-snap-point-offset')),
      )
    // It opens at the first snap point: 31rem of it shows above the bottom edge.
    const peek = await offset()
    const shown = page.viewportSize()!.height - (await sheet.boundingBox())!.y
    if (peek <= 0 || Math.abs(shown - 31 * 16) > 2)
      throw new Error(`opened with ${shown}px showing (offset ${peek}px), not 31rem`)
    // A drag up snaps to full height.
    if (peek > 0) {
      await swipe(page, '.snap-drag', 0, -40)
      await page.waitForFunction(
        () =>
          parseFloat(
            (document.querySelector('.snap-sheet') as HTMLElement).style.getPropertyValue(
              '--drawer-snap-point-offset',
            ),
          ) === 0,
        undefined,
        { timeout: 3000 },
      )
    }
    await sheet.getByRole('button', { name: 'Close' }).click()
    await sheet.waitFor({ state: 'detached', timeout: 3000 })
    return `opens at the 31rem point (offset ${peek}px)${peek > 0 ? ', a drag up snaps to full height' : ''}, Close closes`
  },
  async DrawerVirtualKeyboardAware(page) {
    await page.locator('.host button', { hasText: 'Open keyboard-aware drawer' }).click()
    const sheet = page.locator('.vk-sheet[role=dialog]')
    await sheet.waitFor({ timeout: 3000 })
    await settled(page, '.vk-sheet')
    const fields = await sheet.locator('.vk-form input, .vk-form textarea').count()
    if (fields !== 9) throw new Error(`${fields} fields, not 9`)
    // The note's footer leaves the flow while its input has focus, to follow the keyboard.
    await sheet.getByPlaceholder('Add a note for the driver').focus()
    const position = await page
      .locator('.vk-footer')
      .evaluate((el) => getComputedStyle(el).position)
    if (position !== 'fixed') throw new Error(`the focused footer is ${position}, not fixed`)
    await sheet.getByRole('button', { name: 'Cancel' }).click()
    await sheet.waitFor({ state: 'detached', timeout: 3000 })
    return '9 fields scroll in the content, the focused note footer is fixed, Cancel closes'
  },
  async DrawerIndentProvider(page) {
    const indent = page.locator('.host .indent')
    if ((await indent.getAttribute('data-active')) !== null)
      throw new Error('the indent is active before the drawer opens')
    await page.locator('.host button', { hasText: 'Open drawer' }).click()
    const sheet = page.locator('.indent-root .sheet[role=dialog]')
    await sheet.waitFor({ timeout: 3000 })
    await page.waitForFunction(
      () => document.querySelector('.host .indent')?.hasAttribute('data-active'),
      undefined,
      { timeout: 3000 },
    )
    await settled(page, '.sheet')
    await sheet.getByRole('button', { name: 'Close' }).click()
    await sheet.waitFor({ state: 'detached', timeout: 3000 })
    await page.waitForFunction(
      () => !document.querySelector('.host .indent')?.hasAttribute('data-active'),
      undefined,
      { timeout: 3000 },
    )
    return 'the drawer opens inside its container and the indent is data-active until it closes'
  },
  async DrawerNonModal(page) {
    const trigger = page.locator('.host button', { hasText: 'Open non-modal drawer' })
    await trigger.click()
    const drawer = page.locator('.drawer[role=dialog]')
    await drawer.waitFor({ timeout: 3000 })
    await settled(page, '.drawer')
    // The page stays usable: no backdrop, and a press outside keeps the drawer open.
    await page.mouse.click(5, 5)
    await page.waitForTimeout(300)
    if (!(await drawer.count())) throw new Error('closed on an outside press')
    if (await trigger.evaluate((el) => !!el.closest('[inert]')))
      throw new Error('the page is inert')
    // Focus is not trapped: Tab from the only button leaves the drawer.
    const close = drawer.getByRole('button', { name: 'Close' })
    await close.focus()
    await page.keyboard.press('Tab')
    if (await drawer.evaluate((el) => el.contains(document.activeElement)))
      throw new Error('Tab stayed inside the drawer: focus is trapped')
    await close.click()
    await drawer.waitFor({ state: 'detached', timeout: 3000 })
    return 'stays open on an outside press with the page usable, Tab leaves it, Close closes'
  },
  async DrawerSwipeArea(page) {
    const area = page.locator('.host .swipe-area')
    await area.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const drawer = page.locator('.swipe-root .drawer[role=dialog]')
    if (await drawer.count()) throw new Error('the drawer is open before the swipe')
    // A swipe left from the edge strip opens it (from its middle: the host's corner button covers its top).
    await swipe(page, '.host .swipe-area', -30, 0, Infinity)
    await drawer.waitFor({ timeout: 3000 })
    await settled(page, '.swipe-root .drawer')
    await drawer.getByRole('button', { name: 'Close' }).click()
    await drawer.waitFor({ state: 'detached', timeout: 3000 })
    return 'a swipe left from the edge strip opens the drawer, Close closes it'
  },
  async Toast(page) {
    const button = page.locator('.host button.button', { hasText: 'Save draft' })
    for (let i = 0; i < 4; i++) await button.click()
    await page.locator('.toast', { hasText: 'Draft 4 saved' }).waitFor({ timeout: 3000 })
    // Three are shown at most; the oldest is limited.
    await page.waitForFunction(
      () => document.querySelectorAll('.toast:not([data-limited])').length === 3,
      undefined,
      { timeout: 3000 },
    )
    const viewport = page.locator('.toast-viewport')
    if ((await viewport.getAttribute('role')) !== 'region')
      throw new Error('the viewport is no region')
    // Hovering the stack expands it and pauses the timers.
    const v = (await viewport.boundingBox())!
    await page.mouse.move(v.x + v.width / 2, v.y + v.height - 10)
    await page.waitForFunction(
      () => document.querySelector('.toast-viewport')?.hasAttribute('data-expanded'),
      undefined,
      { timeout: 3000 },
    )
    await page.locator('.toast', { hasText: 'Draft 4 saved' }).locator('.toast-close').click()
    await page
      .locator('.toast', { hasText: 'Draft 4 saved' })
      .waitFor({ state: 'detached', timeout: 3000 })
    await page.waitForFunction(
      () => document.querySelectorAll('.toast:not([data-limited])').length === 3,
      undefined,
      { timeout: 3000 },
    )
    return 'stacks at most three, hover expands the stack, Dismiss closes'
  },
  async ToastAnchored(page) {
    const button = page.locator('.host button[aria-label="Copy to clipboard"]')
    await button.click()
    const toast = page.locator('.toast-anchored', { hasText: 'Copied' })
    await toast.waitFor({ timeout: 3000 })
    // The positioner places the toast against the button that made it.
    await page.waitForFunction(
      () => {
        const b = document.querySelector('.host button[aria-label="Copy to clipboard"]')
        const t = document.querySelector('.toast-anchored')
        if (!b || !t) return false
        const br = b.getBoundingClientRect()
        const tr = t.getBoundingClientRect()
        const gap = Math.min(Math.abs(tr.top - br.bottom), Math.abs(br.top - tr.bottom))
        return (
          Math.abs(gap - 10) < 3 && Math.abs(tr.left + tr.width / 2 - (br.left + br.width / 2)) < 3
        )
      },
      undefined,
      { timeout: 3000 },
    )
    if ((await button.getAttribute('data-disabled')) === null)
      throw new Error('the button is not disabled while the toast shows')
    // The timeout (1500 ms) closes it, and onClose enables the button again.
    await toast.waitFor({ state: 'detached', timeout: 5000 })
    await page.waitForFunction(
      () =>
        !document
          .querySelector('.host button[aria-label="Copy to clipboard"]')
          ?.hasAttribute('data-disabled'),
      undefined,
      { timeout: 3000 },
    )
    return '"Copied" shows 10px from the button, the button is disabled until the toast times out'
  },
  async ToastPosition(page) {
    const button = page.locator('.host button.button', { hasText: 'Create toast' })
    await button.click()
    await button.click()
    const second = page.locator('.toast-stack', { hasText: 'Toast 2 created' })
    await second.waitFor({ timeout: 3000 })
    const box = (await page.locator('.toast-stack-viewport').boundingBox())!
    const width = await page.evaluate(() => document.documentElement.clientWidth)
    if (box.y > 40) throw new Error(`the stack is ${box.y}px from the top`)
    if (Math.abs(box.x + box.width / 2 - width / 2) > 2)
      throw new Error('the stack is not centered')
    await second.locator('.toast-stack-button', { hasText: 'Dismiss' }).click()
    await second.waitFor({ state: 'detached', timeout: 3000 })
    return 'the stack sits at the top center, Dismiss closes the front toast'
  },
  async ToastUndo(page) {
    await page.locator('.host button.button', { hasText: 'Perform action' }).click()
    const performed = page.locator('.toast-stack', { hasText: 'Action performed' })
    await performed.waitFor({ timeout: 3000 })
    if ((await performed.getAttribute('data-type')) !== 'success')
      throw new Error(`data-type ${await performed.getAttribute('data-type')}`)
    await performed.locator('.toast-stack-button', { hasText: 'Undo' }).click()
    await performed.waitFor({ state: 'detached', timeout: 3000 })
    await page.locator('.toast-stack', { hasText: 'Action undone' }).waitFor({ timeout: 3000 })
    return 'Undo closes the success toast and adds "Action undone"'
  },
  async ToastPromise(page) {
    const button = page.locator('.host button.button', { hasText: 'Run promise' })
    const toasts = page.locator('.toast-stack')
    // The promise settles after 2 s, at random (70% success); the check picks each outcome.
    for (const [random, type, text] of [
      [0, 'error', 'Error: operation failed'],
      [1, 'success', 'Success: operation completed'],
    ] as const) {
      await page.evaluate((r) => {
        Math.random = () => r
      }, random)
      const before = await toasts.count()
      await button.click()
      // A string option is the toast's description; the new toast is the front one.
      const toast = toasts.filter({ hasText: 'Loading data…' })
      await toast.waitFor({ timeout: 3000 })
      if ((await toasts.count()) !== before + 1) throw new Error('no new toast')
      if ((await toast.getAttribute('data-type')) !== 'loading')
        throw new Error(`data-type ${await toast.getAttribute('data-type')} while loading`)
      const settled = toasts.filter({ hasText: text })
      await settled.waitFor({ timeout: 5000 })
      if ((await settled.getAttribute('data-type')) !== type)
        throw new Error(`"${text}" has data-type ${await settled.getAttribute('data-type')}`)
      if ((await toasts.count()) !== before + 1) throw new Error('the settled toast is a new one')
    }
    return 'loading, then error or success in the same toast, typed by data-type'
  },
  async ToastCustom(page) {
    await page.locator('.host button.button', { hasText: 'Create custom toast' }).click()
    const toast = page.locator('.toast-stack', { hasText: 'Toast with custom data' })
    await toast.waitFor({ timeout: 3000 })
    const description = (await toast.locator('.toast-stack-description').textContent())?.trim()
    if (description !== 'data.userId is 123') throw new Error(`description "${description}"`)
    return 'the toast shows its data: "data.userId is 123"'
  },
  async ToastDeduplicate(page) {
    const button = page.locator('.host button.button', { hasText: 'Save draft' })
    const toasts = page.locator('.toast-stack')
    await button.click()
    await toasts.filter({ hasText: 'Draft saved' }).waitFor({ timeout: 3000 })
    const pulse = () => toasts.first().evaluate((el) => el.className.match(/pulse-\w+/)?.[0] ?? '')
    if (await pulse()) throw new Error('the first add pulses')
    for (const want of ['pulse-odd', 'pulse-even']) {
      await button.click()
      await page.waitForFunction(
        (w) => document.querySelector('.toast-stack')?.classList.contains(w),
        want,
        { timeout: 3000 },
      )
      if ((await toasts.count()) !== 1) throw new Error(`${await toasts.count()} toasts`)
    }
    return 'one toast, updated in place: no pulse, then pulse-odd, then pulse-even'
  },
  async ToastVaryingHeights(page) {
    const button = page.locator('.host button.button', { hasText: 'Create varying height toast' })
    for (let i = 0; i < 3; i++) await button.click()
    await page.locator('.toast-stack', { hasText: 'Toast 3 created' }).waitFor({ timeout: 3000 })
    await page.mouse.move(2, 2)
    // Collapsed, every toast takes the front toast's height and hides its content behind it.
    await page.waitForFunction(
      () => {
        const all = [...document.querySelectorAll<HTMLElement>('.toast-stack')]
        if (all.length !== 3 || all.some((t) => t.hasAttribute('data-ending-style'))) return false
        const front = all.find((t) => t.textContent?.includes('Toast 3 created'))!
        const behind = all.filter((t) => t !== front)
        return (
          behind.every((t) => Math.abs(t.offsetHeight - front.offsetHeight) < 1) &&
          behind.every((t) => t.querySelector('.toast-stack-content[data-behind]')) &&
          !front.querySelector('.toast-stack-content[data-behind]')
        )
      },
      undefined,
      { timeout: 3000 },
    )
    // Hovering spreads the stack: each toast takes its own height.
    const v = (await page.locator('.toast-stack-viewport').boundingBox())!
    await page.mouse.move(v.x + v.width / 2, v.y + v.height - 10)
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll<HTMLElement>('.toast-stack')].every(
          (t) =>
            t.hasAttribute('data-expanded') &&
            Math.abs(
              t.offsetHeight -
                t.querySelector<HTMLElement>('.toast-stack-content')!.offsetHeight -
                2,
            ) < 1,
        ),
      undefined,
      { timeout: 3000 },
    )
    await page.mouse.move(2, 2)
    return 'collapsed toasts take the front height with data-behind content, hover spreads each to its own height'
  },
  async NavigationMenu(page) {
    const triggers = page.locator('.host .nav-trigger[aria-expanded]')
    if ((await triggers.count()) !== 2) throw new Error(`${await triggers.count()} triggers`)
    await triggers.nth(0).hover()
    const popup = page.locator('.nav-popup')
    await popup.waitFor({ timeout: 3000 })
    await page.locator('.nav-link', { hasText: 'Quick start' }).waitFor({ timeout: 3000 })
    if ((await triggers.nth(0).getAttribute('aria-expanded')) !== 'true')
      throw new Error('the hovered trigger is not expanded')
    // Moving the pointer to the next trigger swaps the content in the same popup. While the
    // pointer travels to the popup the other triggers ignore the pointer (upstream's hover
    // intent), so this is a pointer move with steps, as a hand makes, and not a jump to its center.
    const next = (await triggers.nth(1).boundingBox())!
    await page.mouse.move(next.x + next.width / 2, next.y + next.height / 2, { steps: 5 })
    await page.locator('.nav-link', { hasText: 'Composition' }).waitFor({ timeout: 3000 })
    await page
      .locator('.nav-link', { hasText: 'Quick start' })
      .waitFor({ state: 'detached', timeout: 3000 })
    if ((await popup.count()) !== 1) throw new Error('the content did not share one popup')
    await page.mouse.move(2, 2)
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    // Keyboard: Enter opens, Escape closes.
    await triggers.nth(1).focus()
    await page.keyboard.press('Enter')
    await page.locator('.nav-link', { hasText: 'Styling' }).waitFor({ timeout: 3000 })
    await page.keyboard.press('Escape')
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    // Near the bottom of the viewport the popup opens above the triggers and stays there,
    // frame by frame, on hover, on a switch to the taller content and while Tab moves through it.
    await page.mouse.move(2, 2)
    await page.evaluate(() => {
      const t = document.querySelector('.host .nav-trigger')!.getBoundingClientRect()
      window.scrollBy(0, t.bottom - (window.innerHeight - 100))
    })
    // A page too short to scroll that far (the phone layout) gets a shorter viewport instead.
    const viewport = page.viewportSize()!
    let low = (await triggers.nth(0).boundingBox())!
    if (low.y + low.height < viewport.height - 160) {
      await page.setViewportSize({
        width: viewport.width,
        height: Math.round(low.y + low.height + 100),
      })
      low = (await triggers.nth(0).boundingBox())!
    }
    const height = page.viewportSize()!.height
    if (low.y + low.height < height - 160 || low.y + low.height > height - 40)
      throw new Error(
        `could not place the triggers near the bottom (they end at ${low.y + low.height})`,
      )
    await navStaysPlaced(
      page,
      'hover near the bottom',
      async () => {
        await page.mouse.move(low.x + low.width / 2, low.y + low.height / 2, { steps: 5 })
        await page.locator('.nav-link', { hasText: 'Quick start' }).waitFor({ timeout: 3000 })
      },
      true,
    )
    const lowNext = (await triggers.nth(1).boundingBox())!
    await navStaysPlaced(page, 'switch near the bottom', () =>
      page.mouse.move(lowNext.x + lowNext.width / 2, lowNext.y + lowNext.height / 2, { steps: 5 }),
    )
    await page.mouse.move(2, 2)
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    await triggers.nth(1).focus()
    await navStaysPlaced(page, 'Enter and Tab near the bottom', async () => {
      await page.keyboard.press('Enter')
      await page.locator('.nav-link', { hasText: 'Composition' }).waitFor({ timeout: 3000 })
      for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
    })
    await page.keyboard.press('Escape')
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    await page.setViewportSize(viewport)
    return 'hover opens, the next trigger swaps the content in one popup, leave closes; Enter and Escape work; near the bottom it opens above without flipping or scrolling'
  },
  // Upstream's Navigation Menu demos.
  async NavigationMenuNested(page) {
    const trigger = page.locator('.host .nav-trigger', { hasText: 'Overview' })
    await trigger.click({ timeout: 3000 })
    const popup = page.locator('.nav-popup')
    await popup.first().waitFor({ timeout: 3000 })
    await page.locator('.nav-card', { hasText: 'Quick Start' }).waitFor({ timeout: 3000 })
    // The nested root's trigger opens a second popup beside the first.
    const handbook = page.locator('.nav-card[aria-expanded]', { hasText: 'Handbook' })
    await handbook.click({ timeout: 3000 })
    await page.locator('.nav-card', { hasText: 'Composition' }).waitFor({ timeout: 3000 })
    if ((await handbook.getAttribute('aria-expanded')) !== 'true')
      throw new Error('the nested trigger is not expanded')
    if ((await popup.count()) !== 2) throw new Error(`${await popup.count()} popups open`)
    await page.keyboard.press('Escape')
    await page
      .locator('.nav-card', { hasText: 'Composition' })
      .waitFor({ state: 'detached', timeout: 3000 })
    return 'Overview opened its links, Handbook opened a second popup, Escape closed it'
  },
  async NavigationMenuNestedInline(page) {
    const trigger = page.locator('.host .nav-trigger', { hasText: 'Product' })
    await trigger.click({ timeout: 3000 })
    await page.locator('.nav-popup').waitFor({ timeout: 3000 })
    // The inline menu starts on its default value and swaps the content in place.
    await page.locator('.nav-card', { hasText: 'Quick start' }).waitFor({ timeout: 3000 })
    const design = page.locator('.nav-card[aria-expanded]', { hasText: 'Design Systems' })
    await design.click({ timeout: 3000 })
    await page.locator('.nav-card', { hasText: 'Tooltip' }).waitFor({ timeout: 3000 })
    await page
      .locator('.nav-card', { hasText: 'Quick start' })
      .waitFor({ state: 'detached', timeout: 3000 })
    if ((await page.locator('.nav-popup').count()) !== 1)
      throw new Error('the inline content left the popup')
    return 'Product opened, Design Systems swapped the inline content'
  },
  async Select(page) {
    const trigger = page.locator('.host .select')
    const value = (text: string) =>
      page
        .waitForFunction(
          (t) => document.querySelector('.host .select-value')?.textContent === t,
          text,
          { timeout: 3000 },
        )
        .catch(async () => {
          const shown = await page.evaluate(
            () => document.querySelector('.host .select-value')?.textContent,
          )
          throw new Error(`the value never became "${text}" (it shows "${shown}")`)
        })
    // The list stays mounted after it closes, so the trigger's aria-expanded tells open from closed.
    const expanded = (state: 'true' | 'false', step: string) =>
      page
        .waitForFunction(
          (s) => document.querySelector('.host .select')?.getAttribute('aria-expanded') === s,
          state,
          { timeout: 3000 },
        )
        .catch(() => {
          throw new Error(`${step}: aria-expanded never became ${state}`)
        })
    await value('Select apple')
    await trigger.click()
    const list = page.locator('[role=listbox]')
    await list.waitFor({ timeout: 3000 })
    await expanded('true', 'a click on the trigger')
    const count = await list.locator('[role=option]').count()
    if (count !== 5) throw new Error(`${count} options, expected 5`)
    await page.locator('[role=option]', { hasText: 'Fuji' }).click()
    await expanded('false', 'a click on Fuji')
    await value('Fuji')
    // Typing on the closed trigger picks the option it starts.
    await page.waitForFunction(
      () => document.activeElement === document.querySelector('.host .select'),
      undefined,
      { timeout: 3000 },
    )
    await page.keyboard.type('p')
    await value('Pink Lady')
    if ((await trigger.getAttribute('aria-expanded')) !== 'false')
      throw new Error('typing on the closed trigger opened the list')
    return 'opens with five options, a click picks, typing on the closed trigger picks'
  },
  async Listbox(page) {
    const list = page.locator('.host [role=listbox][aria-labelledby="listbox-fruit-label"]')
    await list.waitFor({ timeout: 3000 })
    await reachOption(list, 'Banana', 'aria-selected', 'true', 'Banana does not start selected')
    await reachOption(list, 'Grape', 'aria-disabled', 'true', 'Grape is not disabled')
    // A click selects and replaces the selection.
    await listboxOption(list, 'Apple').click()
    await reachOption(list, 'Apple', 'aria-selected', 'true', 'a click did not select Apple')
    await reachOption(list, 'Banana', 'aria-selected', 'false', 'a single listbox kept two')
    // The arrow keys move focus only; Enter selects the focused option.
    await page.keyboard.press('ArrowDown')
    await focusedOptionIs(page, 'Banana', 'ArrowDown')
    if ((await listboxOption(list, 'Apple').getAttribute('aria-selected')) !== 'true')
      throw new Error('ArrowDown changed the selection')
    await page.keyboard.press('Enter')
    await reachOption(list, 'Banana', 'aria-selected', 'true', 'Enter did not select Banana')
    // The disabled option is skipped.
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await focusedOptionIs(page, 'Mango', 'ArrowDown past the disabled Grape')
    return 'Banana starts selected, a click picks Apple, ArrowDown moves focus only, Enter picks, Grape is skipped'
  },
  async ListboxMultiple(page) {
    const list = page.locator('.host [role=listbox][aria-labelledby="listbox-toppings-label"]')
    await list.waitFor({ timeout: 3000 })
    if ((await list.getAttribute('aria-multiselectable')) !== 'true')
      throw new Error('the listbox is not multiselectable')
    const readout = (text: string, step: string) =>
      page
        .locator('.host .muted', { hasText: text })
        .waitFor({ timeout: 3000 })
        .catch(() => {
          throw new Error(`${step}: the readout does not show "${text}"`)
        })
    await readout('Selected: cheese, olives', 'on mount')
    // A click toggles one option and keeps the others.
    await listboxOption(list, 'Mushrooms').click()
    await reachOption(list, 'Mushrooms', 'aria-selected', 'true', 'a click did not add Mushrooms')
    await readout('mushrooms', 'a click on Mushrooms')
    if ((await listboxOption(list, 'Cheese').getAttribute('aria-selected')) !== 'true')
      throw new Error('adding Mushrooms released Cheese')
    return 'starts with two, a click adds'
  },
  async ListboxGrouped(page) {
    const list = page.locator('.host [role=listbox][aria-labelledby="listbox-produce-label"]')
    await list.waitFor({ timeout: 3000 })
    await page.waitForFunction(
      () => document.querySelectorAll('.host [role=listbox] [role=group]').length === 2,
      undefined,
      { timeout: 3000 },
    )
    const names = await list
      .locator('[role=group]')
      .evaluateAll((groups) =>
        groups.map(
          (g) => document.getElementById(g.getAttribute('aria-labelledby') ?? '')?.textContent,
        ),
      )
    if (names.join(',') !== 'Fruits,Vegetables')
      throw new Error(`the groups are labelled ${names.join(', ')}`)
    if ((await list.locator('.listbox-separator').getAttribute('role')) !== 'presentation')
      throw new Error('the separator is not presentational')
    // Focus moves from the last fruit to the first vegetable; Enter selects it.
    await listboxOption(list, 'Orange').click()
    await reachOption(list, 'Orange', 'aria-selected', 'true', 'a click did not select Orange')
    await page.keyboard.press('ArrowDown')
    await focusedOptionIs(page, 'Broccoli', 'ArrowDown across the groups')
    await page.keyboard.press('Enter')
    await reachOption(list, 'Broccoli', 'aria-selected', 'true', 'Enter did not select Broccoli')
    return 'two labelled groups and a separator, ArrowDown crosses the groups, Enter picks'
  },
  async ListboxControlled(page) {
    const list = listboxBy(page, 'listbox-controlled-label')
    await list.waitFor({ timeout: 3000 })
    await readoutShows(page, 'Value: banana. Last reason: none', 'on mount')
    await listboxOption(list, 'Apple').click()
    await readoutShows(page, 'Value: apple. Last reason: pointer', 'a click on Apple')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Value: banana. Last reason: keyboard', 'ArrowDown and Enter')
    await page.locator('.host button', { hasText: 'Pick Mango' }).click()
    await reachOption(list, 'Mango', 'aria-selected', 'true', 'the button did not select Mango')
    return 'a click reports pointer, Enter reports keyboard, the button sets the value'
  },
  async ListboxHorizontal(page) {
    const list = listboxBy(page, 'listbox-size-label')
    await list.waitFor({ timeout: 3000 })
    if ((await list.getAttribute('aria-orientation')) !== 'horizontal')
      throw new Error('the listbox is not horizontal')
    await reachOption(list, 'M', 'aria-selected', 'true', 'M does not start selected')
    await listboxOption(list, 'M').focus()
    await page.keyboard.press('ArrowRight')
    await focusedOptionIs(page, 'L', 'ArrowRight', '')
    await page.keyboard.press('Space')
    await reachOption(list, 'L', 'aria-selected', 'true', 'Space did not select L')
    return 'M starts selected, ArrowRight moves focus, Space picks L'
  },
  async ListboxDisabled(page) {
    const off = listboxBy(page, 'listbox-shipping-label')
    await off.waitFor({ timeout: 3000 })
    if ((await off.getAttribute('aria-disabled')) !== 'true')
      throw new Error('the disabled listbox has no aria-disabled')
    if (await off.locator('[role=option][tabindex="0"]').count())
      throw new Error('a disabled listbox keeps a tab stop')
    await listboxOption(off, 'Express').click({ force: true })
    if ((await listboxOption(off, 'Express').getAttribute('aria-selected')) === 'true')
      throw new Error('a click selected an option of a disabled listbox')
    const days = listboxBy(page, 'listbox-day-label')
    await reachOption(days, 'Saturday', 'aria-disabled', 'true', 'Saturday is not disabled')
    await listboxOption(days, 'Tuesday').click()
    await page.keyboard.press('ArrowDown')
    await focusedOptionIs(page, 'Monday', 'ArrowDown past Saturday and Sunday (loops)')
    return 'the disabled root has no tab stop and ignores clicks, the disabled days are skipped'
  },
  async ListboxReadOnly(page) {
    const list = listboxBy(page, 'listbox-plan-label')
    await list.waitFor({ timeout: 3000 })
    if ((await list.getAttribute('aria-readonly')) !== 'true')
      throw new Error('the listbox has no aria-readonly')
    await reachOption(list, 'Pro', 'aria-selected', 'true', 'Pro does not start selected')
    await listboxOption(list, 'Free').click()
    if ((await listboxOption(list, 'Pro').getAttribute('aria-selected')) !== 'true')
      throw new Error('a read-only listbox changed its value')
    return 'Pro stays selected after a click'
  },
  async ListboxDisallowEmpty(page) {
    const list = listboxBy(page, 'listbox-notify-label')
    await list.waitFor({ timeout: 3000 })
    await readoutShows(page, 'Selected: email', 'on mount')
    await listboxOption(list, 'Email').click()
    await page.waitForTimeout(100)
    if ((await listboxOption(list, 'Email').getAttribute('aria-selected')) !== 'true')
      throw new Error('the last selected option was released')
    await listboxOption(list, 'SMS').click()
    await readoutShows(page, 'Selected: email, sms', 'a click on SMS')
    await listboxOption(list, 'Email').click()
    await readoutShows(page, 'Selected: sms', 'a click on Email with SMS selected')
    return 'the last option stays selected, another one can be released'
  },
  async ListboxEmpty(page) {
    const list = listboxBy(page, 'listbox-results-label')
    await list.waitFor({ timeout: 3000 })
    await page.locator('.host .listbox-empty', { hasText: 'No results' }).waitFor({ timeout: 3000 })
    if ((await list.getAttribute('data-empty')) === null)
      throw new Error('an empty listbox has no data-empty')
    await page.locator('.host button', { hasText: 'Add items' }).click()
    await listboxOption(list, 'Notes.txt').waitFor({ timeout: 3000 })
    await page.locator('.host .listbox-empty').waitFor({ state: 'detached', timeout: 3000 })
    await page.locator('.host button', { hasText: 'Remove items' }).click()
    await page.locator('.host .listbox-empty').waitFor({ timeout: 3000 })
    return 'No results while empty with data-empty, items added and removed'
  },
  async ListboxForm(page) {
    const size = page.locator('.host [role=listbox]').first()
    await size.waitFor({ timeout: 3000 })
    const label = await size.getAttribute('aria-labelledby')
    const named = label && (await page.locator(`[id="${label}"]`).textContent())
    if (named?.trim() !== 'Size') throw new Error(`the first listbox is labelled ${named}`)
    await page.locator('.host button[type=submit]').click()
    await page.locator('.host .error').filter({ hasText: /\S/ }).waitFor({ timeout: 3000 })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a size')
    await listboxOption(size, 'Medium').click()
    await page.locator('.host button[type=submit]').click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'size=medium&toppings=cheese&toppings=olives') throw new Error(`submitted ${text}`)
    return 'labelled by Field.Label, required blocks the submit, one entry per topping'
  },
  async ListboxObjectValues(page) {
    const list = listboxBy(page, 'listbox-method-label')
    await list.waitFor({ timeout: 3000 })
    await reachOption(list, 'Express', 'aria-selected', 'true', 'the copy did not match Express')
    if ((await page.locator('.host input[name=shipping]').first().inputValue()) !== 'express')
      throw new Error('the hidden input does not hold the id')
    await listboxOption(list, 'Overnight').click()
    await readoutShows(page, 'Value: Overnight. Submits shipping=overnight', 'a click on Overnight')
    return 'a copied object matches by id, the hidden input holds the id'
  },
  async ListboxHighlight(page) {
    const list = listboxBy(page, 'listbox-color-label')
    await list.waitFor({ timeout: 3000 })
    await readoutShows(page, 'Highlighted: none', 'on mount')
    await listboxOption(list, 'Green').click()
    await readoutShows(page, 'Highlighted: green', 'a click on Green')
    await page.keyboard.press('ArrowDown')
    await readoutShows(page, 'Highlighted: blue', 'ArrowDown')
    await page.keyboard.press('Tab')
    await readoutShows(page, 'Highlighted: none', 'Tab out')
    return 'the readout follows focus and clears when focus leaves'
  },
  async ListboxVirtualized(page) {
    const list = listboxBy(page, 'listbox-virtual-label')
    await list.waitFor({ timeout: 3000 })
    const first = list.locator('[role=option]').first()
    if ((await first.getAttribute('aria-setsize')) !== '1000')
      throw new Error('the options do not tell the list size')
    const rendered = await list.locator('[role=option]').count()
    if (rendered >= 100) throw new Error(`${rendered} options rendered`)
    await listboxOption(list, 'Item 0001').click()
    for (let i = 0; i < 12; i += 1) await page.keyboard.press('ArrowDown')
    await focusedOptionIs(page, 'Item 0013', 'ArrowDown twelve times')
    const pos = await page.evaluate(() => document.activeElement?.getAttribute('aria-posinset'))
    if (pos !== '13') throw new Error(`the focused option is at ${pos}`)
    await page.keyboard.press('End')
    await focusedOptionIs(page, 'Item 1000', 'End (the last item was not mounted)')
    await page.keyboard.press('ArrowDown')
    await focusedOptionIs(page, 'Item 0001', 'ArrowDown past the last item (loopFocus)')
    await page.keyboard.press('ArrowUp')
    await focusedOptionIs(page, 'Item 1000', 'ArrowUp before the first item (loopFocus)')
    await page.locator('.host .listbox-scroller').evaluate((el) => (el.scrollTop = 16000))
    await listboxOption(list, 'Item 0501').waitFor({ timeout: 3000 })
    return `${rendered} of 1,000 options rendered, ArrowDown scrolls, End and the loop reach unmounted items, scrolling renders the middle`
  },
  async TransferList(page) {
    await transferRootIs(page, 'Upgrades', ['Available', 'Chosen'])
    const upgrades = [
      'Leather seats',
      'Front seat warmers',
      'Rear bike rack',
      'Rear seat warmers',
      'Sunroof',
      'Tow hitch',
    ]
    await transferNamesAre(page, 'source', upgrades, 'on mount')
    const options = await transferOptions(page, 'source')
    if (!options.every((option) => option.selected === 'false'))
      throw new Error('on mount: an option has no aria-selected="false"')
    await transferEmptyIs(page, 'target', 'No upgrades chosen', 'on mount')
    await attributeIs(transferAction(page, 'Add'), 'aria-keyshortcuts', 'Enter', 'on mount')
    await attributeIs(
      transferAction(page, 'Remove'),
      'aria-keyshortcuts',
      'Enter Delete Backspace',
      'on mount',
    )
    for (const name of ['Add', 'Remove', 'Move all to Available'])
      await transferActionDisabled(page, name, true, 'on mount')
    await transferActionDisabled(page, 'Move all to Chosen', false, 'on mount')
    await transferOption(page, 'source', 'Leather seats').click()
    await transferOption(page, 'source', 'Sunroof').click()
    await transferSelectedAre(page, 'source', ['Leather seats', 'Sunroof'], 'two clicks')
    await transferActionDisabled(page, 'Add', false, 'two clicks')
    await transferAction(page, 'Add').click()
    await transferNamesAre(page, 'target', ['Leather seats', 'Sunroof'], 'Add')
    await transferSelectedAre(page, 'target', [], 'Add')
    await transferStatusIs(page, '2 items moved to Chosen', 'Add')
    await transferFocusIs(page, 'Add', 'Add')
    await transferActionDisabled(page, 'Add', true, 'Add')
    await transferOption(page, 'source', 'Tow hitch').click()
    await page.keyboard.press('Enter')
    await transferNamesAre(page, 'target', ['Leather seats', 'Sunroof', 'Tow hitch'], 'Enter')
    await transferStatusIs(page, 'Tow hitch moved to Chosen', 'Enter')
    await transferFocusIs(page, 'source:Rear seat warmers', 'Enter on the last option')
    await transferOption(page, 'target', 'Sunroof').click()
    await page.keyboard.press('Delete')
    await transferNamesAre(
      page,
      'source',
      ['Front seat warmers', 'Rear bike rack', 'Rear seat warmers', 'Sunroof'],
      'Delete',
    )
    await transferStatusIs(page, 'Sunroof moved to Available', 'Delete')
    await transferFocusIs(page, 'target:Tow hitch', 'Delete')
    await transferAction(page, 'Move all to Available').click()
    await transferNamesAre(page, 'source', upgrades, 'Move all to Available')
    await transferEmptyIs(page, 'target', 'No upgrades chosen', 'Move all to Available')
    await transferStatusIs(page, '2 items moved to Available', 'Move all to Available')
    await transferOption(page, 'source', 'Rear bike rack').dblclick()
    await transferNamesAre(page, 'target', ['Rear bike rack'], 'a double click')
    await transferSelectedAre(page, 'source', [], 'a double click')
    await transferStatusIs(page, 'Rear bike rack moved to Chosen', 'a double click')
    return 'a group named Upgrades with Available and Chosen, the empty Chosen a Tab stop described by its Empty; two clicks and Add move both in items order and keep focus on Add, Enter moves Tow hitch and focuses Rear seat warmers, Delete brings Sunroof back to its place, the icon button named Move all to Available empties Chosen, a double click moves Rear bike rack alone; each move announced'
  },
  async TransferListFilter(page) {
    await transferRootIs(page, 'Office cities', ['Available', 'Chosen'])
    await transferNamesAre(page, 'target', ['Lisbon'], 'on mount')
    const filter = page.locator('.host input[aria-label="Filter available"]')
    for (const [label, side] of [
      ['Filter available', 'source'],
      ['Filter chosen', 'target'],
    ] as const) {
      const input = page.locator(`.host input[aria-label="${label}"]`)
      await attributeIs(input, 'type', 'search', 'on mount')
      await attributeIs(input, 'name', null, 'on mount')
      const controls = await input.getAttribute('aria-controls')
      if (!controls || controls !== (await transferList(page, side).getAttribute('id')))
        throw new Error(`${label} does not control the ${side} List`)
    }
    await filter.click()
    await filter.pressSequentially('AR')
    await transferNamesAre(page, 'source', ['Paris', 'Warsaw'], 'typing AR')
    await attributeIs(transferList(page, 'source'), 'data-filtered', '', 'typing AR')
    await transferStatusIs(page, '2 items shown', 'typing AR')
    await transferAction(page, 'Add shown').click()
    await transferNamesAre(page, 'target', ['Lisbon', 'Paris', 'Warsaw'], 'Add shown')
    await transferStatusIs(page, '2 items moved to Chosen', 'Add shown')
    await transferEmptyIs(page, 'source', 'No city to show', 'Add shown')
    await attributeIs(page.locator('.host .transfer-list-empty'), 'data-filtered', '', 'Add shown')
    await filter.click()
    await page.keyboard.press('Escape')
    await until(
      page,
      () => filter.inputValue(),
      '',
      (got) => `Escape: the Filter reads "${got}"`,
    )
    await transferNamesAre(
      page,
      'source',
      ['Amsterdam', 'Berlin', 'Madrid', 'Oslo', 'Prague', 'Rome', 'Stockholm', 'Vienna', 'Zurich'],
      'Escape',
    )
    await filter.pressSequentially('zu')
    await transferNamesAre(page, 'source', ['Zurich'], 'typing zu')
    await page.keyboard.press('ArrowDown')
    await transferFocusIs(page, 'source:Zurich', 'ArrowDown in the Filter')
    await page.keyboard.press('Enter')
    await transferNamesAre(page, 'target', ['Lisbon', 'Paris', 'Warsaw', 'Zurich'], 'Enter')
    await transferStatusIs(page, 'Zurich moved to Chosen', 'Enter')
    await transferFocusIs(page, 'source:list', 'Enter on the one shown option')
    return 'two search Filters named by aria-label, without a name, each controlling its List; AR shows Paris and Warsaw and says 2 items shown, Add shown moves those two and the empty side says No city to show with data-filtered; Escape clears the query, zu and ArrowDown focus Zurich, Enter moves it and focus stays on the empty List'
  },
  async TransferListReorder(page) {
    await transferRootIs(page, 'Table columns', ['Hidden', 'Shown'])
    await transferNamesAre(page, 'target', ['Name', 'Email', 'Role'], 'on mount')
    await attributeIs(
      transferAction(page, 'Move up'),
      'aria-keyshortcuts',
      'Alt+ArrowUp',
      'on mount',
    )
    await attributeIs(
      transferAction(page, 'Move down'),
      'aria-keyshortcuts',
      'Alt+ArrowDown',
      'on mount',
    )
    await transferActionDisabled(page, 'Move up', true, 'on mount')
    await transferActionDisabled(page, 'Move down', true, 'on mount')
    await transferOption(page, 'target', 'Role').click()
    await transferActionDisabled(page, 'Move up', false, 'a click on Role')
    await transferActionDisabled(page, 'Move down', true, 'a click on Role')
    await transferAction(page, 'Move up').click()
    await transferNamesAre(page, 'target', ['Name', 'Role', 'Email'], 'Move up')
    await transferStatusIs(page, 'Role moved to position 2 of 3', 'Move up')
    await transferFocusIs(page, 'Move up', 'Move up')
    await transferOption(page, 'target', 'Role').click()
    await transferSelectedAre(page, 'target', [], 'a second click on Role')
    await page.keyboard.press('Alt+ArrowUp')
    await transferNamesAre(page, 'target', ['Role', 'Name', 'Email'], 'Alt+ArrowUp')
    await transferStatusIs(page, 'Role moved to position 1 of 3', 'Alt+ArrowUp')
    await transferFocusIs(page, 'target:Role', 'Alt+ArrowUp')
    const draggable = await transferList(page, 'source')
      .locator('[role=option]')
      .evaluateAll((nodes) =>
        (nodes as unknown as TransferNode[]).every((el) => el.getAttribute('draggable') === 'true'),
      )
    if (!draggable) throw new Error('an available option is not draggable')
    await transferDrag(
      page,
      transferOption(page, 'source', 'Team'),
      transferOption(page, 'target', 'Role'),
      0.25,
      'before',
      'Team over the top half of Role',
    )
    await transferNamesAre(page, 'target', ['Team', 'Role', 'Name', 'Email'], 'a drop of Team')
    await transferStatusIs(page, 'Team moved to Shown', 'a drop of Team')
    await transferDrag(
      page,
      transferOption(page, 'target', 'Email'),
      transferList(page, 'source'),
      0.5,
      '',
      'Email over Hidden',
    )
    await transferNamesAre(page, 'source', ['Email', 'Location', 'Last seen'], 'a drop of Email')
    await transferNamesAre(page, 'target', ['Team', 'Role', 'Name'], 'a drop of Email')
    await transferStatusIs(page, 'Email moved to Hidden', 'a drop of Email')
    await until(
      page,
      () => page.locator('.host .transfer-list [data-dragging]').count(),
      0,
      () => 'after the drops: data-dragging stayed',
    )
    return 'Move up and Move down named by default with their aria-keyshortcuts, aria-disabled until a chosen column can move; Move up moves Role to position 2, Alt+ArrowUp to position 1 with focus on it, and does nothing at the top; Team dropped on the top half of Role lands first, Email dropped on Hidden goes back to its place; each announced'
  },
  async TransferListControlled(page) {
    await transferRootIs(page, 'Reviewers', ['Team', 'Reviewers'])
    const value = page.locator('.host .transfer-list-value')
    const change = page.locator('.host .transfer-list-change')
    await textIs(value, 'Reviewers: Grace Hopper', 'on mount')
    await textIs(change, 'Last change: none yet', 'on mount')
    await transferNamesAre(
      page,
      'source',
      ['Ada Lovelace', 'Alan Turing (away)', 'Katherine Johnson', 'Edsger Dijkstra'],
      'on mount',
    )
    const away = transferOption(page, 'source', 'Alan Turing (away)')
    await attributeIs(away, 'aria-disabled', 'true', 'on mount')
    await away.dblclick({ force: true })
    await page.waitForTimeout(150)
    await textIs(value, 'Reviewers: Grace Hopper', 'a double click on Alan Turing')
    await transferOption(page, 'source', 'Ada Lovelace').click()
    await transferAction(page, 'Add').click()
    await textIs(value, 'Reviewers: Grace Hopper, Ada Lovelace', 'Add')
    await textIs(change, 'Last change: moveToTarget by trigger-press', 'Add')
    await transferStatusIs(page, 'Ada Lovelace moved to Reviewers', 'Add')
    await page.locator('.host .transfer-list-everyone').click()
    await textIs(
      value,
      'Reviewers: Grace Hopper, Ada Lovelace, Katherine Johnson, Edsger Dijkstra',
      'Add everyone',
    )
    await textIs(change, 'Last change: moveAllToTarget by imperative-action', 'Add everyone')
    await transferStatusIs(page, '2 items moved to Reviewers', 'Add everyone')
    await transferNamesAre(page, 'source', ['Alan Turing (away)'], 'Add everyone')
    await page.locator('.host .transfer-list-clear').click()
    await textIs(value, 'Reviewers: none', 'Clear')
    await transferEmptyIs(page, 'target', 'No reviewer yet', 'Clear')
    await transferNamesAre(
      page,
      'source',
      [
        'Ada Lovelace',
        'Grace Hopper',
        'Alan Turing (away)',
        'Katherine Johnson',
        'Edsger Dijkstra',
      ],
      'Clear',
    )
    await page.waitForTimeout(150)
    await transferStatusIs(page, '2 items moved to Reviewers', 'Clear')
    return 'object items named by itemToStringLabel, Alan Turing aria-disabled and kept by a double click; Add sets the app state (moveToTarget by trigger-press), Add everyone moves the two enabled ones through actionsRef (moveAllToTarget by imperative-action) and is announced; Clear empties the chosen side from outside and says nothing'
  },
  async TransferListForm(page) {
    await transferRootIs(page, 'Toppings', ['Available', 'On the pizza'])
    await attributeIs(transferList(page, 'target'), 'aria-required', 'true', 'on mount')
    const entries = () =>
      page
        .locator('.host .transfer-list input[type=hidden][name]')
        .evaluateAll((nodes) =>
          (nodes as unknown as TransferNode[]).map(
            (el) => `${el.getAttribute('name')}=${el.getAttribute('value')}`,
          ),
        )
    await until(page, entries, ['toppings=Cheese'], (got) => `on mount: the entries are ${got}`)
    const output = page.locator('.host .output')
    const submit = page.locator('.host button[type=submit]')
    await submit.click()
    await textIs(output, 'toppings=Cheese', 'Order')
    await transferOption(page, 'source', 'Olives').click()
    await page.keyboard.press('Enter')
    await transferNamesAre(page, 'target', ['Cheese', 'Olives'], 'Enter')
    await page.waitForTimeout(150)
    await textIs(output, 'toppings=Cheese', 'Enter submits nothing')
    await submit.click()
    await textIs(output, 'toppings=Cheese&toppings=Olives', 'Order after Olives')
    await transferOption(page, 'target', 'Cheese').click()
    await transferOption(page, 'target', 'Olives').click()
    await transferAction(page, 'Remove').click()
    await transferEmptyIs(page, 'target', 'Choose one topping or more', 'Remove')
    await submit.click()
    await attributeIs(page.locator('.host .transfer-list'), 'data-invalid', '', 'Order with none')
    await until(
      page,
      async () => ((await transferFocus(page)) ?? '').startsWith('source:'),
      true,
      () => 'Order with none: focus is not on an available topping',
    )
    await textIs(output, 'toppings=Cheese&toppings=Olives', 'Order with none')
    await page.locator('.host button[type=reset]').click()
    await until(
      page,
      () => output.count(),
      0,
      () => 'Reset: the output stayed',
    )
    await transferNamesAre(page, 'target', ['Cheese'], 'Reset')
    await submit.click()
    await textIs(output, 'toppings=Cheese', 'Order after Reset')
    return 'named Toppings by the Field label, the chosen List aria-required; Order submits toppings=Cheese, Enter moves Olives without submitting, then toppings=Cheese&toppings=Olives in the chosen order; with nothing chosen the submit is blocked, data-invalid set and focus on an available topping; Reset brings back Cheese'
  },
  async SortableList(page) {
    const tasks = [
      'Plan the sprint',
      'Review pull requests',
      'Fix the flaky test',
      'Write the release notes',
      'Update the changelog',
    ]
    await sortableOrderIs(page, tasks, 'on mount')
    const list = page.locator('.host .sortable-list-list')
    const names = await textsOf(page, await list.getAttribute('aria-labelledby'))
    if (names[0] !== 'Today') throw new Error(`the List is named ${names.join(' + ') || 'nothing'}`)
    if ((await list.getAttribute('role')) !== 'list') throw new Error('the List has no role=list')
    for (const task of tasks) {
      const handle = sortableHandle(page, task)
      await attributeIs(handle, 'aria-pressed', 'false', `on mount, ${task}`)
      if (((await handle.textContent()) ?? '').trim() !== '')
        throw new Error(`the Handle of ${task} shows text`)
      if (!(await handle.locator('svg[aria-hidden=true]').count()))
        throw new Error(`the Handle of ${task} has no icon`)
      const box = await handle.boundingBox()
      if (!box || box.width < 24 || box.height < 24)
        throw new Error(`the Handle of ${task} is under 24x24px`)
    }
    const described = await textsOf(
      page,
      await sortableHandle(page, tasks[0]).getAttribute('aria-describedby'),
    )
    if (!described.join(' ').includes('Press Space or Enter to pick up'))
      throw new Error(`the Handle is described by "${described.join(' ')}"`)
    // Space picks up, the arrow keys step, Enter drops; focus stays on the Handle.
    await sortableHandle(page, tasks[0]).focus()
    await page.keyboard.press('Space')
    await attributeIs(sortableHandle(page, tasks[0]), 'aria-pressed', 'true', 'Space')
    await sortableStatusIs(page, 'Plan the sprint picked up, position 1 of 5', 'Space')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await sortableOrderIs(page, tasks, 'two steps are only a preview')
    await page.keyboard.press('Enter')
    await sortableOrderIs(
      page,
      [tasks[1], tasks[2], tasks[0], tasks[3], tasks[4]],
      'Enter after two steps',
    )
    await sortableStatusIs(page, 'Plan the sprint dropped, position 3 of 5', 'Enter')
    await sortableFocusIs(page, 'Reorder Plan the sprint', 'Enter')
    await attributeIs(sortableHandle(page, tasks[0]), 'aria-pressed', 'false', 'Enter')
    // A mouse drag from the Handle moves the first item down and ends the session.
    const before = await sortableOrder(page)
    await sortableDrag(
      page,
      sortableHandle(page, before[0]),
      page.locator('.host .sortable-list-item').nth(2),
      0.8,
      'the first item over the third',
    )
    await until(
      page,
      async () => (await sortableOrder(page)).indexOf(before[0]) > 0,
      true,
      () => `a drag: ${before[0]} is still first`,
    )
    await sortableStatusIs(page, `${before[0]} dropped, position 3 of 5`, 'a drag')
    await attributeIs(list, 'data-sorting', null, 'after the drop')
    const after = await sortableOrder(page)
    if (after.length !== before.length || before.some((name) => !after.includes(name)))
      throw new Error(`a drag changed the items: ${JSON.stringify(after)}`)
    return 'a List named Today by its heading, Handles named Reorder {name} with an icon, no text and 24x24px or more; Space picks up, two ArrowDown steps and Enter drop at position 3 and announce it with focus on the Handle, a mouse drag from a Handle moves the item and clears data-sorting'
  },
  async SortableListItemDrag(page) {
    const tracks = ['Morning light', 'Slow river', 'Paper planes', 'Night shift']
    await sortableOrderIs(page, tracks, 'on mount')
    const first = page.locator('.host .sortable-list-item').first()
    if (
      !(await first.evaluate((el) =>
        (el as unknown as { className: string }).className.includes('sortable-list-draggable'),
      ))
    )
      throw new Error('the Item is not marked draggable')
    // A press on the text drags the whole Item, with the mouse.
    await sortableDrag(
      page,
      first.locator('.sortable-list-text'),
      page.locator('.host .sortable-list-item').nth(2),
      0.8,
      'the first track over the third',
    )
    await until(
      page,
      async () => (await sortableOrder(page)).indexOf(tracks[0]) > 0,
      true,
      () => `a drag from the text: ${tracks[0]} is still first`,
    )
    await sortableStatusIs(page, `${tracks[0]} dropped, position 3 of 4`, 'a drag from the text')
    // The Handle stays for the keyboard.
    const now = await sortableOrder(page)
    await sortableHandle(page, now[3]).focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Space')
    await sortableOrderIs(page, [now[0], now[1], now[3], now[2]], 'the Handle with the keys')
    await sortableFocusIs(page, `Reorder ${now[3]}`, 'the Handle with the keys')
    return 'the whole Item drags with the mouse from its text and drops at position 3; the Handle still picks up with Space, moves with ArrowUp and drops with Space'
  },
  async SortableListHorizontal(page) {
    const stages = ['Draft', 'Review', 'Approve', 'Publish']
    await sortableOrderIs(page, stages, 'on mount')
    await attributeIs(
      page.locator('.host .sortable-list-list'),
      'data-orientation',
      'horizontal',
      'on mount',
    )
    const boxes = await page.locator('.host .sortable-list-item').evaluateAll((nodes) =>
      (nodes as unknown as { getBoundingClientRect(): { x: number; y: number } }[]).map((el) => {
        const box = el.getBoundingClientRect()
        return [Math.round(box.x), Math.round(box.y)]
      }),
    )
    if (new Set(boxes.map(([, y]) => y)).size !== 1 || boxes[1][0] <= boxes[0][0])
      throw new Error(`the Items are not in a row: ${JSON.stringify(boxes)}`)
    await sortableHandle(page, 'Draft').focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await sortableOrderIs(page, ['Review', 'Draft', 'Approve', 'Publish'], 'ArrowRight')
    await sortableStatusIs(page, 'Draft dropped, position 2 of 4', 'ArrowRight')
    return 'the Items in one row, ArrowRight moves one place'
  },
  async SortableListGrid(page) {
    const apps = ['Photos', 'Music', 'Maps', 'Notes', 'Mail', 'Clock']
    await sortableOrderIs(page, apps, 'on mount')
    await attributeIs(
      page.locator('.host .sortable-list-list'),
      'data-orientation',
      'grid',
      'on mount',
    )
    const rows = await page
      .locator('.host .sortable-list-item')
      .evaluateAll((nodes) =>
        (nodes as unknown as { getBoundingClientRect(): { y: number } }[]).map((el) =>
          Math.round(el.getBoundingClientRect().y),
        ),
      )
    if (new Set(rows).size !== 2 || rows[0] !== rows[2] || rows[2] === rows[3])
      throw new Error(`the Items are not in two rows of three: ${JSON.stringify(rows)}`)
    // ArrowDown moves a row (three places), ArrowRight a place.
    await sortableHandle(page, 'Photos').focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await sortableOrderIs(page, ['Music', 'Maps', 'Notes', 'Photos', 'Mail', 'Clock'], 'ArrowDown')
    await sortableStatusIs(page, 'Photos dropped, position 4 of 6', 'ArrowDown')
    return 'six tiles in two rows of three; ArrowDown moves a tile a row, dropped with Enter and announced'
  },
  async SortableListMoveButtons(page) {
    const drinks = ['Espresso', 'Americano', 'Flat white', 'Cortado']
    await sortableOrderIs(page, drinks, 'on mount')
    if (await page.locator('.host [aria-label^="Reorder"]').count())
      throw new Error('the list has a Handle')
    for (const drink of drinks) {
      await sortableMoveButton(page, `Move ${drink} up`).waitFor({ timeout: 3000 })
      await sortableMoveButton(page, `Move ${drink} down`).waitFor({ timeout: 3000 })
    }
    await attributeIs(
      sortableMoveButton(page, 'Move Espresso up'),
      'aria-disabled',
      'true',
      'on mount',
    )
    await attributeIs(
      sortableMoveButton(page, 'Move Cortado down'),
      'aria-disabled',
      'true',
      'on mount',
    )
    await attributeIs(
      sortableMoveButton(page, 'Move Espresso down'),
      'aria-disabled',
      null,
      'on mount',
    )
    await sortableMoveButton(page, 'Move Espresso down').click()
    await sortableOrderIs(
      page,
      ['Americano', 'Espresso', 'Flat white', 'Cortado'],
      'a click on down',
    )
    await sortableStatusIs(page, 'Espresso moved to position 2 of 4', 'a click on down')
    await sortableFocusIs(page, 'Move Espresso down', 'a click on down')
    await page.keyboard.press('Enter')
    await sortableOrderIs(page, ['Americano', 'Flat white', 'Espresso', 'Cortado'], 'Enter on down')
    await sortableStatusIs(page, 'Espresso moved to position 3 of 4', 'Enter on down')
    await sortableMoveButton(page, 'Move Americano up').click({ force: true })
    await page.waitForTimeout(150)
    await sortableOrderIs(page, ['Americano', 'Flat white', 'Espresso', 'Cortado'], 'up at the top')
    await sortableMoveButton(page, 'Move Cortado up').click()
    await sortableOrderIs(page, ['Americano', 'Flat white', 'Cortado', 'Espresso'], 'a click on up')
    return 'no Handle; MoveButtons named Move {name} up and down, aria-disabled at the ends; a click and Enter move the item at once, announce it and keep focus on the pressed button, a press at the end changes nothing'
  },
  async SortableListLocked(page) {
    const sections = ['Cover', 'Introduction', 'Method', 'Results', 'Appendix']
    await sortableOrderIs(page, sections, 'on mount')
    await attributeIs(sortableHandle(page, 'Cover'), 'aria-disabled', 'true', 'on mount')
    await attributeIs(sortableHandle(page, 'Appendix'), 'aria-disabled', 'true', 'on mount')
    await attributeIs(sortableHandle(page, 'Method'), 'aria-disabled', null, 'on mount')
    // The places 0 and 4 are refused: ArrowUp stays, five ArrowDown stop at the last allowed place.
    await sortableHandle(page, 'Introduction').focus()
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Enter')
    await sortableOrderIs(page, sections, 'ArrowUp to the Cover place')
    await page.keyboard.press('Space')
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await sortableOrderIs(
      page,
      ['Cover', 'Method', 'Results', 'Introduction', 'Appendix'],
      'five ArrowDown',
    )
    await page.keyboard.press('Space')
    await page.keyboard.press('Home')
    await page.keyboard.press('Enter')
    await sortableOrderIs(page, sections, 'Home goes to the first allowed place')
    return 'the handles of Cover and Appendix are aria-disabled and pick nothing up; Introduction cannot take the place of Cover, ArrowDown stops before Appendix and Home goes to place 2'
  },
  async SortableListControlled(page) {
    const steps = ['Ship it', 'Write tests', 'Review docs', 'Tag the release']
    const value = page.locator('.host .sortable-list-value')
    const change = page.locator('.host .sortable-list-change')
    await textIs(value, `Order: ${steps.join(', ')}`, 'on mount')
    await textIs(change, 'Last change: none yet', 'on mount')
    await sortableMoveButton(page, 'Move Ship it down').click()
    await sortableOrderIs(page, [steps[1], steps[0], steps[2], steps[3]], 'Move Ship it down')
    await textIs(
      value,
      'Order: Write tests, Ship it, Review docs, Tag the release',
      'Move Ship it down',
    )
    await textIs(change, 'Last change: Ship it from 1 to 2 by trigger-press', 'Move Ship it down')
    await sortableHandle(page, 'Review docs').focus()
    await page.keyboard.press('Alt+ArrowUp')
    await textIs(change, 'Last change: Review docs from 3 to 2 by keyboard', 'Alt+ArrowUp')
    await textIs(value, 'Order: Write tests, Review docs, Ship it, Tag the release', 'Alt+ArrowUp')
    await page.locator('.host .sortable-list-reset').click()
    await sortableOrderIs(page, steps, 'Reset')
    await textIs(value, `Order: ${steps.join(', ')}`, 'Reset')
    await textIs(change, 'Last change: reset by the app', 'Reset')
    return 'the order held by the app; a MoveButton reports Ship it from 1 to 2 by trigger-press, Alt+ArrowUp reports Review docs from 3 to 2 by keyboard, Reset from outside restores the order'
  },
  async SortableListForm(page) {
    const criteria = ['Speed', 'Price', 'Quality', 'Support']
    const list = page.locator('.host .sortable-list-list')
    const names = await textsOf(page, await list.getAttribute('aria-labelledby'))
    if (names[0] !== 'Rank what matters most')
      throw new Error(`the List is named ${names.join(' + ') || 'nothing'}`)
    const entries = () =>
      page
        .locator('.host .sortable-list input[type=hidden][name]')
        .evaluateAll((nodes) =>
          (nodes as unknown as TransferNode[]).map(
            (el) => `${el.getAttribute('name')}=${el.getAttribute('value')}`,
          ),
        )
    await until(
      page,
      entries,
      sortableFormEntries(criteria),
      (got) => `on mount: the entries are ${got}`,
    )
    const output = page.locator('.host .output')
    const submit = page.locator('.host button[type=submit]')
    await submit.click()
    await textIs(output, sortableFormEntries(criteria).join('&'), 'Save')
    await sortableHandle(page, 'Support').focus()
    await page.keyboard.press('Alt+ArrowUp')
    await page.keyboard.press('Alt+ArrowUp')
    const moved = ['Speed', 'Support', 'Price', 'Quality']
    await sortableOrderIs(page, moved, 'two Alt+ArrowUp')
    await until(
      page,
      entries,
      sortableFormEntries(moved),
      (got) => `two Alt+ArrowUp: the entries are ${got}`,
    )
    await submit.click()
    await textIs(output, sortableFormEntries(moved).join('&'), 'Save after the moves')
    await page.locator('.host button[type=reset]').click()
    await until(
      page,
      () => output.count(),
      0,
      () => 'Reset: the output stayed',
    )
    await sortableOrderIs(page, criteria, 'Reset')
    await until(
      page,
      entries,
      sortableFormEntries(criteria),
      (got) => `Reset: the entries are ${got}`,
    )
    await submit.click()
    await textIs(output, sortableFormEntries(criteria).join('&'), 'Save after Reset')
    return 'named by the Field label; Save submits priorities once per item in the shown order, two Alt+ArrowUp put Support second and the entries follow, Reset brings the first order back'
  },
  async JsonTreeView(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    await attributeIs(tree, 'aria-label', 'Profile', 'on mount')
    await jsonKeysAre(
      page,
      [
        'id',
        'name',
        'active',
        'roles',
        '0',
        '1',
        'address',
        'city',
        'country',
        'geo',
        'lat',
        'lng',
        'manager',
      ],
      'on mount',
    )
    await attributeIs(jsonItem(page, 'name'), 'data-type', 'string', 'on mount')
    await attributeIs(jsonItem(page, 'roles'), 'aria-expanded', 'true', 'on mount')
    await attributeIs(jsonItem(page, 'lat'), 'aria-level', '3', 'on mount')
    const text = await jsonValueText(page, 'name')
    if (text !== '"Ada Lovelace"') throw new Error(`the name reads ${text}`)
    const colors = new Set([
      await jsonValueColor(page, 'name'),
      await jsonValueColor(page, 'id'),
      await jsonValueColor(page, 'active'),
      await jsonValueColor(page, 'manager'),
    ])
    if (colors.size !== 4) throw new Error(`the types share colours: ${[...colors].join(' | ')}`)
    await jsonRow(page, 'id').click()
    await jsonFocusIs(page, 'id', 'a click on id')
    await page.keyboard.press('ArrowDown')
    await jsonFocusIs(page, 'name', 'ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await jsonFocusIs(page, 'roles', 'two ArrowDown')
    await page.keyboard.press('ArrowLeft')
    await attributeIs(jsonItem(page, 'roles'), 'aria-expanded', 'false', 'ArrowLeft on roles')
    await jsonKeysAre(
      page,
      [
        'id',
        'name',
        'active',
        'roles',
        'address',
        'city',
        'country',
        'geo',
        'lat',
        'lng',
        'manager',
      ],
      'roles closed',
    )
    await page.keyboard.press('ArrowRight')
    await attributeIs(jsonItem(page, 'roles'), 'aria-expanded', 'true', 'ArrowRight on roles')
    await until(
      page,
      async () => (await jsonKeys(page)).includes('0'),
      true,
      () => 'ArrowRight on roles did not show its members',
    )
    await page.keyboard.press('End')
    await jsonFocusIs(page, 'manager', 'End')
    await jsonRow(page, 'name').click()
    await stubPageClipboard(page, false)
    await page.keyboard.press('ControlOrMeta+C')
    await copiedTextsAre(page, ['Ada Lovelace'], 'ControlOrMeta+C on name')
    await textIs(page.locator('.host [role=status]'), 'Copied', 'ControlOrMeta+C on name')
    return 'the containers two levels deep are open; each type has its own colour from data-type; the arrows, ArrowLeft, ArrowRight and End move and open; Ctrl or Cmd with C copies the string raw and says Copied'
  },
  async JsonTreeViewToolbar(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    const button = (name: string) =>
      page.locator('.host').getByRole('button', { name, exact: true })
    const collapsed = ['id', 'customer', 'address', 'items', 'paid', 'note']
    await jsonKeysAre(
      page,
      [
        'id',
        'customer',
        'name',
        'email',
        'address',
        'city',
        'geo',
        'items',
        '0',
        '1',
        '2',
        'paid',
        'note',
      ],
      'on mount',
    )
    await textIs(jsonReadout(page), 'Path: focus a row', 'on mount')
    await button('Collapse all').click()
    await jsonKeysAre(page, collapsed, 'Collapse all')
    await button('Expand all').click()
    await until(
      page,
      async () => (await jsonKeys(page)).includes('lng'),
      true,
      () => 'Expand all did not open geo',
    )
    await jsonRow(page, 'city').click()
    await textIs(jsonReadout(page), "Path: $['address']['city']", 'a click on city')
    await stubPageClipboard(page, false)
    await button('Copy path').click()
    await copiedTextsAre(page, ["$['address']['city']"], 'Copy path')
    await button('Copy value').click()
    await copiedTextsAre(page, ["$['address']['city']", 'London'], 'Copy value')
    await textIs(jsonReadout(page), "Path: $['address']['city']", 'after focus moved to a button')
    return 'Collapse all closes every container, Expand all opens them down to lng; the focused node gives the path $[address][city], and Copy path and Copy value write it and London while the path stays after focus moves to a button'
  },
  async JsonTreeViewSearch(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    const input = page.locator('.host input[type=search]')
    await textIs(jsonReadout(page), 'Type to search', 'on mount')
    await input.fill('lon')
    await jsonKeysAre(page, ['address', 'city'], 'lon')
    await textIs(jsonReadout(page), '1 match', 'lon')
    const marked = await page.locator('.host .json-tree mark').allTextContents()
    if (marked.join() !== 'Lon') throw new Error(`the marks read ${marked.join()}`)
    await attributeIs(tree, 'data-filtering', '', 'lon')
    await attributeIs(jsonItem(page, 'city'), 'data-match', '', 'lon')
    await attributeIs(jsonItem(page, 'address'), 'data-match', null, 'lon')
    await input.fill('zzz')
    await textIs(jsonReadout(page), '0 matches', 'zzz')
    await attributeIs(tree, 'data-empty', '', 'zzz')
    await jsonKeysAre(page, [], 'zzz')
    await input.fill('ci')
    await jsonKeysAre(page, ['address', 'city'], 'ci')
    await textIs(jsonReadout(page), '1 match', 'ci')
    await attributeIs(tree, 'data-empty', null, 'ci')
    const keyMarks = await page.locator('.host .json-tree-key mark').allTextContents()
    if (keyMarks.join() !== 'ci') throw new Error(`the key marks read ${keyMarks.join()}`)
    await input.fill('')
    await attributeIs(tree, 'data-filtering', null, 'cleared')
    await textIs(jsonReadout(page), 'Type to search', 'cleared')
    await jsonKeysAre(
      page,
      [
        'id',
        'customer',
        'name',
        'email',
        'address',
        'city',
        'geo',
        'items',
        '0',
        '1',
        '2',
        'paid',
        'note',
      ],
      'cleared',
    )
    return 'a query keeps the matches with their ancestors, marks Lon in the value and ci in the key, counts one match after the pause; a query with no match counts 0 and the tree says so; clearing brings every item back'
  },
  async JsonTreeViewControlled(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    const button = (name: string) =>
      page.locator('.host').getByRole('button', { name, exact: true })
    await textIs(jsonReadout(page), 'Open: /customer', 'on mount')
    await jsonKeysAre(
      page,
      ['id', 'customer', 'name', 'email', 'address', 'items', 'paid', 'note'],
      'on mount',
    )
    await button('Show the address').click()
    await textIs(jsonReadout(page), 'Open: /address, /address/geo', 'Show the address')
    await until(
      page,
      async () => (await jsonKeys(page)).includes('lng'),
      true,
      () => 'Show the address did not open geo',
    )
    await jsonRow(page, 'customer').click()
    await until(
      page,
      async () => (await jsonReadout(page).textContent())?.includes('/customer') ?? false,
      true,
      () => 'a click on customer did not reach the app',
    )
    await button('Collapse all').click()
    await textIs(jsonReadout(page), 'Open: nothing', 'Collapse all')
    await jsonKeysAre(page, ['id', 'customer', 'address', 'items', 'paid', 'note'], 'Collapse all')
    await button('Reset').click()
    await textIs(jsonReadout(page), 'Open: /customer', 'Reset')
    return 'the open ids are the app’s: Show the address opens address and geo, a click on customer reports it back, Collapse all and Reset set the list'
  },
  async JsonTreeViewLarge(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    const ranges = Array.from({ length: 13 }, (_, index) =>
      index === 12 ? '[1200…1249]' : `[${index * 100}…${index * 100 + 99}]`,
    )
    await jsonKeysAre(page, ['total', 'items', ...ranges], 'on mount')
    await textIs(jsonRow(page, '\\[0…99\\]').locator('.json-tree-count'), '100 items', 'on mount')
    await jsonRow(page, '\\[0…99\\]').click()
    await until(
      page,
      async () => (await jsonKeys(page)).length,
      2 + 13 + 100,
      (got) => `opening [0…99]: ${got} items`,
    )
    const keys = await jsonKeys(page)
    if (keys[3] !== '0' || keys[102] !== '99')
      throw new Error(`the range holds ${keys[3]} to ${keys[102]}`)
    await attributeIs(jsonItem(page, '0'), 'aria-level', '3', 'opening [0…99]')
    return '1,250 records show as 13 ranges of up to 100; opening [0…99] shows items 0 to 99 one level in'
  },
  async JsonTreeViewVirtualized(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    await until(
      page,
      async () => {
        const rendered = await tree.locator('[role=treeitem]').count()
        return rendered > 5 && rendered < 100
      },
      true,
      () => `${'the rows are not windowed'}`,
    )
    const rendered = await tree.locator('[role=treeitem]').count()
    await jsonItem(page, 'users').focus()
    await jsonFocusIs(page, 'users', 'focus on users')
    await page.keyboard.press('ArrowDown')
    await jsonFocusIs(page, '0', 'ArrowDown')
    await page.keyboard.press('Home')
    await jsonFocusIs(page, 'users', 'Home')
    return `${rendered} of 5,001 rows rendered; Home returns to users`
  },
  async InfiniteScroll(page) {
    const feed = page.locator('.host [role=feed]')
    await feed.waitFor({ timeout: 3000 })
    await attributeIs(feed, 'aria-label', 'Posts', 'on mount')
    await infiniteCountIs(page, 10, 'on mount')
    await attributeIs(infiniteArticles(page).first(), 'tabindex', '0', 'on mount')
    await attributeIs(infiniteArticles(page).nth(1), 'tabindex', '-1', 'on mount')
    await attributeIs(infiniteArticles(page).nth(9), 'aria-posinset', '10', 'on mount')
    await page.waitForTimeout(700)
    await infiniteCountIs(page, 10, 'before the reader nears the end')
    await infiniteToBottom(page)
    await attributeIs(feed, 'aria-busy', 'true', 'while the second page loads')
    await page
      .locator('.host .infinite-scroll-status', { hasText: 'Loading more posts' })
      .waitFor({ timeout: 3000 })
    await infiniteCountIs(page, 20, 'the second page')
    await attributeIs(feed, 'aria-busy', null, 'after the second page')
    await textIs(page.locator('.host .muted'), '20 posts loaded', 'after the second page')
    await infiniteLoadTo(page, [30], 'the third page')
    return 'ten posts to start with, one Tab stop, no load until the end is near, then ten more with aria-busy while loading'
  },
  async InfiniteScrollManual(page) {
    const feed = page.locator('.host [role=feed]')
    await feed.waitFor({ timeout: 3000 })
    const trigger = page.locator('.host .infinite-scroll-trigger')
    await infiniteCountIs(page, 5, 'on mount')
    await textIs(trigger, 'Load more', 'on mount')
    await infiniteToBottom(page)
    await page.waitForTimeout(800)
    await infiniteCountIs(page, 5, 'scrolled to the end in manual mode')
    await trigger.click()
    await page
      .locator('.host .infinite-scroll-status', { hasText: 'The posts could not be loaded.' })
      .waitFor({ timeout: 3000 })
    await infiniteCountIs(page, 5, 'after the failed load')
    await textIs(trigger, 'Try again', 'after the failed load')
    await attributeIs(feed, 'aria-busy', null, 'after the failed load')
    await infiniteStatusHas(page, 'Could not load more items', 'after the failed load')
    await page.waitForTimeout(800)
    await infiniteCountIs(page, 5, 'an error loads nothing by itself')
    await trigger.click()
    await infiniteCountIs(page, 10, 'Try again')
    await textIs(trigger, 'Load more', 'after Try again')
    await infiniteFocusIs(page, 'Post 6', 'after Try again focus is on the first new post')
    await trigger.click()
    await infiniteCountIs(page, 15, 'the third page')
    await trigger.click()
    await infiniteCountIs(page, 20, 'the last page')
    await page
      .locator('.host .infinite-scroll-status', { hasText: 'No more posts.' })
      .waitFor({ timeout: 3000 })
    await until(
      page,
      () => trigger.count(),
      0,
      (got) => `the Trigger remains (${got}) at the end`,
    )
    return 'manual mode loads nothing on scroll; the second page fails once, Error shows with Try again and the status says so, Try again loads it and focus moves to the first new post, End replaces the button after 20 posts'
  },
  async InfiniteScrollStart(page) {
    const feed = page.locator('.host [role=feed]')
    await feed.waitFor({ timeout: 3000 })
    await attributeIs(feed, 'aria-label', 'Messages', 'on mount')
    await infiniteCountIs(page, 10, 'on mount')
    await until(
      page,
      () =>
        infiniteScroller(page).evaluate((node) => {
          const box = node as unknown as InfiniteNode
          return box.scrollTop + box.clientHeight >= box.scrollHeight - 2
        }),
      true,
      () => 'the conversation does not open at its newest message',
    )
    await page.waitForTimeout(800)
    await infiniteCountIs(page, 10, 'at the bottom nothing older loads')
    const anchor = page.locator('.host .infinite-scroll-article', { hasText: '#31' })
    await infiniteToTop(page)
    const before = await anchor.evaluate(
      (node) => (node as unknown as InfiniteNode).getBoundingClientRect().top,
    )
    await infiniteCountIs(page, 20, 'older messages at the top')
    await until(
      page,
      async () => {
        const after = await anchor.evaluate(
          (node) => (node as unknown as InfiniteNode).getBoundingClientRect().top,
        )
        return Math.abs(after - before) <= 2
      },
      true,
      () => 'the message that was in view moved when older ones were added',
    )
    await textIs(page.locator('.host .muted'), '20 of 40 messages loaded', 'after one page')
    await infiniteToTop(page)
    await infiniteCountIs(page, 30, 'the second older page')
    await infiniteToTop(page)
    await infiniteCountIs(page, 40, 'the third older page')
    await page
      .locator('.host .infinite-scroll-status', {
        hasText: 'This is the start of the conversation.',
      })
      .waitFor({ timeout: 3000 })
    await attributeIs(infiniteArticles(page).first(), 'aria-posinset', '1', 'at the start')
    return 'opens at the newest message; reaching the top loads ten older ones above and the message in view stays where it was; after 40, End says it is the start'
  },
  async InfiniteScrollVirtualized(page) {
    const feed = page.locator('.host [role=feed]')
    // The Virtualizer's root is 0 tall and its margin collapses through the Feed, so the Feed has no box.
    await feed.waitFor({ state: 'attached', timeout: 3000 })
    await textIs(page.locator('.host .muted'), '50 of 10,000 posts loaded', 'on mount')
    const windowed = async () => {
      const rendered = await infiniteArticles(page).count()
      return rendered > 3 && rendered < 30
    }
    await until(page, windowed, true, () => 'the posts are not windowed on mount')
    await attributeIs(
      infiniteArticles(page).first(),
      'aria-setsize',
      '10000',
      'every article reports the total',
    )
    await infiniteToBottom(page)
    await textIs(page.locator('.host .muted'), '100 of 10,000 posts loaded', 'after the bottom')
    await until(page, windowed, true, () => 'the posts are not windowed after a load')
    return '50 of 10,000 posts to start with with only the rows in view in the page; the bottom loads 50 more; every article says it is one of 10,000'
  },
  async InfiniteScrollEnd(page) {
    const feed = page.locator('.host [role=feed]')
    await feed.waitFor({ timeout: 3000 })
    await attributeIs(infiniteArticles(page).first(), 'aria-setsize', '25', 'on mount')
    await infiniteCountIs(page, 10, 'five posts do not fill the box, so a second page loads')
    await infiniteLoadTo(page, [15, 20, 25], 'pages')
    await page
      .locator('.host .infinite-scroll-status', { hasText: 'You have seen all 25 posts.' })
      .waitFor({ timeout: 3000 })
    await infiniteStatusHas(page, 'No more items', 'the end is announced')
    await infiniteToBottom(page)
    await page.waitForTimeout(800)
    await infiniteCountIs(page, 25, 'nothing loads past the end')
    await textIs(page.locator('.host .muted'), '25 of 25 posts loaded', 'at the end')
    return 'five posts that do not fill the box load a second page by themselves, then three more pages by scrolling; every article one of 25 from the start; after the fifth, End replaces Loading, the status says no more items and nothing loads past it'
  },
  async OverflowList(page) {
    const teams = [
      'Design',
      'Engineering',
      'Marketing',
      'Sales',
      'Support',
      'Legal',
      'Finance',
      'People',
    ]
    await page.locator('.host .overflow-list').waitFor({ timeout: 3000 })
    await overflowResize(page, 2000)
    const wide = await overflowSettled(page)
    const narrow = await overflowNarrow(page, 220, 'a narrow frame')
    if (narrow.shown.length >= wide.shown.length)
      throw new Error(`${narrow.shown.length} Items at 220px, ${wide.shown.length} when wide`)
    if (narrow.shown.concat(narrow.hidden).join() !== teams.join())
      throw new Error('the shown and the hidden Items are not the eight teams in order')
    await attributeIs(
      page.locator('.host .overflow-list'),
      'data-overflowing',
      '',
      'while Items are hidden',
    )
    await attributeIs(
      overflowIndicator(page),
      'data-hidden-count',
      String(narrow.hidden.length),
      'the Indicator',
    )
    await textIs(
      page.locator('.host .muted'),
      `Hidden: ${narrow.hidden.join(', ')}`,
      'the callback',
    )
    await overflowOpenMenu(page, narrow.hidden, 'the menu')
    await overflowCloseMenu(page)
    return `${wide.shown.length} of 8 tags fit wide; at 220px ${narrow.shown.length} show and the Indicator counts ${narrow.hidden.length}, the menu lists them in order and the text under the row follows onHiddenItemsChange`
  },
  async OverflowListStart(page) {
    const trail = ['Home', 'Docs', 'Components', 'Navigation', 'Overflow List', 'Examples']
    await page.locator('.host .overflow-list').waitFor({ timeout: 3000 })
    const narrow = await overflowNarrow(page, 240, 'a narrow frame')
    if (narrow.shown[0] !== 'Home' || narrow.shown[narrow.shown.length - 1] !== 'Examples')
      throw new Error(`the pinned crumbs are not both shown: ${narrow.shown.join(', ')}`)
    const from = trail.slice(1, 1 + narrow.hidden.length)
    if (narrow.hidden.join() !== from.join())
      throw new Error(
        `hidden ${narrow.hidden.join(', ')}, expected the crumbs nearest the start: ${from.join(', ')}`,
      )
    const trigger = overflowIndicator(page).locator('button')
    await attributeIs(trigger, 'aria-label', 'More items', 'the trigger')
    await overflowOpenMenu(page, narrow.hidden, 'the menu')
    await overflowCloseMenu(page)
    await overflowResize(page, 2000)
    await until(
      page,
      async () => (await overflowSplit(page)).hidden.length,
      0,
      (got) => `${got} crumbs stay hidden when the frame is wide`,
    )
    return `at 240px ${narrow.shown.join(' / ')} show with Home and Examples pinned; ${narrow.hidden.join(', ')} hide from the start and the ellipsis menu lists them; wide, none hide`
  },
  async OverflowListPriority(page) {
    const order = ['Trash', 'Spam', 'Archive', 'Drafts', 'Sent', 'Starred', 'Inbox']
    await page.locator('.host .overflow-list').waitFor({ timeout: 3000 })
    const narrow = await overflowNarrow(page, 260, 'a narrow frame')
    const want = order.slice(0, narrow.hidden.length)
    if (!want.every((name) => narrow.hidden.includes(name)))
      throw new Error(
        `hidden ${narrow.hidden.join(', ')}, expected the lowest priorities first: ${want.join(', ')}`,
      )
    if (!narrow.shown.includes('Inbox')) throw new Error('Inbox, the highest priority, is hidden')
    await overflowResize(page, 120)
    await until(
      page,
      async () => (await overflowSplit(page)).hidden.length >= narrow.hidden.length,
      true,
      () => 'a narrower frame hides fewer Items',
    )
    const tight = await overflowSettled(page)
    const tightWant = order.slice(0, tight.hidden.length)
    if (!tightWant.every((name) => tight.hidden.includes(name)))
      throw new Error(
        `at 120px hidden ${tight.hidden.join(', ')}, expected ${tightWant.join(', ')}`,
      )
    return `at 260px ${narrow.hidden.join(', ')} hide first and Inbox stays; at 120px ${tight.hidden.length} hide, always the lowest priorities`
  },
  async OverflowListMax(page) {
    await page.locator('.host .overflow-list').waitFor({ timeout: 3000 })
    await until(
      page,
      async () => (await overflowSplit(page)).shown.length,
      3,
      (got) => `${got} Items shown, expected the cap of 3`,
    )
    await textIs(page.locator('.host .muted'), 'Showing at most 3 of 7 photos.', 'the cap')
    await page.getByRole('button', { name: 'Show more' }).click()
    await until(
      page,
      async () => (await overflowSplit(page)).shown.length,
      4,
      (got) => `${got} Items shown after Show more, expected 4`,
    )
    await page.getByRole('button', { name: 'Show fewer' }).click()
    await page.getByRole('button', { name: 'Show fewer' }).click()
    await until(
      page,
      async () => (await overflowSplit(page)).shown.length,
      2,
      (got) => `${got} Items shown after Show fewer, expected 2`,
    )
    const split = await overflowSettled(page)
    await overflowOpenMenu(page, split.hidden, 'the menu')
    await overflowCloseMenu(page)
    return `the row shows 3 of 7 photos however wide it is; Show more raises the cap to 4 and Show fewer lowers it to 2, and the menu lists the ${split.hidden.length} hidden`
  },
  async OverflowListToolbar(page) {
    const bar = page.locator('.host [role=toolbar]')
    await bar.waitFor({ timeout: 3000 })
    const narrow = await overflowNarrow(page, 240, 'a narrow toolbar')
    const stops = await bar.evaluate(
      (node) =>
        Array.from(
          (
            node as unknown as {
              querySelectorAll(s: string): ArrayLike<{ closest(s: string): unknown }>
            }
          ).querySelectorAll('[tabindex="0"]'),
        ).filter((el) => !el.closest('[hidden]')).length,
    )
    if (stops !== 1) throw new Error(`${stops} tab stops in the toolbar, expected 1`)
    await bar
      .getByRole('button', { name: `${narrow.hidden.length} more items`, exact: true })
      .focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('[role=menu]', { timeout: 3000 })
    await until(
      page,
      () => overflowMenuItems(page),
      narrow.hidden,
      (got) => `the menu lists ${got.join(', ')}, expected ${narrow.hidden.join(', ')}`,
    )
    await page.locator('[role=menuitem]', { hasText: narrow.hidden[0] }).click()
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    await textIs(
      page.locator('.host .muted'),
      `Last pressed: ${narrow.hidden[0]}`,
      'after the menu item',
    )
    await bar.getByRole('button', { name: narrow.shown[0], exact: true }).click()
    await textIs(page.locator('.host .muted'), `Last pressed: ${narrow.shown[0]}`, 'after a button')
    return `at 240px ${narrow.shown.length} buttons show with one tab stop; Enter on the trigger opens the menu of the other ${narrow.hidden.length} and choosing one is the last pressed`
  },
  async VisuallyHidden(page) {
    const names = ['Search', 'Settings', 'Delete']
    for (const name of names) {
      const button = page.locator('.host').getByRole('button', { name, exact: true })
      await button.waitFor({ timeout: 3000 })
      const size = await button.boundingBox()
      if (!size || Math.abs(size.width - 32) > 1.5 || Math.abs(size.height - 32) > 1.5)
        throw new Error(
          `${name}: the button is ${size?.width} by ${size?.height}, expected 32 by 32`,
        )
      await visuallyHiddenBox(
        button.locator(isHtml() ? 'hamur-visually-hidden' : 'span'),
        name,
        name,
      )
      const text = (await button.textContent())?.trim()
      if (text !== name) throw new Error(`${name}: the button's text is "${text}"`)
    }
    await page.locator('.host').getByRole('button', { name: 'Search', exact: true }).focus()
    await page.keyboard.press('Tab')
    const next = await page.evaluate(() => document.activeElement?.textContent?.trim())
    if (next !== 'Settings') throw new Error(`Tab from Search reached "${next}", expected Settings`)
    return 'three icon buttons are named Search, Settings and Delete by their hidden text; each hidden box is 1 by 1, clipped and absolute, the buttons are 32 by 32, and Tab moves from one button to the next, never to the text'
  },
  async VisuallyHiddenCaption(page) {
    const table = page
      .locator('.host')
      .getByRole('table', { name: 'Invoices, newest first', exact: true })
    await table.waitFor({ timeout: 3000 })
    await visuallyHiddenBox(table.locator('caption span'), 'Invoices, newest first', 'the caption')
    const gap = await table.evaluate((el) => {
      const head = el.querySelector('thead')!.getBoundingClientRect().top
      return head - el.getBoundingClientRect().top
    })
    if (gap > 1.5) throw new Error(`the caption takes ${gap}px above the header row`)
    const rows = await table.getByRole('row').count()
    if (rows !== 4) throw new Error(`${rows} rows, expected 4`)
    return `the table is named "Invoices, newest first" by a caption that takes no room: the header row starts ${gap}px from the top, and the ${rows} rows are in the tree`
  },
  async VisuallyHiddenLabel(page) {
    const input = page
      .locator('.host')
      .getByRole('searchbox', { name: 'Search invoices', exact: true })
    await input.waitFor({ timeout: 3000 })
    await visuallyHiddenBox(page.locator('.host label span'), 'Search invoices', 'the label')
    await input.focus()
    const focused = await input.evaluate((el) => el === document.activeElement)
    if (!focused) throw new Error('the input did not take focus')
    await page.keyboard.type('acme')
    const value = await input.inputValue()
    if (value !== 'acme') throw new Error(`the input holds "${value}", expected acme`)
    return 'the input is named "Search invoices" by a label whose only text is hidden; it takes focus and typing'
  },
  async SkipNavLink(page) {
    const link = page
      .locator('.host')
      .getByRole('link', { name: 'Skip to main content', exact: true })
    await link.waitFor({ state: 'attached', timeout: 3000 })
    await visuallyHiddenBox(link, 'Skip to main content', 'before focus')
    if ((await link.getAttribute('data-revealed')) !== null)
      throw new Error('the link has data-revealed before it has focus')
    const home = page.locator('.host nav').getByRole('link', { name: 'Home', exact: true })
    await home.focus()
    await page.keyboard.press('Shift+Tab')
    await skipNavRevealed(link, 'after Shift+Tab')
    const url = page.url()
    await page.keyboard.press('Enter')
    const target = await skipNavTarget(page, 'skip-demo-main')
    if (page.url() !== url) throw new Error(`the URL changed from ${url} to ${page.url()}`)
    return `Shift+Tab from Home shows the link (${target}); it sits on top at the corner, Enter puts the focus on #skip-demo-main with the URL unchanged`
  },
  async LiveAnnouncer(page) {
    const host = '.host'
    await page.locator(`${host} [role="status"][aria-live="polite"]`).waitFor({ state: 'attached' })
    await page.waitForTimeout(300)
    const markup = await page.evaluate(() => {
      const polite = document.querySelector('.host [role="status"]')!
      const container = polite.parentElement!
      return {
        regions: container.children.length,
        atomic: [...container.children].map((el) => el.getAttribute('aria-atomic')),
        live: [...container.children].map((el) => el.getAttribute('aria-live')),
        hidden: container.getBoundingClientRect().width <= 1.5,
      }
    })
    if (markup.regions !== 2 || markup.live.join() !== 'polite,assertive')
      throw new Error(`the part holds ${markup.regions} regions: ${markup.live.join()}`)
    if (markup.atomic.some((value) => value !== 'true')) throw new Error('a region is not atomic')
    if (!markup.hidden) throw new Error('the part is not visually hidden')
    await liveRegionEmpty(page, 'status', host, 'before any click')
    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    await liveRegionText(page, 'status', host, 'Item added')
    await liveRegionEmpty(page, 'alert', host, 'after the polite message')
    await page
      .waitForFunction(() => document.querySelectorAll('.host .la-list li').length === 1, null, {
        timeout: 3000,
      })
      .catch(async () => {
        const items = await page.locator('.host .la-list li').count()
        throw new Error(`the list holds ${items} items, expected 1`)
      })
    await page.getByRole('button', { name: 'Add with error', exact: true }).click()
    await liveRegionText(page, 'alert', host, 'Could not add item')
    const polite = (await page.locator('.host [role="status"]').textContent())?.trim()
    if (polite !== 'Item added')
      throw new Error(`the polite region holds "${polite}" after the assertive message`)
    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    await page.waitForFunction(
      () => document.querySelector('.host [role="status"]')?.textContent?.includes('\u2060'),
      null,
      { timeout: 3000 },
    )
    return 'a visually hidden part with a polite status and an assertive alert region, both atomic and empty at first; Add item writes "Item added" in the status region only, Add with error writes "Could not add item" in the alert region only, and a repeated message gets the U+2060 marker'
  },
  async LiveAnnouncerDialog(page) {
    const dialog = '.host dialog'
    await page.getByRole('button', { name: 'Open dialog', exact: true }).click()
    await page.waitForFunction(() => document.querySelector('.host dialog')?.hasAttribute('open'))
    const inside = await page.evaluate(
      () => !!document.querySelector('.host dialog [role="status"][aria-live="polite"]'),
    )
    if (!inside) throw new Error('the dialog holds no LiveAnnouncer region')
    await liveRegionEmpty(page, 'status', dialog, 'before Save draft')
    await page.getByRole('button', { name: 'Save draft', exact: true }).click()
    await liveRegionText(page, 'status', dialog, 'Draft saved')
    await liveRegionEmpty(page, 'alert', dialog, 'after the polite message')
    await page
      .waitForFunction(
        () => document.querySelector('.host .la-said')?.textContent?.trim() === 'Draft saved',
        null,
        { timeout: 3000 },
      )
      .catch(async () => {
        const shown = (await page.locator('.host .la-said').textContent())?.trim()
        throw new Error(`the visible log holds "${shown}"`)
      })
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('.host dialog')?.hasAttribute('open'))
    return 'a native dialog opened with showModal() holds its own part; Save draft writes "Draft saved" into the dialog\'s status region and nothing into its alert region'
  },
  async ColorMode(page) {
    const card = page.locator('.host .color-mode-card')
    const root = page.locator('html')
    const trigger = page.getByRole('button', { name: 'Color mode' })
    const choice = (name: string) => page.getByRole('menuitemradio', { name, exact: true })
    const menus = () => page.getByRole('menu').count()
    await fromSystem(page, 'color-mode-menu')
    await trigger.click()
    await attributeIs(choice('System'), 'aria-checked', 'true', 'on mount')
    await choice('Light').click()
    await attributeIs(card, 'data-mode', 'light', 'a press on Light')
    await attributeIs(root, 'data-color-mode', 'light', 'a press on Light')
    await until(page, menus, 0, (got) => `${got} menus stay open after a choice`)
    await page.reload()
    await attributeIs(card, 'data-mode', 'light', 'a reload')
    await trigger.focus()
    await page.keyboard.press('Enter')
    await attributeIs(choice('Light'), 'data-highlighted', '', 'Enter on the trigger')
    await page.keyboard.press('ArrowDown')
    await attributeIs(choice('Dark'), 'data-highlighted', '', 'ArrowDown')
    await attributeIs(card, 'data-mode', 'light', 'an arrow only moves')
    await page.keyboard.press('Enter')
    await attributeIs(card, 'data-mode', 'dark', 'Enter on Dark')
    await until(
      page,
      () => trigger.evaluate((el) => el === el.ownerDocument.activeElement),
      true,
      () => 'focus did not return to the trigger',
    )
    await trigger.click()
    await choice('System').click()
    await attributeIs(root, 'data-color-mode-preference', 'system', 'a press on System')
    await page.emulateMedia({ colorScheme: 'light' })
    await attributeIs(card, 'data-mode', 'light', 'the system turns light')
    await page.emulateMedia({ colorScheme: 'dark' })
    await attributeIs(card, 'data-mode', 'dark', 'the system turns dark')
    await forget(page, 'color-mode-menu')
    return 'System checked at first; a press on Light is kept over a reload; ArrowDown only moves and Enter applies Dark, closes and returns focus; System follows the emulated scheme'
  },
  async ColorModeSegment(page) {
    const card = page.locator('.host .color-mode-card')
    const radio = (name: string) => page.getByRole('radio', { name, exact: true })
    await fromSystem(page, 'color-mode-segment')
    await page.getByRole('radiogroup', { name: 'Color mode' }).waitFor({ timeout: 3000 })
    await attributeIs(radio('System'), 'aria-checked', 'true', 'on mount')
    await radio('System').focus()
    await page.keyboard.press('ArrowRight')
    await attributeIs(radio('Light'), 'aria-checked', 'true', 'ArrowRight from System')
    await attributeIs(card, 'data-mode', 'light', 'ArrowRight from System')
    await page.keyboard.press('ArrowRight')
    await attributeIs(card, 'data-mode', 'dark', 'a second ArrowRight')
    await radio('Light').click()
    await page.reload()
    await attributeIs(radio('Light'), 'aria-checked', 'true', 'a reload')
    await attributeIs(card, 'data-mode', 'light', 'a reload')
    await forget(page, 'color-mode-segment')
    return 'a radiogroup "Color mode" with System checked; each arrow checks and applies; Light is kept over a reload'
  },
  async ColorModeToggle(page) {
    const card = page.locator('.host .color-mode-card')
    const toggle = page.getByRole('button', { name: 'Dark mode' })
    await fromSystem(page, 'color-mode-toggle')
    await attributeIs(toggle, 'aria-pressed', 'true', 'a dark system')
    await toggle.click()
    await attributeIs(toggle, 'aria-pressed', 'false', 'a press')
    await attributeIs(card, 'data-mode', 'light', 'a press')
    await toggle.click()
    await attributeIs(toggle, 'aria-pressed', 'true', 'a second press')
    await page.emulateMedia({ colorScheme: 'light' })
    await page.reload()
    await attributeIs(toggle, 'aria-pressed', 'true', 'a light system and a reload')
    await forget(page, 'color-mode-toggle')
    return 'named "Dark mode", pressed under a dark system; a press stores light or dark, which outlasts a light system and a reload'
  },
  async Hotkeys(page) {
    const button = page.getByRole('button', { name: /^Save/ })
    await button.waitFor({ timeout: 3000 })
    const attribute = await button.getAttribute('aria-keyshortcuts')
    if (attribute !== 'Control+S' && attribute !== 'Meta+S')
      throw new Error(
        `the button has aria-keyshortcuts "${attribute}", expected Control+S or Meta+S`,
      )
    const hint = await button.locator('kbd').evaluate((kbd) => ({
      hidden: kbd.getAttribute('aria-hidden'),
      text: kbd.textContent,
    }))
    if (hint.hidden !== 'true') throw new Error('the shown shortcut is not aria-hidden')
    if (hint.text !== (attribute === 'Meta+S' ? '\u2318S' : 'Ctrl+S'))
      throw new Error(`the shown shortcut reads "${hint.text}" for ${attribute}`)
    const status = page.locator('.host .muted')
    const saved = async (want: string) =>
      page
        .waitForFunction(
          (text) => document.querySelector('.host .muted')?.textContent === text,
          want,
          { timeout: 3000 },
        )
        .catch(async () => {
          throw new Error(`the status reads "${await status.textContent()}", expected "${want}"`)
        })
    await saved('Saved 0 times')
    await page.keyboard.press(attribute === 'Meta+S' ? 'Meta+s' : 'Control+s')
    await saved('Saved 1 times')
    await button.click()
    await saved('Saved 2 times')
    return `${attribute} is written on the button and shown in an aria-hidden kbd; the shortcut from the page and a click each add one to the count`
  },
  async HotkeysSetting(page) {
    const status = page.locator('.host .muted')
    const checkbox = page.getByRole('checkbox', { name: 'Single-character shortcuts' })
    const field = page.getByLabel('Help shortcut')
    await checkbox.waitFor({ timeout: 3000 })
    const help = async (want: string) =>
      page
        .waitForFunction(
          (text) => document.querySelector('.host .muted')?.textContent === text,
          want,
          { timeout: 3000 },
        )
        .catch(async () => {
          throw new Error(`the status reads "${await status.textContent()}", expected "${want}"`)
        })
    const settle = async () => {
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    }
    await help('Help is closed')
    await page.keyboard.press('?')
    await help('Help is open')
    await page.keyboard.press('?')
    await help('Help is closed')
    await checkbox.uncheck()
    await settle()
    await page.keyboard.press('?')
    await page.waitForTimeout(150)
    await help('Help is closed')
    await checkbox.check()
    await settle()
    await field.fill('h')
    await settle()
    await page.keyboard.press('?')
    await page.waitForTimeout(150)
    await help('Help is closed')
    await page.keyboard.press('h')
    await help('Help is open')
    await field.fill('')
    await page
      .locator('.host .error')
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('an empty shortcut shows no error')
      })
    return 'the ? shortcut toggles the help; with the setting off it does nothing; remapped to h the old key stops and the new one works; an invalid key shows an error'
  },
  async Presence(page) {
    const button = page.getByRole('button', { name: /panel$/ })
    const panel = page.locator('.host .presence-panel')
    await button.waitFor({ timeout: 3000 })
    // The html Presence is the author's element: absent, it stays in the page, hidden and empty.
    if (
      await (
        isHtml()
          ? page.locator('.host .presence-panel:not([hidden]), .host .presence-panel > *')
          : panel
      ).count()
    )
      throw new Error('the panel is in the document before it is shown')
    await button.click()
    await panel.waitFor({ timeout: 3000 })
    await page
      .waitForFunction(
        () => {
          const el = document.querySelector('.host .presence-panel')
          return (
            !!el &&
            el.hasAttribute('data-open') &&
            !el.hasAttribute('data-starting-style') &&
            !el.hasAttribute('inert')
          )
        },
        undefined,
        { timeout: 3000 },
      )
      .catch(() => {
        throw new Error('the shown panel does not settle on data-open with no starting style')
      })
    await button.click()
    await page
      .waitForFunction(
        () => {
          const el = document.querySelector('.host .presence-panel')
          return (
            !!el &&
            el.hasAttribute('data-closed') &&
            el.hasAttribute('data-ending-style') &&
            el.hasAttribute('inert')
          )
        },
        undefined,
        { timeout: 3000 },
      )
      .catch(() => {
        throw new Error('the leaving panel has no data-ending-style and inert')
      })
    await panel.waitFor({ state: isHtml() ? 'hidden' : 'detached', timeout: 3000 })
    await button.click()
    await panel.waitFor({ timeout: 3000 })
    return 'the panel is absent at first; showing it writes data-open and drops data-starting-style; hiding it writes data-closed, data-ending-style and inert, then removes it; it can be shown again'
  },
  async PresenceKeepMounted(page) {
    const button = page.getByRole('button', { name: /panel$/ })
    const panel = page.locator('.host .presence-panel')
    const status = page.locator('.host .muted')
    await button.waitFor({ timeout: 3000 })
    if ((await panel.count()) !== 1 || !(await panel.evaluate((el) => el.hidden)))
      throw new Error('the panel is not in the document, hidden, at first')
    if ((await status.textContent()) !== 'No change yet')
      throw new Error(`the status reads "${await status.textContent()}" before any change`)
    await button.click()
    await page
      .waitForFunction(
        () => document.querySelector('.host .muted')?.textContent === 'Shown, animation finished',
        undefined,
        { timeout: 3000 },
      )
      .catch(async () => {
        throw new Error(`after showing, the status reads "${await status.textContent()}"`)
      })
    if (await panel.evaluate((el) => el.hidden)) throw new Error('the shown panel is hidden')
    await button.click()
    await page
      .waitForFunction(
        () => document.querySelector('.host .muted')?.textContent === 'Hidden, animation finished',
        undefined,
        { timeout: 3000 },
      )
      .catch(async () => {
        throw new Error(`after hiding, the status reads "${await status.textContent()}"`)
      })
    const left = await panel.evaluate((el) => ({
      hidden: el.hidden,
      inert: el.hasAttribute('inert'),
      ending: el.hasAttribute('data-ending-style'),
    }))
    if (!left.hidden || left.inert || left.ending)
      throw new Error(`the hidden panel is ${JSON.stringify(left)}`)
    return 'the panel starts hidden in the document; showing it reports "Shown", hiding it hides it with hidden (no inert, no ending style) and reports "Hidden"'
  },
  async SkipNavLinkSticky(page) {
    const link = page
      .locator('.host')
      .getByRole('link', { name: 'Skip to main content', exact: true })
    await link.waitFor({ state: 'attached', timeout: 3000 })
    const home = page.locator('.host nav').getByRole('link', { name: 'Home', exact: true })
    await home.focus()
    await page.keyboard.press('Shift+Tab')
    await skipNavRevealed(link, 'after Tab')
    await page.keyboard.press('Enter')
    const target = await skipNavTarget(page, 'skip-sticky-main')
    const offset = await page.evaluate(() => {
      const main = document.getElementById('skip-sticky-main')!
      const scroller = main.closest('.sn-scroll') as HTMLElement
      return {
        top:
          main.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top -
          scroller.clientTop,
        scrolled: scroller.scrollTop,
        header: scroller.querySelector('.sn-sticky')!.getBoundingClientRect().height,
      }
    })
    if (offset.scrolled < 50) throw new Error(`the frame did not scroll (${offset.scrolled}px)`)
    if (Math.abs(offset.top - offset.header) > 1.5)
      throw new Error(
        `the target is ${offset.top}px from the top, expected ${offset.header}px, the header's height`,
      )
    return `Enter on the link scrolls the frame ${Math.round(offset.scrolled)}px and puts #skip-sticky-main (${target}) ${offset.top}px from the top, the height of the sticky header`
  },
  async JsonTreeViewTypes(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    const types: [string, string, string][] = [
      ['string', 'string', '"text"'],
      ['number', 'number', '42'],
      ['boolean', 'boolean', 'true'],
      ['null', 'null', 'null'],
      ['undefined', 'undefined', 'undefined'],
      ['bigint', 'bigint', '12345678901234567890'],
      ['date', 'date', '2026-11-13T10:30:00.000Z'],
      ['self', 'circular', '[Circular]'],
    ]
    for (const [key, type, text] of types) {
      await attributeIs(jsonItem(page, key), 'data-type', type, `${key} item`)
      await attributeIs(
        jsonRow(page, key).locator('.json-tree-value'),
        'data-type',
        type,
        `${key} value`,
      )
      const got = await jsonValueText(page, key)
      if (got !== text) throw new Error(`${key} reads ${got}, expected ${text}`)
    }
    await attributeIs(jsonItem(page, 'array'), 'data-type', 'array', 'array item')
    await attributeIs(jsonItem(page, 'object'), 'data-type', 'object', 'object item')
    await attributeIs(jsonItem(page, 'deep'), 'aria-level', '3', 'deep item')
    const colors = new Set(await Promise.all(types.map(([key]) => jsonValueColor(page, key))))
    if (colors.size < 7) throw new Error(`only ${colors.size} colours for ${types.length} types`)
    await attributeIs(jsonItem(page, 'self'), 'aria-expanded', null, 'self item')
    return 'string, number, boolean, null, undefined, big integer, date and a circular reference each carry their data-type and their own colour; the reference back to the whole value is a leaf'
  },
  async MaskedInput(page) {
    const { root, input, hidden } = maskedParts(page)
    await maskedInputAttributesAre(page, {
      inputmode: 'numeric',
      autocapitalize: 'off',
      autocomplete: 'tel-national',
    })
    const named = await maskedNameAndDescription(page)
    if (named.join(' / ') !== 'Phone number / 10 digits, area code first.')
      throw new Error(`the Input is named and described by ${JSON.stringify(named)}`)
    await hiddenAttributeIs(hidden, 'name', 'phone', 'on mount')
    await hiddenAttributeIs(hidden, 'pattern', '(?:\\d){10}', 'on mount')
    await maskedIs(page, '', '', 'on mount')
    await maskedGuideIs(page, '', '(___) ___-____', 'on mount')
    await input.click()
    await attributeIs(root, 'data-focused', '', 'a click')
    await page.keyboard.type('555123')
    await maskedIs(page, '(555) 123', '555123', 'typing 555123')
    await maskedGuideIs(page, '(555) 123', '-____', 'typing 555123')
    await attributeIs(root, 'data-filled', '', 'typing 555123')
    await page.keyboard.type('4567')
    await maskedIs(page, '(555) 123-4567', '5551234567', 'typing 4567')
    await attributeIs(root, 'data-complete', '', 'typing 4567')
    await maskedGuideIs(page, '(555) 123-4567', '', 'typing 4567')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.press('Backspace')
    await maskedIs(page, '', '', 'deleting the selected text')
    await page.keyboard.insertText('+1 212 555 0123')
    await maskedIs(page, '(212) 555-0123', '2125550123', 'inserting +1 212 555 0123')
    return 'a text input named Phone number and described by its format, inputmode numeric, autocorrect off, no placeholder or name; the Guide is aria-hidden and draws (___) ___-____; 555123 shows (555) 123 with -____ left, 4567 completes it; +1 212 555 0123 inserted gives 2125550123 through normalizeValue'
  },
  async MaskedInputCard(page) {
    const { root, input, hidden } = maskedParts(page)
    await maskedInputAttributesAre(page, {
      inputmode: 'numeric',
      autocapitalize: 'off',
      autocomplete: 'cc-number',
    })
    await maskedGuideIs(page, '', '____ ____ ____ ____', 'on mount')
    await input.click()
    await page.keyboard.type('4242424242424242')
    await maskedIs(page, '4242 4242 4242 4242', '4242424242424242', 'a Visa number')
    await attributeIs(root, 'data-complete', '', 'a Visa number')
    await page.keyboard.press('Tab')
    await attributeIs(input, 'aria-invalid', null, 'leaving a valid Visa number')
    await maskedErrorsAre(page, [], 'leaving a valid Visa number')
    await maskedClear(page)
    await page.keyboard.type('378282246310005')
    await maskedIs(page, '3782 822463 10005', '378282246310005', 'an American Express number')
    await attributeIs(root, 'data-complete', '', 'an American Express number')
    await hiddenAttributeIs(hidden, 'pattern', '(?:\\d){15}', 'an American Express number')
    await page.keyboard.press('Backspace')
    await page.keyboard.type('6')
    await maskedIs(page, '3782 822463 10006', '378282246310006', 'a wrong last digit')
    await page.keyboard.press('Tab')
    await maskedErrorsAre(
      page,
      ['Check the card number: a digit is wrong.'],
      'leaving a wrong number',
    )
    await attributeIs(input, 'aria-invalid', 'true', 'leaving a wrong number')
    await attributeIs(root, 'data-invalid', '', 'leaving a wrong number')
    return '16 digits group 4-4-4-4 and a 34 or 37 number 4-6-5 with a 15-digit pattern, complete either way; a valid number passes on blur, a wrong check digit shows the Luhn message with aria-invalid'
  },
  async MaskedInputExpiry(page) {
    const { input } = maskedParts(page)
    await maskedInputAttributesAre(page, {
      inputmode: 'numeric',
      autocapitalize: 'off',
      autocomplete: 'cc-exp',
    })
    await maskedGuideIs(page, '', '__/__', 'on mount')
    await input.click()
    await page.keyboard.type('12')
    await maskedIs(page, '12', '12', 'typing 12')
    await page.keyboard.press('Tab')
    await maskedErrorsAre(page, ['Enter the month and the year.'], 'leaving 12')
    await attributeIs(input, 'aria-invalid', 'true', 'leaving 12')
    await input.click()
    await maskedCaretAt(page, 'end')
    await page.keyboard.type('28')
    await maskedIs(page, '12/28', '1228', 'typing 28')
    await page.keyboard.press('Tab')
    await maskedErrorsAre(page, [], 'leaving 12/28')
    await attributeIs(input, 'aria-invalid', null, 'leaving 12/28')
    await maskedClear(page)
    await page.keyboard.type('1328')
    await maskedIs(page, '13/28', '1328', 'typing 1328')
    await page.keyboard.press('Tab')
    await maskedErrorsAre(page, ['The month is 01 to 12.'], 'leaving 13/28')
    return '99/99 with autocomplete cc-exp; 12 left alone says Enter the month and the year, 12/28 is valid, 13/28 says the month is 01 to 12'
  },
  async MaskedInputCode(page) {
    const { input } = maskedParts(page)
    await maskedInputAttributesAre(page, {
      inputmode: 'text',
      autocapitalize: 'characters',
      autocomplete: 'off',
    })
    await maskedGuideIs(page, '', '____-____-____', 'on mount')
    await input.click()
    await page.keyboard.type('ab12cd34')
    await maskedIs(page, 'AB12-CD34', 'AB12CD34', 'typing ab12cd34')
    await page.keyboard.type('!')
    await maskedIs(page, 'AB12-CD34', 'AB12CD34', 'typing !')
    await until(
      page,
      () =>
        input.evaluate(
          (node) => (node as unknown as { selectionStart: number | null }).selectionStart,
        ),
      9,
      (got) => `typing !: the caret is at ${got}, expected 9`,
    )
    await maskedCaretAt(page, 'start')
    await page.keyboard.type('z')
    await maskedIs(page, 'ZB12-CD34', 'ZB12CD34', 'typing z over A')
    await maskedCaretAt(page, 'end')
    await page.keyboard.type('ef56')
    await maskedIs(page, 'ZB12-CD34-EF56', 'ZB12CD34EF56', 'typing ef56')
    return 'inputmode text and autocapitalize characters from the token; letters are upper-cased, ! is refused, z typed at the start replaces A with overwrite, EF56 completes the code'
  },
  async MaskedInputFormatOnBlur(page) {
    const { root, input } = maskedParts(page)
    await maskedInputAttributesAre(page, {
      inputmode: 'numeric',
      autocapitalize: 'off',
      autocomplete: 'tel-national',
    })
    await maskedIs(page, '(212) 555-0123', '2125550123', 'on mount')
    await input.click()
    await attributeIs(root, 'data-focused', '', 'a click')
    await maskedIs(page, '2125550123', '2125550123', 'a click')
    await maskedGuideIs(page, '2125550123', '', 'a click')
    await maskedCaretAt(page, 'end')
    await page.keyboard.press('Backspace')
    await maskedIs(page, '212555012', '212555012', 'Backspace')
    await maskedGuideIs(page, '212555012', '_', 'Backspace')
    await page.keyboard.press('Tab')
    await attributeIs(root, 'data-focused', null, 'Tab')
    await maskedIs(page, '(212) 555-012', '212555012', 'Tab')
    await maskedGuideIs(page, '(212) 555-012', '_', 'Tab')
    return 'formatted (212) 555-0123 at rest, the raw 2125550123 on focus with the Guide mirroring it, Backspace edits the raw text, and the blur formats (212) 555-012; the hidden input holds the raw digits throughout'
  },
  async MaskedInputControlled(page) {
    const { input } = maskedParts(page)
    const raw = page.locator('.host .masked-input-raw')
    const formatted = page.locator('.host .masked-input-formatted')
    const change = page.locator('.host .masked-input-change')
    await maskedIs(page, '(212) 555', '212555', 'on mount')
    await textIs(raw, 'Raw: 212555', 'on mount')
    await textIs(formatted, 'Formatted: (212) 555', 'on mount')
    await textIs(change, 'Last change: none yet', 'on mount')
    await input.click()
    await maskedCaretAt(page, 'end')
    await page.keyboard.type('0123')
    await maskedIs(page, '(212) 555-0123', '2125550123', 'typing 0123')
    await textIs(raw, 'Raw: 2125550123', 'typing 0123')
    await textIs(formatted, 'Formatted: (212) 555-0123', 'typing 0123')
    await textIs(change, 'Last change: input-change, complete', 'typing 0123')
    await page.keyboard.press('Backspace')
    await textIs(change, 'Last change: input-clear, incomplete', 'Backspace')
    await textIs(raw, 'Raw: 212555012', 'Backspace')
    await page.locator('.host').getByRole('button', { name: 'Clear', exact: true }).click()
    await maskedIs(page, '', '', 'Clear')
    await textIs(raw, 'Raw: (empty)', 'Clear')
    await textIs(formatted, 'Formatted: (empty)', 'Clear')
    await textIs(change, 'Last change: input-clear, incomplete', 'Clear')
    await page.locator('.host').getByRole('button', { name: 'Fill', exact: true }).click()
    await maskedIs(page, '(212) 555-0123', '2125550123', 'Fill')
    await textIs(formatted, 'Formatted: (212) 555-0123', 'Fill')
    return 'the app holds 212555 shown as (212) 555; typing 0123 reports input-change, complete, Backspace input-clear; Clear and Fill set the value from outside with no report, and MaskedInput.format gives the same text as the field'
  },
  async MaskedInputForm(page) {
    const { root, input, hidden } = maskedParts(page)
    const output = page.locator('.host .output')
    const send = page.locator('.host button[type=submit]')
    await maskedIs(page, '(212) 555-0123', '2125550123', 'on mount')
    await attributeIs(input, 'aria-required', 'true', 'on mount')
    await hiddenAttributeIs(hidden, 'required', '', 'on mount')
    await hiddenAttributeIs(hidden, 'name', 'phone', 'on mount')
    await send.click()
    await textIs(output, 'phone=2125550123', 'Send')
    await maskedClear(page)
    await maskedIs(page, '', '', 'clearing')
    await send.click()
    await maskedErrorsAre(page, ['Enter a phone number.'], 'Send with nothing')
    await attributeIs(input, 'aria-invalid', 'true', 'Send with nothing')
    await until(
      page,
      () =>
        input.evaluate(
          (node) => node === (node as unknown as MaskedNode).ownerDocument.activeElement,
        ),
      true,
      () => 'Send with nothing: focus is not on the Input',
    )
    await textIs(output, 'phone=2125550123', 'Send with nothing')
    await page.keyboard.type('555')
    await maskedIs(page, '(555', '555', 'typing 555')
    await send.click()
    await maskedErrorsAre(page, ['Enter all 10 digits.'], 'Send with 555')
    await textIs(output, 'phone=2125550123', 'Send with 555')
    await page.locator('.host button[type=reset]').click()
    await until(
      page,
      () => output.count(),
      0,
      () => 'Reset: the output stayed',
    )
    await maskedIs(page, '(212) 555-0123', '2125550123', 'Reset')
    await attributeIs(root, 'data-complete', '', 'Reset')
    await send.click()
    await textIs(output, 'phone=2125550123', 'Send after Reset')
    return 'aria-required on the Input and required on the hidden input; Send submits phone=2125550123; an empty submit is blocked with Enter a phone number, aria-invalid and focus on the Input; 555 says Enter all 10 digits; Reset brings back (212) 555-0123'
  },
  async CurrencyInput(page) {
    const { root, input, hidden } = currencyParts(page)
    await currencyInputAttributesAre(page, 'transaction-amount')
    const named = await currencyNameAndDescription(page)
    if (named.join(' / ') !== 'Price / In US dollars.')
      throw new Error(`the Input is named and described by ${JSON.stringify(named)}`)
    await hiddenAttributeIs(hidden, 'name', 'price', 'on mount')
    await hiddenAttributeIs(hidden, 'min', '0', 'on mount')
    await currencyIs(page, '', '', 'on mount')
    await attributeIs(root, 'data-filled', null, 'on mount')
    await input.click()
    await attributeIs(root, 'data-focused', '', 'a click')
    await page.keyboard.type('1234')
    await currencyIs(page, '$1,234', '1234', 'typing 1234')
    await attributeIs(root, 'data-filled', '', 'typing 1234')
    await page.keyboard.type('-')
    await currencyIs(page, '$1,234', '1234', 'typing a minus with min 0')
    await page.keyboard.type('.')
    await currencyIs(page, '$1,234.', '1234', 'typing the mark')
    await page.keyboard.type('567')
    await currencyIs(page, '$1,234.56', '1234.56', 'typing 567')
    await currencyCaretIs(page, 9, 'typing 567')
    await page.keyboard.press('Backspace')
    await currencyIs(page, '$1,234.5', '1234.5', 'Backspace')
    await page.keyboard.press('Tab')
    await attributeIs(root, 'data-focused', null, 'Tab')
    await currencyIs(page, '$1,234.50', '1234.5', 'Tab')
    return 'a text input named Price and described as in US dollars, inputmode decimal, autocomplete transaction-amount, no role, name or range; 1234 shows $1,234, a minus (min 0) changes nothing, the mark and 567 give $1,234.56 with the 7 refused, Backspace deletes the 6, and the blur pads $1,234.50; the hidden number input holds 1234.5'
  },
  async CurrencyInputTransfer(page) {
    const { input } = currencyParts(page)
    const currency = page.locator('.host select.currency-input-currency')
    const value = page.locator('.host .currency-input-value')
    const change = page.locator('.host .currency-input-change')
    const summary = page.locator('.host .currency-input-summary')
    await attributeIs(currency, 'autocomplete', 'transaction-currency', 'on mount')
    await currencyIs(page, '$1,234.56', '1234.56', 'on mount')
    await textIs(value, 'Value: 1234.56', 'on mount')
    await textIs(change, 'Last change: none yet', 'on mount')
    await textIs(summary, 'You send: $1,234.56', 'on mount')
    await input.click()
    await currencyCaretAt(page, 'end')
    await page.keyboard.press('Backspace')
    await currencyIs(page, '$1,234.5', '1234.5', 'Backspace')
    await textIs(change, 'Last change: input-clear', 'Backspace')
    await page.keyboard.press('Tab')
    await currencyIs(page, '$1,234.50', '1234.5', 'Tab')
    await currency.selectOption('JPY')
    const yen = await currencyText(page, 1235, 'JPY', 'en-US')
    await currencyIs(page, yen, '1235', 'JPY')
    await textIs(value, 'Value: 1235', 'JPY')
    await textIs(change, 'Last change: none', 'JPY')
    await textIs(summary, `You send: ${yen}`, 'JPY')
    await currency.selectOption('KWD')
    const dinar = await currencyText(page, 1235, 'KWD', 'en-US', { minimumFractionDigits: 3 })
    await currencyIs(page, dinar, '1235', 'KWD')
    await currency.selectOption('TRY')
    const lira = await currencyText(page, 1235, 'TRY', 'en-US', { minimumFractionDigits: 2 })
    await currencyIs(page, lira, '1235', 'TRY')
    await textIs(summary, `You send: ${lira}`, 'TRY')
    await currency.selectOption('USD')
    await currencyIs(page, '$1,235.00', '1235', 'USD')
    await textIs(change, 'Last change: none', 'USD')
    await textIs(summary, 'You send: $1,235.00', 'USD')
    return 'the app holds 1234.56 shown as $1,234.56; Backspace reports input-clear; JPY rounds 1234.5 to 1235 once with reason none, KWD shows three decimals, TRY two, and USD $1,235.00 with no report; the summary comes from CurrencyInput.format'
  },
  async CurrencyInputLocale(page) {
    const { input } = currencyParts(page)
    const locale = page.locator('.host select.currency-input-locale')
    for (const code of ['en-US', 'de-DE', 'fr-FR', 'en-IN', 'ar-EG']) {
      await locale.selectOption(code)
      await currencyIs(page, await currencyText(page, 1234567.89, 'EUR', code), '1234567.89', code)
    }
    await locale.selectOption('de-DE')
    await currencyClear(page)
    await currencyIs(page, '', '', 'clearing')
    await page.keyboard.type('1234,5')
    const comma = await currencyText(page, 1234.5, 'EUR', 'de-DE', { minimumFractionDigits: 1 })
    await currencyIs(page, comma, '1234.5', 'typing 1234,5 in de-DE')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.press('Backspace')
    await page.keyboard.type('99.9')
    const point = await currencyText(page, 99.9, 'EUR', 'de-DE', { minimumFractionDigits: 1 })
    await currencyIs(page, point, '99.9', 'typing 99.9 in de-DE')
    await input.press('Tab')
    await currencyIs(page, await currencyText(page, 99.9, 'EUR', 'de-DE'), '99.9', 'Tab')
    return '1234567.89 euros written as Intl writes them in en-US, de-DE, fr-FR, en-IN (lakh groups) and ar-EG (Arabic-Indic digits) with the same hidden value; in de-DE both , and . type the mark, and the blur pads 99,90'
  },
  async CurrencyInputOutside(page) {
    const { root, input, symbol } = currencyParts(page)
    await textIs(symbol, '€', 'on mount')
    await attributeIs(symbol, 'aria-hidden', 'true', 'on mount')
    await attributeIs(symbol, 'role', null, 'on mount')
    await attributeIs(symbol, 'data-side', 'inline-end', 'on mount')
    await currencyIs(page, '1.234,50', '1234.5', 'on mount')
    const named = await currencyNameAndDescription(page)
    if (named[0] !== 'Amount (EUR)') throw new Error(`the Input is named ${JSON.stringify(named)}`)
    const inputBox = (await input.boundingBox())!
    const symbolBox = (await symbol.boundingBox())!
    if (symbolBox.x < inputBox.x + inputBox.width - 1)
      throw new Error('the inline-end Symbol is not after the Input')
    await input.click()
    await attributeIs(symbol, 'data-focused', '', 'a click')
    await currencyCaretAt(page, 'end')
    await page.keyboard.type('9')
    await currencyIs(page, '1.234,50', '1234.5', 'typing a third decimal')
    await page.keyboard.press('Backspace')
    await currencyIs(page, '1.234,5', '1234.5', 'Backspace')
    await page.keyboard.type('7')
    await currencyIs(page, '1.234,57', '1234.57', 'typing 7')
    await page.keyboard.press('Tab')
    await attributeIs(root, 'data-focused', null, 'Tab')
    await currencyIs(page, '1.234,57', '1234.57', 'Tab')
    return 'the € Symbol is aria-hidden with data-side inline-end and drawn after the Input, which shows 1.234,50 without it and is named Amount (EUR); a third decimal is refused, Backspace and 7 give 1234.57'
  },
  async CurrencyInputAccounting(page) {
    const { root, input } = currencyParts(page)
    await currencyIs(page, '($1,234.50)', '-1234.5', 'on mount')
    await attributeIs(root, 'data-negative', '', 'on mount')
    await attributeIs(input, 'inputmode', 'decimal', 'on mount')
    await input.click()
    await currencyIs(page, '−$1,234.50', '-1234.5', 'a click')
    await currencyCaretAt(page, 'end')
    await page.keyboard.type('(')
    await currencyIs(page, '$1,234.50', '1234.5', 'typing (')
    await attributeIs(root, 'data-negative', null, 'typing (')
    await page.keyboard.type('-')
    await currencyIs(page, '−$1,234.50', '-1234.5', 'typing -')
    await attributeIs(input, 'data-negative', '', 'typing -')
    await page.keyboard.press('Tab')
    await currencyIs(page, '($1,234.50)', '-1234.5', 'Tab')
    return '-1234.5 shows ($1,234.50) at rest with data-negative and −$1,234.50 (U+2212) while focused; ( and - toggle the sign, and the blur brings the parentheses back'
  },
  async CurrencyInputFixedDecimal(page) {
    const { input } = currencyParts(page)
    await currencyIs(page, '', '', 'on mount')
    await input.click()
    await page.keyboard.type('1')
    await currencyIs(page, '$0.01', '0.01', 'typing 1')
    await page.keyboard.type('025')
    await currencyIs(page, '$10.25', '10.25', 'typing 025')
    await page.keyboard.type('.')
    await currencyIs(page, '$10.25', '10.25', 'typing the decimal key')
    await page.keyboard.press('Tab')
    await currencyIs(page, '$10.25', '10.25', 'Tab')
    return '1, then 025 show $0.01 and $10.25; the decimal key changes nothing'
  },
  async CurrencyInputValidation(page) {
    const { root, input } = currencyParts(page)
    await attributeIs(input, 'aria-invalid', null, 'on mount')
    await input.click()
    await page.keyboard.type('5')
    await currencyIs(page, '$5', '5', 'typing 5')
    await page.keyboard.press('Tab')
    await maskedErrorsAre(page, ['The smallest transfer is $10.00.'], 'leaving 5')
    await attributeIs(input, 'aria-invalid', 'true', 'leaving 5')
    await attributeIs(root, 'data-invalid', '', 'leaving 5')
    await currencyClear(page)
    await page.keyboard.type('6000')
    await currencyIs(page, '$6,000', '6000', 'typing 6000')
    await page.keyboard.press('Tab')
    await currencyIs(page, '$6,000.00', '6000', 'leaving 6000')
    await maskedErrorsAre(page, ['The largest transfer is $5,000.00.'], 'leaving 6000')
    await currencyClear(page)
    await page.keyboard.type('250')
    await currencyIs(page, '$250', '250', 'typing 250')
    await page.keyboard.press('Tab')
    await maskedErrorsAre(page, [], 'leaving 250')
    await attributeIs(input, 'aria-invalid', null, 'leaving 250')
    return '5 left alone says the smallest transfer is $10.00 with aria-invalid, 6000 stays $6,000.00 (never clamped) and says the largest is $5,000.00, 250 is valid'
  },
  async CurrencyInputForm(page) {
    const { root, input, hidden } = currencyParts(page)
    const output = page.locator('.host .output')
    const send = page.locator('.host button[type=submit]')
    await currencyIs(page, '$250.00', '250', 'on mount')
    await attributeIs(input, 'aria-required', 'true', 'on mount')
    await hiddenAttributeIs(hidden, 'required', '', 'on mount')
    await hiddenAttributeIs(hidden, 'name', 'amount', 'on mount')
    await hiddenAttributeIs(hidden, 'max', '5000', 'on mount')
    await send.click()
    await textIs(output, 'amount=250', 'Send')
    await currencyClear(page)
    await currencyIs(page, '', '', 'clearing')
    await send.click()
    await maskedErrorsAre(page, ['Enter an amount.'], 'Send with nothing')
    await attributeIs(input, 'aria-invalid', 'true', 'Send with nothing')
    await until(
      page,
      () =>
        input.evaluate(
          (node) => node === (node as unknown as CurrencyNode).ownerDocument.activeElement,
        ),
      true,
      () => 'Send with nothing: focus is not on the Input',
    )
    await textIs(output, 'amount=250', 'Send with nothing')
    await page.keyboard.type('9000')
    await currencyIs(page, '$9,000', '9000', 'typing 9000')
    await send.click()
    await maskedErrorsAre(page, ['Enter at most $5,000.00.'], 'Send with 9000')
    await textIs(output, 'amount=250', 'Send with 9000')
    await page.locator('.host button[type=reset]').click()
    await until(
      page,
      () => output.count(),
      0,
      () => 'Reset: the output stayed',
    )
    await currencyIs(page, '$250.00', '250', 'Reset')
    await attributeIs(root, 'data-filled', '', 'Reset')
    await send.click()
    await textIs(output, 'amount=250', 'Send after Reset')
    return 'aria-required on the Input, required and max on the hidden input; Send submits amount=250; an empty submit is blocked with Enter an amount, aria-invalid and focus on the Input; 9000 says Enter at most $5,000.00; Reset brings back $250.00'
  },
  async TextareaAutosize(page) {
    const textarea = autosizeTextarea(page)
    await autosizeNativeIs(page, '2')
    await attributeIs(textarea, 'name', 'message', 'on mount')
    const named = await autosizeNameAndDescription(page)
    if (named.join(' / ') !== 'Message / Grows from 2 to 6 lines, then scrolls.')
      throw new Error(`the textarea is named and described by ${JSON.stringify(named)}`)
    await autosizeRowsAre(page, 2, 'on mount')
    await attributeIs(textarea, 'data-filled', null, 'on mount')
    await textarea.click()
    await autosizeTypeLines(page, ['one', 'two'])
    await autosizeRowsAre(page, 2, 'typing two lines')
    await attributeIs(textarea, 'data-filled', '', 'typing two lines')
    await autosizeTypeLines(page, ['', 'three'])
    await autosizeRowsAre(page, 3, 'typing a third line')
    await autosizeTypeLines(page, ['', 'four', 'five', 'six'])
    await autosizeRowsAre(page, 6, 'typing six lines')
    if (await autosizeScrolls(page)) throw new Error('six lines: the textarea scrolls')
    await autosizeTypeLines(page, ['', 'seven', 'eight'])
    await autosizeRowsAre(page, 6, 'typing eight lines')
    if (!(await autosizeScrolls(page))) throw new Error('eight lines: the textarea does not scroll')
    return 'a textarea named Message and described, rows 2, no role, aria-multiline or inline overflow; 58 px empty (minRows 2), one row taller from the third line, 138 px at six lines and scrolling at eight (maxRows 6)'
  },
  async TextareaAutosizeControlled(page) {
    const bio =
      'Product designer in Lisbon.\nI draw interfaces.\nOff screen: tiles and trams.\nAsk me about type.'
    const count = page.locator('.host .muted')
    await autosizeNativeIs(page, '2')
    await autosizeRowsAre(page, 2, 'on mount')
    await textIs(count, '0 of 280 characters', 'on mount')
    await page.locator('.host').getByRole('button', { name: 'Fill', exact: true }).click()
    await autosizeValueIs(page, bio, 'Fill')
    await autosizeRowsAre(page, 4, 'Fill')
    await textIs(count, `${bio.length} of 280 characters`, 'Fill')
    await autosizeTextarea(page).click()
    await autosizeCaretAtEnd(page)
    await autosizeTypeLines(page, ['', 'Hi'])
    await autosizeValueIs(page, `${bio}\nHi`, 'typing a line')
    await autosizeRowsAre(page, 5, 'typing a line')
    await textIs(count, `${bio.length + 3} of 280 characters`, 'typing a line')
    await page.locator('.host').getByRole('button', { name: 'Clear', exact: true }).click()
    await autosizeValueIs(page, '', 'Clear')
    await autosizeRowsAre(page, 2, 'Clear')
    await textIs(count, '0 of 280 characters', 'Clear')
    return `Fill sets the four-line bio from the app and the textarea is 4 rows with ${bio.length} characters counted; a typed line makes it 5 rows; Clear brings it back to 2 rows and 0 characters`
  },
  async TextareaAutosizeChat(page) {
    const height = page.locator('.host .textarea-autosize-height')
    const list = page.locator('.host .textarea-autosize-chat-list')
    const message = page.locator('.host .textarea-autosize-chat-message')
    await autosizeNativeIs(page, '1')
    await autosizeRowsAre(page, 1, 'on mount')
    await textIs(height, 'Composer height: 38 px', 'on mount')
    await textIs(message.last(), 'Yes, all three browsers.', 'on mount')
    await autosizeTextarea(page).click()
    await autosizeTypeLines(page, ['Ship it', 'after lunch'])
    await autosizeRowsAre(page, 2, 'typing two lines')
    await textIs(height, 'Composer height: 58 px', 'typing two lines')
    await autosizeTypeLines(page, ['', 'with notes', 'and a demo', 'for the team'])
    await autosizeRowsAre(page, 4, 'typing five lines')
    await textIs(height, 'Composer height: 98 px', 'typing five lines')
    if (!(await autosizeScrolls(page))) throw new Error('five lines: the composer does not scroll')
    await page.locator('.host').getByRole('button', { name: 'Send', exact: true }).click()
    await autosizeValueIs(page, '', 'Send')
    await autosizeRowsAre(page, 1, 'Send')
    await textIs(height, 'Composer height: 38 px', 'Send')
    await textIs(
      message.last(),
      'Ship it\nafter lunch\nwith notes\nand a demo\nfor the team',
      'Send',
    )
    await until(
      page,
      () =>
        list.evaluate((node) => {
          const el = node as unknown as AutosizeNode
          return el.scrollHeight - el.clientHeight - el.scrollTop <= 1
        }),
      true,
      () => 'Send: the message list is not scrolled to its end',
    )
    return 'a one-row composer reported at 38 px; two lines 58 px, five lines 98 px and scrolling (maxRows 4), each reported by onHeightChange; Send adds the message, empties the composer back to 38 px and the list is scrolled to its end'
  },
  async TextareaAutosizeActions(page) {
    const template = 'Steps to reproduce:\n1.\n2.\nExpected:\nActual:'
    await autosizeNativeIs(page, '2')
    await autosizeRowsAre(page, 2, 'on mount')
    await page
      .locator('.host')
      .getByRole('button', { name: 'Insert template', exact: true })
      .click()
    await autosizeValueIs(page, template, 'Insert template')
    await autosizeRowsAre(page, 5, 'Insert template')
    return 'Insert template writes five lines to the element from script and calls updateHeight(): the textarea is 5 rows tall'
  },
  async TextareaAutosizeForm(page) {
    const feedback = 'Fast checkout.\nClear prices.'
    const textarea = autosizeTextarea(page)
    const output = page.locator('.host .output')
    const send = page.locator('.host button[type=submit]')
    const outputIs = (want: string, step: string) =>
      until(
        page,
        async () => ((await output.textContent()) ?? '').replace(/\r\n/g, '\n').trim(),
        want,
        (got) =>
          `${step}: the output reads ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`,
      )
    await autosizeNativeIs(page, '3')
    await autosizeValueIs(page, feedback, 'on mount')
    await autosizeRowsAre(page, 3, 'on mount')
    await attributeIs(textarea, 'required', '', 'on mount')
    await attributeIs(textarea, 'name', 'feedback', 'on mount')
    await send.click()
    await outputIs(`feedback=${feedback}`, 'Send')
    await autosizeClear(page)
    await autosizeValueIs(page, '', 'clearing')
    await send.click()
    await maskedErrorsAre(page, ['Write some feedback.'], 'Send with nothing')
    await attributeIs(textarea, 'aria-invalid', 'true', 'Send with nothing')
    await until(
      page,
      () =>
        textarea.evaluate(
          (node) => node === (node as unknown as AutosizeNode).ownerDocument.activeElement,
        ),
      true,
      () => 'Send with nothing: focus is not on the textarea',
    )
    await outputIs(`feedback=${feedback}`, 'Send with nothing')
    await autosizeTypeLines(page, ['Slow', 'search', 'results', 'on', 'mobile'])
    await autosizeRowsAre(page, 5, 'typing five lines')
    await page.locator('.host button[type=reset]').click()
    await until(
      page,
      () => output.count(),
      0,
      () => 'Reset: the output stayed',
    )
    await autosizeValueIs(page, feedback, 'Reset')
    await autosizeRowsAre(page, 3, 'Reset')
    await send.click()
    await outputIs(`feedback=${feedback}`, 'Send after Reset')
    return 'required and rows 3 on the textarea; Send submits the two-line feedback; an empty submit is blocked with Write some feedback, aria-invalid and focus on the textarea; five typed lines make it 5 rows; Reset brings back the default text at 3 rows'
  },
  async SelectGrouped(page) {
    await selectValueIs(page, 'Select produce')
    await page.locator('.host .select').click()
    const list = page.locator('[role=listbox]')
    await list.waitFor({ timeout: 3000 })
    await selectExpanded(page, 'true', 'a click on the trigger')
    const groups = await list
      .locator('[role=group]')
      .evaluateAll((els) =>
        els.map(
          (el) =>
            `${el.getAttribute('aria-labelledby') ? 'labelled ' : ''}${el.querySelectorAll('[role=option]').length}`,
        ),
      )
    if (groups.join() !== 'labelled 8,labelled 8') throw new Error(`groups ${groups.join()}`)
    const headings = await list.locator('.select-group-label').allTextContents()
    if (headings.join() !== 'Fruits,Vegetables') throw new Error(`headings ${headings.join()}`)
    if ((await list.locator('.select-separator').count()) !== 1)
      throw new Error('no separator between the groups')
    await page.locator('[role=option]', { hasText: 'Kale' }).click()
    await selectExpanded(page, 'false', 'a click on Kale')
    await selectValueIs(page, 'Kale')
    return 'two labelled groups of eight with a separator, a click on Kale picks it'
  },
  async SelectMultiple(page) {
    await selectValueIs(page, 'JavaScript (+1 more)')
    await page.locator('.host .select').click()
    await page.locator('[role=listbox]').waitFor({ timeout: 3000 })
    await selectExpanded(page, 'true', 'a click on the trigger')
    if ((await page.locator('[role=listbox]').getAttribute('aria-multiselectable')) !== 'true')
      throw new Error('the list is not multiselectable')
    // A pick keeps the list open and adds to the value.
    await page.locator('[role=option]', { hasText: 'Python' }).click()
    await selectValueIs(page, 'JavaScript (+2 more)')
    await selectExpanded(page, 'true', 'a click on Python')
    await page.locator('[role=option]', { hasText: 'JavaScript' }).click()
    await selectValueIs(page, 'TypeScript (+1 more)')
    const selected = await page.locator('[role=option][aria-selected=true]').allTextContents()
    if (selected.map((s) => s.replace('✓', '').trim()).join() !== 'TypeScript,Python')
      throw new Error(`selected ${selected.join()}`)
    return 'starts with two, a click adds Python and one removes JavaScript with the list open'
  },
  async SelectObjectValues(page) {
    await selectValueIs(page, 'StandardDelivers in 4-6 business days ($4.99)')
    await page.locator('.host .select').click()
    await page.locator('[role=listbox]').waitFor({ timeout: 3000 })
    await selectExpanded(page, 'true', 'a click on the trigger')
    const count = await page.locator('[role=option]').count()
    if (count !== 3) throw new Error(`${count} options, expected 3`)
    await page.locator('[role=option]', { hasText: 'Express' }).click()
    await selectExpanded(page, 'false', 'a click on Express')
    await selectValueIs(page, 'ExpressDelivers in 2-3 business days ($9.99)')
    // The form value is the object's id (`itemToStringValue`).
    const hidden = await page
      .locator('.host input[aria-hidden=true], .host input[type=hidden]')
      .evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value))
    if (!hidden.includes('express')) throw new Error(`the hidden input holds ${hidden.join()}`)
    return 'the trigger renders the object, a click on Express picks it, the form value is its id'
  },
  async Calendar(page) {
    await headingsAre(page, ['November 2026'], 'on mount')
    const grid = page.locator('.host [role=grid]')
    if (
      (await grid.getAttribute('aria-labelledby')) !==
      (await page.locator(`.host :is(${HEADING})`).getAttribute('id'))
    )
      throw new Error('the grid is not labelled by its Heading')
    await cellAttribute(page, '2026-11-12', 'aria-selected', 'true', 'on mount')
    await cellAttribute(page, '2026-11-07', 'aria-current', 'date', 'today')
    // WCAG 2.5.8: the day cell and the buttons are at least 32 by 32 here (24 is the minimum).
    const small = await page.evaluate(
      () =>
        [...document.querySelectorAll('.host [role=gridcell], .host .calendar-nav')]
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width < 32 || r.height < 32).length,
    )
    if (small) throw new Error(`${small} targets are smaller than 32 by 32`)
    // A click selects and replaces the selection.
    await calendarCell(page, '2026-11-18').click()
    await cellAttribute(page, '2026-11-18', 'aria-selected', 'true', 'a click on November 18')
    await cellAttribute(page, '2026-11-12', 'aria-selected', 'false', 'a click on November 18')
    return 'named by its Heading, targets of 32px or more, a click selects'
  },
  async CalendarLimits(page) {
    await headingsAre(page, ['November 2026'], 'on mount')
    await readoutShows(page, 'Appointment: none', 'on mount')
    // Before min: disabled; at min the Previous button keeps focus but says it is disabled.
    await cellAttribute(page, '2026-11-02', 'aria-disabled', 'true', 'before min')
    if ((await calendarNav(page, 'Previous month').getAttribute('aria-disabled')) !== 'true')
      throw new Error('Previous month is not aria-disabled at min')
    // A booked weekend takes focus but is not chosen.
    await cellAttribute(page, '2026-11-07', 'data-unavailable', '', 'a Saturday')
    // Playwright waits for an aria-disabled element to be enabled; the press must still reach it.
    await calendarCell(page, '2026-11-07').click({ force: true })
    await focusedDateIs(page, '2026-11-07', 'a click on the unavailable Saturday')
    await readoutShows(page, 'Appointment: none', 'a click on the unavailable Saturday')
    await calendarCell(page, '2026-11-10').click()
    await readoutShows(page, 'Appointment: 2026-11-10', 'a click on November 10')
    // At max the Next button does nothing.
    await calendarNav(page, 'Next month').click()
    await headingsAre(page, ['December 2026'], 'Next month')
    await cellAttribute(page, '2026-12-19', 'aria-disabled', 'true', 'after max')
    if ((await calendarNav(page, 'Next month').getAttribute('aria-disabled')) !== 'true')
      throw new Error('Next month is not aria-disabled at max')
    await calendarNav(page, 'Next month').click({ force: true })
    await page.waitForTimeout(100)
    await headingsAre(page, ['December 2026'], 'Next month at max')
    return 'days outside min and max disabled, the buttons aria-disabled at the bounds, a weekend takes focus but is not chosen'
  },
  async CalendarMultiple(page) {
    if ((await page.locator('.host [role=grid]').getAttribute('aria-multiselectable')) !== 'true')
      throw new Error('the grid is not multiselectable')
    await readoutShows(page, 'Selected (2 of 5): 2026-11-10, 2026-11-12', 'on mount')
    await calendarCell(page, '2026-11-16').click()
    await readoutShows(page, '2026-11-10, 2026-11-12, 2026-11-16', 'a click on November 16')
    // The list is in ascending order.
    await calendarCell(page, '2026-11-05').click()
    await readoutShows(
      page,
      '2026-11-05, 2026-11-10, 2026-11-12, 2026-11-16',
      'a click on November 5',
    )
    // Space toggles the focused day off.
    await page.keyboard.press('Space')
    await readoutShows(page, 'Selected (3 of 5): 2026-11-10, 2026-11-12, 2026-11-16', 'Space')
    await cellAttribute(page, '2026-11-05', 'aria-selected', 'false', 'Space')
    return 'multiselectable, a click adds in ascending order, Space toggles off'
  },
  async CalendarTwoMonths(page) {
    await headingsAre(page, ['November 2026', 'December 2026'], 'on mount')
    const labelled = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('.host .calendar-heading')].map((h) => h.id)
      const grids = [...document.querySelectorAll('.host [role=grid]')]
      return (
        grids.length === 2 && grids.every((g, i) => g.getAttribute('aria-labelledby') === ids[i])
      )
    })
    if (!labelled) throw new Error('each grid is not labelled by the Heading of its offset')
    // A date the other month shows exists once.
    if ((await calendarCell(page, '2026-12-01').count()) !== 1)
      throw new Error('December 1 is shown twice')
    await cellAttribute(page, '2026-11-20', 'aria-selected', 'true', 'on mount')
    await calendarNav(page, 'Next month').click()
    await headingsAre(page, ['January 2027', 'February 2027'], 'Next month')
    return 'two grids labelled by their Headings, each date once, Next moves both'
  },
  async RangeCalendar(page) {
    await readoutShows(page, 'Check-in 2026-11-10, check-out 2026-11-13', 'on mount')
    await cellAttribute(page, '2026-11-10', 'data-range-start', '', 'on mount')
    await cellAttribute(page, '2026-11-11', 'data-in-range', '', 'on mount')
    // The first press sets the start; the pointer previews the range.
    await calendarCell(page, '2026-11-18').click()
    await calendarCell(page, '2026-11-21').hover()
    await cellAttribute(page, '2026-11-19', 'data-preview', '', 'hovering November 21')
    await readoutShows(page, 'Check-in 2026-11-10, check-out 2026-11-13', 'the first press')
    // The second press commits.
    await calendarCell(page, '2026-11-21').click()
    await readoutShows(page, 'Check-in 2026-11-18, check-out 2026-11-21', 'the second press')
    await cellAttribute(page, '2026-11-20', 'aria-selected', 'true', 'the committed range')
    await cellAttribute(page, '2026-11-19', 'data-in-range', '', 'the committed range')
    return 'click, hover preview and click commit'
  },
  async RangeCalendarTwoMonths(page) {
    await headingsAre(page, ['November 2026', 'December 2026'], 'on mount')
    await readoutShows(page, 'Trip: 2026-11-26 to 2026-12-03', 'on mount')
    if ((await page.locator('.host [role=grid]').count()) !== 2)
      throw new Error('the calendar has no two grids')
    await cellAttribute(
      page,
      '2026-11-30',
      'data-in-range',
      '',
      'on mount, the last day of November',
    )
    await cellAttribute(
      page,
      '2026-12-01',
      'data-in-range',
      '',
      'on mount, the first day of December',
    )
    // A start in the first grid and an end in the second.
    await calendarCell(page, '2026-11-20').click()
    await calendarCell(page, '2026-12-05').click()
    await readoutShows(page, 'Trip: 2026-11-20 to 2026-12-05', 'a range across the two grids')
    await cellAttribute(page, '2026-12-01', 'data-in-range', '', 'the committed range')
    await cellAttribute(page, '2026-12-05', 'data-range-end', '', 'the committed range')
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Trip: 2026-12-05 to 2026-12-06', 'Enter, ArrowRight, Enter')
    await calendarNav(page, 'Next month').click()
    await headingsAre(page, ['January 2027', 'February 2027'], 'Next month')
    return 'two grids, a range committed across the month end by click and by keyboard, Next moves both'
  },
  async RangeCalendarUnavailable(page) {
    await headingsAre(page, ['November 2026'], 'on mount')
    await readoutShows(page, 'Stay: none', 'on mount')
    const described = await page
      .locator('.host [role=group][aria-label="Stay"]')
      .getAttribute('aria-describedby')
    if (described !== 'range-calendar-unavailable-rule')
      throw new Error(`the calendar is described by ${described}`)
    await cellAttribute(page, '2026-11-17', 'data-unavailable', '', 'a booked night')
    await cellAttribute(page, '2026-11-20', 'data-unavailable', null, 'before a start is set')
    await calendarCell(page, '2026-11-10').click()
    await cellAttribute(page, '2026-11-20', 'data-unavailable', '', 'past the booked nights')
    await cellAttribute(page, '2026-11-15', 'data-unavailable', null, 'before the booked nights')
    await calendarCell(page, '2026-11-20').click({ force: true })
    await page.waitForTimeout(100)
    await readoutShows(page, 'Stay: none', 'a press past the booked nights')
    await cellAttribute(page, '2026-11-10', 'data-preview-start', '', 'the start stays')
    await calendarCell(page, '2026-11-15').click()
    await readoutShows(page, 'Stay: 2026-11-10 to 2026-11-15', 'a press before the booked nights')
    await cellAttribute(page, '2026-11-20', 'data-unavailable', null, 'after the commit')
    // From November 16 the booked nights take focus but cannot end the stay.
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowRight')
    await focusedDateIs(page, '2026-11-17', 'ArrowRight onto a booked night')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(100)
    await readoutShows(page, 'Stay: 2026-11-10 to 2026-11-15', 'Enter on a booked night')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await cellAttribute(
      page,
      '2026-11-19',
      'data-unavailable',
      '',
      'past the booked nights from November 16',
    )
    await page.keyboard.press('Escape')
    await cellAttribute(page, '2026-11-19', 'data-unavailable', null, 'Escape')
    return 'described by the rule, booked nights unavailable, days past them refused once a start is set, a click and Enter on them do nothing, a stay before them commits'
  },
  async CalendarForm(page) {
    const group = page.locator('.host .calendar[role=group]')
    await group.waitFor({ timeout: 3000 })
    const label = await group.getAttribute('aria-labelledby')
    const named = label && (await page.locator(`[id="${label}"]`).textContent())
    if (named?.trim() !== 'Arrival') throw new Error(`the calendar is labelled ${named}`)
    await page.locator('.host button[type=submit]').click()
    await page.locator('.host .error').filter({ hasText: /\S/ }).waitFor({ timeout: 3000 })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a date')
    await calendarCell(page, '2026-11-12').click()
    await page.locator('.host button[type=submit]').click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'arrival=2026-11-12') throw new Error(`submitted ${text}`)
    return 'labelled by Field.Label, required blocks the submit, submits arrival=2026-11-12'
  },
  async CalendarLocale(page) {
    await readoutShows(page, 'ar-EG, right to left, weeks start on Saturday', 'on mount')
    if ((await page.locator('.host .calendar').getAttribute('dir')) !== 'rtl')
      throw new Error('the ar-EG calendar is not right to left')
    await firstWeekdayIs(page, 'ar-EG', 6, 'ar-EG')
    const digits = await calendarCell(page, '2026-11-12').textContent()
    if (digits?.trim() !== new Intl.NumberFormat('ar-EG').format(12))
      throw new Error(`November 12 reads ${digits} in ar-EG`)
    // firstDayOfWeek overrides the locale.
    await page.locator('.host input[type=checkbox]').check()
    await readoutShows(page, 'weeks start on Monday', 'firstDayOfWeek=1')
    await firstWeekdayIs(page, 'ar-EG', 1, 'firstDayOfWeek=1')
    await page.locator('.host input[type=checkbox]').uncheck()
    await page.locator('.host .calendar-chip', { hasText: 'de-DE' }).click()
    await readoutShows(page, 'de-DE, left to right, weeks start on Monday', 'de-DE')
    await firstWeekdayIs(page, 'de-DE', 1, 'de-DE')
    await headingsAre(page, ['November 2026'], 'de-DE')
    await page.locator('.host .calendar-chip', { hasText: 'en-US' }).click()
    await firstWeekdayIs(page, 'en-US', 0, 'en-US')
    return 'ar-EG is right to left with its digits and Saturday first, firstDayOfWeek and de-DE start on Monday, en-US on Sunday'
  },
  async CalendarControlledMonth(page) {
    await readoutShows(page, 'Month: 2026-11. Last reason: none', 'on mount')
    await calendarNav(page, 'Next month').click()
    await readoutShows(page, 'Month: 2026-12. Last reason: pointer', 'Next month')
    await headingsAre(page, ['December 2026'], 'Next month')
    // The buttons outside set the month; a prop change reports nothing.
    await page.locator('.host .button', { hasText: 'March 2027' }).click()
    await headingsAre(page, ['March 2027'], 'March 2027')
    await readoutShows(page, 'Month: 2027-03. Last reason: pointer', 'March 2027')
    await page.locator('.host .button', { hasText: 'This month' }).click()
    await headingsAre(page, ['November 2026'], 'This month')
    // A key that leaves the month reports keyboard.
    await calendarCell(page, '2026-11-30').click()
    await page.keyboard.press('ArrowRight')
    await readoutShows(page, 'Month: 2026-12. Last reason: keyboard', 'ArrowRight from November 30')
    await focusedDateIs(page, '2026-12-01', 'ArrowRight from November 30')
    return 'Next reports pointer, the outside buttons set the month, ArrowRight out of the month reports keyboard'
  },
  async WeekCalendar(page) {
    await headingsAre(page, ['November 2026'], 'on mount')
    const group = page.locator('.host .calendar[role=group]')
    const names = await textsOf(page, await group.getAttribute('aria-labelledby'))
    if (!names.includes('Reporting week'))
      throw new Error(`the calendar is labelled by ${names.join(' + ') || 'nothing'}`)
    const grid = page.locator('.host [role=grid]')
    if (
      (await grid.getAttribute('aria-labelledby')) !==
      (await page.locator(`.host :is(${HEADING})`).getAttribute('id'))
    )
      throw new Error('the grid is not labelled by its Heading')
    await weekHeadersAre(
      page,
      ['Week number', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      'on mount',
    )
    await weekRowIs(page, '2026-11-08', 'aria-selected', 'true', 'defaultValue 2026-11-11')
    await weekRowIs(page, '2026-11-08', 'data-current', '', 'today 2026-11-11')
    await weekRowIs(page, '2026-11-08', 'data-week', '46', 'on mount')
    await weekTextIs(
      page.locator('.host tr[data-value="2026-11-08"] [role=rowheader]'),
      '46',
      'the week number',
    )
    const rowName = oneSpaced(await weekRow(page, '2026-11-08').getAttribute('aria-label'))
    if (rowName !== 'Week 46, November 8 to 14, 2026, current week, selected')
      throw new Error(`the selected row is named ${rowName}`)
    if ((await weekCell(page, '2026-11-11').getAttribute('aria-current')) !== 'date')
      throw new Error('today has no aria-current="date"')
    if ((await weekTabStops(page)) !== 1) throw new Error('the grid has not exactly one tab stop')
    await weekTargetsOk(page)
    // A press on any day chooses its whole week and says so in the status region.
    await weekCell(page, '2026-11-18').click()
    await weekRowIs(page, '2026-11-15', 'aria-selected', 'true', 'a click on November 18')
    await weekRowIs(page, '2026-11-08', 'aria-selected', 'false', 'a click on November 18')
    await focusedWeekIs(page, '2026-11-15', 'a click on November 18')
    await weekTextIs(
      page.locator('.host [role=status]'),
      'Week 47, November 15 to 21, 2026 selected',
      'a click on November 18',
    )
    return 'named by Field.Label, the grid by its Heading, a Week number column and weekdays from Sunday, the current week 46 selected with one tab stop and targets of 32px or more; a click on a day chooses its week and the status says it'
  },
  async WeekCalendarIso(page) {
    const readout = page.locator('.host p.muted').last()
    await headingsAre(page, ['January 2027'], 'on mount')
    await weekTextIs(readout, 'Week: 2026-W53, 2026-12-28 to 2027-01-03', 'ISO on mount')
    await weekRowIs(page, '2026-12-28', 'aria-selected', 'true', 'ISO on mount')
    await weekRowIs(page, '2026-12-28', 'data-week', '53', 'ISO on mount')
    await weekRowIs(page, '2026-12-28', 'data-week-year', '2026', 'ISO on mount')
    await weekHeadersAre(
      page,
      ['Week number', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      'ISO',
    )
    // The locale's rule: weeks from Sunday, and the week of January 1 is week 1 of 2027.
    await page.locator('.host .calendar-chip', { hasText: 'en-US' }).click()
    await weekTextIs(readout, 'Week: 2027-W01, 2026-12-27 to 2027-01-02', 'en-US')
    await weekRowIs(page, '2026-12-27', 'aria-selected', 'true', 'en-US')
    await weekRowIs(page, '2026-12-27', 'data-week', '1', 'en-US')
    await weekRowIs(page, '2026-12-27', 'data-week-year', '2027', 'en-US')
    await weekHeadersAre(
      page,
      ['Week number', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      'en-US',
    )
    await weekCell(page, '2027-01-08').click()
    await weekTextIs(readout, 'Week: 2027-W02, 2027-01-03 to 2027-01-09', 'a click on January 8')
    // Back to ISO, the chosen Sunday is the last day of ISO week 53.
    await page.locator('.host .calendar-chip', { hasText: 'ISO 8601' }).click()
    await weekTextIs(readout, 'Week: 2026-W53, 2026-12-28 to 2027-01-03', 'ISO again')
    await weekRowIs(page, '2026-12-28', 'aria-selected', 'true', 'ISO again')
    return 'ISO weeks from Monday: January 1, 2027 is in 2026-W53 (December 28 to January 3); the en-US rule starts on Sunday and puts it in 2027-W01; a click on January 8 chooses 2027-W02 and ISO reads that Sunday as week 53 again'
  },
  async WeekCalendarLimits(page) {
    const readout = page.locator('.host p.muted').last()
    await headingsAre(page, ['November 2026'], 'on mount')
    await weekTextIs(readout, 'Sprint: none', 'on mount')
    await weekRowIs(page, '2026-11-01', 'aria-disabled', 'true', 'before min')
    await weekRowIs(page, '2026-11-01', 'data-disabled', '', 'before min')
    if ((await calendarNav(page, 'Previous month').getAttribute('aria-disabled')) !== 'true')
      throw new Error('Previous month is not aria-disabled in the month of min')
    // The booked week takes focus but is not chosen.
    await weekRowIs(page, '2026-11-22', 'data-unavailable', '', 'the booked week')
    await weekCell(page, '2026-11-24').click({ force: true })
    await focusedWeekIs(page, '2026-11-22', 'a click on the booked week')
    await weekCell(page, '2026-11-17').click()
    await weekTextIs(readout, 'Sprint: 2026-11-15', 'a click on November 17')
    await calendarNav(page, 'Next month').click()
    await headingsAre(page, ['December 2026'], 'Next month')
    await weekRowIs(page, '2026-12-20', 'aria-disabled', 'true', 'after max')
    if ((await calendarNav(page, 'Next month').getAttribute('aria-disabled')) !== 'true')
      throw new Error('Next month is not aria-disabled in the month of max')
    return 'the week before min disabled and Previous aria-disabled, the booked week takes focus but is not chosen, a click on November 17 chooses the week of November 15, the week after max disabled and Next aria-disabled'
  },
  async WeekCalendarForm(page) {
    const group = page.locator('.host .calendar[role=group]')
    await group.waitFor({ timeout: 3000 })
    const names = await textsOf(page, await group.getAttribute('aria-labelledby'))
    if (!names.includes('Reporting week'))
      throw new Error(`the calendar is labelled by ${names.join(' + ') || 'nothing'}`)
    await page.locator('.host button[type=submit]').click()
    await page.locator('.host .error').filter({ hasText: /\S/ }).waitFor({ timeout: 3000 })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a week')
    await weekCell(page, '2026-11-18').click()
    await page.locator('.host button[type=submit]').click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'week=2026-11-15') throw new Error(`submitted ${text}`)
    return 'labelled by Field.Label, required blocks the submit, a click on November 18 submits week=2026-11-15'
  },
  async DateField(page) {
    await fieldSegment(page, 'month').waitFor({ timeout: 3000 })
    await fieldNamedBy(page, 'Due date')
    const types = await editableTypes(page)
    if (types.join() !== 'month,day,year') throw new Error(`en-US segments are ${types.join()}`)
    await segmentTargetsOk(page)
    // Empty: each segment shows its placeholder and says "Empty".
    const month = fieldSegment(page, 'month')
    if ((await month.getAttribute('data-placeholder')) !== '')
      throw new Error('the empty month has no data-placeholder')
    if ((await month.getAttribute('aria-valuetext')) !== 'Empty')
      throw new Error(`the empty month reads ${await month.getAttribute('aria-valuetext')}`)
    if ((await month.getAttribute('role')) !== 'spinbutton')
      throw new Error('the month segment is not a spinbutton')
    // Typing fills a segment and moves on when it is full.
    await month.click()
    await page.keyboard.type('11')
    await focusedSegmentIs(page, 'day', 'typing 11 in the month')
    await page.keyboard.type('122026')
    await segmentValuesAre(page, ['11', '12', '2026'], 'typing 11122026')
    await hiddenValueIs(page, '2026-11-12', 'typing 11122026')
    // Clear empties every segment.
    await page.locator('.host .date-field-clear').click()
    await segmentValuesAre(page, ['', '', ''], 'Clear')
    await hiddenValueIs(page, '', 'Clear')
    return 'named by Field.Label, segments of 24x32px or more at 16px, typing advances and commits 2026-11-12, Clear empties'
  },
  async DateFieldBirthday(page) {
    await fieldNamedBy(page, 'Birthday')
    const tokens = await page
      .locator('.host .date-field input[data-type]')
      .evaluateAll((els) =>
        (els as unknown as SegmentNode[]).map(
          (el) => `${el.getAttribute('data-type')}:${el.getAttribute('autocomplete')}`,
        ),
      )
    if (tokens.join() !== 'month:bday-month,day:bday-day,year:bday-year')
      throw new Error(`autocomplete tokens are ${tokens.join()}`)
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('03151990')
    // en-US shows the month without a leading zero (forceLeadingZeros is off).
    await segmentValuesAre(page, ['3', '15', '1990'], 'typing 03151990')
    await hiddenValueIs(page, '1990-03-15', 'typing 03151990')
    return 'bday-month, bday-day and bday-year on the segments; typing commits 1990-03-15'
  },
  async DateFieldLimits(page) {
    await fieldNamedBy(page, 'Appointment')
    // The rule is text the first segment is described by.
    const described = await textsOf(
      page,
      await fieldSegment(page, 'month').getAttribute('aria-describedby'),
    )
    if (!described.some((t) => t.includes('From November 3 to December 18')))
      throw new Error(`the first segment is described by ${described.join(' + ') || 'nothing'}`)
    // Before min: invalid, and the error says why.
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('11012026')
    await hiddenValueIs(page, '2026-11-01', 'typing 11/01/2026')
    await page
      .locator('.host .error', { hasText: 'The first free day is November 3.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('November 1 shows no rangeUnderflow error')
      })
    if ((await fieldSegment(page, 'day').getAttribute('aria-invalid')) !== 'true')
      throw new Error('the segments are not aria-invalid before min')
    if ((await page.locator('.host .date-field').getAttribute('data-invalid')) !== '')
      throw new Error('the root has no data-invalid before min')
    // After max.
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('12202026')
    await hiddenValueIs(page, '2026-12-20', 'typing 12/20/2026')
    await page
      .locator('.host .error', { hasText: 'The last free day is December 18.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('December 20 shows no rangeOverflow error')
      })
    // Inside the range: no error.
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('11102026')
    await hiddenValueIs(page, '2026-11-10', 'typing 11/10/2026')
    await until(
      page,
      () => page.locator('.host .error').count(),
      0,
      () => 'November 10 still shows an error',
    )
    // The error leaves on the valid value typed before the year; the segments render the final value a frame later.
    await until(
      page,
      () => fieldSegment(page, 'day').getAttribute('aria-invalid'),
      null,
      () => 'the segments stay aria-invalid inside the range',
    )
    return 'the rule describes the first segment, before min and after max show their Field.Error and aria-invalid, inside the range clears them'
  },
  async DateFieldLocale(page) {
    const orderOf = (locale: string) =>
      page.evaluate(
        (l) =>
          new Intl.DateTimeFormat(l, {
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            timeZone: 'UTC',
          })
            .formatToParts(Date.UTC(2026, 10, 12))
            .filter((p) => p.type !== 'literal')
            .map((p) => p.type)
            .join(),
        locale,
      )
    // de-DE: the locale's order (day, month, year) and its dots.
    const de = await editableTypes(page, 0)
    if (de.join() !== (await orderOf('de-DE'))) throw new Error(`de-DE segments are ${de.join()}`)
    const dots = (await segmentsOf(page, 0)).filter((s) => s.type === 'literal').map((s) => s.text)
    if (!dots.every((t) => t.trim() === '.')) throw new Error(`de-DE literals are ${dots.join()}`)
    await segmentValuesAre(page, ['12', '11', '2026'], 'de-DE on mount', 0)
    // ar-EG: right to left, its order and Arabic-Indic digits.
    const ar = page.locator('.host .date-field').nth(1)
    if ((await ar.getAttribute('dir')) !== 'rtl') throw new Error('the ar-EG root is not rtl')
    const arTypes = await editableTypes(page, 1)
    if (arTypes.join() !== (await orderOf('ar-EG')))
      throw new Error(`ar-EG segments are ${arTypes.join()}`)
    const want = await page.evaluate((types) => {
      const n = new Intl.NumberFormat('ar-EG', { useGrouping: false })
      const of = { day: 12, month: 11, year: 2026 } as Record<string, number>
      return types.map((t) => n.format(of[t]!))
    }, arTypes)
    await segmentValuesAre(page, want, 'ar-EG digits', 1)
    return `de-DE reads ${de.join(' ')} with dots, ar-EG is rtl with ${want.join(' ')} in its order`
  },
  async DateFieldForm(page) {
    await fieldNamedBy(page, 'Due date')
    const submit = page.locator('.host button[type=submit]')
    // Empty and required: the submit is blocked.
    await submit.click()
    await page.locator('.host .error').filter({ hasText: /\S/ }).waitFor({ timeout: 3000 })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a date')
    // Partial: blocked too, with the field's own message.
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('11')
    await submit.click()
    await page
      .locator('.host .error', { hasText: 'Please fill in every part of the value.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('a partial date shows no incomplete message')
      })
    if (await page.locator('.host .output').count()) throw new Error('submitted a partial date')
    await fieldSegment(page, 'day').click()
    await page.keyboard.type('122026')
    await submit.click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'due=2026-11-12') throw new Error(`submitted ${text}`)
    return 'required blocks an empty and a partial date with their messages, submits due=2026-11-12'
  },
  async DateFieldAutoAdvanceOff(page) {
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('11')
    await segmentValuesAre(page, ['11', '', ''], 'typing 11')
    await focusedSegmentIs(page, 'month', 'typing 11 with autoAdvance off')
    return 'a full segment keeps focus with autoAdvance off'
  },
  async TimeField(page) {
    await fieldNamedBy(page, 'Start time')
    const types = await editableTypes(page)
    if (types.join() !== 'hour,minute,dayPeriod') throw new Error(`segments are ${types.join()}`)
    await segmentTargetsOk(page)
    await fieldSegment(page, 'hour').click()
    await page.keyboard.type('0230')
    await focusedSegmentIs(page, 'dayPeriod', 'typing 0230')
    await page.keyboard.type('p')
    await segmentValuesAre(page, ['2', '30', 'PM'], 'typing 0230p')
    await hiddenValueIs(page, '14:30', 'typing 0230p')
    await page.keyboard.type('a')
    await hiddenValueIs(page, '02:30', 'a on the day period')
    // 12 AM is midnight.
    await fieldSegment(page, 'hour').click()
    await page.keyboard.type('12')
    await hiddenValueIs(page, '00:30', '12 AM')
    await page.locator('.host .date-field-clear').click()
    await hiddenValueIs(page, '', 'Clear')
    return 'hour, minute and AM/PM of 24x32px or more, 02:30 PM commits 14:30, a sets AM, 12 AM is 00:30, Clear empties'
  },
  async TimeField24hSeconds(page) {
    await fieldNamedBy(page, 'Lap time')
    const types = await editableTypes(page)
    if (types.join() !== 'hour,minute,second') throw new Error(`segments are ${types.join()}`)
    await readoutShows(page, 'Value: none', 'on mount')
    await fieldSegment(page, 'hour').click()
    await page.keyboard.type('143015')
    await segmentValuesAre(page, ['14', '30', '15'], 'typing 143015')
    await readoutShows(page, 'Value: 14:30:15', 'typing 143015')
    await page.keyboard.press('PageUp')
    await readoutShows(page, 'Value: 14:30:30', 'PageUp on the second')
    return 'hour, minute and second in 24 hours, 14:30:15 commits, PageUp adds 15 seconds'
  },
  async DurationField(page) {
    const root = page.locator('.host .duration-box')
    const segment = (type: string) => root.locator(`input[data-type="${type}"]`)
    const shows = (want: string, step: string) =>
      until(
        page,
        async () =>
          `${await segment('hour').inputValue()}:${await segment('minute').inputValue()}`,
        want,
        (got) => `${step}: the segments read "${got}", expected "${want}"`,
      )
    await shows('1:30', 'on mount')
    await segment('hour').click()
    await page.keyboard.type('2:45')
    await shows('2:45', 'typing 2:45')
    await page.keyboard.press('ArrowUp')
    await shows('2:46', 'ArrowUp on the minute')
    await root.locator('.duration-box-clear').click()
    await shows(':', 'Clear')
    return 'hour and minute, 2:45 is typed, ArrowUp adds a minute, Clear empties'
  },
  async DurationFieldUnits(page) {
    const roots = page.locator('.host .duration-box')
    const want = ['day,hour,minute', 'minute,second,millisecond', 'hour,minute,second']
    const values = ['2 03 00', '1 42 500', '1 04 30']
    for (const [index, types] of want.entries()) {
      const got = await roots
        .nth(index)
        .locator('input[data-type]')
        .evaluateAll((els) =>
          (els as unknown as SegmentNode[]).map((el) => el.getAttribute('data-type')).join(),
        )
      if (got !== types) throw new Error(`field ${index + 1} has ${got}, expected ${types}`)
      await until(
        page,
        () =>
          roots
            .nth(index)
            .locator('input[data-type]')
            .evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value).join(' ')),
        values[index],
        (shown) => `field ${index + 1} shows "${shown}", expected "${values[index]}"`,
      )
    }
    const separators = await roots.nth(2).locator('[data-type="literal"]').allTextContents()
    if (separators.join('') !== '::') throw new Error(`the separators are "${separators.join('')}"`)
    return 'days, minutes down to milliseconds, and hours to seconds with colons'
  },
  async DurationFieldForm(page) {
    const submit = page.locator('.host button[type=submit]')
    const result = page.locator('.host .duration-result')
    await submit.click()
    await page.locator('.host .duration-error').filter({ hasText: /\S/ }).waitFor({ timeout: 3000 })
    if (await result.count()) throw new Error('submitted without a duration')
    await page.locator('.host input[data-type="hour"]').click()
    await page.keyboard.type('13')
    await submit.click()
    if (await result.count()) throw new Error('submitted 13 hours with max PT12H')
    await page.locator('.host input[data-type="hour"]').click()
    await page.keyboard.type('8:30')
    await submit.click()
    await result.waitFor({ timeout: 3000 })
    const text = await result.textContent()
    if (text !== 'shift=PT8H30M') throw new Error(`submitted "${text}"`)
    return 'empty and 13 hours are refused, 8:30 submits shift=PT8H30M'
  },
  async TimePicker(page) {
    await fieldNamedBy(page, 'Start time')
    await readoutShows(page, 'Value: 09:30', 'on mount')
    const trigger = pickerTrigger(page)
    if ((await trigger.getAttribute('aria-haspopup')) !== 'dialog')
      throw new Error('the trigger has no aria-haspopup="dialog"')
    await labelIs(trigger, 'Change time, 9:30 AM', 'the trigger with a value', page)
    const box = await trigger.boundingBox()
    if (!box || box.width < 24 || box.height < 24) throw new Error('the trigger is under 24x24px')
    const dialog = page.locator('[role=dialog][aria-label="Choose time"]')
    const options = page.locator('[role=listbox][aria-label="Times"] [role=option]')
    const focusedOptionIs = (text: string, what: string) =>
      until(
        page,
        async () => (await page.locator('[role=option]:focus').textContent())?.trim(),
        text,
        (got) => `after ${what} the focused option is ${JSON.stringify(got)}, not ${text}`,
      )
    const triggerFocused = (what: string) =>
      until(
        page,
        () => page.locator('.host .date-picker-trigger:focus').count(),
        1,
        () => `focus did not return to the trigger after ${what}`,
      )
    await trigger.focus()
    await page.keyboard.press('Enter')
    await dialog.waitFor({ timeout: 3000 })
    if ((await options.count()) !== 53)
      throw new Error(`${await options.count()} options, not 53 (7:00 AM to 8:00 PM by 15 minutes)`)
    await until(
      page,
      async () => (await page.locator('[role=option][aria-selected=true]').textContent())?.trim(),
      '9:30 AM',
      (got) => `the selected option is ${JSON.stringify(got)}, not 9:30 AM`,
    )
    await focusedOptionIs('9:30 AM', 'opening')
    await page.keyboard.press('ArrowDown')
    await focusedOptionIs('9:45 AM', 'ArrowDown')
    await readoutShows(page, 'Value: 09:30', 'ArrowDown moves without picking')
    await page.keyboard.press('Home')
    await focusedOptionIs('7:00 AM', 'Home')
    await page.keyboard.press('End')
    await focusedOptionIs('8:00 PM', 'End')
    await page.keyboard.press('Escape')
    await pickerClosed(page, 'Escape')
    await readoutShows(page, 'Value: 09:30', 'Escape')
    await triggerFocused('Escape')
    await page.keyboard.press('Enter')
    await dialog.waitFor({ timeout: 3000 })
    await focusedOptionIs('9:30 AM', 'reopening')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await pickerClosed(page, 'Enter on 9:45 AM')
    await readoutShows(page, 'Value: 09:45', 'Enter on 9:45 AM')
    await segmentValuesAre(page, ['9', '45', 'AM'], 'Enter on 9:45 AM')
    await triggerFocused('Enter')
    await openPicker(page, 'a press on the trigger')
    await options.filter({ hasText: /^\s*2:15 PM\s*$/ }).click()
    await pickerClosed(page, 'a press on 2:15 PM')
    await readoutShows(page, 'Value: 14:15', 'a press on 2:15 PM')
    await segmentValuesAre(page, ['2', '15', 'PM'], 'a press on 2:15 PM')
    await fieldSegment(page, 'hour').click()
    await page.keyboard.type('0300p')
    await readoutShows(page, 'Value: 15:00', 'typing 0300p')
    await fieldSegment(page, 'hour').focus()
    await page.keyboard.press('Alt+ArrowDown')
    await dialog.waitFor({ timeout: 3000 })
    await focusedOptionIs('3:00 PM', 'Alt+ArrowDown after typing 3:00 PM')
    await page.keyboard.press('Escape')
    await pickerClosed(page, 'Escape after Alt+ArrowDown')
    return 'named by Field.Label, trigger of 24x24px or more named "Change time, 9:30 AM", 53 options from min to max by 15 minutes with the value selected and focused, arrows, Home and End move without picking, Escape and Enter return focus to the trigger, a press picks 2:15 PM, Alt+ArrowDown opens on a typed time'
  },
  async TimePickerColumns(page) {
    await fieldNamedBy(page, 'Reminder')
    const trigger = pickerTrigger(page)
    await labelIs(trigger, 'Choose time', 'the empty trigger', page)
    const columns = page.locator('[role=dialog] [role=listbox]')
    const columnNames = () =>
      columns.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
    const option = (column: string, text: string) =>
      page.locator(`[role=dialog] [role=listbox][aria-label="${column}"] [role=option]`, {
        hasText: new RegExp(`^\\s*${text}\\s*$`),
      })
    if ((await editableTypes(page)).join() !== 'hour,minute')
      throw new Error(`en-GB segments are ${(await editableTypes(page)).join()}`)
    await openPicker(page, 'the trigger')
    await until(page, columnNames, ['Hours', 'Minutes'], (got) => `en-GB columns are ${got.join()}`)
    await option('Hours', '14').click()
    await page.waitForTimeout(100)
    if (!(await pickerDialog(page).count())) throw new Error('the hour closed the popup')
    await option('Minutes', '35').click()
    await pickerClosed(page, 'the last column')
    await readoutShows(page, 'Value: 14:35', 'picking 14 and 35')
    await segmentValuesAre(page, ['14', '35'], 'picking 14 and 35')
    await page.locator('.host select').selectOption('en-US')
    await until(
      page,
      () => editableTypes(page),
      ['hour', 'minute', 'dayPeriod'],
      (got) => `en-US segments are ${got.join()}`,
    )
    await segmentValuesAre(page, ['2', '35', 'PM'], 'switching to en-US')
    await openPicker(page, 'the trigger in en-US')
    await until(
      page,
      columnNames,
      ['Hours', 'Minutes', 'AM/PM'],
      (got) => `en-US columns are ${got.join()}`,
    )
    await until(
      page,
      async () => (await page.locator('[role=option]:focus').textContent())?.trim(),
      '2',
      (got) => `opening focused ${JSON.stringify(got)}, not the hour 2`,
    )
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Value: 02:35', 'Enter on AM')
    await pickerClosed(page, 'Enter in the last column')
    await openPicker(page, 'reopening')
    await page.locator('[role=dialog] .date-picker-close').click()
    await pickerClosed(page, 'Done')
    await readoutShows(page, 'Value: 02:35', 'Done')
    return 'en-GB has Hours and Minutes columns and two segments; 14 then 35 commits 14:35 and closes; en-US adds the AM/PM column and segment, opens on the hour, Right moves between columns and Enter on AM in the last column sets 02:35 and closes; Done closes without a change'
  },
  async TimeRangePicker(page) {
    await fieldNamedBy(page, 'Night shift')
    await readoutShows(page, 'Shift: 22:00 to 06:00', 'on mount')
    const trigger = pickerTrigger(page)
    await labelIs(trigger, 'Change times, 10:00 PM to 6:00 AM', 'the trigger with a range', page)
    const options = page.locator('[role=dialog] [role=listbox][aria-label="Times"] [role=option]')
    const time = (text: string) => options.filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) })
    await openPicker(page, 'the trigger')
    await time('11:00 PM').click()
    await page.waitForTimeout(100)
    if (!(await pickerDialog(page).count())) throw new Error('the start closed the popup')
    await until(
      page,
      async () => (await options.allTextContents()).slice(0, 3).map((t) => t.trim()),
      ['12:00 AM', '1:00 AM', '2:00 AM'],
      (got) => `the end times start ${got.join(', ')}, not after the start through midnight`,
    )
    await time('7:00 AM').click()
    await pickerClosed(page, 'the end')
    await readoutShows(page, 'Shift: 23:00 to 07:00', 'picking 11:00 PM then 7:00 AM')
    await page.locator('.host .date-field-clear').click()
    await readoutShows(page, 'Shift: none', 'Clear')
    return 'trigger "Change times, 10:00 PM to 6:00 AM"; the start keeps the popup open, the end times run from after it through midnight, 11:00 PM to 7:00 AM commits overnight and closes; Clear empties it'
  },
  async TimeRangePickerLimits(page) {
    await fieldNamedBy(page, 'Opening hours')
    await readoutShows(page, 'Hours: none', 'on mount')
    const options = page.locator('[role=dialog] [role=listbox][aria-label="Times"] [role=option]')
    const time = (text: string) => options.filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) })
    const texts = async () => (await options.allTextContents()).map((t) => t.trim())
    await openPicker(page, 'the trigger')
    await until(
      page,
      async () => {
        const all = await texts()
        return [all.length, all[0], all[all.length - 1]]
      },
      [17, '9:00 AM', '5:00 PM'],
      (got) => `the start times are ${got.join(', ')}, not 17 from 9:00 AM to 5:00 PM`,
    )
    await time('10:00 AM').click()
    await page.waitForTimeout(100)
    if (!(await pickerDialog(page).count())) throw new Error('the start closed the popup')
    await until(
      page,
      async () => {
        const all = await texts()
        return [all[0], all[all.length - 1]]
      },
      ['10:30 AM', '5:00 PM'],
      (got) => `the end times run ${got.join(' to ')}, not 10:30 AM to 5:00 PM`,
    )
    await time('12:30 PM').click()
    await pickerClosed(page, 'the end')
    await readoutShows(page, 'Hours: 10:00 to 12:30', 'picking 10:00 AM then 12:30 PM')
    await page.locator('.host .date-field-clear').click()
    await readoutShows(page, 'Hours: none', 'Clear')
    return 'the start list holds 17 times from 9:00 AM to 5:00 PM, the end list runs from 10:30 AM to 5:00 PM after a 10:00 AM start, 10:00 to 12:30 commits and closes; Clear empties it'
  },
  async DateTimeField(page) {
    await fieldNamedBy(page, 'Meeting')
    const types = await editableTypes(page)
    if (types.join() !== 'month,day,year,hour,minute,dayPeriod')
      throw new Error(`segments are ${types.join()}`)
    await segmentTargetsOk(page)
    await readoutShows(page, 'Value: none', 'on mount')
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('11122026')
    await focusedSegmentIs(page, 'hour', 'typing the date')
    // Partial: no value yet.
    await readoutShows(page, 'Value: none', 'a partial value')
    await page.keyboard.type('0230p')
    await readoutShows(page, 'Value: 2026-11-12T14:30', 'typing 11122026 0230p')
    await hiddenValueIs(page, '2026-11-12T14:30', 'typing 11122026 0230p')
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Backspace')
    await readoutShows(page, 'Value: none', 'Backspace on the day period')
    return 'six segments of 24x32px or more, no value while partial, 2026-11-12T14:30 commits, clearing a segment reports none'
  },
  async DateTimeFieldForm(page) {
    await fieldNamedBy(page, 'Starts at')
    const submit = page.locator('.host button[type=submit]')
    await submit.click()
    await page.locator('.host .error').filter({ hasText: /\S/ }).waitFor({ timeout: 3000 })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a date')
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('11')
    await submit.click()
    await page
      .locator('.host .error', { hasText: 'Please fill in every part of the value.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('a partial date and time shows no incomplete message')
      })
    if (await page.locator('.host .output').count()) throw new Error('submitted a partial value')
    await fieldSegment(page, 'day').click()
    await page.keyboard.type('1220260230p')
    await submit.click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'starts=2026-11-12T14:30') throw new Error(`submitted ${text}`)
    return 'required blocks an empty and a partial date and time with their messages, submits starts=2026-11-12T14:30'
  },
  async DateTimeField24hSeconds(page) {
    await fieldNamedBy(page, 'Departure')
    const types = await editableTypes(page)
    if (types.join() !== 'day,month,year,hour,minute,second')
      throw new Error(`segments are ${types.join()}`)
    await segmentTargetsOk(page)
    await readoutShows(page, 'Value: none', 'on mount')
    await fieldSegment(page, 'day').click()
    await page.keyboard.type('12112026143015')
    await segmentValuesAre(page, ['12', '11', '2026', '14', '30', '15'], 'typing 12112026143015')
    await readoutShows(page, 'Value: 2026-11-12T14:30:15', 'typing 12112026143015')
    await page.keyboard.press('PageUp')
    await readoutShows(page, 'Value: 2026-11-12T14:30:30', 'PageUp on the second')
    return 'day, month, year, hour, minute and second in en-GB with 24 hours, 2026-11-12T14:30:15 commits, PageUp adds 15 seconds'
  },
  async DatePicker(page) {
    await fieldSegment(page, 'month').waitFor({ timeout: 3000 })
    await fieldNamedBy(page, 'Due date')
    await segmentTargetsOk(page)
    const trigger = pickerTrigger(page)
    if ((await trigger.getAttribute('aria-haspopup')) !== 'dialog')
      throw new Error('the trigger has no aria-haspopup="dialog"')
    if ((await trigger.getAttribute('aria-label')) !== 'Choose date')
      throw new Error(`the empty trigger is named ${await trigger.getAttribute('aria-label')}`)
    const box = await trigger.boundingBox()
    if (!box || box.width < 24 || box.height < 24) throw new Error('the trigger is under 24x24px')
    // The trigger opens the dialog on today; a day press commits it, closes and returns focus.
    await openPicker(page, 'the trigger')
    if ((await pickerDialog(page).getAttribute('aria-label')) !== 'Choose date')
      throw new Error('the popup is not named Choose date')
    await focusedDateIs(page, '2026-11-07', 'opening from the trigger')
    await page.keyboard.press('ArrowRight')
    await focusedDateIs(page, '2026-11-08', 'ArrowRight')
    await page.keyboard.press('Enter')
    await pickerClosed(page, 'Enter on a day')
    await hiddenValueIs(page, '2026-11-08', 'Enter on November 8')
    await segmentValuesAre(page, ['11', '8', '2026'], 'Enter on November 8')
    await until(
      page,
      () => page.locator('.host .date-picker-trigger:focus').count(),
      1,
      () => 'focus did not return to the trigger',
    )
    if ((await trigger.getAttribute('aria-label')) !== 'Change date, Sunday, November 8, 2026')
      throw new Error(`the trigger is named ${await trigger.getAttribute('aria-label')}`)
    // A typed date moves the calendar to its month.
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('12252026')
    await hiddenValueIs(page, '2026-12-25', 'typing 12252026')
    await openPicker(page, 'after typing')
    await pickerHeadingsAre(page, ['December 2026'], 'opening after typing December')
    await page.locator('[role=dialog] .date-picker-close').click()
    await pickerClosed(page, 'Close')
    await page.locator('.host .date-field-clear').click()
    await hiddenValueIs(page, '', 'Clear')
    return 'named by Field.Label, trigger "Choose date" of 24x24px or more, opens on today, Enter commits 2026-11-08 and names the trigger, a typed date moves the month, Close and Clear'
  },
  async DatePickerLimits(page) {
    await fieldNamedBy(page, 'Appointment')
    await openPicker(page, 'the trigger')
    await pickerCell(page, '2026-11-02').waitFor({ timeout: 3000 })
    await pickerCellAttribute(page, '2026-11-02', 'aria-disabled', 'true', 'before min')
    await pickerCellAttribute(page, '2026-11-07', 'data-unavailable', '', 'a Saturday')
    // A booked weekend takes focus but is not chosen; the popup stays open.
    await pickerCell(page, '2026-11-07').click({ force: true })
    await page.waitForTimeout(100)
    if (!(await pickerDialog(page).count()))
      throw new Error('a press on a weekend closed the popup')
    await hiddenValueIs(page, '', 'a press on the Saturday')
    await pickerCell(page, '2026-11-10').click()
    await pickerClosed(page, 'a press on November 10')
    await hiddenValueIs(page, '2026-11-10', 'a press on November 10')
    // A typed weekend is invalid; a typed date before min shows its Field.Error.
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('11142026')
    await hiddenValueIs(page, '2026-11-14', 'typing the Saturday 11/14/2026')
    await until(
      page,
      () => fieldSegment(page, 'day').getAttribute('aria-invalid'),
      'true',
      () => 'a typed Saturday is not aria-invalid',
    )
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('11022026')
    await page
      .locator('.host .error', { hasText: 'The first free day is November 3.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('November 2 shows no rangeUnderflow error')
      })
    return 'days before min disabled, a weekend is unavailable and not chosen, November 10 commits and closes, a typed weekend is aria-invalid, a typed date before min shows its error'
  },
  async DatePickerForm(page) {
    await fieldNamedBy(page, 'Due date')
    const submit = page.locator('.host button[type=submit]')
    await submit.click()
    await page.locator('.host .error').filter({ hasText: /\S/ }).waitFor({ timeout: 3000 })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a date')
    await openPicker(page, 'the trigger')
    await pickerCell(page, '2026-11-12').click()
    await pickerClosed(page, 'a press on November 12')
    await submit.click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'due=2026-11-12') throw new Error(`submitted ${text}`)
    return 'required blocks an empty submit, a day from the calendar submits due=2026-11-12 once'
  },
  async DateRangePicker(page) {
    await fieldNamedBy(page, 'Stay')
    await rangeSegment(page, 'Start date', 'month').waitFor({ timeout: 3000 })
    await rangeSegment(page, 'End date', 'month').waitFor({ timeout: 3000 })
    await segmentTargetsOk(page)
    if (
      (await page.locator('.host .date-range-picker-separator').getAttribute('aria-hidden')) !==
      'true'
    )
      throw new Error('the separator is not aria-hidden')
    if ((await pickerTrigger(page).getAttribute('aria-label')) !== 'Choose dates')
      throw new Error(
        `the empty trigger is named ${await pickerTrigger(page).getAttribute('aria-label')}`,
      )
    await readoutShows(page, 'Stay: none', 'on mount')
    // The first press sets the start and keeps the popup open; the second commits and closes.
    await openPicker(page, 'the trigger')
    await focusedDateIs(page, '2026-11-07', 'opening from the trigger')
    await pickerCell(page, '2026-11-10').click()
    await page.waitForTimeout(100)
    if (!(await pickerDialog(page).count())) throw new Error('the first press closed the popup')
    await readoutShows(page, 'Stay: none', 'the first press')
    await pickerCell(page, '2026-11-13').click()
    await pickerClosed(page, 'the second press')
    await readoutShows(page, 'Stay: 2026-11-10 to 2026-11-13', 'the second press')
    await rangeValuesAre(page, 'Start date', ['11', '10', '2026'], 'the second press')
    await rangeValuesAre(page, 'End date', ['11', '13', '2026'], 'the second press')
    const named = (await pickerTrigger(page).getAttribute('aria-label')) ?? ''
    if (!named.startsWith('Change dates')) throw new Error(`the trigger is named ${named}`)
    // An end typed before the start is not swapped: the end is invalid and the range is null.
    await rangeSegment(page, 'End date', 'month').click()
    await page.keyboard.type('11052026')
    await until(
      page,
      () => rangeSegment(page, 'End date', 'day').getAttribute('aria-invalid'),
      'true',
      () => 'an end before the start is not aria-invalid',
    )
    await readoutShows(page, 'Stay: none', 'an end before the start')
    await rangeValuesAre(page, 'Start date', ['11', '10', '2026'], 'an end before the start')
    await page.locator('.host .date-field-clear').click()
    await rangeValuesAre(page, 'Start date', ['', '', ''], 'Clear')
    await rangeValuesAre(page, 'End date', ['', '', ''], 'Clear')
    return 'two named inputs, a hidden separator, the first press keeps it open and the second commits 2026-11-10 to 2026-11-13, an end before the start is invalid and not swapped, Clear empties both'
  },
  async DateRangePickerPresets(page) {
    await fieldNamedBy(page, 'Report period')
    await readoutShows(page, 'Period: none', 'on mount')
    await openPicker(page, 'the trigger')
    const preset = (name: string) =>
      page.locator('[role=dialog] .date-picker-preset', { hasText: name })
    await preset('Next 7 days').click()
    await pickerClosed(page, 'Next 7 days')
    await readoutShows(page, 'Period: 2026-11-07 to 2026-11-13', 'Next 7 days')
    await openPicker(page, 'reopening')
    if ((await preset('Next 7 days').getAttribute('data-selected')) !== '')
      throw new Error('the matching preset has no data-selected')
    if ((await preset('This month').getAttribute('data-selected')) !== null)
      throw new Error('This month is data-selected')
    await preset('This month').click()
    await pickerClosed(page, 'This month')
    await readoutShows(page, 'Period: 2026-11-01 to 2026-11-30', 'This month')
    return 'Next 7 days sets 2026-11-07 to 2026-11-13 from today and closes, the matching preset is data-selected, This month sets 2026-11-01 to 2026-11-30'
  },
  async DateRangePickerTwoMonths(page) {
    await fieldNamedBy(page, 'Trip')
    await openPicker(page, 'the trigger')
    await pickerHeadingsAre(page, ['November 2026', 'December 2026'], 'on open')
    if ((await page.locator('[role=dialog] [role=grid]').count()) !== 2)
      throw new Error('the popup has no two grids')
    // A range across the two months.
    await pickerCell(page, '2026-11-28').click()
    await pickerCell(page, '2026-12-03').click()
    await pickerClosed(page, 'the second press in December')
    await readoutShows(page, 'Trip: 2026-11-28 to 2026-12-03', 'a range across the months')
    await openPicker(page, 'reopening')
    await pickerHeadingsAre(page, ['November 2026', 'December 2026'], 'reopening on the start')
    await page.locator('[role=dialog] button[aria-label="Next month"]').click()
    await pickerHeadingsAre(
      page,
      ['January 2027', 'February 2027'],
      'Next month (the default pages by the two visible months)',
    )
    return 'two headings and grids, a range from November 28 to December 3 commits across them, Next moves both months'
  },
  async MonthCalendar(page) {
    await headingsAre(page, ['2026'], 'on mount')
    const grid = page.locator('.host [role=grid]')
    if (
      (await grid.getAttribute('aria-labelledby')) !==
      (await page.locator('.host .calendar-heading').getAttribute('id'))
    )
      throw new Error('the grid is not labelled by its Heading')
    if ((await page.locator('.host thead, .host th').count()) !== 0)
      throw new Error('the month grid has a header row')
    await cellAttribute(page, '2026-11', 'aria-selected', 'true', 'on mount')
    await cellAttribute(page, '2026-11', 'aria-current', 'date', 'this month')
    const small = await page
      .locator('.host [role=gridcell], .host .calendar-nav, .host .calendar-view-trigger')
      .evaluateAll(
        (els) =>
          (els as unknown as SegmentNode[])
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width < 32 || r.height < 32).length,
      )
    if (small) throw new Error(`${small} targets are smaller than 32 by 32`)
    if ((await calendarNav(page, 'Previous year').getAttribute('aria-disabled')) !== 'true')
      throw new Error('Previous year is not aria-disabled at the year of min')
    if (!isHtml()) {
      const type = await page.locator('.host input[name="billing"]').getAttribute('type')
      if (type !== 'month') throw new Error('the hidden input is not type="month"')
    }
    await calendarCell(page, '2026-03').click()
    await cellAttribute(page, '2026-03', 'aria-selected', 'true', 'a click on March')
    await until(
      page,
      () => calendarFormValue(page, 'billing'),
      '2026-03',
      (got) => `a click on March: the hidden input holds ${got}`,
    )
    await page.keyboard.press('ArrowRight')
    await focusedDateIs(page, '2026-04', 'ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await until(
      page,
      () => calendarFormValue(page, 'billing'),
      '2026-05',
      (got) => `Enter on May: the hidden input holds ${got}`,
    )
    const trigger = page.locator('.host .calendar-view-trigger')
    await labelIs(trigger, '2026, choose year', 'the month view', page)
    await calendarNav(page, 'Next year').click()
    await headingsAre(page, ['2027'], 'Next year')
    await trigger.click()
    await viewIs(page, '.host .calendar', 'year', 'the ViewTrigger')
    await headingsAre(page, ['2026 – 2037'], 'the year page starts at min')
    await labelIs(trigger, '2026 – 2037, choose month', 'the year view', page)
    await cellAttribute(page, '2028', 'aria-disabled', 'true', 'a year after max')
    await calendarCell(page, '2026').click()
    await viewIs(page, '.host .calendar', 'month', 'a press on 2026')
    await headingsAre(page, ['2026'], 'a press on 2026')
    return 'a grid of months labelled by its Heading with no header row, the current and selected months marked, targets of 32px or more, Previous year aria-disabled at min, a click and Enter set the type="month" input, the ViewTrigger shows the years from min, a year after max is disabled and a year press returns to its months'
  },
  async MonthCalendarMultiple(page) {
    if ((await page.locator('.host [role=grid]').getAttribute('aria-multiselectable')) !== 'true')
      throw new Error('the grid is not multiselectable')
    await readoutShows(page, 'Selected (2 of 4): 2026-03, 2026-06', 'on mount')
    await calendarCell(page, '2026-01').click()
    await readoutShows(page, 'Selected (3 of 4): 2026-01, 2026-03, 2026-06', 'a click on January')
    await page.keyboard.press('Space')
    await readoutShows(page, 'Selected (2 of 4): 2026-03, 2026-06', 'Space on January')
    await cellAttribute(page, '2026-01', 'aria-selected', 'false', 'Space on January')
    await calendarCell(page, '2026-09').click()
    await calendarCell(page, '2026-10').click()
    await readoutShows(
      page,
      'Selected (4 of 4): 2026-03, 2026-06, 2026-09, 2026-10',
      'two more clicks',
    )
    await calendarCell(page, '2026-12').click({ force: true })
    await page.waitForTimeout(100)
    await readoutShows(
      page,
      'Selected (4 of 4): 2026-03, 2026-06, 2026-09, 2026-10',
      'a fifth click past maxSelected',
    )
    return 'multiselectable, a click adds in ascending order, Space toggles off, a fifth month past maxSelected is not added'
  },
  async MonthCalendarLimits(page) {
    await headingsAre(page, ['2026'], 'on mount')
    await readoutShows(page, 'Start: none', 'on mount')
    const described = await page
      .locator('.host [role=group][aria-label="Course start"]')
      .getAttribute('aria-describedby')
    if (described !== 'month-calendar-limits-rule')
      throw new Error(`the calendar is described by ${described}`)
    await cellAttribute(page, '2026-10', 'aria-disabled', 'true', 'before min')
    if ((await calendarNav(page, 'Previous year').getAttribute('aria-disabled')) !== 'true')
      throw new Error('Previous year is not aria-disabled at min')
    await calendarCell(page, '2026-11').click()
    await readoutShows(page, 'Start: 2026-11', 'a click on November')
    await page.keyboard.press('ArrowLeft')
    await focusedDateIs(page, '2026-11', 'ArrowLeft past min')
    await calendarNav(page, 'Next year').click()
    await headingsAre(page, ['2027'], 'Next year')
    await cellAttribute(page, '2027-07', 'data-unavailable', '', 'July')
    await cellAttribute(page, '2027-11', 'aria-disabled', 'true', 'after max')
    await calendarCell(page, '2027-07').click({ force: true })
    await page.waitForTimeout(100)
    await readoutShows(page, 'Start: 2026-11', 'a press on the unavailable July')
    await focusedDateIs(page, '2027-07', 'a press on the unavailable July')
    await page.keyboard.press('ArrowRight')
    await focusedDateIs(page, '2027-08', 'ArrowRight onto the unavailable August')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Start: 2027-09', 'Enter on September')
    if ((await calendarNav(page, 'Next year').getAttribute('aria-disabled')) !== 'true')
      throw new Error('Next year is not aria-disabled at max')
    return 'described by the rule, months outside min and max disabled, the buttons aria-disabled at the bounds, ArrowLeft stops at min, July and August take focus but are not chosen, Enter on September'
  },
  async MonthRangeCalendar(page) {
    await readoutShows(page, 'Lease: 2026-03 to 2026-06', 'on mount')
    await cellAttribute(page, '2026-03', 'data-range-start', '', 'on mount')
    await cellAttribute(page, '2026-04', 'data-in-range', '', 'on mount')
    await cellAttribute(page, '2026-06', 'data-range-end', '', 'on mount')
    await calendarCell(page, '2026-08').click()
    await calendarCell(page, '2026-10').hover()
    await cellAttribute(page, '2026-09', 'data-preview', '', 'hovering October')
    await readoutShows(page, 'Lease: 2026-03 to 2026-06', 'the first press')
    await calendarCell(page, '2026-10').click()
    await readoutShows(page, 'Lease: 2026-08 to 2026-10', 'the second press')
    await cellAttribute(page, '2026-09', 'data-in-range', '', 'the committed range')
    await page.mouse.move(0, 0)
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await focusedDateIs(page, '2026-08', 'ArrowLeft twice')
    await cellAttribute(page, '2026-09', 'data-preview', '', 'the keyboard preview')
    await page.keyboard.press('Escape')
    await cellAttribute(page, '2026-09', 'data-preview', null, 'Escape')
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Lease: 2026-05 to 2026-08', 'Enter, ArrowLeft x3, Enter')
    return 'the range marked start, in range and end, click, hover preview and click commit, Escape cancels, a backwards range is ordered'
  },
  async MonthRangeCalendarLimits(page) {
    await headingsAre(page, ['2026'], 'on mount')
    await readoutShows(page, 'Lease: none', 'on mount')
    const described = await page
      .locator('.host [role=group][aria-label="Lease"]')
      .getAttribute('aria-describedby')
    if (described !== 'month-range-calendar-limits-rule')
      throw new Error(`the calendar is described by ${described}`)
    await cellAttribute(page, '2026-10', 'aria-disabled', 'true', 'before min')
    if ((await calendarNav(page, 'Previous year').getAttribute('aria-disabled')) !== 'true')
      throw new Error('Previous year is not aria-disabled at min')
    await cellAttribute(page, '2026-12', 'data-unavailable', '', 'December')
    await calendarCell(page, '2026-12').click({ force: true })
    await page.waitForTimeout(100)
    await cellAttribute(
      page,
      '2026-12',
      'data-preview-start',
      null,
      'a press on the closed December',
    )
    await readoutShows(page, 'Lease: none', 'a press on the closed December')
    await calendarNav(page, 'Next year').click()
    await headingsAre(page, ['2027'], 'Next year')
    await cellAttribute(page, '2027-11', 'aria-disabled', 'true', 'after max')
    if ((await calendarNav(page, 'Next year').getAttribute('aria-disabled')) !== 'true')
      throw new Error('Next year is not aria-disabled at max')
    await calendarCell(page, '2027-02').click()
    await calendarCell(page, '2027-05').click()
    await readoutShows(page, 'Lease: 2027-02 to 2027-05', 'two presses')
    await cellAttribute(page, '2027-03', 'data-in-range', '', 'the committed range')
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Lease: 2027-05 to 2027-06', 'Enter, ArrowRight, Enter')
    return 'described by the rule, months outside min and max disabled, the buttons aria-disabled at the bounds, a press on the closed December starts nothing, two presses and the keyboard commit a range'
  },
  async YearCalendar(page) {
    await headingsAre(page, ['2015 – 2026'], 'on mount (the page ends at max)')
    await labelIs(calendarNav(page, 'Previous years'), 'Previous years', 'Previous', page)
    if ((await calendarNav(page, 'Next years').getAttribute('aria-disabled')) !== 'true')
      throw new Error('Next years is not aria-disabled at max')
    if ((await calendarCell(page, '2027').count()) !== 0) throw new Error('2027 is shown')
    await cellAttribute(page, '2026', 'aria-current', 'date', 'this year')
    await calendarCell(page, '2020').click()
    await cellAttribute(page, '2020', 'aria-selected', 'true', 'a click on 2020')
    await until(
      page,
      () => calendarFormValue(page, 'graduation'),
      '2020',
      (got) => `a click on 2020: the hidden input holds ${got}`,
    )
    await page.keyboard.press('ArrowRight')
    await focusedDateIs(page, '2021', 'ArrowRight')
    await page.keyboard.press('Enter')
    await cellAttribute(page, '2021', 'aria-selected', 'true', 'Enter on 2021')
    await calendarNav(page, 'Previous years').click()
    await headingsAre(page, ['2003 – 2014'], 'Previous years')
    return 'a page of twelve years ending at max, Next years aria-disabled, this year marked, a click and Enter set the hidden input, Previous years moves a page'
  },
  async YearCalendarMultiple(page) {
    if ((await page.locator('.host [role=grid]').getAttribute('aria-multiselectable')) !== 'true')
      throw new Error('the grid is not multiselectable')
    await headingsAre(page, ['2020 – 2031'], 'on mount')
    await readoutShows(page, 'Selected (2 of 3): 2022, 2024', 'on mount')
    await calendarCell(page, '2026').click()
    await readoutShows(page, 'Selected (3 of 3): 2022, 2024, 2026', 'a click on 2026')
    await calendarCell(page, '2020').click()
    await page.waitForTimeout(100)
    await cellAttribute(page, '2020', 'aria-selected', 'false', 'a click past maxSelected')
    await readoutShows(page, 'Selected (3 of 3): 2022, 2024, 2026', 'a click past maxSelected')
    await calendarCell(page, '2022').click()
    await readoutShows(page, 'Selected (2 of 3): 2024, 2026', 'a click on 2022')
    await calendarCell(page, '2020').click()
    await readoutShows(page, 'Selected (3 of 3): 2020, 2024, 2026', 'a click on 2020')
    await page.keyboard.press('Space')
    await readoutShows(page, 'Selected (2 of 3): 2024, 2026', 'Space')
    await cellAttribute(page, '2020', 'aria-selected', 'false', 'Space')
    return 'multiselectable, a click adds in ascending order, a fourth year past maxSelected is not added, Space toggles off'
  },
  async YearRangeCalendar(page) {
    await headingsAre(page, ['2020 – 2031'], 'on mount')
    await readoutShows(page, 'Model years: 2021 to 2024', 'on mount')
    await cellAttribute(page, '2021', 'data-range-start', '', 'on mount')
    await cellAttribute(page, '2022', 'data-in-range', '', 'on mount')
    await cellAttribute(page, '2024', 'data-range-end', '', 'on mount')
    await calendarCell(page, '2029').click()
    await calendarCell(page, '2026').click()
    await readoutShows(page, 'Model years: 2026 to 2029', 'a backwards range')
    await cellAttribute(page, '2027', 'data-in-range', '', 'the committed range')
    return 'the range marked start, in range and end, two presses commit, a backwards range is ordered'
  },
  async YearRangeCalendarControlled(page) {
    await readoutShows(page, 'Model years: 2021 to 2024', 'on mount')
    await cellAttribute(page, '2021', 'data-range-start', '', 'on mount')
    await page.locator('.host .button', { hasText: '2024 to 2026' }).click()
    await readoutShows(page, 'Model years: 2024 to 2026', 'the 2024 to 2026 button')
    await cellAttribute(page, '2025', 'data-in-range', '', 'the 2024 to 2026 button')
    await cellAttribute(page, '2021', 'data-range-start', null, 'the 2024 to 2026 button')
    await page.locator('.host .button', { hasText: 'Clear' }).click()
    await readoutShows(page, 'Model years: none', 'the Clear button')
    await cellAttribute(page, '2024', 'aria-selected', 'false', 'the Clear button')
    await calendarCell(page, '2021').click()
    await calendarCell(page, '2023').click()
    await readoutShows(page, 'Model years: 2021 to 2023', 'two presses')
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Model years: 2022 to 2023', 'Enter, ArrowLeft, Enter')
    return 'the buttons set and clear the value, two presses and the keyboard commit a range into the state'
  },
  async MonthField(page) {
    await fieldNamedBy(page, 'Expiry date')
    if (JSON.stringify(await editableTypes(page)) !== JSON.stringify(['month', 'year']))
      throw new Error(`the segments are ${(await editableTypes(page)).join(', ')}`)
    await segmentTargetsOk(page)
    if ((await fieldSegment(page, 'month').getAttribute('autocomplete')) !== 'cc-exp-month')
      throw new Error('the month segment does not carry cc-exp-month')
    if (!isHtml() && (await hiddenInput(page).getAttribute('type')) !== 'month')
      throw new Error('the hidden input is not type="month"')
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('12')
    await focusedSegmentIs(page, 'year', 'typing 12')
    await page.keyboard.type('2027')
    await hiddenValueIs(page, '2027-12', 'typing 12 2027')
    await fieldSegment(page, 'month').click()
    await page.keyboard.press('ArrowUp')
    await segmentValuesAre(page, ['1', '2027'], 'ArrowUp wraps December to January')
    await page.keyboard.type('10')
    await page.keyboard.type('2026')
    await until(
      page,
      () => fieldSegment(page, 'month').getAttribute('aria-invalid'),
      'true',
      () => 'October 2026 before min is not aria-invalid',
    )
    await page.locator('.host .date-field-clear').click()
    await hiddenValueIs(page, '', 'Clear')
    return 'named by Field.Label, month and year segments of 24x32px or more with cc-exp-month, typing 12 advances and 2027 sets 2027-12 in a type="month" input, ArrowUp wraps, a month before min is invalid, Clear'
  },
  async MonthFieldForm(page) {
    await fieldNamedBy(page, 'Card expiry')
    const submit = page.locator('.host button[type=submit]')
    await submit.click()
    await page.locator('.host .error').filter({ hasText: /\S/ }).waitFor({ timeout: 3000 })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a month')
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('11')
    await submit.click()
    await page
      .locator('.host .error', { hasText: 'Please fill in every part of the value.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('a partial month shows no incomplete message')
      })
    if (await page.locator('.host .output').count()) throw new Error('submitted a partial month')
    await fieldSegment(page, 'year').click()
    await page.keyboard.type('2029')
    await submit.click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'expiry=2029-11') throw new Error(`submitted ${text}`)
    return 'required blocks an empty and a partial month with their messages, submits expiry=2029-11'
  },
  async YearField(page) {
    await fieldNamedBy(page, 'Birth year')
    if (JSON.stringify(await editableTypes(page)) !== JSON.stringify(['year']))
      throw new Error(`the segments are ${(await editableTypes(page)).join(', ')}`)
    await segmentTargetsOk(page)
    if ((await fieldSegment(page, 'year').getAttribute('autocomplete')) !== 'bday-year')
      throw new Error('the year segment does not carry bday-year')
    if (!isHtml() && (await hiddenInput(page).getAttribute('type')) !== 'number')
      throw new Error('the hidden input is not type="number"')
    await fieldSegment(page, 'year').click()
    await page.keyboard.type('1990')
    await hiddenValueIs(page, '1990', 'typing 1990')
    await fieldSegment(page, 'year').evaluate((el) =>
      (el as unknown as { setSelectionRange(a: number, b: number): void }).setSelectionRange(0, 4),
    )
    await page.keyboard.type('2027')
    await until(
      page,
      () => fieldSegment(page, 'year').getAttribute('aria-invalid'),
      'true',
      () => '2027 after max is not aria-invalid',
    )
    await page.locator('.host .date-field-clear').click()
    await hiddenValueIs(page, '', 'Clear')
    return 'named by Field.Label, one year segment of 24x32px or more with bday-year, a type="number" input, typing, a year after max is invalid, Clear'
  },
  async YearFieldLimits(page) {
    await fieldNamedBy(page, 'Founding year')
    const described = await textsOf(
      page,
      await fieldSegment(page, 'year').getAttribute('aria-describedby'),
    )
    if (!described.some((t) => t.includes('From 1990 to 2026')))
      throw new Error(`the segment is described by ${described.join(' + ') || 'nothing'}`)
    const errors = page.locator('.host .error').filter({ hasText: /\S/ })
    const selectAll = () =>
      fieldSegment(page, 'year').evaluate((el) =>
        (el as unknown as { setSelectionRange(a: number, b: number): void }).setSelectionRange(
          0,
          4,
        ),
      )
    await fieldSegment(page, 'year').click()
    await page.keyboard.type('1985')
    await hiddenValueIs(page, '1985', 'typing 1985')
    await errors.waitFor({ timeout: 3000 }).catch(() => {
      throw new Error('1985 shows no error')
    })
    const below = (await errors.first().textContent())?.trim()
    if ((await fieldSegment(page, 'year').getAttribute('aria-invalid')) !== 'true')
      throw new Error('the segment is not aria-invalid before min')
    await selectAll()
    await page.keyboard.type('2030')
    await hiddenValueIs(page, '2030', 'typing 2030')
    await until(
      page,
      async () => (await errors.first().textContent())?.trim() !== below,
      true,
      () => 'the message after max is the one from before min',
    )
    await selectAll()
    await page.keyboard.type('2010')
    await hiddenValueIs(page, '2010', 'typing 2010')
    await until(
      page,
      () => errors.count(),
      0,
      () => '2010 still shows an error',
    )
    await until(
      page,
      () => fieldSegment(page, 'year').getAttribute('aria-invalid'),
      null,
      () => 'the segment stays aria-invalid inside the range',
    )
    return 'the rule describes the segment, a year before min and after max shows its Field.Error and aria-invalid, inside the range clears them'
  },
  async MonthPicker(page) {
    await fieldNamedBy(page, 'Statement month')
    await segmentTargetsOk(page)
    await labelIs(pickerTrigger(page), 'Choose month', 'the empty trigger', page)
    await openPicker(page, 'the trigger')
    await labelIs(pickerDialog(page), 'Choose month', 'the popup', page)
    await pickerHeadingsAre(page, ['2026'], 'on open')
    await focusedDateIs(page, '2026-11', 'opening from the trigger')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await pickerClosed(page, 'Enter on December')
    await hiddenValueIs(page, '2026-12', 'Enter on December')
    await segmentValuesAre(page, ['12', '2026'], 'Enter on December')
    await labelIs(pickerTrigger(page), 'Change month, December 2026', 'a chosen month', page)
    await openPicker(page, 'reopening')
    const trigger = page.locator('[role=dialog] .calendar-view-trigger')
    await labelIs(trigger, '2026, choose year', 'the month view', page)
    await trigger.click()
    await pickerHeadingsAre(page, ['2020 – 2031'], 'the year view')
    await pickerCell(page, '2027').click()
    await pickerHeadingsAre(page, ['2027'], 'a press on 2027')
    if (!(await pickerDialog(page).count())) throw new Error('a year press closed the popup')
    await hiddenValueIs(page, '2026-12', 'a press on 2027')
    await pickerCell(page, '2027-02').click()
    await pickerClosed(page, 'a press on February 2027')
    await hiddenValueIs(page, '2027-02', 'a press on February 2027')
    await openPicker(page, 'reopening for Close')
    await page.locator('[role=dialog] .date-picker-close').click()
    await pickerClosed(page, 'Close')
    await page.locator('.host .date-field-clear').click()
    await hiddenValueIs(page, '', 'Clear')
    return 'named by Field.Label, trigger and popup "Choose month", opens on this month, Enter commits 2026-12 and names the trigger, the year view keeps the popup open, a month press commits, Close and Clear'
  },
  async MonthPickerLimits(page) {
    await fieldNamedBy(page, 'Invoice month')
    await openPicker(page, 'the trigger')
    await pickerHeadingsAre(page, ['2026'], 'on open')
    await until(
      page,
      () => page.locator('[role=dialog] .calendar-nav[data-disabled]').count(),
      1,
      (got) => `${got} navigation buttons are disabled in 2026, expected only Previous`,
    )
    await pickerCellAttribute(page, '2026-02', 'aria-disabled', 'true', 'before min')
    await pickerCell(page, '2026-02').click({ force: true })
    await page.waitForTimeout(100)
    if (!(await pickerDialog(page).count())) throw new Error('a press on February closed the popup')
    await hiddenValueIs(page, '', 'a press on February')
    await page.locator('[role=dialog] .calendar-nav').last().click()
    await pickerHeadingsAre(page, ['2027'], 'Next')
    await pickerCellAttribute(page, '2027-03', 'aria-disabled', 'true', 'after max')
    await pickerCell(page, '2027-02').click()
    await pickerClosed(page, 'a press on February 2027')
    await hiddenValueIs(page, '2027-02', 'a press on February 2027')
    await fieldSegment(page, 'month').click()
    await page.keyboard.type('012026')
    await hiddenValueIs(page, '2026-01', 'typing 01/2026')
    await until(
      page,
      async () =>
        (await page.locator('.host .date-field-input input[aria-invalid="true"]').count()) > 0,
      true,
      () => 'a typed month before min is not aria-invalid',
    )
    return 'min and max disable the months outside March 2026 to February 2027 and Previous at the first year, a press on a disabled month keeps the popup open, Next reaches the last month, a typed month before min is invalid'
  },
  async MonthRangePicker(page) {
    await fieldNamedBy(page, 'Reporting period')
    await rangeSegment(page, 'Start month', 'month').waitFor({ timeout: 3000 })
    await rangeSegment(page, 'End month', 'month').waitFor({ timeout: 3000 })
    await segmentTargetsOk(page)
    await labelIs(pickerTrigger(page), 'Choose months', 'the empty trigger', page)
    await readoutShows(page, 'Period: none', 'on mount')
    await openPicker(page, 'the trigger')
    const preset = (name: string) =>
      page.locator('[role=dialog] .date-picker-preset', { hasText: name })
    await preset('This quarter').click()
    await pickerClosed(page, 'This quarter')
    await readoutShows(page, 'Period: 2026-10 to 2026-12', 'This quarter')
    await openPicker(page, 'reopening')
    await preset('Last 6 months').click()
    await pickerClosed(page, 'Last 6 months')
    await rangeValuesAre(page, 'Start month', ['6', '2026'], 'Last 6 months')
    await rangeValuesAre(page, 'End month', ['11', '2026'], 'Last 6 months')
    await readoutShows(page, 'Period: 2026-06 to 2026-11', 'Last 6 months')
    await openPicker(page, 'reopening for a range')
    await pickerCell(page, '2026-04').click()
    await page.waitForTimeout(100)
    if (!(await pickerDialog(page).count())) throw new Error('the first press closed the popup')
    await pickerCell(page, '2026-02').click()
    await pickerClosed(page, 'the second press')
    await readoutShows(page, 'Period: 2026-02 to 2026-04', 'a backwards range')
    await rangeValuesAre(page, 'Start month', ['2', '2026'], 'a backwards range')
    await rangeValuesAre(page, 'End month', ['4', '2026'], 'a backwards range')
    const named = await ariaLabelOf(pickerTrigger(page))
    if (!named.startsWith('Change months')) throw new Error(`the trigger is named ${named}`)
    await page.locator('.host .date-field-clear').click()
    await rangeValuesAre(page, 'Start month', ['', ''], 'Clear')
    await rangeValuesAre(page, 'End month', ['', ''], 'Clear')
    return 'inputs "Start month" and "End month", trigger "Choose months", This quarter and Last 6 months set from today and close, a backwards range is ordered and names the trigger, Clear empties both'
  },
  async MonthRangePickerLimits(page) {
    await fieldNamedBy(page, 'Planning window')
    await readoutShows(page, 'Window: none', 'on mount')
    await openPicker(page, 'the trigger')
    await pickerHeadingsAre(page, ['2026'], 'on open')
    await until(
      page,
      () => page.locator('[role=dialog] .calendar-nav[data-disabled]').count(),
      2,
      (got) => `${got} navigation buttons are disabled, expected both`,
    )
    await pickerCellAttribute(page, '2026-01', 'aria-disabled', 'true', 'before min')
    await pickerCellAttribute(page, '2026-11', 'aria-disabled', 'true', 'after max')
    await pickerCell(page, '2026-01').click({ force: true })
    await page.waitForTimeout(100)
    await readoutShows(page, 'Window: none', 'a press on January')
    await pickerCell(page, '2026-03').click()
    await page.waitForTimeout(100)
    if (!(await pickerDialog(page).count())) throw new Error('the first press closed the popup')
    await pickerCell(page, '2026-06').click()
    await pickerClosed(page, 'the second press')
    await readoutShows(page, 'Window: 2026-03 to 2026-06', 'March to June')
    return 'min and max disable January and November and both navigation buttons in the one year, a press on a disabled month does not start a range, March to June commits'
  },
  async YearPicker(page) {
    await fieldNamedBy(page, 'Model year')
    await segmentTargetsOk(page)
    await labelIs(pickerTrigger(page), 'Choose year', 'the empty trigger', page)
    await openPicker(page, 'the trigger')
    await pickerHeadingsAre(page, ['2016 – 2027'], 'on open (the page ends at max)')
    await focusedDateIs(page, '2026', 'opening from the trigger')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Enter')
    await pickerClosed(page, 'Enter on 2025')
    await hiddenValueIs(page, '2025', 'Enter on 2025')
    await labelIs(pickerTrigger(page), 'Change year, 2025', 'a chosen year', page)
    await openPicker(page, 'reopening')
    await page.locator('[role=dialog] button[aria-label="Previous years"]').click()
    await pickerHeadingsAre(page, ['2004 – 2015'], 'Previous years')
    await page.locator('[role=dialog] .date-picker-close').click()
    await pickerClosed(page, 'Close')
    return 'named by Field.Label, trigger "Choose year", opens on this year in a page ending at max, Enter commits 2025 and names the trigger, Previous years and Close keep the value'
  },
  async YearPickerPages(page) {
    await fieldNamedBy(page, 'Graduation year')
    await openPicker(page, 'the trigger')
    const span = async () => {
      const heading =
        (await page.locator('[role=dialog] .calendar-heading').first().textContent()) ?? ''
      const [from, to] = heading.split('–').map((part) => Number(part.trim()))
      return [from, to]
    }
    const [from, to] = await span()
    if (to! - from! !== 5) throw new Error(`a page spans ${from} to ${to}, expected 6 years`)
    await until(
      page,
      () => page.locator('[role=dialog] [role=gridcell]:not([aria-hidden])').count(),
      6,
      (got) => `the page shows ${got} years, expected 6`,
    )
    await until(
      page,
      () => page.locator('[role=dialog] table tr').count(),
      2,
      (got) => `the page has ${got} rows of 3, expected 2`,
    )
    await page.locator('[role=dialog] button[aria-label="Next years"]').click()
    await until(
      page,
      async () => (await span())[0],
      from! + 6,
      (got) => `Next years starts at ${got}, expected ${from! + 6}`,
    )
    await pickerCell(page, String(from! + 8)).click()
    await pickerClosed(page, 'a press on a year')
    await hiddenValueIs(page, String(from! + 8), 'a press on a year')
    return 'a page holds 6 years in 2 rows of 3, Next years moves by 6, a press commits the year'
  },
  async YearRangePicker(page) {
    await fieldNamedBy(page, 'Published')
    await rangeSegment(page, 'Start year', 'year').waitFor({ timeout: 3000 })
    await rangeSegment(page, 'End year', 'year').waitFor({ timeout: 3000 })
    await labelIs(pickerTrigger(page), 'Choose years', 'the empty trigger', page)
    await readoutShows(page, 'Published: none', 'on mount')
    await openPicker(page, 'the trigger')
    await pickerHeadingsAre(page, ['2015 – 2026'], 'on open (the page ends at max)')
    await pickerCell(page, '2018').click()
    await page.waitForTimeout(100)
    if (!(await pickerDialog(page).count())) throw new Error('the first press closed the popup')
    await pickerCell(page, '2016').click()
    await pickerClosed(page, 'the second press')
    await readoutShows(page, 'Published: 2016 to 2018', 'a backwards range')
    await rangeValuesAre(page, 'Start year', ['2016'], 'a backwards range')
    await rangeValuesAre(page, 'End year', ['2018'], 'a backwards range')
    await openPicker(page, 'reopening')
    await page.locator('[role=dialog] .date-picker-close').click()
    await pickerClosed(page, 'Close')
    return 'inputs "Start year" and "End year", trigger "Choose years", a page ending at max, a backwards range is ordered, Close'
  },
  async YearRangePickerLimits(page) {
    await fieldNamedBy(page, 'Fiscal years')
    await readoutShows(page, 'Fiscal years: none', 'on mount')
    await openPicker(page, 'the trigger')
    await pickerHeadingsAre(page, ['2012 – 2023'], 'on open')
    await pickerCellAttribute(page, '2021', 'aria-disabled', 'true', 'after max')
    await pickerCell(page, '2021').click({ force: true })
    await page.waitForTimeout(100)
    await readoutShows(page, 'Fiscal years: none', 'a press on 2021')
    await pickerCell(page, '2014').click()
    await page.waitForTimeout(100)
    if (!(await pickerDialog(page).count())) throw new Error('the first press closed the popup')
    await pickerCell(page, '2018').click()
    await pickerClosed(page, 'the second press')
    await readoutShows(page, 'Fiscal years: 2014 to 2018', '2014 to 2018')
    await rangeValuesAre(page, 'Start year', ['2014'], '2014 to 2018')
    await rangeValuesAre(page, 'End year', ['2018'], '2014 to 2018')
    return 'min and max start the page at 2012 and disable the years after 2020, a press on a disabled year does not start a range, 2014 to 2018 commits'
  },
  async CalendarViews(page) {
    await readoutShows(page, 'View: day. Date: 2026-11-12', 'on mount')
    const trigger = page.locator('.host .calendar-view-trigger')
    await labelIs(trigger, 'November 2026, choose month', 'the day view', page)
    await trigger.click()
    await viewIs(page, '.host .calendar', 'month', 'the first press')
    await headingsAre(page, ['2026'], 'the month view')
    await readoutShows(page, 'View: month.', 'the first press')
    await labelIs(trigger, '2026, choose year', 'the month view', page)
    await trigger.click()
    await headingsAre(page, ['2020 – 2031'], 'the year view')
    await readoutShows(page, 'View: year.', 'the second press')
    await labelIs(trigger, '2020 – 2031, choose day', 'the year view', page)
    await calendarCell(page, '2027').click()
    await headingsAre(page, ['2027'], 'a press on 2027')
    await readoutShows(page, 'View: month.', 'a press on 2027')
    await calendarCell(page, '2027-03').click()
    await headingsAre(page, ['March 2027'], 'a press on March 2027')
    await readoutShows(page, 'View: day. Date: 2026-11-12', 'a press on March 2027')
    await calendarCell(page, '2027-03-15').click()
    await readoutShows(page, 'Date: 2027-03-15', 'a click on March 15')
    return 'the ViewTrigger cycles day, month and year with its name, a year press shows its months, a month press its days without changing the value'
  },
  async DatePickerViews(page) {
    await fieldNamedBy(page, 'Birth date')
    await openPicker(page, 'the trigger')
    await pickerHeadingsAre(page, ['November 2026'], 'on open')
    const trigger = page.locator('[role=dialog] .calendar-view-trigger')
    await labelIs(trigger, 'November 2026, choose year', 'the day view', page)
    await trigger.click()
    await pickerHeadingsAre(page, ['2015 – 2026'], 'the year view ends at max')
    await pickerCell(page, '2016').click()
    await pickerHeadingsAre(page, ['November 2016'], 'a press on 2016')
    if (!(await pickerDialog(page).count())) throw new Error('a year press closed the popup')
    await pickerCell(page, '2016-11-20').click()
    await pickerClosed(page, 'a press on November 20, 2016')
    await hiddenValueIs(page, '2016-11-20', 'a press on November 20, 2016')
    await openPicker(page, 'reopening')
    await trigger.click()
    await page.keyboard.press('Escape')
    await pickerClosed(page, 'Escape in the year view')
    return 'the ViewTrigger goes from the days to the years in one press, a year press keeps the month and the popup, a day commits 2016-11-20, Escape closes from the year view'
  },
  async CalendarMonthSelect(page) {
    await readoutShows(page, 'Month: 2026-11', 'on mount')
    await headingsAre(page, ['November 2026'], 'on mount')
    const native = page.locator('.host select')
    if ((await native.inputValue()) !== '2026-11')
      throw new Error('the month select is not 2026-11')
    await native.selectOption('2026-03')
    await headingsAre(page, ['March 2026'], 'choosing March')
    await readoutShows(page, 'Month: 2026-03', 'choosing March')
    await calendarNav(page, 'Next month').click()
    await headingsAre(page, ['April 2026'], 'Next month')
    await until(
      page,
      () => native.inputValue(),
      '2026-04',
      (got) => `Next month: the month select holds ${got}`,
    )
    await page.locator('.host .select').click()
    await page.locator('[role=listbox] [role=option]', { hasText: '2030' }).click()
    await headingsAre(page, ['April 2030'], 'choosing 2030')
    await readoutShows(page, 'Month: 2030-04', 'choosing 2030')
    await until(
      page,
      () => native.inputValue(),
      '2030-04',
      (got) => `choosing 2030: the month select holds ${got}`,
    )
    return 'a native month select and a Select of years drive the visible month, Next month updates the select'
  },
  async WeekPicker(page) {
    const trigger = weekTrigger(page)
    const value = page.locator('.host .week-picker-value')
    await trigger.waitFor({ timeout: 3000 })
    await attributeIs(trigger, 'aria-haspopup', 'dialog', 'on mount')
    await attributeIs(trigger, 'aria-expanded', 'false', 'on mount')
    await weekTextIs(value, 'Choose week', 'on mount')
    await attributeIs(value, 'data-placeholder', '', 'on mount')
    const names = await textsOf(page, await trigger.getAttribute('aria-labelledby'))
    if (names[0] !== 'Reporting week')
      throw new Error(`the trigger is labelled by ${names.join(' + ') || 'nothing'}`)
    const box = await trigger.boundingBox()
    if (!box || box.width < 24 || box.height < 24) throw new Error('the trigger is under 24x24px')
    // The trigger opens the dialog on the current week; Enter chooses, closes and returns focus.
    await openWeekPicker(page, 'the trigger')
    if ((await pickerDialog(page).getAttribute('aria-label')) !== 'Choose week')
      throw new Error('the popup is not named Choose week')
    await pickerHeadingsAre(page, ['November 2026'], 'opening')
    await focusedWeekIs(page, '2026-11-08', 'opening from the trigger')
    await weekTargetsOk(page, '[role=dialog]')
    await page.keyboard.press('ArrowDown')
    await focusedWeekIs(page, '2026-11-15', 'ArrowDown')
    await page.keyboard.press('Enter')
    await pickerClosed(page, 'Enter on a week')
    await weekTriggerFocused(page, 'Enter on a week')
    await weekTextIs(value, 'Week 47, Nov 15 – 21, 2026', 'Enter on the week of November 15')
    await attributeIs(value, 'data-placeholder', null, 'Enter on the week of November 15')
    await openWeekPicker(page, 'the trigger again')
    await page.locator('[role=dialog] .date-picker-close').click()
    await pickerClosed(page, 'Close')
    return 'a trigger labelled by Field.Label and showing Choose week, aria-haspopup="dialog", 24x24px or more; opens a dialog named Choose week on the current week, ArrowDown and Enter choose Week 47, Nov 15 – 21, 2026, close and return focus; Close closes'
  },
  async WeekPickerForm(page) {
    const submit = page.locator('.host button[type=submit]')
    await weekTrigger(page).waitFor({ timeout: 3000 })
    await submit.click()
    await page.locator('.host .error').filter({ hasText: /\S/ }).waitFor({ timeout: 3000 })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a week')
    await attributeIs(weekTrigger(page), 'data-invalid', '', 'an empty submit')
    await openWeekPicker(page, 'the trigger')
    await weekRowIs(page, '2026-11-01', 'aria-disabled', 'true', 'before min', '[role=dialog]')
    await weekCell(page, '2026-11-24', '[role=dialog]').click()
    await pickerClosed(page, 'a click on November 24')
    await submit.click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'leave=2026-11-22') throw new Error(`submitted ${text}`)
    return 'required blocks an empty submit and marks the trigger invalid, the week before min is disabled, a click on November 24 closes and submits leave=2026-11-22 once'
  },
  async Pagination(page) {
    await pagerControl(page, 'Page 4').waitFor({ timeout: 3000 })
    await pagerNamed(page, 'Pagination')
    await rangeIs(page, '1 2 3 4 5 … 10', 'on mount')
    await currentPageIs(page, 'Page 4', 'on mount')
    await pagerTargetsOk(page)
    // Link mode: every enabled control is a link to its page, the current one included.
    const linkOf = async (name: string) => {
      const control = pagerControl(page, name)
      const tag = await control.evaluate((el) => (el as unknown as SegmentNode).tagName)
      return `${tag.toLowerCase()} ${await control.getAttribute('href')} ${await control.getAttribute('rel')}`
    }
    for (const [name, want] of [
      ['Page 4', 'a ?page=4 null'],
      ['Page 10', 'a ?page=10 null'],
      ['Previous page', 'a ?page=3 prev'],
      ['Next page', 'a ?page=5 next'],
    ]) {
      const got = await linkOf(name)
      if (got !== want) throw new Error(`${name} is ${got}, expected ${want}`)
    }
    // A plain click sets the page; the example prevents the navigation.
    const before = page.url()
    await pagerControl(page, 'Page 5').click()
    await currentPageIs(page, 'Page 5', 'a click on Page 5')
    await rangeIs(page, '1 … 4 5 6 … 10', 'a click on Page 5')
    await pagerControl(page, 'Page 10').click()
    await currentPageIs(page, 'Page 10', 'a click on Page 10')
    if (page.url() !== before) throw new Error(`a click navigated to ${page.url()}`)
    // At the bound Next is a link without href or rel, role="link" and aria-disabled.
    const next = pagerControl(page, 'Next page')
    await boundIs(page, 'Next page', true, 'on page 10')
    if ((await next.getAttribute('href')) !== null || (await next.getAttribute('rel')) !== null)
      throw new Error('Next keeps its href or rel at the bound')
    if ((await next.getAttribute('role')) !== 'link')
      throw new Error('Next at the bound has no role=link')
    // Playwright waits for an aria-disabled element to be enabled; the press must reach it anyway.
    await next.click({ force: true })
    await currentPageIs(page, 'Page 10', 'a click on Next at the bound')
    if (page.url() !== before)
      throw new Error(`a click on Next at the bound navigated to ${page.url()}`)
    await pagerControl(page, 'Previous page').click()
    await currentPageIs(page, 'Page 9', 'Previous')
    return 'a nav named Pagination of 40x40px links with built hrefs and rel, a click sets Page 5 and Page 10 and stays on the page, Next at the bound has no href, role=link and aria-disabled, Previous moves back'
  },
  async PaginationButtons(page) {
    await readoutShows(page, 'Page: 10. Last reason: none', 'on mount')
    await rangeIs(page, '1 … 9 10 11 … 20', 'on mount')
    await pagerTargetsOk(page)
    const types = await pager(page)
      .locator('button')
      .evaluateAll((els) => (els as unknown as SegmentNode[]).map((el) => el.getAttribute('type')))
    if (types.length !== 9 || types.some((t) => t !== 'button'))
      throw new Error(
        `the controls are ${types.length} buttons of type ${[...new Set(types)].join()}`,
      )
    // Focus stays on the pressed control.
    await pagerControl(page, 'Next page').click()
    await readoutShows(page, 'Page: 11. Last reason: next-press', 'Next')
    await focusedControlIs(page, 'Next page', 'Next')
    await pagerControl(page, 'Last page').click()
    await readoutShows(page, 'Page: 20. Last reason: last-press', 'Last')
    await boundIs(page, 'Last page', true, 'on page 20')
    await boundIs(page, 'Next page', true, 'on page 20')
    await focusedControlIs(page, 'Last page', 'Last at its bound')
    // At its bound a control ignores Enter.
    await page.keyboard.press('Enter')
    await page.waitForTimeout(100)
    await readoutShows(page, 'Page: 20. Last reason: last-press', 'Enter on Last at its bound')
    await pagerControl(page, 'First page').click()
    await readoutShows(page, 'Page: 1. Last reason: first-press', 'First')
    await boundIs(page, 'Previous page', true, 'on page 1')
    await rangeIs(page, '1 2 3 4 5 … 20', 'on page 1')
    // Pressing Page 5 moves the range; the element of Page 5 keeps focus.
    await pagerControl(page, 'Page 5').click()
    await readoutShows(page, 'Page: 5. Last reason: item-press', 'Page 5')
    await rangeIs(page, '1 … 4 5 6 … 20', 'Page 5')
    await focusedControlIs(page, 'Page 5', 'Page 5 after the range moved')
    await page.keyboard.press('Shift+Tab')
    await focusedControlIs(page, 'Page 4', 'Shift+Tab from Page 5')
    await page.keyboard.press('Space')
    await readoutShows(page, 'Page: 4. Last reason: item-press', 'Space on Page 4')
    return 'nine type=button controls of 40x40px, Next keeps focus, Last and First report their reasons and are aria-disabled at the bound, Enter there does nothing, Page 5 keeps focus as the range moves, Space opens Page 4'
  },
  async PaginationCompact(page) {
    await pagerNamed(page, 'Invoice pages')
    const value = page.locator('.host .pagination-value')
    const firstRow = page.locator('.host .pagination-table tbody tr').first()
    const valueIs = (want: string, step: string) =>
      until(
        page,
        async () => (await value.textContent())?.trim(),
        want,
        (got) => `${step}: Value reads ${got}`,
      )
    const rowsAre = (first: string, count: number, step: string) =>
      until(
        page,
        async () => [
          (await firstRow.locator('td').first().textContent())?.trim(),
          await page.locator('.host .pagination-table tbody tr').count(),
        ],
        [first, count],
        (got) => `${step}: the table starts at ${got[0]} with ${got[1]} rows`,
      )
    await valueIs('Page 1 of 5', 'on mount')
    await rowsAre('INV-1001', 5, 'on mount')
    await pagerTargetsOk(page)
    await boundIs(page, 'First page', true, 'on page 1')
    await boundIs(page, 'Previous page', true, 'on page 1')
    await pagerControl(page, 'Next page').click()
    await valueIs('Page 2 of 5', 'Next')
    await rowsAre('INV-1006', 5, 'Next')
    await pagerControl(page, 'Last page').click()
    await valueIs('Page 5 of 5', 'Last')
    await rowsAre('INV-1021', 3, 'Last')
    await boundIs(page, 'Next page', true, 'on page 5')
    await boundIs(page, 'Last page', true, 'on page 5')
    await focusedControlIs(page, 'Last page', 'Last at its bound')
    await pagerControl(page, 'Previous page').click()
    await valueIs('Page 4 of 5', 'Previous')
    await boundIs(page, 'Next page', false, 'on page 4')
    return 'a nav named Invoice pages, Value reads Page 1 of 5 from itemCount 23 and pageSize 5, Next and Last move the rows to INV-1006 and INV-1021, the bounds are aria-disabled and Last keeps focus'
  },
  async PaginationPageSize(page) {
    await readoutShows(page, 'Page: 5. Page size: 10. Last reason: none', 'on mount')
    const select = pager(page).locator('select')
    if ((await select.getAttribute('aria-label')) !== 'Rows per page')
      throw new Error(`the select is named ${await select.getAttribute('aria-label')}`)
    const options = await select.locator('option').allTextContents()
    if (options.map((o) => o.trim()).join() !== '10,20,50')
      throw new Error(`the options are ${options.join()}`)
    const font = await select.evaluate((el) =>
      parseFloat((globalThis as unknown as Record<string, any>).getComputedStyle(el).fontSize),
    )
    if (font < 16) throw new Error(`the select's font is ${font}px, under 16px`)
    await pagerTargetsOk(page)
    const value = page.locator('.host .pagination-value')
    const status = pager(page).locator('[role=status]')
    const valueIs = (want: string, step: string) =>
      until(
        page,
        async () => (await value.textContent())?.replace(/\s+/g, ' ').trim(),
        want,
        (got) => `${step}: Value reads ${got}`,
      )
    const statusIs = (want: string, step: string) =>
      until(
        page,
        async () => (await status.textContent())?.trim(),
        want,
        (got) => `${step}: Status reads "${got}"`,
      )
    await valueIs('Showing 41–50 of 95', 'on mount')
    if ((await status.getAttribute('aria-live')) !== 'polite')
      throw new Error('Status is not a polite live region')
    await statusIs('', 'on mount')
    // A new size keeps the first row of the page: row 41 is on page 3 of 20 rows.
    await select.selectOption('20')
    await readoutShows(page, 'Page: 3. Page size: 20. Last reason: page-size-change', 'size 20')
    await valueIs('Showing 41–60 of 95', 'size 20')
    await statusIs('Showing 41–60 of 95', 'size 20')
    await pagerControl(page, 'Next page').click()
    await readoutShows(page, 'Page: 4. Page size: 20. Last reason: next-press', 'Next')
    await statusIs('Showing 61–80 of 95', 'Next')
    await select.selectOption('50')
    await readoutShows(page, 'Page: 2. Page size: 50. Last reason: page-size-change', 'size 50')
    await valueIs('Showing 51–95 of 95', 'size 50')
    await boundIs(page, 'Next page', true, 'on the last of 2 pages')
    return 'a select named Rows per page of 10, 20 and 50 at 16px, Value shows 41–50 of 95, size 20 keeps row 41 on page 3, Status is empty on mount and announces each range, size 50 moves to page 2 and disables Next'
  },
  async PaginationRoving(page) {
    await pagerControl(page, 'Page 5').waitFor({ timeout: 3000 })
    await rangeIs(page, '1 … 4 5 6 … 10', 'on mount')
    await pagerTargetsOk(page)
    const stops = () =>
      pager(page)
        .locator('[tabindex="0"]')
        .evaluateAll((els) =>
          (els as unknown as SegmentNode[]).map((el) => el.getAttribute('aria-label')),
        )
    const first = await stops()
    if (first.join() !== 'Page 5') throw new Error(`the Tab stops are ${first.join() || 'none'}`)
    await pagerControl(page, 'Page 5').focus()
    await page.keyboard.press('ArrowRight')
    await focusedControlIs(page, 'Page 6', 'ArrowRight from Page 5')
    await currentPageIs(page, 'Page 5', 'moving focus')
    if ((await stops()).length !== 1) throw new Error('moving focus left more than one Tab stop')
    return 'one Tab stop on Page 5, an arrow key moves focus without changing the page'
  },
  async PaginationUnknownTotal(page) {
    await readoutShows(page, 'More results follow.', 'on mount')
    const value = page.locator('.host .pagination-value')
    const valueIs = (want: string, step: string) =>
      until(
        page,
        async () => (await value.textContent())?.trim(),
        want,
        (got) => `${step}: Value reads ${got}`,
      )
    await valueIs('Page 1', 'on mount')
    await rangeIs(page, '1', 'on mount')
    await pagerTargetsOk(page)
    if (await pagerControl(page, 'Last page').count())
      throw new Error('Last renders without a total')
    await boundIs(page, 'Previous page', true, 'on page 1')
    await boundIs(page, 'Next page', false, 'on page 1')
    for (let i = 0; i < 3; i++) await pagerControl(page, 'Next page').click()
    await valueIs('Page 4', 'Next three times')
    await rangeIs(page, '1 2 3 4', 'Next three times')
    await readoutShows(page, 'No more results.', 'on page 4')
    await boundIs(page, 'Next page', true, 'without a next page')
    await focusedControlIs(page, 'Next page', 'Next once hasNextPage is false')
    await pagerControl(page, 'Previous page').click()
    await valueIs('Page 3', 'Previous')
    await boundIs(page, 'Next page', false, 'on page 3')
    return 'Value reads Page 1 without a total, no Last, the range ends at the current page, Next is enabled until hasNextPage turns false on page 4 and keeps focus, Previous moves back'
  },
  async Rating(page) {
    await ratingStar(page, '3 stars').waitFor({ timeout: 3000 })
    await ratingNamedBy(page, 'Rate this recipe')
    const names = await ratingNames(page)
    if (names.join() !== '1 star,2 stars,3 stars,4 stars,5 stars')
      throw new Error(`the stars are named ${names.join()}`)
    await checkedStarIs(page, '3 stars', 'on mount')
    await fillsAre(page, 'full:100% full:100% full:100% empty:0% empty:0%', 'on mount')
    await ratingValueIs(page, '3 out of 5', 'on mount')
    if ((await ratingGroup(page).locator('.rating-value').getAttribute('aria-hidden')) !== 'true')
      throw new Error('Value is not hidden from assistive technology')
    if ((await tabStops(page)).join() !== '3 stars')
      throw new Error(`the Tab stops are ${(await tabStops(page)).join() || 'none'}`)
    await ratingTargetsOk(page)
    await ratingStar(page, '5 stars').click()
    await checkedStarIs(page, '5 stars', 'a click on star 5')
    const clear = ratingGroup(page).locator('.rating-clear')
    if ((await clear.getAttribute('type')) !== 'button') throw new Error('Clear is not type=button')
    await clear.click()
    await checkedStarIs(page, null, 'Clear')
    await fillsAre(page, 'empty:0% empty:0% empty:0% empty:0% empty:0%', 'Clear')
    await ratingValueIs(page, '', 'Clear')
    await focusedStarIs(page, 'Clear', 'Clear')
    await until(
      page,
      () => clear.getAttribute('data-disabled'),
      '',
      (got) => `Clear without a value has data-disabled=${got}`,
    )
    if ((await tabStops(page)).join() !== '1 star')
      throw new Error(`without a value the Tab stop is ${(await tabStops(page)).join() || 'none'}`)
    return 'a group named Rate this recipe of five 32px stars named 1 star to 5 stars, 3 checked and filled, one Tab stop; a click checks 5; Clear empties it, keeps focus and disables itself'
  },
  async RatingHalf(page) {
    await ratingStar(page, '2.5 stars').waitFor({ timeout: 3000 })
    await ratingNamedBy(page, 'Sound quality')
    await readoutShows(page, 'Value: 2.5. Preview: none.', 'on mount')
    await checkedStarIs(page, '2.5 stars', 'on mount')
    await fillsAre(page, 'full:100% full:100% partial:50% empty:0% empty:0%', 'on mount')
    await ratingValueIs(page, '2.5 out of 5', 'on mount')
    await ratingTargetsOk(page)
    // The partial star draws its solid shape clipped at the fill.
    const clip = await ratingStar(page, '2.5 stars').evaluate(
      (el) =>
        (globalThis as unknown as Record<string, any>).getComputedStyle(el, '::after').clipPath,
    )
    if (!/50%/.test(clip)) throw new Error(`the half star's fill is clipped at ${clip}`)
    const four = ratingStar(page, '4 stars')
    await hoverStar(page, four, 0.25)
    await readoutShows(page, 'Value: 2.5. Preview: 3.5.', 'hover on the left half of star 4')
    await ratingValueIs(page, '3.5 out of 5', 'hover on the left half of star 4')
    await fillsAre(page, 'full:100% full:100% full:100% partial:50% empty:0%', 'hover 3.5')
    if ((await ratingGroup(page).getAttribute('data-previewing')) === null)
      throw new Error('the Root has no data-previewing while hovered')
    const style = await ratingGroup(page)
      .locator('.rating-value')
      .evaluate(
        (el) => (globalThis as unknown as Record<string, any>).getComputedStyle(el).fontStyle,
      )
    if (style !== 'italic') throw new Error(`the previewed Value is ${style}, not italic`)
    await checkedStarIs(page, '2.5 stars', 'hover')
    await hoverStar(page, four, 0.75)
    await readoutShows(page, 'Value: 2.5. Preview: 4.', 'hover on the right half of star 4')
    await page.mouse.move(0, 0)
    await readoutShows(page, 'Value: 2.5. Preview: none.', 'the pointer leaves')
    await ratingValueIs(page, '2.5 out of 5', 'the pointer leaves')
    await ratingStar(page, '2 stars').click({ position: { x: 8, y: 16 } })
    await readoutShows(page, 'Value: 1.5.', 'a click on the left half of star 2')
    await checkedStarIs(page, '1.5 stars', 'a click on the left half of star 2')
    await page.mouse.move(0, 0)
    await ratingStar(page, '1.5 stars').focus()
    await page.keyboard.press('ArrowRight')
    await checkedStarIs(page, '2 stars', 'ArrowRight from 1.5')
    await focusedStarIs(page, '2 stars', 'ArrowRight from 1.5')
    await page.keyboard.press('ArrowRight')
    await checkedStarIs(page, '2.5 stars', 'ArrowRight from 2')
    await focusedStarIs(page, '2.5 stars', 'ArrowRight from 2')
    await readoutShows(page, 'Value: 2.5.', 'ArrowRight twice')
    return 'star 3 is named 2.5 stars and half filled (clip at 50%), a hover on the halves of star 4 previews 3.5 and 4 in italics without moving the checked star, leaving ends it, a click on the left half of star 2 sets 1.5, ArrowRight moves by halves and renames the star'
  },
  async RatingForm(page) {
    await ratingStar(page, '1 star').waitFor({ timeout: 3000 })
    await ratingNamedBy(page, 'Rate your stay')
    if ((await ratingGroup(page).getAttribute('aria-required')) !== 'true')
      throw new Error('the group has no aria-required')
    const described = (await ratingGroup(page).getAttribute('aria-describedby')) ?? ''
    const descriptions: string[] = []
    for (const id of described.split(/\s+/).filter(Boolean))
      descriptions.push(((await page.locator(`[id="${id}"]`).textContent()) ?? '').trim())
    if (!descriptions.includes('From 1 star (poor) to 5 (excellent).'))
      throw new Error(`the group is described by "${descriptions.join(' ')}"`)
    await ratingTargetsOk(page)
    const submit = page.locator('.host button[type=submit]')
    await submit.click()
    await page
      .locator('.host .error', { hasText: 'Choose a rating before you send.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('Send without a rating shows no message')
      })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a rating')
    await focusedStarIs(page, '1 star', 'the blocked submit')
    await ratingStar(page, '4 stars').click()
    await checkedStarIs(page, '4 stars', 'a click on star 4')
    await submit.click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'stay=4') throw new Error(`submitted ${text}`)
    await until(
      page,
      () => page.locator('.host .error', { hasText: /\S/ }).count(),
      0,
      () => 'the message stays after a rated submit',
    )
    return 'a required group named by the Field label and described by its description; Send without a rating shows the message and focuses 1 star; star 4 submits stay=4 and the message goes'
  },
  async RatingReadOnly(page) {
    await ratingStar(page, '4 stars', 0).waitFor({ timeout: 3000 })
    await ratingNamedBy(page, 'Your last rating (read-only)', 0)
    await ratingNamedBy(page, 'Delivery (disabled until it arrives)', 1)
    if ((await ratingGroup(page, 0).getAttribute('aria-readonly')) !== 'true')
      throw new Error('the read-only group has no aria-readonly')
    if ((await ratingGroup(page, 1).getAttribute('aria-disabled')) !== 'true')
      throw new Error('the disabled group has no aria-disabled')
    await ratingTargetsOk(page)
    if ((await tabStops(page, 0)).join() !== '4 stars')
      throw new Error(`the read-only Tab stops are ${(await tabStops(page, 0)).join() || 'none'}`)
    if ((await tabStops(page, 1)).length)
      throw new Error(`the disabled group has Tab stops ${(await tabStops(page, 1)).join()}`)
    await ratingStar(page, '2 stars', 0).click()
    await checkedStarIs(page, '4 stars', 'keys and a click on the read-only group', 0)
    await ratingValueIs(page, '4 out of 5', 'the read-only group', 0)
    await ratingStar(page, '5 stars', 1).click({ force: true })
    await checkedStarIs(page, '2 stars', 'a click on the disabled group', 1)
    const frame = await ratingGroup(page, 1).evaluate(
      (el) => (globalThis as unknown as Record<string, any>).getComputedStyle(el).borderStyle,
    )
    if (frame !== 'dashed') throw new Error(`the disabled group's frame is ${frame}, not dashed`)
    return 'the read-only group keeps 4 stars and its Tab stop through a click, the disabled one has no Tab stop and ignores a click, in a dashed frame; both state it in their labels'
  },
  async RatingCustom(page) {
    await ratingGroup(page).locator('[role=radio]').nth(4).waitFor({ timeout: 3000 })
    await ratingNamedBy(page, 'How was your visit?')
    if ((await ratingGroup(page).getAttribute('aria-orientation')) !== 'vertical')
      throw new Error('the group is not aria-orientation=vertical')
    const names = await ratingNames(page)
    if (names.join() !== 'Very bad,Bad,Okay,Good,Very good')
      throw new Error(`the faces are named ${names.join()}`)
    await checkedStarIs(page, 'Good', 'on mount')
    await ratingTargetsOk(page)
    const layout = await ratingGroup(page)
      .locator('.rating-face')
      .evaluateAll((els) =>
        (
          els as unknown as {
            getBoundingClientRect(): { x: number; y: number; width: number }
            querySelector(s: string): { getBoundingClientRect(): { x: number } }
          }[]
        ).map((el) => {
          const box = el.getBoundingClientRect()
          const icon = el.querySelector('svg').getBoundingClientRect()
          return { y: box.y, iconRight: icon.x > box.x + box.width / 2 }
        }),
      )
    if (!layout.every((f, i) => i === 0 || f.y > layout[i - 1].y))
      throw new Error('the faces are not in a column')
    if (!layout.every((f) => f.iconRight))
      throw new Error('the faces are not laid out right to left')
    await ratingStar(page, 'Bad').click()
    await checkedStarIs(page, 'Bad', 'a click on Bad')
    const weight = await ratingStar(page, 'Bad').evaluate(
      (el) => (globalThis as unknown as Record<string, any>).getComputedStyle(el).fontWeight,
    )
    if (Number(weight) < 600) throw new Error(`the checked face's text weighs ${weight}`)
    return 'five faces named by their aria-label in a right-to-left column, aria-orientation=vertical; a click checks Bad in bold'
  },
  async RatingDisplay(page) {
    const root = page.locator('.host [role=img]').first()
    await root.waitFor({ timeout: 3000 })
    if ((await root.getAttribute('aria-label')) !== 'Rated 4.3 out of 5')
      throw new Error(`the image is named ${await root.getAttribute('aria-label')}`)
    const fills = (await ratingFills(page, root)).join(' ')
    if (fills !== 'full:100% full:100% full:100% full:100% partial:30%')
      throw new Error(`the stars are ${fills}`)
    await ratingTargetsOk(page)
    const inner = await root
      .locator('[tabindex], [role], button, a, input')
      .evaluateAll((els) => (els as unknown as SegmentNode[]).map((el) => el.tagName))
    if (inner.length) throw new Error(`the image holds ${inner.join(', ')}`)
    const clip = await root
      .locator('.rating-item')
      .nth(4)
      .evaluate(
        (el) =>
          (globalThis as unknown as Record<string, any>).getComputedStyle(el, '::after').clipPath,
      )
    if (!/70%/.test(clip)) throw new Error(`the fifth star's fill is clipped at ${clip}`)
    return 'one image named Rated 4.3 out of 5, four full stars and the fifth partial at 30% (clipped at 70% from the end), nothing focusable or with a role inside'
  },
  async RatingDisplayHalves(page) {
    const roots = page.locator('.host [role=img]')
    await roots.first().waitFor({ timeout: 3000 })
    const count = await roots.count()
    if (count !== 3) throw new Error(`${count} ratings, expected 3`)
    const names = await roots.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
    if (names.join() !== 'Rated 4.5 out of 5,Rated 3.5 out of 5,Rated 2 out of 3')
      throw new Error(`the ratings are named ${names.join(' / ')}`)
    const want = [
      'full full full full partial:50%',
      'full full full partial:50% empty',
      'full full empty',
    ]
    for (const [index, expected] of want.entries()) {
      const fills = (
        await roots
          .nth(index)
          .locator('.rating-item')
          .evaluateAll((els) =>
            els.map((el) => {
              const fill = el.getAttribute('data-fill')
              return fill === 'partial'
                ? `partial:${(el as HTMLElement).style.getPropertyValue('--rating-item-fill')}`
                : fill
            }),
          )
      ).join(' ')
      if (fills !== expected)
        throw new Error(`rating ${index} fills ${fills}, expected ${expected}`)
    }
    await ratingTargetsOk(page)
    return 'three images named Rated 4.5 out of 5, 3.5 out of 5 and 2 out of 3; the halves fill 50% of the partial item and the scale of three has three items'
  },
  async DirectionProvider(page) {
    const thumb = page.locator('.host input[type=range]')
    await thumb.waitFor({ timeout: 3000 })
    const now = () => thumb.getAttribute('aria-valuenow')
    const waitNow = (want: string) =>
      page.waitForFunction(
        (expected) =>
          document.querySelector('.host input[type=range]')?.getAttribute('aria-valuenow') ===
          expected,
        want,
        { timeout: 3000 },
      )
    if ((await now()) !== '30') throw new Error(`starts at ${await now()}`)
    const track = (await page.locator('.host .slider-track').boundingBox())!
    const fill = (await page.locator('.host .slider-indicator').boundingBox())!
    if (Math.abs(fill.x + fill.width - (track.x + track.width)) > 2)
      throw new Error('the fill does not end at the right edge of the track')
    if (fill.width < track.width * 0.2 || fill.width > track.width * 0.4)
      throw new Error(`the fill is ${fill.width} of ${track.width} wide at 30`)
    // ArrowLeft raises the value in right-to-left.
    await thumb.focus()
    await page.keyboard.press('ArrowLeft')
    await waitNow('31')
    await page.keyboard.press('ArrowRight')
    await waitNow('30')
    // A click near the left end is a high value.
    const control = (await page.locator('.host .slider-control').boundingBox())!
    await page.mouse.click(control.x + control.width * 0.2, control.y + control.height / 2)
    await page.waitForFunction(
      () =>
        Number(document.querySelector('.host input[type=range]')?.getAttribute('aria-valuenow')) >
        70,
      undefined,
      { timeout: 3000 },
    )
    return 'the fill ends at the right edge, ArrowLeft raises 30 to 31 and ArrowRight lowers it, a click at 20% from the left gives a value above 70'
  },
  async FileUpload(page) {
    const dropzone = page.locator('.host .file-upload-dropzone')
    await dropzone.waitFor({ timeout: 3000 })
    if ((await dropzone.getAttribute('role')) !== 'button')
      throw new Error('the Dropzone is not a button')
    if ((await dropzone.getAttribute('tabindex')) !== '0')
      throw new Error('the Dropzone is not a Tab stop')
    if ((await dropzone.getAttribute('aria-label')) !== null)
      throw new Error('the Dropzone has an aria-label over its content')
    await fileInputHidden(page)
    await fileNamesAre(page, '.file-upload-list:not([data-rejected])', ['brief.pdf'], 'on mount')
    const remove = (name: string) =>
      page.locator(`.host .file-upload-remove[aria-label="Remove ${name}"]`)
    if ((await remove('brief.pdf').getAttribute('type')) !== 'button')
      throw new Error('ItemRemove is not type=button')
    await pick(page, [
      { name: 'notes.txt', type: 'text/plain', bytes: 1200 },
      { name: 'photo.png', type: 'image/png', bytes: 2400 },
    ])
    await fileNamesAre(
      page,
      '.file-upload-list:not([data-rejected])',
      ['brief.pdf', 'notes.txt', 'photo.png'],
      'a pick of two files with multiple',
    )
    await announced(page, /2 files added/, 'a pick of two files')
    const size = await page
      .locator('.host .file-upload-item', { hasText: 'notes.txt' })
      .locator('.file-upload-size')
      .textContent()
    if (
      size?.trim() !==
      new Intl.NumberFormat(undefined, {
        style: 'unit',
        unit: 'kilobyte',
        unitDisplay: 'short',
        maximumSignificantDigits: 3,
      }).format(1.2)
    )
      throw new Error(`notes.txt reads ${size}`)
    await remove('notes.txt').click()
    await fileNamesAre(
      page,
      '.file-upload-list:not([data-rejected])',
      ['brief.pdf', 'photo.png'],
      'Remove notes.txt',
    )
    await focusedStarIs(page, 'Remove photo.png', 'Remove notes.txt')
    await announced(page, /notes\.txt removed/, 'Remove notes.txt')
    const clear = page.locator('.host .file-upload-clear')
    await clear.click()
    await until(
      page,
      () => page.locator('.host .file-upload-list').first().getAttribute('data-empty'),
      '',
      (got) => `Remove all leaves the list with data-empty=${got}`,
    )
    await focusedStarIs(page, 'Remove all', 'Remove all')
    await dropzone.focus()
    await page.keyboard.press('Tab')
    await focusedStarIs(page, 'Remove all', 'Tab from the empty Dropzone')
    return 'a Dropzone button named by its text, one hidden aria-hidden input; brief.pdf on mount, a pick of two appends them ("2 files added", 1.2 kB); Remove notes.txt removes it and moves focus to Remove photo.png; Remove all empties the list and keeps focus'
  },
  async FileUploadImages(page) {
    const trigger = page.locator('.host button', { hasText: 'Choose images' })
    await trigger.waitFor({ timeout: 3000 })
    const dropzone = page.locator('.host .file-upload-dropzone')
    if ((await dropzone.getAttribute('role')) !== null || (await dropzone.getAttribute('tabindex')))
      throw new Error('the Dropzone with a Trigger inside keeps a role or a Tab stop')
    if ((await trigger.getAttribute('type')) !== 'button')
      throw new Error('the Trigger is not type=button')
    await fileInputHidden(page)
    await pick(page, [
      { name: 'beach.png', type: 'image/png', bytes: 2000 },
      { name: 'huge.png', type: 'image/png', bytes: 1_200_000 },
      { name: 'menu.pdf', type: 'application/pdf', bytes: 2000 },
    ])
    await fileNamesAre(page, '.file-upload-grid', ['beach.png'], 'a pick of three')
    await fileNamesAre(
      page,
      '.file-upload-list[data-rejected]',
      ['huge.png', 'menu.pdf'],
      'a pick of three',
    )
    const errors = await page
      .locator('.host .file-upload-list[data-rejected] .file-upload-error')
      .evaluateAll((els) => (els as unknown as SegmentNode[]).map((el) => el.textContent ?? ''))
    if (!/smaller than 1\sMB/.test(errors[0] ?? '') || errors[1] !== 'File type not accepted')
      throw new Error(`the rejections read ${errors.join(' | ')}`)
    const preview = page.locator('.host .file-upload-tile .file-upload-preview')
    await until(
      page,
      async () => ((await preview.getAttribute('src')) ?? '').startsWith('blob:'),
      true,
      () => 'beach.png has no object URL preview',
    )
    if ((await preview.getAttribute('alt')) !== '') throw new Error('the preview is not alt=""')
    await pick(
      page,
      ['b', 'c', 'd', 'e'].map((n) => ({ name: `${n}.png`, type: 'image/png', bytes: 500 })),
    )
    await fileNamesAre(
      page,
      '.file-upload-grid',
      ['beach.png', 'b.png', 'c.png', 'd.png'],
      'four more',
    )
    await fileNamesAre(page, '.file-upload-list[data-rejected]', ['e.png'], 'four more')
    await until(
      page,
      () => page.locator('.host .file-upload').getAttribute('data-max-reached'),
      '',
      (got) => `the full Root has data-max-reached=${got}`,
    )
    await announced(page, /e\.png was not added: You can add up to 4 files/, 'four more')
    await page.locator('.host [aria-label="Dismiss e.png"]').click()
    await fileNamesAre(page, '.file-upload-list[data-rejected]', [], 'Dismiss e.png')
    return 'a Trigger inside the Dropzone is the one Tab stop; a pick of three adds beach.png with a blob: preview (alt="") and lists huge.png (over 1 MB) and menu.pdf (type) as rejected; four more fill the room to 4, reject e.png with the reason announced and set data-max-reached; Dismiss e.png removes the rejection'
  },
  async FileUploadForm(page) {
    const dropzone = page.locator('.host .file-upload-dropzone')
    await dropzone.waitFor({ timeout: 3000 })
    const ids = (await dropzone.getAttribute('aria-labelledby')) ?? ''
    const names: string[] = []
    for (const id of ids.split(/\s+/).filter(Boolean))
      names.push(((await page.locator(`[id="${id}"]`).textContent()) ?? '').trim())
    if (!names.includes('Résumé')) throw new Error(`the Dropzone is named by ${names.join(' ')}`)
    const described = (await dropzone.getAttribute('aria-describedby')) ?? ''
    const descriptions: string[] = []
    for (const id of described.split(/\s+/).filter(Boolean))
      descriptions.push(((await page.locator(`[id="${id}"]`).textContent()) ?? '').trim())
    if (!descriptions.includes('One PDF.'))
      throw new Error(`the Dropzone is described by "${descriptions.join(' ')}"`)
    const submit = page.locator('.host button[type=submit]')
    await submit.click()
    await page
      .locator('.host .error', { hasText: 'Attach your résumé before you send.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('Send without a file shows no message')
      })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a file')
    await focusedStarIs(page, 'Drop your résumé here or click to choose it', 'the blocked submit')
    if ((await dropzone.getAttribute('aria-invalid')) !== null)
      throw new Error('the Dropzone has aria-invalid')
    await pick(page, [{ name: 'cv.pdf', type: 'application/pdf', bytes: 3000 }])
    await fileNamesAre(page, '.file-upload-list:not([data-rejected])', ['cv.pdf'], 'a pick')
    await submit.click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'resume=cv.pdf') throw new Error(`submitted ${text}`)
    await until(
      page,
      () => page.locator('.host .error', { hasText: /\S/ }).count(),
      0,
      () => 'the message stays after a submit with a file',
    )
    return 'a Dropzone named by Résumé and described by One PDF.; Send without a file shows the message, focuses the Dropzone, sets no aria-invalid; cv.pdf submits resume=cv.pdf and the message goes'
  },
  async FileUploadCompact(page) {
    const trigger = page.locator('.host button', { hasText: 'Upload avatar' })
    await trigger.waitFor({ timeout: 3000 })
    if ((await trigger.getAttribute('type')) !== 'button')
      throw new Error('the Trigger is not type=button')
    if (await page.locator('.host [role=button]').count())
      throw new Error('there is a Dropzone button besides the Trigger')
    await fileInputHidden(page)
    await pick(page, [{ name: 'one.png', type: 'image/png', bytes: 800 }])
    await fileNamesAre(page, '.file-upload-inline:not([data-rejected])', ['one.png'], 'a pick')
    await pick(page, [{ name: 'two.png', type: 'image/png', bytes: 900 }])
    await fileNamesAre(
      page,
      '.file-upload-inline:not([data-rejected])',
      ['two.png'],
      'a second pick',
    )
    await pick(page, [{ name: 'notes.txt', type: 'text/plain', bytes: 900 }])
    await fileNamesAre(page, '.file-upload-inline[data-rejected]', ['notes.txt'], 'a text file')
    await fileNamesAre(page, '.file-upload-inline:not([data-rejected])', ['two.png'], 'a text file')
    await page.locator('.host [aria-label="Remove two.png"]').click()
    await fileNamesAre(page, '.file-upload-inline:not([data-rejected])', [], 'Remove two.png')
    await focusedStarIs(page, 'Upload avatar', 'Remove two.png')
    return 'a Trigger alone, no Dropzone button; a second pick replaces one.png with two.png, a text file is rejected and the value kept; Remove two.png empties it and moves focus to the Trigger'
  },
  async CalendarHeatmap(page) {
    const grid = page.locator('.host [role=grid]')
    const name = await grid.evaluate((node) => {
      const id = node.getAttribute('aria-labelledby')
      return id
        ? node.ownerDocument.getElementById(id)?.textContent?.trim()
        : node.getAttribute('aria-label')
    })
    if (name !== 'Contributions in the last year') throw new Error(`the grid is named "${name}"`)
    const today = heatmapCell(page, '2026-03-10')
    await attributeIs(today, 'tabindex', '0', 'on mount')
    await attributeIs(today, 'aria-current', 'date', 'on mount')
    const stops = await grid.locator('[role=gridcell][tabindex="0"]').count()
    if (stops !== 1) throw new Error(`${stops} cells are tab stops, not 1`)
    const label = await today.getAttribute('aria-label')
    if (!/^(\d+ contributions?|No data) on Tuesday, March 10, 2026/.test(label ?? ''))
      throw new Error(`today is named "${label}"`)
    const described = await today.evaluate((node) =>
      node.ownerDocument
        .getElementById(node.getAttribute('aria-describedby') ?? '')
        ?.textContent?.trim(),
    )
    if (!described) throw new Error('today is not described by a LegendItem')
    await heatmapKey(page, '2026-03-10', 'ArrowUp', '2026-03-09')
    await heatmapKey(page, '2026-03-09', 'ArrowLeft', '2026-03-02')
    await heatmapKey(page, '2026-03-02', 'End', '2026-03-07')
    await heatmapKey(page, '2026-03-07', 'PageUp', '2026-02-07')
    const active = page.locator('.host .heatmap-active')
    const focusedName = await heatmapCell(page, '2026-02-07').getAttribute('aria-label')
    await textIs(active, focusedName ?? '', 'the ActiveDay after PageUp')
    await page.keyboard.press('Control+End')
    await until(
      page,
      () => isFocused(today),
      true,
      () => 'Ctrl+End did not focus the range end',
    )
    if (!isHtml) {
      await heatmapCell(page, '2026-03-03').hover()
      const tip = page.locator('.tooltip')
      await tip.waitFor({ timeout: 3000 })
      await textIs(
        tip,
        (await heatmapCell(page, '2026-03-03').getAttribute('aria-label')) ?? '',
        'the Tooltip on hover',
      )
      await page.mouse.move(5, 5)
      await tip.waitFor({ state: 'detached', timeout: 3000 })
    }
    return "one tab stop on today, named by its value and date and described by its level; the arrows move a day and a week, End the week end, PageUp a month and Ctrl+End the range end; ActiveDay and the Tooltip show the cell's name"
  },
  async CalendarHeatmapRange(page) {
    const grid = page.locator('.host [role=grid]')
    await attributeIs(grid, 'data-orientation', 'vertical', 'on mount')
    const first = page.locator('.host thead [role=columnheader], .host thead th[scope=col]').first()
    await attributeIs(first, 'aria-label', 'Monday', 'firstDayOfWeek 1')
    const today = heatmapCell(page, '2026-03-10')
    await attributeIs(today, 'tabindex', '0', 'on mount')
    const size = (await today.boundingBox())!
    if (size.width < 24 || size.height < 24)
      throw new Error(`a cell is ${size.width} by ${size.height}`)
    await heatmapKey(page, '2026-03-10', 'ArrowDown', '2026-03-17')
    await heatmapKey(page, '2026-03-17', 'ArrowRight', '2026-03-18')
    await heatmapKey(page, '2026-03-18', 'Control+Home', '2026-01-01')
    await heatmapKey(page, '2026-01-01', 'ArrowUp', '2026-01-01')
    const legend = await page.locator('.host .heatmap-legend-label').allTextContents()
    if (legend.join('|') !== 'No run|Under 7 km|7 to 11 km|12 km or more')
      throw new Error(`the Legend reads ${legend.join(', ')}`)
    return 'the vertical grid from Monday with 24 px cells: Down moves a week, Right a day, Ctrl+Home the range start, which Up does not leave; the Legend names the four levels'
  },
  async CalendarHeatmapControlled(page) {
    const summary = page.locator('.host p.muted').last()
    const before = (await summary.textContent())?.trim() ?? ''
    if (!/deploys from Mar 2 to Mar 6$/.test(before))
      throw new Error(`on mount the page reads "${before}"`)
    await attributeIs(
      heatmapCell(page, '2026-03-02'),
      'aria-selected',
      'true',
      'the controlled value',
    )
    await heatmapCell(page, '2026-02-02').click()
    await heatmapCell(page, '2026-02-06').click()
    await until(
      page,
      async () => /deploys from Feb 2 to Feb 6$/.test((await summary.textContent())?.trim() ?? ''),
      true,
      () => 'two clicks did not choose Feb 2 to Feb 6',
    )
    await attributeIs(
      heatmapCell(page, '2026-03-02'),
      'aria-selected',
      'false',
      'after the new range',
    )
    await heatmapCell(page, '2026-01-12').focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    await textIs(page.locator('.host [role=status]'), 'Range selection canceled', 'Escape')
    await page.locator('.host').getByRole('button', { name: 'Clear' }).click()
    await textIs(summary, 'No days selected', 'Clear')
    return 'the page holds the range: two clicks choose Feb 2 to Feb 6 and the sum follows, Enter then Escape cancels with a status, Clear empties it'
  },
  async PromptInput(page) {
    const host = page.locator('.host')
    const field = host.getByRole('textbox', { name: 'Message' })
    const submit = host.locator('.prompt-input-submit')
    const status = host.locator('form [role=status]')
    const message = host.locator('.prompt-input-message')
    await attributeIs(submit, 'aria-label', 'Send message', 'on mount')
    await attributeIs(submit, 'aria-disabled', 'true', 'an empty field')
    const hint = await field.evaluate((node) =>
      (node.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .map((id) => node.ownerDocument.getElementById(id)?.textContent?.trim())
        .join(' '),
    )
    if (!hint.includes('Enter to send')) throw new Error(`the field is described as "${hint}"`)
    await field.click()
    await page.keyboard.type('Hello')
    await attributeIs(submit, 'aria-disabled', null, 'typing')
    await page.keyboard.press('Shift+Enter')
    await page.keyboard.type('there')
    await page.keyboard.press('Enter')
    await textIs(message.nth(1), 'Hello\nthere', 'Enter')
    await until(
      page,
      () => field.inputValue(),
      '',
      () => 'Enter did not clear the field',
    )
    await attributeIs(submit, 'data-action', 'stop', 'while the reply streams')
    await attributeIs(submit, 'aria-label', 'Stop response', 'while the reply streams')
    if (!(await isFocused(field))) throw new Error('the field lost focus on Enter')
    await submit.click()
    await attributeIs(submit, 'data-action', 'send', 'Stop')
    await textIs(status, 'Stopped', 'Stop')
    const partial = (await message.nth(2).textContent())?.trim() ?? ''
    if (partial.endsWith('markup.'))
      throw new Error(`the reply kept streaming after Stop: "${partial}"`)
    await field.focus()
    await page.keyboard.press('ArrowUp')
    await until(
      page,
      () => field.inputValue(),
      'Hello\nthere',
      () => 'ArrowUp did not recall the message',
    )
    await page.keyboard.press('Control+End')
    await page.keyboard.press('ArrowDown')
    await until(
      page,
      () => field.inputValue(),
      '',
      () => 'ArrowDown did not bring back the draft',
    )
    return 'an empty field disables Send; Shift+Enter breaks the line, Enter sends, clears and keeps focus, the Submit turns into Stop response; Stop ends the reply and announces it; ArrowUp recalls the message and ArrowDown the empty draft'
  },
  async PromptInputAttachments(page) {
    const host = page.locator('.host')
    const field = host.getByRole('textbox', { name: 'Message' })
    const sent = host.locator('p.muted').last()
    await textIs(sent, 'Nothing sent yet', 'on mount')
    await host.locator('input[type=file]').setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('notes'),
    })
    await textIs(host.locator('.prompt-input-file-name'), 'notes.txt', 'a picked file')
    await field.click()
    await page.keyboard.type('Read this')
    await page.keyboard.press('Enter')
    await until(
      page,
      () => field.inputValue(),
      'Read this\n',
      () => 'Enter did not break the line',
    )
    await textIs(sent, 'Nothing sent yet', 'Enter')
    await page.keyboard.press('Control+Enter')
    await textIs(sent, 'Sent: Read this\n with notes.txt', 'Control+Enter')
    await until(
      page,
      () => field.inputValue(),
      '',
      () => 'Control+Enter did not clear the field',
    )
    await until(
      page,
      () => host.locator('.prompt-input-file').count(),
      0,
      () => 'the files were not cleared',
    )
    return 'in mod-enter mode Enter breaks the line; Control+Enter sends the text with the picked file and clears both'
  },
  async Lightbox(page) {
    const box = await lightboxOpen(page, 'Sand dunes under a clear sky', '2 of 5')
    await page.keyboard.press('ArrowRight')
    await textIs(box.value, '3 of 5', 'ArrowRight')
    await textIs(
      box.status,
      'Image 3 of 5: A glacier between dark peaks',
      'the status after ArrowRight',
    )
    await page.keyboard.press('ArrowLeft')
    await textIs(box.value, '2 of 5', 'ArrowLeft')
    await box.next()
    await textIs(box.value, '3 of 5', 'Next')
    await touchSwipe(page, box.viewport, -160, 0)
    await textIs(box.value, '4 of 5', 'a swipe to the left')
    await touchSwipe(page, box.viewport, 160, 0)
    await textIs(box.value, '3 of 5', 'a swipe to the right')
    const zoomIn = box.control('Zoom in')
    await attributeIs(zoomIn, 'aria-disabled', 'false', 'once the image has loaded')
    await zoomIn.click()
    await attributeIs(box.dialog, 'data-zoomed', '', 'Zoom in')
    await until(
      page,
      () => zoomOf(box.image),
      1.5,
      (got) => `Zoom in: the zoom is ${got}, not 1.5`,
    )
    await box.dialog.focus()
    await page.keyboard.press('+')
    await until(
      page,
      () => zoomOf(box.image),
      2,
      (got) => `+: the zoom is ${got}, not 2`,
    )
    const panOf = () =>
      box.image.evaluate((node) => {
        const style = (node as HTMLElement).style
        return `${style.getPropertyValue('--lightbox-pan-x')} ${style.getPropertyValue('--lightbox-pan-y')}`
      })
    await page.keyboard.press('ArrowRight')
    await textIs(box.value, '3 of 5', 'ArrowRight while zoomed keeps the item')
    const before = await panOf()
    await page.keyboard.press('ArrowDown')
    await until(
      page,
      async () => (await panOf()) !== before,
      true,
      () => 'ArrowDown while zoomed did not pan',
    )
    const panned = await panOf()
    const imageBox = (await box.image.boundingBox())!
    await page.mouse.move(imageBox.x + imageBox.width / 2, imageBox.y + imageBox.height / 2)
    await page.mouse.down()
    await page.mouse.move(
      imageBox.x + imageBox.width / 2 + 60,
      imageBox.y + imageBox.height / 2 + 30,
      { steps: 6 },
    )
    await page.mouse.up()
    await until(
      page,
      async () => (await panOf()) !== panned,
      true,
      () => 'a drag while zoomed did not pan',
    )
    await page.keyboard.press('0')
    await attributeIs(box.dialog, 'data-zoomed', null, '0')
    const viewportBox = (await box.viewport.boundingBox())!
    await page.mouse.dblclick(
      viewportBox.x + viewportBox.width / 2,
      viewportBox.y + viewportBox.height / 2,
    )
    await attributeIs(box.dialog, 'data-zoomed', '', 'a double click')
    await page.mouse.dblclick(
      viewportBox.x + viewportBox.width / 2,
      viewportBox.y + viewportBox.height / 2,
    )
    await attributeIs(box.dialog, 'data-zoomed', null, 'a second double click')
    await box.dialog.getByRole('button', { name: 'Show image 5' }).click()
    await textIs(box.value, '5 of 5', 'the fifth Thumbnail')
    await attributeIs(
      box.dialog.getByRole('button', { name: 'Show image 5' }),
      'aria-current',
      'true',
      'the fifth Thumbnail',
    )
    await box.dialog.focus()
    await page.keyboard.press('Escape')
    await lightboxClosed(page, 'A forest after rain', 'Escape')
    const again = await lightboxOpen(page, 'Sunrise over a still lake', '1 of 5')
    await touchSwipe(page, again.viewport, 0, 220)
    await lightboxClosed(page, 'Sunrise over a still lake', 'a swipe down')
    return 'a Trigger opens the modal viewer at its item with focus on it; the arrows, Next and swipes change the item and the status says it; Zoom in, + and a double click zoom, ArrowRight leaves the item while zoomed, ArrowDown and a drag pan, 0 fits; a Thumbnail shows its item; Escape and a swipe down close with focus back on the thumbnail of the item shown'
  },
  async LightboxVideo(page) {
    const box = await lightboxOpen(page, 'Sunrise over a still lake', '1 of 3')
    await box.next()
    await textIs(box.value, '2 of 3', 'Next')
    const video = box.dialog.locator('video')
    if (!(await video.count())) throw new Error('the second slide has no video')
    await video.evaluate((node) => {
      const media = node as HTMLVideoElement
      media.muted = true
      void media.play().catch(() => undefined)
    })
    await until(
      page,
      () => video.evaluate((node) => (node as HTMLVideoElement).paused),
      false,
      () => 'the video did not play',
    )
    await box.next()
    await textIs(box.value, '3 of 3', 'Next past the video')
    await until(
      page,
      () => video.evaluate((node) => (node as HTMLVideoElement).paused),
      true,
      () => 'the video kept playing after its slide left',
    )
    await page.keyboard.press('Escape')
    await lightboxClosed(page, 'Sand dunes under a clear sky', 'Escape')
    return 'the video is the second slide and pauses when its slide leaves; Escape closes to the thumbnail of the item shown'
  },
  async LightboxControlled(page) {
    const state = page.locator('.host p.muted').last()
    await textIs(state, 'Closed, photo 1 of 3: Lake at dawn', 'on mount')
    await page.locator('.host').getByRole('button', { name: 'Show the last photo' }).click()
    const box = lightboxOf(page)
    await box.dialog.waitFor({ timeout: 3000 })
    await textIs(box.value, '3 of 3', 'Show the last photo')
    await textIs(state, 'Open, photo 3 of 3: Hills at dusk', 'Show the last photo')
    await page.keyboard.press('ArrowRight')
    await textIs(box.value, '1 of 3', 'ArrowRight at the last photo with loop')
    await textIs(state, 'Open, photo 1 of 3: Lake at dawn', 'ArrowRight with loop')
    await page.keyboard.press('Escape')
    await box.dialog.waitFor({ state: 'hidden', timeout: 3000 })
    await textIs(state, 'Closed, photo 1 of 3: Lake at dawn', 'Escape')
    return 'the page holds open and value: Show the last photo opens at 3 of 3, ArrowRight wraps to 1 with loop, Escape closes, and the text follows'
  },
  async Carousel(page) {
    const root = carousel(page)
    await root.waitFor({ timeout: 3000 })
    if ((await root.getAttribute('role')) !== 'region') throw new Error('the Root is not a region')
    if ((await root.getAttribute('aria-label')) !== 'Places')
      throw new Error(`the Root is named ${await root.getAttribute('aria-label')}`)
    await carouselValueIs(page, '1 of 5', 'on mount')
    await activeSlideIs(page, 'Dunes', 'on mount')
    await inertAre(page, [false, true, true, true, true], 'on mount')
    const first = page.locator('.host .carousel-slide').first()
    if ((await first.getAttribute('role')) !== 'tabpanel')
      throw new Error('a slide is not a tabpanel with a TabList')
    if ((await first.getAttribute('aria-label')) !== '1 of 5')
      throw new Error(`the first slide is named ${await first.getAttribute('aria-label')}`)
    if ((await carouselTabs(page).count()) !== 5) throw new Error('there is not one tab per page')
    await selectedTabIs(page, 'Slide 1', 'on mount')
    await carouselTargetsOk(page)
    await disabledIs(page, 'Previous slide', true, 'on the first page')
    const next = carouselControl(page, 'Next slide')
    await next.click()
    await carouselValueIs(page, '2 of 5', 'Next')
    await activeSlideIs(page, 'Glacier', 'Next')
    await slidePlaced(page, 'Glacier', 'Next')
    await inertAre(page, [true, false, true, true, true], 'Next')
    await focusedStarIs(page, 'Next slide', 'Next keeps focus')
    await disabledIs(page, 'Previous slide', false, 'after Next')
    return 'a region named Places at 1 of 5 with the other slides inert; Next scrolls to Glacier and keeps focus'
  },
  async CarouselMultiple(page) {
    await carousel(page).waitFor({ timeout: 3000 })
    await carouselValueIs(page, '1 of 3', 'on mount')
    if ((await carouselTabs(page).count()) !== 3)
      throw new Error(`${await carouselTabs(page).count()} tabs, expected one per page (3)`)
    await inertAre(page, [false, false, false, false, true, true, true, true], 'on mount')
    await carouselControl(page, 'Next slide').click()
    await carouselValueIs(page, '2 of 3', 'Next')
    await activeSlideIs(page, 'Leather belt', 'Next')
    await slidePlaced(page, 'Leather belt', 'Next')
    await carouselControl(page, 'Next slide').click()
    await carouselValueIs(page, '3 of 3', 'Next to the last page')
    await activeSlideIs(page, 'Knit beanie', 'Next to the last page')
    await carouselSettled(page, 'Next to the last page')
    await disabledIs(page, 'Next slide', true, 'on the last page')
    const tab = carouselTabs(page).nth(2)
    if ((await tab.getAttribute('aria-label')) !== 'Slides 7 to 8')
      throw new Error(`the last tab is named ${await tab.getAttribute('aria-label')}`)
    return 'three pages of eight slides with a peek of the fourth; Next moves by three to Leather belt, then to the clamped last page (Knit beanie, Next disabled); the last tab is Slides 7 to 8'
  },
  async CarouselAutoplay(page) {
    const root = carousel(page)
    await root.waitFor({ timeout: 3000 })
    const control = page.locator('.host .carousel-play')
    const nameIs = (want: string, step: string) =>
      until(
        page,
        () => control.getAttribute('aria-label'),
        want,
        (got) => `${step}: the control is named ${got}`,
      )
    const liveIs = (want: string, step: string) =>
      until(
        page,
        () => page.locator('.host .carousel-viewport').getAttribute('aria-live'),
        want,
        (got) => `${step}: the Viewport is aria-live=${got}`,
      )
    await page.mouse.move(0, 0)
    await nameIs('Stop automatic slide show', 'on mount')
    if ((await control.getAttribute('aria-pressed')) !== null)
      throw new Error('the control has aria-pressed')
    await liveIs('off', 'while rotating')
    await control.click()
    await nameIs('Start automatic slide show', 'pressing the control')
    await liveIs('polite', 'stopped')
    if ((await root.getAttribute('data-playing')) !== null)
      throw new Error('data-playing stays after the control stopped it')
    await control.click()
    await nameIs('Stop automatic slide show', 'pressing the control again')
    const before = (await page.locator('.host .carousel-value').textContent())?.trim()
    await page
      .waitForFunction(
        (was) =>
          (
            globalThis as unknown as {
              document: { querySelector(s: string): { textContent: string | null } | null }
            }
          ).document
            .querySelector('.host .carousel-value')
            ?.textContent?.trim() !== was,
        before,
        { timeout: 7000 },
      )
      .catch(() => {
        throw new Error(`rotation did not move from ${before} within the interval`)
      })
    await carouselControl(page, 'Next slide').click()
    await nameIs('Start automatic slide show', 'Next stops the rotation')
    return 'the control first, named Stop automatic slide show and without aria-pressed, the Viewport aria-live=off; a press stops it (polite), a second restarts it and the slide advances; Next stops it'
  },
  async CarouselThumbnails(page) {
    await carousel(page).waitFor({ timeout: 3000 })
    await selectedTabIs(page, 'Dunes', 'on mount')
    if ((await carouselTabs(page).first().getAttribute('aria-label')) !== null)
      throw new Error('a tab with text also gets an aria-label')
    await carouselTabs(page).filter({ hasText: 'Canyon' }).click()
    await carouselValueIs(page, '4 of 5', 'a press on Canyon')
    await activeSlideIs(page, 'Canyon', 'a press on Canyon')
    await slidePlaced(page, 'Canyon', 'a press on Canyon')
    return 'tabs named by their text; a press on Canyon shows 4 of 5'
  },
  async CarouselVertical(page) {
    const root = carousel(page)
    await root.waitFor({ timeout: 3000 })
    if ((await root.getAttribute('data-orientation')) !== 'vertical')
      throw new Error('the Root is not vertical')
    if (
      (await page.locator('.host [role=tablist]').getAttribute('aria-orientation')) !== 'vertical'
    )
      throw new Error('the TabList is not aria-orientation=vertical')
    await carouselTargetsOk(page)
    await carouselControl(page, 'Next slide').click()
    await activeSlideIs(page, 'Glacier', 'Next')
    await slidePlaced(page, 'Glacier', 'Next')
    return 'a vertical Root and TabList; Next scrolls down to Glacier'
  },
  async CarouselLoop(page) {
    await carousel(page).waitFor({ timeout: 3000 })
    await carouselValueIs(page, '1 of 3', 'on mount')
    await disabledIs(page, 'Previous slide', false, 'with loop on the first page')
    await carouselControl(page, 'Previous slide').click()
    await carouselValueIs(page, '3 of 3', 'Previous on the first page')
    await slidePlaced(page, 'Harbor', 'Previous on the first page')
    await disabledIs(page, 'Next slide', false, 'with loop on the last page')
    await carouselControl(page, 'Next slide').click()
    await carouselValueIs(page, '1 of 3', 'Next on the last page')
    await slidePlaced(page, 'Dunes', 'Next on the last page')
    return 'neither control is disabled; Previous on the first slide goes to Harbor, Next on the last back to Dunes'
  },
  async CarouselControlled(page) {
    await carousel(page).waitFor({ timeout: 3000 })
    await readoutShows(page, 'Value 0 · none yet', 'on mount')
    await carouselControl(page, 'Next slide').click()
    await readoutShows(page, 'Value 1 · next-press', 'Next')
    await carouselValueIs(page, '2 of 5', 'Next')
    await slidePlaced(page, 'Glacier', 'Next')
    await page.locator('.host button', { hasText: 'Last' }).click()
    await carouselValueIs(page, '5 of 5', 'the Last button')
    await readoutShows(page, 'Value 4 · next-press', 'the Last button')
    await slidePlaced(page, 'Forest', 'the Last button')
    await page.locator('.host button', { hasText: 'First' }).click()
    await carouselValueIs(page, '1 of 5', 'the First button')
    await slidePlaced(page, 'Dunes', 'the First button')
    return 'Next reports next-press and value 1; Last and First outside set the value and the Viewport scrolls to Forest and back to Dunes'
  },
  async CarouselCards(page) {
    const root = carousel(page)
    await root.waitFor({ timeout: 3000 })
    await carouselSettled(page, 'on mount')
    await inertAre(page, [false, false, false, false, false, false], 'offscreenSlides interactive')
    const viewport = page.locator('.host .carousel-viewport')
    const scrollLeft = () =>
      viewport.evaluate((el) => (el as unknown as { scrollLeft: number }).scrollLeft)
    const hash = () =>
      page.evaluate(() => (globalThis as unknown as { location: { hash: string } }).location.hash)
    await viewport.scrollIntoViewIfNeeded()
    const box = (await viewport.boundingBox())!
    const y = box.y + box.height / 2
    await page.mouse.move(box.x + box.width - 20, y)
    await page.mouse.down()
    // Over half the Viewport's width, past the next snap position at any stage width.
    for (let i = 1; i <= 8; i++)
      await page.mouse.move(box.x + box.width - 20 - i * box.width * 0.075, y)
    await page.mouse.up()
    await carouselSettled(page, 'after a drag')
    if ((await scrollLeft()) <= 0) throw new Error('a mouse drag did not scroll the Viewport')
    if ((await hash()) !== '') throw new Error('the click after a drag followed the link')
    await page
      .locator('.host .carousel-card')
      .first()
      .evaluate((el) => {
        ;(el as unknown as { scrollIntoView(o: object): void }).scrollIntoView({ block: 'nearest' })
      })
    await carouselSettled(page, 'scrolling back')
    await page.locator('.host .carousel-card').first().click()
    await until(page, hash, '#scroll-snap', (got) => `a click without a drag leads to "${got}"`)
    // The fourth card is wholly out of view at the start at every stage width.
    const link = page.locator('.host .carousel-card').nth(3)
    const inView = () =>
      link.evaluate((el) => {
        const node = el as unknown as {
          getBoundingClientRect(): { left: number; right: number }
          closest(s: string): { getBoundingClientRect(): { left: number; right: number } }
        }
        const r = node.getBoundingClientRect()
        const v = node.closest('.carousel-viewport').getBoundingClientRect()
        return r.left >= v.left - 1 && r.right <= v.right + 1
      })
    await link.focus()
    await until(page, inView, true, () => 'the focused fourth card is not scrolled into view')
    await carouselSettled(page, 'focus on the fourth card')
    await page.waitForTimeout(500)
    if (!(await inView())) throw new Error('the focused fourth card is scrolled out of view again')
    return 'no card is inert; a mouse drag scrolls without following the link under it; a focused card off-screen scrolls into view; a plain click follows the link'
  },
  async Sidebar(page) {
    const { root, panel, handle, trigger } = sidebarOf(page)
    const host = page.locator('.host')
    const dashboard = host.getByRole('link', { name: 'Dashboard' })
    const named = async (scope: Scope) => {
      await attributeIs(
        scope.getByRole('link', { name: 'Dashboard' }),
        'aria-current',
        'page',
        'on mount',
      )
      if ((await scope.getByRole('navigation', { name: 'Main' }).count()) !== 1)
        throw new Error('there is no navigation named Main')
    }
    if (isNarrow(page)) {
      await sidebarDrawer(page, trigger, 'Sidebar', named)
      return 'a navigation named Main with Dashboard the current page; under the drawer query the Trigger opens a modal dialog that keeps Tab inside and closes on Escape with focus back on the Trigger'
    }
    await named(host)
    await attributeIs(root, 'data-open', '', 'on mount')
    await trigger.click()
    await attributeIs(root, 'data-collapsed', 'rail', 'a press on the Trigger')
    await attributeIs(trigger, 'aria-expanded', 'false', 'the rail')
    await attributeIs(dashboard, 'aria-current', 'page', 'the rail')
    if ((await host.getByRole('link', { name: 'Dashboard' }).count()) !== 1)
      throw new Error('the rail lost the name of Dashboard')
    await host.getByRole('button', { name: 'Projects' }).click()
    await attributeIs(host.locator('.sidebar-submenu'), 'data-flyout', '', 'Projects in the rail')
    await page.keyboard.press('Escape')
    await attributeIs(
      host.getByRole('button', { name: 'Projects' }),
      'aria-expanded',
      'false',
      'Escape in the flyout',
    )
    await trigger.click()
    await attributeIs(root, 'data-collapsed', null, 'a second press')
    await page.locator('body').click({ position: { x: 1, y: 1 } })
    await page.keyboard.press('Control+b')
    await attributeIs(root, 'data-collapsed', 'rail', 'Control+B')
    await page.keyboard.press('Control+b')
    await attributeIs(root, 'data-open', '', 'Control+B again')
    await attributeIs(handle, 'aria-valuenow', '256', 'on mount')
    await handle.focus()
    await page.keyboard.press('ArrowRight')
    await attributeIs(handle, 'aria-valuenow', '264', 'ArrowRight')
    await page.keyboard.press('Home')
    await attributeIs(handle, 'aria-valuenow', '192', 'Home')
    // The panel's width transition moves the handle: the drag starts where it ends.
    await until(
      page,
      async () => Math.round((await panel.boundingBox())!.width),
      192,
      (got) => `after Home the panel is ${got}px wide, not 192`,
    )
    const box = (await handle.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 5 })
    await page.mouse.up()
    await until(
      page,
      async () => {
        const now = Number(await handle.getAttribute('aria-valuenow'))
        return Math.abs(now - 232) <= 2 ? 'about 232' : String(now)
      },
      'about 232',
      (got) => `a drag of 40px gave ${got}, not about 232`,
    )
    await until(
      page,
      async () => Math.round((await panel.boundingBox())!.width),
      Number(await handle.getAttribute('aria-valuenow')),
      (got) => `the panel is ${got}px wide, not the handle's value`,
    )
    await page.keyboard.press('Enter')
    await attributeIs(root, 'data-collapsed', 'rail', 'Enter on the handle')
    await page.keyboard.press('Enter')
    await attributeIs(root, 'data-open', '', 'Enter again')
    return 'a navigation named Main with Dashboard the current page; the Trigger and Control+B collapse to the rail and back, the rail keeps the names and opens Projects as a flyout that Escape closes; the handle is 256, ArrowRight 264, Home 192, a drag of 40px widens the panel, Enter collapses and restores'
  },
  async SidebarRight(page) {
    const { root, panel } = sidebarOf(page)
    const trigger = page.locator('.host').getByRole('button', { name: 'On this page', exact: true })
    await attributeIs(root, 'data-side', 'end', 'on mount')
    if (isNarrow(page)) {
      await sidebarDrawer(page, trigger, 'On this page')
      return 'on the end side; under the drawer query the Trigger opens a modal dialog that keeps Tab inside and closes on Escape with focus back on the Trigger'
    }
    await trigger.click()
    await attributeIs(root, 'data-collapsed', 'hidden', 'a press on the Trigger')
    await attributeIs(panel, 'inert', '', 'the hidden panel')
    await attributeIs(page.locator('.host .sidebar-handle'), 'hidden', '', 'the hidden panel')
    await trigger.click()
    await attributeIs(panel, 'inert', null, 'a second press')
    return 'on the end side; the Trigger hides the panel completely (inert, the handle hidden) and shows it again'
  },
  async SidebarPersisted(page) {
    const { root, handle, trigger } = sidebarOf(page)
    await page.evaluate(() => localStorage.removeItem('sidebar-persisted-example'))
    if (isNarrow(page)) {
      await sidebarDrawer(page, trigger, 'Sidebar')
      return 'under the drawer query the Trigger opens a modal dialog that closes on Escape'
    }
    await handle.focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await attributeIs(handle, 'aria-valuenow', '272', 'two ArrowRight')
    await trigger.click()
    await attributeIs(root, 'data-collapsed', 'rail', 'a press on the Trigger')
    // The first frame that shows the sidebar after the reload, sampled before it is painted.
    await page.addInitScript(`(() => {
      const tick = () => {
        const root = document.querySelector('hamur-island .sidebar')
        const panel = document.querySelector('hamur-island .sidebar-panel')
        if (!root || !panel) return requestAnimationFrame(tick)
        window.__sidebarFirstFrame = {
          collapsed: root.getAttribute('data-collapsed'),
          width: Math.round(panel.getBoundingClientRect().width),
        }
      }
      requestAnimationFrame(tick)
    })()`)
    await page.reload()
    await attributeIs(sidebarOf(page).root, 'data-collapsed', 'rail', 'after a reload')
    const first = (await page.evaluate('window.__sidebarFirstFrame')) as {
      collapsed: string | null
      width: number
    } | null
    const settled = Math.round(
      await sidebarOf(page).panel.evaluate(
        (el) => (el as HTMLElement).getBoundingClientRect().width,
      ),
    )
    if (!first || first.collapsed !== 'rail' || first.width !== settled)
      throw new Error(
        `the first frame after a reload shows ${JSON.stringify(first)}, not the rail at ${settled}px`,
      )
    await until(
      page,
      () =>
        sidebarOf(page).root.evaluate((el) =>
          (el as HTMLElement).style.getPropertyValue('--sidebar-width'),
        ),
      '272px',
      (got) => `after a reload the width is ${got}, not 272px`,
    )
    await sidebarOf(page).trigger.click()
    await attributeIs(sidebarOf(page).root, 'data-open', '', 'expanding after the reload')
    await page.evaluate(() => localStorage.removeItem('sidebar-persisted-example'))
    return 'a width of 272 and the rail come back after a reload, from local storage, the rail already on the first frame'
  },
  async SidebarRailTooltips(page) {
    const { root, trigger } = sidebarOf(page)
    const home = page.locator('.host').getByRole('link', { name: 'Home' })
    const tooltip = page.locator('.tooltip')
    await attributeIs(root, 'data-collapsed', 'rail', 'on mount')
    await home.hover()
    await tooltip.waitFor({ timeout: 3000 })
    if ((await tooltip.textContent())?.trim() !== 'Home')
      throw new Error('the tooltip does not say Home')
    await page.mouse.move(0, 0)
    await tooltip.waitFor({ state: 'detached', timeout: 3000 })
    await trigger.click()
    await attributeIs(root, 'data-open', '', 'a press on the Trigger')
    await home.hover()
    await page.waitForTimeout(800)
    if (await tooltip.count()) throw new Error('the expanded sidebar shows a tooltip')
    return 'in the rail Home shows a tooltip saying Home on hover; expanded, no tooltip'
  },
  async Splitter(page) {
    const separator = splitterSeparator(page)
    await separator.waitFor({ timeout: 3000 })
    await valueNowIs(separator, '35', 'on mount')
    await attributeIs(separator, 'tabindex', '0', 'on mount')
    await attributeIs(separator, 'aria-orientation', 'vertical', 'in a horizontal Root')
    await attributeIs(separator, 'aria-valuemin', '20', 'on mount')
    await attributeIs(separator, 'aria-valuemax', '70', 'on mount')
    await attributeIs(separator, 'aria-valuetext', '35%', 'on mount')
    const files = splitterPanel(page, 0)
    await attributeIs(separator, 'aria-controls', await files.getAttribute('id'), 'on mount')
    if ((await page.locator('.host').getByRole('separator', { name: 'Files' }).count()) !== 1)
      throw new Error('the Separator is not named Files by its primary panel')
    if ((await page.locator('.host .splitter').getAttribute('role')) !== null)
      throw new Error('the Root has a role')
    await separatorHitAreaOk(separator, false)
    await separator.focus()
    await page.keyboard.press('ArrowRight')
    await valueNowIs(separator, '36', 'ArrowRight')
    await page.keyboard.press('End')
    await valueNowIs(separator, '70', 'End')
    await until(
      page,
      () =>
        splitterPanel(page, 1).evaluate(
          (el) =>
            (globalThis as unknown as Record<string, any>).getComputedStyle(el).flexGrow as string,
        ),
      '30',
      (got) => `End: the Editor panel's flex-grow is ${got}, expected 30`,
    )
    await page.keyboard.press('Home')
    await valueNowIs(separator, '20', 'Home')
    await page.locator('.host .splitter-pane').first().click()
    const shared = await splitterShared(separator)
    await dragSeparator(page, separator, shared * 0.2, 0)
    await valueNearIs(separator, 40, 'a drag of 20%')
    await separatorFocusedQuietly(separator, 'after a drag')
    await page.keyboard.press('ArrowLeft')
    await valueNearIs(separator, 39, 'ArrowLeft after a drag')
    return 'a separator named Files at 35 (20 to 70) controlling its panel; ArrowRight moves it by 1, End and Home go to 70 and 20; a drag of 20% moves it to 40 and leaves focus on it without a ring'
  },
  async SplitterVertical(page) {
    const separator = splitterSeparator(page)
    await separator.waitFor({ timeout: 3000 })
    await valueNowIs(separator, '60', 'on mount')
    await attributeIs(separator, 'aria-orientation', 'horizontal', 'in a vertical Root')
    await attributeIs(separator, 'data-orientation', 'horizontal', 'in a vertical Root')
    await attributeIs(page.locator('.host .splitter'), 'data-orientation', 'vertical', 'on mount')
    await separatorHitAreaOk(separator, true)
    const shared = await splitterShared(separator)
    await dragSeparator(page, separator, 0, -shared * 0.2)
    await valueNearIs(separator, 40, 'a drag up by 20%')
    return 'a horizontal line in a vertical Root at 60; a drag up by 20% moves it to 40'
  },
  async SplitterThree(page) {
    const first = splitterSeparator(page, 0)
    const second = splitterSeparator(page, 1)
    await first.waitFor({ timeout: 3000 })
    await valueNowIs(first, '25', 'on mount')
    await valueNowIs(second, '50', 'on mount')
    const named = page.locator('.host').getByRole('separator')
    if ((await named.and(page.getByRole('separator', { name: 'Inbox' })).count()) !== 1)
      throw new Error('the first Separator is not named Inbox by the heading')
    if ((await named.and(page.getByRole('separator', { name: 'Message' })).count()) !== 1)
      throw new Error('the second Separator is not named Message by the heading')
    await attributeIs(first, 'aria-valuemin', '20', 'the first line')
    await attributeIs(first, 'aria-valuemax', '40', 'the first line')
    await attributeIs(second, 'aria-valuemin', '45', 'the second line, Details at most 30')
    await attributeIs(second, 'aria-valuemax', '60', 'the second line, Details at least 15')
    await second.focus()
    await page.keyboard.press('End')
    await valueNowIs(second, '60', 'End on the second line')
    await valueNowIs(first, '25', 'End on the second line')
    await page.keyboard.press('Home')
    await valueNowIs(second, '45', 'Home on the second line')
    await first.focus()
    await page.keyboard.press('End')
    await valueNowIs(first, '40', 'End on the first line')
    return 'lines named Inbox and Message by the headings, each with its own panel range (20 to 40, 45 to 60); End and Home stop at the limits of every panel'
  },
  async SplitterCollapsible(page) {
    const separator = splitterSeparator(page)
    await separator.waitFor({ timeout: 3000 })
    const sidebar = splitterPanel(page, 0)
    const toggle = page.locator('.host button', { hasText: 'Sidebar' })
    await valueNowIs(separator, '35', 'on mount')
    await attributeIs(separator, 'aria-valuemin', '14', 'collapsible to 14')
    await attributeIs(separator, 'aria-controls', 'splitter-sidebar', 'on mount')
    await attributeIs(toggle, 'aria-expanded', 'true', 'on mount')
    await attributeIs(toggle, 'aria-controls', 'splitter-sidebar', 'on mount')
    await separator.focus()
    await page.keyboard.press('Enter')
    await valueNowIs(separator, '14', 'Enter')
    await attributeIs(sidebar, 'data-collapsed', '', 'Enter')
    await attributeIs(sidebar, 'inert', null, 'collapsed to a rail')
    await attributeIs(toggle, 'aria-expanded', 'false', 'Enter')
    if ((await page.locator('.host').getByRole('link', { name: 'Drafts' }).count()) !== 1)
      throw new Error('the rail link Drafts lost its name')
    await page.keyboard.press('Enter')
    await valueNowIs(separator, '35', 'Enter again')
    await attributeIs(sidebar, 'data-collapsed', null, 'Enter again')
    await separator.dblclick()
    await valueNowIs(separator, '14', 'a double-click')
    // Within the system's double-click interval the next two clicks count as the third and fourth.
    await page.waitForTimeout(600)
    await separator.dblclick()
    await valueNowIs(separator, '35', 'a second double-click')
    await toggle.click()
    await valueNowIs(separator, '14', 'the Sidebar button')
    await attributeIs(toggle, 'aria-expanded', 'false', 'the Sidebar button')
    await toggle.click()
    await valueNowIs(separator, '35', 'the Sidebar button again')
    await attributeIs(toggle, 'aria-expanded', 'true', 'the Sidebar button again')
    return 'Enter, a double-click and the Sidebar button (actionsRef) collapse the sidebar to a 14% rail that stays usable (data-collapsed, not inert, its links named) and restore it to 35; the button follows with aria-expanded'
  },
  async SplitterNested(page) {
    const outer = splitterSeparator(page, 0)
    const inner = splitterSeparator(page, 1)
    await outer.waitFor({ timeout: 3000 })
    await valueNowIs(outer, '30', 'on mount')
    await valueNowIs(inner, '65', 'on mount')
    await attributeIs(outer, 'aria-orientation', 'vertical', 'the outer line')
    await attributeIs(inner, 'aria-orientation', 'horizontal', 'the inner line')
    await inner.focus()
    await page.keyboard.press('ArrowDown')
    await valueNowIs(inner, '66', 'ArrowDown on the inner line')
    await valueNowIs(outer, '30', 'ArrowDown on the inner line')
    return 'the outer line at 30 and the inner one at 65 move on their own: a key on the inner line leaves the outer one alone'
  },
  async SplitterPixel(page) {
    const separator = splitterSeparator(page)
    await separator.waitFor({ timeout: 3000 })
    await attributeIs(separator, 'tabindex', '0', 'on mount')
    const sidebar = splitterPanel(page, 0)
    const main = splitterPanel(page, 1)
    const root = page.locator('.host .splitter')
    const setWidth = (w: number) =>
      root.evaluate((el, px) => {
        ;(el as unknown as { style: { width: string } }).style.width = `${px}px`
      }, w)
    await panelWidthNear(sidebar, 140, 'defaultSize 140px')
    const width = (await root.boundingBox())!.width
    await setWidth(width - 30)
    await panelWidthNear(sidebar, 140, 'the box 30px narrower')
    await setWidth(width)
    await panelWidthNear(sidebar, 140, 'the box back to its width')
    await separator.focus()
    await page.keyboard.press('Home')
    await panelWidthNear(sidebar, 100, 'Home to minSize 100px')
    await page.keyboard.press('End')
    await panelWidthNear(sidebar, 200, 'End to maxSize 200px')
    if ((await main.boundingBox())!.width < 119)
      throw new Error('the main panel is under its minSize of 120px')
    return 'the sidebar starts at 140px and keeps it while the box narrows by 30px and grows back (preserve-pixel-size); Home and End take it to 100 and 200px'
  },
  async SplitterControlled(page) {
    const separator = splitterSeparator(page)
    await separator.waitFor({ timeout: 3000 })
    await valueNowIs(separator, '50', 'on mount')
    await readoutShows(page, 'Code 50% · Preview 50% · none yet', 'on mount')
    await separator.focus()
    await page.keyboard.press('ArrowRight')
    await valueNowIs(separator, '51', 'ArrowRight')
    await readoutShows(page, 'Code 51% · Preview 49% · keyboard', 'ArrowRight')
    await page.locator('.host button', { hasText: '30 / 70' }).click()
    await valueNowIs(separator, '30', 'the 30 / 70 button')
    await readoutShows(page, 'Code 30% · Preview 70% · keyboard', 'the 30 / 70 button')
    const shared = await splitterShared(separator)
    await dragSeparator(page, separator, shared * 0.2, 0)
    await valueNearIs(separator, 50, 'a drag of 20%')
    await readoutShows(page, '· drag', 'a drag of 20%')
    return 'ArrowRight reports 51 / 49 with reason keyboard; the 30 / 70 button sets value and the line follows; a drag reports reason drag'
  },
  async SplitterPersist(page) {
    const separator = splitterSeparator(page)
    const cookie = () =>
      page.evaluate(
        () => (globalThis as unknown as { document: { cookie: string } }).document.cookie,
      )
    try {
      await separator.waitFor({ timeout: 3000 })
      await valueNowIs(separator, '40', 'on mount')
      await readoutShows(page, 'Nothing saved yet', 'on mount')
      await separator.focus()
      await page.keyboard.press('ArrowRight')
      await valueNowIs(separator, '41', 'ArrowRight')
      await readoutShows(page, 'Saved 41 / 59', 'ArrowRight')
      const saved = decodeURIComponent((await cookie()).match(/splitter-layout=([^;]*)/)?.[1] ?? '')
      if (!/"list":41\b/.test(saved)) throw new Error(`the cookie holds ${saved || 'nothing'}`)
      if (ssr) return 'ArrowRight commits 41 / 59 and writes it to the cookie'
      await page.reload()
      await page
        .locator('.host [role=separator][aria-valuenow="41"]')
        .waitFor({ timeout: 20000 })
        .catch(() => {
          throw new Error('after a reload the layout is not 41 / 59')
        })
      await readoutShows(page, 'Saved 41 / 59', 'after a reload')
      return 'ArrowRight commits 41 / 59 and writes it to the cookie; after a reload defaultValue reads it back'
    } finally {
      await page.context().clearCookies()
    }
  },
  async Breadcrumb(page) {
    await breadcrumbNav(page).waitFor({ timeout: 3000 })
    // The web Root is a custom element that takes the navigation role.
    const rootIsNav = await breadcrumbNav(page).evaluate(
      (el, html) =>
        html
          ? (el as unknown as BreadcrumbNode).getAttribute('role') === 'navigation'
          : (el as unknown as BreadcrumbNode).tagName === 'NAV',
      isHtml(),
    )
    if (!rootIsNav) throw new Error('the Root is not a nav')
    await breadcrumbLevelsAre(page, ['Home', 'Components', 'Navigation', 'Breadcrumb'], 'on mount')
    await breadcrumbSeparatorsOk(page, 3, '/')
    const current = await breadcrumbCurrent(page)
    if (current.join() !== 'span page Breadcrumb')
      throw new Error(`aria-current is on ${current.join(', ') || 'nothing'}`)
    const pageAttrs = await breadcrumbNav(page)
      .locator('[aria-current]')
      .evaluate((el) =>
        ['role', 'aria-disabled', 'tabindex'].filter((a) =>
          (el as unknown as BreadcrumbNode).hasAttribute(a),
        ),
      )
    if (pageAttrs.length) throw new Error(`the Page has ${pageAttrs.join(', ')}`)
    for (const [name, href] of [
      ['Home', '#home'],
      ['Components', '#components'],
      ['Navigation', '#navigation'],
    ]) {
      const link = breadcrumbNav(page).getByRole('link', { name, exact: true })
      if ((await link.getAttribute('href')) !== href)
        throw new Error(`${name} is not a link to ${href}`)
    }
    await breadcrumbTabOrder(page, ['Home', 'Components', 'Navigation'])
    return 'a nav named Breadcrumb with 4 list items and 3 hidden "/" separators; the Page span carries aria-current="page" with no role, aria-disabled or tabindex; Tab stops on the 3 links and leaves the trail'
  },
  async BreadcrumbCollapsed(page) {
    await breadcrumbNav(page).waitFor({ timeout: 3000 })
    await breadcrumbLevelsAre(page, ['Home', '…', 'Breadcrumb', 'API'], 'on mount')
    await breadcrumbSeparatorsOk(page, 3, '/')
    const current = await breadcrumbCurrent(page)
    if (current.join() !== 'span page API')
      throw new Error(`aria-current is on ${current.join(', ') || 'nothing'}`)
    const trigger = breadcrumbNav(page).getByRole('button', { name: 'Show hidden levels' })
    if ((await trigger.count()) !== 1) throw new Error('no button named Show hidden levels')
    if ((await trigger.locator('[aria-hidden=true]').textContent())?.trim() !== '…')
      throw new Error('the Ellipsis inside the button is not a hidden …')
    await breadcrumbTabOrder(page, ['Home', 'Show hidden levels', 'Breadcrumb'])
    await trigger.click()
    const menu = page.getByRole('menu')
    await menu.waitFor({ timeout: 3000 })
    const hidden = await menu
      .getByRole('menuitem')
      .evaluateAll((els) =>
        (els as unknown as BreadcrumbNode[]).map(
          (el) =>
            `${el.tagName.toLowerCase()} ${el.getAttribute('href')} ${(el.textContent ?? '').trim()}`,
        ),
      )
    const want = ['a #docs Docs', 'a #components Components', 'a #navigation Navigation']
    if (hidden.join() !== want.join())
      throw new Error(`the menu lists ${hidden.join(', ')}, expected ${want.join(', ')}`)
    return 'six levels collapse to Home / … / Breadcrumb / API with API as the Page; the ellipsis button is named "Show hidden levels" and is a Tab stop; a click opens a menu of Docs, Components and Navigation as links'
  },
  async BreadcrumbCustomSeparator(page) {
    await breadcrumbNav(page).waitFor({ timeout: 3000 })
    await breadcrumbLevelsAre(page, ['Home', 'Settings', 'Account', 'Security'], 'on mount')
    await breadcrumbSeparatorsOk(page, 3, null)
    for (const name of ['Home', 'Settings', 'Account']) {
      if ((await breadcrumbNav(page).getByRole('link', { name, exact: true }).count()) !== 1)
        throw new Error(`no link named exactly ${name}`)
    }
    const flip = () =>
      breadcrumbNav(page)
        .locator('.breadcrumb-icon')
        .first()
        .evaluate(
          (el) =>
            (globalThis as unknown as Record<string, any>).getComputedStyle(el).transform as string,
        )
    if ((await flip()) !== 'none') throw new Error('the chevron is flipped in a left-to-right page')
    await breadcrumbNav(page).evaluate((el) =>
      (el as unknown as BreadcrumbNode).setAttribute('dir', 'rtl'),
    )
    try {
      await until(
        page,
        flip,
        'matrix(-1, 0, 0, 1, 0, 0)',
        (got) => `in dir="rtl" the chevron's transform is ${got}`,
      )
    } finally {
      await breadcrumbNav(page).evaluate((el) =>
        (el as unknown as BreadcrumbNode).removeAttribute('dir'),
      )
    }
    return 'three hidden separators hold the chevron icon alone and stay out of the link names; under dir="rtl" the chevron flips'
  },
  async BreadcrumbRouter(page) {
    await breadcrumbNav(page).waitFor({ timeout: 3000 })
    await breadcrumbLevelsAre(page, ['Home', 'Projects', 'Base UI', 'Settings'], 'on mount')
    const settings = breadcrumbNav(page).getByRole('link', { name: 'Settings' })
    if ((await settings.getAttribute('href')) !== '/projects/base-ui/settings')
      throw new Error('Settings has no href of its route')
    await attributeIs(settings, 'aria-current', 'page', 'on mount')
    await attributeIs(settings, 'data-active', '', 'on mount')
    const current = await breadcrumbCurrent(page)
    if (current.join() !== 'a page Settings')
      throw new Error(`aria-current is on ${current.join(', ') || 'nothing'}`)
    const before = page.url()
    await breadcrumbNav(page).getByRole('link', { name: 'Projects' }).click()
    await readoutShows(page, 'Route /projects', 'a click on Projects')
    await breadcrumbLevelsAre(page, ['Home', 'Projects'], 'a click on Projects')
    await attributeIs(
      breadcrumbNav(page).getByRole('link', { name: 'Projects' }),
      'aria-current',
      'page',
      'a click on Projects',
    )
    await attributeIs(
      breadcrumbNav(page).getByRole('link', { name: 'Home' }),
      'aria-current',
      null,
      'a click on Projects',
    )
    if (page.url() !== before) throw new Error(`a click navigated to ${page.url()}`)
    await page.locator('.host button', { hasText: 'Open Settings' }).click()
    await breadcrumbLevelsAre(page, ['Home', 'Projects', 'Base UI', 'Settings'], 'Open Settings')
    await breadcrumbNav(page).getByRole('link', { name: 'Home' }).focus()
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Route /', 'Enter on Home')
    await breadcrumbLevelsAre(page, ['Home'], 'Enter on Home')
    if (page.url() !== before) throw new Error(`Enter navigated to ${page.url()}`)
    return 'the links render as the app link with their route as href and the last one active (aria-current, data-active); a click on Projects and Enter on Home change the route in the app without a page load'
  },
  async ColorPicker(page) {
    const trigger = page.locator('.host .color-picker-trigger')
    await trigger.waitFor({ timeout: 3000 })
    const value = page.locator('.host .color-picker-value')
    await textIs(value, '#6699cc', 'on mount')
    if ((await trigger.getAttribute('aria-haspopup')) !== 'dialog')
      throw new Error('the Trigger has no aria-haspopup=dialog')
    if ((await trigger.getAttribute('aria-label')) !== 'Choose color, blue')
      throw new Error(`the Trigger is named ${await trigger.getAttribute('aria-label')}`)
    if (
      !(await textsOf(page, await trigger.getAttribute('aria-labelledby'))).includes('Accent color')
    )
      throw new Error('the Trigger is not labelled by the Field label')
    if (
      (
        await textsOf(
          page,
          await page.locator('.host [role=group]').first().getAttribute('aria-labelledby'),
        )
      ).join(' ') !== 'Accent color'
    )
      throw new Error('the group is not named by the Field label')
    await trigger.click()
    const dialog = page.locator('[role=dialog]')
    await dialog.waitFor({ timeout: 3000 })
    if (
      (await textsOf(page, await dialog.getAttribute('aria-labelledby'))).join(' ') !==
      'Accent color'
    )
      throw new Error('the dialog is not named by the Field label')
    await settled(page, '[role=dialog]')
    await colorTargetsOk(page, '[role=dialog]')
    const x = colorRange(dialog, 'Saturation')
    const y = colorRange(dialog, 'Brightness')
    await focusedStarIs(page, 'Saturation', 'the popup opens')
    if ((await x.getAttribute('aria-roledescription')) !== '2D slider')
      throw new Error('the area input is not a 2D slider')
    if ((await y.getAttribute('tabindex')) !== '-1') throw new Error('the y input is a Tab stop')
    await page.keyboard.press('ArrowUp')
    await focusedStarIs(page, 'Brightness', 'ArrowUp on the x input')
    await valueNowIs(y, '81', 'ArrowUp on the x input')
    await textIs(value, '#679bcf', 'ArrowUp on the x input')
    const hue = colorRange(dialog, 'Hue')
    await valueNowIs(hue, '210', 'the hue slider')
    await valueNowIs(colorRange(dialog, 'Alpha'), '1', 'the alpha slider')
    const input = dialog.locator('input[aria-label="Color"]')
    await inputValueIs(input, '#679bcf', 'the Input')
    await input.fill('#e5484d')
    await textIs(value, '#679bcf', 'typing before a commit')
    await input.press('Enter')
    await textIs(value, '#e5484d', 'Enter in the Input')
    const presets = dialog.locator('[role=radiogroup][aria-label="Presets"]')
    await checkedSwatchIs(presets, 'red', 'the preset equal to the value')
    await presets.locator('[role=radio][aria-label="green"]').click()
    await textIs(value, '#46a758', 'a press on the green preset')
    await checkedSwatchIs(presets, 'green', 'a press on the green preset')
    if (!(await dialog.isVisible())) throw new Error('a preset press closed the popup')
    return 'a Trigger named Choose color, blue and by Accent color opens a dialog named Accent color on the Saturation input; ArrowUp moves to Brightness and emits #679bcf; the Input commits #e5484d on Enter; the green preset sets #46a758 and keeps the popup'
  },
  async ColorPickerInline(page) {
    const group = page.locator('.host [role=group][aria-label="Background"]')
    await group.waitFor({ timeout: 3000 })
    if (await page.locator('.host [aria-haspopup]').count())
      throw new Error('the inline picker has a Trigger')
    await colorTargetsOk(page)
    const x = colorRange(group, 'Saturation')
    const y = colorRange(group, 'Brightness')
    for (const [input, orientation] of [
      [x, 'horizontal'],
      [y, 'vertical'],
    ] as const)
      if ((await input.getAttribute('aria-orientation')) !== orientation)
        throw new Error(`an area input is not ${orientation}`)
    if ((await x.getAttribute('aria-valuetext')) !== 'Saturation: 50%, Brightness: 80%, blue')
      throw new Error(`the area reads ${await x.getAttribute('aria-valuetext')}`)
    await readoutShows(page, 'Committed: #6699cc', 'on mount')
    await x.focus()
    await page.keyboard.press('End')
    await valueNowIs(x, '100', 'End')
    await readoutShows(page, 'Committed: #0066cc', 'End')
    const area = page.locator('.host .color-picker-area')
    await pressAt(area, 0.25, 0.25)
    const near = async () => {
      const [sx, sy] = [Number(await valueNow(x)), Number(await valueNow(y))]
      return Math.abs(sx - 25) <= 1 && Math.abs(sy - 75) <= 1 ? 'near' : `${sx}, ${sy}`
    }
    await until(page, near, 'near', (got) => `a press at a quarter of the area set ${got}`)
    await focusedStarIs(page, 'Background, Saturation', 'a press on the area')
    await until(
      page,
      async () => (await page.locator('.host .muted').textContent())?.includes('#0066cc'),
      false,
      () => 'a press did not commit',
    )
    const input = group.locator('input[aria-label="Color"]')
    await input.fill('#ff0000')
    await input.press('Enter')
    await readoutShows(page, 'Committed: #ff0000', 'Enter in the Input')
    await valueNowIs(colorRange(group, 'Hue'), '0', 'the Input set red')
    const swatch = group.locator('[role=img]')
    await until(
      page,
      () => swatch.getAttribute('aria-label'),
      'vibrant red',
      (got) => `the swatch is named ${got}`,
    )
    const dropper = group.locator('.color-picker-eye-dropper')
    if ((await dropper.getAttribute('aria-label')) !== 'Pick a color from the screen')
      throw new Error(`the EyeDropper is named ${await dropper.getAttribute('aria-label')}`)
    if ((await dropper.getAttribute('type')) !== 'button')
      throw new Error('the EyeDropper is not type=button')
    return 'a group named Background with no Trigger; two area inputs, horizontal and vertical, read Saturation: 50%, Brightness: 80%, blue; End commits #0066cc; a press at a quarter sets 25 and 75 and commits; the Input commits #ff0000 and moves the hue to 0; the swatch names vibrant red; the EyeDropper is a named button'
  },
  async ColorPickerOklch(page) {
    const group = page.locator('.host [role=group][aria-label="Brand green"]')
    await group.waitFor({ timeout: 3000 })
    const x = colorRange(group, 'Chroma')
    const y = colorRange(group, 'Lightness')
    await valueNowIs(x, '0.15', 'on mount')
    await valueNowIs(y, '70', 'on mount')
    const values = group.locator('.color-picker-value')
    await textIs(values.nth(0), 'oklch(70% 0.15 150)', 'on mount')
    if (!(await values.nth(1).textContent())?.startsWith('color(display-p3 '))
      throw new Error(`the second Value reads ${await values.nth(1).textContent()}`)
    const thumb = group.locator('.color-picker-area .color-picker-thumb')
    if ((await thumb.getAttribute('data-out-of-gamut')) !== null)
      throw new Error('the thumb is out of gamut on mount')
    await x.focus()
    await page.keyboard.press('End')
    await valueNowIs(x, '0.4', 'End')
    await until(
      page,
      () => thumb.getAttribute('data-out-of-gamut'),
      '',
      () => 'chroma 0.4 does not mark the thumb out of gamut',
    )
    if ((await computed(thumb, 'borderStyle')) !== 'dashed')
      throw new Error('the out-of-gamut thumb is not dashed')
    const mapped = (await values.nth(0).textContent())?.trim() ?? ''
    const chroma = Number(mapped.match(/^oklch\(\S+ (\S+) /)?.[1])
    if (!(chroma > 0.15 && chroma < 0.4)) throw new Error(`chroma 0.4 emits ${mapped}`)
    await page.keyboard.press('Home')
    await valueNowIs(x, '0', 'Home')
    await until(
      page,
      () => thumb.getAttribute('data-out-of-gamut'),
      null,
      () => 'chroma 0 keeps the thumb out of gamut',
    )
    return `Chroma and Lightness on the area at 0.15 and 70; Value reads oklch(70% 0.15 150) and color(display-p3 …); End sets chroma 0.4, dashes the thumb with data-out-of-gamut and emits ${mapped} mapped into Display P3; Home clears it`
  },
  async ColorPickerWheel(page) {
    const group = page.locator('.host [role=group][aria-label="Highlight"]')
    await group.waitFor({ timeout: 3000 })
    const hue = colorRange(group, 'Hue')
    await valueNowIs(hue, '210', 'on mount')
    await colorTargetsOk(page)
    const value = group.locator('.color-picker-value')
    const thumb = group.locator('.color-picker-wheel-thumb')
    await hue.focus()
    await page.keyboard.press('ArrowRight')
    await valueNowIs(hue, '211', 'ArrowRight')
    await page.keyboard.press('Home')
    await valueNowIs(hue, '0', 'Home')
    await textIs(value, '#cc6666', 'Home')
    const top = await thumb.evaluate((el) => (el as unknown as HTMLElement).style.top)
    if (top !== '0%') throw new Error(`hue 0 puts the thumb at top ${top}`)
    await page.keyboard.press('End')
    await valueNowIs(hue, '360', 'End')
    await textIs(value, '#cc6666', 'End')
    await pressAt(page.locator('.host .color-picker-wheel'), 1, 0.5)
    await until(
      page,
      async () => Math.abs(Number(await valueNow(hue)) - 90) <= 1,
      true,
      () => `a press at 3 o'clock does not set the hue to 90`,
    )
    return 'one Hue input at 210; ArrowRight 211, Home 0 (#cc6666, the thumb at the top), End 360 (still #cc6666); a press at 3 o’clock sets 90'
  },
  async ColorPickerChannels(page) {
    const group = page.locator('.host [role=group][aria-label="Text color"]')
    await group.waitFor({ timeout: 3000 })
    const channel = (name: string) => group.locator(`input[aria-label="${name}"]`)
    const input = group.locator('input[aria-label="Color"]')
    for (const [name, want] of [
      ['Red', '102'],
      ['Green', '153'],
      ['Blue', '204'],
    ]) {
      await inputValueIs(channel(name), want, `${name} on mount`)
      if ((await channel(name).getAttribute('aria-roledescription')) !== 'Number field')
        throw new Error(`${name} is not a number field`)
    }
    await channel('Red').fill('300')
    await page.keyboard.press('Tab')
    await inputValueIs(channel('Red'), '255', 'Red 300 on blur')
    await inputValueIs(input, '#ff99cc', 'Red 300 on blur')
    await group.locator('.toggle', { hasText: 'RGB' }).click()
    await inputValueIs(input, 'rgb(255 153 204)', 'the RGB format')
    if (
      (await group.locator('.toggle', { hasText: 'RGB' }).getAttribute('aria-pressed')) !== 'true'
    )
      throw new Error('RGB is not pressed')
    await group.locator('.toggle', { hasText: 'HSL' }).click()
    await until(
      page,
      async () => (await input.inputValue()).startsWith('hsl('),
      true,
      () => 'the HSL format does not write hsl()',
    )
    return 'Red, Green and Blue are number fields at 102, 153 and 204; Red 300 clamps to 255 on blur (#ff99cc); RGB writes rgb(255 153 204); HSL writes hsl()'
  },
  async ColorPickerForm(page) {
    const group = page.locator('.host [role=group]').first()
    await group.waitFor({ timeout: 3000 })
    if (
      (await textsOf(page, await group.getAttribute('aria-labelledby'))).join(' ') !== 'Brand color'
    )
      throw new Error('the group is not named by the Field label')
    await colorTargetsOk(page)
    const submit = page.locator('.host button[type=submit]')
    await submit.click()
    await page
      .locator('.host .error', { hasText: 'Choose a brand color before you send.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('Send without a color shows no message')
      })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a color')
    await focusedStarIs(page, 'Color', 'the blocked submit')
    await group.locator('[role=radio][aria-label="vibrant blue"]').click()
    await inputValueIs(group.locator('input[aria-label="Color"]'), '#0090ff', 'the blue preset')
    await submit.click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'brand=#0090ff') throw new Error(`submitted ${text}`)
    await until(
      page,
      () => page.locator('.host .error', { hasText: /\S/ }).count(),
      0,
      () => 'the message stays after a submit with a color',
    )
    return 'a group named Brand color; Send without a color shows the message and focuses the Input; the vibrant blue preset fills #0090ff, submits brand=#0090ff and the message goes'
  },
  async ColorSwatchPicker(page) {
    const group = page.locator('.host [role=radiogroup]')
    await group.waitFor({ timeout: 3000 })
    if (
      (await textsOf(page, await group.getAttribute('aria-labelledby'))).join(' ') !==
      'Accent token'
    )
      throw new Error('the group is not named by Accent token')
    const names = await group
      .locator('[role=radio]')
      .evaluateAll((els) =>
        (els as unknown as SegmentNode[]).map((el) => el.getAttribute('aria-label')),
      )
    if (names.join() !== 'Danger,Warning,Caution,Success,Info,Brand')
      throw new Error(`the swatches are named ${names.join()}`)
    await colorTargetsOk(page)
    await checkedSwatchIs(group, 'Info', 'on mount')
    const stops = await group
      .locator('[role=radio][tabindex="0"]')
      .evaluateAll((els) =>
        (els as unknown as SegmentNode[]).map((el) => el.getAttribute('aria-label')),
      )
    if (stops.join() !== 'Info') throw new Error(`the Tab stops are ${stops.join() || 'none'}`)
    await readoutShows(page, 'Selected: Info (#0090ff)', 'on mount')
    await group.locator('[role=radio][aria-label="Success"]').click()
    await checkedSwatchIs(group, 'Success', 'a press on Success')
    await readoutShows(page, 'Selected: Success (#46a758)', 'a press on Success')
    if ((await computed(group.locator('[aria-checked="true"]'), 'boxShadow')) === 'none')
      throw new Error('the checked swatch has no ring')
    return 'a radio group named Accent token of six 32px swatches named by their tokens, Info checked and the one Tab stop; a press checks Success, which has a ring'
  },
  async ColorSwatchPickerForm(page) {
    const group = page.locator('.host [role=radiogroup]')
    await group.waitFor({ timeout: 3000 })
    if (
      (await textsOf(page, await group.getAttribute('aria-labelledby'))).join(' ') !==
      'Accent token'
    )
      throw new Error('the group is not named by the Field label')
    await colorTargetsOk(page)
    const submit = page.locator('.host button[type=submit]')
    await submit.click()
    await page
      .locator('.host .error', { hasText: 'Choose an accent token before you save.' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('Save without a token shows no message')
      })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a token')
    await group.locator('[role=radio][aria-label="Success"]').click()
    await checkedSwatchIs(group, 'Success', 'a press on Success')
    await submit.click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'accent=#46a758') throw new Error(`submitted ${text}`)
    await until(
      page,
      () => page.locator('.host .error', { hasText: /\S/ }).count(),
      0,
      () => 'the message stays after a save with a token',
    )
    return 'a group named Accent token; Save without a token shows the message and submits nothing; Success checked submits accent=#46a758 and the message goes'
  },
  async ColorSwatchPickerGrid(page) {
    const group = page.locator('.host [role=radiogroup]')
    await group.waitFor({ timeout: 3000 })
    const radio = (name: string) => group.locator(`[role=radio][aria-label="${name}"]`)
    await colorTargetsOk(page)
    await checkedSwatchIs(group, 'Blue', 'on mount')
    await attributeIs(radio('Yellow'), 'aria-disabled', 'true', 'on mount')
    const rows = await group
      .locator('[role=radio]')
      .evaluateAll(
        (els) =>
          new Set((els as unknown as SegmentNode[]).map((el) => el.getBoundingClientRect().top))
            .size,
      )
    if (rows !== 2) throw new Error(`the swatches are on ${rows} rows, expected 2`)
    await radio('Yellow').click({ force: true })
    await checkedSwatchIs(group, 'Blue', 'a press on the disabled Yellow')
    await radio('Orange').click()
    await checkedSwatchIs(group, 'Orange', 'a press on Orange')
    await page.keyboard.press('ArrowRight')
    await checkedSwatchIs(group, 'Lime', 'ArrowRight on Orange skips Yellow')
    await readoutShows(page, 'Selected: Lime (#bdee63)', 'ArrowRight on Orange')
    await radio('Gray').click()
    await checkedSwatchIs(group, 'Gray', 'a press on Gray')
    await page.keyboard.press('ArrowRight')
    await checkedSwatchIs(group, 'Gray', 'ArrowRight on the last swatch')
    return 'twelve swatches on two rows, Blue checked; the disabled Yellow ignores a press and ArrowRight from Orange lands on Lime; ArrowRight on Gray stays on Gray'
  },
  async Tree(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    if ((await tree.getAttribute('aria-label')) !== 'Files')
      throw new Error('the tree is not named Files')
    const shown = (await treeTexts(tree)).join()
    if (shown !== 'src,components,index.ts,public,package.json,README.md')
      throw new Error(`the visible items are ${shown}`)
    await treeAttributeIs(treeItem(tree, 'index.ts'), 'aria-selected', 'true', 'on mount')
    await treeItem(tree, 'README.md').click()
    await treeAttributeIs(
      treeItem(tree, 'README.md'),
      'aria-selected',
      'true',
      'a click on README.md',
    )
    await treeAttributeIs(
      treeItem(tree, 'index.ts'),
      'aria-selected',
      'false',
      'a click on README.md',
    )
    await page.keyboard.press('Home')
    await focusedTreeItemIs(page, 'src', 'Home')
    await page.keyboard.press('ArrowRight')
    await focusedTreeItemIs(page, 'components', 'ArrowRight on the open src')
    const folder = treeItem(tree, 'components')
    await treeAttributeIs(folder, 'aria-expanded', 'false', 'before ArrowRight')
    await page.keyboard.press('ArrowRight')
    await treeAttributeIs(folder, 'aria-expanded', 'true', 'ArrowRight on components')
    await page.keyboard.press('ArrowRight')
    await focusedTreeItemIs(page, 'Button.tsx', 'ArrowRight on the open components')
    if ((await treeItem(tree, 'Button.tsx').getAttribute('aria-level')) !== '3')
      throw new Error('Button.tsx is not at level 3')
    const indent = async (name: string) =>
      parseFloat(await computed(treeItem(tree, name).locator('.tree-row').first(), 'paddingLeft'))
    if (!((await indent('Button.tsx')) > (await indent('components'))))
      throw new Error('the level 3 row is not indented past its parent')
    return 'six visible items, index.ts selected; a click selects README.md; Home and Right open and enter parents; level 3 indents past level 2'
  },
  async TreeCheckbox(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    await readoutShows(page, 'Checked: mozzarella', 'on mount')
    const cheese = treeItem(tree, 'Cheese')
    await treeAttributeIs(cheese, 'aria-checked', 'mixed', 'on mount')
    if ((await computed(cheese.locator('.tree-check-dash').first(), 'display')) === 'none')
      throw new Error('the mixed parent shows no dash')
    await treeItem(tree, 'Parmesan').click()
    await treeAttributeIs(cheese, 'aria-checked', 'true', 'a click on Parmesan')
    await readoutShows(page, 'parmesan', 'a click on Parmesan')
    if ((await computed(cheese.locator('.tree-check-mark').first(), 'display')) === 'none')
      throw new Error('the checked parent shows no check mark')
    await page.keyboard.press('ArrowDown')
    await focusedTreeItemIs(page, 'Vegetables', 'ArrowDown from Parmesan')
    await page.keyboard.press(' ')
    for (const name of ['Vegetables', 'Olives', 'Peppers', 'Onions'])
      await treeAttributeIs(
        treeItem(tree, name),
        'aria-checked',
        'true',
        `Space on Vegetables (${name})`,
      )
    await treeItem(tree, 'Cheese').locator('.tree-check').first().click()
    for (const name of ['Cheese', 'Mozzarella', 'Parmesan'])
      await treeAttributeIs(
        treeItem(tree, name),
        'aria-checked',
        'false',
        `a click on the checked Cheese box (${name})`,
      )
    return 'Cheese starts mixed with a dash; checking Parmesan checks Cheese; Space on Vegetables checks its three children; a click on the checked Cheese box unchecks its branch'
  },
  async TreeLazy(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    const reports = treeItem(tree, 'Reports')
    await treeAttributeIs(reports, 'aria-expanded', 'false', 'on mount')
    await reports.locator('.tree-row').first().click()
    await treeAttributeIs(reports, 'aria-busy', 'true', 'a click on Reports')
    await treeAttributeIs(reports, 'aria-expanded', 'true', 'the load of Reports')
    await treeItem(tree, 'Q1 2026.pdf').waitFor({ timeout: 3000 })
    const drafts = treeItem(tree, 'Drafts')
    await drafts.locator('.tree-row').first().click()
    await treeAttributeIs(drafts, 'aria-expanded', null, 'the empty load of Drafts')
    await treeAttributeIs(
      drafts.locator('.tree-toggle').first(),
      'data-leaf',
      '',
      'the empty load of Drafts',
    )
    return 'Reports is busy while it loads, then opens with its two files; the empty Drafts turns into a leaf'
  },
  async TreeMove(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    if (
      (await treeTexts(tree)).join() !== 'Inbox,Report.pdf,Invoice.pdf,Archive,Minutes.txt,Notes.md'
    )
      throw new Error(`the items are ${(await treeTexts(tree)).join()}`)
    if (
      (await treeItem(tree, 'Notes.md').locator('.tree-row').first().getAttribute('draggable')) !==
      'true'
    )
      throw new Error('the rows are not draggable')
    await treeItem(tree, 'Notes.md').click()
    await page.keyboard.press('ControlOrMeta+X')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await focusedTreeItemIs(page, 'Archive', 'ArrowUp twice from Notes.md')
    await page.keyboard.press('ControlOrMeta+V')
    await until(
      page,
      () => treeTexts(treeItem(tree, 'Archive')),
      ['Minutes.txt', 'Notes.md'],
      (got) => `Ctrl+V on Archive: Archive holds ${got.join()}`,
    )
    await treeItem(tree, 'Report.pdf')
      .locator('.tree-row')
      .first()
      .dragTo(treeItem(tree, 'Archive').locator('.tree-row').first())
    await until(
      page,
      async () => (await treeTexts(treeItem(tree, 'Archive'))).includes('Report.pdf'),
      true,
      () => 'dropping Report.pdf on Archive did not move it inside',
    )
    return 'Ctrl+X on Notes.md and Ctrl+V on Archive move it inside; dragging Report.pdf onto Archive moves it inside'
  },
  async TreeVirtualized(page) {
    const tree = page.locator('.host [role=tree][aria-labelledby="tree-virtual-label"]')
    await tree.waitFor({ timeout: 3000 })
    const rendered = await tree.locator('[role=treeitem]').count()
    if (rendered >= 100) throw new Error(`${rendered} rows rendered`)
    if ((await treeItem(tree, 'Folder 1').getAttribute('aria-setsize')) !== '50')
      throw new Error('the rows do not tell the size of their level')
    await tree.locator('[role=treeitem][aria-level="2"]').first().click()
    await focusedTreeItemIs(page, 'File 1.txt', 'a click on File 1.txt')
    await page.keyboard.press('Home')
    await focusedTreeItemIs(page, 'Folder 1', 'Home')
    await page.keyboard.press('PageDown')
    await focusedTreeItemIs(page, 'File 10.txt', 'PageDown')
    await page.keyboard.press('End')
    await focusedTreeItemIs(page, 'Folder 50', 'End (the last row was not mounted)')
    await page.keyboard.press('ArrowRight')
    await treeAttributeIs(
      treeItem(tree, 'Folder 50'),
      'aria-expanded',
      'true',
      'ArrowRight on Folder 50',
    )
    await page.keyboard.press('ArrowRight')
    await focusedTreeItemIs(page, 'File 1.txt', 'ArrowRight on the open Folder 50')
    const level = await page.evaluate(
      () =>
        (globalThis as unknown as Record<string, any>).document.activeElement?.getAttribute(
          'aria-level',
        ) as string | undefined,
    )
    if (level !== '2') throw new Error(`the focused file is at level ${level}`)
    return `${rendered} of 70 visible rows rendered; Home, PageDown and End reach unmounted rows; Right opens Folder 50 and enters it`
  },
  async TreeSelect(page) {
    await selectValueIs(page, 'Choose a folder')
    await page.locator('.host .select').click()
    const tree = page.locator('[role=tree][aria-label="Folders"]')
    await tree.waitFor({ timeout: 3000 })
    await selectExpanded(page, 'true', 'a click on the trigger')
    if ((await page.locator('.host .select').getAttribute('aria-haspopup')) !== 'tree')
      throw new Error('the trigger does not say it opens a tree')
    await focusedTreeItemIs(page, 'Documents', 'opening without a value')
    await page.keyboard.press('ArrowDown')
    await focusedTreeItemIs(page, 'Work', 'ArrowDown')
    await page.keyboard.press('ArrowRight')
    await treeAttributeIs(treeItem(tree, 'Work'), 'aria-expanded', 'true', 'ArrowRight on Work')
    await page.keyboard.press('ArrowRight')
    await focusedTreeItemIs(page, 'Reports', 'ArrowRight on the open Work')
    await page.keyboard.press('Enter')
    await selectExpanded(page, 'false', 'Enter on Reports')
    await selectValueIs(page, 'Reports')
    await page.waitForFunction(() =>
      (globalThis as unknown as Record<string, any>).document.activeElement?.classList.contains(
        'select',
      ),
    )
    await page.keyboard.press('Enter')
    await tree.waitFor({ timeout: 3000 })
    await focusedTreeItemIs(page, 'Reports', 'reopening with Reports picked')
    return 'the trigger opens a tree with focus on Documents; the arrows reach Reports inside Work; Enter picks it, closes and names it; reopening focuses it'
  },
  async TreeSelectFilter(page) {
    await page.locator('.host .select').click()
    const tree = page.locator('[role=tree][aria-label="Places"]')
    await tree.waitFor({ timeout: 3000 })
    const input = page.locator('.tree-select-input')
    await page.waitForFunction(() =>
      (globalThis as unknown as Record<string, any>).document.activeElement?.classList.contains(
        'tree-select-input',
      ),
    )
    await input.pressSequentially('ly')
    await until(
      page,
      () => treeTexts(tree),
      ['Europe', 'France', 'Lyon'],
      (got) => `"ly" shows ${got.join()}`,
    )
    if ((await treeItem(tree, 'Lyon').getAttribute('data-match')) === null)
      throw new Error('Lyon is not marked as a match')
    if ((await treeItem(tree, 'France').getAttribute('data-match')) !== null)
      throw new Error('the ancestor France is marked as a match')
    await input.fill('zzz')
    await page
      .locator('.tree-select-empty', { hasText: 'No places found' })
      .waitFor({ timeout: 3000 })
    await input.fill('tok')
    await until(
      page,
      () => treeTexts(tree),
      ['Asia', 'Japan', 'Tokyo'],
      (got) => `"tok" shows ${got.join()}`,
    )
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowDown')
    await treeAttributeIs(treeItem(tree, 'Tokyo'), 'data-highlighted', '', 'ArrowDown three times')
    await page.keyboard.press('Enter')
    await selectExpanded(page, 'false', 'Enter on Tokyo')
    await selectValueIs(page, 'Tokyo')
    return 'the input keeps focus; "ly" leaves Lyon with its ancestors and marks only Lyon; no match shows the empty text; ArrowDown highlights Tokyo and Enter picks it'
  },
  async TreeSelectForm(page) {
    await selectValueIs(page, 'Choose regions')
    await page.locator('.host button[type=submit]').click()
    await page.locator('.host .error').filter({ hasText: /\S/ }).waitFor({ timeout: 3000 })
    if (await page.locator('.host .output').count()) throw new Error('submitted without a region')
    if (
      (
        await textsOf(page, await page.locator('.host .select').getAttribute('aria-labelledby'))
      ).join(' ') !== 'Regions'
    )
      throw new Error('the trigger is not named by the Field label')
    await page.locator('.host .select').click()
    const tree = page.locator('[role=tree][aria-label="Regions"]')
    await tree.waitFor({ timeout: 3000 })
    await treeItem(tree, 'Americas').locator('.tree-check').first().click()
    await treeAttributeIs(
      treeItem(tree, 'Canada'),
      'aria-checked',
      'true',
      'a click on the Americas box',
    )
    await selectExpanded(page, 'true', 'a check in a multiple tree select')
    await page.keyboard.press('Escape')
    await selectExpanded(page, 'false', 'Escape')
    await selectValueIs(page, 'Canada, Mexico')
    await page.locator('.host button[type=submit]').click()
    const output = page.locator('.host .output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'regions=canada&regions=mexico') throw new Error(`submitted ${text}`)
    if (
      (await page.locator('.host .tree-select-clear').getAttribute('aria-label')) !==
      'Clear regions'
    )
      throw new Error('the clear button is not named')
    await page.locator('.host .tree-select-clear').click()
    await selectValueIs(page, 'Choose regions')
    return 'required blocks an empty submit; checking Americas checks its countries and keeps the popup open; the form submits the checked leaves; Clear empties the value'
  },
  async EmojiPicker(page) {
    const grid = page.locator('.host [role=grid]')
    await grid.waitFor({ timeout: 3000 })
    const search = page.locator('.host input[type=search]')
    const cell = (name: string) => grid.locator(`[role=gridcell][aria-label="${name}"]`)
    await cell('grinning face').waitFor({ timeout: 3000 })
    await until(
      page,
      () => grid.locator('[role=gridcell][tabindex="0"]').count(),
      1,
      (got) => `the grid has ${got} tab stops`,
    )
    await readoutShows(page, 'Last emoji: none', 'on mount')
    await until(
      page,
      () => page.locator('.host .emoji-picker-category').count(),
      10,
      (got) => `the category bar lists ${got} groups`,
    )
    const viewport = page.locator('.host .emoji-picker-viewport')
    await viewport.evaluate((el) => (el.scrollTop = el.scrollHeight))
    await cell('party parrot').waitFor({ timeout: 3000 })
    await grid.locator('[role=gridcell][aria-label^="flag:"]').first().waitFor({ timeout: 3000 })
    await viewport.evaluate((el) => (el.scrollTop = 0))
    await cell('grinning face').waitFor({ timeout: 3000 })
    await search.click()
    await page.keyboard.type('pepperoni')
    await until(
      page,
      () => grid.locator('[role=gridcell]').count(),
      1,
      (got) => `the search "pepperoni" shows ${got} emoji`,
    )
    await until(
      page,
      () => page.locator('.host [role=status]').textContent(),
      '1 emoji found',
      (got) => `the status says "${got}"`,
    )
    await page.keyboard.press('ArrowDown')
    await until(
      page,
      () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? ''),
      'pizza',
      (got) => `Down from the search focuses "${got}"`,
    )
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Last emoji: pizza', 'Enter on pizza')
    await page.keyboard.press('x')
    await focusIsOn(search, 'a printable key in the grid')
    return 'the full emoji set in ten groups, scrolled to its custom last emoji; a grid of named emoji with one tab stop; typing filters and announces the count; Down enters the grid, Enter chooses, a printable key returns to the search'
  },
  async EmojiPickerPopover(page) {
    const open = page.locator('.host button', { hasText: 'Add a reaction' })
    await open.click()
    const grid = page.locator('[role=grid]')
    await grid.waitFor({ timeout: 3000 })
    await page.locator('input[type=search]').fill('pepperoni')
    await grid.locator('[role=gridcell][aria-label="pizza"]').click()
    await until(
      page,
      () => grid.count(),
      0,
      (got) => `the popover stays open after a choice (${got} grids)`,
    )
    await focusIsOn(page.locator('.host button').first(), 'the choice')
    return 'a press on an emoji closes the popover and returns focus to its trigger'
  },
  async GridList(page) {
    const grid = page.locator('.host [role=grid]')
    await grid.waitFor({ timeout: 3000 })
    if ((await grid.getAttribute('aria-label')) !== 'Files')
      throw new Error('the grid is not named Files')
    const shown = (await gridTexts(grid)).join()
    if (shown !== 'Report.pdf,Invoice.pdf,Notes.md,Photo.jpg')
      throw new Error(`the rows are ${shown}`)
    await treeAttributeIs(gridRow(grid, 'Report.pdf'), 'aria-selected', 'true', 'on mount')
    if ((await grid.locator('[role=gridcell]').count()) !== 4)
      throw new Error('a row does not hold one gridcell')
    await gridRow(grid, 'Invoice.pdf').locator('.grid-list-text').click()
    await treeAttributeIs(
      gridRow(grid, 'Invoice.pdf'),
      'aria-selected',
      'true',
      'a press on Invoice.pdf',
    )
    await treeAttributeIs(
      gridRow(grid, 'Report.pdf'),
      'aria-selected',
      'false',
      'a press on Invoice.pdf',
    )
    await focusedRowIs(page, 'Invoice.pdf', 'a press on Invoice.pdf')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Opened Invoice.pdf', 'Enter on Invoice.pdf')
    await grid.getByRole('button', { name: 'Delete Photo.jpg' }).click()
    await readoutShows(page, 'Deleted Photo.jpg', 'a press on Delete Photo.jpg')
    await until(
      page,
      async () => (await gridTexts(grid)).join(),
      'Report.pdf,Invoice.pdf,Notes.md',
      (got) => `after deleting Photo.jpg the rows are ${got}`,
    )
    return 'four rows of one cell each, Report.pdf selected; a press selects Invoice.pdf and Enter opens it; Delete removes a row'
  },
  async GridListMultiple(page) {
    const grid = page.locator('.host [role=grid]')
    await grid.waitFor({ timeout: 3000 })
    if ((await grid.getAttribute('aria-multiselectable')) !== 'true')
      throw new Error('the grid is not multiselectable')
    await readoutShows(page, 'Selected: ada', 'on mount')
    await gridRow(grid, 'Grace Hopper').locator('.grid-list-text').click()
    await readoutShows(page, 'Selected: ada, grace', 'a press on Grace Hopper')
    const alan = gridRow(grid, 'Alan Turing')
    if ((await alan.getAttribute('aria-disabled')) !== 'true')
      throw new Error('Alan Turing is not disabled')
    await alan.locator('.grid-list-text').click()
    await focusedRowIs(page, 'Alan Turing', 'a press on the disabled Alan Turing')
    await readoutShows(page, 'Selected: ada, grace', 'a press on the disabled Alan Turing')
    await page.keyboard.press('ControlOrMeta+A')
    await readoutShows(page, 'Selected: ada, grace, katherine, edsger', 'Ctrl+A')
    await page.keyboard.press('ControlOrMeta+A')
    await readoutShows(page, 'Selected: none', 'Ctrl+A with every row selected')
    await gridRow(grid, 'Katherine Johnson').locator('.grid-list-check').click()
    await readoutShows(page, 'Selected: katherine', 'a press on the Katherine Johnson box')
    if (
      (await computed(
        gridRow(grid, 'Katherine Johnson').locator('.grid-list-check svg'),
        'visibility',
      )) !== 'visible'
    )
      throw new Error('the checked box shows no check mark')
    return 'a press toggles Grace Hopper; the disabled Alan Turing takes focus but not the selection; Ctrl+A selects the enabled rows and clears them; the box toggles Katherine Johnson'
  },
  async GridListLayout(page) {
    const grid = page.locator('.host [role=grid]')
    await grid.waitFor({ timeout: 3000 })
    if ((await grid.getAttribute('data-layout')) !== 'grid')
      throw new Error('the layout is not grid')
    const names = await gridTexts(grid)
    if (names.join() !== 'Dawn,Harbor,Forest,Desert,City,Snow,Garden,Coast')
      throw new Error(`the cards are ${names.join()}`)
    const tops = await grid
      .locator('[role=row]')
      .evaluateAll((els) =>
        els.map((el) =>
          Math.round(
            (el as unknown as { getBoundingClientRect(): { top: number } }).getBoundingClientRect()
              .top,
          ),
        ),
      )
    const columns = tops.filter((top) => top === tops[0]).length
    if (columns < 2) throw new Error(`the cards do not wrap into columns (${columns})`)
    await treeAttributeIs(gridRow(grid, 'Forest'), 'aria-selected', 'true', 'on mount')
    await gridRow(grid, 'Dawn').locator('.grid-list-text').click()
    await focusedRowIs(page, 'Dawn', 'a press on Dawn')
    await page.keyboard.press('ArrowDown')
    await focusedRowIs(page, names[columns], `ArrowDown with ${columns} columns`)
    return `eight cards in ${columns} columns, Forest selected; Down keeps the column`
  },
  async GridListMove(page) {
    const grid = page.locator('.host [role=grid]')
    await grid.waitFor({ timeout: 3000 })
    const order = () => gridTexts(grid)
    if ((await order()).join() !== 'Intro,River Song,Night Drive,Morning Light,Outro')
      throw new Error(`the rows are ${(await order()).join()}`)
    const handle = gridRow(grid, 'Outro').locator('.grid-list-handle')
    if ((await handle.getAttribute('draggable')) !== 'true')
      throw new Error('the handle is not draggable')
    if ((await gridRow(grid, 'Outro').getAttribute('draggable')) === 'true')
      throw new Error('the row is draggable beside its handle')
    await gridRow(grid, 'Intro').locator('.grid-list-text').click()
    await page.keyboard.press('ControlOrMeta+X')
    await until(
      page,
      () => grid.getAttribute('data-moving'),
      '',
      () => 'Ctrl+X did not start a move',
    )
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await focusedRowIs(page, 'Night Drive', 'ArrowDown twice from Intro')
    await page.keyboard.press('ControlOrMeta+V')
    await until(
      page,
      async () => (await order()).join(),
      'River Song,Night Drive,Intro,Morning Light,Outro',
      (got) => `Ctrl+V on Night Drive: the rows are ${got}`,
    )
    await focusedRowIs(page, 'Intro', 'the move of Intro')
    await handle.dragTo(gridRow(grid, 'River Song'), { targetPosition: { x: 40, y: 4 } })
    await until(
      page,
      async () => (await order()).join(),
      'Outro,River Song,Night Drive,Intro,Morning Light',
      (got) => `dragging Outro onto the top of River Song: the rows are ${got}`,
    )
    return 'the handle is the drag source; Ctrl+X on Intro and Ctrl+V on Night Drive move it after; dragging Outro by its handle onto the top half of River Song moves it first'
  },
  async GridListVirtualized(page) {
    const grid = page.locator('.host [role=grid][aria-labelledby="grid-list-virtual-label"]')
    await grid.waitFor({ timeout: 3000 })
    if ((await grid.getAttribute('aria-rowcount')) !== '1000')
      throw new Error('the grid does not tell its row count')
    const rendered = await grid.locator('[role=row]').count()
    if (rendered >= 100) throw new Error(`${rendered} rows rendered`)
    await gridRow(grid, 'Message 0001').locator('.grid-list-text').click()
    await focusedRowIs(page, 'Message 0001', 'a press on Message 0001')
    await page.keyboard.press('End')
    await focusedRowIs(page, 'Message 1000', 'End (the last row was not mounted)')
    const index = await page.evaluate(
      () =>
        (globalThis as unknown as Record<string, any>).document.activeElement?.getAttribute(
          'aria-rowindex',
        ) as string | undefined,
    )
    if (index !== '1000') throw new Error(`the last row's aria-rowindex is ${index}`)
    return `${rendered} of 1,000 rows rendered, aria-rowcount 1000; End reaches rows that were not mounted`
  },
  async DataTable(page) {
    const table = page.locator('.host table')
    await table.waitFor({ timeout: 3000 })
    if ((await page.getByRole('table', { name: /^Members/ }).count()) !== 1)
      throw new Error('the table is not named by its caption')
    if ((await table.locator('td[tabindex], th[tabindex]').count()) !== 0)
      throw new Error('a cell takes focus in table mode')
    if ((await table.locator('[aria-sort]').count()) !== 0)
      throw new Error('a header has aria-sort before any sort')
    const status = await table.evaluate(
      (el) =>
        (
          el as unknown as { nextElementSibling: SegmentNode | null }
        ).nextElementSibling?.getAttribute('role') ?? null,
    )
    if (status !== 'status') throw new Error("the status region is not the table's next sibling")
    const rows = () => tableRowHeaders(table)
    if ((await rows()).join() !== 'Grace Hopper,Ada Lovelace,Katherine Johnson,Alan Turing')
      throw new Error(`the rows are ${(await rows()).join()}`)
    const name = table.getByRole('columnheader', { name: 'Name' })
    await name.getByRole('button').click()
    await treeAttributeIs(name, 'aria-sort', 'ascending', 'a press on Name')
    await until(
      page,
      async () => (await rows()).join(),
      'Ada Lovelace,Alan Turing,Grace Hopper,Katherine Johnson',
      (got) => `sorted by Name the rows are ${got}`,
    )
    await name.getByRole('button').click()
    await treeAttributeIs(name, 'aria-sort', 'descending', 'a second press on Name')
    const role = table.getByRole('columnheader', { name: 'Role' })
    await role.getByRole('button').click()
    await treeAttributeIs(role, 'aria-sort', 'ascending', 'a press on Role')
    await treeAttributeIs(name, 'aria-sort', null, 'a press on Role')
    await until(
      page,
      async () => (await rows()).join(),
      'Ada Lovelace,Grace Hopper,Alan Turing,Katherine Johnson',
      (got) => `sorted by Role the rows are ${got}`,
    )
    await role.getByRole('button').click()
    await role.getByRole('button').click()
    await treeAttributeIs(role, 'aria-sort', null, 'a third press on Role')
    await page.keyboard.press('Tab')
    await focusedCellIs(page, 'grace@example.com', 'Tab past the headers')
    return 'named by its caption, no cell in the tab sequence; Name sorts ascending then descending, Role takes the sort with aria-sort on one header, a third press clears it; Tab goes on to the first link'
  },
  async Treegrid(page) {
    const grid = page.locator('.host [role=treegrid]')
    await grid.waitFor({ timeout: 3000 })
    if ((await page.getByRole('treegrid', { name: 'Project files' }).count()) !== 1)
      throw new Error('the treegrid is not named by its caption')
    const row = (name: string) => grid.locator('tbody tr', { hasText: name })
    const names = () =>
      grid
        .locator('tbody tr')
        .evaluateAll((rows) =>
          rows.map((el) => (el.querySelector('[role=rowheader]')?.textContent ?? '').trim()),
        )
    await until(
      page,
      names,
      [
        'src',
        'components',
        'Button.tsx',
        'Dialog.tsx',
        'index.ts',
        'public',
        'docs',
        'package.json',
        'README.md',
      ],
      (got) => `the visible rows are ${got.join()}`,
    )
    await treeAttributeIs(row('Button.tsx'), 'aria-level', '3', 'on mount')
    await treeAttributeIs(row('Button.tsx'), 'aria-posinset', '1', 'on mount')
    await treeAttributeIs(row('Button.tsx'), 'aria-setsize', '2', 'on mount')
    await treeAttributeIs(row('components'), 'aria-expanded', 'true', 'on mount')
    await treeAttributeIs(row('index.ts'), 'aria-expanded', null, 'on mount')
    await readoutShows(page, 'Selected: button', 'on mount')
    const indent = async (name: string) =>
      parseFloat(await computed(row(name).locator('[role=rowheader]'), 'paddingLeft'))
    if (!((await indent('Button.tsx')) > (await indent('components'))))
      throw new Error('the level 3 row is not indented past its parent')
    await row('src').focus()
    await page.keyboard.press('ArrowLeft')
    await treeAttributeIs(row('src'), 'aria-expanded', 'false', 'ArrowLeft on src')
    await until(
      page,
      names,
      ['src', 'public', 'docs', 'package.json', 'README.md'],
      (got) => `after ArrowLeft on src the rows are ${got.join()}`,
    )
    await page.keyboard.press('ArrowRight')
    await treeAttributeIs(row('src'), 'aria-expanded', 'true', 'ArrowRight on src')
    await until(
      page,
      async () => (await names()).length,
      9,
      (got) => `after ArrowRight on src ${got} rows are shown`,
    )
    await row('docs').focus()
    await page.keyboard.press('ArrowRight')
    await treeAttributeIs(row('docs'), 'aria-expanded', 'true', 'ArrowRight on docs')
    await until(
      page,
      async () => (await names()).slice(6, 9),
      ['docs', 'guide.md', 'api.md'],
      (got) => `docs loaded its children, the rows are ${got.join()}`,
    )
    await row('public').getByRole('checkbox').click()
    await treeAttributeIs(
      row('public').getByRole('checkbox'),
      'aria-checked',
      'true',
      'a press on the public checkbox',
    )
    return 'nine rows with level, position and size, Button.tsx indented past components; Left closes src and Right opens it; docs loads guide.md and api.md when it first opens; the public checkbox checks'
  },
  async TreegridControlled(page) {
    const grid = page.locator('.host [role=treegrid]')
    await grid.waitFor({ timeout: 3000 })
    if ((await page.getByRole('treegrid', { name: 'Source files' }).count()) !== 1)
      throw new Error('the treegrid is not named by its caption')
    const row = (name: string) => grid.locator('tbody tr', { hasText: name })
    const names = () =>
      grid
        .locator('tbody tr')
        .evaluateAll((rows) =>
          rows.map((el) => (el.querySelector('[role=rowheader]')?.textContent ?? '').trim()),
        )
    const rowsAre = (want: string[], step: string) =>
      until(page, names, want, (got) => `${step}: the rows are ${got.join()}`)
    await rowsAre(['app', 'routes', 'layout.tsx', 'content', 'README.md'], 'on mount')
    await readoutShows(page, 'Open folders: 1 of 3', 'on mount')

    await page.getByRole('button', { name: 'Expand all', exact: true }).click()
    await rowsAre(
      ['app', 'routes', 'home.tsx', 'about.tsx', 'layout.tsx', 'content', 'intro.md', 'README.md'],
      'a press on Expand all',
    )
    await readoutShows(page, 'Open folders: 3 of 3', 'a press on Expand all')
    await treeAttributeIs(row('routes'), 'aria-expanded', 'true', 'a press on Expand all')

    await page.getByRole('button', { name: 'Collapse all', exact: true }).click()
    await rowsAre(['app', 'content', 'README.md'], 'a press on Collapse all')
    await readoutShows(page, 'Open folders: 0 of 3', 'a press on Collapse all')
    await treeAttributeIs(row('app'), 'aria-expanded', 'false', 'a press on Collapse all')

    await row('content').focus()
    await page.keyboard.press('ArrowRight')
    await treeAttributeIs(row('content'), 'aria-expanded', 'true', 'ArrowRight on content')
    await rowsAre(['app', 'content', 'intro.md', 'README.md'], 'ArrowRight on content')
    await readoutShows(page, 'Open folders: 1 of 3', 'ArrowRight on content')

    await row('app').locator('.treegrid-toggle').click()
    await treeAttributeIs(row('app'), 'aria-expanded', 'true', 'a press on the app toggle')
    await rowsAre(
      ['app', 'routes', 'layout.tsx', 'content', 'intro.md', 'README.md'],
      'a press on the app toggle',
    )
    await readoutShows(page, 'Open folders: 2 of 3', 'a press on the app toggle')
    return 'only app is open on mount; Expand all opens the three folders and Collapse all closes them, each with the readout counting them; ArrowRight and a toggle press open a folder and the readout follows'
  },
  async DataTableSelection(page) {
    const table = page.getByRole('table', { name: 'Recipients' })
    await table.waitFor({ timeout: 3000 })
    const readout = page.locator('.host .muted').first()
    const all = table.getByRole('checkbox', { name: 'Select all' })
    await textIs(readout, 'Selected: ada', 'on mount')
    await treeAttributeIs(all, 'aria-checked', 'mixed', 'on mount')
    await table.getByRole('checkbox', { name: 'Select Grace Hopper' }).click()
    await textIs(readout, 'Selected: ada, grace', 'a press on Select Grace Hopper')
    const alan = table.getByRole('checkbox', { name: 'Select Alan Turing' })
    if ((await alan.getAttribute('aria-disabled')) !== 'true')
      throw new Error("Alan Turing's checkbox is not disabled")
    await all.click()
    await textIs(readout, 'Selected: ada, grace, katherine, edsger', 'a press on Select all')
    await treeAttributeIs(all, 'aria-checked', 'true', 'every enabled row selected')
    await page.keyboard.press(' ')
    await textIs(readout, 'Selected: none', 'Space on Select all')
    const edsger = table.getByRole('checkbox', { name: 'Select Edsger Dijkstra' })
    await edsger.click()
    await textIs(readout, 'Selected: edsger', 'a press on Select Edsger Dijkstra')
    if ((await computed(edsger.locator('.data-table-check-mark'), 'display')) === 'none')
      throw new Error('the checked box shows no check mark')
    await edsger.click()
    await textIs(readout, 'Selected: none', 'a second press on Select Edsger Dijkstra')
    return 'Ada selected, Select all mixed; Select Grace Hopper adds her; Alan Turing is disabled; Select all selects the four enabled rows and Space clears them; a row checkbox toggles with a press'
  },
  async DataTableGrid(page) {
    const table = page.getByRole('grid', { name: 'Tasks' })
    await table.waitFor({ timeout: 3000 })
    if ((await table.locator('[tabindex="0"]').count()) !== 1)
      throw new Error('the grid does not have one tab stop')
    await table.getByRole('rowheader', { name: 'Audit the forms' }).click()
    await focusedCellIs(page, 'Audit the forms', 'a press on Audit the forms')
    await page.keyboard.press('ArrowRight')
    await focusedCellIs(page, 'In progress', 'ArrowRight')
    await page.keyboard.press('ArrowRight')
    await focusedCellIs(page, 'Ada', 'ArrowRight onto the Owner cell')
    if ((await focusedRole(page)) !== 'BUTTON')
      throw new Error('the only button of the Owner cell is not focused')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Last action: Messaged Ada', 'Enter on Ada')
    await page.keyboard.press('ArrowDown')
    await focusedCellIs(page, 'Grace', 'ArrowDown from Ada')
    await page.keyboard.press('ArrowRight')
    if ((await focusedRole(page)) !== 'gridcell')
      throw new Error('the Actions cell, with two buttons, is not focused itself')
    await page.keyboard.press('Home')
    await focusedCellIs(page, 'Redraw the icons', 'Home')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Last action: Opened Redraw the icons', 'Enter on the row header')
    await table.getByRole('button', { name: 'Delete Cut the release' }).click()
    await readoutShows(page, 'Last action: Deleted Cut the release', 'a press on Delete')
    await until(
      page,
      async () => (await tableRowHeaders(table)).join(),
      'Audit the forms,Redraw the icons,Write the docs',
      (got) => `after deleting Cut the release the rows are ${got}`,
    )
    return "one tab stop; the arrows move cell to cell and onto a cell's only button; Enter on a row header runs the row's action; Delete removes a row"
  },
  async DataTablePagination(page) {
    const table = page.getByRole('grid', { name: 'Invoices' })
    await table.waitFor({ timeout: 3000 })
    const first = async () => (await tableRowHeaders(table)).join()
    if ((await first()) !== 'INV-1001,INV-1002,INV-1003,INV-1004,INV-1005')
      throw new Error(`page 1 holds ${await first()}`)
    const pages = page.getByRole('navigation', { name: 'Invoice pages' })
    await pages.locator('.pagination-control').last().click()
    await until(
      page,
      first,
      'INV-1006,INV-1007,INV-1008,INV-1009,INV-1010',
      (got) => `page 2 holds ${got}`,
    )
    await table.getByRole('rowheader', { name: 'INV-1006' }).click()
    await page.keyboard.press('Tab')
    await focusedCellIs(page, '‹', 'Tab from the table')
    await page.keyboard.press('Tab')
    await focusedCellIs(page, '›', 'Tab from Previous')
    for (const want of ['INV-1011', 'INV-1016', 'INV-1021']) {
      await page.keyboard.press('Enter')
      await until(
        page,
        async () => (await tableRowHeaders(table))[0],
        want,
        (got) => `Enter on Next: the page starts at ${got}, not ${want}`,
      )
    }
    if ((await first()) !== 'INV-1021,INV-1022,INV-1023')
      throw new Error(`the last page holds ${await first()}`)
    return 'five invoices a page; Next shows INV-1006 to INV-1010; Tab leaves for the page buttons; the last page holds three'
  },
  async DataTableVirtualized(page) {
    const table = page.getByRole('grid', { name: '1,000 orders' })
    await table.waitFor({ timeout: 3000 })
    if ((await table.getAttribute('aria-rowcount')) !== '1001')
      throw new Error(`aria-rowcount is ${await table.getAttribute('aria-rowcount')}`)
    const rendered = await table.locator('tbody [role=row]').count()
    if (rendered >= 100) throw new Error(`${rendered} rows rendered`)
    await table.getByRole('rowheader', { name: 'Order 0001' }).click()
    await focusedCellIs(page, 'Order 0001', 'a press on Order 0001')
    await page.keyboard.press('ControlOrMeta+End')
    await focusedCellIs(page, '$120.00', 'Ctrl+End (the last row was not mounted)')
    const index = await page.evaluate(
      () =>
        (globalThis as unknown as Record<string, any>).document.activeElement
          ?.closest('[role=row]')
          ?.getAttribute('aria-rowindex') as string | undefined,
    )
    if (index !== '1001') throw new Error(`the last row's aria-rowindex is ${index}`)
    return `${rendered} of 1,000 rows rendered, aria-rowcount 1001; Ctrl+End reaches a row that was not mounted`
  },
  async Stepper(page) {
    const list = page.getByRole('list', { name: 'Checkout' })
    await list.waitFor({ timeout: 3000 })
    const triggers = list.locator('.stepper-trigger')
    if ((await triggers.count()) !== 3) throw new Error(`${await triggers.count()} steps`)
    const value = page.locator('.host .stepper-value')
    const [back, next] = [
      page.locator('.host .stepper-nav .button', { hasText: 'Back' }),
      page.locator('.host .stepper-nav .button', { hasText: 'Continue' }),
    ]
    await attributeIs(triggers.nth(0), 'aria-current', 'step', 'on mount')
    await textIs(value, 'Step 1 of 3', 'on mount')
    await attributeIs(back, 'aria-disabled', 'true', 'Back on the first step')
    await attributeIs(triggers.nth(2), 'aria-disabled', 'true', 'Payment before Shipping')
    await next.click()
    await stepperCurrentIs(page, 'Shipping', 'Continue')
    await textIs(value, 'Step 2 of 3', 'Continue')
    await attributeIs(triggers.nth(0), 'aria-current', null, 'Address after Continue')
    await attributeIs(list.locator('.stepper-item').nth(0), 'data-completed', '', 'Address')
    await focusedHasClass(page, 'stepper-panel', 'Continue')
    const shown = page.locator('.host .stepper-panel:not([hidden])')
    await until(
      page,
      () => shown.count(),
      1,
      (got) => `Continue: ${got} panels shown`,
    )
    await textIs(shown, 'Standard delivery, three to five days.', 'the Shipping panel')
    await textIs(page.locator('.host [role=status]'), 'Step 2 of 3: Shipping', 'the announcement')
    await next.click()
    await textIs(value, 'Step 3 of 3', 'Continue twice')
    await attributeIs(next, 'aria-disabled', 'true', 'Continue on the last step')
    await triggers.nth(0).click()
    await stepperCurrentIs(page, 'Address', 'a press on Address')
    await attributeIs(list.locator('.stepper-item').nth(1), 'data-completed', '', 'Shipping')
    return 'three steps, Back disabled first; Continue completes Address, focuses the Shipping panel and announces "Step 2 of 3: Shipping"; Continue is disabled on the last step; a press on Address goes back and keeps Shipping completed'
  },
  async StepperTabs(page) {
    const list = page.getByRole('tablist', { name: 'New project' })
    await list.waitFor({ timeout: 3000 })
    const tab = (name: string) => list.getByRole('tab', { name })
    await attributeIs(tab('Details'), 'aria-selected', 'true', 'on mount')
    await readoutShows(page, 'Current step: details', 'on mount')
    const stops = await list.locator('[role=tab][tabindex="0"]').count()
    if (stops !== 1) throw new Error(`${stops} tabs in the Tab sequence`)
    await tab('Details').focus()
    await page.keyboard.press('ArrowRight')
    await focusedStepIs(page, 'Team', 'ArrowRight')
    await readoutShows(page, 'Current step: details', 'ArrowRight does not change the step')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Current step: team', 'Enter on Team')
    await attributeIs(tab('Team'), 'aria-selected', 'true', 'Enter on Team')
    await page.keyboard.press('End')
    await focusedStepIs(page, 'Review', 'End')
    await page.keyboard.press(' ')
    await readoutShows(page, 'Current step: review', 'Space on Review, past the others')
    await page.keyboard.press('Home')
    await focusedStepIs(page, 'Details', 'Home')
    await attributeIs(list.locator('.stepper-item').nth(2), 'data-optional', '', 'Billing')
    return 'one tab stop; ArrowRight moves focus without changing the step, Enter shows Team, End and Space reach Review past the others, Home goes back to Details; Billing is optional'
  },
  async StepperForm(page) {
    const list = page.getByRole('list', { name: 'Sign up' })
    await list.waitFor({ timeout: 3000 })
    const value = page.locator('.host .stepper-value')
    const next = page.locator('.host .stepper-nav .button', { hasText: 'Continue' })
    const email = page.getByRole('textbox', { name: 'Email' })
    await next.click()
    await textIs(value, 'Step 1 of 3', 'Continue with the email empty')
    await until(
      page,
      () =>
        email.evaluate(
          (el) =>
            el ===
            (el as unknown as { ownerDocument: { activeElement: unknown } }).ownerDocument
              .activeElement,
        ),
      true,
      () => 'the refused step does not focus the email field',
    )
    await attributeIs(list.locator('.stepper-item').nth(0), 'data-invalid', '', 'refused')
    await email.fill('ada@example.com')
    await next.click()
    await textIs(value, 'Step 2 of 3', 'Continue with an email')
    await attributeIs(list.locator('.stepper-item').nth(0), 'data-invalid', null, 'accepted')
    await attributeIs(list.locator('.stepper-item').nth(0), 'data-completed', '', 'accepted')
    await next.click()
    await textIs(value, 'Step 2 of 3', 'Continue with the name empty')
    await page.getByRole('textbox', { name: 'Name' }).fill('Ada Lovelace')
    await next.click()
    await textIs(value, 'Step 3 of 3', 'Continue with a name')
    await page.locator('.host button[type=submit]', { hasText: 'Create account' }).click()
    await readoutShows(page, 'Created an account for ada@example.com', 'Create account')
    return 'Continue refuses Account while the email is empty, focuses it and marks the step invalid; with an email it completes the step; Profile refuses an empty name; Create account submits the values of every step'
  },
  async StepperVertical(page) {
    const list = page.getByRole('list', { name: 'New repository' })
    await list.waitFor({ timeout: 3000 })
    await attributeIs(page.locator('.host .stepper'), 'data-orientation', 'vertical', 'on mount')
    const trigger = list.locator('.stepper-trigger').first()
    const described = (await trigger.getAttribute('aria-describedby')) ?? ''
    await textIs(
      page.locator(`[id="${described}"]`),
      'Name it and choose who can see it',
      'the first step is described by',
    )
    const shown = page.locator('.host .stepper-panel:not([hidden])')
    const oneShown = (step: string) =>
      until(
        page,
        () => shown.count(),
        1,
        (got) => `${step}: ${got} panels shown`,
      )
    await oneShown('on mount')
    const inItem = await shown.evaluate(
      (el) => !!(el as unknown as { closest(selector: string): unknown }).closest('li'),
    )
    if (!inItem) throw new Error('the panel is not inside its Item')
    await shown.locator('.button', { hasText: 'Continue' }).click()
    await stepperCurrentIs(page, 'Add a README', 'Continue in the first panel')
    await focusedHasClass(page, 'stepper-panel', 'Continue in the first panel')
    await oneShown('Continue in the first panel')
    await shown.locator('.button', { hasText: 'Continue' }).click()
    await stepperCurrentIs(page, 'Invite collaborators', 'Continue in the second panel')
    await oneShown('Continue in the second panel')
    await until(
      page,
      () => shown.locator('.button', { hasText: 'Continue' }).count(),
      0,
      (got) => `the last panel has ${got} Continue`,
    )
    await attributeIs(list.locator('.stepper-item').nth(2), 'data-optional', '', 'the last step')
    await shown.locator('.button', { hasText: 'Back' }).click()
    await stepperCurrentIs(page, 'Add a README', 'Back in the last panel')
    return 'vertical, the first step described by its Description and its panel inside its Item; Continue moves on and focuses the next panel; the optional last step has no Continue; Back goes back'
  },
  async TagsInput(page) {
    const list = page.getByRole('grid', { name: 'Topics' })
    await list.waitFor({ timeout: 3000 })
    const input = page.getByRole('textbox', { name: 'Topics' })
    const status = page.locator('.host [role=status]')
    await tagsAre(list, ['react', 'vue', 'svelte'], 'on mount')
    const stops = await list.locator('[role=row][tabindex="0"]').count()
    if (stops !== 1) throw new Error(`${stops} tags in the Tab sequence`)
    const box = await page.getByRole('button', { name: 'Remove react' }).boundingBox()
    if (!box || box.width < 24 || box.height < 24)
      throw new Error(`the remove button is ${box?.width} by ${box?.height}, under 24 by 24`)
    await input.click()
    await page.keyboard.type('solid')
    await page.keyboard.press('Enter')
    await tagsAre(list, ['react', 'vue', 'svelte', 'solid'], 'Enter')
    await inputValueIs(input, '', 'Enter')
    await textIs(status, 'solid added', 'the announcement of Enter')
    await page.keyboard.type('qwik,')
    await tagsAre(list, ['react', 'vue', 'svelte', 'solid', 'qwik'], 'a typed comma')
    await page.getByRole('button', { name: 'Remove react' }).click()
    await tagsAre(list, ['vue', 'svelte', 'solid', 'qwik'], 'a press on Remove react')
    await page.getByRole('button', { name: 'Remove all topics' }).click()
    await until(
      page,
      () => list.locator('[role=row]').count(),
      0,
      (got) => `Clear: ${got} tags left`,
    )
    await focusIsOn(input, 'Clear')
    return 'a grid of three tags with one tab stop and 24px remove buttons; Enter and a comma add, announced; a remove button and Clear remove'
  },
  async TagsInputForm(page) {
    const input = page.getByRole('textbox', { name: 'Skills' })
    await input.waitFor({ timeout: 3000 })
    await attributeIs(page.locator('.host .tags-input-list'), 'data-empty', '', 'on mount')
    const save = page.locator('.host button[type=submit]', { hasText: 'Save' })
    const error = (text: string, step: string) =>
      page
        .locator('.host .error', { hasText: text })
        .waitFor({ timeout: 3000 })
        .catch(() => {
          throw new Error(`${step}: no error "${text}"`)
        })
    await save.click()
    await error('Add at least one skill.', 'Save with no skill')
    await focusIsOn(input, 'Save with no skill')
    await input.fill('Bad Skill')
    await page.keyboard.press('Enter')
    await error('Use lowercase letters, digits and hyphens.', 'Enter on Bad Skill')
    await inputValueIs(input, 'Bad Skill', 'a refused entry')
    await attributeIs(input, 'data-rejected', 'invalid', 'a refused entry')
    await input.fill('typescript')
    await page.keyboard.press('Enter')
    const grid = page.getByRole('grid', { name: 'Skills' })
    await tagsAre(grid, ['typescript'], 'Enter on typescript')
    await attributeIs(input, 'data-rejected', null, 'after a new text')
    await page.keyboard.type('typescript')
    await page.keyboard.press('Enter')
    await error('typescript is already added.', 'Enter on a duplicate')
    await input.fill('')
    await page.keyboard.type('go,rust,zig,elm,')
    await tagsAre(grid, ['typescript', 'go', 'rust', 'zig'], 'four skills')
    await error('No more than 4 skills.', 'a fifth skill')
    await attributeIs(grid, 'data-full', '', 'four skills')
    await input.fill('')
    await save.click()
    await page
      .locator('.host .output', {
        hasText: 'skills=typescript&skills=go&skills=rust&skills=zig',
      })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('Save does not submit one skills entry per tag')
      })
    return 'Save with no skill shows the required error and focuses the Input; validateTag refuses "Bad Skill" and keeps its text marked; a duplicate and a fifth skill are refused with their reason; Save submits one entry per tag'
  },
  async TagsInputEditable(page) {
    const list = page.getByRole('grid', { name: 'Recipients' })
    await list.waitFor({ timeout: 3000 })
    await tagsAre(list, ['ada@example.com', 'grace@example.com'], 'on mount')
    await list.locator('.tags-input-text', { hasText: 'ada@example.com' }).click()
    await focusedTagIs(page, 'ada@example.com', 'a press on ada')
    await page.keyboard.press('Enter')
    const edit = list.locator('.tags-input-edit')
    await edit.waitFor({ timeout: 3000 })
    await focusIsOn(edit, 'Enter on ada')
    await inputValueIs(edit, 'ada@example.com', 'Enter on ada')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('ada@lovelace.dev')
    await page.keyboard.press('Enter')
    await tagsAre(list, ['ada@lovelace.dev', 'grace@example.com'], 'Enter in the edit')
    await focusedTagIs(page, 'ada@lovelace.dev', 'Enter in the edit')
    await readoutShows(page, 'To: ada@lovelace.dev, grace@example.com', 'Enter in the edit')
    await list.locator('.tags-input-text', { hasText: 'grace@example.com' }).dblclick()
    await edit.waitFor({ timeout: 3000 })
    await focusIsOn(edit, 'a double-click on grace')
    await page.keyboard.type('x')
    await page.keyboard.press('Escape')
    await until(
      page,
      () => edit.count(),
      0,
      () => 'Escape left the edit open',
    )
    await tagsAre(list, ['ada@lovelace.dev', 'grace@example.com'], 'Escape')
    await focusedTagIs(page, 'grace@example.com', 'Escape')
    return 'Enter on a tag opens its text in an edit field, focused; Enter saves the new text and focuses the tag; a double-click opens it too, and Escape cancels and keeps the text'
  },
  async TagsInputSuggestions(page) {
    const list = page.getByRole('grid', { name: 'Frameworks' })
    await list.waitFor({ timeout: 3000 })
    const input = page.getByRole('combobox', { name: 'Add a framework' })
    await tagsAre(list, ['react'], 'on mount')
    await input.click()
    await page.keyboard.type('sv')
    await page.getByRole('option', { name: 'svelte' }).waitFor({ timeout: 3000 })
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await tagsAre(list, ['react', 'svelte'], 'Enter on the svelte suggestion')
    await inputValueIs(input, '', 'Enter on the svelte suggestion')
    await page.keyboard.type('as')
    await page.getByRole('option', { name: 'astro' }).click()
    await tagsAre(list, ['react', 'svelte', 'astro'], 'a press on astro')
    await inputValueIs(input, '', 'a press on astro')
    await page.keyboard.type('deno')
    await page.keyboard.press('Enter')
    await tagsAre(list, ['react', 'svelte', 'astro', 'deno'], 'Enter with no suggestion')
    return 'one input is both the autocomplete and the tags input; Enter on a highlighted suggestion adds it once, a pressed suggestion is added, and Enter with no suggestion adds the typed text'
  },
  async TagGroup(page) {
    const group = page.getByRole('grid', { name: 'Labels' })
    await group.waitFor({ timeout: 3000 })
    await tagsAre(group, ['bug', 'docs', 'performance', 'good first issue'], 'on mount')
    const box = await page.getByRole('button', { name: 'Remove bug' }).boundingBox()
    if (!box || box.width < 24 || box.height < 24)
      throw new Error(`the remove button is ${box?.width} by ${box?.height}, under 24 by 24`)
    await page.getByRole('button', { name: 'Remove docs' }).click()
    await tagsAre(group, ['bug', 'performance', 'good first issue'], 'a press on Remove docs')
    await group.locator('.tag-group-text', { hasText: 'bug' }).click()
    await focusedTagIs(page, 'bug', 'a press on bug')
    await page.keyboard.press('Delete')
    await tagsAre(group, ['performance', 'good first issue'], 'Delete on bug')
    await focusedTagIs(page, 'performance', 'Delete on bug')
    await textIs(page.locator('.host [role=status]'), 'bug removed', 'the announcement')
    await page.keyboard.press('Backspace')
    await focusedTagIs(page, 'good first issue', 'Backspace on performance')
    await page.keyboard.press('Backspace')
    await page.locator('.host .tag-group-empty', { hasText: 'No labels.' }).waitFor({
      timeout: 3000,
    })
    await page.locator('.host .button', { hasText: 'Reset labels' }).click()
    await tagsAre(
      page.getByRole('grid', { name: 'Labels' }),
      ['bug', 'docs', 'performance', 'good first issue'],
      'Reset labels',
    )
    return 'four labels with 24px remove buttons; a press on one removes it; Delete on a focused tag removes it, focuses the next and announces it; Backspace removes the rest and Empty shows; Reset labels puts them back'
  },
  async TagGroupFilters(page) {
    const group = page.getByRole('grid', { name: 'Status' })
    await group.waitFor({ timeout: 3000 })
    const tag = (name: string) => group.getByRole('row', { name, exact: true })
    await attributeIs(group, 'aria-multiselectable', 'true', 'on mount')
    await attributeIs(tag('Open'), 'aria-selected', 'true', 'on mount')
    await readoutShows(page, 'Showing: open', 'on mount')
    const check = await tag('Open')
      .locator('.tag-group-chip')
      .evaluate(
        (el) =>
          (
            globalThis as unknown as {
              getComputedStyle(e: unknown, pseudo: string): { content: string }
            }
          ).getComputedStyle(el, '::before').content,
      )
    if (!check.includes('✓')) throw new Error(`a selected tag draws ${check}, not a check`)
    await group.locator('.tag-group-text', { hasText: 'Merged' }).click()
    await attributeIs(tag('Merged'), 'aria-selected', 'true', 'a press on Merged')
    await readoutShows(page, 'Showing: open, merged', 'a press on Merged')
    await page.keyboard.press('ArrowRight')
    await focusedTagIs(page, 'Closed', 'ArrowRight')
    await page.keyboard.press(' ')
    await attributeIs(tag('Closed'), 'aria-selected', 'true', 'Space on Closed')
    await page.keyboard.press('ArrowRight')
    await focusedTagIs(page, 'Archived', 'ArrowRight onto the disabled tag')
    await attributeIs(tag('Archived'), 'aria-disabled', 'true', 'Archived')
    await page.keyboard.press(' ')
    await attributeIs(tag('Archived'), 'data-selected', null, 'Space on Archived')
    await page.keyboard.press('ControlOrMeta+A')
    await attributeIs(tag('In review'), 'aria-selected', 'true', 'Ctrl+A')
    await attributeIs(tag('Archived'), 'data-selected', null, 'Ctrl+A')
    return 'a multiselectable grid with Open selected and checked; a press selects Merged, Space selects Closed; the disabled Archived is reached by the arrows and never selected, not even by Ctrl+A, which selects every enabled tag'
  },
  async Tour(page) {
    const trigger = page.locator('.host button.button', { hasText: 'Take the tour' })
    await trigger.waitFor({ timeout: 3000 })
    await attributeIs(trigger, 'aria-haspopup', 'dialog', 'on mount')
    await attributeIs(trigger, 'aria-expanded', null, 'on mount')
    await trigger.click()
    const popup = page.locator('.tour-popup')
    await tourStepIs(page, 'Create a file', '1 of 3', 'the Trigger')
    await attributeIs(popup, 'role', 'dialog', 'the Trigger')
    await focusIsOn(popup, 'the Trigger')
    const titleId = await popup.locator('.popover-title').getAttribute('id')
    await attributeIs(popup, 'aria-labelledby', titleId, 'the Trigger')
    await attributeIs(trigger, 'data-popup-open', '', 'the Trigger')
    const newFile = page.locator('.host .tour-toolbar button', { hasText: 'New file' })
    await spotlightAround(page, newFile, 'the first step')
    await describedBy(popup, newFile, true, 'the first step')
    await attributeIs(
      popup.getByRole('button', { name: 'Previous' }),
      'aria-disabled',
      'true',
      'the first step',
    )
    await page.keyboard.press('ArrowRight')
    await tourStepIs(page, 'Find anything', '2 of 3', 'ArrowRight')
    await attributeIs(popup, 'data-direction', 'next', 'ArrowRight')
    const search = page.getByRole('textbox', { name: 'Search files' })
    await spotlightAround(page, search, 'the second step')
    await describedBy(popup, search, true, 'the second step')
    await describedBy(popup, newFile, false, 'the second step')
    await search.click()
    await page.keyboard.type('notes')
    await inputValueIs(search, 'notes', 'typing in the target through the hole')
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(150)
    await tourStepIs(page, 'Find anything', '2 of 3', 'ArrowRight in the search field')
    await popup.getByRole('button', { name: 'Next' }).click()
    await tourStepIs(page, 'Your settings', '3 of 3', 'Next')
    await attributeIs(popup, 'data-last', '', 'the last step')
    await textIs(popup.locator('.tour-footer .button').last(), 'Done', 'the last step')
    await popup.getByRole('button', { name: 'Previous' }).click()
    await tourStepIs(page, 'Find anything', '2 of 3', 'Previous')
    await attributeIs(popup, 'data-direction', 'previous', 'Previous')
    await page.keyboard.press('Escape')
    await tourClosed(page, 'Escape')
    await focusIsOn(trigger, 'Escape')
    await attributeIs(search, 'aria-describedby', null, 'the close')
    await trigger.click()
    await tourStepIs(page, 'Create a file', '1 of 3', 'the Trigger again')
    await popup.getByRole('button', { name: 'Skip tour' }).click()
    await tourClosed(page, 'Skip tour')
    await trigger.click()
    await tourStepIs(page, 'Create a file', '1 of 3', 'the Trigger a third time')
    await popup.getByRole('button', { name: 'Next' }).click()
    await popup.getByRole('button', { name: 'Next' }).click()
    await tourStepIs(page, 'Your settings', '3 of 3', 'Next twice')
    await popup.getByRole('button', { name: 'Done' }).click()
    await tourClosed(page, 'Done')
    return 'the Trigger opens a dialog labelled by its Title and focuses it; the spotlight sits on each target and the target is described by the step; ArrowRight and Next move on, Previous back; the search field takes typing through the hole and keeps ArrowRight; Escape returns focus to the Trigger; Skip tour and Done close'
  },
  async FloatingPanel(page) {
    const trigger = page.locator('.host button.button', { hasText: 'Open layers' })
    await trigger.waitFor({ timeout: 3000 })
    await attributeIs(trigger, 'aria-haspopup', 'dialog', 'on mount')
    await trigger.click()
    const panel = page.locator('.floating-panel')
    await panel.waitFor({ timeout: 3000 })
    await attributeIs(panel, 'role', 'dialog', 'the Trigger')
    await attributeIs(panel, 'aria-modal', null, 'the Trigger')
    await attributeIs(panel, 'tabindex', '0', 'the Trigger')
    await attributeIs(panel, 'data-topmost', '', 'the Trigger')
    await focusIsOn(panel, 'the Trigger')
    const titleId = await panel.locator('.floating-panel-title').getAttribute('id')
    await attributeIs(panel, 'aria-labelledby', titleId, 'the Trigger')
    const minimize = panel.getByRole('button', { name: 'Minimize' })
    const maximize = panel.getByRole('button', { name: 'Maximize' })
    const handle = panel.locator('.floating-panel-resize')
    const body = panel.locator('.floating-panel-body')
    await attributeIs(minimize, 'aria-pressed', 'false', 'the Trigger')
    await attributeIs(maximize, 'aria-pressed', 'false', 'the Trigger')
    await attributeIs(handle, 'aria-hidden', 'true', 'the Trigger')
    const view = await panelViewport(page)
    const x = Math.round((view.width - 320) / 2)
    const y = Math.round((view.height - 260) / 2)
    await panelBoxIs(panel, { x, y, width: 320, height: 260 }, 'centred')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Shift+ArrowDown')
    await panelBoxIs(panel, { x: x + 1, y: y + 10 }, 'ArrowRight and Shift+ArrowDown')
    await page.keyboard.press('Alt+ArrowRight')
    await page.keyboard.press('Alt+Shift+ArrowDown')
    await panelBoxIs(panel, { width: 321, height: 270 }, 'Alt+ArrowRight and Alt+Shift+ArrowDown')
    await panelDrag(page, panel.locator('.floating-panel-bar'), -30, -20, 0.3)
    await panelBoxIs(panel, { x: x - 29, y: y - 10 }, 'a drag of the title bar')
    await attributeIs(panel, 'data-dragging', null, 'the end of the drag')
    await panelDrag(page, handle, 20, 10)
    await panelBoxIs(panel, { x: x - 29, width: 341, height: 280 }, 'a drag of the corner')
    await maximize.click()
    await attributeIs(panel, 'data-maximized', '', 'Maximize')
    await attributeIs(maximize, 'aria-pressed', 'true', 'Maximize')
    await panelBoxIs(panel, { x: 0, y: 0, width: view.width, height: view.height }, 'Maximize')
    if (await handle.isVisible()) throw new Error('Maximize: the resize handle is still shown')
    await maximize.click()
    await panelBoxIs(panel, { x: x - 29, width: 341, height: 280 }, 'Maximize again')
    await minimize.click()
    await attributeIs(panel, 'data-minimized', '', 'Minimize')
    await attributeIs(minimize, 'aria-pressed', 'true', 'Minimize')
    await attributeIs(body, 'hidden', '', 'Minimize')
    await focusIsOn(minimize, 'Minimize')
    await panelBoxIs(panel, { x: x - 29, width: 341, height: 42 }, 'Minimize')
    await minimize.click()
    await attributeIs(body, 'hidden', null, 'Minimize again')
    await panelBoxIs(panel, { height: 280 }, 'Minimize again')
    return 'the Trigger opens a non-modal dialog, centred at 320 by 260 and focused; the arrow keys move it, Alt with them resizes it, a drag of the bar moves it and the corner resizes it; Maximize fills the viewport and hides the handle, and back; Minimize hides the Body and keeps the bar, and back'
  },
  async FloatingPanelMove(page) {
    const trigger = page.locator('.host button.button', { hasText: 'Open panel' })
    await trigger.waitFor({ timeout: 3000 })
    await trigger.click()
    const panel = page.locator('.floating-panel')
    await panel.waitFor({ timeout: 3000 })
    const readout = panel.locator('.floating-panel-readout')
    const press = (name: string) => panel.getByRole('button', { name, exact: true }).click()
    await panelBoxIs(panel, { x: 16, y: 16, width: 300, height: 240 }, 'on open')
    await textIs(readout, '16, 16', 'on open')
    const view = await panelViewport(page)
    const right = view.width - 300 - 16
    const bottom = view.height - 240 - 16
    await press('Bottom right')
    await panelBoxIs(panel, { x: right, y: bottom }, 'Bottom right')
    await textIs(readout, `${right}, ${bottom}`, 'Bottom right')
    await press('Left')
    await press('Up')
    await panelBoxIs(panel, { x: right - 10, y: bottom - 10 }, 'Left and Up')
    await textIs(readout, `${right - 10}, ${bottom - 10}`, 'Left and Up')
    await press('Top left')
    await panelBoxIs(panel, { x: 16, y: 16 }, 'Top left')
    await press('Up')
    await press('Left')
    await press('Left')
    await panelBoxIs(panel, { x: 0, y: 6 }, 'Up and Left twice, held at the edge')
    await textIs(readout, '0, 6', 'Up and Left twice, held at the edge')
    await panelDrag(page, panel.locator('.floating-panel-bar'), 40, 30, 0.3)
    await textIs(readout, '40, 36', 'a drag of the title bar')
    await panelBoxIs(panel, { x: 40, y: 36 }, 'a drag of the title bar')
    await panel.getByRole('button', { name: 'Close position' }).click()
    await panel.waitFor({ state: 'detached', timeout: 3000 })
    await trigger.click()
    await panelBoxIs(panel, { x: 40, y: 36 }, 'opened again')
    return 'opens at 16, 16; Bottom right, Left, Up and Top left set the controlled position from the viewport, the nudges stop at the edge, a drag of the bar updates the readout, and the panel opens again where it was'
  },
  async MediaPlayer(page) {
    const root = page.locator('.host .media-player').first()
    await root.waitFor({ timeout: 3000 })
    await attributeIs(root, 'role', 'group', 'on mount')
    await attributeIs(root, 'aria-label', 'Media player', 'on mount')
    await attributeIs(root, 'tabindex', '-1', 'on mount')
    await mediaTimeIs(root, 'duration', '0:12', 'once loaded')
    await mediaTimeIs(root, 'current', '0:00', 'once loaded')
    await mediaNoError(root, 'once loaded')
    await mediaPlayPause(root)
    const seek = root.getByRole('slider', { name: 'Seek' })
    await attributeIs(seek, 'max', '12', 'once loaded')
    await root.getByRole('button', { name: 'Play', exact: true }).focus()
    await page.keyboard.press('Home')
    await inputValueIs(seek, '0', 'Home')
    await root.getByRole('button', { name: 'Forward 10 seconds' }).click()
    await inputValueIs(seek, '10', 'Forward 10 seconds')
    await mediaIs(root, 'currentTime', 10, 'Forward 10 seconds')
    await mediaTimeIs(root, 'current', '0:10', 'Forward 10 seconds')
    await root.getByRole('button', { name: 'Back 10 seconds' }).click()
    await inputValueIs(seek, '0', 'Back 10 seconds')
    await mediaMute(root)
    await mediaVolume(root)
    const captions = root.getByRole('button', { name: 'Show captions' })
    await attributeIs(captions, 'data-unavailable', null, 'once the track is read')
    await captions.click()
    await attributeIs(root, 'data-captions', '', 'Show captions')
    await mediaIs(root, 'textTracks.0.mode', 'showing', 'Show captions')
    const hide = root.getByRole('button', { name: 'Hide captions' })
    await attributeIs(hide, 'data-showing', '', 'Show captions')
    const pip = root.locator('.media-player-button[aria-label$="picture-in-picture"]')
    await attributeIs(pip, 'aria-label', 'Enter picture-in-picture', 'on mount')
    const fullscreen = root.locator('.media-player-button[aria-label$="fullscreen"]')
    await attributeIs(fullscreen, 'aria-label', 'Enter fullscreen', 'on mount')
    let screen = 'Fullscreen is unavailable here'
    if ((await fullscreen.getAttribute('data-unavailable')) === null) {
      await fullscreen.click()
      await attributeIs(root, 'data-fullscreen', '', 'Enter fullscreen')
      await attributeIs(fullscreen, 'aria-label', 'Exit fullscreen', 'Enter fullscreen')
      await fullscreen.click()
      await attributeIs(root, 'data-fullscreen', null, 'Exit fullscreen')
      await attributeIs(fullscreen, 'aria-label', 'Enter fullscreen', 'Exit fullscreen')
      screen = 'Fullscreen enters and exits'
    }
    await mediaNoError(root, 'the end')
    return `a group named "Media player" reads 0:12 once loaded; Play and Pause play and pause the video; Home, Forward and Back 10 move currentTime; Mute and Unmute; ArrowLeft on the Volume; Show and Hide captions switch the track; ${screen}; no Error`
  },
  async MediaPlayerAudio(page) {
    const root = page.locator('.host .media-player').first()
    await root.waitFor({ timeout: 3000 })
    await attributeIs(root, 'role', 'group', 'on mount')
    await attributeIs(root, 'aria-label', 'Test tone', 'on mount')
    const tag = await root
      .locator('video, audio')
      .first()
      .evaluate((el) => (el as unknown as MediaNode).tagName)
    if (tag !== 'AUDIO') throw new Error(`the Media is a ${tag}, expected AUDIO`)
    const seek = root.getByRole('slider', { name: 'Seek' })
    await until(
      page,
      async () => Number(await seek.getAttribute('max')) > 0,
      true,
      () => 'once loaded: the Seek has no duration',
    )
    await mediaNoError(root, 'once loaded')
    await mediaPlayPause(root)
    await mediaMute(root)
    await mediaVolume(root)
    for (const name of ['Show captions', 'Enter fullscreen', 'Forward 10 seconds'])
      if (await root.getByRole('button', { name }).count())
        throw new Error(`the audio player renders ${name}`)
    await mediaNoError(root, 'the end')
    return 'a group named "Test tone" around an audio element; the Seek takes the duration; Play and Pause, Mute and Unmute, ArrowLeft on the Volume act on the element; no captions, fullscreen or seek buttons; no Error'
  },
  async TourCentered(page) {
    const trigger = page.locator('.host button.button', { hasText: 'Start the tour' })
    await trigger.waitFor({ timeout: 3000 })
    await trigger.click()
    const popup = page.locator('.tour-popup')
    await tourStepIs(page, 'Welcome to Files', '1 of 3', 'the Trigger')
    await attributeIs(popup, 'data-centered', '', 'the welcome step')
    await countIs(popup.locator('.arrow'), 0, 'the welcome step: the Arrow')
    await countIs(page.locator('.tour-spotlight'), 0, 'the welcome step: the Spotlight')
    const box = await popup.boundingBox()
    const view = page.viewportSize()!
    if (
      !box ||
      Math.abs(box.x + box.width / 2 - view.width / 2) > 2 ||
      Math.abs(box.y + box.height / 2 - view.height / 2) > 2
    )
      throw new Error('the welcome step is not in the middle of the viewport')
    await focusIsOn(popup, 'the welcome step')
    await popup.getByRole('button', { name: 'Next' }).click()
    await tourStepIs(page, 'Upload files', '2 of 3', 'Next')
    await attributeIs(popup, 'data-centered', null, 'the upload step')
    await countIs(popup.locator('.arrow'), 1, 'the upload step: the Arrow')
    const upload = page.locator('.host .tour-toolbar button', { hasText: 'Upload' })
    await spotlightAround(page, upload, 'the upload step')
    await page.keyboard.press('ArrowRight')
    await tourStepIs(page, 'Filter the list', '3 of 3', 'ArrowRight')
    await page.keyboard.press('ArrowLeft')
    await tourStepIs(page, 'Upload files', '2 of 3', 'ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await tourStepIs(page, 'Welcome to Files', '1 of 3', 'ArrowLeft again')
    await attributeIs(popup, 'data-centered', '', 'back on the welcome step')
    await popup.getByRole('button', { name: 'Close tour' }).click()
    await tourClosed(page, 'Close tour')
    await focusIsOn(trigger, 'Close tour')
    return 'the welcome step is centered in the viewport with no Arrow and no Spotlight; Next anchors the next step to Upload with the Arrow and the spotlight; the arrow keys move one step at a time both ways, back to the centered step; Close tour returns focus to the Trigger'
  },
  async TourControlled(page) {
    const list = page.locator('.host .tour-steps')
    await list.waitFor({ timeout: 3000 })
    const item = (name: string) => list.getByRole('button', { name })
    await readoutShows(page, 'Closed. Step: compose.', 'on mount')
    await attributeIs(item('Compose'), 'aria-current', 'step', 'on mount')
    await item('Labels').click()
    const popup = page.locator('.tour-popup')
    await tourStepIs(page, 'Labels', '2 of 3', 'a press on Labels in the list')
    await readoutShows(page, 'Open. Step: labels.', 'a press on Labels in the list')
    await attributeIs(item('Labels'), 'aria-current', 'step', 'a press on Labels in the list')
    await countIs(page.locator('.backdrop'), 0, 'a tour with modal off: the Backdrop')
    await spotlightAround(
      page,
      page.locator('.host .tour-toolbar button', { hasText: 'Labels' }),
      'the labels step',
    )
    await item('Archive').click()
    await tourStepIs(page, 'Archive', '3 of 3', 'a press on Archive while open')
    await readoutShows(page, 'Open. Step: archive.', 'a press on Archive while open')
    await focusIsOn(popup, 'a press on Archive while open')
    await page.keyboard.press('ArrowLeft')
    await tourStepIs(page, 'Labels', '2 of 3', 'ArrowLeft')
    await readoutShows(page, 'Open. Step: labels.', 'ArrowLeft')
    const restart = page.locator('.host button.button', { hasText: 'Restart' })
    await restart.click()
    await tourStepIs(page, 'Compose', '1 of 3', 'Restart while open')
    await readoutShows(page, 'Open. Step: compose.', 'Restart while open')
    await popup.getByRole('button', { name: 'Close tour' }).click()
    await tourClosed(page, 'Close tour')
    await readoutShows(page, 'Closed. Step: compose.', 'Close tour')
    await item('Archive').click()
    await tourStepIs(page, 'Archive', '3 of 3', 'a press on Archive while closed')
    await page.keyboard.press('Escape')
    await tourClosed(page, 'Escape')
    await restart.click()
    await tourStepIs(page, 'Compose', '1 of 3', 'Restart while closed')
    await readoutShows(page, 'Open. Step: compose.', 'Restart while closed')
    await page.keyboard.press('Escape')
    await tourClosed(page, 'Escape after Restart')
    return 'open and step are the page’s: a press in the list opens the tour at that step and moves it while open (modal off, no Backdrop); ArrowLeft goes back through onStepChange; Restart (actionsRef.start) goes to the first step, open or closed; the readout follows'
  },
  async TourLateTarget(page) {
    const trigger = page.locator('.host button.button', { hasText: 'Show me around' })
    await trigger.waitFor({ timeout: 3000 })
    await readoutShows(page, 'No report loaded.', 'on mount')
    await trigger.click()
    const popup = page.locator('.tour-popup')
    await tourStepIs(page, 'Load a report', '1 of 2', 'the Trigger')
    await popup.getByRole('button', { name: 'Next' }).click()
    await attributeIs(popup, 'aria-busy', 'true', 'Next to the chart')
    await attributeIs(popup, 'data-resolving', '', 'Next to the chart')
    await tourStepIs(page, 'Load a report', '1 of 2', 'while the chart loads')
    await readoutShows(page, 'Loading the chart…', 'while the chart loads')
    await tourStepIs(page, 'Revenue by month', '2 of 2', 'the chart rendered')
    await attributeIs(popup, 'aria-busy', null, 'the chart rendered')
    await attributeIs(popup, 'data-resolving', null, 'the chart rendered')
    await spotlightAround(
      page,
      page.getByRole('img', { name: 'Revenue by month' }),
      'the chart step',
    )
    await page.keyboard.press('Escape')
    await tourClosed(page, 'Escape')
    await focusIsOn(trigger, 'Escape')
    return 'Next keeps the first step shown with aria-busy and data-resolving while the chart loads, then shows the chart step with the spotlight on it; Escape closes'
  },
  async Editable(page) {
    const preview = page.locator('.host .editable-preview')
    await preview.waitFor({ timeout: 3000 })
    await attributeIs(preview, 'role', 'button', 'on mount')
    await attributeIs(preview, 'tabindex', '0', 'on mount')
    await textIs(preview, 'Ada Lovelace', 'on mount')
    await preview.click()
    const input = page.getByRole('textbox', { name: 'Display name' })
    await focusIsOn(input, 'a press on the name')
    await inputValueIs(input, 'Ada Lovelace', 'a press on the name')
    await until(
      page,
      () => selectionOf(input),
      '0,12',
      (got) => `a press on the name: the selection is ${got}, not the whole text`,
    )
    await page.keyboard.type('Grace Hopper')
    await page.keyboard.press('Enter')
    await textIs(preview, 'Grace Hopper', 'Enter')
    await focusIsOn(preview, 'Enter')
    return 'the name is a button and the only tab stop; a press opens the field focused with the text selected; Enter saves and focuses the name'
  },
  async EditableMultiline(page) {
    const preview = page.locator('.host .editable-preview')
    await preview.waitFor({ timeout: 3000 })
    const lines = await preview.evaluate(
      (el) =>
        (el as unknown as { textContent: string | null }).textContent?.split('\n').length ?? 0,
    )
    if (lines !== 2) throw new Error(`the Preview holds ${lines} lines, expected 2`)
    const shown = await preview.boundingBox()
    if (!shown || shown.height < 56)
      throw new Error(`the Preview is ${shown?.height}px high, one line`)
    await preview.click()
    const input = page.getByRole('textbox', { name: 'Bio' })
    await focusIsOn(input, 'a press on the bio')
    const tag = await input.evaluate((el) => (el as unknown as { tagName: string }).tagName)
    if (tag !== 'TEXTAREA') throw new Error(`the Input is a ${tag}, not a textarea`)
    await page.keyboard.type('Countess.')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Poet.')
    await inputValueIs(input, 'Countess.\nPoet.', 'Enter in the textarea')
    const before = (await input.boundingBox())!.height
    await page.keyboard.press('Enter')
    await page.keyboard.type('Writer.')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Analyst.')
    await until(
      page,
      async () => (await input.boundingBox())!.height > before,
      true,
      () => `autoResize: the textarea stays ${before}px high with four lines`,
    )
    await page.keyboard.press('ControlOrMeta+Enter')
    await textIs(preview, 'Countess.\nPoet.\nWriter.\nAnalyst.', 'Ctrl+Enter')
    await focusIsOn(preview, 'Ctrl+Enter')
    return 'the Preview keeps the line breaks; a press opens a textarea where Enter types a line break and the field grows with its text; Ctrl+Enter or Cmd+Enter saves and focuses the Preview'
  },
  async EditableTriggers(page) {
    const preview = page.locator('.host .editable-preview')
    await preview.waitFor({ timeout: 3000 })
    await textIs(preview, 'Quarterly report', 'on mount')
    await attributeIs(preview, 'tabindex', '-1', 'on mount')
    const edit = page.getByRole('button', { name: 'Edit Project' })
    const box = await edit.boundingBox()
    if (!box || box.width < 24 || box.height < 24)
      throw new Error(`the Edit button is ${box?.width} by ${box?.height}, under 24 by 24`)
    const input = page.getByRole('textbox', { name: 'Project' })
    await preview.click()
    await page.waitForTimeout(150)
    if ((await input.count()) !== 0) throw new Error('a single click started an edit')
    await preview.dblclick()
    await focusIsOn(input, 'a double-click')
    await page.keyboard.type('Annual report')
    await page.keyboard.press('Tab')
    const save = page.getByRole('button', { name: 'Save Project' })
    await focusIsOn(save, 'Tab from the field')
    await inputValueIs(input, 'Annual report', 'Tab to Save keeps the edit open')
    await page.keyboard.press('Enter')
    await textIs(preview, 'Annual report', 'Enter on Save')
    await focusIsOn(edit, 'Enter on Save')
    return 'Edit is the tab stop and 24px; a single click on the title starts nothing and a double-click opens the field; Tab moves to Save without saving, Enter on it saves and focuses Edit'
  },
  async EditableForm(page) {
    const preview = page.locator('.host .editable-preview')
    await preview.waitFor({ timeout: 3000 })
    await textIs(preview, 'Choose a username', 'on mount')
    await attributeIs(preview, 'data-empty', '', 'on mount')
    const empty = await preview.boundingBox()
    if (!empty || empty.width < 24 || empty.height < 24)
      throw new Error(`the empty Preview is ${empty?.width} by ${empty?.height}, under 24 by 24`)
    const error = (text: string, step: string) =>
      page
        .locator('.host .error', { hasText: text })
        .waitFor({ timeout: 3000 })
        .catch(() => {
          throw new Error(`${step}: no error "${text}"`)
        })
    const save = page.locator('.host button[type=submit]', { hasText: 'Save' })
    await save.click()
    await error('Choose a username.', 'Save with no username')
    await focusIsOn(preview, 'Save with no username')
    await page.keyboard.press('Enter')
    const input = page.getByRole('textbox', { name: 'Username' })
    await focusIsOn(input, 'Enter on the Preview')
    await page.keyboard.type('Ada Lovelace')
    await page.keyboard.press('Enter')
    await error('Use lowercase letters, digits and hyphens.', 'Enter on Ada Lovelace')
    await focusIsOn(input, 'a refused save')
    await inputValueIs(input, 'Ada Lovelace', 'a refused save')
    await attributeIs(input, 'aria-invalid', 'true', 'a refused save')
    await attributeIs(input, 'data-rejected', '', 'a refused save')
    await textIs(page.locator('.host [role=status]'), 'Not saved', 'the announcement')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('ada-lovelace')
    await attributeIs(input, 'data-rejected', null, 'a new text')
    await page.keyboard.press('Enter')
    await textIs(preview, 'ada-lovelace', 'Enter on ada-lovelace')
    await save.click()
    await page
      .locator('.host .output', { hasText: 'username=ada-lovelace' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('Save does not submit the username')
      })
    return 'Save with no username shows the required error and focuses the placeholder; a username with a space is refused, keeps its text marked and is announced; a valid one is saved and submitted'
  },
  async SearchField(page) {
    const { host, input, clear } = searchParts(page, 'Search the docs')
    await input.waitFor({ timeout: 3000 })
    await inputValueIs(input, 'dialog', 'on mount')
    await attributeIs(input, 'type', 'text', 'on mount')
    await attributeIs(input, 'enterkeyhint', 'search', 'on mount')
    await attributeIs(input, 'inputmode', 'search', 'on mount')
    await attributeIs(host.locator('.search-field-icon'), 'aria-hidden', 'true', 'on mount')
    await attributeIs(clear, 'tabindex', '-1', 'on mount')
    await attributeIs(clear, 'aria-controls', await input.getAttribute('id'), 'on mount')
    const box = await clear.boundingBox()
    if (!box || box.width < 24 || box.height < 24)
      throw new Error(`the Clear is ${box?.width} by ${box?.height}, under 24 by 24`)
    await readoutShows(page, 'No search yet', 'on mount')
    await input.click()
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Last search: dialog', 'Enter')
    await page.keyboard.type('menu')
    await clearCountIs(clear, 1, 'typing')
    await clear.click()
    await inputValueIs(input, '', 'a press on the Clear')
    await focusIsOn(input, 'a press on the Clear')
    return 'a searchbox with enterkeyhint and inputmode search, an aria-hidden icon and a 24px Clear out of the Tab order pointing at it; Enter calls onSearch with the term; the Clear empties it and keeps focus in it'
  },
  async SearchFieldFilter(page) {
    const { host, input, clear } = searchParts(page, 'Filter countries')
    await input.waitFor({ timeout: 3000 })
    const items = host.locator('.search-field-list li')
    const listIs = (want: string[], step: string) =>
      until(
        page,
        () => items.allTextContents(),
        want,
        (got) => `${step}: the list shows ${got.join(', ')}`,
      )
    await readoutShows(page, '8 of 8 countries', 'on mount')
    await clearCountIs(clear, 0, 'on mount')
    await input.click()
    await page.keyboard.type('an')
    await listIs(['Canada', 'France', 'Japan'], 'typing an')
    await readoutShows(page, '3 of 8 countries', 'typing an')
    await page.keyboard.type('zz')
    await readoutShows(page, '0 of 8 countries', 'typing zz')
    await clear.click()
    await listIs(
      ['Argentina', 'Brazil', 'Canada', 'Denmark', 'Egypt', 'France', 'Japan', 'Kenya'],
      'a press on the Clear',
    )
    return 'the list follows each typed character; the Clear empties the field and shows every country again'
  },
  async SearchFieldControlled(page) {
    const { host, input, clear } = searchParts(page, 'Search packages')
    await input.waitFor({ timeout: 3000 })
    const value = host.locator('.muted', { hasText: 'Value:' })
    const reason = host.locator('.muted', { hasText: 'Reason:' })
    await inputValueIs(input, 'headless', 'on mount')
    await textIs(reason, 'Reason: set by the app', 'on mount')
    await input.click()
    await input.press('End')
    await page.keyboard.type(' ui')
    await textIs(value, 'Value: headless ui', 'typing')
    await textIs(reason, 'Reason: none', 'typing')
    await clear.click()
    await textIs(value, 'Value: (empty)', 'a press on the Clear')
    await textIs(reason, 'Reason: clear-press', 'a press on the Clear')
    await page.keyboard.type('base')
    await textIs(reason, 'Reason: none', 'typing after the clear')
    await host.getByRole('button', { name: 'Reset' }).click()
    await inputValueIs(input, 'headless', 'Reset')
    await textIs(reason, 'Reason: set by the app', 'Reset')
    await clearCountIs(clear, 1, 'Reset')
    return 'typing and the Clear change the controlled value with none and clear-press; Reset outside sets it back and the Clear returns'
  },
  async SearchFieldForm(page) {
    const { host, input, clear } = searchParts(page, 'Search the catalogue')
    await input.waitFor({ timeout: 3000 })
    await attributeIs(input, 'name', 'query', 'on mount')
    await input.click()
    await page.keyboard.type('lamp')
    await page.keyboard.press('Enter')
    await host
      .locator('.output', { hasText: 'query=lamp' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('Enter does not submit the form with the query')
      })
    await host.getByRole('button', { name: 'Reset' }).click()
    await inputValueIs(input, '', 'the form reset')
    await clearCountIs(clear, 0, 'the form reset')
    await input.click()
    await page.keyboard.type('rug')
    await host.getByRole('button', { name: 'Search', exact: true }).click()
    await host
      .locator('.output', { hasText: 'query=rug' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('Search does not submit the form with the query')
      })
    return 'Enter submits the form with query=lamp; the form reset empties the field and removes the Clear; the Search button submits the new term'
  },
  async Cascader(page) {
    const trigger = page.locator('.host .select')
    await selectValueIs(page, 'Choose a city')
    await attributeIs(trigger, 'aria-haspopup', 'tree', 'on mount')
    // The web Clear's button stays in the page, hidden, while there is no value.
    if (
      await page
        .locator(isHtml() ? '.host .cascader-clear:not([hidden])' : '.host .cascader-clear')
        .count()
    )
      throw new Error('the Clear shows without a value')
    await trigger.click()
    const tree = page.locator('[role=tree][aria-label="Places"]')
    await tree.waitFor({ timeout: 3000 })
    await selectExpanded(page, 'true', 'a click on the trigger')
    await cascaderFocusIs(page, 'Asia', 'opening without a value')
    await cascaderColumnsAre(
      tree,
      [
        ['Asia', 'Europe', 'Americas'],
        ['Japan', 'Korea'],
      ],
      'opening',
    )
    if (
      (await cascaderItem(tree, 'Asia')
        .locator(isHtml() ? '.cascader-item-icon:not([hidden])' : '.cascader-item-icon')
        .count()) !== 1
    )
      throw new Error('the parent Asia has no chevron')
    await page.keyboard.press('ArrowRight')
    await cascaderFocusIs(page, 'Japan', 'ArrowRight on Asia')
    await treeAttributeIs(cascaderItem(tree, 'Asia'), 'aria-expanded', 'true', 'ArrowRight')
    await page.keyboard.press('ArrowDown')
    await cascaderFocusIs(page, 'Korea', 'ArrowDown on Japan')
    await treeAttributeIs(cascaderItem(tree, 'Japan'), 'aria-expanded', 'false', 'ArrowDown')
    await cascaderColumnsAre(
      tree,
      [
        ['Asia', 'Europe', 'Americas'],
        ['Japan', 'Korea'],
        ['Seoul', 'Busan'],
      ],
      'ArrowDown on Japan',
    )
    await page.keyboard.press('ArrowRight')
    await cascaderFocusIs(page, 'Seoul', 'ArrowRight on Korea')
    if (
      await cascaderItem(tree, 'Seoul')
        .locator(isHtml() ? '.cascader-item-icon:not([hidden])' : '.cascader-item-icon')
        .count()
    )
      throw new Error('the leaf Seoul has a chevron')
    await page.keyboard.press('ArrowLeft')
    await cascaderFocusIs(page, 'Korea', 'ArrowLeft on Seoul')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await selectExpanded(page, 'false', 'Enter on Seoul')
    await selectValueIs(page, 'Asia / Korea / Seoul')
    await focusIsOn(trigger, 'Enter on Seoul')
    const clear = page.locator('.host .cascader-clear')
    await attributeIs(clear, 'aria-label', 'Clear', 'a value')
    await trigger.click()
    await cascaderFocusIs(page, 'Seoul', 'reopening with Seoul picked')
    await page.keyboard.press('Escape')
    await selectExpanded(page, 'false', 'Escape')
    await focusIsOn(trigger, 'Escape')
    await clear.click()
    await selectValueIs(page, 'Choose a city')
    return 'the trigger opens a tree with focus on Asia; Right and Left move between columns and Down moves the open path to Korea with its cities; Enter on Seoul closes and shows the path; reopening focuses it; Escape closes; Clear empties it'
  },
  async CascaderMultiple(page) {
    const trigger = page.locator('.host .select')
    await selectValueIs(page, 'Europe / France')
    await readoutShows(page, 'Value: france', 'on mount')
    await trigger.click()
    const tree = page.locator('[role=tree][aria-label="Markets"]')
    await tree.waitFor({ timeout: 3000 })
    await attributeIs(tree, 'aria-multiselectable', 'true', 'opening')
    await cascaderFocusIs(page, 'France', 'opening on the checked France')
    await treeAttributeIs(cascaderItem(tree, 'Europe'), 'aria-checked', 'mixed', 'opening')
    await treeAttributeIs(cascaderItem(tree, 'France'), 'aria-checked', 'true', 'opening')
    await page.keyboard.press('ArrowLeft')
    await cascaderFocusIs(page, 'Europe', 'ArrowLeft on France')
    await page.keyboard.press(' ')
    await treeAttributeIs(cascaderItem(tree, 'Europe'), 'aria-checked', 'true', 'Space on Europe')
    await treeAttributeIs(cascaderItem(tree, 'Spain'), 'aria-checked', 'true', 'Space on Europe')
    await readoutShows(page, 'Value: europe', 'Space on Europe')
    await selectExpanded(page, 'true', 'a check in a multiple cascader')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowRight')
    await cascaderFocusIs(page, 'Canada', 'ArrowRight on Americas')
    await page.keyboard.press(' ')
    await treeAttributeIs(
      cascaderItem(tree, 'Americas'),
      'aria-checked',
      'mixed',
      'Space on Canada',
    )
    await readoutShows(page, 'canada', 'Space on Canada')
    await readoutShows(page, 'europe', 'Space on Canada')
    // The trigger grew with the value, so the popup is still easing to its new place.
    const asiaBox = cascaderItem(tree, 'Asia').locator('.tree-check')
    await until(
      page,
      async () => {
        const before = await asiaBox.boundingBox()
        await page.waitForTimeout(50)
        const after = await asiaBox.boundingBox()
        return before?.x === after?.x && before?.y === after?.y
      },
      true,
      () => 'the popup keeps moving after Space on Canada',
    )
    await asiaBox.click()
    await treeAttributeIs(
      cascaderItem(tree, 'Asia'),
      'aria-checked',
      'true',
      'a click on the Asia box',
    )
    await readoutShows(page, 'asia', 'a click on the Asia box')
    return 'opens on the checked France with Europe mixed; Space on Europe checks its countries and keeps the popup open; Canada leaves Americas mixed; a click on the Asia box checks it; the value keeps whole regions as one entry'
  },
  async CascaderSearch(page) {
    const trigger = page.locator('.host .select')
    await trigger.click()
    const tree = page.locator('[role=tree][aria-label="Places"]')
    await tree.waitFor({ timeout: 3000 })
    const input = page.locator('.cascader-input')
    await focusIsOn(input, 'opening')
    await input.pressSequentially('sao')
    await cascaderColumnsAre(tree, [['Americas / Brazil / São Paulo']], '"sao" (no accent)')
    await attributeIs(tree.locator('.cascader-column'), 'data-results', '', 'the results column')
    await attributeIs(
      input,
      'aria-activedescendant',
      await tree.getByRole('treeitem').first().getAttribute('id'),
      '"sao"',
    )
    await page.keyboard.press('Enter')
    await selectExpanded(page, 'false', 'Enter on São Paulo')
    await selectValueIs(page, 'Americas / Brazil / São Paulo')
    await trigger.click()
    await focusIsOn(input, 'reopening')
    await inputValueIs(input, '', 'reopening')
    await input.pressSequentially('zzz')
    await page
      .locator('.cascader-empty', { hasText: 'No cities found' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('no match shows no empty text')
      })
    return 'focus stays in the input; "sao" lists São Paulo by its path in one results column, highlighted; Enter picks it; no match shows the empty text'
  },
  async CascaderLazy(page) {
    const tree = page.locator('.host [role=tree]')
    await tree.waitFor({ timeout: 3000 })
    const label = await textsOf(page, await tree.getAttribute('aria-labelledby'))
    if (label.join(' ') !== 'Office') throw new Error(`the columns are named "${label.join(' ')}"`)
    await readoutShows(page, 'Office: (none)', 'on mount')
    if ((await cascaderItem(tree, 'Antarctica').getAttribute('aria-expanded')) !== null)
      throw new Error('the leaf Antarctica is expandable')
    await cascaderItem(tree, 'Europe').click()
    await cascaderColumnsAre(
      tree,
      [
        ['Europe', 'Asia', 'Antarctica'],
        ['France', 'Germany'],
      ],
      'Europe loaded',
    )
    await cascaderItem(tree, 'France').click()
    await cascaderColumnsAre(
      tree,
      [
        ['Europe', 'Asia', 'Antarctica'],
        ['France', 'Germany'],
        ['Paris', 'Lyon'],
      ],
      'France loaded',
    )
    await cascaderItem(tree, 'Paris').click()
    await readoutShows(page, 'Office: Paris', 'a click on Paris')
    await treeAttributeIs(cascaderItem(tree, 'Paris'), 'aria-selected', 'true', 'a click on Paris')
    await cascaderFocusIs(page, 'Paris', 'a click on Paris')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowDown')
    await cascaderFocusIs(page, 'Asia', 'ArrowDown on Europe')
    await treeAttributeIs(cascaderItem(tree, 'Asia'), 'data-loading', '', 'ArrowDown on Europe')
    await cascaderColumnsAre(tree, [['Europe', 'Asia', 'Antarctica'], ['Japan']], 'Asia loaded')
    return 'the columns are named by the label; a click on a parent loads its children into the next column; Paris is chosen in place with focus kept; the highlight on Asia loads its children while it shows data-loading'
  },
  async ImageCompare(page) {
    const input = page.locator('.host input[type=range]')
    const root = page.locator('.host .image-compare')
    const position = () =>
      root.evaluate((el) =>
        (el as unknown as AngleNode).style.getPropertyValue('--image-compare-position'),
      )
    const percent = (value: number) =>
      page.evaluate(
        (n) =>
          new Intl.NumberFormat(undefined, {
            style: 'unit',
            unit: 'percent',
            unitDisplay: 'long',
          }).format(n),
        value,
      )
    await inputValueIs(input, '50', 'on mount')
    await attributeIs(input, 'aria-label', 'Photo before and after editing', 'on mount')
    await attributeIs(input, 'aria-valuetext', await percent(50), 'on mount')
    await input.focus()
    await page.keyboard.press('Home')
    await inputValueIs(input, '0', 'Home')
    await page.keyboard.press('Shift+ArrowRight')
    await inputValueIs(input, '10', 'Shift+ArrowRight at 0')
    await attributeIs(input, 'aria-valuetext', await percent(10), 'at 10')
    await pressAt(root, 0.75, 0.5)
    await inputValueIs(input, '75', 'a press at three quarters')
    const at = await position()
    if (at !== '75%') throw new Error(`75 writes --image-compare-position ${at}`)
    const focused = await input.evaluate(
      (el) =>
        el ===
        (globalThis as unknown as { document: { activeElement: unknown } }).document.activeElement,
    )
    if (!focused) throw new Error('a press on the comparison does not focus the input')
    const box = (await root.boundingBox())!
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5, { steps: 4 })
    await inputValueIs(input, '25', 'a drag to a quarter')
    await page.mouse.up()
    return 'named "Photo before and after editing", 50 ("50 percent"); Home 0, Shift+ArrowRight 10; a press at three quarters sets 75 and focuses; a drag from the Handle to a quarter 25'
  },
  async ImageCompareVertical(page) {
    const input = page.locator('.host input[type=range]')
    const root = page.locator('.host .image-compare')
    const divider = page.locator('.host .image-compare-divider')
    await attributeIs(root, 'data-orientation', 'vertical', 'on mount')
    await attributeIs(input, 'aria-orientation', 'vertical', 'on mount')
    await inputValueIs(input, '50', 'on mount')
    await input.focus()
    await page.keyboard.press('ArrowDown')
    await inputValueIs(input, '51', 'ArrowDown')
    await page.keyboard.press('ArrowUp')
    await inputValueIs(input, '50', 'ArrowUp')
    await page.keyboard.press('Home')
    await inputValueIs(input, '0', 'Home')
    await pressAt(root, 0.5, 0.75)
    await inputValueIs(input, '75', 'a press at three quarters of the height')
    const at = await root.evaluate((el) =>
      (el as unknown as AngleNode).style.getPropertyValue('--image-compare-position'),
    )
    if (at !== '75%') throw new Error(`75 writes --image-compare-position ${at}`)
    const line = (await divider.boundingBox())!
    const frame = (await root.boundingBox())!
    if (line.width < line.height * 10) throw new Error('the divider is not a horizontal line')
    const middle = line.y + line.height / 2 - frame.y
    if (Math.abs(middle - frame.height * 0.75) > 3)
      throw new Error(
        `the divider is ${Math.round(middle)}px down a frame ${Math.round(frame.height)}px high`,
      )
    return 'a vertical comparison: data-orientation and aria-orientation vertical; ArrowDown 51, ArrowUp 50, Home 0; a press at three quarters of the height sets 75 and puts a horizontal Divider there'
  },
  async ImageCompareControlled(page) {
    const input = page.locator('.host input[type=range]')
    const root = page.locator('.host .image-compare')
    const showing = (n: number, step: string) => readoutShows(page, `Showing ${n}% of Before`, step)
    await inputValueIs(input, '50', 'on mount')
    await showing(50, 'on mount')
    await page.locator('.host button', { hasText: 'Before only' }).click()
    await inputValueIs(input, '100', 'Before only')
    await showing(100, 'Before only')
    await page.locator('.host button', { hasText: 'After only' }).click()
    await inputValueIs(input, '0', 'After only')
    await showing(0, 'After only')
    await page.locator('.host button', { hasText: 'Split' }).click()
    await inputValueIs(input, '50', 'Split')
    await showing(50, 'Split')
    await pressAt(root, 0.25, 0.5)
    await inputValueIs(input, '25', 'a press at a quarter')
    await showing(25, 'a press at a quarter')
    await input.focus()
    await page.keyboard.press('End')
    await inputValueIs(input, '100', 'End')
    await showing(100, 'End')
    return 'three buttons set the position to 100, 0 and 50 and the text follows; a press at a quarter sets 25 and End sets 100, and the text follows each'
  },
  async PhoneInput(page) {
    const root = page.locator('.host .phone-input')
    const input = page.locator('.host .phone-input-input')
    const trigger = page.locator('.host .phone-input-trigger')
    const hidden = page.locator('.host input[name=phone]')
    const dialog = page.locator('[role=dialog]')
    const numberIs = (want: string, step: string) =>
      until(
        page,
        async () =>
          (await hidden.count())
            ? await hidden.inputValue()
            : await root.evaluate((el) => (el as unknown as { value: string }).value),
        want,
        (got) => `${step}: the number is ${got}, expected ${want}`,
      )
    await attributeIs(root, 'role', 'group', 'on mount')
    await attributeIs(input, 'type', 'tel', 'on mount')
    await attributeIs(trigger, 'role', 'combobox', 'on mount')
    await attributeIs(trigger, 'aria-haspopup', 'dialog', 'on mount')
    await attributeIs(root, 'data-country', 'US', 'on mount')
    await input.click()
    await page.keyboard.type('5551234567')
    await numberIs('+15551234567', 'typing 5551234567 in the United States')
    await attributeIs(root, 'data-possible', '', 'typing 5551234567')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.press('Backspace')
    await page.keyboard.insertText('+49 30 123456')
    await numberIs('+4930123456', 'inserting +49 30 123456')
    await attributeIs(root, 'data-country', 'DE', 'inserting +49 30 123456')
    await trigger.click()
    await dialog.waitFor({ timeout: 3000 })
    const count = await dialog.locator('[role=option]').count()
    if (count !== 12) throw new Error(`${count} countries, expected 12`)
    await page.keyboard.type('turk', { delay: 30 })
    await page.waitForFunction(
      () => document.querySelectorAll('[role=dialog] [role=option]').length === 1,
      undefined,
      { timeout: 3000 },
    )
    await page.locator('[role=option]', { hasText: 'Türkiye' }).click()
    await dialog.waitFor({ state: 'detached', timeout: 3000 })
    await attributeIs(root, 'data-country', 'TR', 'choosing Türkiye')
    await numberIs('+9030123456', 'choosing Türkiye keeps the national digits')
    const back = await trigger.evaluate(
      (el) =>
        el ===
        (globalThis as unknown as { document: { activeElement: unknown } }).document.activeElement,
    )
    if (!back) throw new Error('focus did not return to the Trigger')
    return 'a group with a tel Input and a combobox Trigger that opens a dialog; 5551234567 gives +15551234567 in the United States; +49 30 123456 moves the country to DE; the picker lists 12 countries, "turk" leaves Türkiye, which keeps the digits (+9030123456) and returns focus to the Trigger'
  },
  async PhoneInputForm(page) {
    const input = page.locator('.host .phone-input-input')
    const submit = page.locator('.host button[type=submit]')
    const output = page.locator('.host .output')
    const errorIs = (text: string, step: string) =>
      page
        .locator('.host .error', { hasText: text })
        .waitFor({ timeout: 3000 })
        .catch(() => {
          throw new Error(`${step}: no message "${text}"`)
        })
    await attributeIs(input, 'type', 'tel', 'on mount')
    await submit.click()
    await errorIs('Enter a phone number before you send.', 'Send without a number')
    if (await output.count()) throw new Error('submitted without a number')
    await input.click()
    await page.keyboard.type('555')
    await submit.click()
    await errorIs('That number is too short or too long for the country.', 'Send with 555')
    if (await output.count()) throw new Error('submitted a short number')
    await input.click()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('5551234567')
    await submit.click()
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent())?.trim()
    if (text !== 'phone=+15551234567') throw new Error(`submitted ${text}`)
    await until(
      page,
      () => page.locator('.host .error', { hasText: /\S/ }).count(),
      0,
      () => 'a message stays after a send with a full number',
    )
    return 'Send without a number shows "Enter a phone number before you send."; 555 shows the length message; 5551234567 submits phone=+15551234567 and the messages go'
  },
  async PhoneInputCountries(page) {
    const root = page.locator('.host .phone-input')
    const input = page.locator('.host .phone-input-input')
    const trigger = page.locator('.host .phone-input-trigger')
    const dialog = page.locator('[role=dialog]')
    await attributeIs(root, 'data-country', 'FR', 'on mount')
    await trigger.click()
    await dialog.waitFor({ timeout: 3000 })
    const names = await dialog
      .locator('[role=option] .phone-input-name')
      .evaluateAll((els) => (els as unknown as SegmentNode[]).map((el) => el.textContent))
    if (names.join() !== 'Germany,France,Spain,Italy')
      throw new Error(`the picker lists ${names.join() || 'nothing'}`)
    await page.locator('[role=option]', { hasText: 'Spain' }).click()
    await dialog.waitFor({ state: 'detached', timeout: 3000 })
    await attributeIs(root, 'data-country', 'ES', 'choosing Spain')
    await input.click()
    await page.keyboard.insertText('+39 06 1234567')
    await attributeIs(root, 'data-country', 'IT', 'inserting +39 06 1234567')
    return 'France chosen on mount; the picker lists Germany, France, Spain, Italy in that order; choosing Spain sets ES and +39 moves the country to IT'
  },
  async PaymentCard(page) {
    const { number, expiry, cvc, brand, error } = cardParts(page)
    await inputValueIs(number, '', 'on mount')
    await attributeIs(expiry, 'placeholder', 'MM/YY', 'on mount')
    await number.click()
    await page.keyboard.type('4111111111111111')
    await inputValueIs(number, '4111 1111 1111 1111', 'typing a Visa number')
    await textIs(brand, 'Visa', 'typing a Visa number')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.insertText('378282246310005')
    await inputValueIs(number, '3782 822463 10005', 'an American Express number over it')
    await textIs(brand, 'American Express', 'an American Express number over it')
    await cvc.click()
    await page.keyboard.type('12345')
    await inputValueIs(cvc, '1234', 'typing five digits of code')
    await expiry.click()
    await page.keyboard.type('120')
    await page.keyboard.press('Backspace')
    await page.keyboard.type('20')
    await inputValueIs(expiry, '12/20', 'typing 120, Backspace and 20')
    await page.keyboard.press('Tab')
    await error('This card has expired.', 'leaving a past date')
    return '4111 1111 1111 1111 reads Visa and 3782 822463 10005 American Express, whose code takes 4 digits; 12/20 shows "This card has expired." on blur'
  },
  async PaymentCardAutoAdvance(page) {
    const { number, expiry, cvc, focusIs } = cardParts(page)
    await number.click()
    await page.keyboard.type('378282246310005')
    await focusIs(expiry, 'an American Express number')
    await page.locator('.host', { hasText: 'On the front of the card, 4 digits.' }).waitFor({
      timeout: 3000,
    })
    await page.keyboard.type(cardExpiry())
    await focusIs(cvc, 'the expiry')
    await page.keyboard.press('Backspace')
    await focusIs(expiry, 'Backspace in the empty code')
    await inputValueIs(expiry, cardExpiry(), 'Backspace in the empty code')
    return 'a full American Express number moves to the expiry and changes the hint of the code, the expiry moves to the code, and Backspace in the empty code goes back without deleting'
  },
  async PaymentCardForm(page) {
    const { number, expiry, cvc, error } = cardParts(page)
    const output = page.locator('.host .output:visible')
    const pay = page.locator('.host button[type=submit]')
    await pay.click()
    await error('Enter the card number.', 'Pay with nothing')
    if (await output.count()) throw new Error('submitted with nothing')
    await number.click()
    await page.keyboard.type('4111111111111111')
    await expiry.click()
    await page.keyboard.type(cardExpiry())
    await cvc.click()
    await page.keyboard.type('123')
    await pay.click()
    await textIs(output, 'Card ending in 1111 submitted.', 'Pay with a full card')
    await page.locator('.host button[type=reset]').click()
    await until(
      page,
      () => output.count(),
      0,
      () => 'the confirmation stays after Reset',
    )
    await inputValueIs(number, '', 'Reset')
    return 'Pay with nothing shows "Enter the card number."; a full card submits and only its last four digits are shown; Reset empties the number and the confirmation'
  },
  async AnnouncementBanner(page) {
    const items = page.locator('.host .announcement-banner-item:visible:not([inert])')
    const reset = page.locator('.host .announcement-banner-button')
    await reset.click()
    await items.filter({ hasText: 'Orders pause' }).waitFor({ timeout: 3000 })
    await items.locator('.announcement-banner-close').press('Enter')
    await items.filter({ hasText: 'autumn menu' }).waitFor({ timeout: 3000 })
    await page.locator('.host .announcement-banner-item:focus').waitFor({ timeout: 3000 })
    await page.reload()
    await items.filter({ hasText: 'autumn menu' }).waitFor({ timeout: 10000 })
    // The stored state is painted before hydration: the button works only after it.
    await page.waitForLoadState('networkidle')
    if ((await items.count()) !== 1) throw new Error('the dismissed message came back on reload')
    await reset.click()
    await items.filter({ hasText: 'Orders pause' }).waitFor({ timeout: 3000 })
    return 'the higher priority shows first; Enter on Close moves focus to the next message; a reload keeps the dismissal and reset brings it back'
  },
  async AnnouncementBannerOutage(page) {
    const items = page.locator('.host .announcement-banner-item:visible')
    await items.filter({ hasText: 'Card payments' }).waitFor({ timeout: 3000 })
    if ((await page.locator('.host .announcement-banner-close:visible').count()) !== 0)
      throw new Error('the outage has a Close')
    await page.locator('.host .announcement-banner-button').click()
    await items.filter({ hasText: 'bread workshop' }).waitFor({ timeout: 3000 })
    return 'the outage has no Close; resolving it shows the queued message'
  },
  async AnnouncementBannerArrival(page) {
    // The message on its way out is inert.
    const items = page.locator('.host .announcement-banner-item:visible:not([inert])')
    const status = page.locator('.host [role="status"]')
    const publish = page.locator('.host .announcement-banner-button').first()
    await items.filter({ hasText: 'on Saturdays' }).waitFor({ timeout: 3000 })
    await publish.click()
    await items.filter({ hasText: 'running late' }).waitFor({ timeout: 3000 })
    await status.filter({ hasText: 'running late' }).waitFor({ state: 'attached', timeout: 3000 })
    await items.locator('.announcement-banner-close').press('Enter')
    await items.filter({ hasText: 'on Saturdays' }).waitFor({ timeout: 3000 })
    await items.locator('.announcement-banner-close').press('Enter')
    await page.locator('.host .announcement-banner-region').waitFor({ state: 'hidden', timeout: 3000 })
    await publish.and(page.locator(':focus')).waitFor({ timeout: 3000 })
    return 'a later message is said by the Status; after the last dismissal focus is on finalFocus'
  },
  async SectionNav(page) {
    const host = page.locator('.host')
    const links = host.locator('a.section-nav-link')
    const bar = host.locator('.section-nav-indicator')
    const showing = host.locator('.muted')
    const url = page.url()
    const barIsUnder = async (index: number, step: string) => {
      const link = links.nth(index)
      await until(
        page,
        async () => {
          const [a, b] = await Promise.all([bar.boundingBox(), link.boundingBox()])
          return !!a && !!b && Math.abs(a.x - b.x) < 1 && Math.abs(a.width - b.width) < 1
        },
        true,
        () => `${step}: the bar is not under link ${index}`,
      )
    }
    await countIs(links, 4, 'the Links')
    await attributeIs(links.nth(0), 'aria-current', 'page', 'on mount')
    await barIsUnder(0, 'on mount')
    await links.nth(1).click()
    await textIs(showing, 'Showing: Issues', 'a click on Issues')
    await attributeIs(links.nth(1), 'aria-current', 'page', 'a click on Issues')
    await attributeIs(links.nth(0), 'aria-current', null, 'a click on Issues')
    await barIsUnder(1, 'a click on Issues')
    await links.nth(1).focus()
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await textIs(showing, 'Showing: Settings', 'End then Enter')
    await barIsUnder(3, 'End then Enter')
    if (page.url() !== url) throw new Error(`a Link navigated the page to ${page.url()}`)
    return 'Code current with the bar under it; a click on Issues, and End then Enter on Settings, move aria-current and the bar while the page URL stays'
  },
  async SectionNavMore(page) {
    const host = page.locator('.host')
    const links = host.locator('a.section-nav-link')
    const showing = host.locator('.muted')
    const more = host.getByRole('button', { name: 'More items' })
    const hidden = page.locator('.section-nav-more-link')
    await countIs(links, 8, 'the Links')
    await more.click()
    await hidden.first().waitFor()
    const before = await hidden.count()
    if (before < 1) throw new Error('More lists nothing in a narrow frame')
    await hidden.last().click()
    await countIs(hidden, 0, 'the popup after a choice')
    await textIs(showing, 'Showing: Settings', 'Settings chosen from More')
    await attributeIs(links.nth(7), 'aria-current', 'page', 'Settings chosen from More')
    await links.nth(7).waitFor({ state: 'visible' })
    await more.click()
    await hidden.first().waitFor()
    return `More lists ${before} sections; choosing Settings closes it, marks Settings, keeps it in the row, and More opens again`
  },
  async SectionNavScroll(page) {
    const host = page.locator('.host')
    const list = host.locator('.section-nav-strip')
    const links = host.locator('a.section-nav-link')
    const inView = async (index: number, step: string) => {
      const link = links.nth(index)
      await until(
        page,
        async () => {
          const [a, b] = await Promise.all([list.boundingBox(), link.boundingBox()])
          return !!a && !!b && b.x >= a.x - 1 && b.x + b.width <= a.x + a.width + 1
        },
        true,
        () => `${step}: link ${index} is out of view`,
      )
    }
    await attributeIs(links.nth(6), 'aria-current', 'page', 'on mount')
    await inView(6, 'on mount')
    await attributeIs(list, 'data-overflow-x-start', '', 'on mount')
    await links.nth(6).focus()
    await page.keyboard.press('Home')
    await page.keyboard.press('Enter')
    await inView(0, 'Home then Enter')
    await attributeIs(list, 'data-overflow-x-start', null, 'at the start')
    await attributeIs(list, 'data-overflow-x-end', '', 'at the start')
    return 'Security current and in view on mount with links out of view before it; Home then Enter scrolls to Code and only the end side overflows'
  },
  async TruncatedText(page) {
    const texts = page.locator('.host .truncated-text-line')
    const popup = page.locator('.truncated-text-popup')
    await countIs(texts, 4, 'the texts')
    for (let index = 0; index < 3; index++) {
      await attributeIs(texts.nth(index), 'data-truncated', '', `text ${index} on mount`)
      await attributeIs(texts.nth(index), 'tabindex', '0', `text ${index} on mount`)
    }
    await attributeIs(texts.nth(3), 'data-truncated', null, 'a text that fits')
    await attributeIs(texts.nth(3), 'tabindex', null, 'a text that fits')
    const wide = page.locator('.host .truncated-text-toggle')
    await wide.selectOption('box-wide')
    await attributeIs(texts.nth(0), 'data-truncated', null, 'a box wide enough')
    await wide.selectOption('box-narrow')
    await attributeIs(texts.nth(0), 'data-truncated', '', 'a narrow box again')
    await texts.nth(0).focus()
    await page.keyboard.press('Tab')
    await popup.filter({ hasText: 'keeps the basket' }).waitFor({ timeout: 3000 })
    await popup.filter({ hasText: 'Quarterly revenue report' }).waitFor({ state: 'detached', timeout: 3000 })
    await attributeIs(popup, 'aria-hidden', 'true', 'the open popup')
    await page.keyboard.press('Escape')
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return 'three texts are cut and are tab stops, the one that fits is neither; Tab to the second shows its whole string and Escape hides it'
  },
  async TruncatedTextTable(page) {
    const links = page.locator('.host .truncated-text-link')
    const keys = page.locator('.host .truncated-text-line')
    const popup = page.locator('.truncated-text-popup')
    await countIs(links, 3, 'the links')
    await attributeIs(keys.nth(0), 'data-truncated', '', 'a long key')
    if ((await links.locator('[tabindex="0"]').count()) !== 0)
      throw new Error('a text inside a link took a tab stop')
    await links.nth(0).focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await popup.filter({ hasText: 'Quarterly revenue report' }).waitFor({ timeout: 3000 })
    await page.keyboard.press('Escape')
    await popup.waitFor({ state: 'detached', timeout: 3000 })
    return 'the long key is cut, no text inside a link is a tab stop, and focus on the first link shows the whole file name'
  },
  async TruncatedTextPopover(page) {
    const details = page.locator('.host button').first()
    await details.click()
    const card = page.locator('.truncated-text-record-popup')
    await card.filter({ hasText: 'Annual report of the cooperative' }).waitFor({ timeout: 3000 })
    await page.keyboard.press('Escape')
    await card.waitFor({ state: 'detached', timeout: 3000 })
    return 'Details opens a popover with the whole name and Escape closes it'
  },
  async BottomNavigation(page) {
    const nav = page.locator('.host .bottom-navigation')
    const links = page.locator('.host .bottom-navigation-link')
    const scroller = page.locator('.host .bottom-navigation-page')
    const height = () =>
      page.evaluate(() =>
        (
          globalThis as unknown as {
            document: { documentElement: { style: { getPropertyValue(name: string): string } } }
          }
        ).document.documentElement.style.getPropertyValue('--bottom-navigation-height'),
      )
    // Short of the end, where the bar expands again.
    const scrollDown = () =>
      scroller.evaluate((el) => {
        const box = el as unknown as {
          scrollTop: number
          scrollHeight: number
          clientHeight: number
        }
        box.scrollTop = Math.round((box.scrollHeight - box.clientHeight) * 0.8)
      })
    const focusedLink = async (index: number, step: string) => {
      const at = await links.evaluateAll((els) =>
        els.findIndex(
          (el) =>
            el ===
            (globalThis as unknown as { document: { activeElement: unknown } }).document
              .activeElement,
        ),
      )
      if (at !== index) throw new Error(`${step}: focus is on link ${at}, expected ${index}`)
    }
    await attributeIs(nav, 'aria-label', 'Main', 'on mount')
    await attributeIs(links.nth(0), 'aria-current', 'page', 'on mount')
    await attributeIs(links.nth(1), 'aria-current', null, 'on mount')
    await attributeIs(nav, 'data-collapsed', null, 'on mount')
    const expanded = await height()
    if (!/^\d+(\.\d+)?px$/.test(expanded))
      throw new Error(`--bottom-navigation-height is "${expanded}"`)
    await links.nth(0).focus()
    await page.keyboard.press('ArrowRight')
    await focusedLink(1, 'ArrowRight')
    await page.keyboard.press('End')
    await focusedLink(3, 'End')
    await page.keyboard.press('ArrowRight')
    await focusedLink(3, 'ArrowRight at the end')
    await page.keyboard.press('Home')
    await focusedLink(0, 'Home')
    await scrollDown()
    await attributeIs(nav, 'data-collapsed', '', 'a scroll down')
    if ((await height()) !== expanded) throw new Error('the height changed while the bar collapsed')
    if ((await links.count()) !== 4) throw new Error('a collapsed bar lost a link')
    const hidden = await links.evaluateAll((els) =>
      els.map((el) => (el as unknown as { ariaHidden: string | null }).ariaHidden),
    )
    if (hidden.some((value) => value === 'true')) throw new Error('a collapsed link is aria-hidden')
    await scroller.evaluate((el) => {
      ;(el as unknown as { scrollTop: number }).scrollTop = 0
    })
    await attributeIs(nav, 'data-collapsed', null, 'a scroll back to the top')
    await scrollDown()
    await attributeIs(nav, 'data-collapsed', '', 'a second scroll down')
    await links.nth(2).focus()
    await attributeIs(nav, 'data-collapsed', null, 'focus entering the bar')
    return 'named "Main", Home current with the height written in px; ArrowRight, End and Home move focus without wrapping; a scroll down sets data-collapsed with the height and the four links kept, a scroll back and focus entering the bar clear it'
  },
  async BottomNavigationRouter(page) {
    const host = page.locator('.host')
    const links = host.locator('a.bottom-navigation-link')
    const title = host.locator('.bottom-navigation-title')
    const address = host.locator('.bottom-navigation-address')
    const url = page.url()
    await countIs(links, 4, 'the Links')
    await attributeIs(links.nth(0), 'aria-current', 'page', 'on mount')
    await textIs(title, 'Home', 'on mount')
    await textIs(address, '/home', 'on mount')
    await links.nth(1).click()
    await textIs(title, 'Search', 'a click on Search')
    await textIs(address, '/search', 'a click on Search')
    await attributeIs(links.nth(1), 'aria-current', 'page', 'a click on Search')
    await attributeIs(links.nth(0), 'aria-current', null, 'a click on Search')
    if (page.url() !== url) throw new Error(`a click navigated the page to ${page.url()}`)
    await links.nth(2).focus()
    await page.keyboard.press('Enter')
    await textIs(title, 'Inbox', 'Enter on Inbox')
    await textIs(address, '/inbox', 'Enter on Inbox')
    await attributeIs(links.nth(2), 'aria-current', 'page', 'Enter on Inbox')
    await attributeIs(links.nth(1), 'aria-current', null, 'Enter on Inbox')
    if (page.url() !== url) throw new Error(`Enter navigated the page to ${page.url()}`)
    return 'four hrefs that never navigate: a click on Search and Enter on Inbox change the address, the heading and the one aria-current Link while the page URL stays'
  },
  async BottomNavigationMore(page) {
    const host = page.locator('.host')
    const links = host.locator('a.bottom-navigation-link')
    const more = host.getByRole('button', { name: 'More' })
    const opened = host.locator('.bottom-navigation-card')
    const menu = page.locator('[role=menu]')
    await countIs(links, 4, 'the Links')
    await textIs(opened, 'Last opened from More: nothing yet', 'on mount')
    await links.nth(3).focus()
    await page.keyboard.press('ArrowRight')
    await focusIs(more, true, 'ArrowRight from Profile')
    await page.keyboard.press('ArrowRight')
    await focusIs(more, true, 'ArrowRight at the end')
    await page.keyboard.press('ArrowLeft')
    await focusIs(links.nth(3), true, 'ArrowLeft from More')
    await more.focus()
    await page.keyboard.press('Enter')
    await menu.getByRole('menuitem', { name: 'Downloads' }).waitFor({ timeout: 3000 })
    await countIs(menu.getByRole('menuitem'), 3, 'the menu')
    await page.keyboard.press('Escape')
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    await focusIs(more, true, 'Escape')
    await more.click()
    await menu.getByRole('menuitem', { name: 'Settings' }).click()
    await page.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 })
    await textIs(opened, 'Last opened from More: Settings', 'the Settings item')
    return 'four Links and a More button in the fifth Item: the arrow keys reach it from Profile and come back, Enter opens a menu of three, Escape returns focus to More, and Settings is reported'
  },
  async BottomNavigationFloating(page) {
    const host = page.locator('.host')
    const phone = host.locator('.bottom-navigation-phone')
    const nav = host.locator('.bottom-navigation')
    const labels = host.locator('.bottom-navigation-label')
    const scroller = host.locator('.bottom-navigation-page')
    const gaps = async () => {
      const [outer, bar] = await Promise.all([phone.boundingBox(), nav.boundingBox()])
      if (!outer || !bar) throw new Error('the bar or the phone has no box')
      return {
        left: bar.x - outer.x,
        right: outer.x + outer.width - bar.x - bar.width,
        bottom: outer.y + outer.height - bar.y - bar.height,
      }
    }
    const near = (value: number) => value >= 10 && value <= 15
    const scrollTo = (share: number) =>
      scroller.evaluate((el, at) => {
        const box = el as unknown as {
          scrollTop: number
          scrollHeight: number
          clientHeight: number
        }
        box.scrollTop = Math.round((box.scrollHeight - box.clientHeight) * at)
      }, share)
    const labelOpacity = () =>
      labels
        .first()
        .evaluate(
          (el) =>
            (
              globalThis as unknown as { getComputedStyle(e: unknown): { opacity: string } }
            ).getComputedStyle(el).opacity,
        )
    const before = await gaps()
    if (!near(before.left) || !near(before.right) || !near(before.bottom))
      throw new Error(`the bar is not inside a 12px gap: ${JSON.stringify(before)}`)
    const radius = await nav.evaluate((el) =>
      parseFloat(
        (
          globalThis as unknown as { getComputedStyle(e: unknown): { borderTopLeftRadius: string } }
        ).getComputedStyle(el).borderTopLeftRadius,
      ),
    )
    if (radius < 20) throw new Error(`the bar's radius is ${radius}px`)
    await attributeIs(nav, 'data-collapsed', null, 'on mount')
    await until(page, labelOpacity, '1', (got) => `the labels are at opacity ${got} on mount`)
    await scrollTo(0.8)
    await attributeIs(nav, 'data-collapsed', '', 'a scroll down')
    await until(page, labelOpacity, '0', (got) => `the collapsed labels are at opacity ${got}`)
    await countIs(host.locator('.bottom-navigation-link'), 4, 'the collapsed Links')
    const collapsed = await gaps()
    if (!near(collapsed.left) || !near(collapsed.bottom))
      throw new Error(`the collapsed bar left its gap: ${JSON.stringify(collapsed)}`)
    await scrollTo(1)
    await attributeIs(nav, 'data-collapsed', null, 'the end of the page')
    await until(
      page,
      async () => {
        const [card, bar] = await Promise.all([
          host.locator('.bottom-navigation-card').last().boundingBox(),
          nav.boundingBox(),
        ])
        return !!card && !!bar && card.y + card.height <= bar.y + 1
      },
      true,
      () => 'the last card is under the bar at the end of the page',
    )
    return 'a rounded bar 12px from both sides and the bottom; a scroll down fades the labels to icons and keeps the gap, the four Links and the end of the page clears the bar by the height plus the gap'
  },
  async AnimatedImage(page) {
    const host = page.locator('.host')
    const root = host.locator('.animated-image')
    const image = host.locator('.animated-image-img')
    const still = host.locator('.animated-image-still')
    await attributeIs(root, 'data-playing', '', 'on mount')
    await until(
      page,
      () => image.evaluate((img) => (img as unknown as { naturalWidth: number }).naturalWidth),
      240,
      (got) => `the GIF is ${got}px wide`,
    )
    await host.getByRole('button', { name: 'Stop animation' }).click()
    await attributeIs(still, 'data-visible', '', 'after Stop')
    await attributeIs(root, 'data-playing', null, 'after Stop')
    await host.getByRole('button', { name: 'Play animation' }).click()
    await attributeIs(still, 'data-visible', null, 'after Play')
    return 'Stop draws the first frame over the GIF and renames the button; Play takes it away'
  },
  async AnimatedImageStill(page) {
    const host = page.locator('.host')
    const image = host.locator('.animated-image-img')
    const file = () =>
      image.evaluate((img) =>
        (img as unknown as { currentSrc: string }).currentSrc.includes('still'),
      )
    await until(page, file, true, () => 'the stopped image is not the still')
    await host.getByRole('button', { name: 'Play animation' }).click()
    await until(page, file, false, () => 'Play left the still in place')
    await countIs(host.locator('canvas'), 0, 'the canvases')
    return 'it starts on the still, Play loads the animation, and no canvas is drawn'
  },
  async AnimatedImageControlled(page) {
    const host = page.locator('.host')
    const roots = host.locator('.animated-image')
    await countIs(roots, 2, 'the Roots')
    await host.getByRole('button', { name: 'Stop all' }).click()
    await attributeIs(roots.nth(0), 'data-playing', null, 'after Stop all')
    await attributeIs(roots.nth(1), 'data-playing', null, 'after Stop all')
    await host.getByRole('button', { name: 'Play animation' }).nth(1).click()
    await attributeIs(roots.nth(0), 'data-playing', null, 'a press on the second')
    await attributeIs(roots.nth(1), 'data-playing', '', 'a press on the second')
    return 'one button stops both, and each keeps its own control'
  },
  async LinkCard(page) {
    const host = page.locator('.host')
    const cards = host.locator('.link-card')
    const texts = host.locator('.link-card-text')
    const save = host.getByRole('button', { name: 'Save' })
    const hash = () => Promise.resolve(new URL(page.url()).hash)
    const hashIs = (want: string, step: string) =>
      until(page, hash, want, (got) => `${step}: the hash is "${got}", expected "${want}"`)
    await countIs(cards, 2, 'the Roots')
    await attributeIs(cards.nth(0), 'data-linked', '', 'on mount')
    await texts.nth(1).click()
    await hashIs('#sourdough', 'a click on the text of the second card')
    await save.nth(0).click()
    await attributeIs(save.nth(0), 'aria-pressed', 'true', 'a click on Save')
    await host.locator('.link-card-chart').nth(0).click()
    const box = (await texts.nth(0).boundingBox())!
    await page.mouse.move(box.x + 2, box.y + 8)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2, box.y + 8, { steps: 5 })
    await page.mouse.up()
    await page.waitForTimeout(200)
    await hashIs('#sourdough', 'Save, the chart and a text selection on the first card')
    await page.evaluate('getSelection().removeAllRanges()')
    await texts.nth(0).click()
    await hashIs('#tides', 'a click on the text of the first card')
    await host.locator('.link-card-author').nth(1).click()
    await hashIs('#sourdough-author', 'a click on the author link')
    return 'a press on the text follows the card; Save, the chart and a dragged selection do not, and the author link goes to its own address'
  },
  async LinkCardTable(page) {
    const host = page.locator('.host')
    const rows = host.locator('.link-card-row')
    const remind = host.getByRole('button', { name: 'Remind Nordlicht Studio' })
    const hash = () => Promise.resolve(new URL(page.url()).hash)
    const hashIs = (want: string, step: string) =>
      until(page, hash, want, (got) => `${step}: the hash is "${got}", expected "${want}"`)
    await countIs(rows, 3, 'the rows')
    await attributeIs(rows.nth(0), 'data-linked', '', 'on mount')
    await remind.click()
    await attributeIs(remind, 'aria-pressed', 'true', 'a click on Remind')
    await page.waitForTimeout(200)
    await hashIs('', 'a click on Remind')
    await rows.nth(1).locator('td').nth(0).click()
    await hashIs('#inv-1042', 'a click on a cell of the second row')
    return 'a press on a cell follows the row and the Remind button does not'
  },
  async LinkCardRouter(page) {
    const host = page.locator('.host')
    const cards = host.locator('.link-card')
    const texts = host.locator('.link-card-text')
    const route = host.locator('.muted')
    const url = page.url()
    await countIs(cards, 2, 'the Roots')
    await attributeIs(cards.nth(1), 'data-linked', '', 'on mount')
    await textIs(route, 'Route /posts', 'on mount')
    await texts.nth(1).click()
    await textIs(route, 'Route /posts/knots', 'a click on the text of the second card')
    await host.locator('a.link-card-link').nth(0).click()
    await textIs(route, 'Route /posts/tides', 'a click on the first Link')
    if (page.url() !== url) throw new Error(`the page left for ${page.url()}`)
    return 'a press on the surface runs the router handler of the Link and the page stays'
  },
  async SwipeActions(page) {
    const host = page.locator('.host')
    const rows = host.locator('.swipe-actions')
    const status = host.locator('[role=status]')
    const button = (name: string) => host.getByRole('button', { name, exact: true })
    const report = button('Actions for Report.pdf')
    await countIs(rows, 3, 'the Roots')
    await report.click()
    await attributeIs(rows.nth(0), 'data-open', 'end', 'a click on the Trigger')
    await focusIsOn(rows.nth(0).getByRole('button', { name: 'Archive' }), 'a click on the Trigger')
    await page.keyboard.press('Escape')
    await attributeIs(rows.nth(0), 'data-open', null, 'Escape')
    await focusIsOn(report, 'Escape')
    await report.click()
    await touchSwipe(page, rows.nth(1).locator('.swipe-actions-name'), 70, 0)
    await attributeIs(rows.nth(1), 'data-open', 'start', 'a swipe to the right')
    await attributeIs(rows.nth(0), 'data-open', null, 'a swipe on the second row')
    await rows.nth(1).getByRole('button', { name: 'Pin' }).click()
    await textIs(status, 'Pinned Invoice.pdf', 'a click on Pin')
    await attributeIs(rows.nth(1), 'data-open', null, 'a click on Pin')
    const { width } = (await rows.nth(0).boundingBox())!
    await touchSwipe(page, report, -0.8 * width, 0)
    await textIs(status, 'Deleted Report.pdf', 'a full swipe')
    await countIs(rows, 2, 'the Roots after a full swipe')
    await focusIsOn(button('Actions for Invoice.pdf'), 'a full swipe')
    await button('Undo').click()
    await textIs(status, 'Restored Report.pdf', 'Undo')
    await countIs(rows, 3, 'the Roots after Undo')
    return 'the Trigger opens the end and focuses Archive, Escape goes back to it; a swipe on the second row opens its start and closes the first, Pin runs and closes; a full swipe deletes the row, focus goes to the next Trigger and Undo restores it'
  },
  async SwipeActionsGridList(page) {
    const host = page.locator('.host')
    const rows = host.locator('.swipe-actions')
    const last = host.locator('.muted')
    await countIs(rows, 3, 'the Roots')
    await touchSwipe(page, rows.nth(0).locator('.swipe-actions-content'), -120, 0)
    await attributeIs(rows.nth(0), 'data-open', 'end', 'a swipe to the left')
    await textIs(last, 'Last action: none', 'a swipe to the left')
    await rows.nth(0).getByRole('button', { name: 'Share' }).click()
    await textIs(last, 'Last action: Shared Report.pdf', 'a click on Share')
    await attributeIs(rows.nth(0), 'data-open', null, 'a click on Share')
    await rows.nth(1).locator('.swipe-actions-name').click()
    await textIs(last, 'Last action: Opened Invoice.pdf', 'a click on the second row')
    await host.getByRole('button', { name: 'Actions for Notes.md' }).click()
    await focusIsOn(rows.nth(2).getByRole('button', { name: 'Share' }), 'a click on the Trigger')
    await rows.nth(2).getByRole('button', { name: 'Delete' }).click()
    await textIs(last, 'Last action: Deleted Notes.md', 'a click on Delete')
    await countIs(rows, 2, 'the Roots after Delete')
    return 'a swipe opens the row and runs no row action, Share runs and closes; a press on a row opens it; the Trigger focuses Share and Delete removes the row'
  },
  async SwipeActionsControlled(page) {
    const host = page.locator('.host')
    const row = host.locator('.swipe-actions')
    const readout = host.locator('.muted')
    const shows = (side: string, reason: string, step: string) =>
      textIs(readout, `Open side: ${side}. Last reason: ${reason}.`, step)
    await shows('none', 'none', 'on mount')
    await host.getByRole('button', { name: 'Show start' }).click()
    await shows('start', 'none', 'Show start')
    await attributeIs(row, 'data-open', 'start', 'Show start')
    await readout.click()
    await shows('none', 'outside-press', 'a press outside')
    await touchSwipe(page, row.locator('.swipe-actions-name'), -70, 0)
    await shows('end', 'swipe', 'a swipe to the left')
    await attributeIs(row, 'data-open', 'end', 'a swipe to the left')
    await row.getByRole('button', { name: 'Archive' }).focus()
    await page.keyboard.press('Escape')
    await shows('none', 'escape-key', 'Escape')
    await attributeIs(row, 'data-open', null, 'Escape')
    return 'the app opens the start; a press outside, a swipe and Escape report their side and reason and the row follows'
  },
  async ListDetail(page) {
    await listDetailRoundTrip(page)
    return 'one pane at a time in a narrow box: a press shows the detail with its Title focused, and Back shows the list with the Item focused'
  },
  async ListDetailRouter(page) {
    const host = page.locator('.host')
    const path = host.locator('.list-detail-path')
    const url = page.url()
    await listDetailRoundTrip(page, async (step) => {
      await textIs(path, step === 'open' ? '/mail/grace' : '/mail', `the path after ${step}`)
    })
    await host.getByRole('button', { name: 'Open a deep link' }).click()
    await textIs(path, '/mail/grace', 'the path after the deep link')
    await attributeIs(host.locator('.list-detail'), 'data-view', 'detail', 'the deep link')
    await host.locator('.list-detail-back').click()
    await textIs(path, '/mail', 'the path after Back from the deep link')
    if (page.url() !== url) throw new Error(`the page left for ${page.url()}`)
    return 'the links change the route of the example and the page stays; Back from a deep link goes to the list'
  },
  async ListDetailSplitter(page) {
    const host = page.locator('.host')
    const separator = host.locator('.list-detail-separator')
    const isStacked = (await host.locator('.list-detail').getAttribute('data-stacked')) !== null
    if ((await separator.isVisible()) === isStacked) {
      throw new Error(`the Separator is ${isStacked ? 'shown in one pane' : 'hidden between two'}`)
    }
    await listDetailRoundTrip(page, async (step) => {
      if (await separator.isVisible()) throw new Error(`${step}: the Separator is shown in one pane`)
      const shown = step === 'open' ? 'detail' : 'list'
      const [panel, root] = await Promise.all([
        host.locator(`.list-detail-${shown}-panel`).boundingBox(),
        host.locator('.list-detail').boundingBox(),
      ])
      if (!panel || !root || Math.abs(panel.width - root.width) > 3) {
        throw new Error(`${step}: the pane is ${panel?.width}px wide in a box of ${root?.width}px`)
      }
    })
    return 'the Separator stands between two panes only, and one pane alone fills the box'
  },
  async BottomNavigationChat(page) {
    const host = page.locator('.host')
    const nav = host.locator('.bottom-navigation')
    const scroller = host.locator('.bottom-navigation-messages')
    const messages = host.locator('.bottom-navigation-message')
    const input = host.getByLabel('Message', { exact: true })
    const lastIsVisible = () =>
      until(
        page,
        async () => {
          const [last, list] = await Promise.all([
            messages.last().boundingBox(),
            scroller.boundingBox(),
          ])
          return (
            !!last && !!list && last.y + last.height <= list.y + list.height + 1 && last.y >= list.y
          )
        },
        true,
        () => 'the last message is not in view at the bottom of the list',
      )
    await countIs(messages, 14, 'the messages')
    await lastIsVisible()
    await attributeIs(nav, 'data-collapsed', null, 'on mount')
    const room = await scroller.evaluate((el) => {
      const box = el as unknown as { scrollHeight: number; clientHeight: number }
      return box.scrollHeight - box.clientHeight
    })
    if (room < 120) throw new Error(`the list scrolls ${room}px, too little to test`)
    await scroller.evaluate((el) => {
      const box = el as unknown as { scrollTop: number; scrollHeight: number; clientHeight: number }
      box.scrollTop = -Math.round((box.scrollHeight - box.clientHeight) * 0.5)
    })
    await attributeIs(nav, 'data-collapsed', '', 'a scroll up')
    await scroller.evaluate((el) => {
      ;(el as unknown as { scrollTop: number }).scrollTop = 0
    })
    await attributeIs(nav, 'data-collapsed', null, 'a scroll back to the bottom')
    await input.fill('On my way')
    await input.press('Enter')
    await countIs(messages, 15, 'the messages after Send')
    await textIs(messages.last(), 'On my way', 'the sent message')
    await inputValueIs(input, '', 'the input after Send')
    await lastIsVisible()
    const size = page.viewportSize()
    if (!size) throw new Error('the page has no viewport size')
    await input.focus()
    await attributeIs(nav, 'data-keyboard-open', null, 'focus in the input with no keyboard')
    await page.setViewportSize({ width: size.width, height: size.height - 300 })
    await attributeIs(nav, 'data-keyboard-open', '', 'a shorter viewport with the input focused')
    if (await nav.isVisible()) throw new Error('the bar stays visible while the keyboard is open')
    await page.setViewportSize(size)
    await attributeIs(nav, 'data-keyboard-open', null, 'the viewport back to its size')
    await until(
      page,
      () => nav.isVisible(),
      true,
      () => 'the bar did not come back',
    )
    return 'fourteen messages from the bottom of a column-reverse list; a scroll up collapses the bar and a scroll back expands it; Enter sends and the new message stays in view; a shorter viewport with the input focused sets data-keyboard-open and hides the bar, and the original size brings it back'
  },
  async Header(page) {
    const { frame, rows } = headerOf(page)
    await attributeIs(rows.nth(1), 'data-hidden', null, 'on mount')
    await scrollFrame(frame, 200)
    await attributeIs(rows.nth(2), 'data-hidden', '', 'a scroll down')
    await headerRowIsAtTop(page, 1)
    await rows.nth(2).getByRole('link', { name: 'Bread' }).focus()
    await attributeIs(rows.nth(2), 'data-hidden', null, 'focus in the hidden row')
    const scrolled = await frame.evaluate((el) => el.scrollTop)
    if (scrolled !== 200) throw new Error(`focus moved the frame to ${scrolled}`)
    return 'the static row leaves, the search row stays and the hidden departments come back on focus without a scroll'
  },
  async HeaderCode(page) {
    const { frame, rows } = headerOf(page)
    await scrollFrame(frame, 200)
    await attributeIs(rows.nth(0), 'data-hidden', '', 'a scroll down')
    await headerRowIsAtTop(page, 1)
    await scrollFrame(frame, 150)
    await attributeIs(rows.nth(0), 'data-hidden', null, 'a scroll up')
    return 'the bar hides, the section links take its place and it comes back on the way up'
  },
  async HeaderCompact(page) {
    const { frame, rows } = headerOf(page)
    const height = await frame.evaluate((el) => el.scrollHeight)
    await scrollFrame(frame, 200)
    await attributeIs(rows.nth(0), 'data-compact', '', 'a scroll down')
    await until(
      page,
      () => frame.evaluate((el) => el.scrollHeight),
      height,
      (got) => `the content moved: ${got} instead of ${height}`,
    )
    await scrollFrame(frame, 0)
    await attributeIs(rows.nth(0), 'data-compact', null, 'back at the top')
    return 'the row gets smaller once scrolled past and the scroll height does not change'
  },
  async DrillDownMenu(page) {
    const host = page.locator('.host')
    const levels = host.locator('.drill-down-level')
    const men = host.getByRole('button', { name: 'Men', exact: true })
    await attributeIs(levels.nth(0), 'data-active', '', 'on mount')
    await attributeIs(levels.nth(1), 'data-ahead', '', 'on mount')
    await attributeIs(levels.nth(1), 'inert', '', 'on mount')
    await men.click()
    await attributeIs(levels.nth(0), 'data-behind', '', 'a press on Men')
    await focusedReads(page, 'Men', 'a press on Men')
    await page.keyboard.press('ArrowDown')
    await focusedReads(page, 'All Men', 'ArrowDown from the Title')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowRight')
    await focusedReads(page, 'Shoes', 'ArrowRight on Shoes')
    await attributeIs(levels.nth(2), 'data-active', '', 'ArrowRight on Shoes')
    await page.keyboard.press('Escape')
    await attributeIs(levels.nth(1), 'data-active', '', 'Escape')
    await focusedReads(page, 'Shoes', 'Escape')
    await page.keyboard.press('ArrowLeft')
    await focusedReads(page, 'Men', 'ArrowLeft')
    await attributeIs(levels.nth(0), 'data-active', '', 'ArrowLeft')
    await page.keyboard.press('Enter')
    await attributeIs(levels.nth(1), 'data-active', '', 'Enter on Men')
    await host.getByRole('button', { name: 'All departments', exact: true }).click()
    await focusedReads(page, 'Men', 'Back')
    const sideways = await host.locator('.drill-down-viewport').evaluate((el) => el.scrollLeft)
    if (sideways !== 0) throw new Error(`the Viewport scrolled sideways by ${sideways}px`)
    return 'a Trigger, ArrowRight and Enter focus the Title; Escape, ArrowLeft and Back focus the opening Trigger; the other Levels are inert'
  },
  async DrillDownMenuDrawer(page) {
    const host = page.locator('.host')
    const open = () => host.getByRole('button', { name: 'Menu', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Shop' })
    await open()
    await dialog.waitFor()
    await attributeIs(dialog.getByRole('link', { name: 'Boots' }), 'aria-current', 'page', 'open')
    await dialog.getByRole('link', { name: 'Boots' }).focus()
    await page.keyboard.press('Escape')
    await focusedReads(page, 'Shoes', 'Escape at depth two')
    await page.keyboard.press('Escape')
    await focusedReads(page, 'Men', 'Escape at depth one')
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    await open()
    await dialog.getByRole('link', { name: 'Sneakers' }).click()
    await dialog.waitFor({ state: 'hidden' })
    await textIncludes(host.locator('.drill-down-current'), 'Sneakers', 'a followed link')
    return 'the panel opens at the current page; Escape goes back twice before it closes; a followed link changes the page and closes it'
  },
  async DrillDownMenuResponsive(page) {
    const host = page.locator('.host')
    const section = host.getByRole('button', { name: 'Men', exact: true })
    const menu = host.getByRole('button', { name: 'Menu', exact: true })
    const wide = await section.isVisible()
    if (wide !== page.viewportSize()!.width > 520) {
      const width = await host.locator('.drill-down-page').evaluate((el) => el.clientWidth)
      throw new Error(`the wrong navigation is displayed: the header is ${width}px wide`)
    }
    if (wide) {
      if (await menu.isVisible()) throw new Error('both navigations are displayed')
      await section.click()
      await page.getByRole('link', { name: 'Shirts' }).click()
      await textIncludes(host.locator('.drill-down-current'), 'Shirts', 'a NavigationMenu link')
      return 'the wide header shows the NavigationMenu alone, and its link changes the page'
    }
    await menu.click()
    const dialog = page.getByRole('dialog', { name: 'Shop' })
    await dialog.getByRole('link', { name: 'Sneakers' }).click()
    await dialog.waitFor({ state: 'hidden' })
    await textIncludes(host.locator('.drill-down-current'), 'Sneakers', 'a followed link')
    return 'the narrow header shows the menu button alone, and a link in its panel changes the page'
  },
  async HeaderPhone(page) {
    const host = page.locator('.host')
    await host.getByRole('button', { name: 'Menu' }).click()
    const dialog = page.getByRole('dialog', { name: 'Menu' })
    await dialog.waitFor()
    await dialog.getByRole('link', { name: 'Pastry' }).click()
    await dialog.waitFor({ state: 'hidden' })
    return 'the menu button opens the drawer and a link in it closes it'
  },
  async HeaderSmall(page) {
    const { frame, rows } = headerOf(page)
    await scrollFrame(frame, 200)
    await attributeIs(rows.nth(1), 'data-hidden', '', 'a scroll down')
    await scrollFrame(frame, 150)
    await attributeIs(rows.nth(1), 'data-hidden', null, 'a scroll up')
    return 'in a view taller than the media query the header hides and returns'
  },
  async RollingNumber(page) {
    const total = page.locator('.host .rolling-number-large')
    await rollingNumberIs(page, total, '$50.00')
    await page.locator('.host').getByRole('button', { name: 'Add a seat' }).click()
    await rollingNumberIs(page, total, '$62.50')
    await until(
      page,
      () => total.locator('[role=status]').textContent(),
      '$62.50',
      (got) => `the status says ${got}`,
    )
    return 'a seat more rolls the total, which is then announced'
  },
  async RollingNumberFormat(page) {
    const numbers = page.locator('.host .rolling-number')
    await rollingNumberIs(page, numbers.first(), '12.8K')
    await page.locator('.host').getByRole('button', { name: 'Next week' }).click()
    await rollingNumberIs(page, numbers.first(), '13.2K')
    await rollingNumberIs(page, numbers.nth(3), '13,00,002')
    return 'compact and Indian grouping roll to the next values'
  },
  async RollingNumberLive(page) {
    const quote = page.locator('.host .rolling-number')
    const host = page.locator('.host')
    await rollingNumberIs(page, quote, '$184.20')
    await host.getByRole('button', { name: 'Start updates' }).click()
    await rollingNumberIs(page, quote, '$184.95')
    await host.getByRole('button', { name: 'Pause updates' }).click()
    await page.waitForTimeout(2000)
    await rollingNumberIs(page, quote, '$184.95')
    return 'updates start, move the digits and stop when paused'
  },
  async LoadingOverlay(page) {
    const { root, content, overlay, status, note } = loadingOverlayOf(page)
    const name = root.locator('input[name=name]')
    await overlay.waitFor({ state: 'hidden' })
    await inertIs(content, false, 'on mount')
    await textIs(note, '', 'on mount')
    await name.focus()
    await page.keyboard.press('Enter')
    await overlay.waitFor()
    await inertIs(content, true, 'while saving')
    await attributeIs(content, 'aria-busy', 'true', 'while saving')
    await inertIs(status, false, 'the status region while saving')
    await focusIs(root, true, 'while saving')
    await textIs(status, 'Loading', 'while saving')
    await textIs(note, 'Address saved.', 'after the save')
    await inertIs(content, false, 'after the save')
    await attributeIs(content, 'aria-busy', null, 'after the save')
    await focusIs(name, true, 'after the save')
    await attributeIs(root, 'tabindex', null, 'after the save')
    await textIs(status, 'Loading finished', 'after the save')
    await overlay.waitFor({ state: 'hidden' })
    return 'Enter in the form shows the overlay, makes the Content inert and moves focus to the Root; the end gives the region and the focus back, and both are announced'
  },
  async LoadingOverlayRefresh(page) {
    const { root, content, overlay, status, note } = loadingOverlayOf(page)
    const scroller = page.locator('.host .loading-overlay-scroller')
    const quick = root.getByRole('button', { name: 'Quick refresh' })
    // The buttons are not in the accessibility tree while the Content is inert.
    const slow = root.locator('button').nth(1)
    await quick.click()
    await textIs(note, 'Refreshes finished: 1', 'a quick refresh')
    await focusIs(quick, true, 'a quick refresh')
    await textIs(status, '', 'a quick refresh')
    await overlay.waitFor({ state: 'hidden' })
    await slow.click()
    await overlay.waitFor()
    await inertIs(content, true, 'a slow refresh')
    await focusIs(root, true, 'a slow refresh')
    await scrollFrame(scroller, 120)
    const [frame, spinner] = [
      await scroller.boundingBox(),
      await root.locator('.loading-overlay-pinned').boundingBox(),
    ]
    if (
      !frame ||
      !spinner ||
      spinner.y < frame.y ||
      spinner.y + spinner.height > frame.y + frame.height
    )
      throw new Error('the spinner left the view of the scrolled list')
    await textIs(note, 'Refreshes finished: 2', 'a slow refresh')
    await focusIs(slow, true, 'after a slow refresh')
    await inertIs(content, false, 'after a slow refresh')
    await textIs(status, 'Loading finished', 'after a slow refresh')
    return 'a 100 ms refresh shows and announces nothing and leaves focus alone; a slow one covers the list with the spinner in view while it scrolls, and focus returns to the button'
  },
  async LoadingOverlayProgress(page) {
    const { root, content, overlay, status, note } = loadingOverlayOf(page)
    const start = content.locator('button')
    const cancel = overlay.locator('button')
    const bar = overlay.locator('[role=progressbar]')
    await start.focus()
    await page.keyboard.press('Enter')
    await overlay.waitFor()
    await focusIs(root, true, 'an import')
    await textIs(status, 'Importing contacts', 'an import')
    await page.keyboard.press('Tab')
    await focusIs(cancel, true, 'Tab from the Root')
    await page.keyboard.press('Enter')
    await textIs(note, 'Import cancelled.', 'Cancel')
    await inertIs(content, false, 'Cancel')
    await focusIs(start, true, 'Cancel')
    await overlay.waitFor({ state: 'hidden' })
    await page.keyboard.press('Enter')
    await overlay.waitFor()
    await until(
      page,
      async () => Number(await bar.getAttribute('aria-valuenow')) >= 50,
      true,
      () => 'the progress bar did not reach 50',
    )
    await textIs(note, 'Imported 120 contacts.', 'a whole import')
    await focusIs(start, true, 'a whole import')
    return 'Tab goes from the blocked region to Cancel, which ends the import and returns focus to its button; a second import moves the progress bar and finishes'
  },
  async CameraCapture(page) {
    const { button, statusIs, take } = cameraOf(page)
    await statusIs('idle', 'on mount')
    await button('Start camera').click()
    await take()
    await button('Retake').click()
    await take()
    await button('Use photo').click()
    await statusIs('idle', 'Use photo')
    await textIs(page.locator('.host .camera-capture-file-name'), 'photo.jpg', 'Use photo')
    await focusIs(button('Start camera'), true, 'Use photo')
    return 'the camera starts on a press, a photo is taken, retaken and handed to the file upload, and focus returns to Start'
  },
  async CameraCaptureAvatar(page) {
    const { button, take } = cameraOf(page)
    await button('Start camera').click()
    await take()
    await button('Use photo').click()
    await page.locator('.host .camera-capture-area').waitFor()
    await page.locator('.host').getByRole('button', { name: 'Save avatar' }).click()
    await page.locator('.host').getByAltText('Your avatar').waitFor()
    return 'the photo opens in the cropper and its crop is shown'
  },
  async CameraCaptureDocument(page) {
    const { button, take } = cameraOf(page)
    const note = page.locator('.host .camera-capture-hint').last()
    await textIs(note, 'No document yet.', 'on mount')
    await button('Start camera').click()
    await take()
    await button('Use photo').click()
    await until(
      page,
      async () => /^document\.jpg, \d+ kB$/.test((await note.textContent())?.trim() ?? ''),
      true,
      () => 'the note does not name the document',
    )
    return 'the photo is handed over under its file name'
  },
  async CameraCaptureScan(page) {
    const { button, statusIs } = cameraOf(page)
    await button('Start scanning').click()
    await statusIs('live', 'Start scanning')
    await button('Stop camera').click()
    await statusIs('idle', 'Stop camera')
    await page.locator('.host').getByLabel('Code', { exact: true }).fill('4006381333931')
    await page.keyboard.press('Enter')
    await textIs(page.locator('.host .camera-capture-codes li'), '4006381333931', 'Enter')
    return 'the camera starts and stops, and a typed code joins the list'
  },
  async CameraCaptureDialog(page) {
    const { button, take } = cameraOf(page)
    const open = page.locator('.host').getByRole('button', { name: 'Take a photo' })
    const dialog = page.getByRole('dialog', { name: 'Take a photo' })
    await open.click()
    await take()
    await button('Use photo').click()
    await dialog.waitFor({ state: 'hidden' })
    await page.locator('.host').getByAltText('The photo you took').waitFor()
    await focusIs(open, true, 'Use photo')
    return 'the camera starts with the dialog, and Use photo closes it, shows the photo and returns focus'
  },
  async Stories(page) {
    const { root, button, isShown, progress } = storiesOf(page)
    await until(
      page,
      async () => (await progress(0)) > 0,
      true,
      () => 'the first segment does not fill',
    )
    await button('Pause').click()
    await attributeIs(root, 'data-playing', null, 'Pause')
    const stopped = await progress(0)
    await page.waitForTimeout(200)
    if ((await progress(0)) !== stopped) throw new Error('the segment fills while stopped')
    await isShown(1, 3, 'Pause')
    await button('Next story').click()
    await isShown(2, 3, 'Next')
    const box = (await button('Next story').boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await attributeIs(root, 'data-held', '', 'a hold')
    await page.mouse.up()
    await attributeIs(root, 'data-held', null, 'the end of a hold')
    await isShown(2, 3, 'a hold')
    await button('Play').focus()
    await page.keyboard.press('ArrowRight')
    await isShown(3, 3, 'ArrowRight')
    await page.keyboard.press('Enter')
    await button('Pause').waitFor()
    await until(
      page,
      async () => (await progress(2)) > 0,
      true,
      () => 'the last segment does not fill after Play',
    )
    return 'the segment fills until Pause; a press on Next goes on and a hold does not; ArrowRight and Enter work from the control'
  },
  async StoriesVideo(page) {
    const { root, button, isShown, progress } = storiesOf(page)
    const video = root.locator('video')
    await until(
      page,
      async () => (await progress(0)) > 0,
      true,
      () => 'the segment does not follow the clip',
    )
    await button('Unmute').click()
    await button('Mute').waitFor()
    if (await video.evaluate((el: HTMLVideoElement) => el.muted))
      throw new Error('the clip stays muted after Unmute')
    await button('Next story').click()
    await isShown(2, 2, 'Next')
    if (!(await video.evaluate((el: HTMLVideoElement) => el.paused)))
      throw new Error('the clip plays on after its story')
    return 'the segment follows a muted clip, Unmute gives it sound and Next pauses it'
  },
  async StoriesDialog(page) {
    const { root, button, isShown } = storiesOf(page)
    const ana = page.locator('.host').getByRole('button', { name: 'Stories by Ana' })
    await ana.click()
    await page.getByRole('dialog', { name: 'Stories' }).waitFor()
    await attributeIs(root, 'aria-label', 'Ana', 'opening')
    await isShown(1, 2, 'opening')
    await button('Next story').click()
    await isShown(2, 2, 'Next')
    await button('Next story').click()
    await attributeIs(root, 'aria-label', 'Bo', 'the end of a person')
    await page.keyboard.press('Escape')
    await root.waitFor({ state: 'hidden' })
    await attributeIs(ana, 'data-seen', '', 'closing')
    return 'a press opens the stories of a person, their end goes on to the next one, and the tray marks what was seen'
  },
  async StoriesControlled(page) {
    const { root, button, isShown, progress } = storiesOf(page)
    const host = page.locator('.host')
    await host.getByRole('button', { name: 'Stop playing' }).click()
    await attributeIs(root, 'data-playing', null, 'Stop playing')
    await host.getByRole('button', { name: 'Start over' }).click()
    await isShown(1, 3, 'Start over')
    for (const index of [2, 3]) {
      await button('Next story').click()
      await isShown(index, 3, 'Next')
    }
    await button('Next story').click()
    await textIs(host.locator('.stories-state'), 'Story 3 of 3 · the end', 'Next on the last story')
    await host.getByRole('button', { name: 'Resume' }).click()
    await attributeIs(root, 'data-playing', '', 'Resume')
    await until(
      page,
      async () => {
        const passed = await progress(2)
        return passed > 0 && passed < 1
      },
      true,
      () => 'the last story does not start over',
    )
    return 'buttons outside the Root stop, rewind and resume it, and Resume after the end starts the last story over'
  },
  async ZoomableView(page) {
    const { viewport, content, zoomIn, zoomOut, reset, pan } = zoomableViewOf(page)
    const value = page.locator('.host .zoomable-view-value')
    await zoomIs(content, '1', 'on mount')
    await attributeIs(zoomOut, 'aria-disabled', 'true', 'on mount')
    await attributeIs(pan('left'), 'aria-disabled', 'true', 'on mount')
    await zoomIn.click()
    await zoomIs(content, '1.5', 'Zoom in')
    await textIs(value, '150%', 'Zoom in')
    await attributeIs(viewport, 'data-zoomed', '', 'Zoom in')
    await attributeIs(pan('left'), 'aria-disabled', 'false', 'Zoom in')
    await viewport.focus()
    for (let press = 0; press < 3; press += 1) await page.keyboard.press('ArrowLeft')
    await attributeIs(pan('left'), 'aria-disabled', 'true', 'ArrowLeft up to the edge')
    await attributeIs(pan('right'), 'aria-disabled', 'false', 'ArrowLeft up to the edge')
    await page.keyboard.press('Escape')
    await zoomIs(content, '1', 'Escape')
    await attributeIs(viewport, 'data-zoomed', null, 'Escape')
    await attributeIs(reset, 'aria-disabled', 'true', 'Escape')
    return 'Zoom in shows 150% and turns the Pan buttons on; ArrowLeft pans up to the edge, which turns that button off; Escape fits the image again'
  },
  async ZoomableViewControlled(page) {
    const { viewport, content } = zoomableViewOf(page)
    const readout = page.locator('.host .muted')
    await textIs(readout, 'Zoom held by the page: 100%', 'on mount')
    await page.locator('.host').getByRole('button', { name: 'Double' }).click()
    await zoomIs(content, '2', 'Double')
    await textIs(readout, 'Zoom held by the page: 200%', 'Double')
    await viewport.focus()
    await page.keyboard.press('0')
    await zoomIs(content, '1', 'the 0 key')
    await textIs(readout, 'Zoom held by the page: 100%', 'the 0 key')
    return 'a button of the page zooms to 200%; the 0 key fits the image and the page reads 100%'
  },
  async ZoomableViewDiagram(page) {
    const { viewport, content } = zoomableViewOf(page)
    await attributeIs(viewport, 'aria-labelledby', 'zoomable-view-heading', 'on mount')
    await attributeIs(viewport, 'aria-label', null, 'on mount')
    await viewport.hover()
    await page.mouse.wheel(0, -100)
    await attributeIs(viewport, 'data-zoomed', '', 'a plain wheel turn')
    await viewport.focus()
    await page.keyboard.press('0')
    await zoomIs(content, '1', 'the 0 key')
    return 'the heading names the Viewport; a plain wheel turn zooms the diagram and the 0 key fits it'
  },
  async Sticky(page) {
    const header = page.locator('.host .sticky-bar')
    const frame = page.locator('.host .sticky-frame')
    await attributeIs(header, 'data-stuck', null, 'on mount')
    await scrollFrame(frame, 200)
    await attributeIs(header, 'data-stuck', '', 'a scroll past its place')
    await scrollFrame(frame, 0)
    await attributeIs(header, 'data-stuck', null, 'a scroll back')
    return 'data-stuck set only once the header holds the top edge'
  },
  async StickyStacked(page) {
    const bars = page.locator('.host .sticky-bar')
    const frame = page.locator('.host .sticky-frame')
    await scrollFrame(frame, 200)
    await attributeIs(bars.nth(1), 'data-stuck', '', 'a scroll')
    const banner = await bars.nth(0).boundingBox()
    const header = await bars.nth(1).boundingBox()
    if (!banner || !header || Math.abs(header.y - banner.y - banner.height) > 1)
      throw new Error('the header is not under the banner')
    return 'the header holds under the banner'
  },
  async StickySidebar(page) {
    const header = page.locator('.host .sticky-bar')
    const side = page.locator('.host .sticky-side')
    await scrollFrame(page.locator('.host .sticky-frame'), 200)
    const top = await header.boundingBox()
    const column = await side.boundingBox()
    if (!top || !column || Math.abs(column.y - top.y - top.height) > 1)
      throw new Error('the side column is not under the header')
    return 'the side column holds under the header'
  },
  async StickyReveal(page) {
    const bar = page.locator('.host .sticky-cart')
    const frame = page.locator('.host .sticky-frame')
    await attributeIs(bar, 'data-hidden', '', 'on mount')
    await attributeIs(bar, 'inert', '', 'on mount')
    await scrollFrame(frame, 200)
    await attributeIs(bar, 'data-hidden', null, 'the button scrolled past')
    await attributeIs(bar, 'inert', null, 'the button scrolled past')
    await scrollFrame(frame, 0)
    await attributeIs(bar, 'data-hidden', '', 'a scroll back')
    return 'the bar is hidden and inert until the first button is scrolled past'
  },
  async StickySmall(page) {
    const notice = page.locator('.host .sticky-notice')
    await attributeIs(notice, 'data-overflowing', '', 'on mount')
    return 'the notice taller than the space left sets data-overflowing'
  },
  async StickyBackToTop(page) {
    return stickyBackToTop(page, 'link')
  },
  async StickyBackToTopButton(page) {
    return stickyBackToTop(page, 'button')
  },
  async TableOfContents(page) {
    const links = page.locator('.host .toc-link')
    await attributeIs(page.locator('.host .toc'), 'aria-label', 'On this page', 'on mount')
    await attributeIs(links.nth(0), 'aria-current', 'location', 'on mount')
    await scrollFrame(page.locator('.host .toc-frame'), 10000)
    await attributeIs(links.last(), 'aria-current', 'location', 'at the end')
    await attributeIs(links.nth(0), 'aria-current', null, 'at the end')
    await links.filter({ hasText: 'Water' }).click()
    await attributeIs(links.filter({ hasText: 'Water' }), 'aria-current', 'location', 'a press')
    await countIs(page.locator('.host .toc-link[aria-current]'), 1, 'the current links')
    return 'the first section is current, the short last one at the end, and a pressed one after its press'
  },
  async TableOfContentsScroller(page) {
    const links = page.locator('.host .toc-link')
    const list = page.locator('.host .toc-scrolling')
    await attributeIs(links.nth(0), 'aria-current', 'location', 'on mount')
    await scrollFrame(page.locator('.host .toc-box'), 10000)
    await attributeIs(links.last(), 'aria-current', 'location', 'at the end')
    await until(
      page,
      () => list.evaluate((el) => el.scrollTop > 0),
      true,
      () => 'the list did not scroll to the current link',
    )
    return 'the box scrolls, the last section becomes current and the list scrolls to its link'
  },
  async TableOfContentsCompact(page) {
    const trigger = page.locator('.host .toc-trigger')
    const link = page.locator('.host .toc-link').filter({ hasText: 'Loaf' })
    await textIs(trigger, 'On this page: Starter', 'on mount')
    await trigger.click()
    await link.click()
    await textIs(trigger, 'On this page: Loaf', 'a press')
    await attributeIs(trigger, 'aria-expanded', 'false', 'a press')
    return 'the trigger names the current section and a press on a link closes the list'
  },
  async TableOfContentsHash(page) {
    await attributeIs(page.locator('.host .toc-link').nth(0), 'aria-current', 'location', 'on mount')
    await scrollFrame(page.locator('.host .toc-box'), 10000)
    await until(
      page,
      () => page.evaluate('location.hash') as Promise<string>,
      '#toc-hash-keeping',
      (got) => `the fragment is "${got}"`,
    )
    return 'the fragment follows the section once the scroll pauses'
  },
  async ImageCropper(page) {
    const host = page.locator('.host')
    const area = cropArea(page)
    await area.waitFor({ timeout: 5000 })
    await attributeIs(area, 'role', 'slider', 'on mount')
    await attributeIs(area, 'aria-label', 'Crop area', 'on mount')
    await attributeIs(area, 'tabindex', '0', 'on mount')
    await countIs(host.getByRole('slider'), 2, 'the Area and the zoom Slider, no Handle slider')
    await countIs(host.locator('.image-cropper-handle[aria-hidden="true"]'), 8, 'the Handles')
    await countIs(host.locator('.image-cropper-handle[tabindex]'), 0, 'the Handles')
    await attributeIs(host.locator('.image-cropper-grid'), 'aria-hidden', 'true', 'on mount')
    await countIs(host.getByRole('status'), 1, 'the Status')
    await host.getByRole('button', { name: 'Rotate right' }).click()
    await readoutShows(page, 'Rotation: 90°. Flip: none.', 'Rotate right')
    await host.getByRole('button', { name: 'Flip horizontal' }).click()
    await readoutShows(page, 'Rotation: -90°. Flip: horizontal.', 'Flip horizontal after a turn')
    await attributeIs(host.locator('img').first(), 'data-flip-horizontal', '', 'the flip')
    await host.getByRole('button', { name: 'Crop' }).click()
    const result = host.getByRole('img', { name: 'The cropped image' })
    await result.waitFor({ timeout: 5000 })
    await until(
      page,
      () => result.evaluate((el) => Reflect.get(el, 'naturalWidth') > 0),
      true,
      () => 'the cropped image does not load',
    )
    return 'a crop area slider with its eight Handles hidden and out of the Tab order; a turn and a screen flip follow, and Crop shows the toBlob result'
  },
  async ImageCropperAvatar(page) {
    const host = page.locator('.host')
    const area = cropArea(page)
    await area.waitFor({ timeout: 5000 })
    await attributeIs(area, 'data-fixed', '', 'on mount')
    await attributeIs(area, 'data-shape', 'circle', 'on mount')
    await attributeIs(area, 'aria-label', 'Profile photo crop', 'on mount')
    await countIs(host.locator('.image-cropper-handle'), 0, 'fixedArea')
    const box = (await area.boundingBox())!
    if (Math.abs(box.width - box.height) > 1)
      throw new Error(`the round frame is ${box.width} by ${box.height}`)
    const square = host.locator('.muted', { hasText: 'Square of' })
    await square.waitFor({ timeout: 3000 })
    const before = (await square.textContent()) ?? ''
    await area.focus()
    await page.keyboard.press('ArrowRight')
    await until(
      page,
      async () => ((await square.textContent()) ?? '') !== before,
      true,
      () => 'ArrowRight does not move the photo under the frame',
    )
    const frame = (await area.boundingBox())!
    await page.keyboard.press('+')
    await readoutShows(page, '110%', 'the + key')
    const after = (await area.boundingBox())!
    if (Math.abs(after.width - frame.width) > 0.5 || Math.abs(after.x - frame.x) > 0.5)
      throw new Error('the frame moved or resized with the zoom')
    const size = async () => Number(((await square.textContent()) ?? '').match(/of (\d+)/)?.[1])
    const zoomed = await size()
    await host.getByRole('slider', { name: 'Zoom' }).focus()
    await page.keyboard.press('ArrowRight')
    await readoutShows(page, '120%', 'the zoom Slider')
    await until(
      page,
      async () => (await size()) < zoomed,
      true,
      () => 'the zoom Slider does not zoom the photo under the frame',
    )
    return 'a fixed round frame with no Handles; ArrowRight moves the photo under it, + and the zoom Slider zoom it while the frame stays put'
  },
  async ImageCropperControlled(page) {
    const host = page.locator('.host')
    const area = cropArea(page)
    await area.waitFor({ timeout: 5000 })
    await readoutShows(page, 'Reason: initial', 'on mount')
    const first = (await cropReadout(page))!
    if (!first) throw new Error('the readout shows no crop')
    await attributeIs(area, 'aria-valuenow', String(first.x), 'on mount')
    await area.focus()
    await page.keyboard.press('ArrowDown')
    await readoutShows(page, 'Reason: keyboard', 'ArrowDown')
    await until(
      page,
      async () => (await cropReadout(page))!.y > first.y,
      true,
      () => 'ArrowDown does not move the controlled crop down',
    )
    await host.getByRole('combobox', { name: 'Aspect ratio' }).selectOption('1:1')
    await until(
      page,
      async () => {
        const crop = await cropReadout(page)
        return crop !== null && crop.width === crop.height
      },
      true,
      () => 'the 1:1 ratio does not make the crop square',
    )
    await host.getByRole('combobox', { name: 'Aspect ratio' }).selectOption('16:9')
    await until(
      page,
      async () => {
        const crop = await cropReadout(page)
        return crop !== null && Math.abs(crop.width / crop.height - 16 / 9) < 0.02
      },
      true,
      () => 'the 16:9 ratio does not reshape the crop',
    )
    await host.getByRole('button', { name: 'Reset' }).click()
    await readoutShows(page, 'Reason: imperative-action', 'Reset')
    return 'the readout follows the controlled value with its reason; the ratio select reshapes the crop to 1:1 and 16:9; Reset reports imperative-action'
  },
  async ImageCropperForm(page) {
    const host = page.locator('.host')
    const area = cropArea(page)
    await area.waitFor({ timeout: 5000 })
    await attributeIs(area, 'aria-label', null, 'inside a Field')
    const label = host.getByText('Cover photo', { exact: true })
    await attributeIs(area, 'aria-labelledby', await label.getAttribute('id'), 'inside a Field')
    const hidden = host.locator('input[type=hidden][name=cover]')
    await countIs(hidden, 1, 'on mount')
    await host.getByRole('button', { name: 'Save' }).click()
    const output = host.locator('.output')
    await output.waitFor({ timeout: 3000 })
    const text = (await output.textContent()) ?? ''
    if (!text.startsWith('cover=')) throw new Error(`the form sends "${text}"`)
    const sent = JSON.parse(text.slice('cover='.length))
    const keys = Object.keys(sent).join(',')
    if (keys !== 'x,y,width,height,rotation,flip,zoom') throw new Error(`the JSON keys are ${keys}`)
    if (Math.abs(sent.width / sent.height - 16 / 9) > 0.02)
      throw new Error(`the sent crop is ${sent.width} by ${sent.height}, not 16:9`)
    if (text.slice('cover='.length) !== (await hidden.inputValue()))
      throw new Error('the sent value is not the hidden input’s')
    return 'the Field label names the crop area; Save sends the hidden input cover with the JSON of x, y, width, height, rotation, flip and zoom at 16:9'
  },
  async SignaturePad(page) {
    const host = page.locator('.host')
    const control = padControl(page)
    await control.waitFor({ timeout: 5000 })
    await attributeIs(control, 'aria-roledescription', 'signature pad', 'on mount')
    await attributeIs(control, 'tabindex', '0', 'on mount')
    const label = host.getByText('Signature', { exact: true })
    await attributeIs(control, 'aria-labelledby', await label.getAttribute('id'), 'inside a Field')
    await attributeIs(host.locator('.signature-pad-guide'), 'aria-hidden', 'true', 'the Guide')
    const undo = host.getByRole('button', { name: 'Undo Signature' })
    const redo = host.getByRole('button', { name: 'Redo Signature' })
    const clear = host.getByRole('button', { name: 'Clear Signature' })
    for (const [button, name] of [
      [undo, 'Undo'],
      [redo, 'Redo'],
      [clear, 'Clear'],
    ] as const)
      await attributeIs(button, 'aria-disabled', 'true', `${name} on an empty pad`)
    await until(
      page,
      () => padStateText(page),
      'Empty',
      (got) => `the state text is "${got}"`,
    )
    await drawStroke(page)
    await padPathsAre(page, 1, 'a stroke')
    await until(
      page,
      () => padStateText(page),
      'Signed',
      (got) => `the state text is "${got}"`,
    )
    await until(
      page,
      () => padFocused(page),
      true,
      () => 'the press does not focus the Control',
    )
    await attributeIs(undo, 'aria-disabled', null, 'Undo after a stroke')
    await undo.click()
    await padPathsAre(page, 0, 'Undo')
    await padAnnounces(page, 'Undone', 'Undo')
    await redo.click()
    await padPathsAre(page, 1, 'Redo')
    await padAnnounces(page, 'Redone', 'Redo')
    return 'an application named by the Field label with the role description signature pad; a drag draws one path, focuses the Control and says Signed; Undo and Redo change the strokes and the status announces each'
  },
  async SignaturePadForm(page) {
    const host = page.locator('.host')
    const control = padControl(page)
    await control.waitFor({ timeout: 5000 })
    const submit = host.locator('button[type=submit]')
    await submit.click()
    await errorShows(page, 'Sign before you send.', 'Send on an empty pad')
    if (await host.locator('.output').count()) throw new Error('submitted an empty pad')
    await until(
      page,
      () => padFocused(page),
      true,
      () => 'the blocked submit does not focus the Control',
    )
    await attributeIs(control, 'aria-invalid', 'true', 'the blocked submit')
    await drawStroke(page, 30)
    await submit.click()
    await errorShows(page, 'Draw a signature at least 60 px wide.', 'Send with a 30 px stroke')
    if (await host.locator('.output').count()) throw new Error('submitted a 30 px signature')
    await host.getByRole('button', { name: 'Clear Signature' }).click()
    await padPathsAre(page, 0, 'Clear')
    await drawStroke(page)
    await submit.click()
    const text = await padOutput(page)
    if (!text.startsWith('signature=data:image/png;base64,'))
      throw new Error(`the form sends "${text}"`)
    await host.locator('button[type=reset]').click()
    await padPathsAre(page, 0, 'Reset')
    await countIs(host.locator('.output'), 0, 'Reset')
    return 'Send on an empty pad shows the required message and focuses the Control; a 30 px stroke fails the size check; a full stroke sends a PNG data URL; Reset empties the pad'
  },
  async SignaturePadDrawOrType(page) {
    const host = page.locator('.host')
    await padControl(page).waitFor({ timeout: 5000 })
    const submit = host.locator('button[type=submit]')
    await submit.click()
    await errorShows(page, 'Sign here, or type your name instead.', 'Sign on an empty pad')
    if (await host.locator('.output').count()) throw new Error('submitted with neither')
    await host.getByRole('tab', { name: 'Type' }).click()
    await submit.click()
    await errorShows(page, 'Type your name, or draw your signature instead.', 'Sign with no name')
    if (await host.locator('.output').count()) throw new Error('submitted with no name')
    await host.getByRole('textbox', { name: 'Full name' }).fill('Ada Lovelace')
    await submit.click()
    const text = await padOutput(page)
    if (!text.includes('typedName=Ada Lovelace') || !text.includes('signature='))
      throw new Error(`the form sends "${text}"`)
    await host.getByRole('tab', { name: 'Draw' }).click()
    await until(
      page,
      () =>
        host
          .getByRole('textbox', { name: 'Full name', includeHidden: true })
          .evaluate((el) => !!(el as unknown as PadNode).closest('[hidden]')),
      true,
      () => 'the Type panel is not kept mounted and hidden',
    )
    await drawStroke(page)
    await padPathsAre(page, 1, 'a stroke on the Draw tab')
    return 'the pad is required on the Draw tab and the name on the Type tab; a typed name submits with an empty pad; the Type panel stays mounted while hidden and the pad draws'
  },
  async SignaturePadExport(page) {
    const host = page.locator('.host')
    await padControl(page).waitFor({ timeout: 5000 })
    await attributeIs(padControl(page), 'aria-label', 'Signature', 'outside a Field')
    await host.getByRole('button', { name: 'Export SVG' }).click()
    if ((await padOutput(page)).trim() !== 'The pad is empty.')
      throw new Error('Export SVG on an empty pad shows a document')
    await drawStroke(page)
    await padPathsAre(page, 1, 'a stroke')
    await host.getByRole('button', { name: 'Export SVG' }).click()
    await until(
      page,
      async () => {
        const svg = (await padOutput(page)).trim()
        return svg.startsWith('<svg') && svg.includes('<path')
      },
      true,
      () => 'Export SVG does not show an svg document with a path',
    )
    await host.getByRole('button', { name: 'Export PNG' }).click()
    const image = host.getByRole('img', { name: 'The signature as PNG' })
    await image.waitFor({ timeout: 3000 })
    if (!((await image.getAttribute('src')) ?? '').startsWith('data:image/png;base64,'))
      throw new Error('Export PNG is not a PNG data URL')
    await until(
      page,
      () => image.evaluate((el) => Reflect.get(el, 'naturalWidth') > 0),
      true,
      () => 'the PNG does not load',
    )
    return 'Export SVG says the pad is empty, then shows an svg document with the stroke’s path; Export PNG shows a PNG data URL that loads'
  },
  async Composite(page) {
    const root = page.locator('.host [role=toolbar]')
    await root.waitFor({ timeout: 5000 })
    await attributeIs(root, 'tabindex', null, 'the Root')
    await attributeIs(root, 'data-orientation', 'horizontal', 'the Root')
    if ((await compositeStops(root)) !== 1) throw new Error('not one tab stop')
    const bold = root.getByRole('button', { name: 'Bold' })
    await attributeIs(bold, 'tabindex', '0', 'the first Item')
    const strike = root.getByRole('button', { name: 'Strike' })
    await attributeIs(strike, 'aria-disabled', 'true', 'the disabled Item')
    await attributeIs(strike, 'data-focusable', '', 'the disabled Item')
    await bold.focus()
    // An html Item is its own element and cannot be an input, so the toolbar has no text field.
    const right = await compositePath(page, Array(isHtml() ? 4 : 6).fill('ArrowRight'))
    const wantRight = isHtml()
      ? 'Italic,Underline,Strike,Bold'
      : 'Italic,Underline,Strike,Font size,Font size,Bold'
    if (right !== wantRight) throw new Error(`ArrowRight visited ${right}`)
    await page.keyboard.press('Enter')
    await compositeShows(page, 'Last pressed: Bold', 'Enter on Bold')
    await root.getByRole('button', { name: 'Italic' }).click()
    await compositeShows(page, 'Last pressed: Italic', 'a click on Italic')
    await attributeIs(root.getByRole('button', { name: 'Italic' }), 'tabindex', '0', 'the click')
    if ((await compositeStops(root)) !== 1) throw new Error('not one tab stop after the click')
    return 'a toolbar with one tab stop; ArrowRight reaches the focusable disabled Strike and the text input, which keeps the key until its caret is at the end, then loops; Enter and a click activate, and the click moves the tab stop'
  },
  async CompositeListbox(page) {
    const root = page.locator('.host [role=listbox]')
    await root.waitFor({ timeout: 5000 })
    await countIs(root.getByRole('option'), 7, 'the options')
    await attributeIs(
      root.getByRole('option', { name: 'Apple' }),
      'aria-selected',
      'true',
      'on mount',
    )
    await root.getByRole('option', { name: 'Apple' }).focus()
    if ((await compositePath(page, ['ArrowDown'])) !== 'Apricot')
      throw new Error('ArrowDown did not move to Apricot')
    await compositeShows(page, 'Selected: Apricot', 'ArrowDown')
    if ((await compositePath(page, ['ArrowRight'])) !== 'Apricot')
      throw new Error('ArrowRight moved a vertical group')
    if ((await compositePath(page, ['c'])) !== 'Cherry') throw new Error('typeahead missed Cherry')
    await compositeShows(page, 'Selected: Cherry', 'typeahead')
    const loop = await compositePath(page, ['End', 'ArrowDown', 'ArrowUp'])
    if (loop !== 'Mango,Apple,Mango') throw new Error(`End and the loop visited ${loop}`)
    await root.getByRole('option', { name: 'Grape' }).click()
    await compositeShows(page, 'Selected: Grape', 'a click')
    await attributeIs(
      root.getByRole('option', { name: 'Grape' }),
      'aria-selected',
      'true',
      'a click',
    )
    if ((await compositeStops(root)) !== 1) throw new Error('not one tab stop')
    return 'a vertical listbox: ArrowDown moves and selects, ArrowRight is ignored, a letter jumps by typeahead, End and the loop at both ends, a click selects and holds the one tab stop'
  },
  async CompositeGrid(page) {
    const root = page.locator('.host [role=grid]')
    await root.waitFor({ timeout: 5000 })
    await countIs(root.getByRole('row'), 3, 'the rows')
    await countIs(root.getByRole('gridcell'), 9, 'the cells')
    const center = root.getByRole('gridcell', { name: 'Center', exact: true })
    await attributeIs(center, 'tabindex', '0', 'the starting tab stop')
    await compositeShows(page, 'Alignment: Center', 'on mount')
    await center.focus()
    const path = await compositePath(page, [
      'ArrowUp',
      'ArrowUp',
      'ArrowRight',
      'ArrowRight',
      'ArrowDown',
      'ArrowDown',
      'ArrowDown',
      'ArrowLeft',
      'Home',
      'End',
    ])
    const want =
      'Top,Top,Top right,Top right,Right,Bottom right,Bottom right,Bottom,Top left,Bottom right'
    if (path !== want) throw new Error(`the keys visited ${path}`)
    await compositeShows(page, 'Alignment: Bottom right', 'the keys')
    await attributeIs(
      root.getByRole('gridcell', { name: 'Bottom right', exact: true }),
      'aria-selected',
      'true',
      'the keys',
    )
    await root.getByRole('gridcell', { name: 'Left', exact: true }).click()
    await compositeShows(page, 'Alignment: Left', 'a click')
    return 'a 3 by 3 grid starting on Center: Up and Down keep the column, Left and Right stay in the row, no wrap at the edges, Home and End reach the corners, a click chooses the cell'
  },
  async CompositeControlled(page) {
    const root = page.locator('.host [role=radiogroup]')
    await root.waitFor({ timeout: 5000 })
    await countIs(root.getByRole('radio'), 4, 'the radios')
    await compositeShows(page, 'Active index: 0 · reason: none yet', 'on mount')
    await root.getByRole('radio', { name: 'Free' }).focus()
    if ((await compositePath(page, ['ArrowRight'])) !== 'Pro')
      throw new Error('ArrowRight did not move to Pro')
    await compositeShows(page, 'Active index: 1 · reason: keyboard', 'ArrowRight')
    await compositeShows(page, 'Plan: Pro', 'ArrowRight')
    await attributeIs(
      root.getByRole('radio', { name: 'Pro' }),
      'aria-checked',
      'true',
      'ArrowRight',
    )
    // Angular passes the app's index back to the Root only at its next change detection.
    for (const [key, name, index] of [
      ['ArrowDown', 'Team', 2],
      ['ArrowLeft', 'Pro', 1],
      ['ArrowLeft', 'Free', 0],
      ['ArrowLeft', 'Enterprise', 3],
    ] as const) {
      if ((await compositePath(page, [key])) !== name)
        throw new Error(`${key} did not move to ${name}`)
      await compositeShows(page, `Active index: ${index} · reason: keyboard`, key)
    }
    await root.getByRole('radio', { name: 'Team' }).click()
    await compositeShows(page, 'Active index: 2 · reason: focus-in', 'a click')
    await compositeShows(page, 'Plan: Team', 'a click')
    await attributeIs(root.getByRole('radio', { name: 'Team' }), 'tabindex', '0', 'a click')
    if ((await compositeStops(root)) !== 1) throw new Error('not one tab stop')
    return 'the tab stop is the app’s index: each arrow reports keyboard and checks, the loop wraps to Enterprise, a click reports focus-in and checks Team'
  },
  async Virtualizer(page) {
    const list = page.locator('.host [role=list][aria-label="Build log"]')
    await list.waitFor({ timeout: 5000 })
    await attributeIs(list, 'tabindex', '0', 'the scroller')
    const first = list.locator('[role=listitem]').first()
    await attributeIs(first, 'aria-setsize', '10000', 'the first row')
    await attributeIs(first, 'aria-posinset', '1', 'the first row')
    const rendered = await list.locator('[role=listitem]').count()
    if (rendered >= 100) throw new Error(`${rendered} rows rendered`)
    const heights = await list
      .locator('[role=listitem]')
      .evaluateAll((els) =>
        (els as unknown as VirtualizerNode[]).map((el) =>
          Math.round(el.getBoundingClientRect().height),
        ),
      )
    if (new Set(heights).size < 2) throw new Error(`the rows are all ${heights[0]}px tall`)
    await readoutShows(page, 'of 10,000', 'on mount')
    await list.scrollIntoViewIfNeeded()
    const box = (await list.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, 4000)
    await until(
      page,
      async () => (await virtualizerPositions(list))[0] > 20,
      true,
      () => 'the wheel did not move the window',
    )
    const positions = await virtualizerPositions(list)
    if (positions.some((n, i) => i > 0 && n <= positions[i - 1]))
      throw new Error(`the rows are out of order: ${positions.join(',')}`)
    await list.focus()
    await until(
      page,
      async () => {
        if (!(await virtualizerPositions(list)).includes(10000)) await page.keyboard.press('End')
        return (await virtualizerPositions(list)).includes(10000)
      },
      true,
      () => 'End did not reach the last row',
    )
    await readoutShows(page, 'to 10000 of 10,000', 'End')
    await until(
      page,
      async () => {
        if ((await virtualizerPositions(list))[0] !== 1) await page.keyboard.press('Home')
        return (await virtualizerPositions(list))[0]
      },
      1,
      (got) => `Home: the first rendered row is ${got}`,
    )
    if ((await list.locator('[role=listitem]').count()) >= 100)
      throw new Error('the window grew past 100 rows')
    return `${rendered} of 10,000 rows of different heights rendered with aria-setsize and aria-posinset in order; the wheel moves the window, End and Home on the focused scroller reach the last and the first row`
  },
  async VirtualizerListbox(page) {
    const list = listboxBy(page, 'virtualizer-listbox-label')
    await list.waitFor({ timeout: 5000 })
    await attributeIs(list.locator('[role=option]').first(), 'aria-setsize', '5000', 'an option')
    const rendered = await list.locator('[role=option]').count()
    if (rendered >= 100) throw new Error(`${rendered} options rendered`)
    await listboxOption(list, 'Amber 0001').click()
    await readoutShows(page, 'Selected: Amber 0001', 'a click')
    await page.keyboard.press('z')
    await focusedOptionIs(page, 'Zinc 4376', 'typeahead (the option was not mounted)')
    await page.keyboard.press('Enter')
    await readoutShows(page, 'Selected: Zinc 4376', 'Enter')
    const scroller = page.locator('.host .virtualizer-listbox-scroller')
    const box = (await scroller.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, -3200)
    await until(
      page,
      async () => (await virtualizerScroll(scroller)).top < 4374 * 32,
      true,
      () => 'the wheel did not scroll the options',
    )
    if ((await list.locator('[role=option]').count()) >= 100)
      throw new Error('the window grew past 100 options')
    return `${rendered} of 5,000 options rendered with aria-setsize; a click selects, typeahead reaches options that were not mounted, Enter selects, the wheel scrolls`
  },
  async VirtualizerDataTable(page) {
    const table = page.getByRole('grid', { name: 'Sensor readings' })
    await table.waitFor({ timeout: 5000 })
    await attributeIs(table, 'aria-rowcount', '1001', 'the grid')
    await attributeIs(table, 'aria-colcount', '40', 'the grid')
    const bodyRows = table.locator('tbody [role=row][aria-rowindex]')
    const rendered = await bodyRows.count()
    if (rendered >= 100) throw new Error(`${rendered} rows rendered`)
    const cells = await bodyRows.first().locator('[aria-colindex]').count()
    if (cells >= 40) throw new Error(`a row renders ${cells} of 40 cells`)
    await table.getByRole('rowheader', { name: 'Sensor 1', exact: true }).click()
    await focusedCellIs(page, 'Sensor 1', 'a click on Sensor 1')
    await page.keyboard.press('ControlOrMeta+End')
    await focusedCellIs(page, '263', 'Ctrl+End (the last row and column were not mounted)')
    const last = await virtualizerFocusedCell(page)
    if (last !== '1001,40') throw new Error(`Ctrl+End landed on row and column ${last}`)
    await page.keyboard.press('ControlOrMeta+Home')
    await focusedCellIs(page, 'Sensor', 'Ctrl+Home')
    const scroller = page.locator('.host .virtualizer-table-scroller')
    await scroller.scrollIntoViewIfNeeded()
    const box = (await scroller.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(1800, 0)
    await until(
      page,
      async () => {
        const columns = await bodyRows
          .first()
          .locator('[aria-colindex]')
          .evaluateAll((els) =>
            (els as unknown as VirtualizerNode[]).map((el) =>
              Number(el.getAttribute('aria-colindex')),
            ),
          )
        return columns.length > 0 && columns[0] > 10 && !columns.includes(1)
      },
      true,
      () => 'a horizontal wheel did not move the column window',
    )
    const column = Number(
      await bodyRows.first().locator('[aria-colindex]').nth(1).getAttribute('aria-colindex'),
    )
    const cell = (await bodyRows.first().locator(`[aria-colindex="${column}"]`).boundingBox())!
    const head = (await table.locator(`thead [aria-colindex="${column}"]`).boundingBox())!
    if (Math.abs(cell.x - head.x) > 1)
      throw new Error(`column ${column}'s cell is at ${cell.x}, its header at ${head.x}`)
    await page.mouse.wheel(0, 3600)
    await until(
      page,
      async () => Number(await bodyRows.first().getAttribute('aria-rowindex')) > 50,
      true,
      () => 'a vertical wheel did not move the row window',
    )
    await readoutShows(page, 'of 1,000', 'the scroll')
    return `${rendered} of 1,000 rows and ${cells} of 40 cells a row rendered; a click, Ctrl+End to row 1001 column 40 and Ctrl+Home; the horizontal wheel windows the columns, each cell under its header; the vertical wheel windows the rows`
  },
  async Log(page) {
    const log = page.locator('.host [role=log][aria-label="Build output"]')
    const jump = page.locator('.host .log-jump')
    const add = page.locator('.host .button', { hasText: 'Add 5 lines' })
    const pause = page.locator('.host .button', { hasText: /Pause|Follow/ })
    const scroll = () =>
      log.evaluate((el) => {
        const box = el as unknown as {
          scrollTop: number
          scrollHeight: number
          clientHeight: number
        }
        return { top: box.scrollTop, bottom: box.scrollHeight - box.clientHeight - box.scrollTop }
      })
    const atEnd = (step: string) =>
      until(
        page,
        async () => (await scroll()).bottom <= 1,
        true,
        () => `${step}: the log is not at its end`,
      )
    await log.waitFor({ timeout: 5000 })
    await attributeIs(log, 'aria-live', 'off', 'on mount')
    await attributeIs(log, 'tabindex', '0', 'on mount')
    await atEnd('on mount')
    if (await jump.isVisible()) throw new Error('JumpToEnd is there while following')
    await add.click()
    await readoutShows(page, '29 lines, following the end', 'adding lines')
    await atEnd('adding lines')
    await pause.click()
    await readoutShows(page, '29 lines, paused', 'Pause')
    const held = (await scroll()).top
    await add.click()
    await readoutShows(page, '34 lines, paused', 'adding while paused')
    if ((await scroll()).top !== held) throw new Error('a paused log scrolled')
    await until(
      page,
      async () => (await jump.textContent())?.trim(),
      '5 new',
      (now) => `JumpToEnd says ${now}`,
    )
    await jump.click()
    await atEnd('JumpToEnd')
    await readoutShows(page, '34 lines, following the end', 'JumpToEnd')
    if (!(await log.evaluate((el) => el === el.ownerDocument.activeElement)))
      throw new Error('focus did not move to the Viewport')
    await page.keyboard.press('Home')
    await readoutShows(page, '34 lines, paused', 'Home')
    await page.keyboard.press('End')
    await readoutShows(page, '34 lines, following the end', 'End')
    return 'named "Build output" with aria-live off, opens and stays at its end; paused it holds its place and JumpToEnd says "5 new", which follows again and moves focus to the Viewport; Home releases it and End follows'
  },
  async LogChat(page) {
    const log = page.locator('.host [role=log][aria-label="Conversation"]')
    const items = log.locator('.log-message')
    const earlier = page.locator('.host .button', { hasText: 'Load earlier messages' })
    const input = page.locator('.host .log-input')
    await log.waitFor({ timeout: 5000 })
    await until(
      page,
      () => items.count(),
      2,
      (now) => `${now} messages on mount`,
    )
    await input.fill('Ship it?')
    await input.press('Enter')
    await until(
      page,
      () => items.count(),
      4,
      (now) => `${now} messages after sending`,
    )
    await attributeIs(items.nth(3), 'aria-busy', 'true', 'while the reply streams')
    await attributeIs(items.nth(3), 'aria-busy', null, 'when the reply is done')
    const status = page.locator('.host [aria-live=polite]')
    await until(
      page,
      async () => (await status.textContent())?.includes('two small comments'),
      true,
      () => 'the finished reply was not announced',
    )
    if ((await status.textContent())!.includes('Ship it?'))
      throw new Error('the own message was announced')
    for (let press = 0; press < 4; press += 1) await earlier.click()
    await until(
      page,
      () => items.count(),
      24,
      (now) => `${now} messages after loading all of them`,
    )
    await attributeIs(earlier, 'aria-disabled', 'true', 'at the start of the history')
    return 'two messages, Enter sends one and the reply streams as a busy Item, is announced once when done without the own message, and Load earlier brings 20 older ones and is then disabled'
  },
  async LogSearch(page) {
    const log = page.locator('.host [role=log][aria-label="Server requests"]')
    await log.waitFor({ timeout: 5000 })
    await page.locator('.host .log-input').fill('500')
    await readoutShows(page, '5 matches', 'highlighting 500')
    const marked = await log.evaluate(
      () =>
        (
          globalThis as unknown as {
            CSS: { highlights: { get(name: string): { size: number } | undefined } }
          }
        ).CSS.highlights.get('log-search')?.size,
    )
    if (marked !== 5) throw new Error(`${marked} ranges are highlighted`)
    return '60 numbered lines; typing 500 marks its 5 matches with a custom highlight'
  },
  async LogGroups(page) {
    const log = page.locator('.host [role=log][aria-label="Job output"]')
    const trigger = page.locator('.host .log-group', { hasText: 'Test' })
    const add = page.locator('.host .button', { hasText: 'Add a test line' })
    const jump = page.locator('.host .log-jump')
    await log.waitFor({ timeout: 5000 })
    await attributeIs(trigger, 'aria-expanded', 'true', 'on mount')
    await trigger.click()
    await attributeIs(trigger, 'aria-expanded', 'false', 'closing the group')
    await log.evaluate((el) => {
      ;(el as unknown as { scrollTop: number }).scrollTop = 0
    })
    await jump.waitFor({ timeout: 3000 })
    await add.click()
    await until(
      page,
      async () => (await jump.textContent())?.trim(),
      '1 new',
      (now) => `JumpToEnd says ${now}`,
    )
    return 'released by a scroll to the top, a line added to the closed last group is counted as "1 new"'
  },
  async MessageThread(page) {
    const log = page.locator('.host [role=log][aria-label="Release team"]')
    const messages = log.locator('[role=article], article')
    const marker = log.locator('.thread-new')
    const input = page.locator('.host .thread-input')
    const status = page.locator('.host [aria-live=polite]')
    await log.waitFor({ timeout: 5000 })
    await countIs(messages, 8, 'on mount')
    await countIs(log.locator('.thread-day'), 2, 'the days')
    await textIs(marker, 'New messages', 'on mount')
    const [box, unread] = await Promise.all([log.boundingBox(), marker.boundingBox()])
    if (!box || !unread || unread.y < box.y || unread.y + unread.height > box.y + box.height)
      throw new Error(
        `the unread marker is not in view on mount: ${JSON.stringify({ box, unread, scroll: await virtualizerScroll(log) })}`,
      )
    await messages.nth(3).focus()
    await page.keyboard.press('ArrowDown')
    await focusIs(messages.nth(4), true, 'ArrowDown')
    await page.keyboard.press('ArrowUp')
    await focusIs(messages.nth(3), true, 'ArrowUp')
    await input.fill('Is it in?')
    await input.press('Enter')
    await countIs(messages, 10, 'after sending')
    await attributeIs(messages.nth(9), 'aria-busy', 'true', 'while the reply streams')
    await attributeIs(messages.nth(9), 'aria-busy', null, 'when the reply is done')
    await until(
      page,
      async () => (await status.textContent())?.includes('Grace: Added it under Uploads.'),
      true,
      () => 'the finished reply was not announced',
    )
    if ((await status.textContent())!.includes('Is it in?'))
      throw new Error('the own message was announced')
    await until(
      page,
      async () => (await virtualizerScroll(log)).bottom <= 1,
      true,
      () => 'the thread does not follow its end after sending',
    )
    return 'eight messages on two days, opened with "New messages" in view; the arrows move between messages; Enter sends one, which is followed, and the reply streams as a busy message, announced with its author when done without the own message'
  },
  async MessageThreadBranches(page) {
    const host = page.locator('.host')
    const answer = host.locator('.thread-message').nth(1)
    const body = answer.locator('.thread-body')
    const count = answer.locator('.thread-branches').getByText(/^\d+ \/ \d+$/)
    const previous = answer.getByRole('button', { name: 'Previous response' })
    const next = answer.getByRole('button', { name: 'Next response' })
    await textIs(count, '2 / 2', 'on mount')
    await attributeIs(next, 'aria-disabled', 'true', 'at the last response')
    await previous.click()
    await textIs(count, '1 / 2', 'Previous')
    if (!(await body.textContent())?.includes('Ship it behind a flag'))
      throw new Error('Previous does not show the first response')
    await attributeIs(previous, 'aria-disabled', 'true', 'at the first response')
    await focusIs(previous, true, 'at the first response')
    await answer.getByRole('button', { name: 'Regenerate' }).click()
    await textIs(count, '3 / 3', 'Regenerate')
    await attributeIs(answer, 'aria-busy', 'true', 'while the response streams')
    await attributeIs(answer, 'aria-busy', null, 'when the response is done')
    if (!(await body.textContent())?.includes('the old one is removed.'))
      throw new Error('the new response is not whole')
    return 'the second of two responses; Previous shows the first and keeps focus where it ends, Regenerate adds a third that streams as a busy message'
  },
  async MessageThreadHistory(page) {
    const log = page.locator('.host [role=log][aria-label="Project history"]')
    const messages = log.locator('.thread-message')
    const pinned = messages.filter({ hasText: 'Release notes are due on Friday.' })
    await log.waitFor({ timeout: 5000 })
    await countIs(messages, 20, 'on mount')
    await until(
      page,
      async () => (await virtualizerScroll(log)).bottom <= 1,
      true,
      () => 'the thread does not open at its end',
    )
    await page.locator('.host .button', { hasText: 'Show the pinned message' }).click()
    await focusIs(pinned, true, 'Show the pinned message')
    const toStart = () =>
      log.evaluate((el) => {
        ;(el as unknown as { scrollTop: number }).scrollTop = 0
      })
    for (const loaded of [40, 60]) {
      await toStart()
      await readoutShows(page, `${loaded} of 60 messages loaded`, 'at the start')
      await countIs(messages, loaded, 'at the start')
      const { top } = await virtualizerScroll(log)
      if (top <= 0) throw new Error('older messages moved the ones on screen')
    }
    await focusIs(pinned, true, 'after the older messages')
    await log.getByText('This is the start of the conversation.').waitFor({ timeout: 3000 })
    return 'opens at its end; the pinned message is scrolled to and focused; reaching the start loads 20 older ones twice above the ones on screen, with focus kept, and then says that it is the start'
  },
  async VirtualizerChat(page) {
    const log = page.locator('.host [role=log][aria-label="Messages"]')
    await log.waitFor({ timeout: 5000 })
    const scroller = log
    await readoutShows(page, 'Loaded 30 of 1,000 messages', 'on mount')
    await until(
      page,
      async () => (await virtualizerScroll(scroller)).bottom <= 1,
      true,
      () => 'the chat does not start at the end',
    )
    const newest = log.locator('.virtualizer-message', { hasText: '#1000' })
    await newest.waitFor({ timeout: 3000 })
    await scroller.scrollIntoViewIfNeeded()
    const box = (await scroller.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    for (const [loaded, top] of [
      [60, '#971'],
      [90, '#941'],
    ] as const) {
      await page.mouse.wheel(0, -100000)
      await readoutShows(page, `Loaded ${loaded} of 1,000 messages`, 'scrolling to the top')
      await until(
        page,
        async () => {
          const place = await virtualizerPlace(
            log.locator('.virtualizer-message', { hasText: top }),
            scroller,
          )
          return place !== null && Math.abs(place.top - 6) <= 2
        },
        true,
        () => `the prepend moved ${top} away from the top`,
      )
      if ((await virtualizerScroll(scroller)).top <= 0)
        throw new Error(`the prepend of ${loaded - 30} left the scroller at 0`)
    }
    return 'starts at the newest message, a wheel to the top loads 30 older messages twice through onStartReached, and the message that was first stays in place'
  },
  async VirtualizerScrollToIndex(page) {
    const list = page.locator('.host [role=list][aria-label="Rows"]')
    await list.waitFor({ timeout: 5000 })
    const row = (index: number) => list.locator(`[data-row="${index}"]`)
    const input = page.locator('.host input[type=number]')
    const align = page.locator('.host select')
    const go = page.locator('.host .button', { hasText: 'Scroll' })
    await inputValueIs(input, '5000', 'on mount')
    if ((await align.inputValue()) !== 'start') throw new Error('the alignment is not start')
    await go.click()
    await virtualizerAligned(row(5000), list, 'top', 'a click with start')
    await readoutShows(page, 'Rendered rows', 'the scroll')
    await input.click()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('9999')
    await inputValueIs(input, '9999', 'typing 9999')
    await align.selectOption('end')
    await go.focus()
    await page.keyboard.press('Enter')
    await virtualizerAligned(row(9999), list, 'bottom', 'Enter with end')
    if ((await virtualizerScroll(list)).bottom > 1) throw new Error('row 9999 is not the end')
    await input.click()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('42')
    await align.selectOption('center')
    await go.click()
    await virtualizerAligned(row(42), list, 'center', 'a click with center')
    const before = (await virtualizerScroll(list)).top
    await align.selectOption('auto')
    await go.click()
    await page.waitForTimeout(300)
    if ((await virtualizerScroll(list)).top !== before)
      throw new Error('auto moved a row that was in view')
    return 'Scroll lands row 5000 at the top with start, row 9999 at the bottom with end (Enter on the button), row 42 in the centre with center, and auto keeps a row in view where it is'
  },
  async FocusTrap(page) {
    const host = page.locator('.host')
    const open = host.getByRole('button', { name: 'Open panel' })
    const panel = host.locator('.focus-trap-panel')
    await open.click()
    await panel.waitFor({ timeout: 3000 })
    await attributeIs(panel, 'data-active', '', 'open')
    await attributeIs(panel, 'tabindex', '-1', 'open')
    await trapFocusIs(page, 'input Title', 'open')
    await trapMarked(page, true, 'open')
    await inertIs(open, true, 'Open panel behind the panel')
    await inertIs(panel, false, 'the panel')
    await host.getByRole('button', { name: 'Cancel' }).click()
    // The html panel stays in the page, hidden.
    await panel.waitFor({ state: isHtml() ? 'hidden' : 'detached', timeout: 3000 })
    await trapFocusIs(page, 'button Open panel', 'Cancel')
    await trapMarked(page, false, 'Cancel')
    return 'Open panel focuses Title and marks the page inert; Cancel closes it, unmarks the page and return focus to Open panel'
  },
  async FocusTrapInline(page) {
    const host = page.locator('.host')
    const edit = host.getByRole('button', { name: 'Edit address' })
    const region = host.locator('.focus-trap-region')
    const summary = host.locator('.focus-trap-summary span')
    await edit.waitFor({ timeout: 5000 })
    await attributeIs(region, 'data-active', null, 'on mount')
    await textIs(summary, '12 Harbour Street, Leith', 'on mount')
    await edit.click()
    await attributeIs(region, 'data-active', '', 'Edit address')
    await trapFocusIs(page, 'input Address', 'Edit address')
    await page.waitForTimeout(150)
    await trapMarked(page, false, 'modal={false}')
    await inertIs(edit, false, 'Edit address while editing')
    await page.keyboard.press('Escape')
    await attributeIs(region, 'data-active', null, 'Escape')
    await trapFocusIs(page, 'button Edit address', 'Escape')
    await textIs(summary, '12 Harbour Street, Leith', 'Escape')
    await edit.click()
    await trapFocusIs(page, 'input Address', 'Edit address again')
    await host.locator('.focus-trap-region input').fill('1 Shore Road')
    await page.keyboard.press('Enter')
    await attributeIs(region, 'data-active', null, 'Enter')
    await textIs(summary, '1 Shore Road', 'Enter')
    await trapFocusIs(page, 'button Edit address', 'Enter')
    return 'Edit address focuses the field and marks nothing inert; Escape cancels and Enter saves, each returning focus to Edit address'
  },
  async FocusTrapInside(page) {
    const host = page.locator('.host')
    const open = host.getByRole('button', { name: 'Write a note' })
    const bold = host.getByRole('button', { name: 'Bold' })
    await open.click()
    await host.locator('.focus-trap-region').waitFor({ timeout: 3000 })
    await trapFocusIs(page, 'textarea Note', 'open')
    await trapMarked(page, true, 'open')
    await inertIs(open, true, 'Write a note')
    await inertIs(bold, false, 'the toolbar in inside')
    await bold.click()
    await attributeIs(bold, 'aria-pressed', 'true', 'Bold')
    await trapFocusIs(page, 'button Bold', 'Bold')
    return 'the toolbar outside the panel is not inert and a click on Bold presses it with focus on Bold'
  },
  async FocusTrapNested(page) {
    const host = page.locator('.host')
    const open = host.getByRole('button', { name: 'Open settings' })
    const outer = host.locator('.focus-trap-region').first()
    const inner = host.locator('.focus-trap-region .focus-trap-region')
    const resetAll = host.getByRole('button', { name: 'Reset all' })
    await open.click()
    await outer.waitFor({ timeout: 3000 })
    await trapFocusIs(page, 'input Email me a weekly summary', 'open')
    await trapMarked(page, true, 'open')
    await resetAll.click()
    await inner.waitFor({ timeout: 3000 })
    await trapFocusIs(page, 'button Keep', 'Reset all')
    await inertIs(resetAll, true, 'the outer panel under the inner one')
    await page.keyboard.press('Escape')
    await inner.waitFor({ state: 'detached', timeout: 3000 })
    if (!(await outer.count())) throw new Error('Escape closed the outer panel with the inner one')
    await trapFocusIs(page, 'button Reset all', 'Escape in the inner panel')
    await inertIs(resetAll, false, 'the outer panel after the inner one closed')
    await inertIs(open, true, 'Open settings while the outer panel is open')
    return 'the inner panel marks the outer one inert and takes focus; Escape closes the inner one and returns focus to Reset all'
  },
  async ColorSwatch(page) {
    const swatches = page.locator('.host [role=img]')
    await swatches.first().waitFor({ timeout: 3000 })
    const names = await swatches.evaluateAll((els) =>
      (els as unknown as SegmentNode[]).map((el) => el.getAttribute('aria-label')),
    )
    if (names.join('|') !== 'blue|red, 50% transparent|No color')
      throw new Error(`the swatches are named ${names.join(' | ')}`)
    if ((await swatches.nth(1).getAttribute('data-transparent')) === null)
      throw new Error('the transparent swatch has no data-transparent')
    if ((await swatches.nth(2).getAttribute('data-empty')) === null)
      throw new Error('the empty swatch has no data-empty')
    const color = await swatches
      .nth(0)
      .evaluate((el) => (el as unknown as HTMLElement).style.getPropertyValue('--color'))
    if (color !== 'rgb(102 153 204)') throw new Error(`--color is ${color}`)
    if (await page.locator('.host [tabindex]').count()) throw new Error('a swatch is focusable')
    return 'three images named blue, red, 50% transparent (data-transparent) and No color (data-empty), --color rgb(102 153 204), none focusable'
  },
  async ColorSwatchLabels(page) {
    const swatches = page.locator('.host [role=img]')
    await swatches.first().waitFor({ timeout: 3000 })
    await until(
      page,
      () =>
        swatches.evaluateAll((els) =>
          (els as unknown as SegmentNode[]).map((el) => el.getAttribute('aria-label')).join('|'),
        ),
      'sky|red, 50% see-through|Not set',
      (got) => `the swatches are named ${got}`,
    )
    if ((await swatches.nth(1).getAttribute('data-transparent')) === null)
      throw new Error('the transparent swatch has no data-transparent')
    if ((await swatches.nth(2).getAttribute('data-empty')) === null)
      throw new Error('the empty swatch has no data-empty')
    const captions = await page.locator('.host .muted').allTextContents()
    if (captions.join('|') !== 'sky|red, 50% see-through|Not set')
      throw new Error(`the captions are ${captions.join('|')}`)
    return 'three images named by labels: sky, "red, 50% see-through" (data-transparent) and Not set (data-empty), each as its caption'
  },
  async Combobox(page) {
    const input = page.locator('.host .combobox-input')
    const list = page.locator('[role=listbox]')
    const valueIs = (text: string) =>
      page.waitForFunction(
        (t) => document.querySelector<HTMLInputElement>('.host .combobox-input')?.value === t,
        text,
        { timeout: 3000 },
      )
    await input.click()
    await list.waitFor({ timeout: 3000 })
    await input.pressSequentially('an', { delay: 30 })
    await page.waitForFunction(
      () => document.querySelectorAll('[role=listbox] [role=option]').length === 3,
      undefined,
      { timeout: 3000 },
    )
    await page.locator('[role=option]', { hasText: 'Mango' }).click()
    await list.waitFor({ state: 'detached', timeout: 3000 })
    await valueIs('Mango')
    await page.locator('.host [aria-label="Clear selection"]').click()
    await valueIs('')
    // The trigger opens every option.
    await page.locator('.host [aria-label="Open popup"]').click()
    await list.waitFor({ timeout: 3000 })
    const count = await list.locator('[role=option]').count()
    if (count !== 9) throw new Error(`${count} options, expected 9`)
    await input.focus()
    await page.keyboard.type('zz', { delay: 30 })
    await page
      .locator('.combobox-empty', { hasText: 'No fruits found.' })
      .waitFor({ timeout: 3000 })
    return 'typing filters to three, a click picks, Clear empties, the trigger opens all nine, no match shows the empty text'
  },
  async ComboboxMultiple(page) {
    const input = page.locator('.host .combobox-input')
    const list = page.locator('[role=listbox]')
    const chipsAre = (want: string) =>
      page
        .waitForFunction(
          (w) =>
            [...document.querySelectorAll('.host .combobox-chip')]
              .map((c) => c.getAttribute('aria-label'))
              .join() === w,
          want,
          { timeout: 3000 },
        )
        .catch(async () => {
          const shown = await page
            .locator('.host .combobox-chip')
            .evaluateAll((els) => els.map((c) => c.getAttribute('aria-label')).join())
          throw new Error(`the chips never read "${want}" (they read "${shown}")`)
        })
    await input.click()
    await list.waitFor({ timeout: 3000 })
    const count = await list.locator('[role=option]').count()
    if (count !== 11) throw new Error(`${count} options, expected 11`)
    // A pick adds a chip and keeps the list open.
    await page.locator('[role=option]', { hasText: 'TypeScript' }).click()
    await chipsAre('TypeScript')
    if (!(await list.isVisible())) throw new Error('the list closed after a pick')
    await input.pressSequentially('py', { delay: 30 })
    await page
      .locator('[role=option][data-highlighted]', { hasText: 'Python' })
      .waitFor({ timeout: 3000 })
      .catch(async () => {
        await page.keyboard.press('ArrowDown')
        await page
          .locator('[role=option][data-highlighted]', { hasText: 'Python' })
          .waitFor({ timeout: 3000 })
      })
    await page.keyboard.press('Enter')
    await chipsAre('TypeScript,Python')
    if (((await input.getAttribute('placeholder')) ?? '') !== '')
      throw new Error('the placeholder shows with chips')
    // A chip's button removes it.
    await page.locator('.host [aria-label="Remove Python"]').click()
    await chipsAre('TypeScript')
    await page.locator('.host [aria-label="Remove TypeScript"]').click()
    await chipsAre('')
    await page
      .waitForFunction(
        () =>
          document.querySelector('.host .combobox-input')?.getAttribute('placeholder') ===
          'e.g. TypeScript',
        undefined,
        { timeout: 3000 },
      )
      .catch(() => {
        throw new Error('the placeholder did not come back without chips')
      })
    return 'eleven options, a click and typing with Enter add chips with the list open, the remove button takes them off'
  },
  async ComboboxGrouped(page) {
    const input = page.locator('.host .combobox-input')
    const list = page.locator('[role=listbox]')
    const groups = () =>
      list
        .locator('[role=group]')
        .evaluateAll((els) =>
          els
            .map(
              (el) =>
                `${el.querySelector('.select-group-label')?.textContent?.trim()} ${el.querySelectorAll('[role=option]').length}`,
            )
            .join(', '),
        )
    await page.locator('.host [aria-label="Open popup"]').click()
    await list.waitFor({ timeout: 3000 })
    if ((await groups()) !== 'Fruits 8, Vegetables 8') throw new Error(`groups ${await groups()}`)
    // Filtering hides a group with no match.
    await input.pressSequentially('an', { delay: 30 })
    await page.waitForFunction(
      () => document.querySelectorAll('[role=listbox] [role=option]').length === 3,
      undefined,
      { timeout: 3000 },
    )
    if ((await groups()) !== 'Fruits 3') throw new Error(`filtered groups ${await groups()}`)
    await page.locator('[role=option]', { hasText: 'Mango' }).click()
    await list.waitFor({ state: 'detached', timeout: 3000 })
    if ((await input.inputValue()) !== 'Mango') throw new Error(`input ${await input.inputValue()}`)
    await input.fill('')
    await input.pressSequentially('zz', { delay: 30 })
    await page
      .locator('.combobox-empty', { hasText: 'No produce found.' })
      .waitFor({ timeout: 3000 })
    return 'two labelled groups of eight, "an" leaves Fruits with three, a click picks Mango, no match shows the empty text'
  },
  async ComboboxCreateItems(page) {
    const input = page.locator('.host .combobox-input')
    const list = page.locator('[role=listbox]')
    // The default value is the id "banana"; the input shows its label.
    if ((await input.inputValue()) !== 'Banana')
      throw new Error(`the input starts at "${await input.inputValue()}", expected "Banana"`)
    await page.locator('.host [aria-label="Open popup"]').click()
    await list.waitFor({ timeout: 3000 })
    const count = await list.locator('[role=option]').count()
    if (count !== 16) throw new Error(`${count} options, expected 16`)
    await page
      .locator('[role=option][aria-selected=true]', { hasText: 'Banana' })
      .waitFor({ timeout: 3000 })
    await page.locator('[role=option]', { hasText: 'Mango' }).click()
    await list.waitFor({ state: 'detached', timeout: 3000 })
    if ((await input.inputValue()) !== 'Mango')
      throw new Error(`the input reads "${await input.inputValue()}" after picking Mango`)
    await input.fill('')
    await input.pressSequentially('berry', { delay: 30 })
    await page.waitForFunction(
      () => document.querySelectorAll('[role=listbox] [role=option]').length === 4,
      undefined,
      { timeout: 3000 },
    )
    return 'starts at the label Banana for the id banana, the trigger opens sixteen with Banana selected, a click picks Mango, "berry" leaves four'
  },
  async ComboboxInputInsidePopup(page) {
    const trigger = page.locator('.host .select')
    const list = page.locator('[role=listbox]')
    const triggerText = () => trigger.evaluate((el) => el.textContent?.trim() ?? '')
    if (!(await triggerText()).startsWith('Select country'))
      throw new Error(`the trigger reads "${await triggerText()}"`)
    await trigger.click()
    await list.waitFor({ timeout: 3000 })
    const search = page.locator('.combobox-search')
    await search.waitFor({ timeout: 3000 })
    const count = await list.locator('[role=option]').count()
    if (count !== 36) throw new Error(`${count} countries, expected 36`)
    await search.click()
    await search.pressSequentially('united', { delay: 30 })
    await page.waitForFunction(
      () => document.querySelectorAll('[role=listbox] [role=option]').length === 2,
      undefined,
      { timeout: 3000 },
    )
    await page.locator('[role=option]', { hasText: 'United Kingdom' }).click()
    await list.waitFor({ state: 'detached', timeout: 3000 })
    await page
      .waitForFunction(
        () =>
          document.querySelector('.host .select')?.textContent?.replace('▼', '').trim() ===
          'United Kingdom',
        undefined,
        { timeout: 3000 },
      )
      .catch(async () => {
        throw new Error(`the trigger reads "${await triggerText()}" after the pick`)
      })
    await trigger.click()
    await search.waitFor({ timeout: 3000 })
    await search.pressSequentially('zz', { delay: 30 })
    await page
      .locator('.combobox-empty', { hasText: 'No countries found.' })
      .waitFor({ timeout: 3000 })
    return 'the trigger shows the placeholder, opens a popup with the search input and 36 countries, "united" leaves two, a pick shows United Kingdom, no match shows the empty text'
  },
  async ComboboxAsyncSingle(page) {
    const input = page.locator('.host .combobox-input')
    const list = page.locator('[role=listbox]')
    const status = page.locator('.combobox-status')
    await input.click()
    await status.filter({ hasText: 'Start typing to search people…' }).waitFor({ timeout: 3000 })
    // The pretend server fails 1% of the time; a failed search is typed again.
    const search = async (query: string, done: () => Promise<unknown>) => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await input.fill('')
        await input.pressSequentially(query, { delay: 30 })
        await status.filter({ hasText: 'Searching…' }).waitFor({ timeout: 3000 })
        await status.filter({ hasText: 'Searching…' }).waitFor({ state: 'detached', timeout: 3000 })
        if (!(await status.filter({ hasText: 'Failed to fetch' }).count())) return done()
      }
      throw new Error(`the search for "${query}" failed three times`)
    }
    await search('mich', () =>
      page.waitForFunction(
        () => document.querySelectorAll('[role=listbox] [role=option]').length === 1,
        undefined,
        { timeout: 3000 },
      ),
    )
    await page.locator('[role=option]', { hasText: 'Michael Foster' }).click()
    await list.waitFor({ state: 'detached', timeout: 3000 })
    if ((await input.inputValue()) !== 'Michael Foster')
      throw new Error(`the input reads "${await input.inputValue()}" after the pick`)
    await search('zzz', () =>
      status.filter({ hasText: 'No matches for "zzz".' }).waitFor({ timeout: 3000 }),
    )
    await page
      .locator('.combobox-empty', { hasText: 'Try a different search term.' })
      .waitFor({ timeout: 3000 })
    await input.fill('')
    await input.pressSequentially('will_error', { delay: 30 })
    await status
      .filter({ hasText: 'Failed to fetch people. Please try again.' })
      .waitFor({ timeout: 3000 })
    return 'the status asks for typing, a search shows Searching… then one match, a pick fills the input, no match and a failure show their status lines'
  },
  async ComboboxAsyncMultiple(page) {
    const input = page.locator('.host .combobox-input')
    const status = page.locator('.combobox-status')
    const chips = () =>
      page
        .locator('.host .combobox-chip')
        .evaluateAll((els) => els.map((c) => c.getAttribute('aria-label')).join())
    const chipsAre = (want: string) =>
      page
        .waitForFunction(
          (w) =>
            [...document.querySelectorAll('.host .combobox-chip')]
              .map((c) => c.getAttribute('aria-label'))
              .join() === w,
          want,
          { timeout: 3000 },
        )
        .catch(async () => {
          throw new Error(`the chips never read "${want}" (they read "${await chips()}")`)
        })
    await input.click()
    await status.filter({ hasText: 'Start typing to search people…' }).waitFor({ timeout: 3000 })
    // The pretend server fails 1% of the time; a failed search is typed again.
    const search = async (query: string, count: number) => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await input.fill('')
        await input.pressSequentially(query, { delay: 30 })
        await status.filter({ hasText: 'Searching…' }).waitFor({ timeout: 3000 })
        await status.filter({ hasText: 'Searching…' }).waitFor({ state: 'detached', timeout: 3000 })
        if (!(await status.filter({ hasText: 'Failed to fetch' }).count())) {
          await page.waitForFunction(
            (n) => document.querySelectorAll('[role=listbox] [role=option]').length === n,
            count,
            { timeout: 3000 },
          )
          return
        }
      }
      throw new Error(`the search for "${query}" failed three times`)
    }
    // "engineer" finds four people; picks add chips.
    await search('engineer', 4)
    await page.locator('[role=option]', { hasText: 'Tom Cook' }).click()
    await chipsAre('Tom Cook')
    // The picked person stays an item, so "leslie" lists two.
    await search('leslie', 2)
    await page.locator('[role=option]', { hasText: 'Leslie Alexander' }).click()
    await chipsAre('Tom Cook,Leslie Alexander')
    await page.locator('.host [aria-label="Remove Leslie Alexander"]').click()
    await chipsAre('Tom Cook')
    await page.locator('.host [aria-label="Remove Tom Cook"]').click()
    await chipsAre('')
    return 'a search shows Searching… then the matches, picks from two searches add two chips, the remove button takes them off'
  },
  async ComboboxVirtualized(page) {
    const input = page.locator('.host input.input')
    const list = page.locator('[role=listbox]')
    const options = list.locator('[role=option]')
    await input.click()
    await list.waitFor({ timeout: 3000 })
    await options.first().waitFor({ timeout: 3000 })
    // Only a window of the 10,000 items is rendered; each says its place in the whole list.
    const rendered = await options.count()
    if (rendered < 5 || rendered > 100)
      throw new Error(`${rendered} rows rendered, expected a window`)
    const first = await options.first().evaluate((el) => ({
      text: el.textContent?.trim(),
      size: el.getAttribute('aria-setsize'),
      pos: el.getAttribute('aria-posinset'),
    }))
    if (first.text !== 'Item 0001' || first.size !== '10000' || first.pos !== '1')
      throw new Error(`the first row is ${JSON.stringify(first)}`)
    // ArrowUp wraps to the last item and scrolls it into the window.
    await page.keyboard.press('ArrowUp')
    await page
      .locator('[role=option][data-highlighted]', { hasText: 'Item 10000' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('ArrowUp did not highlight and render Item 10000')
      })
    await page.keyboard.press('Enter')
    await list.waitFor({ state: 'detached', timeout: 3000 })
    if ((await input.inputValue()) !== 'Item 10000')
      throw new Error(`the input reads "${await input.inputValue()}" after Enter`)
    // "999", typed while the list is scrolled to its end, leaves the 19 items with it in their label.
    await input.fill('')
    await page.keyboard.press('ArrowDown')
    await list.waitFor({ timeout: 3000 })
    // A combobox opens on the first item, so ArrowUp goes back to the input before the last item;
    // an autocomplete opens on none, so one ArrowUp reaches the last item.
    const last = page.locator('[role=option][data-highlighted]', { hasText: 'Item 10000' })
    await page.keyboard.press('ArrowUp')
    if (
      !(await last.waitFor({ timeout: 500 }).then(
        () => true,
        () => false,
      ))
    ) {
      await page.keyboard.press('ArrowUp')
      await last.waitFor({ timeout: 3000 })
    }
    await input.pressSequentially('999', { delay: 30 })
    await page.waitForFunction(
      () =>
        document.querySelectorAll('[role=listbox] [role=option]').length === 19 &&
        document.querySelector('[role=listbox] [role=option]')?.getAttribute('aria-setsize') ===
          '19',
      undefined,
      { timeout: 3000 },
    )
    await input.fill('')
    await input.pressSequentially('abc', { delay: 30 })
    await page.locator('.combobox-empty', { hasText: 'No items found.' }).waitFor({ timeout: 3000 })
    return 'a window of rows with aria-setsize 10000, ArrowUp scrolls to and highlights Item 10000, Enter picks it, "999" leaves 19, no match shows the empty text'
  },
  async Autocomplete(page) {
    const input = page.locator('.host input.input')
    const list = page.locator('[role=listbox]')
    const valueIs = (text: string) =>
      page.waitForFunction(
        (t) => document.querySelector<HTMLInputElement>('.host input.input')?.value === t,
        text,
        { timeout: 3000 },
      )
    await input.click()
    if (await list.count()) throw new Error('a click on the empty input opened the list')
    await input.pressSequentially('fi', { delay: 30 })
    await list.waitFor({ timeout: 3000 })
    const count = await list.locator('[role=option]').count()
    if (count !== 1) throw new Error(`${count} suggestions for "fi", expected 1`)
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('doc', { delay: 30 })
    await page.locator('[role=option]', { hasText: 'docs' }).click()
    await valueIs('docs')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('zzz', { delay: 30 })
    await page.locator('.combobox-empty', { hasText: 'No tags found.' }).waitFor({ timeout: 3000 })
    // Escape closes the suggestions, a second Escape clears the input.
    await page.keyboard.press('Escape')
    await page.locator('.combobox-popup').waitFor({ state: 'detached', timeout: 3000 })
    await valueIs('zzz')
    await page.keyboard.press('Escape')
    await valueIs('')
    return 'typing suggests, a click fills the input, no match shows the empty text, Escape closes then clears'
  },
  async AutocompleteAutoHighlight(page) {
    const input = page.locator('.host input.input')
    const list = page.locator('[role=listbox]')
    await input.click()
    await input.pressSequentially('acc', { delay: 30 })
    await list.waitFor({ timeout: 3000 })
    // The first match is highlighted without an arrow key.
    await page
      .locator('[role=option][data-highlighted]', { hasText: 'component: accordion' })
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('typing did not highlight the first match')
      })
    await input.fill('')
    await input.pressSequentially('zzz', { delay: 30 })
    await page.locator('.combobox-empty', { hasText: 'No tags found.' }).waitFor({ timeout: 3000 })
    return 'typing "acc" highlights the first match, no match shows the empty text'
  },
  async AutocompleteInline(page) {
    const input = page.locator('.host input.input')
    const list = page.locator('[role=listbox]')
    const valueIs = (want: string) =>
      page
        .waitForFunction(
          (w) => document.querySelector<HTMLInputElement>('.host input.input')?.value === w,
          want,
          { timeout: 3000 },
        )
        .catch(async () => {
          throw new Error(`the input never read "${want}" (it reads "${await input.inputValue()}")`)
        })
    await input.click()
    await input.pressSequentially('tog', { delay: 30 })
    await list.waitFor({ timeout: 3000 })
    const count = await list.locator('[role=option]').count()
    if (count !== 2) throw new Error(`${count} suggestions for "tog", expected 2`)
    // The arrows show each suggestion in the input; going past the last restores the typed text.
    await page.keyboard.press('ArrowDown')
    await valueIs('component: toggle')
    await page.keyboard.press('ArrowDown')
    await valueIs('component: toggle group')
    await page.keyboard.press('ArrowDown')
    await valueIs('tog')
    await page.keyboard.press('ArrowDown')
    await valueIs('component: toggle')
    return 'typing "tog" suggests two, the arrows show each in the input and then the typed text'
  },
  async AutocompleteLimit(page) {
    const input = page.locator('.host input.input')
    const list = page.locator('[role=listbox]')
    const status = page.locator('.combobox-status')
    const optionsAre = (n: number) =>
      page
        .waitForFunction(
          (want) => document.querySelectorAll('[role=listbox] [role=option]').length === want,
          n,
          { timeout: 3000 },
        )
        .catch(async () => {
          throw new Error(
            `${await list.locator('[role=option]').count()} suggestions, expected ${n}`,
          )
        })
    await input.click()
    await input.pressSequentially('component', { delay: 30 })
    await list.waitFor({ timeout: 3000 })
    // 35 tags match; eight show and the status counts the rest.
    await optionsAre(8)
    await status
      .filter({ hasText: 'Hiding 27 results (type a more specific query to narrow results)' })
      .waitFor({ timeout: 3000 })
    await input.pressSequentially(': t', { delay: 30 })
    await optionsAre(6)
    await status.waitFor({ state: 'detached', timeout: 3000 })
    await input.fill('')
    await input.pressSequentially('zzz', { delay: 30 })
    await page
      .locator('.combobox-empty', { hasText: 'No results found for "zzz"' })
      .waitFor({ timeout: 3000 })
    return '"component" shows eight of 35 with "Hiding 27 results", "component: t" shows six without it, no match names the query'
  },
  async AutocompleteGrouped(page) {
    const input = page.locator('.host input.input')
    const list = page.locator('[role=listbox]')
    const groups = () =>
      list
        .locator('[role=group]')
        .evaluateAll((els) =>
          els
            .map(
              (el) =>
                `${el.querySelector('.select-group-label')?.textContent?.trim()} ${el.querySelectorAll('[role=option]').length}`,
            )
            .join(', '),
        )
    await input.click()
    await input.pressSequentially('fi', { delay: 30 })
    await list.waitFor({ timeout: 3000 })
    await page.waitForFunction(
      () => document.querySelectorAll('[role=listbox] [role=group]').length === 2,
      undefined,
      { timeout: 3000 },
    )
    if ((await groups()) !== 'Type 1, Component 4')
      throw new Error(`groups for "fi": ${await groups()}`)
    // A group with no match is hidden.
    await input.pressSequentially('x', { delay: 30 })
    await page.waitForFunction(
      () => document.querySelectorAll('[role=listbox] [role=group]').length === 1,
      undefined,
      { timeout: 3000 },
    )
    if ((await groups()) !== 'Type 1') throw new Error(`groups for "fix": ${await groups()}`)
    await page.locator('[role=option]', { hasText: 'fix' }).click()
    await list.waitFor({ state: 'detached', timeout: 3000 })
    if ((await input.inputValue()) !== 'fix')
      throw new Error(`the input reads "${await input.inputValue()}" after the click`)
    return '"fi" shows Type with one and Component with four, "fix" hides Component, a click fills the input'
  },
  async AutocompleteAsync(page) {
    const input = page.locator('.host input.input')
    const status = page.locator('.combobox-status')
    await input.click()
    if (await status.count()) throw new Error('a status shows before typing')
    // The pretend server fails 1% of the time; a failed search is typed again.
    const search = async (query: string, done: () => Promise<unknown>) => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await input.fill('')
        await input.pressSequentially(query, { delay: 30 })
        await status.filter({ hasText: 'Searching…' }).waitFor({ timeout: 3000 })
        await status.filter({ hasText: 'Searching…' }).waitFor({ state: 'detached', timeout: 3000 })
        if (!(await status.filter({ hasText: 'Failed to fetch' }).count())) return done()
      }
      throw new Error(`the search for "${query}" failed three times`)
    }
    await search('pulp', () =>
      status.filter({ hasText: '1 result found' }).waitFor({ timeout: 3000 }),
    )
    await page.locator('[role=option]', { hasText: 'Pulp Fiction' }).click()
    if ((await input.inputValue()) !== 'Pulp Fiction')
      throw new Error(`the input reads "${await input.inputValue()}" after the click`)
    await search('zzz', () =>
      status
        .filter({ hasText: 'Movie or year "zzz" does not exist in the Top 100 IMDb movies' })
        .waitFor({ timeout: 3000 }),
    )
    await input.fill('')
    await input.pressSequentially('will_error', { delay: 30 })
    await status
      .filter({ hasText: 'Failed to fetch movies. Please try again.' })
      .waitFor({ timeout: 3000 })
    return 'no status before typing, "pulp" shows Searching… then 1 result, a click fills the input, no match and a failure show their status lines'
  },
  async AutocompleteFuzzyMatching(page) {
    const input = page.locator('.host input.input')
    const list = page.locator('[role=listbox]')
    const titles = () =>
      list
        .locator('[role=option]')
        .evaluateAll((els) => els.map((el) => el.querySelector('span span')?.textContent?.trim()))
    await input.click()
    // "rhg" is no substring, but its letters come in order in "React Hooks Guide".
    await input.pressSequentially('rhg', { delay: 30 })
    await list.waitFor({ timeout: 3000 })
    await page.waitForFunction(
      () => document.querySelectorAll('[role=listbox] [role=option]').length > 0,
      undefined,
      { timeout: 3000 },
    )
    const fuzzy = await titles()
    if (!fuzzy.includes('React Hooks Guide') || fuzzy.includes('CSS Flexbox Layout'))
      throw new Error(`"rhg" matched ${fuzzy.join(' | ')}`)
    // A run of the query is marked in the title and the description.
    await input.fill('')
    await input.pressSequentially('grid', { delay: 30 })
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('[role=listbox] [role=option] mark')].some(
          (m) => m.textContent === 'Grid',
        ),
      undefined,
      { timeout: 3000 },
    )
    await page.locator('[role=option]', { hasText: 'CSS Grid Layout' }).click()
    await list.waitFor({ state: 'detached', timeout: 3000 })
    if ((await input.inputValue()) !== 'CSS Grid Layout')
      throw new Error(`the input reads "${await input.inputValue()}" after the click`)
    await input.fill('')
    await input.pressSequentially('qqq', { delay: 30 })
    await page
      .locator('.combobox-empty', { hasText: 'No results found for "qqq"' })
      .waitFor({ timeout: 3000 })
    return '"rhg" fuzzily matches React Hooks Guide, "grid" marks Grid, a click fills the title, no match names the query'
  },
  // The same 10,000 items, windowing and keys as the combobox demo.
  AutocompleteVirtualized: (page) => interactions.ComboboxVirtualized(page),
  async MentionInput(page) {
    const field = page.locator('.host textarea.mention-input')
    await field.waitFor({ timeout: 3000 })
    await attributeIs(field, 'role', null, 'on mount')
    await attributeIs(field, 'aria-haspopup', 'listbox', 'on mount')
    await attributeIs(field, 'aria-autocomplete', 'list', 'on mount')
    await field.click()
    await field.pressSequentially('Hi @al', { delay: 30 })
    await mentionOptionsAre(page, ['Alice Johnson @alice'], '"Hi @al"')
    await attributeIs(page.locator('[role=listbox]'), 'aria-label', 'Teammates', '"Hi @al"')
    await attributeIs(field, 'data-trigger', '@', '"Hi @al"')
    const alice = page.locator('[role=option]', { hasText: 'Alice Johnson' })
    await attributeIs(alice, 'data-highlighted', '', '"Hi @al"')
    await attributeIs(field, 'aria-activedescendant', await alice.getAttribute('id'), '"Hi @al"')
    await page.keyboard.press('Enter')
    await inputValueIs(field, 'Hi @alice ', 'Enter')
    await mentionClosed(page, 'Enter')
    await field.pressSequentially('and @ch', { delay: 30 })
    await page.locator('[role=option]', { hasText: 'Chloé Martin' }).click()
    await inputValueIs(field, 'Hi @alice and @chloe ', 'a press on Chloé Martin')
    await mentionClosed(page, 'a press on Chloé Martin')
    const focused = await field.evaluate(
      (el) => (el as unknown as FocusNode).ownerDocument.activeElement === el,
    )
    if (!focused) throw new Error('a press on Chloé Martin: focus left the field')
    await field.pressSequentially('@zz', { delay: 30 })
    await page
      .locator('.combobox-empty', { hasText: 'No teammates found.' })
      .waitFor({ timeout: 3000 })
    return 'a textarea with aria-haspopup listbox; "@al" lists Alice Johnson highlighted, Enter puts in @alice, a press on Chloé Martin puts in @chloe and keeps focus, no match shows the empty text'
  },
  async MentionInputTriggers(page) {
    const field = page.locator('.host textarea.mention-input')
    await field.waitFor({ timeout: 3000 })
    await field.click()
    await field.pressSequentially('#de', { delay: 30 })
    await mentionOptionsAre(page, ['#design'], '"#de"')
    await attributeIs(page.locator('[role=listbox]'), 'aria-label', 'Channels', '"#de"')
    await attributeIs(field, 'data-trigger', '#', '"#de"')
    await page.keyboard.press('Enter')
    await inputValueIs(field, '#design ', 'Enter on #design')
    await mentionClosed(page, 'Enter on #design')
    await field.pressSequentially('@', { delay: 30 })
    await mentionOptionsAre(page, ['Alice', 'Ben', 'Chloé', 'Dmitri', 'Emma', 'Farah'], '"@"')
    await attributeIs(page.locator('[role=listbox]'), 'aria-label', 'People', '"@"')
    await attributeIs(field, 'data-trigger', '@', '"@"')
    await field.pressSequentially('be', { delay: 30 })
    await mentionOptionsAre(page, ['Ben'], '"@be"')
    await page.keyboard.press('Enter')
    await inputValueIs(field, '#design @Ben ', 'Enter on Ben')
    await mentionClosed(page, 'Enter on Ben')
    return '"#de" lists the channel #design and Enter puts it in; "@" lists the six people, "@be" Ben, and Enter puts in @Ben; the list is named Channels or People and data-trigger follows'
  },
  async TokenField(page) {
    const field = page.locator('.host .token-field')
    await field.waitFor({ timeout: 3000 })
    await attributeIs(field, 'role', 'textbox', 'on mount')
    await attributeIs(field, 'aria-haspopup', 'listbox', 'on mount')
    await field.click()
    await field.pressSequentially('Ask @al', { delay: 30 })
    await mentionOptionsAre(page, ['Alice Johnson'], '"Ask @al"')
    const named = (name: string) => (isHtml() ? 'Suggestions' : name)
    const list = page.locator('[role=listbox]')
    await attributeIs(list, 'aria-label', named('Teammates'), '"Ask @al"')
    const alice = page.locator('[role=option]', { hasText: 'Alice Johnson' })
    await attributeIs(field, 'aria-activedescendant', await alice.getAttribute('id'), '"Ask @al"')
    await page.keyboard.press('Enter')
    await tokenFieldIs(field, 'Ask @alice ', ['@alice'], 'Enter')
    await mentionClosed(page, 'Enter')
    await page.keyboard.press('Backspace')
    await tokenFieldIs(field, 'Ask @alice', ['@alice'], 'Backspace')
    await page.keyboard.press('Backspace')
    await tokenFieldIs(field, 'Ask ', [], 'Backspace beside the token')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.press('Backspace')
    await tokenFieldIs(field, '', [], 'Backspace on everything')
    await field.pressSequentially('/su', { delay: 30 })
    await mentionOptionsAre(page, ['Summarize'], '"/su"')
    await attributeIs(list, 'aria-label', named('Commands'), '"/su"')
    await page.locator('[role=option]', { hasText: 'Summarize' }).click()
    await tokenFieldIs(field, '/summarize ', ['/summarize'], 'a press on Summarize')
    await mentionClosed(page, 'a press on Summarize')
    return '"@al" lists Alice Johnson and Enter puts in the token @alice, Backspace beside it takes it out whole, "/su" lists the command Summarize and a press puts it in'
  },
  async TokenFieldForm(page) {
    const field = page.locator('.host .token-field')
    const output = page.locator('.host .token-field-output')
    await field.waitFor({ timeout: 3000 })
    await page.locator('.host button[type=submit]').click()
    await page
      .locator('.host .error', { hasText: 'Pick at least one person.' })
      .waitFor({ timeout: 3000 })
    await field.click()
    await field.pressSequentially('@be', { delay: 30 })
    await mentionOptionsAre(page, ['Ben Okafor'], '"@be"')
    await page.keyboard.press('Enter')
    await tokenFieldIs(field, '@ben ', ['@ben'], 'Enter')
    await page.locator('.host button[type=submit]').click()
    await output.filter({ hasText: /\bben\b/ }).waitFor({ timeout: 3000 })
    await page.locator('.host button[type=reset]').click()
    await tokenFieldIs(field, '', [], 'Reset')
    return 'an empty submit shows the error, "@be" and Enter put in @ben, Send submits its handle and Reset empties the field'
  },
  async TokenFieldTokenize(page) {
    const field = page.locator('.host .token-field')
    const tags = (text: string) =>
      page.locator('.host .muted', { hasText: `Tags: ${text}` }).waitFor({ timeout: 3000 })
    await field.waitFor({ timeout: 3000 })
    await tags('none')
    await field.click()
    await field.pressSequentially('Fix #bug', { delay: 30 })
    await tokenFieldIs(field, 'Fix #bug', [], '"Fix #bug"')
    await page.keyboard.press('Space')
    await tokenFieldIs(field, 'Fix #bug ', ['#bug'], 'Space')
    await tags('#bug')
    await page.keyboard.press('ControlOrMeta+Z')
    await tags('none')
    return 'a space after #bug makes it a token and lists the tag, undo gives the plain text back'
  },
  async OTPField(page) {
    const slots = page.locator('.host input.otp-input')
    if ((await slots.count()) !== 6) throw new Error(`${await slots.count()} slots, expected 6`)
    await page.locator('.host', { hasText: '0 of 6 digits' }).waitFor({ timeout: 3000 })
    await slots.nth(0).click()
    await page.keyboard.type('12', { delay: 30 })
    await page.locator('.host', { hasText: '2 of 6 digits' }).waitFor({ timeout: 3000 })
    // A letter is rejected; digits complete the code.
    await page.keyboard.type('a', { delay: 30 })
    await page.locator('.host', { hasText: '2 of 6 digits' }).waitFor({ timeout: 3000 })
    await page.keyboard.type('3456', { delay: 30 })
    await page.locator('.host', { hasText: 'Code entered: 123456' }).waitFor({ timeout: 3000 })
    await page.keyboard.press('Backspace')
    await page.locator('.host', { hasText: '5 of 6 digits' }).waitFor({ timeout: 3000 })
    // Typing with no pause between the keys fills the slots in order.
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Backspace')
    await slots.nth(3).click()
    await page.keyboard.type('789')
    await page.locator('.host', { hasText: 'Code entered: 123789' }).waitFor({ timeout: 3000 })
    await slots.nth(0).click()
    await page.evaluate(() => {
      const data = new DataTransfer()
      data.setData('text/plain', '654321')
      document.activeElement!.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      )
    })
    await page.locator('.host', { hasText: 'Code entered: 654321' }).waitFor({ timeout: 3000 })
    const values = await slots.evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value))
    if (values.join('') !== '654321') throw new Error(`the slots hold ${values.join('')}`)
    return 'digits fill the slots in order, letters are rejected, Backspace, quick typing and paste work'
  },
  async OTPFieldAlphanumeric(page) {
    const slots = page.locator('.host input.otp-input')
    if ((await slots.count()) !== 6) throw new Error(`${await slots.count()} slots, expected 6`)
    await slots.nth(0).click()
    // Letters and digits go in; a dash is rejected.
    await page.keyboard.type('a7-C9', { delay: 30 })
    await otpSlotsAre(page, 'a7C9')
    return 'letters and digits fill the slots, a dash is rejected'
  },
  async OTPFieldGrouped(page) {
    const slots = page.locator('.host input.otp-input')
    if ((await slots.count()) !== 6) throw new Error(`${await slots.count()} slots, expected 6`)
    const groups = await page
      .locator('.host .otp-group')
      .evaluateAll((els) => els.map((el) => el.querySelectorAll('input.otp-input').length).join())
    if (groups !== '3,3') throw new Error(`the groups hold ${groups} slots`)
    if ((await page.locator('.host .otp [role=separator]').count()) !== 1)
      throw new Error('no separator between the groups')
    await slots.nth(0).click()
    await page.keyboard.type('123456', { delay: 30 })
    await otpSlotsAre(page, '123456')
    // Backspace crosses the separator back into the first group.
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Backspace')
    await page.keyboard.press('Backspace')
    await otpSlotsAre(page, '12')
    return 'two groups of three around a separator, typing fills both, Backspace crosses back'
  },
  async OTPFieldCustomSanitize(page) {
    const slots = page.locator('.host input.otp-input')
    await slots.nth(0).click()
    // Letters are uppercased as they are typed.
    await page.keyboard.type('ab3', { delay: 30 })
    await otpSlotsAre(page, 'AB3')
    // A rejected character marks the focused slot and is announced.
    await page.keyboard.type('!', { delay: 30 })
    const status = page.locator('.host [aria-live=polite]')
    await page
      .waitForFunction(
        () =>
          document.querySelector('.host [aria-live=polite]')?.textContent?.trim() ===
          'Unsupported characters were ignored from !.',
        undefined,
        { timeout: 3000 },
      )
      .catch(async () => {
        throw new Error(`the status reads "${await status.textContent()}"`)
      })
    await page
      .locator('.host input.otp-input.otp-invalid-a')
      .waitFor({ timeout: 3000 })
      .catch(() => {
        throw new Error('the focused slot is not marked invalid')
      })
    await otpSlotsAre(page, 'AB3')
    // Valid characters go on and clear the message (upstream's demo skips the first change after a
    // rejection, which it expects to be the rejected input's own).
    await page.keyboard.type('de', { delay: 30 })
    await otpSlotsAre(page, 'AB3DE')
    await page
      .waitForFunction(
        () => document.querySelector('.host [aria-live=polite]')?.textContent?.trim() === '',
        undefined,
        { timeout: 3000 },
      )
      .catch(async () => {
        throw new Error(`the status still reads "${await status.textContent()}"`)
      })
    return 'letters uppercased, a rejected "!" marks the slot and is announced, valid keys clear it'
  },
  async OTPFieldPassword(page) {
    const slots = page.locator('.host input.otp-input')
    const types = await slots.evaluateAll((els) =>
      [...new Set(els.map((el) => (el as HTMLInputElement).type))].join(),
    )
    if (types !== 'password') throw new Error(`the slots are of type ${types}`)
    await slots.nth(0).click()
    await page.keyboard.type('4821', { delay: 30 })
    await otpSlotsAre(page, '4821')
    return 'every slot is a password input and takes the typed digits'
  },
  async PasswordInput(page) {
    const { input, toggle, indicator } = passwordParts(page, 'Password')
    await input.waitFor({ timeout: 3000 })
    await attributeIs(input, 'type', 'password', 'on mount')
    await attributeIs(input, 'autocomplete', 'current-password', 'on mount')
    await attributeIs(toggle, 'aria-pressed', 'false', 'on mount')
    await attributeIs(toggle, 'type', 'button', 'on mount')
    const id = await input.getAttribute('id')
    await attributeIs(toggle, 'aria-controls', id, 'on mount')
    const described = (await input.getAttribute('aria-describedby')) ?? ''
    await textIs(
      page.locator(`[id="${described}"]`),
      'The eye shows the password as text, and hides it again.',
      'the description',
    )
    await input.click()
    await input.pressSequentially('hunter2secret')
    await input.evaluate((el) =>
      (el as unknown as { setSelectionRange(a: number, b: number): void }).setSelectionRange(2, 5),
    )
    await toggle.click()
    await attributeIs(input, 'type', 'text', 'a press on the eye')
    await attributeIs(toggle, 'aria-pressed', 'true', 'a press on the eye')
    await attributeIs(indicator, 'data-visible', '', 'a press on the eye')
    await focusIs(input, true, 'a press on the eye')
    const kept = await selectionOf(input)
    if (kept !== '2,5') throw new Error(`a press on the eye: the selection is ${kept}, not 2,5`)
    await toggle.click()
    await attributeIs(input, 'type', 'password', 'a second press on the eye')
    await attributeIs(toggle, 'aria-pressed', 'false', 'a second press on the eye')
    return 'a password field, current-password, the eye controls it; a press reveals the text and keeps focus and the selection on the input; a second press hides it'
  },
  async PasswordInputControlled(page) {
    const { input, toggle } = passwordParts(page, 'Wi-Fi password')
    await input.waitFor({ timeout: 3000 })
    const box = page.locator('.host').getByRole('checkbox', { name: 'Show the password' })
    await attributeIs(input, 'type', 'password', 'on mount')
    await readoutShows(page, 'The password is hidden', 'on mount')
    await box.click()
    await attributeIs(input, 'type', 'text', 'the checkbox')
    await attributeIs(toggle, 'aria-pressed', 'true', 'the checkbox')
    await readoutShows(page, 'The password is shown', 'the checkbox')
    await toggle.click()
    await attributeIs(input, 'type', 'password', 'a press on the eye')
    await attributeIs(box, 'aria-checked', 'false', 'a press on the eye')
    await readoutShows(page, 'The password is hidden', 'a press on the eye')
    await toggle.click()
    await attributeIs(box, 'aria-checked', 'true', 'a second press on the eye')
    await attributeIs(input, 'type', 'text', 'a second press on the eye')
    return 'the checkbox reveals the password through visible; the eye hides it and unchecks the box, and reveals it again'
  },
  async PasswordInputNewPassword(page) {
    const { input, toggle } = passwordParts(page, 'Password')
    await input.waitFor({ timeout: 3000 })
    const host = page.locator('.host')
    const meter = host.getByRole('meter', { name: 'Strength' })
    const submit = host.locator('button[type=submit]', { hasText: 'Create account' })
    const error = (text: string) => host.locator('.error', { hasText: text })
    await attributeIs(input, 'autocomplete', 'new-password', 'on mount')
    await attributeIs(meter, 'aria-valuetext', 'Too short', 'on mount')
    await submit.click()
    await error('Choose a password.').waitFor({ timeout: 3000 })
    await attributeIs(input, 'aria-invalid', 'true', 'Create account with no password')
    await host.getByRole('textbox', { name: 'Email' }).fill('ada@example.com')
    await input.click()
    await input.pressSequentially('short')
    await submit.click()
    await error('Use at least 8 characters.').waitFor({ timeout: 3000 })
    await attributeIs(toggle, 'aria-pressed', 'false', 'before the eye')
    await toggle.click()
    await attributeIs(input, 'type', 'text', 'a press on the eye')
    await input.press('End')
    await input.pressSequentially('horse battery')
    await inputValueIs(input, 'shorthorse battery', 'typed on')
    await attributeIs(meter, 'aria-valuenow', '3', 'eighteen characters')
    await attributeIs(meter, 'aria-valuetext', 'Good', 'eighteen characters')
    const described = (await input.getAttribute('aria-describedby')) ?? ''
    const description = await page
      .locator(
        described
          .split(' ')
          .map((one) => `[id="${one}"]`)
          .join(','),
      )
      .allTextContents()
    if (!description.some((text) => text.includes('Good. Use at least 8 characters')))
      throw new Error(`the description reads "${description.join(' | ')}"`)
    await submit.click()
    await readoutShows(page, 'Created an account for ada@example.com', 'Create account')
    await attributeIs(input, 'type', 'password', 'after the submit')
    await attributeIs(toggle, 'aria-pressed', 'false', 'after the submit')
    return 'new-password; the empty field and then a short one show their Field.Error on submit; the Meter and the description read Good at eighteen characters; the submit sends the form and hides the password'
  },
}

/** What a framework logs when hydration does not match the server's markup. */
const HYDRATION_WARNING = /hydrat|did not match|mismatch|NG05\d\d/i

const HAMUR = resolve(ROOT, 'packages/hamur/bin/hamur.ts')

/**
 * A line of a build's output that reports a problem, such as a warning a server render logged; Hamur's own runtime has its notes.
 * The word stands alone, so a file of the build's listing such as `server/chunks/error-page-<hash>.mjs` is not one.
 */
const BUILD_PROBLEM = /(?<![\w/.-])(warn(ing)?|error)(?![\w/.-])|HAMUR_[WE]\d+/i
const HAMUR_RUNTIME_LINE = /hamur\/src\/runtime\/|Could not decode sourcemap/

const freePort = () =>
  new Promise<number>((done) => {
    const probe = createServer()
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number }
      probe.close(() => done(port))
    })
  })

async function answers(url: string) {
  try {
    return (await fetch(url)).ok
  } catch {
    return false
  }
}

let preview: ChildProcess | undefined
const stopPreview = () => {
  if (!preview?.pid) return
  try {
    process.kill(-preview.pid, 'SIGKILL')
  } catch {}
}

/**
 * Builds the Hamur app in `dir` with the bun preset, which `hamur preview` can serve (the apps' own
 * preset is Cloudflare's), then serves it on a free port. The server is stopped when this process ends.
 * `development` builds with `process.env.NODE_ENV` as `"development"`, so the libraries keep the warnings
 * and errors they log only in development, which the examples' checks read.
 */
async function buildAndServe(dir: string, development = false) {
  const cwd = resolve(ROOT, dir)
  const flags = development
    ? ['--set', `build.define=${JSON.stringify({ 'process.env.NODE_ENV': '"development"' })}`]
    : []
  const build = spawnSync('bun', [HAMUR, 'build', '.', '--preset', 'bun', ...flags], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  })
  const output = `${build.stdout}${build.stderr}`
  if (build.status !== 0) throw new Error(`hamur build failed in ${dir}\n${output.slice(-2000)}`)
  const port = await freePort()
  preview = spawn('bun', [HAMUR, 'preview', '.', '--port', String(port), '--host', '127.0.0.1'], {
    cwd,
    stdio: 'ignore',
    detached: true,
  })
  process.on('exit', stopPreview)
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const)
    process.on(signal, () => {
      stopPreview()
      process.exit(130)
    })
  const url = `http://127.0.0.1:${port}`
  let exited = false
  preview.on('exit', () => (exited = true))
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline && !exited) {
    if (await answers(url)) return { url, output }
    await new Promise((r) => setTimeout(r, 500))
  }
  stopPreview()
  throw new Error(
    `hamur preview of ${dir} did not answer on ${url}${exited ? ' (it exited)' : ' within 120 s'}`,
  )
}

/** Tailwind's preflight, then the stage the docs page's preview gives an example on the dark ground of the site. */
const HARNESS_CSS =
  readFileSync(
    createRequire(resolve(ROOT, 'scripts/ui/showcase-ssr/package.json')).resolve(
      'tailwindcss/preflight.css',
    ),
    'utf8',
  ) + readFileSync(resolve(ROOT, 'scripts/ui/showcase-ssr/harness.css'), 'utf8')

/** What a control is: the first of these in an example is what a person presses or types in. */
const INTERACTIVE = 'button, input, select, textarea, a[href], [role=button], [tabindex]'

/**
 * Web examples whose only controls are the cells their Grid renders in the browser: the HTML parser
 * moves custom elements out of a `<table>`, so no server HTML can hold the rows (as with the
 * calendars' grids), and the first control appears when the Grid upgrades. A segment field with no
 * Clear is the same: its Input renders the segments in the browser.
 */
const CLIENT_ROWS = new Set([
  'html/CalendarHeatmap',
  'html/CalendarHeatmapRange',
  'html/DurationFieldUnits',
])

/**
 * Marks the page's island `.host`, which the interactions find the example in, and, before any
 * script of the page runs (the document is parsed, its module scripts are not run yet), keeps
 * every element the server rendered in it, with its parent. A hydrated island keeps those elements;
 * one the client rendered again has new ones in their place.
 */
const markHost = (controls: string) => {
  const mark = () => {
    if (document.readyState !== 'interactive') return
    const island = document.querySelector('hamur-island')
    island?.classList.add('host')
    const nodes = [...(island?.querySelectorAll('*') ?? [])]
    ;(window as any).showcaseServer = {
      first: island?.firstElementChild ?? null,
      nodes: nodes.map((node) => [node, node.parentElement]),
      marked: new WeakSet(nodes),
      control: !!island?.querySelector(controls),
    }
  }
  document.addEventListener('readystatechange', mark)
  mark()
}

/**
 * Loads the example's page of the built showcase and waits for its island to hydrate. With `strict`
 * it throws on a hydration warning or error, or an example the client rendered again: at least
 * half of the server's elements were replaced, that is, left a parent that is still in the
 * document and now holds new elements (an update after hydration, such as a loaded image, replaces
 * a few; a closed popup's content that leaves the document is not replaced). The interactions that
 * follow show it responds.
 */
async function loaded(
  page: Page,
  url: string,
  strict: boolean,
  errors: string[],
  warnings: string[],
) {
  const response = await page.goto(url)
  if (!response || response.status() !== 200)
    throw new Error(`${url} answered ${response?.status()}`)
  await page.addStyleTag({ content: HARNESS_CSS })
  // The island has no signal that it hydrated: its chunks load, then it hydrates at once.
  await page.waitForLoadState('networkidle')
  const state = await page.evaluate((controls) => {
    const server = (window as any).showcaseServer as
      | {
          first: Element | null
          nodes: [Element, Element | null][]
          marked: WeakSet<Element>
          control: boolean
        }
      | undefined
    const island = document.querySelector('hamur-island')
    const describe = (el: Element) =>
      `<${el.localName}${el.getAttribute('class') ? ` class="${el.getAttribute('class')}"` : ''}>`
    // A pre-hydration script removes itself once it ran.
    const nodes = (server?.nodes ?? []).filter(([node]) => node.localName !== 'script')
    const parents = new Map(server?.nodes)
    // The nearest ancestor still in the document, which holds new elements if this one was replaced.
    const anchor = (node: Element) => {
      let at = parents.get(node) ?? null
      while (at && !at.isConnected) at = parents.get(at) ?? null
      return at
    }
    const replaced = nodes.filter(([node]) => {
      const at = !node.isConnected && anchor(node)
      return !!at && [...at.children].some((child) => !server!.marked.has(child))
    })
    return {
      rendered: !!server?.first,
      serverNodes: nodes.length,
      replaced: replaced.length,
      firstReplaced: replaced[0] ? describe(replaced[0][0]) : '',
      serverControl: !!server?.control,
      control: !!island?.querySelector(controls),
      visible: [...(island?.querySelectorAll('*') ?? [])].some((el) => {
        const box = el.getBoundingClientRect()
        return box.width > 0 && box.height > 0 && el.checkVisibility()
      }),
    }
  }, INTERACTIVE)
  if (!state.rendered) throw new Error('the server rendered nothing')
  if (!state.visible) throw new Error('the island shows no element after it hydrated')
  const clientRows = CLIENT_ROWS.has(url.split('/').slice(-2).join('/')) && state.control
  if (state.serverControl !== state.control && !clientRows)
    throw new Error(
      `the first control is ${state.serverControl ? 'on the server only' : 'in the browser only'}`,
    )
  if (!strict) return
  const mismatches = [...errors, ...warnings].filter((m) => HYDRATION_WARNING.test(m))
  if (mismatches.length) throw new Error(`hydration: ${mismatches.slice(0, 3).join(' | ')}`)
  if (errors.length)
    throw new Error(`console errors while hydrating: ${errors.slice(0, 3).join(' | ')}`)
  if (state.replaced * 2 > state.serverNodes)
    throw new Error(
      `the client rendered the example again: it replaced ${state.replaced} of the ${state.serverNodes} server elements, first ${state.firstReplaced}`,
    )
}

// One browser slot of `scripts/ui/lib/lock.ts` for the run, released on exit. Its priority
// is `lane` with `--only`, else `standalone`; each page is a unit of work, and between two
// it gives the slot to a waiter of a higher priority (`yieldIfWanted`, also in the docs and popups
// checks).
await acquire(1, {
  label: `showcase-check ${process.argv.slice(2).join(' ')}`,
  priority: priorityOf(only.length ? 'lane' : 'standalone'),
})

const printedFails = { count: 0 }
if (process.argv.includes('--docs')) {
  const log = console.log.bind(console)
  console.log = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].startsWith('FAIL')) printedFails.count++
    log(...args)
  }
}

if (process.argv.includes('--docs') && !base) base = (await buildAndServe('apps/ui')).url

if (process.argv.includes('--docs') && process.argv.includes('--popups')) {
  const { runPopupsIn } = await import('./showcase-popups-check.ts')
  const popupsFailed = await runPopupsIn({
    base,
    only,
    frameworks: onlyFrameworks,
    browser: arg('browser', 'chromium'),
  })
  const popupsTotal = Math.max(popupsFailed, printedFails.count)
  console.log(popupsTotal ? `${popupsTotal} failed` : 'all passed')
  process.exit(popupsTotal ? 1 : 0)
}

if (process.argv.includes('--docs')) {
  const { runCompare, runDocs } = await import('./showcase-docs-check.ts')
  const docsBrowser = await chromium.launch()
  // `--compare`: the Compare pages (`/compare/<id>`) instead of the docs pages.
  const run = process.argv.includes('--compare') ? runCompare : runDocs
  const docsFailed = await run({ browser: docsBrowser, base, root: ROOT, only, shots })
  await docsBrowser.close()
  const docsTotal = Math.max(docsFailed, printedFails.count)
  console.log(docsTotal ? `${docsTotal} failed` : 'all passed')
  process.exit(docsTotal ? 1 : 0)
}

const changedRef = arg('changed', '')
const changedExamples = changedRef
  ? selectionSince(
      changedRef,
      [...components],
      frameworks.map(([framework]) => framework),
    )
  : undefined
if (changedRef) {
  console.log(
    `--changed ${changedRef}: ${
      changedExamples
        ? [...changedExamples].map(([framework, names]) => `${framework} ${names.size}`).join(', ')
        : 'every example'
    }`,
  )
}

const selected = frameworks.flatMap(([framework, extension]) =>
  onlyFrameworks.length && !onlyFrameworks.includes(framework)
    ? []
    : components
        .filter(
          (component) =>
            (!only.length || only.includes(component)) &&
            (!changedExamples || changedExamples.get(framework)?.has(component)) &&
            // Web has an example for some components only.
            (framework !== 'html' ||
              existsSync(
                resolve(ROOT, `apps/ui-examples/app/islands/html/${component}.${extension}`),
              )),
        )
        .map((component) => ({ framework, component })),
)
let failed = 0
if (!selected.length) {
  console.log('no example selected')
  console.log('all passed')
  process.exit(0)
}

// The showcase is a Hamur app: every example has a page of its own, `/<framework>/<Example>`,
// prerendered and hydrated. `--url` uses a build that already runs.
if (!process.argv.includes('--url')) {
  const served = await buildAndServe('apps/ui-showcase', true)
  base = served.url
  // A server render logs while the build prerenders the pages.
  const logged = served.output
    .split('\n')
    .filter((line) => BUILD_PROBLEM.test(line) && !HAMUR_RUNTIME_LINE.test(line))
  if (ssr && logged.length) {
    failed++
    console.log(`FAIL ssr build: server render logged: ${logged.slice(0, 3).join(' | ')}`)
  }
}

// `--jobs` (or SHOWCASE_JOBS): pages driven at once against the one server; the clocked examples and
// `serialComponents` run alone after them, in the same context.
const jobs = Math.max(
  1,
  Number(arg('jobs', process.env.SHOWCASE_JOBS ?? '')) ||
    Math.min(4, Math.floor(availableParallelism() / 2)),
)

// The Camera Capture examples get Chromium's own test picture, with no prompt.
const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
for (const viewport of [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'mobile', width: 390, height: 844 },
].filter(({ name }) => !onlyViewports.length || onlyViewports.includes(name))) {
  const context = await browser.newContext({ viewport, colorScheme: 'dark' })
  await context.addInitScript(markHost, INTERACTIVE)
  const checkOne = async ({ framework, component }: (typeof selected)[number]) => {
    const lines: string[] = []
    // Playwright's clock is the context's: a clocked page gets a context of its own.
    const own = clockedComponents.has(component)
      ? await browser.newContext({ viewport, colorScheme: 'dark' })
      : null
    await own?.addInitScript(markHost, INTERACTIVE)
    const page = await (own ?? context).newPage()
    if (own) await page.clock.install({ time: TIMER_CLOCK_START })
    const errors: string[] = []
    const warnings: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
      else if (m.type() === 'warning') warnings.push(m.text())
    })
    let ok = true
    try {
      await htmlScope.run(framework === 'html', async () => {
        await loaded(page, `${base}/${framework}/${component}`, ssr, errors, warnings)
        const result = await interactions[component](page)
        if (ssr) {
          const late = [...errors, ...warnings].filter((m) => HYDRATION_WARNING.test(m))
          if (late.length) throw new Error(`hydration: ${late.slice(0, 3).join(' | ')}`)
        }
        if (errors.length) throw new Error(`console errors: ${errors.slice(0, 3).join(' | ')}`)
        lines.push(
          `ok   ${ssr ? 'ssr ' : ''}${viewport.name} ${framework}/${component}: ${ssr ? 'hydrated, ' : ''}${result}`,
        )
      })
    } catch (e) {
      ok = false
      lines.push(
        `FAIL ${ssr ? 'ssr ' : ''}${viewport.name} ${framework}/${component}: ${(e as Error).message.split('\n')[0]}`,
      )
      for (const line of [...errors, ...warnings].slice(0, 5))
        lines.push(`     page: ${line.slice(0, 300)}`)
    }
    await (own ?? page).close()
    return { lines, ok }
  }
  const results: ({ lines: string[]; ok: boolean } | undefined)[] = selected.map(() => undefined)
  let printed = 0
  const flush = () => {
    for (let r = results[printed]; r; r = results[++printed]) {
      for (const line of r.lines) console.log(line)
      if (!r.ok) failed++
    }
  }
  const drive = async (indexes: number[], width: number) => {
    let next = 0
    await Promise.all(
      Array.from({ length: Math.min(width, indexes.length) }, async () => {
        while (next < indexes.length) {
          const index = indexes[next++]
          await yieldIfWanted()
          results[index] = await checkOne(selected[index])
          flush()
        }
      }),
    )
  }
  const alone = (component: string) =>
    clockedComponents.has(component) || serialComponents.has(component)
  const all = selected.map((_, index) => index)
  await drive(
    all.filter((index) => !alone(selected[index].component)),
    jobs,
  )
  await drive(
    all.filter((index) => alone(selected[index].component)),
    1,
  )
  await context.close()
}
await browser.close()
stopPreview()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
