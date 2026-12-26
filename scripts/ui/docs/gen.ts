/**
 * Generates the docs data of every component from the source.
 *
 *   bun scripts/ui/docs/gen.ts                writes scripts/ui/reports/docs/<id>.json and scripts/ui/reports/docs/index.json
 *   bun scripts/ui/docs/gen.ts --only a,b     limits it to components a and b (index.json not written)
 *   bun scripts/ui/docs/gen.ts --check        exits 1 when a file is stale, a diff is neither
 *                                          allowlisted nor tracked, or an entry matches nothing
 *
 * - The components are the directories of `packages/ui-react/src` whose `index.ts` exports
 *   parts. Parts and props come from that `index.ts` through the TypeScript checker (see
 *   `react.ts`): the parts of its `export * as X` namespace, or an export that is a part itself.
 * - Each prop's name on `@hamur/ui-web` comes from the Custom Elements Manifests `gen-parts` writes
 *   beside each component (see `web.ts`): an attribute or property of the prop's name, the
 *   attribute or property that holds a `defaultX`, the `<key>change` event of an `onKeyChange`. It
 *   is written under `web` in each prop's `frameworks`, with the part's `element`, and checked as
 *   the adapters are (a part or name that does not match is `web:...` in the allowlist).
 * - Each prop's name in Vue, Svelte, Angular and Solid comes from the adapter source through
 *   `oxc-parser` (see `adapters.ts`), mapped with the idioms in `IDIOMS` below. An adapter with no
 *   export of the component is `notPorted`, which is not a difference.
 * - Parity: a React prop no adapter name maps to is `missing`; an adapter name no React prop maps
 *   to is `extra`, unless it is a framework's own channel (`ref`, `v-model`) or an HTML attribute
 *   React accepts too. A default that differs from React's `@default` is `default`.
 * - Upstream: the prop lists, defaults, JSDoc, data attributes and CSS variables are compared with
 *   `tests/ui-upstream/react` and with upstream's generated reference (`types.md`).
 * - Defaults: a component on its primitive takes them from the option descriptors (see
 *   `primitive.ts`), any other from react-next's `@default` JSDoc; an adapter default written as a
 *   literal is compared with that default.
 *
 * A difference that is by design is allowlisted in `allowlist.json` under its component, by its id,
 * with the reason. A difference that is a bug is tracked in `tracked.json` the same way, with the
 * number of the issue that fixes it: `--check` passes while the issue is open, and fails on the
 * entry once the fix removes the difference, so the entry goes with the fix.
 */
import { packageDir } from '../lib/layout'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { FRAMEWORKS, readAdapters, type AdapterName, type Framework } from './adapters'
import {
  createReactProgram,
  readUpstreamReference,
  type ComponentDoc,
  type PartDoc,
  type PropDoc,
} from './react'
import { readWeb, type WebName } from './web'
import { primitiveComponents } from '../lib/primitive-components'
import { DATA_SLOT, loadPrimitives, readPrimitive, type PrimitiveRead } from './primitive'

const surface = process.argv.includes('--surface')
const started = performance.now()
const ROOT = resolve(import.meta.dirname, '../../..')
const at = (path: string) => resolve(ROOT, path)
const rel = (path: string) => relative(ROOT, path)
const check = surface || process.argv.includes('--check')
const verbose = process.argv.includes('--verbose')
const onlyArg = process.argv.indexOf('--only')
const only = onlyArg === -1 ? null : new Set(process.argv[onlyArg + 1]?.split(','))

/**
 * How a React prop surfaces when a framework's idiom renames it or carries it outside its declared
 * props. `declared: false` means the channel exists without a declaration: Vue reads `className`
 * and `style` from its fallthrough attributes (`renderElement` in `packages/ui-vue/src/useRender.ts`),
 * Vue passes `children` as the default slot and Angular as projected content. Angular parts are
 * attribute directives: the consumer's element is the part's element, which covers `render`
 * (docs/design/02-adapters.md, Angular).
 */
interface Channel {
  name: string
  via: string
  declared: boolean
}
const IDIOMS: Record<Framework, Record<string, Channel>> = {
  vue: {
    className: { name: 'className', via: 'attribute', declared: false },
    style: { name: 'style', via: 'attribute', declared: false },
    children: { name: 'default', via: 'slot', declared: false },
  },
  svelte: { className: { name: 'class', via: 'prop', declared: true } },
  angular: {
    style: { name: 'styleFn', via: 'input', declared: true },
    children: { name: 'ng-content', via: 'content', declared: false },
    render: { name: 'host element', via: 'host', declared: false },
  },
  solid: {},
}
/**
 * Adapter names that are the framework's own channel, not a part's API; `Part.name` limits one to
 * a part. An Angular portal directive sits on an `ng-template`, which has no element to carry
 * attributes, so `attrs` passes them to the portal element, as React passes the HTML attributes
 * a portal inherits.
 */
