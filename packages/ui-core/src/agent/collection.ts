import { realm, type AnyInstance, type BoundPart } from '../primitive'
import type { Target } from './actions'
import type { PageReader } from './bridge'

export interface AgentChoice {
  key: string
  label: string
}
const groups: Record<string, string> = {
  accordion: 'accordion-item',
  'radio-group': 'radio',
  'segment-group': 'segment-group-item',
  'toggle-group': 'toggle',
  'checkbox-group': 'checkbox',
  'announcement-banner': 'announcement-banner-item',
}
const kinds = new Set([
  ...Object.keys(groups),
  'tabs',
  'stepper',
  'grid-list',
  'listbox',
  'combobox',
  'select',
  'tree',
  'tree-select',
  'cascader',
  'data-table',
  'treegrid',
  'tag-group',
  'navigation-menu',
  'list-detail',
  'wheel-picker-column',
  'transfer-list-list',
  'repeater',
  'sortable-list',
  'virtualizer',
])
const slots = new Set(['item', 'tab', 'row', 'trigger', 'tag', 'option'])
export function collection(target: Target, reader: PageReader) {
  const { instance, main, parts } = target
  const kind = instance.primitive.name
  if (!kinds.has(kind)) return
  const options = instance.options as Record<string, any>
  const values = new Map<unknown, string>()
  const blocked = new Set<unknown>()
  const add = (value: unknown, label: unknown, disabled = false) => {
    if (value == null) return
    if (disabled) {
      blocked.add(value)
      values.delete(value)
      return
    }
    if (blocked.has(value)) return
    const title =
      typeof label === 'string' || typeof label === 'number' ? String(label).slice(0, 200) : ''
    if (title || !values.has(value)) values.set(value, title)
  }
  const list =
    options.items ??
    options.rows ??
    (['sortable-list', 'repeater'].includes(kind) ? (instance.state as any).value : undefined)
  const seen = new Set<object>()
  function items(rows: any[], depth = 0) {
    if (depth > 12) return
    for (const row of rows) {
      if (row == null) continue
      if (typeof row === 'object') {
        if (Object.prototype.toString.call(row) !== '[object Object]' || seen.has(row)) continue
        seen.add(row)
      }
      if (Array.isArray(row.items)) {
        items(row.items, depth + 1)
        continue
      }
      const value = kind === 'select' || kind === 'announcement-banner' ? (row.value ?? row) : row
      const disabled =
        row.disabled === true ||
        options.disabledItems?.includes?.(value) ||
        options.isItemDisabled?.(value) ||
        options.isRowDisabled?.(value)
      const label = disabled
        ? ''
        : (options.itemToStringLabel?.(value) ??
          options.rowToStringLabel?.(value) ??
          (typeof row === 'object' ? (row.label ?? row.textValue ?? row.name) : row))
      add(value, label, disabled || values.has(value))
      const children = options.getItemChildren?.(row) ?? row.children
      if (Array.isArray(children)) items(children, depth + 1)
    }
  }
  if (Array.isArray(list)) items(list)
  else if (kind === 'select' && list && typeof list === 'object')
    for (const [v, label] of Object.entries(list)) add(v, label)
  const nested = groups[kind]
    ? Array.from(realm.parts.keys()).filter(
        (p) =>
          p.instance !== instance &&
          p.instance.primitive.name === kind &&
          p.slot === 'root' &&
          reader.contains(main, p),
      )
    : []
  let candidates: Iterable<BoundPart> = realm.parts.keys()
  if (kind === 'data-table' || kind === 'treegrid') {
    const rows = Array.from(candidates).filter((p) => p.instance === instance && p.slot === 'row')
    rows.sort((a, b) => reader.compare(a, b))
    candidates = rows
  }
  for (const p of candidates) {
    const child = groups[kind] === p.instance.primitive.name
    if (child && nested.some((root) => reader.contains(root, p))) continue
    if (
      child
        ? !reader.contains(main, p) || !['root', 'trigger'].includes(p.slot)
        : p.instance !== instance || !slots.has(p.slot)
    )
      continue
    const props = (child ? p.instance.options : p.props) as any
    const item = kind === 'stepper' ? props.item?.value : props.item
    const v = kind === 'navigation-menu' ? props.key : (props.value ?? item ?? props.id)
    if (v == null) continue
    const marks = reader.marks(p)
    if (
      marks.hidden ||
      marks.secret ||
      marks.confirm !== reader.marks(main).confirm ||
      props.disabled ||
      props.selectable === false ||
      reader.held(p)
    ) {
      add(v, '', true)
      continue
    }
    if (!child && !parts.includes(p)) continue
    if (kind === 'stepper' && p.slot === 'item' && values.has(v)) continue
    add(v, reader.label(p) || reader.text(p))
  }
  return values
}

export function catalogs() {
  let serial = 0
  const keys = new WeakMap<AnyInstance, Map<unknown, AgentChoice>>()
  return (target: Target, reader: PageReader) => {
    const values = collection(target, reader)
    if (!values) return
    const old = keys.get(target.instance)
    const ids = new Map<unknown, string>()
    const byKey = new Map<string, unknown>()
    const choices: AgentChoice[] = []
    const current = new Map<unknown, AgentChoice>()
    for (const [value, label] of values) {
      const prior = old?.get(value)
      const choice = prior?.label === label ? prior : { key: 'k' + ++serial, label }
      current.set(value, choice)
      const { key } = choice
      ids.set(value, key)
      byKey.set(key, value)
      choices.push({ ...choice })
    }
    keys.set(target.instance, current)
    return { choices, byKey, ids }
  }
}
