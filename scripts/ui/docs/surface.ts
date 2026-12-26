import { resolve } from 'node:path'
import { serverElementOf } from '../../../packages/ui-dom/src/server-base'
import {
  isAttributeOption,
  type OptionDescriptors,
} from '../../../packages/ui-core/src/primitive/options'
import type { Primitive } from '../../../packages/ui-core/src/primitive/index'
import { targetsOf } from '../../../packages/ui-dom/src/primitive/attributes'
import { readWeb, type WebName } from './web'
import { FRAMEWORKS, readAdapters, type AdapterName } from './adapters'
import type { ComponentDoc } from './react'
import { projection } from './projection'

export function differences(expected: Iterable<string>, actual: Iterable<string>) {
  const left = new Set(expected),
    right = new Set(actual)
  return [
    ...[...left].filter((n) => !right.has(n)).map((n) => 'missing ' + n),
    ...[...right].filter((n) => !left.has(n)).map((n) => 'extra ' + n),
  ]
}

type Entry = Record<string, any>
const component = (v: any) => typeof v === 'function' || v?.setup || v?.render || v?.$$typeof
export function runtimeParts(entry: Entry, namespace: string) {
  const value = entry[namespace]
  if (component(value)) return [namespace]
  const parts = Object.keys(value ?? {}).filter(
    (k) => /^[A-Z]/.test(k) && (k !== 'Handle' || !value.createHandle) && component(value[k]),
  )
  if (parts.length) return parts
  return Object.keys(entry)
    .filter((k) => k.startsWith(namespace) && component(entry[k]) && k !== namespace + 'Handle')
    .map((k) => k.slice(namespace.length))
}

type VuePart = { props?: string[] | object; emits?: string[] | object }
const keys = (value: string[] | object | undefined) =>
  Array.isArray(value) ? value : Object.keys(value ?? {})
const vueProp = (name: string) =>
  /^on[A-Z]/.test(name) ? 'event:' + name[2].toLowerCase() + name.slice(3) : 'prop:' + name
export function vueNames(part: VuePart) {
  return [...keys(part.props).map(vueProp), ...keys(part.emits).map((name) => 'event:' + name)]
}

function vueDifferences(
  id: string,
  part: string,
  declared: AdapterName[],
  value: VuePart,
  target: boolean,
  forwarded?: VuePart,
) {
  const real = new Set(vueNames(value))
  const expected = declared.map((n) => (n.kind === 'event' ? 'event:' + n.name : vueProp(n.name)))
  // A generated part reads v-model listeners from attrs and the key of a keyed slot from partKey.
  if (!expected.includes('prop:partKey')) real.delete('prop:partKey')
  if (!value.emits)
    for (const name of expected) {
      if (name.startsWith('event:update:') && real.has('prop:' + name.slice(13))) real.add(name)
    }
  if (forwarded) for (const prop of vueNames(forwarded)) if (prop !== 'prop:partKey') real.add(prop)
  return differences(expected, real).filter(
    (d) =>
      !(
        d === 'extra prop:id' &&
        (target ||
          part === 'GroupLabel' ||
          part === 'Trigger' ||
          (id === 'splitter' && part === 'Panel') ||
          (id === 'spotlight' && part === 'Input'))
      ) &&
      !(
        d === 'missing prop:id' &&
        ['SwipeArea', 'SubmenuTrigger', 'Maximize', 'Minimize'].includes(part)
      ) &&
      !(
        d === 'extra prop:autoFocus' &&
        part === 'Input' &&
        ['prompt-input', 'inline-completion'].includes(id)
      ),
  )
}

export function webNames(names: WebName[]) {
  return names.flatMap(({ kind, name, property }) =>
    property ? ['attribute:' + name, 'property:' + property] : [kind + ':' + name],
  )
}

