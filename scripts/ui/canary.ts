/**
 * Canary check for the next-architecture adapters.
 *
 * For an adapter and a component it inserts a deliberate `throw` into the component's root part,
 * runs that component's tests in jsdom, and asserts that some of them fail because of the throw.
 * A component whose tests still pass is a coverage hole: the tests do not reach the code.
 * The file is always restored (also on a signal or an error).
 *
 *   bun scripts/ui/canary.ts <react-next|vue|svelte|angular|solid|web> <component>
 *   bun scripts/ui/canary.ts <adapter> --all
 *   bun scripts/ui/canary.ts --all
 *   bun scripts/ui/canary.ts --all --neutral      (vue, svelte, angular, solid and web: react-next has no neutral project)
 *   bun scripts/ui/canary.ts <vue|svelte|angular|solid> switch --neutral   (the neutral layer runs the upstream tests)
 *   bun scripts/ui/canary.ts solid smoke              (the BN-195 smoke tests, through the package's test setup)
 *   bun scripts/ui/canary.ts solid layer --neutral    (the BN-197 layer test, through the adapter's `mount`)
 *   bun scripts/ui/canary.ts web primitive            (the renderer's own tests, in Chromium: the web project is a browser project)
 *   bun scripts/ui/canary.ts web layer --neutral      (the BN-553 layer tests, through the web adapter's `mount`)
 *   bun scripts/ui/canary.ts <adapter> <component> --quick [--neutral]
 *   bun scripts/ui/canary.ts [adapter] --all [--neutral] --shard <i>/<n>   (1-based; every n-th target)
 *   bun scripts/ui/canary.ts --site [build-failure|overflow-390|solid-dev-error|test-count]
 *                                                  (BN-272: one break per bug class of the site checks, 2026-11-04;
 *                                                   `lib/site-canary.ts`; no id runs all four)
 *   bun scripts/ui/canary.ts --check                  (no test run: every target's file exists and its
 *                                                   `insertAfter` matches once, at a line end, in one declaration)
 *
 * A component of an adapter with no own test files but upstream tests in the neutral layer reports
 * `neutral-only` in the own mode and does not fail `--all`; `--all --neutral` is what canaries it.
 * A component with neither stays an `error`.
 *
 * `--shard <i>/<n>` runs the i-th of n disjoint slices of the `--all` target list (the i-th, (i+n)-th,
 * ... target, in the order `--all` runs them), in either mode and for one adapter or all. Run the n
 * shards on separate instances to keep each under a session's time limit; together they are the
 * whole list. Each shard prints its own table and exits on its own rows.
 *
 * A component whose adapter module only re-exports a `@hamur/ui-dom` subpath
 * (`unstable-carousel-controls`) reports `reexport-only`, naming the dom test that covers the code;
 * it does not fail `--all`. `load-only`: every test file the throw reached failed to load, so no
 * test ran into it (BN-654); listed apart from `caught`, and it does not fail `--all` either.
 *
 * `--quick` (BN-349, what `bun scripts/ui/verify.ts --tier change` runs when a routing file changed):
 * only the root part's test file (`quickFile`: `<Name>Root.test.*`, else `<Name>.test.*` or
 * `<id>.test.ts`, else the component's first test file), and a 120 s cap. It
 * fails as the full mode does: a HOLE (no test failed with the canary message) exits 1. `--all`
 * always runs the full mode.
 *
 * A Solid component without an entry in `TARGETS.solid` is found in `packages/ui-solid/src/<id>/`:
 * the throw goes into its root part's function (`SwitchRoot`), or at the top of `index.ts`.
 *
 * The run holds one browser slot of `scripts/ui/lib/lock.ts` while it runs, at the `lane` priority, and
 * gives it to a higher one between two components (BN-365).
 */
import { packageDir } from './lib/layout'
import { withTypescript6 } from './lib/sources'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { acquire, priorityOf, yieldIfWanted } from './lib/lock'
import { primitiveComponents } from './lib/primitive-components'
import { SITE_TARGETS, checkSiteTargets } from './lib/site-canary'

const ROOT = resolve(import.meta.dirname, '../..')
process.env.NODE_OPTIONS = withTypescript6()
const MARKER = 'CANARY_DELIBERATE_THROW'
const THROW = `if (globalThis) throw new Error('${MARKER}')`

/**
 * One canary at a time per source file (BN-656): two canaries on a file (`date-picker` and
 * `date-range-picker` share one) patch and restore it under each other, so one runs on the source
 * the other already restored, or leaves the throw in the tree. A lock whose process is gone is taken over.
 */
export function lockFile(
  path: string,
  { dir = join(ROOT, 'node_modules/.cache/canary-locks'), timeoutMs = 1_800_000 } = {},
): () => void {
  mkdirSync(dir, { recursive: true })
  const lock = join(dir, relative(ROOT, path).replace(/\W+/g, '_'))
  const deadline = Date.now() + timeoutMs
  for (;;) {
    try {
      mkdirSync(lock)
      writeFileSync(join(lock, 'pid'), String(process.pid))
      return () => rmSync(lock, { recursive: true, force: true })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
    let gone = false
    try {
      const owner = Number(readFileSync(join(lock, 'pid'), 'utf8'))
      process.kill(owner, 0)
    } catch (error) {
      // No pid file yet is the owner between `mkdir` and its write, unless the lock is old.
      gone =
        (error as NodeJS.ErrnoException).code === 'ESRCH' ||
        ((error as NodeJS.ErrnoException).code === 'ENOENT' &&
          Date.now() - statSync(lock).mtimeMs > 10_000)
    }
    if (gone) rmSync(lock, { recursive: true, force: true })
    else if (Date.now() > deadline) {
      throw new Error(`canary: ${path} stayed locked by another canary for ${timeoutMs / 1000} s`)
    } else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200)
  }
}

type Adapter = 'react-next' | 'vue' | 'svelte' | 'angular' | 'solid' | 'web'
const ADAPTERS: Adapter[] = ['react-next', 'vue', 'svelte', 'angular', 'solid', 'web']
/** react-next has no `neutral-react-next` Vitest project: its upstream tests run natively. */
const NEUTRAL_ADAPTERS = ADAPTERS.filter((adapter) => adapter !== 'react-next')

/** The adapters a run covers: the one named, else every adapter that has the mode. */
export function canaryAdapters(adapter: string | undefined, neutral: boolean): Adapter[] {
  return adapter ? [adapter as Adapter] : neutral ? NEUTRAL_ADAPTERS : ADAPTERS
}

interface Target {
  /** Root part file, relative to the repository root. */
  file: string
  /** Where the throw goes: just after the match of this expression (or at the top of the file). */
  insertAfter: RegExp | 'top'
  /** A harness target canaries one mode only: its own tests (`own`) or the neutral layer's. */
  mode?: 'own' | 'neutral'
  /** Test file filters for the own project, in place of the ones `TEST_FILES` selects. */
  tests?: string[]
}

