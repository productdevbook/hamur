import type { Primitive } from '../../../packages/ui-core/src/primitive/index'
import { optionKeys } from '../../../packages/ui-core/src/primitive/options'
import { componentTarget } from '../gen-parts'
import type { ComponentDoc } from './react'

const words = (value: string) => value.split(' ').filter(Boolean)
const lower = (key: string) => key[0].toLowerCase() + key.slice(1)
const internal = new Set(['renderer', 'nodeId', 'parentId'])

function names(primitive: Primitive, slot: string, root: boolean) {
  const options = Object.fromEntries(
    Object.entries(primitive.options).filter(([k, d]) => !internal.has(k) && !d.internal),
  )
  const props = Object.entries(primitive.slots[slot]?.props ?? {}).filter(
    ([k, d]) => !internal.has(k) && !d.internal,
  )
  return [...(root ? optionKeys({ options }) : []), ...props.map(([name]) => name)]
}

// Parts that take a second primitive's options or expose a renderer capability.
const additions = new Map<string, string[]>()
function add(ids: string, part: string, props: string) {
  for (const id of words(ids)) {
    const key = id + '.' + part
    additions.set(key, [...(additions.get(key) ?? []), ...words(props)])
  }
}
const menus = 'menu context-menu'
const lists = 'combobox autocomplete mention-input token-field phone-input'
const ranges = 'date-range-picker month-range-picker year-range-picker time-range-picker'
const dates = 'date-picker month-picker year-picker time-picker ' + ranges
const pickers = dates + ' color-picker week-picker tree-select cascader'
add(
  'combobox autocomplete masked-input currency-input rating file-upload mention-input phone-input date-field date-time-field time-field duration-field month-field year-field image-cropper calendar range-calendar month-calendar month-range-calendar year-calendar year-range-calendar week-calendar',
  'Root',
  'inputRef',
)
add('dialog alert-dialog drawer floating-panel popconfirm tour spotlight lightbox', 'Trigger', 'id')
add('toast', 'Root', 'toast swipeDirection')
for (const part of ['Item', 'CheckboxItem', 'RadioItem', 'SubmenuTrigger'])
  add(menus, part, 'onClick')
add('menu', 'FilterProvider', 'filter autoHighlight locale defaultValue value onValueChange')
add(menus + ' spotlight', 'Separator', 'orientation')
add(
  menus,
  'SubmenuRoot',
  'defaultOpen loopFocus highlightItemOnHover onOpenChangeComplete onItemHighlighted open orientation disabled actionsRef onOpenChange closeParentOnEsc',
)
add(lists + ' spotlight', 'Group', 'items')
add(lists, 'Item', 'onClick index')
add('combobox', 'Value', 'placeholder')
add('navigation-menu', 'Item', 'value')
add(
  'password-input',
  'Input',
  'onValueChange defaultValue value autoComplete autoCapitalize spellCheck',
)
add(
  'search-field',
  'Input',
  'type inputMode enterKeyHint autoComplete autoCapitalize autoCorrect spellCheck dirName',
)
add('masked-input currency-input', 'Input', 'type inputMode autoCapitalize autoCorrect spellCheck')
add('currency-input phone-input', 'Input', 'autoComplete')
add('phone-input', 'Search', 'disabled')
add('breadcrumb', 'Collection', 'items maxItems itemsBeforeCollapse itemsAfterCollapse')
add('segment-group', 'Item', 'inputRef')
add('color-picker', 'AreaThumb', 'getAriaValueText')
add('color-picker', 'ChannelSliderThumb', 'getAriaValueText')
add('color-picker', 'ChannelInput', 'channel step largeStep smallStep format aria-roledescription')
add('color-picker', 'Swatch', 'color labels getColorName locale')
add('virtualizer', 'Virtualizer', 'renderGroupHeader trailing')
add('emoji-picker', 'Group', 'group')
add('emoji-picker', 'GroupLabel', 'group')
add('emoji-picker', 'Item', 'cell')
add('emoji-picker', 'Row', 'row')
add(pickers, 'Root', 'open defaultOpen onOpenChange onOpenChangeComplete actionsRef modal inputRef')
add('tree-select cascader', 'Root', 'id')
add(pickers, 'Trigger', 'nativeButton id')
add(dates + ' week-picker color-picker', 'Close', 'nativeButton')
add(dates, 'Segment', 'segment')
add('time-picker time-range-picker', 'Option', 'option')
add(ranges, 'Input', 'type')
add('scheduler', 'Root', 'actionsRef')
add('transfer-list', 'Item', 'value index')
add('transfer-list', 'ItemIndicator', 'keepMounted')
for (const part of ['Seek', 'Volume']) {
  add(
    'media-player',
    part,
    'disabled locale orientation step largeStep thumbAlignment onValueChange onValueCommitted valueCommittedAction onActionError',
  )
  add(
    'media-player',
    part + 'Thumb',
    'disabled aria-valuetext getAriaLabel getAriaValueText index inputRef onBlur onFocus onKeyDown tabIndex',
  )
}
add('spotlight', 'Input', 'disabled')
add('spotlight', 'Item', 'nativeButton onClick closeOnClick index value disabled')
add('spotlight', 'Status', 'delay')
for (const part of ['Trigger', 'Panel', 'Close', 'ResizeHandle']) add('sidebar', part, 'aria-label')
for (const part of ['GroupAction', 'GroupTrigger', 'MenuAction', 'SubmenuTrigger'])
  add('sidebar', part, 'nativeButton')
