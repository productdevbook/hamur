import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { compareNames, cvaVariants, exportedNames, fixtureSource, loadFixture } from '../names.ts'
import { registry } from '../../registry.ts'

// docs/design/10-ui.md, Compatibility: the Solid files (React's flat layout) export shadcn
// base-vega's names, the same as the React files, and take their variants from the shared style
// module.
const UI = join(import.meta.dirname, '../..')
const read = (path: string) => readFileSync(join(UI, path), 'utf8')

const all = registry
  .filter((entry) => entry.type === 'registry:ui' && entry.ready.includes('solid'))
  .map((entry) => ({
    name: entry.name,
    solid: entry.files.solid![0].path,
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
  // The header and grids every calendar item draws, which the pickers' calendars reuse.
  calendar: [
    'CalendarContent',
    'CalendarMonth',
    'CalendarMonthGrid',
    'CalendarViewTrigger',
    'CalendarYear',
    'CalendarYearGrid',
  ],
}

// Base UI-only items that export a composed component, not one name per part: the RangeCalendar is
// the Calendar's markup on the range Root, so the Calendar's parts are not repeated under its name.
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

// Items shadcn has no registry item for, only a guide (10 · As built, BN-325): no fixture to match,
// so their names are checked against the React file alone, as in test/react/names.test.ts.
const noFixture = ['data-table']

const items = all.filter(
  (item) => !baseUiOnly.includes(item.name) && !noFixture.includes(item.name),
)
const ownItems = all.filter((item) => baseUiOnly.includes(item.name) && !(item.name in composed))
const composedItems = all.filter((item) => item.name in composed)
const unmatched = all.filter((item) => noFixture.includes(item.name))

/** `number-field` → `NumberField`. */
function pascal(name: string) {
  return name.replace(/(?:^|-)([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

describe('Solid names', () => {
  it('covers every React registry:ui item, each with one file', () => {
    expect(all.map((item) => item.name)).toEqual(
      registry
        .filter((entry) => entry.type === 'registry:ui' && entry.ready.includes('react'))
        .map((entry) => entry.name),
    )
    expect(all.map((item) => item.name)).toEqual(
      expect.arrayContaining([
        'button',
        'dialog',
        'card',
        'input-group',
        'aspect-ratio',
        'select',
        'combobox',
        'field',
        'number-field',
        'alert-dialog',
        'sheet',
        'popover',
        'tooltip',
        'hover-card',
        'dropdown-menu',
        'context-menu',
        'menubar',
        'navigation-menu',
        'accordion',
        'collapsible',
        'tabs',
        'avatar',
        'progress',
        'meter',
        'scroll-area',
        'toolbar',
        'toast',
        'drawer',
        'input-otp',
        'command',
        'form',
        'sidebar',
        'carousel',
        'data-table',
        'chart',
      ]),
    )
    expect(unmatched.map((item) => item.name)).toEqual(noFixture)
    for (const { name, solid } of all) expect(solid).toBe(`solid/${name}.tsx`)
  })

  it.each(items)(
    '$solid exports the names of shadcn base-vega $name and the React item',
    ({ name, solid, react }) => {
      const ours = exportedNames(read(solid))
      expect(compareNames(ours, exportedNames(fixtureSource(loadFixture(name))))).toEqual({
        missing: dropped[name] ?? [],
        extra: added[name] ?? [],
      })
      expect(ours).toEqual(exportedNames(read(react)))
    },
  )

  it.each(unmatched)('$solid exports the names of the React item', ({ solid, react }) => {
    expect(exportedNames(read(solid))).toEqual(exportedNames(read(react)))
  })

  // `NumberField` for the Root part and `NumberField<Part>` for each other part of
  // `@hamur/ui-solid/number-field`; a component without parts exports its own name.
  it.each(ownItems)(
    '$solid exports one name per Base UI part of $name, as the React item',
    async ({ name, solid, react }) => {
      const component = pascal(name)
      const module: Record<string, unknown> = await import(`@hamur/ui-solid/${name}`)
      const primitive = module[component] as Record<string, unknown>
      // `createHandle`, Masked Input's `format` and `conform`, Week Calendar's `ISO_WEEK_RULE`, and
      // `Handle` and the `*DataAttributes` namespaces are the primitive's own, not parts to style; Image Cropper's and Sortable List's
      // Handle are parts.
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
      const ours = exportedNames(read(solid))
      expect(compareNames(ours, theirs.toSorted())).toEqual({
        missing: [],
        extra: ownAdded[name] ?? [],
      })
      expect(ours).toEqual(exportedNames(read(react)))
    },
  )

  it.each(composedItems)(
    '$solid exports the composed names of $name, as the React item',
    ({ name, solid, react }) => {
      const ours = exportedNames(read(solid))
      expect(ours).toEqual(composed[name])
      expect(ours).toEqual(exportedNames(read(react)))
    },
  )

  it.each(all)(
    '$solid takes its classes from styles/$name.ts, not its own strings',
    ({ name, solid }) => {
      const source = read(solid)
      if (existsSync(join(UI, `styles/${name}.ts`))) {
        expect(source).toContain(`from '../styles/${name}.ts'`)
      }
      // A class string is only ever imported: no `class="…"` literal with a utility in it.
      expect(source).not.toMatch(/class="[^"]*\b(?:flex|px-|text-|bg-|rounded)/)
    },
  )

  it('takes buttonVariants, with shadcn base-vega variant keys, from styles/button.ts', () => {
    expect(read('solid/button.tsx')).toMatch(
      /import \{ buttonVariants \} from '\.\.\/styles\/button\.ts'/,
    )
    expect(cvaVariants(read('styles/button.ts'))).toEqual(
      cvaVariants(fixtureSource(loadFixture('button'))),
    )
  })
})
