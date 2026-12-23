import { expect, it, vi } from 'vitest'
import { act } from '@mui/internal-test-utils'
import { createRenderer, isJSDOM } from '#test-utils'
import { builders } from '../ssr-html/builders'
import { scenes } from './scenes'

interface PartDoc {
  name: string
  props: { name: string }[]
}

const config = Object.values(
  import.meta.glob<string>('../../../../packages/ui-react/vitest.config.mts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
)[0]
const docs = import.meta.glob<{ parts: PartDoc[] }>('../../../../scripts/ui/reports/docs/*.json', {
  eager: true,
})

/** `PRIMITIVE_COMPONENTS` of `packages/ui-react/vitest.config.mts` (BN-439). */
const COMPONENTS = [
  .../PRIMITIVE_COMPONENTS\s*=\s*new Set<string>\(\[([^\]]*)\]\)/
    .exec(config)![1]
    .matchAll(/'([^']+)'/g),
].map((match) => match[1])

const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter, at: number) => `${at ? '-' : ''}${letter.toLowerCase()}`)

/**
 * The `data-slot` of each part of a component that renders an element (its docs list `render`):
 * the component id for `Root` and for a part named like the component, `<id>-<part>` otherwise.
 */
function expected(id: string) {
  const { parts } = docs[`../../../../scripts/ui/reports/docs/${id}.json`]
  return parts
    .filter((part) => part.props.some((prop) => prop.name === 'render'))
    .map((part) => ({
      part: part.name,
      slot: part.name === 'Root' || kebab(part.name) === id ? id : `${id}-${kebab(part.name)}`,
    }))
}

/**
 * Parts whose element another primitive's slot renders, by component, with the value it carries:
 * another component's part (`DatePicker.Input` is `DateField.Input`, `Menu.Separator` renders a
 * Separator, the pickers' popup parts are Popover's) or a primitive of the component's own whose
 * name is not the component's (Accordion's item parts are `accordion-item-*`).
 */