add('sidebar', 'MenuButton', 'active')

function omitted(id: string, part: string) {
  const result = new Set<string>()
  const omit = (names: string) => {
    for (const n of words(names)) result.add(n)
  }
  if (part !== 'Root') {
    if (words(menus).includes(id) && part === 'Popup') omit('initialFocus')
    if (id === 'combobox' && part === 'Chip') omit('disabled')
    if (id === 'phone-input' && part === 'Input') omit('disabled')
    return result
  }
  if (words(menus).includes(id)) omit('filter')
  if (id === 'context-menu') omit('modal triggerId defaultTriggerId handle')
  if (id === 'autocomplete') omit('autoComplete isItemEqualToValue')
  if (id === 'editable') omit('defaultInputValue')
  if (words(ranges).includes(id)) omit('autoComplete')
  const calendar = id.endsWith('calendar')
  if (/^(?:(?:date|month|year)-)?(?:range-)?(?:calendar|picker)$/.test(id)) {
    const year = id.startsWith('year'),
      month = id.startsWith('month')
    if (id.includes('range') && calendar) omit(year || month ? 'multiple maxSelected' : 'multiple')
    if (year || month) {
      omit(
        'isDateUnavailable isDateDisabled firstDayOfWeek visibleMonth onVisibleMonthChange visibleMonths fixedWeeks',
      )
      if (calendar) omit('highlightedDate defaultVisibleMonth')
    }
    if (!month) {
      omit('isMonthUnavailable isMonthDisabled visibleYears')
      if (calendar) omit('highlightedMonth')
    }
    if (!year) {
      omit('isYearUnavailable isYearDisabled')
      if (calendar) omit('highlightedYear')
      if (!month) omit('visibleYear defaultVisibleYear onVisibleYearChange')
    } else omit('view defaultView onViewChange pageBehavior views')
  }
  return result
}

export async function projection(id: string, doc: ComponentDoc, fromDescriptors: boolean) {
  const target = await componentTarget(id)
  if (!target) throw new Error('No primitive for ' + id)
  const expected = new Map<string, Set<string>>()
  for (const part of doc.parts) {
    if (fromDescriptors) {
      expected.set(part.name, new Set(part.props.map((p) => p.name)))
      continue
    }
    const root = part.name === 'Root' || part.name === doc.namespace
    const slot = root ? 'root' : lower(part.name)
    const { primitive } = target
    const options = id === 'toast' ? part.name === 'Provider' : root
    const props = names(primitive, slot, options)
    const sub = await componentTarget(
      id + '-' + slot.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()),
    )
    if (sub) props.push(...names(sub.primitive, 'root', true))
    if (words(pickers).includes(id) && ['positioner', 'portal', 'popup'].includes(slot))
      props.push(...names((await componentTarget('popover'))!.primitive, slot, false))
    if (sub?.primitive.slots.panel) props.push(...names(sub.primitive, 'panel', false))
    if (id === 'sidebar' && ['GroupContent', 'Submenu'].includes(part.name)) {
      const owner = part.name === 'GroupContent' ? 'sidebar-group' : 'sidebar-menu-item'
      props.push(
        ...names(
          (await componentTarget(owner))!.primitive,
          part.name === 'GroupContent' ? 'content' : 'submenu',
          false,
        ),
      )
    }
    const omit = omitted(id, part.name)
    expected.set(
      part.name,
      new Set([
        ...props.filter((k) => !omit.has(k)),
        ...(additions.get(id + '.' + part.name) ?? []),
      ]),
    )
  }
  return {expected,primitive:target.primitive}
}
