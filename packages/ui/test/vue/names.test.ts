import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { compareNames, cvaVariants, exportedNames, fixtureSource, loadFixture } from '../names.ts'

// docs/design/10-ui.md, Compatibility: the Vue parts export shadcn's names, the same as the React
// item's, and their variants come from the shared style module.
const UI = join(import.meta.dirname, '../..')
const read = (path: string) => readFileSync(join(UI, path), 'utf8')

// Every Vue `registry:ui` item; each has a folder with an `index.ts`.
const all = registry
  .filter((entry) => entry.type === 'registry:ui' && entry.ready.includes('vue'))
  .map((entry) => ({
    name: entry.name,
    vue: entry.files.vue!.find((file) => file.path.endsWith('/index.ts'))!.path,
    react: entry.files.react![0].path,
  }))

// Base UI components without a base-vega item take Base UI's ID as slug (BN-331, question 10);
// their names are checked against the React file alone.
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
// Items shadcn has no registry item for, only a guide (10 · As built, BN-325): no fixture to match,
// so their names are checked against the React file alone, as in test/react/names.test.ts.
const noFixture = ['data-table']
const items = all.filter(
  (item) => !baseUiOnly.includes(item.name) && !noFixture.includes(item.name),
)
const ownItems = all.filter((item) => baseUiOnly.includes(item.name))
const unmatched = all.filter((item) => noFixture.includes(item.name))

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
  calendar: [
    'CalendarContent',
    'CalendarMonth',
    'CalendarMonthGrid',
    'CalendarViewTrigger',
    'CalendarYear',
    'CalendarYearGrid',
  ],
}

// The `cva`s each Vue folder re-exports from its style module, as its React file does.
const reExported: Record<string, string> = {
  button: 'buttonVariants',
  badge: 'badgeVariants',
  'button-group': 'buttonGroupVariants',
  toggle: 'toggleVariants',
  'navigation-menu': 'navigationMenuTriggerStyle',
  tabs: 'tabsListVariants',
}

describe('Vue names', () => {
  it('covers every group 1, 2a, 2b, 2c, 2d, 2e and 3 item next to button and dialog', () => {
    expect(all.map((item) => item.name)).toEqual(
      expect.arrayContaining([
        'button',
        'dialog',
        'card',
        'aspect-ratio',
        'select',
        'field',
        'alert-dialog',
        'menubar',
        'navigation-menu',
        'accordion',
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
    expect(all).toHaveLength(164)
    expect(ownItems.map((item) => item.name)).toEqual(baseUiOnly)
    expect(unmatched.map((item) => item.name)).toEqual(noFixture)
    for (const { name, vue } of all) expect(vue).toBe(`vue/${name}/index.ts`)
  })

  it.each(items)(
    'vue/$name exports the names of shadcn base-vega and the React item',
    ({ name, vue, react }) => {
      const ours = exportedNames(read(vue))
      expect(compareNames(ours, exportedNames(fixtureSource(loadFixture(name))))).toEqual({
        missing: dropped[name] ?? [],
        extra: added[name] ?? [],
      })
      expect(ours).toEqual(exportedNames(read(react)))
    },
  )

  it.each([...ownItems, ...unmatched])(
    'vue/$name exports the names of the React item',
    ({ vue, react }) => {
      expect(exportedNames(read(vue))).toEqual(exportedNames(read(react)))
    },
  )

  it.each(Object.entries(reExported).map(([name, variants]) => ({ name, variants })))(
    'vue/$name takes $variants, with shadcn base-vega variant keys, from styles/$name.ts',
    ({ name, variants }) => {
      expect(read(`vue/${name}/index.ts`)).toContain(
        `export { ${variants} } from '../../styles/${name}.ts'`,
      )
      expect(cvaVariants(read(`styles/${name}.ts`))).toEqual(
        cvaVariants(fixtureSource(loadFixture(name))),
      )
    },
  )
})