const FRAMEWORK_OWN: Record<Framework, Record<string, string>> = {
  vue: {},
  svelte: {
    ref: 'bindable element ref',
    'aria-description':
      "ARIA 1.3's attribute, which Svelte's element types do not list yet and React takes from @types/react",
    'Button.type':
      "the native button's `type`, which only Svelte's `<button>` attributes list and React takes from @types/react",
  },
  angular: {
    'Portal.attrs': 'attributes of the portal element, which an `ng-template` cannot carry',
  },
  solid: { ref: 'element ref', class: 'class attribute, beside `className`' },
}

/**
 * The channel a React prop is expected under in a framework. `native` is a DOM event handler or
 * an `aria-*` attribute React re-documents (`Menu.Item`'s `onClick`, `Progress.Root`'s
 * `aria-valuetext`): every adapter passes those to the part's element with the other HTML
 * attributes, so a declaration is not required. Svelte writes DOM events in lower case
 * (`onclick`); on an Angular part they are the host element's.
 */
function expectedChannel(framework: Framework, prop: string, native: boolean): Channel {
  const idiom = IDIOMS[framework][prop]
  if (idiom) return idiom
  const event = /^on[A-Z]/.test(prop) ? prop[2].toLowerCase() + prop.slice(3) : null
  if (native) {
    if (framework === 'svelte')
      return { name: prop.toLowerCase(), via: 'attribute', declared: false }
    if (framework === 'angular')
      return event
        ? { name: `(${event.toLowerCase()})`, via: 'host event', declared: false }
        : { name: prop, via: 'host attribute', declared: false }
    return { name: prop, via: 'attribute', declared: false }
  }
  if (event && framework === 'vue') return { name: event, via: 'emit', declared: true }
  if (event && framework === 'angular') return { name: event, via: 'output', declared: true }
  return { name: prop, via: framework === 'angular' ? 'input' : 'prop', declared: true }
}

function findName(framework: Framework, names: AdapterName[], prop: string, channel: Channel) {
  const kind = channel.via === 'emit' || channel.via === 'output' ? 'event' : 'prop'
  const found = names.find((n) => n.name === channel.name && n.kind === kind)
  if (found || (framework !== 'vue' && framework !== 'angular') || !/^on[A-Z]/.test(prop))
    return found ? { found, channel } : null
  const callback = names.find((n) => n.name === prop && n.kind === 'prop')
  const via = framework === 'angular' ? 'input' : 'prop'
  return callback ? { found: callback, channel: { name: prop, via, declared: true } } : null
}

/**
 * The names a React prop has on a web element: the attribute or property of the same name (an
 * attribute reflects its property), the attribute or property that holds a `defaultX` option's
 * default (the attribute is the default and the property the current value, as on a native
 * control), and the `<key>change` event of an `onKeyChange` callback (also named by the callback's own property).
 * `className`, `style`, `children` and `render` are the element's own, as are `aria-*` attributes
 * and DOM event handlers.
 */
const WEB_IDIOMS: Record<string, { name: string; via: string }> = {
  className: { name: 'class', via: 'attribute' },
  style: { name: 'style', via: 'attribute' },
  children: { name: 'child nodes', via: 'content' },
  render: { name: 'host element', via: 'host' },
}
function findWebName(names: WebName[], prop: string, native: boolean) {
  const idiom = WEB_IDIOMS[prop]
  if (idiom) return { channel: idiom, used: [] as WebName[] }
  const eventName = /^on[A-Z]/.test(prop) ? prop.slice(2).toLowerCase() : null
  const emitted = eventName ? names.filter((n) => n.kind === 'event' && n.name === eventName) : []
  const lower = prop[7]?.toLowerCase() + prop.slice(8)
  const found =
    names.find((n) => n.kind !== 'event' && (n.property ?? n.name) === prop) ??
    names.find(
      (n) =>
        n.kind === 'attribute' && n.name === prop.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()),
    ) ??
    (/^default[A-Z]/.test(prop)
      ? (names.find((n) => n.kind === 'attribute' && (n.property ?? n.name) === lower) ??
        names.find((n) => n.kind === 'property' && n.name === lower))
      : undefined)
  if (found) return { channel: { name: found.name, via: found.kind }, used: [found, ...emitted] }
  if (emitted.length) return { channel: { name: emitted[0].name, via: 'event' }, used: emitted }
  if (native) {
    return eventName
      ? { channel: { name: eventName, via: 'listener' }, used: [] as WebName[] }
      : { channel: { name: prop, via: 'attribute' }, used: [] as WebName[] }
  }
  return null
}