const SHARED: Record<string, Record<string, string>> = {
  field: {
    Control: 'input',
  },
  drawer: {
    Indent: 'drawer-provider-indent',
    IndentBackground: 'drawer-provider-indent-background',
  },
  accordion: {
    Panel: 'accordion-item-panel',
    Header: 'accordion-item-header',
    Trigger: 'accordion-item-trigger',
  },
  menu: {
    Separator: 'separator',
  },
  'message-thread': {
    Author: 'message-thread-message-author',
    Time: 'message-thread-message-time',
    Body: 'message-thread-message-body',
    BranchPrevious: 'message-thread-branches-previous',
    BranchNext: 'message-thread-branches-next',
    BranchCount: 'message-thread-branches-count',
  },
  'phone-input': {
    Input: 'phone-input-control',
    Search: 'phone-input-input',
  },
  'otp-field': {
    Separator: 'separator',
  },
  'context-menu': {
    Separator: 'separator',
    SubmenuTrigger: 'menu-submenu-trigger',
  },
  'color-picker': {
    Close: 'popover-close',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Trigger: 'popover-trigger',
    ChannelInput: 'number-field-input',
    Swatch: 'color-swatch',
  },
  'json-tree-view': {
    Group: 'tree-group-panel',
  },
  tree: {
    Group: 'tree-group-panel',
  },
  'date-picker': {
    Calendar: 'calendar',
    Clear: 'date-field-clear',
    Close: 'popover-close',
    Control: 'date-field',
    Input: 'date-field-input',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Segment: 'date-field-segment',
    Trigger: 'popover-trigger',
  },
  'date-range-picker': {
    Calendar: 'range-calendar',
    Close: 'popover-close',
    Input: 'date-field-input',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Segment: 'date-field-segment',
    Trigger: 'popover-trigger',
  },
  'month-picker': {
    Calendar: 'month-calendar',
    Clear: 'month-field-clear',
    Close: 'popover-close',
    Control: 'month-field',
    Input: 'month-field-input',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Segment: 'month-field-segment',
    Trigger: 'popover-trigger',
  },
  'month-range-picker': {
    Calendar: 'month-range-calendar',
    Close: 'popover-close',
    Input: 'month-field-input',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Segment: 'month-field-segment',
    Trigger: 'popover-trigger',
  },
  'year-picker': {
    Calendar: 'year-calendar',
    Clear: 'year-field-clear',
    Close: 'popover-close',
    Control: 'year-field',
    Input: 'year-field-input',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Segment: 'year-field-segment',
    Trigger: 'popover-trigger',
  },
  'year-range-picker': {
    Calendar: 'year-range-calendar',
    Close: 'popover-close',
    Input: 'year-field-input',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Segment: 'year-field-segment',
    Trigger: 'popover-trigger',
  },
  'time-picker': {
    Clear: 'time-field-clear',
    Close: 'popover-close',
    Control: 'time-field',
    Input: 'time-field-input',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Segment: 'time-field-segment',
    Trigger: 'popover-trigger',
  },
  'announcement-banner': {
    Close: 'announcement-banner-item-close',
  },
  'table-of-contents': {
    Link: 'table-of-contents-item-link',
  },
  'bottom-navigation': {
    Link: 'bottom-navigation-item-link',
    Icon: 'bottom-navigation-item-icon',
    Label: 'bottom-navigation-item-label',
    Badge: 'bottom-navigation-item-badge',
  },
  'wheel-picker': {
    Item: 'wheel-picker-column-item',
  },
  'drill-down-menu': {
    Back: 'drill-down-menu-level-back',
    Title: 'drill-down-menu-level-title',
    List: 'drill-down-menu-level-list',
    Item: 'drill-down-menu-level-item',
    Link: 'drill-down-menu-level-link',
    Trigger: 'drill-down-menu-level-trigger',
  },
  'search-highlight': {
    Search: 'search-field',
  },
  'section-nav': {
    Link: 'section-nav-item-link',
  },
  sidebar: {
    MenuButton: 'sidebar-menu-item-button',
    MenuLabel: 'sidebar-menu-item-label',
    MenuBadge: 'sidebar-menu-item-badge',
    MenuAction: 'sidebar-menu-item-action',
    SubmenuTrigger: 'sidebar-menu-item-submenu-trigger',
    Submenu: 'sidebar-menu-item-submenu',
  },
  'time-range-picker': {
    Close: 'popover-close',
    Input: 'time-field-input',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Segment: 'time-field-segment',
    Trigger: 'popover-trigger',
  },
  'week-picker': {
    Calendar: 'week-calendar',
    Close: 'popover-close',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Trigger: 'popover-trigger',
  },
  'tree-select': {
    Arrow: 'popover-arrow',
    Backdrop: 'popover-backdrop',
    Group: 'tree-group-panel',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Trigger: 'popover-trigger',
  },
  cascader: {
    Arrow: 'popover-arrow',
    Backdrop: 'popover-backdrop',
    Popup: 'popover-popup',
    Portal: 'popover-portal',
    Positioner: 'popover-positioner',
    Trigger: 'popover-trigger',
  },
  'transfer-list': {
    ItemIndicator: 'transfer-list-list-item-indicator',
    Item: 'transfer-list-list-item',
    ItemText: 'transfer-list-list-item-text',
  },
  'media-player': {
    Volume: 'slider',
    VolumeControl: 'slider-control',
    VolumeIndicator: 'slider-indicator',
    VolumeThumb: 'slider-thumb',
    VolumeTrack: 'slider-track',
    Seek: 'slider',
    SeekControl: 'slider-control',
    SeekIndicator: 'slider-indicator',
    SeekThumb: 'slider-thumb',
    SeekTrack: 'slider-track',
  },
  spotlight: {
    Group: 'autocomplete-group',
    GroupLabel: 'autocomplete-group-label',
    Empty: 'autocomplete-empty',
    Input: 'autocomplete-input',
    Item: 'autocomplete-item',
    List: 'autocomplete-list',
    Separator: 'autocomplete-separator',
    Status: 'autocomplete-status',
  },
}

/**
 * Parts the test does not find: left out of the component's tree in `builders`, shown only in
 * another state, or with no element (Angular's Portal sits on an `ng-template`).
 */