interface ElementClass {
  config?: {
    descriptors: OptionDescriptors
    primitive: Primitive
    root: boolean
    slot?: string
    inner?: { slot: string }
  }
  observedAttributes?: string[]
  prototype: object
}
function elementNames(tag: string, element: ElementClass) {
  if (tag === 'hamur-color-picker-channel-input') {
    const own = new Set(['channel', 'step', 'largeStep', 'smallStep', 'format'])
    return Object.getOwnPropertyNames(element.prototype)
      .filter(
        (key) =>
          key !== 'constructor' && (own.has(key) || !(key in (element.config?.descriptors ?? {}))),
      )
      .map((key) => 'property:' + key)
  }
  const names = new Set<string>()
  const descriptors = element.config?.descriptors ?? {}
  const attrs = new Set(element.observedAttributes)
  for (const key in descriptors) attrs.delete(key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()))
  for (const attr of attrs) names.add('attribute:' + attr)
  for (const [key, d] of Object.entries(descriptors)) {
    if (d.internal) continue
    if (key === 'id' || key in element.prototype) names.add('property:' + key)
    if (d.controlled) names.add('event:' + key.toLowerCase() + 'change')
    if (isAttributeOption(d)) {
      const attr = key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())
      if (element.observedAttributes?.includes(attr)) names.add('attribute:' + attr)
    }
  }
  for (const key of Object.getOwnPropertyNames(element.prototype)) {
    if (key !== 'constructor' && !(key in descriptors)) names.add('property:' + key)
  }
  if (
    /^hamur-(?:(?:date|month|year|time)-(?:range-)?picker|week-picker|color-picker|tree-select|cascader)$/.test(
      tag,
    )
  ) {
    for (const key of ['open', 'onOpenChange', 'actionsRef']) names.add('property:' + key)
    if (tag === 'hamur-color-picker') names.add('property:onOpenChangeComplete')
    for (const channel of ['event:openchange', 'attribute:modal', 'attribute:default-open'])
      names.add(channel)
  }
  return names
}

function composedChannels(element: ElementClass) {
  const config = element.config
  if (!config) return []
  const { primitive, root, slot, inner } = config
  const fields: OptionDescriptors = {
    ...(root ? primitive.options : {}),
    ...(slot ? primitive.slots[slot]?.props : {}),
    ...(inner ? primitive.slots[inner.slot]?.props : {}),
  }
  const channels: string[] = []
  for (const [key, d] of Object.entries(fields)) {
    if (d.internal) continue
    channels.push('property:' + key)
    if (isAttributeOption(d))
      channels.push('attribute:' + key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()))
    if (d.controlled) channels.push('event:' + key.toLowerCase() + 'change')
  }
  return channels
}

function selectorOf(id: string, ns: string, part: string) {
  if (id === 'otp-field') return part === 'Separator' ? 'hamurSeparator' : 'hamurOtpField' + part
  if (id === 'header' && part === 'Root') return 'hamurHeader'
  if (id === 'context-menu' && !['Root', 'Trigger'].includes(part)) return 'hamurMenu' + part
  if (
    part === 'InputContent' &&
    (/-range-picker$/.test(id) || ['duration-field', 'time-picker'].includes(id))
  )
    return 'hamurDateFieldInputContent'
  if (id.endsWith('-range-picker')) {
    if (['Trigger', 'Portal', 'Positioner', 'Popup', 'Calendar', 'Preset', 'Close'].includes(part))
      return 'hamurDatePicker' + part
    if (
      id === 'time-range-picker' &&
      ['List', 'Options', 'Option', 'Columns', 'Column', 'ColumnLabel'].includes(part)
    )
      return 'hamurTimePicker' + part
  }
  return 'hamur' + ns + (part === ns ? '' : part)
}

