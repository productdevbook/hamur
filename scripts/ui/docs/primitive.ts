/**
 * Docs data from a primitive (BN-445, 01 · The primitive, rules 1 and 7): the parts, props, kinds,
 * defaults and doc text of a component in `PRIMITIVE_COMPONENTS` come from its option descriptors
 * and its slots' `props`, and its data attributes from the slots' static `attrs` and `live` maps
 * (an escape's declared `names` included). No TypeScript is parsed, no source is sampled or
 * grepped, and nothing is read from upstream's files.
 *
 * What a descriptor cannot hold is the primitive module's `<camel id>Docs` export, which stays
 * apart from the primitive so a bundle that does not use it drops it:
 *
 *   { component, source, parts: { <Part>: { slot, export, description, options?, props?, omit?,
 *     attributes, cssVariables? } }, others? }
 *
 * `attributes` is the text of each `data-*` name the slot writes: the reader fails when a name has
 * no text or a text names an attribute the slot does not write, so the text cannot drift from the
 * primitive. `props` completes or overrides what the descriptors give (a type the descriptor kind
 * cannot spell, a `defaultX` text, a prop a capability adds). `options` marks the part that takes
 * the primitive's options (`Root`, or a component's only part).
 */
import { packageDir } from '../lib/layout'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import type { AttributeDoc, ComponentDoc, ExportDoc, PartDoc, PropDoc } from './react'

const ROOT = resolve(import.meta.dirname, '../../..')

export interface PartDocs {
  /** The slot the part renders; none for a part that is not one (`Root` of a popup, a provider). */
  slot?: string
  /** The primitive whose slot and options the part has, when not the component's (an item's). */
  primitive?: Primitive
  export: string
  description: string
  options?: boolean
  /** The part renders no element of its own, so it has no `className`, `style` or `render`. */
  bare?: boolean
  props?: Record<string, Partial<PropDoc>>
  omit?: string[]
  attributes?: Record<string, string>
  cssVariables?: Record<string, string | { description: string; type?: string }>
  /** `data-*` names the slot writes that are not public (`data-base-ui-portal`). */
  internal?: string[]
  /** Documented names written by a named dom helper, not by the slot's maps (rule 7). */
  helper?: string[]
  /** Element attributes the part passes through (`src`, `disabled`), besides `children`. */
  accepted?: string[]
  /** Props the part has that upstream's reference leaves out (`@ignore`). */
  ignored?: string[]
}

export interface PrimitiveDocs {
  component: string
  source: string
  parts: Record<string, PartDocs>
  others?: ExportDoc[]
}

interface Descriptor {
  kind: string
  default?: unknown
  doc?: string
  controlled?: boolean
  internal?: boolean
  required?: boolean
  reasons?: readonly string[]
  values?: readonly unknown[]
}

interface Slot {
  props: Record<string, Descriptor>
  names: readonly string[]
  liveNames: readonly string[]
}

interface Primitive {
  options: Record<string, Descriptor>
  slots: Record<string, Slot>
}

/** The props every rendered part has, added after the others. */
const ELEMENT = new Set(['className', 'style', 'render'])

const NO_SLOT: Slot = { props: {}, names: [], liveNames: [] }

const NO_SLOT_NAMES: readonly string[] = []

/** What the kernel writes on every slot (decision 90): `gen.ts` documents it on every part. */
export const DATA_SLOT = 'data-slot'

const camel = (id: string) => id.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
const capitalize = (key: string) => key.charAt(0).toUpperCase() + key.slice(1)
/** Options a renderer fills (a popup's `renderer`, `nodeId`): not props of the component. */
const INTERNAL = new Set(['renderer', 'nodeId', 'parentId'])

const DETAILS =
  'event: Event; cancel: () => void; allowPropagation: () => void; isCanceled: boolean; isPropagationAllowed: boolean; trigger: Element | undefined;'
const CLASS_NAME =
  "CSS class applied to the element, or a function that\nreturns a class based on the component's state."
const STYLE =
  "Style applied to the element, or a function that\nreturns a style object based on the component's state."
const RENDER =
  "Allows you to replace the component's HTML element\nwith a different tag, or compose it with another component.\n\nAccepts a `ReactElement` or a function that returns the element to render."

const format = (value: unknown) =>
  typeof value === 'string' ? `'${value}'` : value === undefined ? null : String(value)

function typeOf(descriptor: Descriptor) {
  switch (descriptor.kind) {
    case 'string':
    case 'id':
      return 'string'
    case 'number':
    case 'boolean':
      return descriptor.kind
    case 'enum':
      return (descriptor.values ?? []).map((v) => JSON.stringify(v)).join(' | ')
    default:
      return 'unknown'
  }
}

function prop(name: string, descriptor: Descriptor, over: Partial<PropDoc> | undefined): PropDoc {
  return {
    name,
    type: typeOf(descriptor),
    default: format(descriptor.default),
    required: Boolean(descriptor.required),
    description: descriptor.doc ?? '',
    ...over,
  }
}

