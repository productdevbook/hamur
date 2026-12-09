import * as React from 'react'
import { conditionName, treeNames } from '../../../../packages/ui-core/src/primitive/tree'
import type {
  PartChild,
  PartDerived,
  PartNode,
  PartTree,
  PartWhen,
} from '../../../../packages/ui-core/src/primitive/tree'

const NOOP = () => {}

type Scope = Record<string, unknown>

const read = (scope: Scope, name: string): unknown => {
  const [head, ...path] = name.split('.')
  return path.reduce<any>((value, key) => value?.[key], scope[head])
}

const holdsOne = (condition: string, scope: Scope) => {
  const negated = condition.startsWith('!')
  const body = negated ? condition.slice(1) : condition
  const value = read(scope, conditionName(body))
  const equals = body.indexOf('=')
  const result = body.endsWith('?')
    ? value !== undefined
    : body.endsWith('[]')
      ? Array.isArray(value)
      : equals >= 0
        ? String(value) === body.slice(equals + 1)
        : Boolean(value)
  return negated ? !result : result
}

const holdsEither = (condition: string, scope: Scope) =>
  condition.split('|').some((term) => holdsOne(term, scope))

const holds = (when: PartWhen, scope: Scope) =>
  typeof when === 'string'
    ? holdsEither(when, scope)
    : when.every((condition) => holdsEither(condition, scope))

const fill = (template: unknown, arg: unknown): unknown =>
  typeof template === 'string'
    ? template === '$0'
      ? arg
      : template.replace('$0', () => String(arg))
    : Array.isArray(template)
      ? template.map((entry) => fill(entry, arg))
      : template && typeof template === 'object'
        ? Object.fromEntries(Object.entries(template).map(([key, v]) => [key, fill(v, arg)]))
        : template

const file = (name: unknown) => new File(['data'], String(name), { type: '' })

const derive = (from: PartDerived, scope: Scope) => {
  const value = read(scope, from.from)
  if (value === undefined) {
    const fallback = from.default as { when?: PartWhen; value?: unknown; otherwise?: unknown }
    return fallback && typeof fallback === 'object' && 'when' in fallback && fallback.when
      ? holds(fallback.when, scope)
        ? fallback.value
        : fallback.otherwise
      : from.default
  }
  if (from.format !== undefined) return from.format.replace('$0', () => String(value))
  if (from.files) return Array.isArray(value) ? value.map(file) : undefined
  if (from.list !== undefined && holds(from.list, scope)) return value === null ? [] : [value]
  return from.as !== undefined ? { [from.as]: value, ...from.with } : value
}

/**
 * The element of `tree` for a state's props (BN-626): a part's `options` take the props the tree
 * does not read, a node whose `when` fails gives way to its `keep` children.
 */
export function buildTree(
  tree: PartTree,
  components: Record<string, any>,
  state: Record<string, unknown>,
): React.ReactElement {
  const names = new Set(treeNames(tree))
  const options = Object.fromEntries(Object.entries(state).filter(([name]) => !names.has(name)))
  const type = (part: string, own: any) => {
    if (part === 'Fragment') return React.Fragment
    if (/^[a-z]/.test(part)) return part
    const [head, tail] = part.split('.')
    const found = tail ? components[head]?.[tail] : (own?.[head] ?? components[head])
    if (!found)
      throw new Error(
        `hamur tests: the tree of ${tree.component} names ${part}, which no component has.`,
      )
    return found
  }
  const render = (child: PartChild, scope: Scope, own: any): React.ReactNode[] => {
    if (typeof child === 'string') return [child]
    if ('read' in child) {
      const paths = typeof child.read === 'string' ? [child.read] : child.read
      const values = paths.map((name) => String(read(scope, name)))
      return [
        child.template === undefined
          ? values[0]
          : child.template.replace(/\$(\d)/g, (_, at) => values[Number(at)]),
      ]
    }
    if ('text' in child) return holds(child.when, scope) ? [child.text] : []
    const node: PartNode = child
    const children = node.children ?? []
    if (node.when && !holds(node.when, scope)) {
      return children
        .filter((inner) => typeof inner === 'object' && 'keep' in inner)
        .flatMap((inner) => render(inner, scope, own))
    }
    const entries = node.each
      ? ((node.each
          .map((name) => (name.startsWith('$') ? read(scope, name) : state[name]))
          .find((value) => value != null) ?? []) as unknown[])
      : undefined
    const count =
      entries !== undefined
        ? entries.length
        : node.repeat === undefined
          ? 1
          : typeof node.repeat === 'number'
            ? node.repeat
            : typeof node.repeat === 'string'
              ? Number(state[node.repeat])
              : Number(node.repeat.map((name) => state[name]).find((value) => value != null) ?? 1)
    const inside = node.scope ? components[node.scope] : own
    return Array.from({ length: count }, (_, index) => {
      const here: Scope = entries
        ? { ...scope, [node.as ?? '$item']: entries[index], $index: index }
        : node.repeat === undefined
          ? scope
          : { ...scope, $index: index }
      const props: Record<string, unknown> = { ...node.props }
      if (typeof node.options === 'string') {
        props[node.options] = { ...(props[node.options] as object), ...options }
      } else if (node.options) Object.assign(props, options)
      for (const [prop, from] of Object.entries(node.bind ?? {})) {
        if (typeof from === 'string') props[prop] = read(here, from)
        else if ('from' in from) {
          const value = derive(from, here)
          if (value !== undefined || !from.omit) props[prop] = value
        } else props[prop] = holds(from.when, here) ? from.value : from.otherwise
      }
      for (const [prop, when] of Object.entries(node.handlers ?? {})) {
        props[prop] = when === true || holds(when, here) ? NOOP : undefined
      }
      for (const [prop, call] of Object.entries(node.calls ?? {})) {
        props[prop] =
          call.when === undefined || holds(call.when, here)
            ? (arg: unknown) => (call.map ? call.map[String(arg)] : fill(call.template, arg))
            : undefined
      }
      if (node.render) {
        props.render =
          node.render.when === undefined || holds(node.render.when, here)
            ? React.createElement(node.render.element, node.render.props)
            : undefined
      }
      const body = (scoped: Scope) => children.flatMap((inner) => render(inner, scoped, inside))
      const fn = node.fn
      const inner: React.ReactNode[] = fn
        ? fn.when === undefined || holds(fn.when, here)
          ? [
              (...values: unknown[]) => {
                const rendered = body({
                  ...here,
                  ...Object.fromEntries(fn.args.map((name, at) => [name, values[at]])),
                })
                return rendered.length === 1
                  ? rendered[0]
                  : React.createElement(React.Fragment, null, ...rendered)
              },
            ]
          : []
        : body(here)
      const keyed =
        node.repeat === undefined && !entries ? props : { key: `${node.part}${index}`, ...props }
      return React.createElement(type(node.part, own), keyed, ...inner)
    })
  }
  const rendered = render(tree.root, state, components[tree.component])
  return rendered.length === 1
    ? (rendered[0] as React.ReactElement)
    : React.createElement(React.Fragment, null, ...rendered)
}
