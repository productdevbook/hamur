import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { compareNames, cvaVariants, exportedNames, fixtureSource, loadFixture } from '../names.ts'

// docs/design/10-ui.md, Compatibility: the Svelte parts export shadcn's names, the same as the
// React item's, and their variants come from the shared style module.
const UI = join(import.meta.dirname, '../..')
const read = (path: string) => readFileSync(join(UI, path), 'utf8')
// A part's `data-slot`, written as an attribute or as the `slot` of a useRender state.
const slots = (source: string) =>
  [...source.matchAll(/data-slot="([a-z-]+)"|\bslot: '([a-z-]+)'/g)]
    .map((match) => match[1] ?? match[2])
    .toSorted()

// Every Svelte `registry:ui` item.
const items = registry
  .filter((entry) => entry.type === 'registry:ui' && entry.ready.includes('svelte'))
  .map((entry) => ({
    name: entry.name,
    files: entry.files.svelte!.map((file) => file.path),
    react: entry.files.react![0].path,
  }))

// Base UI components without a base-vega item take Base UI's ID as slug (BN-331, question 10).
const baseUiOnly = [
  'checkbox-group',
  'segment-group',
  'number-field',
  'meter',
  'toolbar',
  'rating',
  'rating-display',
  'file-upload',
  'color-picker',
  'color-swatch',
  'color-swatch-picker',
  'tree',
  'tree-select',
  'grid-list',
  'range-calendar',
  'date-picker',
  'date-range-picker',
  'time-picker',
  'time-range-picker',
  'month-calendar',
  'month-range-calendar',
  'year-calendar',
  'year-range-calendar',
  'month-picker',
  'month-range-picker',
  'year-picker',
  'year-range-picker',
  'week-calendar',
  'week-picker',
  'treegrid',
  'json-tree-view',
  'calendar-heatmap',
  'sortable-list',
  'date-field',
  'time-field',
  'date-time-field',
  'month-field',
  'year-field',
  'listbox',
  'transfer-list',
  'stepper',
  'password-input',
  'masked-input',
  'currency-input',
  'textarea-autosize',
  'tags-input',
  'tag-group',
  'tour',
  'editable',
  'search-field',
  'cascader',
  'image-cropper',
  'signature-pad',
  'focus-trap',
  'meter-group',
  'progress-group',
  'angle-slider',
  'clipboard',
  'qr-code',
  'timer',
  'floating-panel',
  'marquee',
  'media-player',
  'scheduler',
  'lightbox',
  'image-compare',
  'agent-avatar',
  'emoji-picker',
  'phone-input',
  'mention-input',
  'popconfirm',
  'skip-nav-link',
  'overflow-list',
  'alphabet-index',
  'announcement-banner',
  'bottom-navigation',
  'drill-down-menu',
  'header',
  'link-card',
  'list-detail',
  'save-bar',
  'section-nav',
  'table-of-contents',
  'animated-image',
  'camera-capture',
  'citation',
  'inline-completion',
  'log',
  'message-thread',
  'reasoning-disclosure',
  'stories',
  'voice-recorder',
  'zoomable-view',
  'infinite-scroll',
  'autocomplete',
  'spotlight',
  'prompt-input',
  'duration-field',
  'loading-overlay',
  'payment-card',
  'swipe-actions',
  'search-highlight',
  'truncated-text',
  'wheel-picker',
  'repeater',
  'availability-grid',
  'token-field',
]
// Items shadcn has no registry item for, only a guide (10 · As built, BN-325): no fixture to match,
// so their names are checked against the React file alone, as in test/react/names.test.ts.
const noFixture = ['data-table']

// shadcn names an item has no counterpart for (10 · As built, BN-324), as in
// test/react/names.test.ts: base-vega's `form` has no files, so its fixture is new-york-v4's,
// whose `useFormField` reads react-hook-form's state.
const dropped: Record<string, string[]> = { form: ['useFormField'] }

const added: Record<string, string[]> = {
  breadcrumb: ['BreadcrumbCollection'],
  carousel: ['CarouselAutoplayControl', 'CarouselTab', 'CarouselTabList'],
  combobox: ['ComboboxRow', 'ComboboxStatus', 'ComboboxTriggerLabel'],
  'context-menu': ['ContextMenuLinkItem'],
  drawer: ['DrawerSwipeArea'],
  'dropdown-menu': [
    'DropdownMenuClear',
    'DropdownMenuEmpty',
    'DropdownMenuFilterProvider',
    'DropdownMenuInput',
    'DropdownMenuLinkItem',
    'DropdownMenuList',
  ],
  field: ['FieldItem', 'FieldValidity'],
  menubar: ['MenubarLinkItem'],
  pagination: ['PaginationController'],
  popover: ['PopoverClose'],
  select: ['SelectTriggerLabel'],
  sidebar: [
    'SidebarGroupTrigger',
    'SidebarNav',
    'SidebarResizeHandle',
    'SidebarSubmenu',
    'SidebarSubmenuTrigger',
    'SidebarSwipeArea',
  ],
  slider: ['SliderLabel', 'SliderValue'],
  toast: ['ToastArrow', 'ToastPositioner'],
  // The header and grids the Root, RangeCalendar and the pickers' calendars share.
  calendar: [
    'CalendarContent',
    'CalendarMonth',
    'CalendarMonthGrid',
    'CalendarViewTrigger',
    'CalendarYear',
    'CalendarYearGrid',
  ],
}