interface Diff {
  id: string
  message: string
}

// Discover and read.

const REFERENCE_DIRS = ['components', 'utils'].map((d) => `tests/ui-upstream/react-reference/${d}`)
const ids = readdirSync(at('packages/ui-react/src'))
  .filter((id) => existsSync(at(`packages/ui-react/src/${id}/index.ts`)))
  .toSorted()
const indexOf = (pkg: string, id: string) =>
  at(
    `${pkg === 'react' ? 'tests/ui-upstream/react' : `packages/${packageDir(pkg)}`}/src/${id}/index.ts`,
  )
// Every component is read, in the same order, also with `--only`, which only limits what is written
// and checked: the checker prints a union's members in the order of its internal type ids, which
// depend on what the program holds and on the order the types are first resolved.
// A component of `PRIMITIVE_COMPONENTS` with docs beside its primitive is read from the primitive
// (BN-445): nothing of it is read with the checker, and upstream's files are not read. Its files
// stay in the program because the other components' parts re-export its parts (`Cascader.Arrow`).
const primitiveIds = primitiveComponents()
const primitives = loadPrimitives([...primitiveIds].filter((id) => ids.includes(id)))
/** The text of `data-slot` (decision 90), on every part of a component on its primitive that renders an element. */
const SLOT_TEXT =
  "Names the part for styling: the component's id on its root (`switch`), `<component>-<part>` on the others (`popover-popup`). A value you set on the part wins."

const fromPrimitive = new Map<string, PrimitiveRead>()
for (const [id, { primitive, docs }] of primitives) {
  const read = readPrimitive(primitive, docs)
  if (read.problems.length) {
    for (const problem of read.problems) console.error(`docs: ${id}: ${problem}`)
    process.exit(1)
  }
  fromPrimitive.set(id, read)
}
const program = createReactProgram(
  ROOT,
  ids.flatMap((id) => [indexOf('react-next', id), indexOf('react', id)].filter(existsSync)),
)
/** `live-announcer` to `LiveAnnouncer`. */
const pascalOf = (id: string) => id.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase())
/** The components with no parts that have a docs page of their functions. */
const PARTLESS = new Set(['hotkeys', 'color-mode'])
const read = (path: string, id?: string) =>
  existsSync(path) ? program.read(path, id && PARTLESS.has(id) ? pascalOf(id) : undefined) : null
const allComponents = ids
  .map((id) => ({
    id,
    next: fromPrimitive.get(id)?.doc ?? read(indexOf('react-next', id), id),
    upstream: fromPrimitive.has(id) ? null : read(indexOf('react', id)),
  }))
  .filter((c): c is { id: string; next: ComponentDoc; upstream: ComponentDoc | null } => !!c.next)