const PICKER_TESTS = [
  'packages/ui-angular/test/datePicker.test.ts',
  'packages/ui-angular/test/month-year-picker.test.ts',
  'packages/ui-angular/test/picker-idioms.test.ts',
]
const ANGULAR_INJECT_PART = /export function injectPart\([\s\S]*?\): PartRef \{\n/
const ANGULAR_PRIMITIVE_ROOT: Target = {
  file: 'packages/ui-angular/src/internals/primitive.ts',
  insertAfter: ANGULAR_INJECT_PART,
}
const VUE_PARTS_ROOT_SETUP = /setup\(props: Props, \{ attrs, slots, expose \}\) \{\n/
const VUE_PRIMITIVE_ROOT: Target = {
  file: 'packages/ui-vue/src/primitive.ts',
  insertAfter: VUE_PARTS_ROOT_SETUP,
}
const VUE_SEGMENT_FIELD_ROOT: Target = {
  file: 'packages/ui-vue/src/segment-field.ts',
  insertAfter: /setup\(instance, props, attrs, expose\) \{\n/,
  tests: [
    'packages/ui-vue/test/segment-field-idioms.test.ts',
    'packages/ui-vue/test/dateField.test.ts',
  ],
}
const VUE_CALENDAR_ROOT: Target = {
  file: 'packages/ui-vue/src/calendar-primitive.ts',
  insertAfter: /setup\(instance, props, attrs, expose\) \{\n/,
  tests: ['packages/ui-vue/test/calendar-idioms.test.ts', 'packages/ui-vue/test/calendar.test.ts'],
}
const VUE_PICKER_ROOT: Target = {
  file: 'packages/ui-vue/src/picker-primitive.ts',
  insertAfter: /setup\(instance, props\) \{\n/,
  tests: ['packages/ui-vue/test/picker-idioms.test.ts', 'packages/ui-vue/test/datePicker.test.ts'],
}
const VUE_POPUP_TRIGGER_SETUP =
  /name: `\$\{component\}Trigger`,[\s\S]*?setup\(props: UsePartProps, \{ attrs, slots \}\) \{\n/
const DOM_POPOVER_RUNTIME = /export function createPopoverRuntime\([^)]*\) \{\n/
/** Quick runs of the Svelte pickers: `date-picker.svelte.test.ts` renders only a DatePicker (BN-653). */
const SVELTE_PICKER_TESTS = ['packages/ui-svelte/test/picker-idioms.svelte.test.ts']
const SVELTE_SCRIPT = /<script lang="ts"[^>]*>\n/
/** Every root of a component of `PRIMITIVE_COMPONENTS` renders through `usePrimitive`: a render-time throw (BN-654). */
const REACT_PRIMITIVE_ROOT: Target = {
  file: 'packages/ui-react/src/internals/primitive.tsx',
  insertAfter: /export function usePrimitive<P extends Primitive>\([\s\S]*?\): Instance<P> \{\n/,
}
const react = (file: string, name: string): Target => ({
  file,
  // The first `) {` (optionally with a return type) at a line end after the component's name.
  insertAfter: new RegExp(`function ${name}\\b[\\s\\S]*?\\)(?:: [^\\n{]*)? \\{\\n`),
})
const vueSetup = (file: string, name: string): Target => ({
  file,
  insertAfter: new RegExp(`name: '${name}',[\\s\\S]*?setup\\((?:[^)]|\\n)*?\\) \\{\\n`),
})

/** Test file base names (Vue and Svelte) that belong to each component. */
const TEST_FILES: Record<string, RegExp> = {
  switch: /^(Switch|switch\.)/,
  field: /^(Field(?!set)|field\.)/,
  fieldset: /^(Fieldset|fieldset\.)/,
  form: /^(Form|form\.)/,
  dialog: /^(Dialog|dialog\.)/,
  'alert-dialog': /^(AlertDialog|alert-dialog\.)/,
  popover: /^(Popover|popover\.)/,
  tooltip: /^(Tooltip|tooltip\.)/,
  menu: /^(Menu|menu\.)/,
  'menu-filter': /^(MenuFilter|menu-filter\.)/,
  'context-menu': /^(ContextMenu|context-menu\.)/,
  menubar: /^(Menubar|menubar\.)/,
  separator: /^(Separator|separator\.)/,
  button: /^(Button|button\.)/,
  input: /^(Input|input\.)/,
  toggle: /^(Toggle|toggle\.)/,
  checkbox: /^(Checkbox(?!Group)|checkbox\.)/,
  'checkbox-group': /^(CheckboxGroup|checkbox-group\.)/,
  radio: /^(Radio(?!Group)|radio\.)/,
  'radio-group': /^(RadioGroup|radio-group\.)/,
  'toggle-group': /^(ToggleGroup|toggle-group\.)/,
  'number-field': /^(NumberField|number-field\.)/,
  slider: /^(Slider|slider\.)/,
  'otp-field': /^(OTPField|otp-field\.)/,
  toolbar: /^(Toolbar|toolbar\.)/,
  tabs: /^(Tabs|tabs\.)/,
  accordion: /^(Accordion|accordion\.)/,
  'scroll-area': /^(ScrollArea|scroll-area\.)/,
  'preview-card': /^(PreviewCard|preview-card\.)/,
  drawer: /^(Drawer|drawer\.)/,
  toast: /^(Toast|toast\.)/,
  'navigation-menu': /^(NavigationMenu|navigation-menu\.)/,
  select: /^(Select|select\.)/,
  combobox: /^(Combobox|combobox\.)/,
  autocomplete: /^(Autocomplete|autocomplete\.)/,
  listbox: /^(Listbox|listbox\.)/,
  calendar: /^(Calendar|calendar\.)/,
  'date-field': /^(DateField|dateField\.|date-field\.)/,
  'time-field': /^(TimeField|dateField\.|date-field\.)/,
  'date-time-field': /^(DateTimeField|dateField\.|date-field\.)/,
  'duration-field': /^(DurationField|durationField\.|duration-field\.)/,
  'date-picker': /^(DatePicker|datePicker\.|date-picker\.)/,
  'date-range-picker': /^(DateRangePicker|datePicker\.|date-picker\.|date-range-picker\.)/,
  pagination: /^(Pagination|pagination\.)/,
  rating: /^(Rating(?!Display)|rating\.)/,
  'rating-display': /^(RatingDisplay|rating-display\.)/,
  'file-upload': /^(FileUpload|file-upload\.)/,
  'color-picker': /^(ColorPicker|color-picker\.)/,
  'color-swatch': /^(ColorSwatch(?!Picker)|color-swatch\.)/,
  'color-swatch-picker': /^(ColorSwatchPicker|color-swatch-picker\.)/,
  tree: /^(Tree(?!Select)|tree\.)/,
  'tree-select': /^(TreeSelect|tree-select\.)/,
  carousel: /^(Carousel|carousel\.)/,
  'grid-list': /^(GridList|grid-list\.)/,
  'emoji-picker': /^(EmojiPicker|emoji-picker\.)/,
  splitter: /^(Splitter|splitter\.)/,
  'data-table': /^(DataTable|data-table\.)/,
  treegrid: /^(Treegrid|treegrid\.)/,
  stepper: /^(Stepper|stepper\.)/,
  breadcrumb: /^(Breadcrumb|breadcrumb\.)/,
  'password-input': /^(PasswordInput|password-input\.)/,
  'tags-input': /^(TagsInput|tags-input\.)/,
  'tag-group': /^(TagGroup|tag-group\.)/,
  tour: /^(Tour|tour\.)/,
  editable: /^(Editable|editable\.)/,
  'search-field': /^(SearchField|search-field\.)/,
  cascader: /^(Cascader|cascader\.)/,
  'image-cropper': /^(ImageCropper|image-cropper\.)/,
  'signature-pad': /^(SignaturePad|signaturePad\.)/,
  'voice-recorder': /^(VoiceRecorder|voice-recorder\.)/,
  composite: /^(Composite|composite\.)/,
  'focus-trap': /^(FocusTrap|focusTrap\.)/,
  'meter-group': /^(MeterGroup|meter-group\.)/,
  'progress-group': /^(ProgressGroup|progress-group\.)/,
  'angle-slider': /^(AngleSlider|angle-slider\.)/,
  clipboard: /^(Clipboard|clipboard\.)/,
  virtualizer: /^(Virtualizer|virtualizer\.)/,
  'qr-code': /^(QrCode|qr-code\.)/,
  'agent-avatar': /^(AgentAvatar|agent-avatar\.)/,
  timer: /^(Timer|timer\.)/,
  'floating-panel': /^(FloatingPanel|floating-panel\.)/,
  marquee: /^(Marquee|marquee\.)/,
  scheduler: /^(Scheduler|scheduler\.)/,
  'segment-group': /^(SegmentGroup|segment-group\.)/,
  'media-player': /^(MediaPlayer|media-player\.)/,
  'mention-input': /^(MentionInput|mention-input\.)/,
  'token-field': /^(TokenField|token-field[.-])/,
  'transfer-list': /^(TransferList|transfer-list\.|list-reorder\.)/,
  'masked-input': /^(MaskedInput|masked-input\.)/,
  'payment-card': /^(PaymentCard|payment-card\.)/,
  'currency-input': /^(CurrencyInput|currency-input\.)/,
  'month-calendar': /^(MonthCalendar|month-calendar\.|calendar\.)/,
  'month-range-calendar': /^(MonthRangeCalendar|month-range-calendar\.|calendar\.)/,
  'year-calendar': /^(YearCalendar|year-calendar\.|calendar\.)/,
  'year-range-calendar': /^(YearRangeCalendar|year-range-calendar\.|calendar\.)/,
  'month-field': /^(MonthField|month-field\.|dateField\.|date-field[.-])/,
  'year-field': /^(YearField|year-field\.|dateField\.|date-field[.-])/,
  'month-picker': /^(MonthPicker|month-picker\.|datePicker\.|date-picker\.|picker-idioms\.)/,
  'month-range-picker':
    /^(MonthRangePicker|month-range-picker\.|datePicker\.|date-picker\.|picker-idioms\.)/,
  'year-picker': /^(YearPicker|year-picker\.|datePicker\.|date-picker\.|picker-idioms\.)/,
  'year-range-picker':
    /^(YearRangePicker|year-range-picker\.|datePicker\.|date-picker\.|picker-idioms\.)/,
  'textarea-autosize': /^(TextareaAutosize|textarea-autosize\.)/,
  'week-calendar': /^(WeekCalendar|weekCalendar\.|week-calendar\.)/,
  'week-picker': /^(WeekPicker|weekPicker\.|week-picker\.)/,
  'time-picker':
    /^(TimePicker|timePicker\.|time-picker\.|datePicker\.|date-picker\.|picker-idioms\.)/,
  'time-range-picker':
    /^(TimeRangePicker|time-range-picker\.|timePicker\.|time-picker\.|datePicker\.|date-picker\.)/,
  'sortable-list': /^(SortableList|sortable-list\.)/,
  sidebar: /^(Sidebar|sidebar\.)/,
  lightbox: /^(Lightbox|lightbox\.)/,
  'calendar-heatmap': /^(CalendarHeatmap|calendar-heatmap\.)/,
  'availability-grid': /^(AvailabilityGrid|availability-grid\.)/,
  'prompt-input': /^(PromptInput|prompt-input\.)/,
  'image-compare': /^(ImageCompare|image-compare\.)/,
  'phone-input': /^(PhoneInput|phone-input\.)/,
  'bottom-navigation': /^(BottomNavigation|bottom-navigation\.)/,
  'announcement-banner': /^(AnnouncementBanner|announcement-banner[.-])/,
  'swipe-actions': /^(SwipeActions|swipe-actions\.)/,
  'animated-image': /^(AnimatedImage|animated-image\.)/,
  'drill-down-menu': /^(DrillDownMenu|drill-down-menu\.)/,
  'section-nav': /^(SectionNav|section-nav\.)/,
  log: /^(Log|log\.)/,
  'message-thread': /^(MessageThread|message-thread\.)/,
  'link-card': /^(LinkCard|link-card\.)/,
  'wheel-picker': /^(WheelPicker|wheel-picker\.)/,
  'save-bar': /^(SaveBar|save-bar\.)/,
  'inline-completion': /^(InlineCompletion|inline-completion\.)/,
  'reasoning-disclosure': /^(ReasoningDisclosure|reasoning-disclosure\.)/,
  'list-detail': /^(ListDetail|list-detail\.)/,
  'json-tree-view': /^(JsonTreeView|json-tree-view\.)/,
  'infinite-scroll': /^(InfiniteScroll|infinite-scroll\.)/,
  'overflow-list': /^(OverflowList|overflow-list\.)/,
  'visually-hidden': /^(VisuallyHidden|visually-hidden\.)/,
  'skip-nav-link': /^(SkipNavLink|skip-nav-link\.)/,
  sticky: /^(Sticky|sticky\.)/,
  header: /^(Header|header\.)/,
  'loading-overlay': /^(LoadingOverlay|loading-overlay\.)/,
  'alphabet-index': /^(AlphabetIndex|alphabet-index\.)/,
  repeater: /^(Repeater|repeater\.)/,
  'search-highlight': /^(SearchHighlight|search-highlight\.)/,
  'rolling-number': /^(RollingNumber|rolling-number\.)/,
  'camera-capture': /^(CameraCapture|camera-capture\.)/,
  stories: /^(Stories|stories\.)/,
  'zoomable-view': /^(ZoomableView|zoomable-view[.-])/,
  'table-of-contents': /^(TableOfContents|table-of-contents\.)/,
  'live-announcer': /^(LiveAnnouncer|live-announcer\.)/,
  hotkeys: /^(Hotkeys|hotkeys\.)/,
  presence: /^(Presence|presence\.)/,
  citation: /^(Citation|citation\.)/,
  popconfirm: /^(Popconfirm|popconfirm\.)/,
  'truncated-text': /^(TruncatedText|truncated-text\.)/,
  spotlight: /^(Spotlight|spotlight\.)/,
  // The adapters' own RangeCalendar tests live in calendar.test.ts beside Calendar's.
  'range-calendar': /^(RangeCalendar|range-calendar\.|calendar\.test\.)/,
  avatar: /^(Avatar|avatar\.)/,
  progress: /^(Progress(?!Group)|progress\.)/,
  meter: /^(Meter(?!Group)|meter\.)/,
  collapsible: /^(Collapsible|collapsible\.)/,
  'csp-provider': /^(CSPProvider|csp-provider\.)/,
  'use-render': /^(useRender|use-render\.)/,
  'unstable-use-media-query': /^(useMediaQuery|unstable-use-media-query\.)/,
  'color-mode': /^(useColorMode|color-mode\.)/,
  'unstable-tanstack-table': /^(unstable-tanstack-table\.)/,
  'direction-provider': /^(DirectionProvider|direction-provider\.)/,
}

/**
 * The directory under `src/` whose tests a component runs, when it is not the component's name.
 * The Menu filter parts are tested by the Menu files (`src/menu/filter-*`, `src/menu/list`, ...).
 */
const TEST_COMPONENT: Record<string, string> = {
  'menu-filter': 'menu',
  // The layer's own tests only (`packages/ui-solid/test/neutral/`), no upstream file.
  layer: '',
}

const TARGETS: Record<Adapter, Record<string, Target>> = {
  angular: {
    switch: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    presence: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    field: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/field-idioms.test.ts'],
    },
    fieldset: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/field-idioms.test.ts'],
    },
    form: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/field-idioms.test.ts'],
    },
    dialog: {
      file: 'packages/ui-angular/src/dialog/parts/index.ts',
      insertAfter: /export class DialogRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    popover: {
      file: 'packages/ui-angular/src/popover/parts/index.ts',
      insertAfter: /export class PopoverRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    citation: {
      file: 'packages/ui-angular/src/citation/parts/index.ts',
      insertAfter: /export class CitationRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    'truncated-text': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    popconfirm: {
      file: 'packages/ui-angular/src/popconfirm/parts/index.ts',
      insertAfter: /export class PopconfirmRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    tooltip: {
      file: 'packages/ui-angular/src/tooltip/parts/index.ts',
      insertAfter: /export class TooltipRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    'context-menu': {
      file: 'packages/ui-angular/src/context-menu/parts/index.ts',
      insertAfter: /export class ContextMenuTrigger\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    menubar: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    separator: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    button: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    input: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    toggle: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    radio: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/radio-idioms.test.ts'],
    },
    checkbox: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'checkbox-group': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'radio-group': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'toggle-group': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    listbox: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/listbox-idioms.test.ts'],
    },
    pagination: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/pagination-idioms.test.ts'],
    },
    rating: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'rating-display': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'file-upload': ANGULAR_PRIMITIVE_ROOT,
    'color-picker': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'color-swatch': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'color-swatch-picker': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    tree: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/tree-idioms.test.ts'],
    },
    'tree-select': {
      file: 'packages/ui-angular/src/tree-select/treeSelectParts.ts',
      insertAfter: /export function injectTreeSelectRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: ['packages/ui-angular/test/tree-select-idioms.test.ts'],
    },
    carousel: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/carousel-idioms.test.ts'],
    },
    'grid-list': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/grid-list-idioms.test.ts'],
    },
    'data-table': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/data-table-idioms.test.ts'],
    },
    stepper: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/stepper-idioms.test.ts'],
    },
    'tags-input': ANGULAR_PRIMITIVE_ROOT,
    'tag-group': ANGULAR_PRIMITIVE_ROOT,
    editable: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/editable-idioms.test.ts'],
    },
    splitter: ANGULAR_PRIMITIVE_ROOT,
    sticky: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    header: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'search-highlight': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'rolling-number': ANGULAR_PRIMITIVE_ROOT,
    'camera-capture': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    stories: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'announcement-banner': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'loading-overlay': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'alphabet-index': ANGULAR_PRIMITIVE_ROOT,
    repeater: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'animated-image': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'zoomable-view': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'table-of-contents': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'bottom-navigation': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'drill-down-menu': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'section-nav': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    log: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'message-thread': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'link-card': ANGULAR_PRIMITIVE_ROOT,
    'wheel-picker': ANGULAR_PRIMITIVE_ROOT,
    'save-bar': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'inline-completion': ANGULAR_PRIMITIVE_ROOT,
    'reasoning-disclosure': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'swipe-actions': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'list-detail': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    breadcrumb: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/breadcrumb-idioms.test.ts'],
    },
    'password-input': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    tour: {
      file: 'packages/ui-angular/src/tour/parts/index.ts',
      insertAfter: /export class TourRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    spotlight: {
      file: 'packages/ui-angular/src/spotlight/parts/index.ts',
      insertAfter: /export class SpotlightRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
      tests: ['packages/ui-angular/test/spotlight-idioms.test.ts'],
    },
    'search-field': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    cascader: {
      file: 'packages/ui-angular/src/cascader/cascaderParts.ts',
      insertAfter: /export function injectCascaderRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: ['packages/ui-angular/test/cascader-idioms.test.ts'],
    },
    'image-cropper': ANGULAR_PRIMITIVE_ROOT,
    'voice-recorder': ANGULAR_PRIMITIVE_ROOT,
    'availability-grid': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'signature-pad': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    composite: ANGULAR_PRIMITIVE_ROOT,
    'focus-trap': ANGULAR_PRIMITIVE_ROOT,
    virtualizer: ANGULAR_PRIMITIVE_ROOT,
    'meter-group': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'progress-group': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'angle-slider': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    clipboard: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'qr-code': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'agent-avatar': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    timer: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/timer-idioms.test.ts'],
    },
    'floating-panel': ANGULAR_PRIMITIVE_ROOT,
    marquee: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/marquee-idioms.test.ts'],
    },
    scheduler: {
      file: 'packages/ui-angular/src/scheduler/schedulerParts.ts',
      insertAfter: /export function injectSchedulerRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: ['packages/ui-angular/test/scheduler-idioms.test.ts'],
    },
    'segment-group': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/segment-group-idioms.test.ts'],
    },
    'media-player': {
      file: 'packages/ui-angular/src/media-player/mediaPlayerParts.ts',
      insertAfter: /export function injectMediaPlayerRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: ['packages/ui-angular/test/media-player-idioms.test.ts'],
    },
    'mention-input': {
      file: 'packages/ui-angular/src/mention-input/parts/index.ts',
      insertAfter: /export class MentionInputRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    'token-field': {
      file: 'packages/ui-angular/src/token-field/parts/index.ts',
      insertAfter: /export class TokenFieldRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
      tests: ['packages/ui-angular/test/token-field-idioms.test.ts'],
    },
    'transfer-list': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/transfer-list-idioms.test.ts'],
    },
    'sortable-list': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/sortable-list-idioms.test.ts'],
    },
    'json-tree-view': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/json-tree-view-idioms.test.ts'],
    },
    'infinite-scroll': ANGULAR_PRIMITIVE_ROOT,
    'overflow-list': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/overflow-list-idioms.test.ts'],
    },
    'visually-hidden': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'payment-card': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'masked-input': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'currency-input': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'textarea-autosize': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'week-calendar': {
      file: 'packages/ui-angular/src/week-calendar/weekCalendarParts.ts',
      insertAfter: /export function injectWeekCalendarRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: [
        'packages/ui-angular/test/week-calendar.test.ts',
        'packages/ui-angular/test/week-idioms.test.ts',
      ],
    },
    'week-picker': {
      file: 'packages/ui-angular/src/week-picker/weekPickerParts.ts',
      insertAfter: /export function injectWeekPickerRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: [
        'packages/ui-angular/test/week-picker.test.ts',
        'packages/ui-angular/test/week-idioms.test.ts',
      ],
    },
    // The six calendars are the generic renderer's parts, with one test file for all six.
    calendar: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/calendar.test.ts',
        'packages/ui-angular/test/calendar-idioms.test.ts',
      ],
    },
    'range-calendar': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/calendar.test.ts',
        'packages/ui-angular/test/calendar-idioms.test.ts',
      ],
    },
    'month-calendar': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/calendar.test.ts',
        'packages/ui-angular/test/calendar-idioms.test.ts',
      ],
    },
    'month-range-calendar': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/calendar.test.ts',
        'packages/ui-angular/test/calendar-idioms.test.ts',
      ],
    },
    'year-calendar': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/calendar.test.ts',
        'packages/ui-angular/test/calendar-idioms.test.ts',
      ],
    },
    'year-range-calendar': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/calendar.test.ts',
        'packages/ui-angular/test/calendar-idioms.test.ts',
      ],
    },
    'date-field': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/dateField.test.ts',
        'packages/ui-angular/test/date-field-idioms.test.ts',
      ],
    },
    'duration-field': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/duration-field.test.ts'],
    },
    'date-time-field': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/dateField.test.ts',
        'packages/ui-angular/test/date-field-idioms.test.ts',
      ],
    },
    'time-field': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/dateField.test.ts',
        'packages/ui-angular/test/date-field-idioms.test.ts',
      ],
    },
    'date-picker': {
      file: 'packages/ui-angular/src/date-picker/pickerParts.ts',
      insertAfter: /export function injectPickerRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: PICKER_TESTS,
    },
    'date-range-picker': {
      file: 'packages/ui-angular/src/date-picker/pickerParts.ts',
      insertAfter: /export function injectPickerRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: PICKER_TESTS,
    },
    'month-picker': {
      file: 'packages/ui-angular/src/date-picker/pickerParts.ts',
      insertAfter: /export function injectPickerRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: PICKER_TESTS,
    },
    'month-range-picker': {
      file: 'packages/ui-angular/src/date-picker/pickerParts.ts',
      insertAfter: /export function injectPickerRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: PICKER_TESTS,
    },
    'year-picker': {
      file: 'packages/ui-angular/src/date-picker/pickerParts.ts',
      insertAfter: /export function injectPickerRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: PICKER_TESTS,
    },
    'year-range-picker': {
      file: 'packages/ui-angular/src/date-picker/pickerParts.ts',
      insertAfter: /export function injectPickerRoot\([\s\S]*?\): PartHooks \{\n/,
      tests: PICKER_TESTS,
    },
    'month-field': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/month-year-picker.test.ts',
        'packages/ui-angular/test/date-field-idioms.test.ts',
      ],
    },
    'year-field': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: [
        'packages/ui-angular/test/month-year-picker.test.ts',
        'packages/ui-angular/test/date-field-idioms.test.ts',
      ],
    },
    'otp-field': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/otp-field-idioms.test.ts'],
    },
    toolbar: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    tabs: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    accordion: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'scroll-area': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'preview-card': {
      file: 'packages/ui-angular/src/preview-card/parts/index.ts',
      insertAfter: /export class PreviewCardRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    drawer: {
      file: 'packages/ui-angular/src/drawer/parts/index.ts',
      insertAfter: /export class DrawerRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    toast: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/toast-idioms.test.ts'],
    },
    'navigation-menu': {
      file: 'packages/ui-angular/src/navigation-menu/parts/index.ts',
      insertAfter: /export class NavigationMenuRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    select: {
      file: 'packages/ui-angular/src/select/parts/index.ts',
      insertAfter: /export class SelectRoot\b[\s\S]*?\n  ngOnInit\(\) {\n/,
    },
    combobox: {
      file: 'packages/ui-angular/src/combobox/parts/index.ts',
      insertAfter: /export class ComboboxRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    autocomplete: {
      file: 'packages/ui-angular/src/autocomplete/parts/index.ts',
      insertAfter: /export class AutocompleteRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    slider: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'number-field': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
      tests: ['packages/ui-angular/test/number-field-idioms.test.ts'],
    },
    'direction-provider': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'csp-provider': {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    // A function: directives call it from their constructors.
    'use-render': {
      file: 'packages/ui-angular/src/use-render/useRender.ts',
      insertAfter:
        /export function useRender<[\s\S]*?\n\): UseRenderReturnValue<RenderedElementType> \{\n/,
    },
    'color-mode': {
      file: 'packages/ui-angular/src/color-mode/useColorMode.ts',
      insertAfter: /export function useColorMode\([\s\S]*?\): UseColorModeReturnValue \{\n/,
    },
    'unstable-use-media-query': {
      file: 'packages/ui-angular/src/unstable-use-media-query/useMediaQuery.ts',
      insertAfter: /export function useMediaQuery\([\s\S]*?\): Signal<boolean> \{\n/,
    },
    avatar: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    progress: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    meter: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    collapsible: {
      file: 'packages/ui-angular/src/internals/primitive.ts',
      insertAfter: ANGULAR_INJECT_PART,
    },
    'alert-dialog': {
      file: 'packages/ui-angular/src/alert-dialog/parts/index.ts',
      insertAfter: /export class AlertDialogRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    menu: {
      file: 'packages/ui-angular/src/menu/parts/index.ts',
      insertAfter: /export class MenuRoot\b[\s\S]*?\n  ngOnInit\(\) \{\n/,
    },
    'menu-filter': {
      file: 'packages/ui-angular/src/menu/MenuFilterProvider.ts',
      insertAfter:
        /export class MenuFilterProvider\b[\s\S]*?\n  get options\(\): MenuFilterOptions \{\n/,
    },
  },
  'react-next': {
    switch: react('packages/ui-react/src/switch/root/SwitchRoot.tsx', 'SwitchRoot'),
    field: react('packages/ui-react/src/field/root/FieldRoot.tsx', 'FieldRoot'),
    fieldset: react('packages/ui-react/src/fieldset/root/FieldsetRoot.tsx', 'FieldsetRoot'),
    form: react('packages/ui-react/src/form/Form.tsx', 'Form'),
    dialog: react('packages/ui-react/src/dialog/root/DialogRoot.tsx', 'DialogRoot'),
    menu: react('packages/ui-react/src/menu/root/MenuRoot.tsx', 'MenuRoot'),
    'menu-filter': react(
      'packages/ui-react/src/menu/filter-provider/MenuFilterProvider.tsx',
      'MenuFilterProvider',
    ),
    'alert-dialog': react(
      'packages/ui-react/src/alert-dialog/root/AlertDialogRoot.tsx',
      'AlertDialogRoot',
    ),
    popover: react('packages/ui-react/src/popover/root/PopoverRoot.tsx', 'PopoverRoot'),
    tooltip: react('packages/ui-react/src/tooltip/root/TooltipRoot.tsx', 'TooltipRoot'),
    menubar: react('packages/ui-react/src/menubar/Menubar.tsx', 'Menubar'),
    progress: react('packages/ui-react/src/progress/root/ProgressRoot.tsx', 'ProgressRoot'),
    meter: react('packages/ui-react/src/meter/root/MeterRoot.tsx', 'MeterRoot'),
    collapsible: react(
      'packages/ui-react/src/collapsible/root/CollapsibleRoot.tsx',
      'CollapsibleRoot',
    ),
    checkbox: react('packages/ui-react/src/checkbox/root/CheckboxRoot.tsx', 'CheckboxRoot'),
    'checkbox-group': react(
      'packages/ui-react/src/checkbox-group/CheckboxGroup.tsx',
      'CheckboxGroup',
    ),
    radio: react('packages/ui-react/src/radio/root/RadioRoot.tsx', 'RadioRoot'),
    'radio-group': react('packages/ui-react/src/radio-group/RadioGroup.tsx', 'RadioGroup'),
    'toggle-group': react('packages/ui-react/src/toggle-group/ToggleGroup.tsx', 'ToggleGroup'),
    listbox: react('packages/ui-react/src/listbox/root/ListboxRoot.tsx', 'ListboxRoot'),
    calendar: react('packages/ui-react/src/internals/calendar/calendar.tsx', 'CalendarRoot'),
    'range-calendar': react(
      'packages/ui-react/src/internals/calendar/calendar.tsx',
      'CalendarRoot',
    ),
    'date-field': react(
      'packages/ui-react/src/internals/segment-field/segmentField.tsx',
      'SegmentFieldRoot',
    ),
    'date-time-field': react(
      'packages/ui-react/src/internals/segment-field/segmentField.tsx',
      'SegmentFieldRoot',
    ),
    'duration-field': react(
      'packages/ui-react/src/internals/segment-field/segmentField.tsx',
      'SegmentFieldRoot',
    ),
    'time-field': react(
      'packages/ui-react/src/internals/segment-field/segmentField.tsx',
      'SegmentFieldRoot',
    ),
    'date-picker': react('packages/ui-react/src/internals/picker/picker.tsx', 'PickerRoot'),
    'date-range-picker': react('packages/ui-react/src/internals/picker/picker.tsx', 'PickerRoot'),
    'month-calendar': react(
      'packages/ui-react/src/internals/calendar/calendar.tsx',
      'CalendarRoot',
    ),
    'month-range-calendar': react(
      'packages/ui-react/src/internals/calendar/calendar.tsx',
      'CalendarRoot',
    ),
    'year-calendar': react('packages/ui-react/src/internals/calendar/calendar.tsx', 'CalendarRoot'),
    'year-range-calendar': react(
      'packages/ui-react/src/internals/calendar/calendar.tsx',
      'CalendarRoot',
    ),
    'month-field': react(
      'packages/ui-react/src/month-field/root/MonthFieldRoot.tsx',
      'MonthFieldRoot',
    ),
    'year-field': react('packages/ui-react/src/year-field/root/YearFieldRoot.tsx', 'YearFieldRoot'),
    'month-picker': react(
      'packages/ui-react/src/month-picker/root/MonthPickerRoot.tsx',
      'MonthPickerRoot',
    ),
    'month-range-picker': react(
      'packages/ui-react/src/month-range-picker/root/MonthRangePickerRoot.tsx',
      'MonthRangePickerRoot',
    ),
    'year-picker': react(
      'packages/ui-react/src/year-picker/root/YearPickerRoot.tsx',
      'YearPickerRoot',
    ),
    'year-range-picker': react(
      'packages/ui-react/src/year-range-picker/root/YearRangePickerRoot.tsx',
      'YearRangePickerRoot',
    ),
    'number-field': react(
      'packages/ui-react/src/number-field/root/NumberFieldRoot.tsx',
      'NumberFieldRoot',
    ),
    slider: react('packages/ui-react/src/slider/root/SliderRoot.tsx', 'SliderRoot'),
    'otp-field': react('packages/ui-react/src/otp-field/root/OTPFieldRoot.tsx', 'OTPFieldRoot'),
    toolbar: react('packages/ui-react/src/toolbar/root/ToolbarRoot.tsx', 'ToolbarRoot'),
    tabs: react('packages/ui-react/src/tabs/root/TabsRoot.tsx', 'TabsRoot'),
    accordion: react('packages/ui-react/src/accordion/root/AccordionRoot.tsx', 'AccordionRoot'),
    'scroll-area': react(
      'packages/ui-react/src/scroll-area/root/ScrollAreaRoot.tsx',
      'ScrollAreaRoot',
    ),
    'preview-card': react(
      'packages/ui-react/src/preview-card/root/PreviewCardRoot.tsx',
      'PreviewCardRoot',
    ),
    drawer: react('packages/ui-react/src/drawer/root/DrawerRoot.tsx', 'DrawerRoot'),
    toast: react('packages/ui-react/src/toast/ToastProvider.tsx', 'ToastProvider'),
    'navigation-menu': react(
      'packages/ui-react/src/navigation-menu/root/NavigationMenuRoot.tsx',
      'NavigationMenuRoot',
    ),
    select: react('packages/ui-react/src/select/root/SelectRoot.tsx', 'SelectRoot'),
    combobox: react('packages/ui-react/src/combobox/root/ComboboxRoot.tsx', 'ComboboxRoot'),
    autocomplete: react(
      'packages/ui-react/src/autocomplete/root/AutocompleteRoot.tsx',
      'AutocompleteRoot',
    ),
    'direction-provider': react(
      'packages/ui-react/src/direction-provider/DirectionProvider.tsx',
      'DirectionProvider',
    ),
    'csp-provider': react('packages/ui-react/src/csp-provider/CSPProvider.tsx', 'CSPProvider'),
    'use-render': react('packages/ui-react/src/use-render/useRender.ts', 'useRender'),
    'color-mode': react('packages/ui-react/src/color-mode/useColorMode.ts', 'useColorMode'),
    'unstable-use-media-query': react(
      'packages/ui-react/src/unstable-use-media-query/index.ts',
      'useMediaQuery',
    ),
    'context-menu': react(
      'packages/ui-react/src/context-menu/trigger/ContextMenuTrigger.tsx',
      'ContextMenuTriggerPart',
    ),
    // The mirror re-exports the core function: the throw goes into it, so a call reaches it.
    'merge-props': {
      file: 'packages/ui-core/src/props.ts',
      insertAfter: /export function mergeProps\(\.\.\.inputs: PropsInput\[\]\): Props \{\n/,
    },
    'color-picker': react(
      'packages/ui-react/src/color-picker/root/ColorPickerRoot.tsx',
      'ColorPickerRootImpl',
    ),
    'color-swatch': react(
      'packages/ui-react/src/color-swatch/root/ColorSwatchRoot.tsx',
      'ColorSwatchRoot',
    ),
    'color-swatch-picker': react(
      'packages/ui-react/src/color-swatch-picker/root/ColorSwatchPickerRoot.tsx',
      'ColorSwatchPickerRoot',
    ),
    carousel: react('packages/ui-react/src/carousel/root/CarouselRoot.tsx', 'CarouselRoot'),
    'grid-list': react('packages/ui-react/src/grid-list/root/GridListRoot.tsx', 'GridListRoot'),
    splitter: react('packages/ui-react/src/splitter/root/SplitterRoot.tsx', 'SplitterRoot'),
    'data-table': react('packages/ui-react/src/data-table/root/DataTableRoot.tsx', 'DataTableRoot'),
    stepper: react('packages/ui-react/src/stepper/root/StepperRoot.tsx', 'StepperRoot'),
    breadcrumb: react('packages/ui-react/src/breadcrumb/root/BreadcrumbRoot.tsx', 'BreadcrumbRoot'),
    'tags-input': react('packages/ui-react/src/tags-input/root/TagsInputRoot.tsx', 'TagsInputRoot'),
    'tag-group': react('packages/ui-react/src/tag-group/root/TagGroupRoot.tsx', 'TagGroupRoot'),
    editable: react('packages/ui-react/src/editable/root/EditableRoot.tsx', 'EditableRoot'),
    cascader: react('packages/ui-react/src/cascader/root/CascaderRoot.tsx', 'CascaderRoot'),
    'availability-grid': react(
      'packages/ui-react/src/availability-grid/root/AvailabilityGridRoot.tsx',
      'AvailabilityGridRoot',
    ),
    'signature-pad': react(
      'packages/ui-react/src/signature-pad/root/SignaturePadRoot.tsx',
      'SignaturePadRoot',
    ),
    'focus-trap': react('packages/ui-react/src/focus-trap/FocusTrap.tsx', 'FocusTrap'),
    'meter-group': react(
      'packages/ui-react/src/meter-group/root/MeterGroupRoot.tsx',
      'MeterGroupRoot',
    ),
    'progress-group': react(
      'packages/ui-react/src/progress-group/root/ProgressGroupRoot.tsx',
      'ProgressGroupRoot',
    ),
    'angle-slider': react(
      'packages/ui-react/src/angle-slider/root/AngleSliderRoot.tsx',
      'AngleSliderRoot',
    ),
    clipboard: react('packages/ui-react/src/clipboard/root/ClipboardRoot.tsx', 'ClipboardRoot'),
    virtualizer: react('packages/ui-react/src/virtualizer/Virtualizer.tsx', 'Virtualizer'),
    'qr-code': react('packages/ui-react/src/qr-code/root/QrCodeRoot.tsx', 'QrCodeRoot'),
    'agent-avatar': react(
      'packages/ui-react/src/agent-avatar/root/AgentAvatarRoot.tsx',
      'AgentAvatarRoot',
    ),
    timer: react('packages/ui-react/src/timer/root/TimerRoot.tsx', 'TimerRoot'),
    'floating-panel': react(
      'packages/ui-react/src/floating-panel/root/FloatingPanelRoot.tsx',
      'FloatingPanelRoot',
    ),
    marquee: react('packages/ui-react/src/marquee/root/MarqueeRoot.tsx', 'MarqueeRoot'),
    scheduler: react('packages/ui-react/src/scheduler/root/SchedulerRoot.tsx', 'SchedulerRoot'),
    'segment-group': react(
      'packages/ui-react/src/segment-group/root/SegmentGroupRoot.tsx',
      'SegmentGroupRoot',
    ),
    'media-player': react(
      'packages/ui-react/src/media-player/root/MediaPlayerRoot.tsx',
      'MediaPlayerRoot',
    ),
    'mention-input': react(
      'packages/ui-react/src/mention-input/root/MentionInputRoot.tsx',
      'MentionInputRoot',
    ),
    'token-field': react(
      'packages/ui-react/src/token-field/root/TokenFieldRoot.tsx',
      'TokenFieldRoot',
    ),
    'transfer-list': react(
      'packages/ui-react/src/transfer-list/root/TransferListRoot.tsx',
      'TransferListRoot',
    ),
    'payment-card': react(
      'packages/ui-react/src/payment-card/brand/PaymentCardBrand.tsx',
      'PaymentCardBrand',
    ),
    'masked-input': react(
      'packages/ui-react/src/masked-input/root/MaskedInputRoot.tsx',
      'MaskedInputRoot',
    ),
    'currency-input': react(
      'packages/ui-react/src/currency-input/root/CurrencyInputRoot.tsx',
      'CurrencyInputRoot',
    ),
    'textarea-autosize': react(
      'packages/ui-react/src/textarea-autosize/TextareaAutosize.tsx',
      'TextareaAutosize',
    ),
    'week-calendar': react(
      'packages/ui-react/src/internals/week-calendar/weekCalendar.tsx',
      'WeekCalendarRootPart',
    ),
    'week-picker': react(
      'packages/ui-react/src/internals/week-picker/weekPicker.tsx',
      'WeekPickerRootPart',
    ),
    'sortable-list': react(
      'packages/ui-react/src/sortable-list/root/SortableListRoot.tsx',
      'SortableListRoot',
    ),
    'json-tree-view': react(
      'packages/ui-react/src/json-tree-view/root/JsonTreeViewRoot.tsx',
      'JsonTreeViewRoot',
    ),
    'infinite-scroll': react(
      'packages/ui-react/src/infinite-scroll/root/InfiniteScrollRoot.tsx',
      'InfiniteScrollRoot',
    ),
    'overflow-list': react(
      'packages/ui-react/src/overflow-list/root/OverflowListRoot.tsx',
      'OverflowListRoot',
    ),
    'visually-hidden': react(
      'packages/ui-react/src/visually-hidden/VisuallyHidden.tsx',
      'VisuallyHidden',
    ),
    'skip-nav-link': react('packages/ui-react/src/skip-nav-link/SkipNavLink.tsx', 'SkipNavLink'),
    sticky: react('packages/ui-react/src/sticky/Sticky.tsx', 'Sticky'),
    header: react('packages/ui-react/src/header/root/HeaderRoot.tsx', 'HeaderRoot'),
    'alphabet-index': REACT_PRIMITIVE_ROOT,
    'save-bar': react('packages/ui-react/src/save-bar/root/SaveBarRoot.tsx', 'SaveBarRoot'),
    repeater: react('packages/ui-react/src/repeater/root/RepeaterRoot.tsx', 'RepeaterRoot'),
    'search-highlight': react(
      'packages/ui-react/src/search-highlight/search/SearchHighlightSearch.tsx',
      'Boundary',
    ),
    'inline-completion': react(
      'packages/ui-react/src/inline-completion/input/InlineCompletionInput.tsx',
      'InlineCompletionInput',
    ),
    'reasoning-disclosure': react(
      'packages/ui-react/src/reasoning-disclosure/root/ReasoningDisclosureRoot.tsx',
      'ReasoningDisclosureRoot',
    ),
    'rolling-number': react('packages/ui-react/src/rolling-number/RollingNumber.tsx', 'Places'),
    'camera-capture': react(
      'packages/ui-react/src/camera-capture/root/CameraCaptureRoot.tsx',
      'CameraCaptureRoot',
    ),
    'drill-down-menu': react(
      'packages/ui-react/src/drill-down-menu/level/DrillDownMenuLevel.tsx',
      'DrillDownMenuLevel',
    ),
    'loading-overlay': react(
      'packages/ui-react/src/loading-overlay/root/LoadingOverlayRoot.tsx',
      'LoadingOverlayRoot',
    ),
    stories: react('packages/ui-react/src/stories/root/StoriesRoot.tsx', 'StoriesRoot'),
    'zoomable-view': REACT_PRIMITIVE_ROOT,
    'live-announcer': react(
      'packages/ui-react/src/live-announcer/LiveAnnouncer.tsx',
      'LiveAnnouncer',
    ),
    // The entry re-exports the dom and core functions, so the throw runs when the module loads.
    hotkeys: { file: 'packages/ui-react/src/hotkeys/index.ts', insertAfter: 'top' },
    presence: react('packages/ui-react/src/presence/Presence.tsx', 'Presence'),
    citation: react('packages/ui-react/src/citation/root/CitationRoot.tsx', 'CitationRoot'),
    popconfirm: react(
      'packages/ui-react/src/popconfirm/trigger/PopconfirmTrigger.tsx',
      'PopconfirmTriggerPart',
    ),
    'truncated-text': react(
      'packages/ui-react/src/truncated-text/text/TruncatedTextText.tsx',
      'TruncatedTextText',
    ),
    spotlight: react('packages/ui-react/src/spotlight/popup/SpotlightPopup.tsx', 'SpotlightPopup'),
  },
  vue: {
    switch: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    field: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    fieldset: {
      file: 'packages/ui-vue/src/primitive.ts',
      insertAfter: VUE_PARTS_ROOT_SETUP,
      tests: ['packages/ui-vue/test/field-idioms.test.ts'],
    },
    form: {
      file: 'packages/ui-vue/src/primitive.ts',
      insertAfter: VUE_PARTS_ROOT_SETUP,
      tests: ['packages/ui-vue/test/field-idioms.test.ts'],
    },
    dialog: VUE_PRIMITIVE_ROOT,
    menu: VUE_PRIMITIVE_ROOT,
    'menu-filter': vueSetup('packages/ui-vue/src/menu/index.ts', 'MenuFilterProvider'),
    popover: {
      file: 'packages/ui-dom/src/popups/popoverRuntime.ts',
      insertAfter: DOM_POPOVER_RUNTIME,
    },
    citation: VUE_PRIMITIVE_ROOT,
    popconfirm: VUE_PRIMITIVE_ROOT,
    'truncated-text': VUE_PRIMITIVE_ROOT,
    spotlight: VUE_PRIMITIVE_ROOT,
    tooltip: VUE_PRIMITIVE_ROOT,
    'preview-card': VUE_PRIMITIVE_ROOT,
    drawer: VUE_PRIMITIVE_ROOT,
    toast: VUE_PRIMITIVE_ROOT,
    'navigation-menu': VUE_PRIMITIVE_ROOT,
    select: VUE_PRIMITIVE_ROOT,
    combobox: VUE_PRIMITIVE_ROOT,
    autocomplete: VUE_PRIMITIVE_ROOT,
    // Vue's own tests cannot catch a broken trigger in jsdom: upstream's trigger tests left are the
    // long-press ones (skipped there, BN-356) and `*.jsdom.test.ts` files are excluded by any
    // `VITEST_ENV`. The neutral layer runs the upstream trigger tests.
    'context-menu': {
      file: 'packages/ui-vue/src/primitive-popup.ts',
      insertAfter: VUE_POPUP_TRIGGER_SETUP,
      mode: 'neutral',
    },
    menubar: VUE_PRIMITIVE_ROOT,
    separator: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    button: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    input: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    toggle: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    checkbox: {
      file: 'packages/ui-vue/src/primitive.ts',
      insertAfter: VUE_PARTS_ROOT_SETUP,
      tests: ['packages/ui-vue/test/checkbox-idioms.test.ts'],
    },
    'checkbox-group': {
      file: 'packages/ui-vue/src/primitive.ts',
      insertAfter: VUE_PARTS_ROOT_SETUP,
    },
    radio: {
      file: 'packages/ui-vue/src/primitive.ts',
      insertAfter: VUE_PARTS_ROOT_SETUP,
      tests: ['packages/ui-vue/test/radio-idioms.test.ts'],
    },
    'radio-group': VUE_PRIMITIVE_ROOT,
    'toggle-group': VUE_PRIMITIVE_ROOT,
    listbox: VUE_PRIMITIVE_ROOT,
    pagination: VUE_PRIMITIVE_ROOT,
    rating: VUE_PRIMITIVE_ROOT,
    'rating-display': VUE_PRIMITIVE_ROOT,
    'file-upload': VUE_PRIMITIVE_ROOT,
    'color-picker': vueSetup('packages/ui-vue/src/color-picker/index.ts', 'ColorPickerRoot'),
    'color-swatch': VUE_PRIMITIVE_ROOT,
    'color-swatch-picker': VUE_PRIMITIVE_ROOT,
    tree: {
      ...VUE_PRIMITIVE_ROOT,
      tests: ['packages/ui-vue/test/tree-idioms.test.ts'],
    },
    'tree-select': {
      ...vueSetup('packages/ui-vue/src/tree-select/index.ts', 'TreeSelectRoot'),
      tests: ['packages/ui-vue/test/tree-select-idioms.test.ts'],
    },
    carousel: VUE_PRIMITIVE_ROOT,
    'grid-list': {
      ...VUE_PRIMITIVE_ROOT,
      tests: ['packages/ui-vue/test/grid-list-idioms.test.ts'],
    },
    'data-table': {
      ...VUE_PRIMITIVE_ROOT,
      tests: ['packages/ui-vue/test/data-table-idioms.test.ts'],
    },
    stepper: VUE_PRIMITIVE_ROOT,
    splitter: VUE_PRIMITIVE_ROOT,
    breadcrumb: VUE_PRIMITIVE_ROOT,
    'bottom-navigation': VUE_PRIMITIVE_ROOT,
    'announcement-banner': VUE_PRIMITIVE_ROOT,
    'animated-image': VUE_PRIMITIVE_ROOT,
    'section-nav': VUE_PRIMITIVE_ROOT,
    'table-of-contents': VUE_PRIMITIVE_ROOT,
    sticky: VUE_PRIMITIVE_ROOT,
    header: VUE_PRIMITIVE_ROOT,
    'drill-down-menu': VUE_PRIMITIVE_ROOT,
    log: VUE_PRIMITIVE_ROOT,
    'message-thread': VUE_PRIMITIVE_ROOT,
    'link-card': VUE_PRIMITIVE_ROOT,
    'wheel-picker': VUE_PRIMITIVE_ROOT,
    'save-bar': VUE_PRIMITIVE_ROOT,
    'reasoning-disclosure': VUE_PRIMITIVE_ROOT,
    'swipe-actions': VUE_PRIMITIVE_ROOT,
    'list-detail': VUE_PRIMITIVE_ROOT,
    'loading-overlay': VUE_PRIMITIVE_ROOT,
    'alphabet-index': VUE_PRIMITIVE_ROOT,
    repeater: VUE_PRIMITIVE_ROOT,
    'search-highlight': VUE_PRIMITIVE_ROOT,
    'inline-completion': VUE_PRIMITIVE_ROOT,
    'rolling-number': VUE_PRIMITIVE_ROOT,
    'camera-capture': VUE_PRIMITIVE_ROOT,
    stories: VUE_PRIMITIVE_ROOT,
    'zoomable-view': VUE_PRIMITIVE_ROOT,
    'password-input': VUE_PRIMITIVE_ROOT,
    'tags-input': VUE_PRIMITIVE_ROOT,
    'tag-group': VUE_PRIMITIVE_ROOT,
    tour: {
      ...VUE_PRIMITIVE_ROOT,
      tests: ['packages/ui-vue/test/tour-idioms.test.ts'],
    },
    editable: VUE_PRIMITIVE_ROOT,
    'search-field': VUE_PRIMITIVE_ROOT,
    cascader: {
      ...vueSetup('packages/ui-vue/src/cascader/index.ts', 'CascaderRoot'),
      tests: ['packages/ui-vue/test/cascader-idioms.test.ts'],
    },
    'image-cropper': VUE_PRIMITIVE_ROOT,
    'signature-pad': VUE_PRIMITIVE_ROOT,
    'voice-recorder': VUE_PRIMITIVE_ROOT,
    'availability-grid': VUE_PRIMITIVE_ROOT,
    composite: VUE_PRIMITIVE_ROOT,
    'focus-trap': VUE_PRIMITIVE_ROOT,
    'angle-slider': VUE_PRIMITIVE_ROOT,
    clipboard: VUE_PRIMITIVE_ROOT,
    virtualizer: VUE_PRIMITIVE_ROOT,
    'qr-code': VUE_PRIMITIVE_ROOT,
    'agent-avatar': VUE_PRIMITIVE_ROOT,
    timer: VUE_PRIMITIVE_ROOT,
    'floating-panel': VUE_PRIMITIVE_ROOT,
    marquee: VUE_PRIMITIVE_ROOT,
    scheduler: {
      ...VUE_PRIMITIVE_ROOT,
      tests: ['packages/ui-vue/test/scheduler-idioms.test.ts'],
    },
    'segment-group': VUE_PRIMITIVE_ROOT,
    'media-player': {
      ...VUE_PRIMITIVE_ROOT,
      tests: ['packages/ui-vue/test/media-player-idioms.test.ts'],
    },
    'mention-input': VUE_PRIMITIVE_ROOT,
    'token-field': {
      ...VUE_PRIMITIVE_ROOT,
      tests: ['packages/ui-vue/test/token-field-idioms.test.ts'],
    },
    'transfer-list': {
      ...VUE_PRIMITIVE_ROOT,
      tests: ['packages/ui-vue/test/transfer-list-idioms.test.ts'],
    },
    'sortable-list': {
      ...VUE_PRIMITIVE_ROOT,
      tests: ['packages/ui-vue/test/sortable-list-idioms.test.ts'],
    },
    'infinite-scroll': VUE_PRIMITIVE_ROOT,
    'overflow-list': VUE_PRIMITIVE_ROOT,
    'visually-hidden': VUE_PRIMITIVE_ROOT,
    'skip-nav-link': VUE_PRIMITIVE_ROOT,
    'live-announcer': VUE_PRIMITIVE_ROOT,
    presence: vueSetup('packages/ui-vue/src/presence/index.ts', 'Presence'),
    hotkeys: { file: 'packages/ui-vue/src/hotkeys/index.ts', insertAfter: 'top' },
    'json-tree-view': {
      ...vueSetup('packages/ui-vue/src/json-tree-view/index.ts', 'JsonTreeViewRoot'),
      tests: ['packages/ui-vue/test/json-tree-view-idioms.test.ts'],
    },
    'masked-input': VUE_PRIMITIVE_ROOT,
    'payment-card': VUE_PRIMITIVE_ROOT,
    'currency-input': VUE_PRIMITIVE_ROOT,
    'textarea-autosize': VUE_PRIMITIVE_ROOT,
    'week-calendar': {
      file: 'packages/ui-vue/src/week-calendar/parts.ts',
      insertAfter: /setup\(instance, props, attrs, expose\) \{\n/,
      tests: ['packages/ui-vue/test/week-idioms.test.ts'],
    },
    'week-picker': {
      file: 'packages/ui-vue/src/week-picker/index.ts',
      insertAfter: /setup\(instance, props\) \{\n/,
      tests: ['packages/ui-vue/test/week-idioms.test.ts'],
    },
    'meter-group': VUE_PRIMITIVE_ROOT,
    'progress-group': VUE_PRIMITIVE_ROOT,
    calendar: VUE_CALENDAR_ROOT,
    'range-calendar': VUE_CALENDAR_ROOT,
    'date-field': VUE_SEGMENT_FIELD_ROOT,
    'date-picker': VUE_PICKER_ROOT,
    'date-range-picker': VUE_PICKER_ROOT,
    'month-calendar': VUE_CALENDAR_ROOT,
    'month-range-calendar': VUE_CALENDAR_ROOT,
    'year-calendar': VUE_CALENDAR_ROOT,
    'year-range-calendar': VUE_CALENDAR_ROOT,
    'month-field': VUE_SEGMENT_FIELD_ROOT,
    'year-field': VUE_SEGMENT_FIELD_ROOT,
    'month-picker': VUE_PICKER_ROOT,
    'month-range-picker': VUE_PICKER_ROOT,
    'year-picker': VUE_PICKER_ROOT,
    'year-range-picker': VUE_PICKER_ROOT,
    'date-time-field': VUE_SEGMENT_FIELD_ROOT,
    'time-field': VUE_SEGMENT_FIELD_ROOT,
    'duration-field': VUE_SEGMENT_FIELD_ROOT,
    'number-field': {
      file: 'packages/ui-vue/src/primitive.ts',
      insertAfter: VUE_PARTS_ROOT_SETUP,
      tests: ['packages/ui-vue/test/number-field-idioms.test.ts'],
    },
    slider: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    'otp-field': {
      file: 'packages/ui-vue/src/primitive.ts',
      insertAfter: VUE_PARTS_ROOT_SETUP,
      tests: ['packages/ui-vue/test/otp-field-idioms.test.ts'],
    },
    toolbar: VUE_PRIMITIVE_ROOT,
    tabs: VUE_PRIMITIVE_ROOT,
    accordion: VUE_PRIMITIVE_ROOT,
    'scroll-area': VUE_PRIMITIVE_ROOT,
    avatar: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    progress: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    meter: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    collapsible: { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    'csp-provider': { file: 'packages/ui-vue/src/primitive.ts', insertAfter: VUE_PARTS_ROOT_SETUP },
    'color-mode': {
      file: 'packages/ui-vue/src/color-mode/useColorMode.ts',
      insertAfter: /export function useColorMode\([\s\S]*?\): UseColorModeReturnValue \{\n/,
    },
    'unstable-use-media-query': {
      file: 'packages/ui-vue/src/unstable-use-media-query/index.ts',
      insertAfter: /export function useMediaQuery\([\s\S]*?\): ComputedRef<boolean> \{\n/,
    },
    'use-render': {
      file: 'packages/ui-vue/src/use-render/index.ts',
      insertAfter: /export function useRender<[\s\S]*?\): useRender\.ReturnValue<Enabled> \{\n/,
    },
    'direction-provider': {
      file: 'packages/ui-vue/src/primitive.ts',
      insertAfter: VUE_PARTS_ROOT_SETUP,
    },
    'alert-dialog': VUE_PRIMITIVE_ROOT,
  },
  svelte: {
    presence: {
      file: 'packages/ui-svelte/src/presence/parts/PresenceRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    switch: {
      file: 'packages/ui-svelte/src/switch/parts/SwitchRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    field: {
      file: 'packages/ui-svelte/src/field/parts/FieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    fieldset: {
      file: 'packages/ui-svelte/src/fieldset/parts/FieldsetRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/field-idioms.svelte.test.ts'],
    },
    form: {
      file: 'packages/ui-svelte/src/form/parts/FormRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/field-idioms.svelte.test.ts'],
    },
    dialog: {
      file: 'packages/ui-svelte/src/dialog/parts/DialogRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    menu: {
      file: 'packages/ui-svelte/src/menu/parts/MenuRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/menu-idioms.svelte.test.ts'],
    },
    'menu-filter': {
      file: 'packages/ui-svelte/src/menu/MenuFilterProvider.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    popover: {
      file: 'packages/ui-svelte/src/popover/parts/PopoverRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    tooltip: {
      file: 'packages/ui-svelte/src/tooltip/parts/TooltipRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'context-menu': {
      file: 'packages/ui-svelte/src/context-menu/ContextMenuTrigger.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/menu-idioms.svelte.test.ts'],
    },
    menubar: {
      file: 'packages/ui-svelte/src/menubar/parts/MenubarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/menubar-idioms.svelte.test.ts'],
    },
    'alert-dialog': {
      file: 'packages/ui-svelte/src/alert-dialog/parts/AlertDialogRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    citation: {
      file: 'packages/ui-svelte/src/citation/parts/CitationRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'truncated-text': {
      file: 'packages/ui-svelte/src/truncated-text/parts/TruncatedTextRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    popconfirm: {
      file: 'packages/ui-svelte/src/popconfirm/parts/PopconfirmRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    spotlight: {
      file: 'packages/ui-svelte/src/spotlight/parts/SpotlightRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    separator: {
      file: 'packages/ui-svelte/src/separator/parts/SeparatorRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    button: {
      file: 'packages/ui-svelte/src/button/parts/ButtonRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    input: {
      file: 'packages/ui-svelte/src/input/parts/InputRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    toggle: {
      file: 'packages/ui-svelte/src/toggle/parts/ToggleRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    avatar: {
      file: 'packages/ui-svelte/src/avatar/parts/AvatarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    progress: {
      file: 'packages/ui-svelte/src/progress/parts/ProgressRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    meter: {
      file: 'packages/ui-svelte/src/meter/parts/MeterRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    collapsible: {
      file: 'packages/ui-svelte/src/collapsible/parts/CollapsibleRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'direction-provider': {
      file: 'packages/ui-svelte/src/direction-provider/parts/DirectionProviderRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'csp-provider': {
      file: 'packages/ui-svelte/src/csp-provider/parts/CspProviderRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'use-render': {
      file: 'packages/ui-svelte/src/use-render/useRender.ts',
      // The hook's body: after the signature's `): UseRenderReturnValue<Enabled, State> {`.
      insertAfter:
        /export function useRender<[\s\S]*?\): UseRenderReturnValue<Enabled, State> \{\n/,
    },
    checkbox: {
      file: 'packages/ui-svelte/src/checkbox/parts/CheckboxRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'checkbox-group': {
      file: 'packages/ui-svelte/src/checkbox-group/parts/CheckboxGroupRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    radio: {
      file: 'packages/ui-svelte/src/radio/parts/RadioRoot.svelte',
      // A generic component: `<script lang="ts" generics="Value">`.
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
      tests: ['packages/ui-svelte/test/radio-idioms.svelte.test.ts'],
    },
    'radio-group': {
      file: 'packages/ui-svelte/src/radio-group/parts/RadioGroupRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
      tests: ['packages/ui-svelte/test/radio-group-idioms.svelte.test.ts'],
    },
    calendar: {
      file: 'packages/ui-svelte/src/calendar/parts/CalendarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'range-calendar': {
      file: 'packages/ui-svelte/src/range-calendar/parts/RangeCalendarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'date-field': {
      file: 'packages/ui-svelte/src/date-field/parts/DateFieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'date-time-field': {
      file: 'packages/ui-svelte/src/date-time-field/parts/DateTimeFieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'date-picker': {
      file: 'packages/ui-svelte/src/date-picker/parts/DatePickerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'date-range-picker': {
      file: 'packages/ui-svelte/src/date-range-picker/parts/DateRangePickerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'month-calendar': {
      file: 'packages/ui-svelte/src/month-calendar/parts/MonthCalendarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'month-range-calendar': {
      file: 'packages/ui-svelte/src/month-range-calendar/parts/MonthRangeCalendarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'year-calendar': {
      file: 'packages/ui-svelte/src/year-calendar/parts/YearCalendarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'year-range-calendar': {
      file: 'packages/ui-svelte/src/year-range-calendar/parts/YearRangeCalendarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'month-field': {
      file: 'packages/ui-svelte/src/month-field/parts/MonthFieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'year-field': {
      file: 'packages/ui-svelte/src/year-field/parts/YearFieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'month-picker': {
      file: 'packages/ui-svelte/src/month-picker/parts/MonthPickerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: SVELTE_PICKER_TESTS,
    },
    'month-range-picker': {
      file: 'packages/ui-svelte/src/month-range-picker/parts/MonthRangePickerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: SVELTE_PICKER_TESTS,
    },
    'year-picker': {
      file: 'packages/ui-svelte/src/year-picker/parts/YearPickerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: SVELTE_PICKER_TESTS,
    },
    'year-range-picker': {
      file: 'packages/ui-svelte/src/year-range-picker/parts/YearRangePickerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: SVELTE_PICKER_TESTS,
    },
    'duration-field': {
      file: 'packages/ui-svelte/src/duration-field/parts/DurationFieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'time-field': {
      file: 'packages/ui-svelte/src/time-field/parts/TimeFieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    listbox: {
      file: 'packages/ui-svelte/src/listbox/parts/ListboxRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
      tests: ['packages/ui-svelte/test/listbox-idioms.svelte.test.ts'],
    },
    pagination: {
      file: 'packages/ui-svelte/src/pagination/parts/PaginationRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/pagination-idioms.svelte.test.ts'],
    },
    rating: {
      file: 'packages/ui-svelte/src/rating/parts/RatingRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'rating-display': {
      file: 'packages/ui-svelte/src/rating-display/parts/RatingDisplayRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'file-upload': {
      file: 'packages/ui-svelte/src/file-upload/parts/FileUploadRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/file-upload-idioms.svelte.test.ts'],
    },
    'color-picker': {
      file: 'packages/ui-svelte/src/color-picker/parts/ColorPickerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'color-swatch': {
      file: 'packages/ui-svelte/src/color-swatch/parts/ColorSwatchRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'color-swatch-picker': {
      file: 'packages/ui-svelte/src/color-swatch-picker/parts/ColorSwatchPickerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    tree: {
      file: 'packages/ui-svelte/src/tree/parts/TreeRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
    },
    'tree-select': {
      file: 'packages/ui-svelte/src/tree-select/parts/TreeSelectRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
    },
    carousel: {
      file: 'packages/ui-svelte/src/carousel/parts/CarouselRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'grid-list': {
      file: 'packages/ui-svelte/src/grid-list/parts/GridListRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
    },
    'data-table': {
      file: 'packages/ui-svelte/src/data-table/parts/DataTableRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
      tests: ['packages/ui-svelte/test/data-table-idioms.svelte.test.ts'],
    },
    treegrid: {
      file: 'packages/ui-svelte/src/treegrid/parts/TreegridRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
    },
    stepper: {
      file: 'packages/ui-svelte/src/stepper/parts/StepperRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/stepper-idioms.svelte.test.ts'],
    },
    splitter: {
      file: 'packages/ui-svelte/src/splitter/parts/SplitterRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    sticky: {
      file: 'packages/ui-svelte/src/sticky/parts/StickyRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    header: {
      file: 'packages/ui-svelte/src/header/parts/HeaderRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'alphabet-index': {
      file: 'packages/ui-svelte/src/alphabet-index/parts/AlphabetIndexRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'search-highlight': {
      file: 'packages/ui-svelte/src/search-highlight/parts/SearchHighlightRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'inline-completion': {
      file: 'packages/ui-svelte/src/inline-completion/parts/InlineCompletionRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'rolling-number': {
      file: 'packages/ui-svelte/src/rolling-number/parts/RollingNumberRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'camera-capture': {
      file: 'packages/ui-svelte/src/camera-capture/parts/CameraCaptureRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    stories: {
      file: 'packages/ui-svelte/src/stories/parts/StoriesRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'announcement-banner': {
      file: 'packages/ui-svelte/src/announcement-banner/parts/AnnouncementBannerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'drill-down-menu': {
      file: 'packages/ui-svelte/src/drill-down-menu/parts/DrillDownMenuRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'loading-overlay': {
      file: 'packages/ui-svelte/src/loading-overlay/parts/LoadingOverlayRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    repeater: {
      file: 'packages/ui-svelte/src/repeater/parts/RepeaterRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'animated-image': {
      file: 'packages/ui-svelte/src/animated-image/parts/AnimatedImageRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'zoomable-view': {
      file: 'packages/ui-svelte/src/zoomable-view/parts/ZoomableViewRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'table-of-contents': {
      file: 'packages/ui-svelte/src/table-of-contents/parts/TableOfContentsRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'bottom-navigation': {
      file: 'packages/ui-svelte/src/bottom-navigation/parts/BottomNavigationRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'reasoning-disclosure': {
      file: 'packages/ui-svelte/src/reasoning-disclosure/parts/ReasoningDisclosureRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'section-nav': {
      file: 'packages/ui-svelte/src/section-nav/parts/SectionNavRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    log: {
      file: 'packages/ui-svelte/src/log/parts/LogRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'wheel-picker': {
      file: 'packages/ui-svelte/src/wheel-picker/parts/WheelPickerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'save-bar': {
      file: 'packages/ui-svelte/src/save-bar/parts/SaveBarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'message-thread': {
      file: 'packages/ui-svelte/src/message-thread/parts/MessageThreadRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'swipe-actions': {
      file: 'packages/ui-svelte/src/swipe-actions/parts/SwipeActionsRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'link-card': {
      file: 'packages/ui-svelte/src/link-card/parts/LinkCardRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'list-detail': {
      file: 'packages/ui-svelte/src/list-detail/parts/ListDetailRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    breadcrumb: {
      file: 'packages/ui-svelte/src/breadcrumb/parts/BreadcrumbRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/breadcrumb-idioms.svelte.test.ts'],
    },
    'password-input': {
      file: 'packages/ui-svelte/src/password-input/parts/PasswordInputRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'tags-input': {
      file: 'packages/ui-svelte/src/tags-input/parts/TagsInputRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'tag-group': {
      file: 'packages/ui-svelte/src/tag-group/parts/TagGroupRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
    },
    tour: {
      file: 'packages/ui-svelte/src/tour/parts/TourRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    editable: {
      file: 'packages/ui-svelte/src/editable/parts/EditableRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'search-field': {
      file: 'packages/ui-svelte/src/search-field/parts/SearchFieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    cascader: {
      file: 'packages/ui-svelte/src/cascader/parts/CascaderRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
    },
    'image-cropper': {
      file: 'packages/ui-svelte/src/image-cropper/parts/ImageCropperRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'focus-trap': {
      file: 'packages/ui-svelte/src/focus-trap/parts/FocusTrapRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'voice-recorder': {
      file: 'packages/ui-svelte/src/voice-recorder/parts/VoiceRecorderRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'availability-grid': {
      file: 'packages/ui-svelte/src/availability-grid/parts/AvailabilityGridRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'signature-pad': {
      file: 'packages/ui-svelte/src/signature-pad/parts/SignaturePadRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'meter-group': {
      file: 'packages/ui-svelte/src/meter-group/parts/MeterGroupRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'progress-group': {
      file: 'packages/ui-svelte/src/progress-group/parts/ProgressGroupRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'angle-slider': {
      file: 'packages/ui-svelte/src/angle-slider/parts/AngleSliderRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    clipboard: {
      file: 'packages/ui-svelte/src/clipboard/parts/ClipboardRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    timer: {
      file: 'packages/ui-svelte/src/timer/parts/TimerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/timer-idioms.svelte.test.ts'],
    },
    'overflow-list': {
      file: 'packages/ui-svelte/src/overflow-list/parts/OverflowListRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/overflow-list-idioms.svelte.test.ts'],
    },
    marquee: {
      file: 'packages/ui-svelte/src/marquee/parts/MarqueeRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    scheduler: {
      file: 'packages/ui-svelte/src/scheduler/parts/SchedulerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'segment-group': {
      file: 'packages/ui-svelte/src/segment-group/parts/SegmentGroupRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
      tests: ['packages/ui-svelte/test/segment-group-idioms.svelte.test.ts'],
    },
    'media-player': {
      file: 'packages/ui-svelte/src/media-player/parts/MediaPlayerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'mention-input': {
      file: 'packages/ui-svelte/src/mention-input/parts/MentionInputRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/mention-input-idioms.svelte.test.ts'],
    },
    'token-field': {
      file: 'packages/ui-svelte/src/token-field/parts/TokenFieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/token-field-idioms.svelte.test.ts'],
    },
    'transfer-list': {
      file: 'packages/ui-svelte/src/transfer-list/parts/TransferListRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
      tests: ['packages/ui-svelte/test/transfer-list-idioms.svelte.test.ts'],
    },
    'payment-card': {
      file: 'packages/ui-svelte/src/payment-card/parts/PaymentCardRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'masked-input': {
      file: 'packages/ui-svelte/src/masked-input/parts/MaskedInputRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'sortable-list': {
      file: 'packages/ui-svelte/src/sortable-list/parts/SortableListRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
    },
    'json-tree-view': {
      file: 'packages/ui-svelte/src/json-tree-view/parts/JsonTreeViewRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'infinite-scroll': {
      file: 'packages/ui-svelte/src/infinite-scroll/parts/InfiniteScrollRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'currency-input': {
      file: 'packages/ui-svelte/src/currency-input/parts/CurrencyInputRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'textarea-autosize': {
      file: 'packages/ui-svelte/src/textarea-autosize/parts/TextareaAutosizeRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'week-calendar': {
      file: 'packages/ui-svelte/src/week-calendar/parts/WeekCalendarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'week-picker': {
      file: 'packages/ui-svelte/src/week-picker/parts/WeekPickerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    virtualizer: {
      file: 'packages/ui-svelte/src/virtualizer/parts/VirtualizerRoot.svelte',
      insertAfter: /<script lang="ts" generics="Item">\n/,
    },
    'qr-code': {
      file: 'packages/ui-svelte/src/qr-code/parts/QrCodeRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'agent-avatar': {
      file: 'packages/ui-svelte/src/agent-avatar/parts/AgentAvatarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'floating-panel': {
      file: 'packages/ui-svelte/src/floating-panel/parts/FloatingPanelRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    composite: {
      file: 'packages/ui-svelte/src/composite/parts/CompositeRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
    },
    'toggle-group': {
      file: 'packages/ui-svelte/src/toggle-group/parts/ToggleGroupRoot.svelte',
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
      tests: ['packages/ui-svelte/test/toggle-group-idioms.svelte.test.ts'],
    },
    'number-field': {
      file: 'packages/ui-svelte/src/number-field/parts/NumberFieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/number-field-idioms.svelte.test.ts'],
    },
    'otp-field': {
      file: 'packages/ui-svelte/src/otp-field/parts/OTPFieldRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/otp-field-idioms.svelte.test.ts'],
    },
    slider: {
      file: 'packages/ui-svelte/src/slider/parts/SliderRoot.svelte',
      // A generic component: `<script lang="ts" generics="Value extends ...">`.
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
    },
    toolbar: {
      file: 'packages/ui-svelte/src/toolbar/parts/ToolbarRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/toolbar-idioms.svelte.test.ts'],
    },
    tabs: {
      file: 'packages/ui-svelte/src/tabs/parts/TabsRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/tabs-idioms.svelte.test.ts'],
    },
    accordion: {
      file: 'packages/ui-svelte/src/accordion/parts/AccordionRoot.svelte',
      // A generic component: `<script lang="ts" generics="Value = any">`.
      insertAfter: /<script lang="ts" generics="[^"]*">\n/,
      tests: ['packages/ui-svelte/test/accordion-idioms.svelte.test.ts'],
    },
    'scroll-area': {
      file: 'packages/ui-svelte/src/scroll-area/parts/ScrollAreaRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/scroll-area-idioms.svelte.test.ts'],
    },
    'preview-card': {
      file: 'packages/ui-svelte/src/preview-card/parts/PreviewCardRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    drawer: {
      file: 'packages/ui-svelte/src/drawer/parts/DrawerRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    toast: {
      file: 'packages/ui-svelte/src/toast/parts/ToastProvider.svelte',
      insertAfter: SVELTE_SCRIPT,
    },
    'navigation-menu': {
      file: 'packages/ui-svelte/src/navigation-menu/parts/NavigationMenuRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/navigation-menu-idioms.svelte.test.ts'],
    },
    select: {
      file: 'packages/ui-svelte/src/select/parts/SelectRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/select-idioms.svelte.test.ts'],
    },
    combobox: {
      file: 'packages/ui-svelte/src/combobox/parts/ComboboxRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/combobox-idioms.svelte.test.ts'],
    },
    autocomplete: {
      file: 'packages/ui-svelte/src/autocomplete/parts/AutocompleteRoot.svelte',
      insertAfter: SVELTE_SCRIPT,
      tests: ['packages/ui-svelte/test/autocomplete-idioms.svelte.test.ts'],
    },
    'color-mode': {
      file: 'packages/ui-svelte/src/color-mode/useColorMode.svelte.ts',
      insertAfter: /export function useColorMode\([\s\S]*?\): UseColorModeReturnValue \{\n/,
    },
    'unstable-use-media-query': {
      file: 'packages/ui-svelte/src/unstable-use-media-query/useMediaQuery.svelte.ts',
      insertAfter: /export function useMediaQuery\([\s\S]*?\): \{ readonly value: boolean \} \{\n/,
    },
  },
  // Components are found in `packages/ui-solid/src/<id>/` (`solidTarget`); these are the harness.
  solid: {
    'month-field': {
      file: 'packages/ui-solid/src/month-field/MonthFieldRoot.tsx',
      insertAfter: /function MonthFieldRoot\b[^\n]*?\([\s\S]*?\)(?:: [^\n{]*)? \{\n/,
    },
    'year-field': {
      file: 'packages/ui-solid/src/year-field/YearFieldRoot.tsx',
      insertAfter: /function YearFieldRoot\b[^\n]*?\([\s\S]*?\)(?:: [^\n{]*)? \{\n/,
    },
    // Every test of the `solid` project starts in the setup's `beforeEach` (BN-195's smoke tests).
    smoke: {
      file: 'packages/ui-solid/test/setup.ts',
      insertAfter: /beforeEach\(\(\) => \{\n/,
      mode: 'own',
      tests: ['packages/ui-solid/test/smoke/'],
    },
    // Every neutral render goes through the adapter's `mount` (BN-197's layer test).
    layer: {
      file: 'packages/ui-solid/test/neutral/adapter.tsx',
      insertAfter: /export async function mount<[\s\S]*?\): Promise<MountResult<P>> \{\n/,
      mode: 'neutral',
    },
  },
  // The components (BN-554 to BN-558) add their targets; these are the harness.
  web: {
    // Every element of every component is defined by `defineParts` (BN-552).
    primitive: {
      file: 'packages/ui-web/src/internals/primitive.ts',
      insertAfter: /export function defineParts<[\s\S]*?\): Elements<P, T> \{\n/,
      mode: 'own',
      tests: [
        'packages/ui-web/test/primitive.test.ts',
        'packages/ui-web/test/primitive-conformance.test.ts',
      ],
    },
    // Every neutral render goes through the adapter's `mount` (BN-553's layer tests).
    layer: {
      file: 'tests/ui/src/neutral/web-adapter.ts',
      insertAfter: /export async function mount\([\s\S]*?\): Promise<RenderResult> \{\n/,
      mode: 'neutral',
      // `--quick` finds no upstream file named `layer`: the layer's own tests are the run.
      tests: ['packages/ui-web/test/neutral/'],
    },
  },
}

/**
 * A ported Solid component: the root part's function in `packages/ui-solid/src/<id>/` (named as the
 * component's test files are, plus `Root`: `SwitchRoot`, `OTPFieldRoot`; or the bare name, as
 * `Separator`), or else the top of the component's `index.ts`, which every test that imports the
 * component loads.
 */
function solidTarget(component: string): Target | undefined {
  const dir = `packages/ui-solid/src/${component}`
  if (!existsSync(join(ROOT, dir, 'index.ts'))) {
    return undefined
  }
  const name = /^\^\((\w+)/.exec(TEST_FILES[component]?.source ?? '')?.[1]
  if (name) {
    const files = readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' }).filter(
      (file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file),
    )
    for (const fn of [`${name}Root`, name]) {
      // `function SwitchRoot(props: ...) {` or `const SwitchRoot = (props: ...) => {`.
      const insertAfter = new RegExp(
        `(?:function ${fn}\\b[^\\n]*?\\([\\s\\S]*?\\)(?:: [^\\n{]*)? \\{|const ${fn}\\b[^=\\n]*= \\([\\s\\S]*?\\)(?:: [^\\n{=]*)? => \\{)\\n`,
      )
      const file = files.find((f) => insertAfter.test(readFileSync(join(ROOT, dir, f), 'utf8')))
      if (file) {
        return { file: `${dir}/${file}`, insertAfter }
      }
    }
  }
  return { file: `${dir}/index.ts`, insertAfter: 'top' }
}

/** The ported Solid components: the `src/<id>/` directories with an `index.ts`. */
function solidComponents(): string[] {
  const src = join(ROOT, 'packages/ui-solid/src')
  return readdirSync(src, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(src, entry.name, 'index.ts')))
    .map((entry) => entry.name)
    .filter((id) => id !== 'internals' && !TARGETS.solid[id])
}

function targetFor(adapter: Adapter, component: string): Target | undefined {
  // A component of `PRIMITIVE_COMPONENTS` (BN-439) has no function of its own to patch.
  const dir = TEST_COMPONENT[component] ?? component
  if (adapter === 'react-next' && primitiveComponents().has(dir)) return REACT_PRIMITIVE_ROOT
  return TARGETS[adapter][component] ?? (adapter === 'solid' ? solidTarget(component) : undefined)
}

function testFilters(adapter: Adapter, component: string): string[] {
  const dir = `packages/${packageDir(adapter)}/test`
  const pattern = TEST_FILES[component]
  if (!pattern) {
    return []
  }
  // Solid's tests are `.test.tsx` (Solid JSX), and a component may keep them in `test/<id>/`.
  const solid = adapter === 'solid'
  const files: string[] = []
  for (const sub of [dir, `${dir}/upstream`]) {
    if (!existsSync(join(ROOT, sub))) {
      continue
    }
    for (const name of readdirSync(join(ROOT, sub))) {
      if (
        (name.endsWith('.test.ts') || (solid && name.endsWith('.test.tsx'))) &&
        pattern.test(name)
      ) {
        files.push(`${sub}/${name}`)
      }
    }
  }
  if (solid && existsSync(join(ROOT, dir, component))) {
    files.push(`${dir}/${component}/`)
  }
  return files
}

interface Result {
  adapter: Adapter
  component: string
  status: 'caught' | 'HOLE' | 'neutral-only' | 'reexport-only' | 'load-only' | 'error'
  failed: number
  passed: number
  throwFailures: number
  note: string
}

/** A test file's name before its first dot: `SwitchRoot` for `upstream/SwitchRoot.test.ts`. */
const baseName = (file: string) => file.split('/').pop()!.split('.')[0]
const dots = (file: string) => file.split('/').pop()!.split('.').length

/** Every test file under `dir` (relative to the root), sorted. */
function testFilesUnder(dir: string, pattern: RegExp): string[] {
  if (!existsSync(join(ROOT, dir))) return []
  const files = readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((file) => pattern.test(file))
    .map((file) => `${dir}/${file}`)
  // A new array; `toSorted` is not in the scripts' ES2021 lib.
  // oxlint-disable-next-line unicorn/no-array-sort
  return files.sort()
}

/**
 * `--quick`'s one test file: the root part's (`SwitchRoot.test.tsx`, `upstream/SwitchRoot.test.ts`),
 * else the part named as the component (`Separator.test.tsx`) or `<id>.test.ts`, else the first.
 * Undefined when the component has no test file in that mode.
 */
function quickFile(adapter: Adapter, component: string, neutral: boolean): string | undefined {
  const name = /^\^\((\w+)/.exec(TEST_FILES[component]?.source ?? '')?.[1]
  const prefer = (unordered: string[]) => {
    // The plain file before its variants: `FieldRoot.test.tsx` before `FieldRoot.react17.test.tsx`,
    // whose titles are all divergences in neutral, so `--quick` would run no test.
    const files = unordered.toSorted((a, b) => dots(a) - dots(b))
    return (
      (name && files.find((file) => baseName(file) === `${name}Root`)) ??
      (name && files.find((file) => baseName(file) === name)) ??
      files.find((file) => file.endsWith(`/${component}.test.ts`)) ??
      files[0]
    )
  }
  if (neutral || adapter === 'react-next') {
    const dir = TEST_COMPONENT[component] ?? component
    if (!dir) return undefined
    // A component upstream does not have keeps its one test file in the neutral layer.
    // react-next runs upstream's `.test.ts` files too (`merge-props`); the neutral layer only `.tsx`.
    const upstream = testFilesUnder(
      `tests/ui-upstream/react/src/${dir}`,
      neutral ? /\.test\.tsx$/ : /\.test\.tsx?$/,
    )
    return prefer(
      upstream.length ? upstream : testFilesUnder(`tests/ui/src/${dir}`, /\.test\.tsx$/),
    )
  }
  return prefer(testFilters(adapter, component).filter((file) => !file.endsWith('/')))
}

/** Whether the neutral layer has upstream tests for the component (`neutral-<adapter>` runs them). */
function hasNeutralSuite(component: string) {
  const dir = TEST_COMPONENT[component] ?? component
  return (
    !!dir &&
    (testFilesUnder(`tests/ui-upstream/react/src/${dir}`, /\.test\.tsx$/).length > 0 ||
      testFilesUnder(`tests/ui/src/${dir}`, /\.test\.tsx$/).length > 0)
  )
}

/**
 * Components whose adapter module only re-exports a `@hamur/ui-dom` subpath: the code lives in
 * `dom` and its test is there, so the adapter has nothing of its own to canary.
 */
const DOM_REEXPORT_TESTS: Record<string, string> = {
  'unstable-carousel-controls': 'packages/ui-dom/test/carouselControls.test.ts',
}

/** The dom test of a component whose `src/<id>/index.ts` is nothing but `export * from` lines. */
function domReexportTest(adapter: Adapter, component: string): string | undefined {
  const test = DOM_REEXPORT_TESTS[component]
  const index = join(ROOT, `packages/${packageDir(adapter)}/src/${component}/index.ts`)
  if (!test || !existsSync(join(ROOT, test)) || !existsSync(index)) return undefined
  const code = readFileSync(index, 'utf8')
    .split('\n')
    .filter((line) => line.trim() && !line.trim().startsWith('//'))
  return code.every((line) => /^export \* from '@hamur\/ui-dom\/[\w-]+'$/.test(line.trim()))
    ? test
    : undefined
}

function runCanary(adapter: Adapter, component: string, neutral = false, quick = false): Result {
  const target = targetFor(adapter, component)
  const base = { adapter, component, failed: 0, passed: 0, throwFailures: 0 }
  const domTest = domReexportTest(adapter, component)
  if (domTest) {
    return {
      ...base,
      status: 'reexport-only',
      note: `re-exports a dom subpath; no ${adapter} test, covered by ${domTest}`,
    }
  }
  if (!target) {
    return { ...base, status: 'error', note: 'component is not ported for this adapter' }
  }
  if (target.mode && target.mode !== (neutral ? 'neutral' : 'own')) {
    return {
      ...base,
      status: 'error',
      note: neutral ? 'canaried without --neutral' : 'canaried with --neutral only',
    }
  }
  const path = join(ROOT, target.file)
  const unlock = lockFile(path)
  const original = readFileSync(path, 'utf8')
  const restore = () => writeFileSync(path, original)
  const onSignal = () => {
    restore()
    unlock()
    process.exit(130)
  }
  process.once('SIGINT', onSignal)
  process.once('SIGTERM', onSignal)

  const reportFile = join(mkdtempSync(join(tmpdir(), 'canary-')), 'report.json')
  try {
    let patched: string
    if (target.insertAfter === 'top') {
      patched = `${THROW}\n${original}`
    } else {
      const match = target.insertAfter.exec(original)
      if (!match) {
        return { ...base, status: 'error', note: `insertion point not found in ${target.file}` }
      }
      const at = match.index + match[0].length
      patched = `${original.slice(0, at)}${THROW}\n${original.slice(at)}`
    }
    writeFileSync(path, patched)

    // The file-system module cache can hand back the unpatched module.
    const args = [
      'vitest',
      'run',
      '--config',
      'scripts/ui/vitest.config.mts',
      '--no-fsModuleCache',
      '--reporter=json',
      // The default reporter prints the errors that belong to no test (BN-656).
      '--reporter=default',
      `--outputFile.json=${reportFile}`,
    ]
    const env: Record<string, string | undefined> = {
      ...process.env,
      // Solid's projects read any value as a browser run and then leave out the `*.node.test.*`
      // and `*.jsdom.test.*` smoke files; `scripts/ui/test-all.ts` runs jsdom with an empty value too.
      // The web project is a browser project: its elements are the browser's.
      VITEST_ENV: adapter === 'solid' ? '' : adapter === 'web' ? 'chromium' : 'jsdom',
      TZ: 'UTC',
    }
    if (neutral) {
      // The upstream `.test.tsx` files of the component, run through the neutral JSX layer.
      args.push('--project', `neutral-${adapter}`)
      env.NEUTRAL_COMPONENTS = TEST_COMPONENT[component] ?? component
    } else if (adapter === 'react-next') {
      args.push('--project', 'react-next-upstream')
      env.HAMUR_COMPONENTS = TEST_COMPONENT[component] ?? component
    } else {
      const filters = target.tests ?? testFilters(adapter, component)
      if (filters.length === 0) {
        if (adapter !== 'react-next' && hasNeutralSuite(component)) {
          return {
            ...base,
            status: 'neutral-only',
            note: 'no own tests; canaried by --neutral',
          }
        }
        return { ...base, status: 'error', note: 'no test files match the component' }
      }
      args.push('--project', adapter, ...filters)
    }
    if (quick) {
      // A harness target's own filters are already its smallest run.
      const file = target.tests ? undefined : quickFile(adapter, component, neutral)
      if (!target.tests && !file) {
        return { ...base, status: 'error', note: 'no test file for --quick' }
      }
      if (file) {
        // In place of the own project's filters: the one file.
        if (!neutral && adapter !== 'react-next') args.splice(args.indexOf('--project') + 2)
        args.push(file)
      }
    }
    args.push('--testTimeout=10000', '--hookTimeout=10000')
    const execute = () =>
      spawnSync('bunx', args, {
        cwd: ROOT,
        env,
        encoding: 'utf8',
        maxBuffer: 256 * 1024 * 1024,
        timeout: quick ? 120_000 : 600_000,
      })
    const sawThrow = (r: ReturnType<typeof execute>) =>
      `${r.stdout}${r.stderr}`.includes(MARKER) ||
      (existsSync(reportFile) && readFileSync(reportFile, 'utf8').includes(MARKER))
    let run = execute()
    // A run that exits 1 with the throw nowhere in its output, report or errors was cut short
    // (BN-656): run it once more.
    const nothingFailed = () =>
      !existsSync(reportFile) || JSON.parse(readFileSync(reportFile, 'utf8')).numFailedTests === 0
    if (run.status !== 0 && !run.error && !sawThrow(run) && nothingFailed()) {
      run = execute()
    }
    if (run.error && (run.error as NodeJS.ErrnoException).code === 'ETIMEDOUT' && quick) {
      return { ...base, status: 'error', note: 'the --quick run hit its 120 s cap' }
    }

    if (!readFileSync(path, 'utf8').includes(MARKER)) {
      return {
        ...base,
        status: 'error',
        note: `the throw was gone from ${target.file} after the run`,
      }
    }
    if (!existsSync(reportFile)) {
      return { ...base, status: 'error', note: 'vitest wrote no report' }
    }
    const report = JSON.parse(readFileSync(reportFile, 'utf8'))
    let throwFailures = 0
    let unloadable = 0
    for (const file of report.testResults ?? []) {
      const tests = file.assertionResults ?? []
      if (file.status === 'failed' && tests.length === 0 && String(file.message).includes(MARKER)) {
        // The file failed to load, so none of its tests ran.
        unloadable += 1
      }
      for (const test of tests) {
        if (test.status === 'failed' && (test.failureMessages ?? []).join('\n').includes(MARKER)) {
          throwFailures += 1
        }
      }
    }
    // The throw of a part's setup can surface as an unhandled error outside any test: the run then
    // fails with no failed test in the report.
    const unhandled =
      run.status !== 0 &&
      throwFailures === 0 &&
      unloadable === 0 &&
      `${run.stdout}${run.stderr}`.includes(MARKER)
    const caught = throwFailures > 0 || unhandled
    const notes: string[] = []
    if (unloadable > 0) {
      notes.push(`${unloadable} test files fail to load`)
    }
    if (unhandled) {
      notes.push('the throw surfaced as an unhandled error, no test failed')
    }
    if (!caught && unloadable === 0 && run.status !== 0 && report.numFailedTests === 0) {
      notes.push(`vitest exited ${run.status} twice with no failed test and no throw in its output`)
    } else if (!caught && unloadable === 0) {
      notes.push('no test failed because of the throw')
    }
    return {
      ...base,
      // A file that fails to load proves nothing: no test reached the throw (BN-654).
      status: caught
        ? 'caught'
        : unloadable > 0
          ? 'load-only'
          : run.status !== 0 && report.numFailedTests === 0
            ? 'error'
            : 'HOLE',
      failed: report.numFailedTests,
      passed: report.numPassedTests,
      throwFailures,
      note: notes.join('; '),
    }
  } finally {
    restore()
    unlock()
    process.off('SIGINT', onSignal)
    process.off('SIGTERM', onSignal)
  }
}

/**
 * What is wrong with the targets, without running a test: a missing file, an `insertAfter` that
 * does not match, that ends mid-line, or that runs on into a second top-level declaration (the
 * expression slid past its part into another one).
 */
export function checkTargets(): string[] {
  const problems: string[] = []
  for (const adapter of ADAPTERS) {
    const ids = new Set(Object.keys(TARGETS[adapter]))
    if (adapter === 'solid') for (const id of solidComponents()) ids.add(id)
    if (adapter === 'react-next') for (const id of primitiveComponents()) ids.add(id)
    for (const id of ids) {
      const target = targetFor(adapter, id)
      const where = `${adapter}/${id}`
      if (!target) {
        problems.push(`${where}: no target`)
        continue
      }
      const path = join(ROOT, target.file)
      if (!existsSync(path)) {
        problems.push(`${where}: ${target.file} does not exist`)
        continue
      }
      if (target.insertAfter === 'top') continue
      const source = readFileSync(path, 'utf8')
      const match = target.insertAfter.exec(source)
      if (!match) {
        problems.push(`${where}: insertAfter does not match in ${target.file}`)
        continue
      }
      if (!match[0].endsWith('\n')) {
        problems.push(`${where}: insertAfter ends mid-line in ${target.file}`)
      }
      const [, ...rest] = match[0].split('\n')
      const next = rest.find((line) =>
        /^(export |function |class |abstract class |const |@)/.test(line),
      )
      if (next !== undefined) {
        problems.push(
          `${where}: insertAfter runs into another declaration (${next.trim()}) in ${target.file}`,
        )
      }
    }
  }
  return problems
}

export interface CanaryJob {
  adapter: Adapter
  component: string
}

/** The targets `--all` runs, in its order; `one` names the single component of a run without `--all`. */
export function canaryJobs(
  adapters: readonly Adapter[],
  one: string | undefined,
  neutral: boolean,
): CanaryJob[] {
  const jobs: CanaryJob[] = []
  for (const adapter of adapters) {
    // `--all` leaves out the harness targets of the other mode.
    const components =
      one === undefined
        ? [
            ...Object.keys(TARGETS[adapter]).filter((id) => {
              const mode = TARGETS[adapter][id].mode
              return !mode || mode === (neutral ? 'neutral' : 'own')
            }),
            ...(adapter === 'solid' ? solidComponents() : []),
          ]
        : [one]
    for (const component of components) jobs.push({ adapter, component })
  }
  return jobs
}

/** Every n-th job, so the shards of a run are disjoint, together complete, and mix fast and slow. */
export function shardOf<T>(jobs: readonly T[], index: number, count: number): T[] {
  return jobs.filter((_, i) => i % count === index - 1)
}

const DOCS_SITE = join(ROOT, 'apps/ui')

function runCommand(command: string, args: string[], cwd: string) {
  const out = spawnSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 })
  return { code: out.status ?? 1, text: `${out.stdout}${out.stderr}` }
}

/** One site canary: break the file, run the check that has to see it, restore the file. */
async function runSiteCanary(id: string) {
  const target = SITE_TARGETS[id]
  const path = join(ROOT, target.file)
  const unlock = lockFile(path)
  const original = readFileSync(path, 'utf8')
  const restore = () => writeFileSync(path, original)
  const onSignal = () => {
    restore()
    unlock()
    process.exit(130)
  }
  process.once('SIGINT', onSignal)
  process.once('SIGTERM', onSignal)
  try {
    const patched = target.patch(original)
    if (patched === null) return { id, caught: false, note: 'the patch does not apply' }
    const build = () => runCommand('bun', ['run', 'build'], DOCS_SITE)
    if (target.patchAt === 'after') {
      const clean = build()
      if (clean.code !== 0)
        return { id, caught: false, note: `the clean build failed\n${clean.text.slice(-800)}` }
    }
    writeFileSync(path, patched)
    // A docs target's check builds the site and serves it itself (`showcase-check.ts --docs`).
    const result =
      target.kind === 'build'
        ? build()
        : runCommand('bun', ['scripts/ui/showcase-check.ts', ...target.args], ROOT)
    const caught = result.code !== 0 && target.expect.test(result.text)
    return {
      id,
      caught,
      note: caught
        ? `exit ${result.code}, ${target.expect.exec(result.text)![0]}`
        : `exit ${result.code}, no ${target.expect}\n${result.text.slice(-800)}`,
    }
  } finally {
    restore()
    unlock()
    process.off('SIGINT', onSignal)
    process.off('SIGTERM', onSignal)
  }
}

async function siteMain(argv: string[]) {
  const named = argv.filter((arg) => !arg.startsWith('--'))
  const ids = named.length ? named : Object.keys(SITE_TARGETS)
  const unknown = ids.filter((id) => !SITE_TARGETS[id])
  if (unknown.length) {
    console.error(
      `unknown site canary ${unknown.join(', ')}; known: ${Object.keys(SITE_TARGETS).join(', ')}`,
    )
    process.exit(2)
  }
  await acquire(1, { label: `canary ${argv.join(' ')}`, priority: priorityOf('lane') })
  const results = []
  for (const id of ids) {
    await yieldIfWanted()
    console.log(`canary site/${id} ...`)
    const result = await runSiteCanary(id)
    results.push(result)
    console.log(`  ${result.caught ? 'caught' : 'HOLE'}: ${result.note}`)
  }
  console.log('\n| Site canary | Result | Note |\n| --- | --- | --- |')
  for (const r of results)
    console.log(`| ${r.id} | ${r.caught ? 'caught' : 'HOLE'} | ${r.note.split('\n')[0]} |`)
  process.exit(results.every((r) => r.caught) ? 0 : 1)
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--site')) return siteMain(argv.filter((arg) => arg !== '--site'))
  if (argv.includes('--check')) {
    const problems = [...checkTargets(), ...checkSiteTargets()]
    for (const problem of problems) console.error(problem)
    console.log(
      problems.length ? `canary --check: ${problems.length} stale targets` : 'canary --check: ok',
    )
    process.exit(problems.length ? 1 : 0)
  }
  const all = argv.includes('--all')
  const neutral = argv.includes('--neutral')
  // `--all` is always the full mode.
  const quick = argv.includes('--quick') && !all
  const shardAt = argv.indexOf('--shard')
  const shardArg = shardAt === -1 ? undefined : argv[shardAt + 1]
  const shardMatch = shardArg === undefined ? null : /^(\d+)\/(\d+)$/.exec(shardArg)
  const shard = shardMatch ? { index: Number(shardMatch[1]), count: Number(shardMatch[2]) } : null
  const positional = argv.filter(
    (arg, i) => !arg.startsWith('--') && (shardAt === -1 || i !== shardAt + 1),
  )
  const adapters = canaryAdapters(positional[0], neutral)
  const badShard =
    shardAt !== -1 && (!all || !shard || shard.index < 1 || shard.index > shard.count)
  if (
    adapters.some((adapter) => !ADAPTERS.includes(adapter)) ||
    (!all && !positional[1]) ||
    badShard
  ) {
    console.error(
      'Usage: bun scripts/ui/canary.ts <react-next|vue|svelte|angular|solid|web> <component> [--neutral] [--quick] | [adapter] --all [--neutral] [--shard <i>/<n>]',
    )
    process.exit(2)
  }
  // One browser slot (`scripts/ui/lib/lock.ts`) for the whole run: a long `--all` does not crowd a
  // parity run or the Chromium test processes.
  await acquire(1, { label: `canary ${argv.join(' ')}`, priority: priorityOf('lane') })
  const results: Result[] = []
  const jobs = canaryJobs(adapters, all ? undefined : positional[1], neutral)
  const mine = shard ? shardOf(jobs, shard.index, shard.count) : jobs
  if (shard)
    console.log(`canary shard ${shard.index}/${shard.count}: ${mine.length} of ${jobs.length}`)
  for (const { adapter, component } of mine) {
    await yieldIfWanted()
    console.log(`canary ${adapter}/${component} ...`)
    const result = runCanary(adapter, component, neutral, quick)
    results.push(result)
    console.log(
      `  ${result.status}: ${result.failed} failed (${result.throwFailures} with the canary message), ` +
        `${result.passed} passed${result.note ? `; ${result.note}` : ''}`,
    )
  }

  console.log('\n| Adapter | Component | Result | Failed | Passed | Note |')
  console.log('| --- | --- | --- | --- | --- | --- |')
  for (const r of results) {
    console.log(
      `| ${r.adapter} | ${r.component} | ${r.status} | ${r.failed} | ${r.passed} | ${r.note} |`,
    )
  }
  process.exit(
    results.every(
      (r) =>
        r.status === 'caught' ||
        r.status === 'neutral-only' ||
        r.status === 'reexport-only' ||
        r.status === 'load-only',
    )
      ? 0
      : 1,
  )
}

/**
 * Whether `component` has a canary target for `adapter` in the mode (`neutral` or own); for
 * `bun scripts/ui/verify.ts`, which picks the canaries of a routing change.
 */
export function hasTarget(adapter: string, component: string, neutral: boolean) {
  if (!ADAPTERS.includes(adapter as Adapter)) return false
  if (neutral && !NEUTRAL_ADAPTERS.includes(adapter as Adapter)) return false
  const target = targetFor(adapter as Adapter, component)
  if (!target || (target.mode && target.mode !== (neutral ? 'neutral' : 'own'))) return false
  // An adapter without own tests for the component (a new component tested only in the neutral
  // layer) has nothing to canary in the own mode.
  return (
    neutral ||
    adapter === 'react-next' ||
    !!target.tests ||
    testFilters(adapter as Adapter, component).length > 0
  )
}

if (import.meta.main) await main()