const UNSHOWN: Record<string, string[]> = {
  citation: ['Viewport', 'Previous', 'Next'],
  popover: ['Viewport'],
  avatar: ['Fallback', 'Image'],
  repeater: ['Undo'],
  progress: ['Label'],
  meter: ['Label'],
  checkbox: ['Indicator'],
  radio: ['Indicator'],
  slider: ['Label'],
  field: ['Error', 'Item'],
  fieldset: ['Legend'],
  'number-field': ['ScrubAreaCursor'],
  'otp-field': ['Input', 'Separator'],
  tooltip: ['Viewport'],
  'truncated-text': ['Portal', 'Positioner', 'Popup', 'Arrow'],
  'preview-card': ['Viewport'],
  'alert-dialog': ['Viewport'],
  toast: ['Arrow', 'Portal', 'Positioner'],
  accordion: ['Panel'],
  'scroll-area': ['Corner', 'Scrollbar', 'Thumb'],
  listbox: ['Empty', 'ItemIndicator'],
  menu: ['Arrow', 'Backdrop', 'Clear', 'Empty', 'Input', 'List', 'Viewport'],
  'context-menu': ['Arrow', 'Backdrop'],
  select: ['ItemIndicator', 'ScrollDownArrow', 'ScrollUpArrow'],
  combobox: [
    'Arrow',
    'Backdrop',
    'Chip',
    'ChipRemove',
    'Chips',
    'Clear',
    'Group',
    'GroupLabel',
    'ItemIndicator',
    'Label',
    'Row',
    'Separator',
    'Status',
  ],
  autocomplete: ['Arrow', 'Backdrop', 'Clear', 'Group', 'GroupLabel', 'Row', 'Separator', 'Status'],
  'navigation-menu': ['Arrow', 'Backdrop', 'Content', 'Popup', 'Portal', 'Positioner', 'Viewport'],
  'search-field': ['Clear'],
  'currency-input': ['Symbol'],
  editable: ['CancelTrigger', 'EditTrigger', 'Input', 'SubmitTrigger'],
  clipboard: ['Label'],
  'qr-code': ['DownloadTrigger', 'Overlay'],
  'meter-group': ['Label'],
  'progress-group': ['Label'],
  breadcrumb: ['Ellipsis'],
  'segment-group': ['Indicator'],
  timer: ['Label', 'Segment', 'SegmentLabel', 'Separator'],
  carousel: ['AutoplayControl', 'Tab', 'TabList'],
  marquee: ['PlayControl'],
  'angle-slider': ['Label'],
  'tag-group': ['Empty'],
  'tags-input': ['Clear', 'Tag', 'TagContent', 'TagEditInput', 'TagRemove', 'TagText'],
  'color-picker': ['Close', 'Popup', 'Portal', 'Positioner', 'Trigger'],
  'file-upload': [
    'Clear',
    'Item',
    'ItemError',
    'ItemName',
    'ItemPreview',
    'ItemRemove',
    'ItemSize',
    'Trigger',
  ],
  'mention-input': [
    'Arrow',
    'Empty',
    'Group',
    'GroupLabel',
    'Item',
    'List',
    'Popup',
    'Portal',
    'Positioner',
    'Row',
    'Separator',
  ],
  'token-field': [
    'Arrow',
    'Empty',
    'Group',
    'GroupLabel',
    'Item',
    'List',
    'Popup',
    'Portal',
    'Positioner',
    'Row',
    'Separator',
  ],
  'phone-input': [
    'Empty',
    'Group',
    'GroupLabel',
    'Item',
    'ItemIndicator',
    'List',
    'Popup',
    'Portal',
    'Positioner',
    'Search',
    'Separator',
    'Status',
    'Value',
  ],
  'date-field': ['Clear'],
  'date-time-field': ['Clear'],
  'time-field': ['Clear'],
  'duration-field': ['Clear'],
  'month-field': ['Clear'],
  'year-field': ['Clear'],
  'image-cropper': ['Area', 'Grid', 'Handle'],
  'infinite-scroll': ['Article', 'Error', 'Loading'],
  'grid-list': ['Empty', 'Group', 'GroupLabel', 'ItemIndicator'],
  'emoji-picker': ['Empty', 'Error', 'Loading', 'SearchClear'],
  'time-picker': ['ColumnLabel'],
  'time-range-picker': ['ColumnLabel'],
  'sortable-list': ['Handle', 'Item', 'MoveButton'],
  tree: ['Empty', 'Group', 'ItemIndicator'],
  'json-tree-view': ['Key'],
  calendar: ['Month', 'MonthGrid', 'Year', 'YearGrid'],
  'range-calendar': ['Month', 'MonthGrid', 'Year', 'YearGrid'],
  'month-calendar': ['Year', 'YearGrid'],
  'month-range-calendar': ['Year', 'YearGrid'],
  'tree-select': ['Arrow', 'Backdrop', 'Empty', 'Group', 'ItemIndicator'],
  cascader: ['Arrow', 'Backdrop', 'Clear', 'Empty', 'ItemIndicator'],
  scheduler: ['Agenda', 'AgendaDay', 'AgendaHeading', 'Empty', 'MoreButton', 'Placeholder'],
  'transfer-list': ['Filter', 'ItemIndicator'],
  'data-table': ['Caption', 'CheckboxIndicator', 'Empty', 'RowCheckbox', 'SelectAllCheckbox'],
  treegrid: ['Caption', 'CheckboxIndicator', 'Empty', 'Footer', 'RowCheckbox', 'SelectAllCheckbox'],
  tour: ['Arrow', 'Spotlight'],
  'media-player': [
    'Error',
    'Volume',
    'VolumeControl',
    'VolumeIndicator',
    'VolumeThumb',
    'VolumeTrack',
  ],
  spotlight: ['Description', 'Group', 'GroupLabel', 'Separator', 'Viewport'],
  lightbox: ['AutoplayControl', 'Caption', 'FullscreenButton'],
  'calendar-heatmap': ['Caption'],
  'availability-grid': ['Caption'],
  'loading-overlay': ['Overlay'],
  'alphabet-index': ['Bubble'],
  // jsdom cannot record, so there the Error is shown.
  'voice-recorder': isJSDOM ? ['Audio'] : ['Audio', 'Error'],
  'camera-capture': [
    'CaptureTrigger',
    'ConfirmTrigger',
    'DeviceSelect',
    'ErrorMessage',
    'Preview',
    'RetakeTrigger',
    'StopTrigger',
    'Video',
  ],
}

