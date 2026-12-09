/**
 * The server HTML state space of a component, read from its primitive's option descriptors
 * (BN-452): what a descriptor says is not written again.
 *
 *   - a controlled `boolean` or `enum` key is a mode pair (`x` and `default<X>`), each over the
 *     key's values (a boolean both ways, an enum's literals),
 *   - a `boolean` option is rendered true and false,
 *   - an `enum` option is not given, then each of its values,
 *   - an option another part owns, a callback, an element, an id and a `model` key are left out.
 *
 * The sample values of an option whose kind is a string, a number or any value are the
 * primitive module's `<camel id>Samples` export (BN-625), which no renderer reads, by prop: a
 * controlled key's `x` and `default<X>` are one group over their samples, any other option is a
 * group over its own. The samples are the alternatives as given (`undefined` is not given).
 *
 * What neither can say is the component's `Residue` in `ssr-html-states.ts`: an exclusive pair of
 * two options (`modes`: `value` and `defaultValue` that are no controlled key), the sample values
 * of a prop that is no option of the primitive (`options`), the props every state has (`fixed`),
 * the booleans a hand-written markup builder takes that are no option (`switches`: `field`,
 * `itemDisabled`; a component with a `<camel id>Tree`, BN-626, gets them from the names its tree
 * reads),
 * and the options the space leaves out with the reason (`skip`).
 */
import { packageDir } from '../lib/layout'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { treeNames } from '../../../packages/ui-core/src/primitive/tree'
import type { PartTree } from '../../../packages/ui-core/src/primitive/tree'
import type { Framework } from './ssr-html'
import type { Alternative, StateSpace } from './ssr-html-states'

const ROOT = resolve(import.meta.dirname, '../../..')

interface Descriptor {
  kind: string
  controlled?: boolean
  internal?: boolean
  model?: boolean
  default?: unknown
  values?: readonly unknown[]
}

export interface Residue {
  /** The id whose primitive the options come from, when not the component's own. */
  from?: string
  frameworks?: Framework[]
  /** Props every state has. */
  fixed?: Record<string, unknown>
  /**
   * The exclusive ways the value is given that are no controlled key (a `value` and a
   * `defaultValue` option, each over its samples), as one group. The keys they name are not derived.
   */
  modes?: { prop: string; values: unknown[] }[]
  /** Props that are no option of the primitive, with their sample values. */
  options?: { prop: string; values: unknown[] }[]
  /** Booleans of the component's builder that are not options of its primitive. */
  switches?: string[]
  /**
   * Options of the primitive varied one at a time, with the first group's every alternative,
   * instead of crossed with every other group (a space that crossed them all would be too large).
   */
  single?: string[]
  /** Options of the primitive left out of the space, each with the reason. */
  skip?: Record<string, string>
  /** States a framework has no spelling for, each with the reason (`StateSpace.unrendered`). */
  unrendered?: StateSpace['unrendered']
}

/** The most states the crossed groups of one component give. */
export const MAX_CROSSED = 8192

const camel = (id: string) => id.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())
const capitalize = (key: string) => key.charAt(0).toUpperCase() + key.slice(1)

const require = createRequire(import.meta.url)
let barrels: Record<string, unknown>[] | undefined
const roots = () =>
  (barrels ??= [
    require(resolve(ROOT, 'packages/ui-core/src/index.ts')),
    require(resolve(ROOT, 'packages/ui-dom/src/index.ts')),
  ])

// The barrels leave some modules out or name their exports (`input`, `tour-primitive`).
const exported = (id: string, name: string) => {
  const own = ['core', 'dom'].flatMap((pkg) =>
    [id, `${id}-primitive`].flatMap((file) => {
      try {
        return [require(resolve(ROOT, `packages/${packageDir(pkg)}/src/${file}.ts`)) as Record<string, unknown>]
      } catch {
        return []
      }
    }),
  )
  return [...roots(), ...own].map((module) => module[name]).find((value) => value !== undefined)
}

export type Samples = Record<string, readonly unknown[]>

/** The sample values of `<camel id>Samples`, by prop; none when the module has no such export. */
export const primitiveSamples = (id: string): Samples =>
  (exported(id, `${camel(id)}Samples`) as Samples | undefined) ?? {}

/**
 * The sample tree `<camel id>Tree` (BN-626) the neutral layer builds the markup from, if any, in
 * the module of `from` when the component has none of its own.
 */
export const primitiveTree = (id: string, from = id): PartTree | undefined =>
  exported(from, `${camel(id)}Tree`) as PartTree | undefined

