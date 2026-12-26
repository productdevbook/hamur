import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { compareNames, cvaVariants, exportedNames, fixtureSource, loadFixture } from '../names.ts'

// docs/design/10-ui.md, Compatibility: the React file of every `registry:ui` item exports shadcn
// base-vega's names, and its shared style module holds the variant keys of base-vega's `cva`s.
const UI = join(dirname(fileURLToPath(import.meta.url)), '../..')

function source(path: string) {
  return readFileSync(join(UI, path), 'utf8')
}

const all = registry
  .filter((entry) => entry.type === 'registry:ui' && entry.ready.includes('react'))
  .map((entry) => ({ name: entry.name, file: entry.files.react![0].path }))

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
  'week-calendar',
  'week-picker',
  'treegrid',
  'json-tree-view',
  'calendar-heatmap',
  'sortable-list',
  'month-calendar',
  'month-range-calendar',
  'year-calendar',
  'year-range-calendar',
  'month-picker',
  'month-range-picker',
  'year-picker',
  'year-range-picker',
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

// shadcn names an item has no counterpart for (10 · As built, BN-324): base-vega's `form` has no
// files, so its fixture is new-york-v4's, whose `useFormField` reads react-hook-form's state.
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
  // The calendar's header and grids, which the range calendar and the pickers' calendars draw too.
  calendar: [
    'CalendarContent',
    'CalendarMonth',
    'CalendarMonthGrid',
    'CalendarViewTrigger',
    'CalendarYear',
    'CalendarYearGrid',
  ],
}

// Base UI-only items that are one composed component, not one name per part: the Calendar's markup
// on the range Root (docs/design/10-ui.md, As built, calendar items).
const composed: Record<string, string[]> = {
  'range-calendar': ['RangeCalendar'],
  'month-range-calendar': ['MonthRangeCalendar'],
  'year-range-calendar': ['YearRangeCalendar'],
}

const ownAdded: Record<string, string[]> = {
  'transfer-list': ['TransferListActions'],
  popconfirm: ['PopconfirmFooter', 'PopconfirmHeader'],
  lightbox: ['LightboxBar', 'LightboxStage'],
  'month-calendar': ['MonthCalendarContent'],
  'year-calendar': ['YearCalendarContent'],
  'week-calendar': ['WeekCalendarContent'],
}

// Items shadcn has no registry item for, only a guide (10 · As built, BN-325): no fixture to match.
const noFixture = ['data-table']

const items = all.filter(
  (item) => !baseUiOnly.includes(item.name) && !noFixture.includes(item.name),
)
const ownItems = all.filter((item) => baseUiOnly.includes(item.name))

/** `number-field` → `NumberField`. */
function pascal(name: string) {
  return name.replace(/(?:^|-)([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

describe('React names against shadcn base-vega', () => {
  it('covers every React registry:ui item, each with one file and a fixture', () => {
    expect(items.map((item) => item.name)).toContain('input-group')
    expect(items.map((item) => item.name)).toContain('select')
    for (const { name, file } of items) {
      expect(file).toBe(`react/${name}.tsx`)
      expect(loadFixture(name).item.name).toBe(name)
    }
  })

  it.each(items)('$file exports the names of base-vega $name', ({ name, file }) => {
    const theirs = exportedNames(fixtureSource(loadFixture(name)))
    expect(compareNames(exportedNames(source(file)), theirs)).toEqual({
      missing: dropped[name] ?? [],
      extra: added[name] ?? [],
    })
  })

  it.each(items)(
    'the style module of $name has the cva variant keys of base-vega $name',
    ({ name }) => {
      const path = `styles/${name}.ts`
      const ours = existsSync(join(UI, path)) ? cvaVariants(source(path)) : {}
      expect(ours).toEqual(cvaVariants(fixtureSource(loadFixture(name))))
    },
  )

  it('names the Base UI-only items and data-table, which have no base-vega fixture', () => {
    expect(ownItems.map((item) => item.name)).toEqual(baseUiOnly)
    expect(all.map((item) => item.name)).toEqual(expect.arrayContaining(noFixture))
    for (const name of [...baseUiOnly, ...noFixture]) {
      expect(existsSync(join(UI, `./test/fixtures/shadcn/${name}.json`))).toBe(false)
    }
  })

  // `NumberField` for the Root part and `NumberField<Part>` for each other part of
  // `@hamur/ui-react/number-field`; a component without parts exports its own name.
  it.each(ownItems.filter((item) => !(item.name in composed)))(
    '$file exports one name per Base UI part of $name',
    async ({ name, file }) => {
      const component = pascal(name)
      const module: Record<string, unknown> = await import(`@hamur/ui-react/${name}`)
      const primitive = module[component] as Record<string, unknown>
      // `createHandle`, Masked Input's `format` and `conform`, Week Calendar's `ISO_WEEK_RULE`, `Handle`
      // and the `*DataAttributes` namespaces are the primitive's own, not parts to style; Image
      // Cropper's and Sortable List's Handle are parts.
      const parts =
        'Root' in primitive
          ? Object.keys(primitive).filter(
              (part) =>
                /^[A-Z][a-z]/.test(part) &&
                !part.endsWith('DataAttributes') &&
                (part !== 'Handle' ||
                  component === 'ImageCropper' ||
                  component === 'ImageCompare' ||
                  component === 'Repeater' ||
                  component === 'SortableList'),
            )
          : ['Root']
      const theirs = parts.map((part) => (part === 'Root' ? component : `${component}${part}`))
      expect(compareNames(exportedNames(source(file)), theirs.toSorted())).toEqual({
        missing: [],
        extra: ownAdded[name] ?? [],
      })
    },
  )

  it.each(Object.entries(composed))('exports %s as %j and nothing else', (name, names) => {
    const file = ownItems.find((item) => item.name === name)!.file
    expect(exportedNames(source(file))).toEqual(names)
  })
})