const components = allComponents.filter((c) => !only || only.has(c.id))
if (only) {
  for (const id of only) {
    if (!components.some((c) => c.id === id)) {
      console.error(`docs: no react-next component \`${id}\``)
      process.exit(1)
    }
  }
}
// Every namespace, to name the parts an adapter reuses from another component (`MenuItem`). Read
// from the index texts, so that `--only` names them as a full run does.
const namespaces = [
  ...new Set(
    readdirSync(at('packages/ui-react/src'))
      .filter((id) => existsSync(indexOf('react-next', id)))
      .flatMap((id) => [
        ...readFileSync(indexOf('react-next', id), 'utf8').matchAll(
          /^export (?:\* as (\w+)|\{ (?:\w+ as )?([A-Z]\w*)\b)/gm,
        ),
      ])
      .map((m) => m[1] ?? m[2]),
  ),
]

const readList = <T>(name: string): Record<string, Record<string, T>> =>
  JSON.parse(readFileSync(resolve(import.meta.dirname, name), 'utf8'))
const allowlistAll = readList<string>('allowlist.json')
const trackedAll = readList<number>('tracked.json')

const sameDefault = (a: string, b: string) => a.replace(/"/g, "'") === b.replace(/"/g, "'")

/** Whether a default as written is a literal (a string, number or boolean, or `null`). */
const isLiteralDefault = (text: string) =>
  /^(?:true|false|null|-?\d+(?:\.\d+)?|'[^']*'|"[^"]*")$/.test(text.trim())

/** The DOM event handlers React accepts from `@types/react` on some part, without documenting them. */
const nativeNames = new Set(
  allComponents.flatMap(({ next }) =>
    next.parts.flatMap((part) =>
      [...part.acceptedNames].filter(
        (n) =>
          /^on[A-Z]/.test(n) && !part.props.some((p) => p.name === n) && !part.ignoredNames.has(n),
      ),
    ),
  ),
)

/**
 * A prop React re-documents as the element's own: a DOM event handler name whose type still takes
 * a React event (`Menu.Item`'s `onClick`), or an `aria-*` attribute. A part that omits the
 * element's handler and declares its own (`MediaPlayer.Root`'s `onVolumeChange: ChangeHandler`)
 * has a callback of its own, which each framework declares.
 */
const isNative = (prop: PropDoc) =>
  prop.name.startsWith('aria-') ||
  (nativeNames.has(prop.name) && /\bReact\.\w*Event(Handler)?\b/.test(prop.type))

/** A type's top-level union members, sorted: `B | A` and `A | B` are the same type. */
function normalizeType(type: string) {
  const members: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < type.length; i++) {
    const c = type[i]
    if ('([{<'.includes(c)) depth++
    else if (')]}>'.includes(c) && type[i - 1] !== '=') depth--
    else if (depth === 0 && type.startsWith(' | ', i)) {
      members.push(type.slice(start, i))
      start = i + 3
    }
  }
  members.push(type.slice(start))
  return members.toSorted().join(' | ')
}

function generate(id: string, next: ComponentDoc, upstream: ComponentDoc | null) {
  const primitive = fromPrimitive.get(id)
  const upstreamIndex = indexOf('react', id)
  const referenceDir = primitive
    ? undefined
    : REFERENCE_DIRS.map((d) => at(`${d}/${id}`)).find((d) => existsSync(`${d}/types.md`))
  const reference = referenceDir
    ? readUpstreamReference(readFileSync(`${referenceDir}/types.md`, 'utf8'))
    : null
  // A page documents the components its `types.ts` imports (RadioGroup's page has Radio's parts).
  const pageComponents = referenceDir
    ? [
        ...readFileSync(`${referenceDir}/types.ts`, 'utf8').matchAll(
          /from '@base-ui\/react\/([\w-]+)'/g,
        ),
      ].map((m) => m[1])
    : []
  const adapters = readAdapters(ROOT, id, next.namespace, namespaces, !next.parts.length)
  const web = readWeb(ROOT, id)
  // A single-part component's part is named like the component in React and `Root` on the element.
  const webPartOf = (name: string) =>
    web?.parts.get(name) ?? (name === next.namespace ? web?.parts.get('Root') : undefined)
  // Parity across frameworks.

  const parity: Diff[] = []

  function frameworkNames(part: PartDoc) {
    const perProp = new Map<string, Record<string, { name: string; via: string } | null>>()
    const frameworkOnly: Record<string, { name: string; reason: string }[]> = {}
    for (const prop of part.props)
      perProp.set(prop.name, { react: { name: prop.name, via: 'prop' } })
    for (const framework of FRAMEWORKS) {
      const adapter = adapters[framework].parts
      if (!adapter) continue
      const names = adapter.get(part.name)
      if (!names) {
        parity.push({
          id: `${framework}:${part.name}`,
          message: `${framework} has no ${part.name} part`,
        })
        for (const prop of part.props) perProp.get(prop.name)![framework] = null
        continue
      }
      const used = new Set<AdapterName>()
      for (const prop of part.props) {
        const native = isNative(prop)
        const expected = expectedChannel(framework, prop.name, native)
        const match = findName(framework, names, prop.name, expected)
        const found = match?.found
        const channel = match?.channel ?? expected
        const present = found || !channel.declared
        perProp.get(prop.name)![framework] = present
          ? { name: channel.name, via: channel.via }
          : null
        if (found) used.add(found)
        if (!present) {
          parity.push({
            id: `${framework}:${part.name}:${prop.name}:missing`,
            message: `${framework} ${part.name} lacks \`${prop.name}\` (expected \`${channel.name}\`)`,
          })
        } else if (
          found?.default != null &&
          prop.default !== null &&
          isLiteralDefault(found.default) &&
          !sameDefault(found.default, prop.default)
        ) {
          // A default the adapter leaves out, or writes as an expression, is not a diff.
          parity.push({
            id: `${framework}:${part.name}:${prop.name}:default`,
            message: `${framework} ${part.name} \`${channel.name}\` defaults to ${found.default}, not ${prop.default}`,
          })
        }
      }
      for (const name of names) {
        if (used.has(name)) continue
        const vModel = /^update:(\w+)$/.exec(name.name)?.[1]
        // Svelte and Solid write HTML attributes and DOM events in lower case (`autofocus`).
        const html =
          framework === 'svelte' || framework === 'solid'
            ? [...part.acceptedNames].find((n) => n !== name.name && n.toLowerCase() === name.name)
            : undefined
        const reason =
          FRAMEWORK_OWN[framework][`${part.name}.${name.name}`] ??
          FRAMEWORK_OWN[framework][name.name] ??
          (vModel && (perProp.has(vModel) || part.acceptedNames.has(vModel))
            ? `v-model of \`${vModel}\``
            : null) ??
          (html ? `HTML attribute \`${html}\`, in the framework's case` : null) ??
          (part.ignoredNames.has(name.name)
            ? '`@ignore` upstream, left out of its reference'
            : null) ??
          (part.acceptedNames.has(name.name)
            ? 'inherited from @types/react, undocumented upstream'
            : null)
        if (reason) {
          ;(frameworkOnly[framework] ??= []).push({ name: name.name, reason })
          continue
        }
        parity.push({
          id: `${framework}:${part.name}:${name.name}:extra`,
          message: `${framework} ${part.name} declares \`${name.name}\`, which React does not`,
        })
      }
    }
    const webPart = webPartOf(part.name)
    if (web) {
      if (!webPart) {
        parity.push({ id: `web:${part.name}`, message: `web has no ${part.name} part` })
        for (const prop of part.props) perProp.get(prop.name)!.web = null
      } else {
        const used = new Set<WebName>()
        for (const prop of part.props) {
          const match = findWebName(webPart.names, prop.name, isNative(prop))
          perProp.get(prop.name)!.web = match?.channel ?? null
          for (const name of match?.used ?? []) used.add(name)
          if (!match) {
            parity.push({
              id: `web:${part.name}:${prop.name}:missing`,
              message: `web ${part.name} lacks \`${prop.name}\``,
            })
          }
        }
        for (const name of webPart.names) {
          if (used.has(name)) continue
          if (part.acceptedNames.has(name.name)) {
            ;(frameworkOnly.web ??= []).push({
              name: name.name,
              reason: 'inherited from @types/react, undocumented upstream',
            })
            continue
          }
          parity.push({
            id: `web:${part.name}:${name.name}:extra`,
            message: `web ${part.name} declares \`${name.name}\`, which React does not`,
          })
        }
      }
    }
    return { perProp, frameworkOnly }
  }

  // Upstream: `tests/ui-upstream/react` (source and JSDoc) and the generated reference.

  const upstreamDiffs: Diff[] = []

  function compareNames(
    source: string,
    partName: string,
    what: string,
    ours: string[],
    theirs: string[],
  ) {
    for (const name of ours.filter((n) => !theirs.includes(n))) {
      upstreamDiffs.push({
        id: `${source}:${partName}:${name}:extra`,
        message: `${partName} ${what} \`${name}\` is not in ${source}`,
      })
    }
    for (const name of theirs.filter((n) => !ours.includes(n))) {
      upstreamDiffs.push({
        id: `${source}:${partName}:${name}:missing`,
        message: `${partName} ${what} \`${name}\` from ${source} is missing`,
      })
    }
  }

  // A component upstream does not have (Listbox) has no types.md and no source to compare with:
  // its react-next source and JSDoc are the reference, so no upstream difference can exist.
  const isNew = !upstream && !referenceDir && !primitive

  function compareUpstream(part: PartDoc) {
    if (isNew || primitive) {
      return
    }
    const source = upstream?.parts.find((p) => p.name === part.name)
    if (!source) {
      upstreamDiffs.push({
        id: `react:${part.name}:extra`,
        message: `${part.name} is not an upstream part`,
      })
    } else {
      compareNames(
        'react',
        part.name,
        'prop',
        part.props.map((p) => p.name),
        source.props.map((p) => p.name),
      )
      for (const prop of part.props) {
        const theirs = source.props.find((p) => p.name === prop.name)
        for (const field of ['type', 'default', 'required', 'description'] as (keyof PropDoc)[]) {
          const same =
            field === 'type'
              ? normalizeType(prop.type) === normalizeType(theirs?.type ?? '')
              : theirs?.[field] === prop[field]
          if (theirs && !same) {
            upstreamDiffs.push({
              id: `react:${part.name}:${prop.name}:${field}`,
              message: `${part.name} \`${prop.name}\` ${field}: ${JSON.stringify(prop[field])} upstream ${JSON.stringify(theirs[field])}`,
            })
          }
        }
      }
      if (part.description !== source.description) {
        upstreamDiffs.push({
          id: `react:${part.name}:description`,
          message: `${part.name} description differs`,
        })
      }
      for (const key of ['dataAttributes', 'cssVariables'] as const) {
        compareNames(
          'react',
          part.name,
          key,
          part[key].map((a) => a.name),
          source[key].map((a) => a.name),
        )
        for (const attribute of part[key]) {
          const theirs = source[key].find((a) => a.name === attribute.name)
          if (theirs && theirs.description !== attribute.description) {
            upstreamDiffs.push({
              id: `react:${part.name}:${attribute.name}:description`,
              message: `${part.name} \`${attribute.name}\` description differs`,
            })
          }
        }
      }
    }
    const docs = reference?.get(part.name)
    if (!docs) {
      upstreamDiffs.push({
        id: `types.md:${part.name}`,
        message: `${part.name} has no table in types.md`,
      })
      return
    }
    compareNames(
      'types.md',
      part.name,
      'prop',
      part.props.map((p) => p.name),
      [...docs.props.keys()],
    )
    for (const prop of part.props) {
      const def = docs.props.get(prop.name)
      if (def !== undefined && def !== prop.default) {
        upstreamDiffs.push({
          id: `types.md:${part.name}:${prop.name}:default`,
          message: `${part.name} \`${prop.name}\` default ${prop.default} in source, ${def} in types.md`,
        })
      }
    }
    compareNames(
      'types.md',
      part.name,
      'data attribute',
      part.dataAttributes.map((a) => a.name),
      docs.dataAttributes,
    )
    compareNames(
      'types.md',
      part.name,
      'CSS variable',
      part.cssVariables.map((a) => a.name),
      docs.cssVariables,
    )
  }

  // A table of a part of another component on the same page belongs to that component's check.
  const foreignParts = new Set(
    pageComponents
      .filter((other) => other !== id)
      .flatMap((other) => allComponents.find((c) => c.id === other)?.next.parts ?? [])
      .map((p) => p.name),
  )
  if (!referenceDir && !isNew && !primitive) {
    upstreamDiffs.push({ id: 'types.md', message: `${id} has no types.md upstream` })
  }
  for (const name of reference?.keys() ?? []) {
    if (!next.parts.some((p) => p.name === name) && !foreignParts.has(name)) {
      upstreamDiffs.push({
        id: `types.md:${name}:missing`,
        message: `types.md documents ${name}, which react-next does not export`,
      })
    }
  }
  if (isNew || primitive) {
    // Nothing to compare with.
  } else if (!upstream) {
    upstreamDiffs.push({ id: 'react', message: `${id} is not an upstream component` })
  } else if (upstream.namespace !== next.namespace) {
    upstreamDiffs.push({
      id: 'react:namespace',
      message: `react-next exports \`${next.namespace}\`, upstream \`${upstream.namespace}\``,
    })
  }
  for (const part of upstream?.parts ?? []) {
    if (!next.parts.some((p) => p.name === part.name)) {
      upstreamDiffs.push({
        id: `react:${part.name}:missing`,
        message: `upstream part ${part.name} is missing`,
      })
    }
  }

  // Assemble.

  const onPrimitive = primitiveIds.has(id)

  const timePicker = id === 'time-picker' || id === 'time-range-picker'
  const range = id === 'time-range-picker'
  const choose = range ? 'Choose times' : 'Choose time'
  const preset = range ? 'a time range' : 'a time'
  const timeDescriptions: Record<string, string> = {
    Popup: `The dialog named "${choose}" by default. Opening it focuses the active option in the first list or column.\nRenders a \`<div>\` element.`,
    Trigger: `A button that opens the popup. Its default name is "${choose}" and includes the selection once chosen.\nRenders a \`<button>\` element.`,
    Preset: `A button that selects ${preset} or computes one from the current time.\nRenders a \`<button>\` element.`,
  }

  const parts = next.parts.map((part) => {
    compareUpstream(part)
    // Upstream's reference order, then the declaration order (a stable sort keeps ties).
    const order = [...(reference?.get(part.name)?.props.keys() ?? [])]
    const rank = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length)
    const props = part.props.toSorted((a, b) => rank(a.name) - rank(b.name))
    const { perProp, frameworkOnly } = frameworkNames({ ...part, props })
    const angularSelector = adapters.angular.selectors?.get(part.name)
    const conventional = `hamur${next.namespace}${part.name === next.namespace ? '' : part.name}`
    return {
      name: part.name,
      export: part.export,
      // The `Documentation: [link]` line is for editors, as in upstream's reference.
      description:
        (timePicker ? timeDescriptions[part.name] : undefined) ??
        part.description.replace(/\n*Documentation: .*$/, ''),
      props: props.map((prop) => ({
        ...prop,
        ...(timePicker && part.name === 'Preset' && prop.name === 'value'
          ? {
              description: `Pass ${preset} (${range ? "{ start: '09:00', end: '17:00' }" : "'12:00'"}) or a function that receives the current time and returns ${preset}. The function preset is disabled until \`now\` is available.`,
            }
          : {}),
        kind: /^on[A-Z]/.test(prop.name) ? 'event' : 'prop',
        frameworks: perProp.get(prop.name),
      })),
      frameworkOnly,
      element: webPartOf(part.name)?.tag ?? null,
      ...(angularSelector && angularSelector !== conventional && { angularSelector }),
      dataAttributes:
        onPrimitive && props.some((prop) => prop.name === 'render')
          ? [...part.dataAttributes, { name: DATA_SLOT, description: SLOT_TEXT }]
          : part.dataAttributes,
      cssVariables: part.cssVariables,
    }
  })

  const frameworks = {} as Record<Framework, { status: 'ported' | 'notPorted'; source?: string }>
  for (const framework of FRAMEWORKS) {
    const adapter = adapters[framework]
    if (!adapter.parts || !adapter.index) {
      frameworks[framework] = { status: 'notPorted' }
      continue
    }
    frameworks[framework] = { status: 'ported', source: rel(adapter.index) }
    // An app imports the component from `<package>/<id>`, as from `@base-ui/react/<id>`.
    if (!adapter.index.endsWith(`/src/${id}/index.ts`)) {
      parity.push({
        id: `${framework}:entry`,
        message: `${framework} exports ${next.namespace} from ${rel(adapter.index)}, not from its \`${id}\` entry`,
      })
    }
    for (const name of adapter.parts.keys()) {
      if (!next.parts.some((p) => p.name === name)) {
        parity.push({
          id: `${framework}:${name}:extra`,
          message: `${framework} has a ${name} part, React does not`,
        })
      }
    }
  }

  const webStatus: { status: 'ported' | 'notPorted'; source?: string } = web
    ? { status: 'ported', source: rel(web.index) }
    : { status: 'notPorted' }
  if (web) {
    for (const name of web.parts.keys()) {
      if (!next.parts.some((p) => webPartOf(p.name) === web.parts.get(name))) {
        parity.push({
          id: `web:${name}:extra`,
          message: `web has a ${name} part, React does not`,
        })
      }
    }
  }

  const allowlist = allowlistAll[id] ?? {}
  const tracked = trackedAll[id] ?? {}
  const withReason = (diffs: Diff[]) =>
    diffs.map((d) => ({
      ...d,
      allowed: allowlist[d.id] ?? null,
      tracked: tracked[d.id] ? `BN-${tracked[d.id]}` : null,
    }))

  const data = {
    component: next.namespace,
    // `new`: not in upstream's `tests/ui-upstream/react`; react-next's source is the reference.
    origin: isNew || (primitive && !existsSync(upstreamIndex)) ? 'new' : 'upstream',
    generatedBy: 'bun scripts/ui/docs/gen.ts',
    sources: primitive
      ? { primitive: primitive.source }
      : {
          'react-next': rel(indexOf('react-next', id)),
          react: upstream ? rel(upstreamIndex) : null,
          'react reference': referenceDir ? rel(`${referenceDir}/types.md`) : null,
        },
    frameworks: { ...frameworks, web: webStatus },
    parts,
    otherExports: next.others,
    parity: withReason(parity),
    upstream: withReason(upstreamDiffs),
  }
  const all = [...data.parity, ...data.upstream]
  const matches = (key: string) => all.some((d) => d.id === key)
  return {
    data,
    open: all.filter((d) => !d.allowed && !d.tracked),
    unused: [
      ...Object.keys(allowlist).filter((key) => !matches(key)),
      ...Object.keys(tracked).filter((key) => !matches(key)),
    ],
  }
}