/** Props a tree needs beyond its defaults (a value to draw). */
const PROPS: Record<string, Record<string, unknown>> = {
  'qr-code': { value: 'https://base-ui.com' },
  'rolling-number': { value: 1234 },
  'meter-group': { value: [30, 20] },
  // The tree without its Portal, which `UNSHOWN` lists; the builder's default is the Portal path.
  toast: { inPlace: true },
  // The Brand is in the Number's Field.Description.
  'payment-card': { field: true },
  // The Still is rendered only for an image that loads.
  'animated-image': {
    src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  },
  // JumpToEnd is rendered only while released.
  log: { defaultFollowing: false },
  repeater: { defaultValue: ['a'] },
  'message-thread': { defaultFollowing: false },
}

const FRAMEWORKS: Record<string, string> = {
  'react-next-upstream': 'react',
  'neutral-vue': 'vue',
  'neutral-svelte': 'svelte',
  'neutral-angular': 'angular',
  'neutral-solid': 'solid',
}

/** A list's parts in this framework: `Part` in every one, `Part (vue, solid)` in those named. */
const inFramework = (entries: string[], framework: string) =>
  entries.flatMap((entry) => {
    const [, part, only] = /^(\w+)(?: \(([^)]*)\))?$/.exec(entry)!
    return only === undefined || only.split(', ').includes(framework) ? [part] : []
  })

const { render } = createRenderer()

const has = (name: string) => document.querySelector(`[data-slot="${name}"]`) !== null

it.for(COMPONENTS.map((id) => ({ id })))(
  'renders every part of $id with its data-slot (decision 90)',
  async ({ id }, { task }) => {
    const framework = FRAMEWORKS[(task.file.projectName ?? '').replace(/ \(chromium\)$/, '')]
    expect(framework).toBeDefined()
    // A tree that leaves out a part another one needs warns; the test reads the attributes only.
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    // The browser's report of a resize the Virtualizer measures in the same frame.
    const error = console.error
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      if (!/ResizeObserver loop/.test(String(args[0]))) error(...args)
    })
    const build = builders[id]
    expect(build, `no builder for ${id}`).toBeDefined()
    const parts = expected(id)
    const opens = docs[`../../../../scripts/ui/reports/docs/${id}.json`].parts.some(
      (part) => part.name === 'Root' && part.props.some((prop) => prop.name === 'open'),
    )
    await render(build({ ...(opens && { open: true }), ...PROPS[id] }))
    const shared = Object.fromEntries(
      Object.entries(SHARED[id] ?? {})
        .filter(([key]) => inFramework([key], framework).length > 0)
        .map(([key, slot]) => [inFramework([key], framework)[0], slot]),
    )
    const unshown = inFramework(UNSHOWN[id] ?? [], framework)
    if (globalThis.process?.env.DATA_SLOT_REPORT) {
      const present = [...document.querySelectorAll('[data-slot]')].map((e) =>
        e.getAttribute('data-slot'),
      )
      console.info(
        `DATA_SLOT ${JSON.stringify({ framework, id, missing: parts.filter((p) => !has(p.slot)).map((p) => p.part), present: [...new Set(present)] })}`,
      )
    }
    expect(
      parts
        .filter(({ part }) => !(part in shared) && !unshown.includes(part))
        .filter(({ slot }) => !has(slot))
        .map(({ part, slot }) => `${part}: ${slot}`),
    ).toEqual([])
    expect(
      Object.entries(shared).filter(([part, slot]) => !unshown.includes(part) && !has(slot)),
    ).toEqual([])
    // An entry goes once the tree renders the part with its own value; the lists are jsdom's (a
    // browser lays out and shows more, Tour's Arrow).
    if (isJSDOM) {
      expect(parts.filter(({ part, slot }) => unshown.includes(part) && has(slot))).toEqual([])
    }
  },
)