// Roots that render no element (`Dialog.Root`, `Menu.Root`, `Tooltip.Provider`, …).
const elementless = [
  'dialog',
  'combobox-value',
  'combobox-collection',
  'alert-dialog',
  'sheet',
  'popover',
  'tooltip-provider',
  'tooltip',
  'hover-card',
  'dropdown-menu',
  'dropdown-menu-sub',
  'context-menu',
  'context-menu-sub',
  'menubar-menu',
  'menubar-sub',
  // Group 2d (BN-323): `Drawer.Root` renders no element. (React's ToastProvider passes no slot.)
  'drawer',
  'lightbox',
]

describe('Svelte names', () => {
  it('covers every Svelte registry:ui item, each in svelte/<name>/ with an index.ts', () => {
    expect(items.map((item) => item.name)).toEqual(
      expect.arrayContaining([
        'input-group',
        'card',
        'combobox',
        'number-field',
        'menubar',
        'tabs',
      ]),
    )
    for (const { name, files } of items) {
      expect(files).toContain(`svelte/${name}/index.ts`)
      for (const file of files) expect(file.startsWith(`svelte/${name}/`)).toBe(true)
    }
  })

  it.each(
    items.filter((item) => !baseUiOnly.includes(item.name) && !noFixture.includes(item.name)),
  )('svelte/$name exports the names of shadcn base-vega and the React item', ({ name, react }) => {
    const ours = exportedNames(read(`svelte/${name}/index.ts`))
    expect(compareNames(ours, exportedNames(fixtureSource(loadFixture(name))))).toEqual({
      missing: dropped[name] ?? [],
      extra: added[name] ?? [],
    })
    expect(ours).toEqual(exportedNames(read(react)))
  })

  // No base-vega item: the React file's names, one per Base UI part (test/react/names.test.ts).
  it.each(items.filter((item) => [...baseUiOnly, ...noFixture].includes(item.name)))(
    'svelte/$name exports the names of the React item, which has no base-vega fixture',
    ({ name, react }) => {
      expect([...baseUiOnly, ...noFixture]).toContain(name)
      expect(exportedNames(read(`svelte/${name}/index.ts`))).toEqual(exportedNames(read(react)))
    },
  )

  it.each(items)('svelte/$name has one file per exported component', ({ name, files }) => {
    const index = read(`svelte/${name}/index.ts`)
    const exported = [...index.matchAll(/'\.\/([a-z-]+\.svelte)'/g)].map((m) => m[1])
    expect(exported.toSorted()).toEqual(
      files
        .filter((file) => file.endsWith('.svelte'))
        .map((file) => file.split('/').pop())
        .toSorted(),
    )
  })

  // shadcn-svelte keeps a component's `cva` in its `<script module>` and exports it from there.
  it.each([
    { name: 'button', variants: 'buttonVariants' },
    { name: 'toggle', variants: 'toggleVariants' },
  ])(
    'takes $variants, with shadcn base-vega variant keys, from styles/$name.ts',
    ({ name, variants }) => {
      const module = /<script lang="ts" module>([\s\S]*?)<\/script>/.exec(
        read(`svelte/${name}/${name}.svelte`),
      )
      expect(module).not.toBeNull()
      expect(module![1]).toContain(`import { ${variants} } from '../../styles/${name}.ts'`)
      expect(module![1]).toContain(`export { ${variants} }`)
      expect(cvaVariants(read(`styles/${name}.ts`))).toEqual(
        cvaVariants(fixtureSource(loadFixture(name))),
      )
    },
  )

  it.each(items)('gives the Svelte files of $name the data-slots of the React part', (item) => {
    const svelte = item.files.flatMap((path) => slots(read(path)))
    // `Dialog.Root`, `Combobox.Value` and `Combobox.Collection` render no element, so the Svelte
    // parts take no data-slot (as in Vue); React passes one that goes nowhere.
    const react = slots(read(item.react)).filter((slot) => !elementless.includes(slot))
    expect([...new Set(svelte)].toSorted()).toEqual([...new Set(react)].toSorted())
  })
})