/** The option descriptors of the primitive `<camel id>Primitive`, whichever package holds it. */
export function primitiveOptions(id: string): Record<string, Descriptor> {
  const name = `${camel(id)}Primitive`
  const found = exported(id, name)
  if (!found) {
    throw new Error(
      `hamur scripts: ssr-html has no primitive \`${name}\` for ${id}, so its state space cannot be read from descriptors. ` +
        `Name the id whose primitive it uses with \`from\` in its residue in ssr-html-states.ts.`,
    )
  }
  return (found as { options: Record<string, Descriptor> }).options
}

const takes = (descriptor: Descriptor) => !descriptor.internal && !descriptor.model

const SAMPLED = new Set(['string', 'number', 'value'])

/**
 * The groups the samples give, in their order: a controlled key's `x` and `default<X>` samples are
 * one group (where the first of them is), any other option's samples a group of their own. A
 * sample of a prop that is no option, of a kind the descriptor gives values for, or of an option
 * another part owns is an error.
 */
export function sampledGroups(
  id: string,
  options: Record<string, Descriptor>,
  samples: Samples,
): { key: string; group: Alternative[] }[] {
  const groups = new Map<string, Alternative[]>()
  const wrong: string[] = []
  for (const [prop, values] of Object.entries(samples)) {
    const own = options[prop]
    const base = prop.startsWith('default') ? prop.charAt(7).toLowerCase() + prop.slice(8) : ''
    const controlled = !own && options[base]?.controlled ? base : undefined
    const key = controlled ?? prop
    const descriptor = options[key]
    if (!descriptor || !SAMPLED.has(descriptor.kind) || !takes(descriptor)) {
      wrong.push(prop)
      continue
    }
    if (!descriptor.controlled) {
      groups.set(key, alternatives(prop, values))
      continue
    }
    const given = `default${capitalize(key)}`
    groups.set(key, [
      ...alternatives(key, samples[key] ?? []),
      ...alternatives(given, samples[given] ?? []),
    ])
  }
  if (wrong.length) {
    throw new Error(
      `hamur scripts: ssr-html samples of ${id} give ${wrong.join(', ')}, which is no string, number or value option its primitive takes. Remove it from \`${camel(id)}Samples\`.`,
    )
  }
  return [...groups].map(([key, group]) => ({ key, group }))
}

const show = (value: unknown) =>
  typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value)

/** One alternative per value of `prop`; `undefined` is the prop not given. */
export const alternatives = (prop: string, values: readonly unknown[]): Alternative[] =>
  values.map((value) => ({ name: `${prop}=${show(value)}`, props: { [prop]: value } }))

/**
 * The groups the descriptors give: a controlled `boolean` or `enum` key is one group over `x` and
 * `default<X>` (each over the key's values), a `boolean` option is true and false, an `enum`
 * option is not given and then each of its values, and a boolean that is true by default is also
 * not given (its absence is a state of its own). Options another part owns (`internal`), keys a
 * primitive keeps itself (`model`), callbacks, elements and ids give none; neither do the keys of
 * `skip` and of `taken` (given by the residue).
 */
export function derivedGroups(
  options: Record<string, Descriptor>,
  skip: Record<string, string> = {},
  taken: ReadonlySet<string> = new Set(),
): { key: string; group: Alternative[] }[] {
  const groups: { key: string; group: Alternative[] }[] = []
  for (const [key, descriptor] of Object.entries(options)) {
    const given = `default${capitalize(key)}`
    if (key in skip || taken.has(key) || taken.has(given) || !takes(descriptor)) continue
    const values =
      descriptor.kind === 'boolean'
        ? [true, false]
        : descriptor.kind === 'enum'
          ? [...(descriptor.values ?? [])]
          : undefined
    if (!values) continue
    if (descriptor.controlled) {
      groups.push({ key, group: [...alternatives(key, values), ...alternatives(given, values)] })
    } else if (descriptor.kind === 'boolean') {
      groups.push({
        key,
        group: alternatives(key, descriptor.default === true ? [undefined, ...values] : values),
      })
    } else groups.push({ key, group: alternatives(key, [undefined, ...values]) })
  }
  return groups
}