export async function inspectSurface(
  root: string,
  id: string,
  doc: ComponentDoc,
  react: ComponentDoc | null,
  namespaces: string[],
  fromDescriptors: boolean,
) {
  const failures: string[] = []
  const check = (where: string, diff: string[]) => {
    for (const d of diff) failures.push(id + ' ' + where + ' ' + d)
  }
  const ns = doc.namespace
  const adapters = readAdapters(root, id, ns, namespaces)
  const { expected: projected, primitive } = await projection(id, doc, fromDescriptors)
  check('react', differences(projected.keys(), react?.parts.map((p) => p.name) ?? []))
  for (const part of react?.parts ?? []) {
    const expected = projected.get(part.name)
    if (!expected) continue
    const names = part.props.map((p) => p.name)
    const source = doc.parts.find((p) => p.name === part.name)!
    const own = names.filter(
      (name) =>
        !['children', 'render', 'style', 'className'].includes(name) &&
        !(fromDescriptors && source.acceptedNames.has(name) && !expected.has(name)),
    )
    check(
      'react.' + part.name,
      differences(expected, [
        ...own,
        ...[...expected].filter((name) => part.acceptedNames.has(name)),
      ]),
    )
  }
  for (const lib of FRAMEWORKS)
    if (!adapters[lib].parts) failures.push(id + ' missing ' + lib + ' entry')
  for (const part of adapters.angular.parts?.keys() ?? []) {
    const expected = selectorOf(id, ns, part)
    const actual = adapters.angular.selectors?.get(part)
    if (actual !== expected)
      failures.push(id + ' Angular ' + part + ' expected ' + expected + ', got ' + actual)
  }
  for (const lib of ['react', 'solid', 'vue', 'web'] as const) {
    const entry = await import(resolve(root, 'packages/ui-' + lib + '/src/' + id + '/index.ts'))
    if (lib === 'web') {
      const web = readWeb(root, id)
      if (!web) failures.push(id + ' missing web entry')
      const expected = new Set(projected.keys())
      // Collections use authored markup and tables bind native elements.
      if (['data-table', 'treegrid'].includes(id))
        for (const name of [
          'Body',
          'Caption',
          'Cell',
          'ColumnHeader',
          'Empty',
          'Footer',
          'Header',
          'Row',
          'RowHeader',
        ])
          expected.delete(name)
      for (const [family, part] of [
        ['field', 'Validity'],
        ['qr-code', 'Pattern'],
        ['overflow-list', 'HiddenItems'],
        ['context-menu', 'SubmenuRoot'],
        ['context-menu', 'Separator'],
      ])
        if (id === family) expected.delete(part)
      if (
        [
          'combobox',
          'autocomplete',
          'breadcrumb',
          'pagination',
          'mention-input',
          'token-field',
          'spotlight',
        ].includes(id)
      )
        expected.delete('Collection')
      const actual = runtimeParts(entry, ns)
      for (const part of actual) {
        const alias =
          id === 'toast'
            ? part === 'Root'
              ? 'Toast'
              : part === 'Provider'
                ? 'Root'
                : part
            : part === ns
              ? 'Root'
              : part
        const element = part === ns ? entry[ns] : entry[ns]?.[part]
        const declaration = web?.parts.get(alias)
        if (declaration) {
          if (element !== serverElementOf(declaration.tag))
            failures.push(id + ' web.' + part + ' is not ' + declaration.tag)
        } else if (element?.config) {
          check('web.' + part, differences(composedChannels(element), elementNames('', element)))
        }
      }
      check(
        'web',
        differences(expected, actual).filter(
          (d) => !d.startsWith('extra ') || !web?.parts.has(d.slice(6)),
        ),
      )
      for (const [part, { tag, names }] of web?.parts ?? []) {
        const element = serverElementOf(tag) as ElementClass | undefined
        if (!element) failures.push(id + ' missing element ' + tag)
        else check('web.' + part, differences(webNames(names), elementNames(tag, element)))
      }
      continue
    }
    const parts = lib === 'react' ? projected.keys() : (adapters[lib].parts?.keys() ?? [])
    check(lib, differences(parts, runtimeParts(entry, ns)))
    if (lib === 'vue')
      for (const [part, names] of adapters.vue.parts ?? []) {
        const value = entry[ns]?.[part] ?? entry[ns + part] ?? (part === ns ? entry[ns] : undefined)
        const parent =
          part === 'Positioner'
            ? ['mention-input', 'token-field'].includes(id)
              ? 'combobox'
              : /^(tree-select|cascader|(?:date|time|month|year|week)(?:-range)?-picker)$/.test(id)
                ? 'popover'
                : null
            : null
        const forwarded = parent
          ? (await import(resolve(root, 'packages/ui-vue/src/' + parent + '/index.ts')))[
              parent === 'popover' ? 'Popover' : 'Combobox'
            ].Positioner
          : undefined
        const slot = part[0].toLowerCase() + part.slice(1)
        if (value)
          check(
            'vue.' + part,
            vueDifferences(id, part, names, value, targetsOf(primitive).has(slot), forwarded),
          )
      }
  }
  return failures
}