/**
 * Parts no scene shows yet, with the reason; `UNSHOWN` lists them for every part the default trees
 * leave out, and each one is in a scene's `parts` or here.
 */
const UNREACHED: Record<string, Record<string, string>> = {
  repeater: {
    Undo: 'rendered only after a row is removed',
  },
  'phone-input': {
    Group: 'the list is flat: the countries are not grouped',
    GroupLabel: 'the list is flat: the countries are not grouped',
    ItemIndicator: 'a country is picked from the list, which keeps no selected mark',
    Separator: 'the list is flat: the countries are not grouped',
    Status: 'the picker announces no status of its own',
  },
}
function frameworkOf(task: { file: { projectName?: string } }) {
  const framework = FRAMEWORKS[(task.file.projectName ?? '').replace(/ \(chromium\)$/, '')]
  expect(framework).toBeDefined()
  return framework
}

/** The `data-slot` of a part: its entry in `SHARED` for the framework, else the component's rule. */
function slotOf(id: string, part: string, framework: string) {
  const shared = Object.entries(SHARED[id] ?? {}).find(
    ([key]) => inFramework([key], framework)[0] === part,
  )
  if (shared) return shared[1]
  return part === 'Root' || kebab(part) === id ? id : `${id}-${kebab(part)}`
}

const sceneRows = Object.entries(scenes).flatMap(([id, list]) =>
  list.map((scene, index) => ({ id, index, scene, name: `${id} scene ${index + 1}` })),
)

it.for(sceneRows)(
  'shows $scene.parts of $name with their data-slot',
  async (row, { task, skip }) => {
    const { id, scene } = row
    const framework = frameworkOf(task)
    if (scene.browser && isJSDOM) skip()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = console.error
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      if (!/ResizeObserver loop/.test(String(args[0]))) error(...args)
    })
    const opens = docs[`../../../../scripts/ui/reports/docs/${id}.json`].parts.some(
      (part) => part.name === 'Root' && part.props.some((prop) => prop.name === 'open'),
    )
    const restore = scene.setup?.()
    try {
      const { user } = await render(
        scene.tree
          ? scene.tree()
          : builders[id]({ ...(opens && { open: true }), ...PROPS[id], ...scene.props }),
      )
      await scene.act?.({ user })
      if (scene.browser) {
        // What a browser loads (an image, a media error) lands in a state update, so React needs it inside act.
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 500))
        })
      }
      const wanted = inFramework(scene.parts, framework)
      try {
        await vi.waitFor(
          () => {
            expect(
              wanted
                .map((part) => ({ part, slot: slotOf(id, part, framework) }))
                .filter(({ slot: name }) => !has(name))
                .map(({ part, slot: name }) => `${part}: ${name}`)
                .join(', '),
            ).toBe('')
          },
          { timeout: 1500 },
        )
      } finally {
        if (globalThis.process?.env.DATA_SLOT_REPORT) {
          const present = [
            ...new Set(
              [...document.querySelectorAll('[data-slot]')].map((e) => e.getAttribute('data-slot')),
            ),
          ]
          console.info(`DATA_SCENE ${JSON.stringify({ framework, name: row.name, present })}`)
        }
      }
    } finally {
      restore?.()
    }
  },
)

it.for(COMPONENTS.map((id) => ({ id })))(
  'a scene shows every part of $id the default tree leaves out',
  ({ id }, { task }) => {
    const framework = frameworkOf(task)
    const shown = (scenes[id] ?? []).flatMap((scene) => inFramework(scene.parts, framework))
    const unreached = inFramework(Object.keys(UNREACHED[id] ?? {}), framework)
    const covered = [...shown, ...unreached]
    if (globalThis.process?.env.DATA_SLOT_REPORT) {
      const left = inFramework(UNSHOWN[id] ?? [], framework)
      console.info(
        `DATA_COVER ${JSON.stringify({ framework, id, left: left.length, shown: left.filter((part) => shown.includes(part)).length, unreached: left.filter((part) => unreached.includes(part)).length })}`,
      )
    }
    expect(
      inFramework(UNSHOWN[id] ?? [], framework)
        .filter((part) => !covered.includes(part))
        .join(', '),
    ).toBe('')
  },
)
