/**
 * The web output of `scripts/ui/gen-parts.ts` (02 · Web Components): the elements are made at runtime
 * by `defineParts`, so only what a compiler or an editor reads statically is generated, from the
 * descriptors: `elements.d.ts`, the `HTMLElementTagNameMap` entries of the component's elements,
 * and `custom-elements.json`, its module in the Custom Elements Manifest schema
 * (https://github.com/webcomponents/custom-elements-manifest). The package's own
 * `custom-elements.json` gathers the components' modules.
 */
import type {
  OptionDescriptor,
  OptionDescriptors,
} from '../../../packages/ui-core/src/primitive/index'
import { isAttributeOption } from '../../../packages/ui-core/src/primitive/options'
import type { PartsSpec } from '../gen-parts'
import { ELEMENT_PREFIX } from '../../../packages/ui-web/src/internals/prefix'
import { partSlots } from './shared'

export const MANIFEST_SCHEMA = '2.1.0'

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
const capitalize = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)

function typeText(descriptor: OptionDescriptor) {
  switch (descriptor.kind) {
    case 'enum':
      return (descriptor.values ?? []).map((value) => JSON.stringify(value)).join(' | ')
    case 'value':
      return descriptor.parse ? 'number | string' : 'unknown'
    case 'element':
      return 'Element'
    case 'id':
      return 'string'
    case 'callback':
      return 'Function'
    default:
      return descriptor.kind
  }
}

const defaultText = (descriptor: OptionDescriptor) =>
  ['string', 'number', 'boolean'].includes(typeof descriptor.default)
    ? JSON.stringify(descriptor.default)
    : undefined

const picker = new RegExp(
  `^${ELEMENT_PREFIX}-(?:(?:date|month|year|time)-(?:range-)?picker|week-picker|color-picker|tree-select|cascader)$`,
)

function webHooks(tag: string): Record<string, string> {
  const name = tag.slice(ELEMENT_PREFIX.length + 1)
  if (name === 'field' || name === 'form') {
    const api =
      name === 'field'
        ? "import('@hamur/ui-dom/field').FieldApi"
        : "import('@hamur/ui-core/form').FormApi"
    return { actionsRef: `{ current: Pick<${api}, 'validate'> | null }` }
  }
  if (name === 'color-picker-channel-input')
    return {
      channel: "import('@hamur/ui-core').ColorChannel",
      step: 'number',
      largeStep: 'number',
      smallStep: 'number',
      format: 'Intl.NumberFormatOptions',
    }
  if (name === 'save-bar')
    return { actionsRef: "{ current: import('@hamur/ui-core').SaveBarActions | null }" }
  if (name === 'color-picker-area-thumb' || name === 'color-picker-channel-slider-thumb')
    return {
      getAriaValueText:
        "(channel: import('@hamur/ui-core').ColorChannel, color: import('@hamur/ui-core').WorkingColor) => string",
    }
  if (picker.test(tag))
    return {
      open: 'boolean',
      onOpenChange: "(open: boolean, details: import('@hamur/ui-core').ChangeEventDetails) => void",
      onOpenChangeComplete: '(open: boolean) => void',
      actionsRef: '{ current: { close(): void; unmount(): void } | null }',
    }
  return {}
}

/** An element's attributes, fields and events in the manifest's terms. */
function declaration(name: string, tagName: string, descriptors: OptionDescriptors) {
  const attributes: object[] = []
  const members: object[] = []
  const events: object[] = []
  for (const [key, descriptor] of Object.entries(descriptors)) {
    if (descriptor.internal) continue
    const type = { text: typeText(descriptor) }
    const attribute = isAttributeOption(descriptor) ? kebab(key) : undefined
    const doc = descriptor.doc
    if (attribute)
      attributes.push({
        name: attribute,
        fieldName: key,
        type,
        default: defaultText(descriptor),
        description: descriptor.controlled ? `The default of \`${key}\`.` : doc,
      })
    members.push({
      kind: 'field',
      name: key,
      type,
      default: defaultText(descriptor),
      description: descriptor.controlled
        ? `The current value; a write changes it with no \`${key.toLowerCase()}change\` event.${doc ? ` ${doc}` : ''}`
        : doc,
      attribute: descriptor.controlled ? undefined : attribute,
      reflects: attribute && !descriptor.controlled ? true : undefined,
    })
    if (descriptor.controlled)
      events.push({
        name: `${key.toLowerCase()}change`,
        type: { text: `CustomEvent<{ value: ${type.text}; details: ChangeDetails }>` },
        description:
          `Dispatched before \`${key}\` changes, not bubbling and composed: ` +
          '`event.detail.details.cancel()` keeps the value.',
      })
  }
  for (const [key, text] of Object.entries(webHooks(tagName))) {
    members.push({
      kind: 'field',
      name: key,
      type: { text },
      description: key === 'open' ? 'Initial open state when the popup connects.' : undefined,
    })
  }
  if (picker.test(tagName)) {
    attributes.push(
      { name: 'default-open', type: { text: 'boolean' } },
      { name: 'modal', type: { text: "boolean | 'trap-focus'" } },
    )
    events.push({
      name: 'openchange',
      type: { text: 'CustomEvent<{ value: boolean; details: ChangeEventDetails }>' },
    })
  }
  return { kind: 'class', customElement: true, name, tagName, attributes, members, events }
}