/** The state space of `id`: the descriptors' groups, the samples' and the residue's. */
export function deriveSpace(
  id: string,
  residue: Residue = {},
  samples: Samples = primitiveSamples(id),
  tree: PartTree | undefined = primitiveTree(id, residue.from),
): StateSpace {
  const options = primitiveOptions(residue.from ?? id)
  const skip = residue.skip ?? {}
  const sampled = sampledGroups(id, options, samples)
  const read = tree ? treeNames(tree) : []
  const listed = (residue.switches ?? []).filter((name) => read.includes(name))
  if (listed.length) {
    throw new Error(
      `hamur scripts: ssr-html residue of ${id} lists ${listed.join(', ')} as switches, which \`${camel(id)}Tree\` already reads. Remove it from the residue.`,
    )
  }
  const named = new Set([
    ...(residue.modes ?? []).map((mode) => mode.prop),
    ...(residue.options ?? []).map((option) => option.prop),
    ...(residue.switches ?? []),
    ...Object.keys(residue.fixed ?? {}),
    ...Object.keys(skip),
  ])
  const twice = sampled
    .flatMap((entry) => [entry.key, ...entry.group.flatMap((alt) => Object.keys(alt.props))])
    .filter((name, index, all) => named.has(name) && all.indexOf(name) === index)
  if (twice.length) {
    throw new Error(
      `hamur scripts: ssr-html residue of ${id} gives or skips ${twice.join(', ')}, which \`${camel(id)}Samples\` already samples. Remove it from the residue.`,
    )
  }
  const taken = new Set([
    ...(residue.modes ?? []).map((mode) => mode.prop),
    ...Object.keys(residue.fixed ?? {}),
    ...sampled.map((entry) => entry.key),
  ])
  const unsampled = Object.entries(options)
    .filter(
      ([key, d]) =>
        d.controlled &&
        takes(d) &&
        d.kind !== 'boolean' &&
        d.kind !== 'enum' &&
        !(key in skip) &&
        !taken.has(key) &&
        !taken.has(`default${capitalize(key)}`),
    )
    .map(([key]) => key)
  if (unsampled.length) {
    throw new Error(
      `hamur scripts: ssr-html cannot give sample values for ${unsampled.join(', ')} of ${id} from its descriptors. Give them in \`${camel(id)}Samples\` beside its primitive.`,
    )
  }
  const derived = derivedGroups(options, skip, taken)
  const given = new Set(
    derived
      .flatMap((entry) => entry.group)
      .flatMap((alternative) => Object.keys(alternative.props)),
  )
  const supplied = new Set([
    ...given,
    ...[...named].filter((name) => !(name in skip) || (residue.switches ?? []).includes(name)),
    ...sampled.flatMap((entry) => entry.group.flatMap((alt) => Object.keys(alt.props))),
  ])
  const switches = [...(residue.switches ?? []), ...read.filter((name) => !supplied.has(name))]
  const clash = [
    ...(residue.switches ?? []),
    ...(residue.options ?? []).map((entry) => entry.prop),
    ...(residue.modes ?? []).map((entry) => entry.prop),
  ].filter((name) => given.has(name) || name in (residue.fixed ?? {}))
  if (clash.length) {
    throw new Error(
      `hamur scripts: ssr-html residue of ${id} gives ${[...new Set(clash)].join(', ')}, which its descriptors or its \`fixed\` already give. Remove it from the residue.`,
    )
  }
  const single = new Set(residue.single ?? [])
  const unknown = [...single].filter((key) => !derived.some((entry) => entry.key === key))
  if (unknown.length) {
    throw new Error(
      `hamur scripts: ssr-html residue of ${id} lists ${unknown.join(', ')} as \`single\`, but its descriptors give no such group. Remove it.`,
    )
  }
  const groups: Alternative[][] = []
  if (residue.modes?.length) {
    groups.push(residue.modes.flatMap((mode) => alternatives(mode.prop, mode.values)))
  }
  groups.push(...sampled.map((entry) => entry.group))
  for (const option of residue.options ?? []) groups.push(alternatives(option.prop, option.values))
  groups.push(...derived.filter((entry) => !single.has(entry.key)).map((entry) => entry.group))
  for (const name of switches) groups.push(alternatives(name, [true, false]))
  const crossed = groups.reduce((product, group) => product * group.length, 1)
  if (crossed > MAX_CROSSED) {
    throw new Error(
      `hamur scripts: ssr-html crosses ${crossed} states for ${id}, over ${MAX_CROSSED}. List some of its options in \`single\` in its residue in ssr-html-states.ts.`,
    )
  }
  return {
    fixed: residue.fixed ?? {},
    groups,
    ...(single.size && {
      single: derived.filter((entry) => single.has(entry.key)).map((entry) => entry.group),
    }),
    ...(residue.frameworks && { frameworks: residue.frameworks }),
    ...(residue.unrendered && { unrendered: residue.unrendered }),
  }
}