// Write or check.

const results = components.map(({ id, next, upstream }) => ({
  id,
  ...generate(id, next, upstream),
}))
if (verbose)
  for (const { id } of components)
    console.log(
      `docs: ${id}: ${fromPrimitive.has(id) ? `primitive (${fromPrimitive.get(id)!.source})` : 'react-next source and upstream'}`,
    )
import { agentRows } from './agents'
const files = new Map<string, string>()
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`
for (const r of results) files.set(`scripts/ui/reports/docs/${r.id}.json`, json(r.data))
if (!only) {
  files.set('scripts/ui/reports/agents.json', json(agentRows()))
  files.set(
    'scripts/ui/reports/docs/index.json',
    json({
      generatedBy: 'bun scripts/ui/docs/gen.ts',
      components: results.map((r) => ({
        id: r.id,
        component: r.data.component,
        parts: r.data.parts.length,
        props: r.data.parts.reduce((n, p) => n + p.props.length, 0),
        ported: FRAMEWORKS.filter((f) => r.data.frameworks[f].status === 'ported'),
        notPorted: FRAMEWORKS.filter((f) => r.data.frameworks[f].status === 'notPorted'),
        web: r.data.frameworks.web.status === 'ported',
        // Differences that are not by design: tracked by an issue, or new.
        openParity: r.data.parity.filter((d) => !d.allowed).length,
        openUpstream: r.data.upstream.filter((d) => !d.allowed).length,
        issues: [
          ...new Set(
            [...r.data.parity, ...r.data.upstream].flatMap((d) => (d.tracked ? [d.tracked] : [])),
          ),
        ],
      })),
    }),
  )
}
const unusedComponents = [...Object.keys(allowlistAll), ...Object.keys(trackedAll)].filter(
  (id) => !only && !results.some((r) => r.id === id),
)

let stale = 0
for (const r of results) {
  const diffs = [...r.data.parity, ...r.data.upstream]
  if (!diffs.length && !r.unused.length) continue
  console.log(`${r.id}:`)
  for (const d of diffs) {
    const status = d.allowed ? 'allowed' : (d.tracked?.padEnd(7) ?? 'OPEN   ')
    console.log(`  ${status} ${d.id}  ${d.message}${d.allowed ? `  (${d.allowed})` : ''}`)
  }
  for (const key of r.unused) console.log(`  unused allowlist or tracked entry: ${key}`)
}
for (const id of unusedComponents) console.log(`unused allowlist or tracked component: ${id}`)
for (const [path, text] of files) {
  const fresh = existsSync(at(path)) && readFileSync(at(path), 'utf8') === text
  if (fresh) continue
  stale++
  if (check) console.log(`${path} is stale: run bun scripts/ui/docs/gen.ts`)
  else {
    mkdirSync(at('scripts/ui/reports/docs'), { recursive: true })
    writeFileSync(at(path), text)
  }
}

const open = results.reduce((n, r) => n + r.open.length, 0)
const unused = results.reduce((n, r) => n + r.unused.length, 0) + unusedComponents.length
const elapsed = () => Math.round(performance.now() - started)
const count = (key: 'allowed' | 'tracked') =>
  results.reduce(
    (n, r) => n + [...r.data.parity, ...r.data.upstream].filter((d) => d[key]).length,
    0,
  )
const summary = `${results.length} components, ${open} open, ${count('tracked')} tracked, ${count('allowed')} allowed, ${unused} unused entries`
if (check) {
  let failed = 0
  if (surface) {
    const { inspectSurface } = await import('./surface')
    const nuxt = Bun.spawnSync(['bun', 'scripts/ui/nuxt-exports.ts', '--check'], {
      cwd: ROOT,
      stdout: 'inherit',
      stderr: 'inherit',
    })
    if (!nuxt.success) failed++
    for (const { id, next } of components) {
      if (!next.parts.length) continue
      const problems = await inspectSurface(
        ROOT,
        id,
        next,
        read(indexOf('react-next', id), id),
        namespaces,
        fromPrimitive.has(id),
      )
      for (const problem of problems) console.error('surface: ' + problem)
      failed += problems.length
    }
    console.log(`surface: ${components.length} components, ${failed} differences`)
  }
  const ok = stale === 0 && open === 0 && unused === 0 && failed === 0
  console.log(
    `docs --check: ${ok ? 'ok' : 'failed'} (${summary}, ${stale} stale) in ${elapsed()}ms`,
  )
  process.exit(ok ? 0 : 1)
}
console.log(`docs: wrote ${stale} of ${files.size} files (${summary}) in ${elapsed()}ms`)