/** The props a part has: the descriptors', then what the docs add, then the element's three. */
function propsOf(
  docs: PartDocs,
  primitive: Primitive,
  slot: Slot,
  state: string,
  element: boolean,
): PropDoc[] {
  const over = docs.props ?? {}
  const out: PropDoc[] = []
  const add = (name: string, descriptor: Descriptor, extra?: Partial<PropDoc>) => {
    if (ELEMENT.has(name) && element) return
    if (!docs.omit?.includes(name)) out.push(prop(name, descriptor, { ...extra, ...over[name] }))
  }
  if (docs.options) {
    for (const [key, d] of Object.entries(primitive.options)) {
      if (INTERNAL.has(key) || d.internal) continue
      if (d.controlled) {
        add(key, d, { default: null })
        add(`default${capitalize(key)}`, { ...d, doc: undefined }, {})
        const reasons = (d.reasons ?? []).map((r) => JSON.stringify(r)).join(' | ') || 'string'
        add(
          `on${capitalize(key)}Change`,
          { kind: 'callback' },
          {
            type: `((${key}: ${typeOf(d)}, eventDetails: { reason: ${reasons}; ${DETAILS} }) => void)`,
            default: null,
          },
        )
      } else add(key, d)
    }
  }
  for (const [key, d] of Object.entries(slot.props)) {
    if (INTERNAL.has(key) || d.internal || out.some((p) => p.name === key)) continue
    add(key, d)
  }
  const known = new Set(out.map((p) => p.name))
  for (const [name, extra] of Object.entries(over)) {
    if (known.has(name) || docs.omit?.includes(name) || (element && ELEMENT.has(name))) continue
    out.push({
      name,
      type: 'unknown',
      default: null,
      required: false,
      description: '',
      ...extra,
    })
  }
  if (element) {
    const row = (name: string, type: string, description: string): PropDoc => ({
      name,
      type,
      default: null,
      required: false,
      description,
      ...over[name],
    })
    out.push(
      row('className', `string | ((state: ${state}) => string | undefined)`, CLASS_NAME),
      row(
        'style',
        `React.CSSProperties | ((state: ${state}) => React.CSSProperties | undefined)`,
        STYLE,
      ),
      row(
        'render',
        `React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<HTMLProps, ${state}>`,
        RENDER,
      ),
    )
  }
  return out
}

/** The attributes of a kind a slot writes, in the docs' order, checked against the slot. */
function attributesOf(
  prefix: string,
  texts: Record<string, string | { description: string; type?: string }> | undefined,
  written: readonly string[],
  allowed: { internal: string[]; helper: string[] },
  where: string,
  problems: string[],
): AttributeDoc[] {
  const documented = Object.keys(texts ?? {})
  if (prefix === 'data-' && written !== NO_SLOT_NAMES) {
    for (const name of written.filter((n) => n.startsWith(prefix)))
      if (name !== DATA_SLOT && !documented.includes(name) && !allowed.internal.includes(name))
        problems.push(`${where}: \`${name}\` has no doc text`)
    for (const name of documented)
      if (!written.includes(name) && !allowed.helper.includes(name))
        problems.push(`${where}: documents \`${name}\`, which the slot does not write`)
  }
  return documented.map((name) => {
    const text = texts![name]
    return typeof text === 'string' ? { name, description: text } : { name, ...text }
  })
}

export interface PrimitiveRead {
  doc: ComponentDoc
  source: string
  problems: string[]
}

/** The primitive and docs of each component in `ids` that has both, by id. */
export function loadPrimitives(ids: string[]) {
  const require = createRequire(import.meta.url)
  const modules = [
    require(resolve(ROOT, 'packages/ui-core/src/index.ts')),
    require(resolve(ROOT, 'packages/ui-dom/src/index.ts')),
  ] as Record<string, unknown>[]
  const found = new Map<string, { primitive: Primitive; docs: PrimitiveDocs }>()
  for (const id of ids) {
    // The barrels leave some modules out (`input`); the component's own module is the fallback.
    const own = ['core', 'dom'].flatMap((pkg) => {
      try {
        return [require(resolve(ROOT, `packages/${packageDir(pkg)}/src/${id}.ts`)) as Record<string, unknown>]
      } catch {
        return []
      }
    })
    const find = (name: string) =>
      [...modules, ...own].map((m) => m[name]).find((v) => v !== undefined)
    const primitive = find(`${camel(id)}Primitive`) as Primitive | undefined
    const docs = find(`${camel(id)}Docs`) as PrimitiveDocs | undefined
    if (primitive && docs) found.set(id, { primitive, docs })
  }
  return found
}

export function readPrimitive(primitive: Primitive, docs: PrimitiveDocs): PrimitiveRead {
  const problems: string[] = []
  const parts: PartDoc[] = Object.entries(docs.parts).map(([name, part]) => {
    const owner = part.primitive ?? primitive
    const slot = part.slot === undefined ? NO_SLOT : owner.slots[part.slot]
    if (!slot) {
      problems.push(`${docs.component}.${name}: the primitive has no slot "${part.slot}"`)
      return {
        name,
        export: part.export,
        description: part.description,
        props: [],
        acceptedNames: new Set(),
        ignoredNames: new Set(),
        dataAttributes: [],
        cssVariables: [],
      }
    }
    const where = `${docs.component}.${name}`
    const allowed = { internal: part.internal ?? [], helper: part.helper ?? [] }
    const written = slot === NO_SLOT ? NO_SLOT_NAMES : [...slot.names, ...slot.liveNames]
    return {
      name,
      export: part.export,
      description: part.description,
      props: propsOf(part, owner, slot, `${part.export}State`, !part.bare),
      acceptedNames: new Set(['children', ...(part.accepted ?? [])]),
      ignoredNames: new Set(part.ignored ?? []),
      dataAttributes: attributesOf('data-', part.attributes, written, allowed, where, problems),
      cssVariables: attributesOf('--', part.cssVariables, written, allowed, where, problems),
    }
  })
  return {
    doc: { namespace: docs.component, parts, others: docs.others ?? [] },
    source: docs.source,
    problems,
  }
}