/** The element name and the class name of each element of the component: the root, then its parts. */
export function webElements(spec: PartsSpec) {
  const { primitive, tags } = spec
  const root = spec.web?.names?.root ?? `${ELEMENT_PREFIX}-${kebab(primitive.name)}`
  const parts = spec.web?.names?.parts ?? root
  const inner = new Set([
    ...Object.values(spec.web?.inner ?? {}),
    ...(spec.web?.hidden ?? []),
    ...(spec.web?.native ?? []),
  ])
  const rootSlot = 'root' in tags ? 'root' : spec.web?.rootSlot
  return [
    { slot: rootSlot, name: 'Root', tagName: root },
    ...(root === `${ELEMENT_PREFIX}-color-picker`
      ? [{ slot: undefined, name: 'ChannelInput', tagName: root + '-channel-input' }]
      : []),
    ...partSlots(primitive, tags)
      .filter((slot) => slot !== 'root' && slot !== rootSlot && !inner.has(slot))
      .map((slot) => ({ slot, name: capitalize(slot), tagName: `${parts}-${kebab(slot)}` })),
  ]
}

export function generateWeb(spec: PartsSpec): Record<string, string> {
  const { primitive } = spec
  const module = spec.web?.module ?? 'index.ts'
  const elements = webElements(spec)
  const imported = spec.primitiveExport ? `${spec.primitiveExport} as primitive` : 'primitive'
  const innerOf = (slot: string | undefined) => (slot ? spec.web?.inner?.[slot] : undefined)
  const types = elements.map(({ slot, tagName, name }) => {
    const fields = Object.entries(webHooks(tagName)).map(([key, text]) => `${key}?: ${text}`)
    const hooks = fields.length ? ` & { ${fields.join('; ')} }` : ''
    if (name === 'ChannelInput') return `    '${tagName}': HTMLElement${hooks}`
    if (slot === undefined || slot === 'root' || slot === spec.web?.rootSlot)
      return `    '${tagName}': RootElement<typeof primitive>${hooks}`
    const inner = innerOf(slot)
    const own = `PartElementOf<typeof primitive, '${slot}'>`
    return `    '${tagName}': ${inner ? `${own} & PartElementOf<typeof primitive, '${inner}'>` : own}${hooks}`
  })
  const declarations = `// Generated by scripts/ui/gen-parts.ts from the primitive; do not edit.
import type { PartElementOf, RootElement } from '${spec.internals}/primitive'
import type { ${imported} } from '${spec.primitiveImport}'
${elements[0].tagName === 'hamur-json-tree-view-group' ? "import type {} from '../../../tree/group/generated/elements'" : ''}

declare global {
  interface HTMLElementTagNameMap {
${types.join('\n')}
  }
}
`
  const manifest = {
    schemaVersion: MANIFEST_SCHEMA,
    modules: [
      {
        kind: 'javascript-module',
        path: module,
        declarations: elements.map(({ slot, name, tagName }) =>
          declaration(name, tagName, {
            ...(name === 'Root' ? primitive.options : {}),
            ...(slot ? primitive.slots[slot].props : {}),
            ...(innerOf(slot) ? primitive.slots[innerOf(slot)!].props : {}),
          }),
        ),
        exports: elements.map(({ name, tagName }) => ({
          kind: 'custom-element-definition',
          name: tagName,
          declaration: { name, module },
        })),
      },
    ],
  }
  return {
    'elements.d.ts': declarations,
    'custom-elements.json': `${JSON.stringify(manifest, null, 2)}\n`,
  }
}
