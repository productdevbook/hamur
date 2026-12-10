import { Fragment, isElement } from './element'
import type { NeutralElement } from './element'

/** What an adapter supplies to turn neutral elements into its own nodes. */
export interface NodeAdapter {
  /** The framework's fragment marker. */
  Fragment: unknown
  /** Creates a node. `props.children` can be a slot or snippet function from a `render` call. */
  h(type: unknown, props: Record<string, any>, children: unknown[]): unknown
  /** True for a component of the library under test, false for a function component of a test file. */
  isComponent(type: unknown): boolean
  /**
   * True when the adapter takes a function child as `props.children` (a slot or snippet called with
   * the part's state, e.g. `Dialog.Root`'s `({ payload }) => ...`). The converter then wraps it so
   * what it returns is converted too. Without it the function stays among the children, unchanged.
   */
  functionChildren?: boolean
  /**
   * True when an array child stays a nested list (React gives it its own key space, so a sibling
   * does not move when the array grows or shrinks). By default the children are flattened.
   */
  nestedArrays?: boolean
  /** True when a `render` element can be converted to a node (not only to a function that returns one). */
  renderTakesNode?: boolean
  /** A framework component that hosts a test-file function component (hooks live there). */
  host(fn: (props: any) => unknown): unknown
  /**
   * Renames React props to the adapter's (`className`, `htmlFor`, `onClick`, `ref` objects).
   * Must be idempotent: a `render` function gets props that are already adapter names.
   */
  props(type: unknown, props: Record<string, any>): Record<string, any>
}

function toListFlat(children: unknown): unknown[] {
  if (children === undefined || children === null) {
    return []
  }
  return Array.isArray(children) ? children.flat(Infinity) : [children]
}

function chain(a: unknown, b: unknown) {
  return (...args: unknown[]) => {
    ;(a as (...args: unknown[]) => void)(...args)
    ;(b as (...args: unknown[]) => void)(...args)
  }
}

/**
 * Merges the props of a `render` element with the props the component passes it. As upstream
 * (`mergeProps(props, render.props)`), the element's own value wins; classes, styles, refs and
 * event handlers combine.
 */
export function mergeRenderProps(element: Record<string, any>, allInjected: Record<string, any>) {
  // An injected `undefined` keeps its key, as `<Tab {...props} />` does in React and Solid: a part that
  // fixes its keys at creation (Solid's tree) must see `data-pinned` before it turns true. It never hides
  // the element's own value, which is spread after it.
  const injected = allInjected
  const merged: Record<string, any> = { ...injected, ...element }
  for (const name of Object.keys(element)) {
    if (!(name in injected)) {
      continue
    }
    const a = element[name]
    const b = injected[name]
    if (name === 'class' && typeof a === 'string' && typeof b === 'string') {
      merged.class = `${b} ${a}`
    } else if (name === 'style' && a && b && typeof a === 'object' && typeof b === 'object') {
      merged.style = { ...a, ...b }
    } else if (
      (name === 'ref' || /^on[A-Za-z]/.test(name)) &&
      typeof a === 'function' &&
      typeof b === 'function'
    ) {
      merged[name] = chain(a, b)
    }
  }
  return merged
}

export function createConverter(adapter: NodeAdapter) {
  const toList = (children: unknown): unknown[] => {
    if (!adapter.nestedArrays) {
      return toListFlat(children)
    }
    if (children === undefined || children === null) {
      return []
    }
    return Array.isArray(children) ? children : [children]
  }
  const hosts = new WeakMap<object, unknown>()
  const hostFor = (fn: (props: any) => unknown) => {
    let host = hosts.get(fn)
    if (!host) {
      host = adapter.host(fn)
      hosts.set(fn, host)
    }
    return host
  }

  function build(type: unknown, props: Record<string, any>, kids: unknown[], key: unknown) {
    const next = { ...props }
    if (key !== null && key !== undefined) {
      next.key = key
    }
    if (typeof type === 'function' && !adapter.isComponent(type)) {
      // A function component of the test file: its props travel as one value to the host.
      const { key: _key, ...forwarded } = next
      return adapter.h(
        hostFor(type as (props: any) => unknown),
        {
          p: kids.length ? { ...forwarded, children: kids } : forwarded,
          ...(_key === undefined ? {} : { key: _key }),
        },
        [],
      )
    }
    if ('render' in next) {
      next.render = convertRender(next.render)
    }
    if (adapter.functionChildren && kids.length === 1 && typeof kids[0] === 'function') {
      const fn = kids[0] as (...args: unknown[]) => unknown
      next.children = (...args: unknown[]) => node(fn(...args))
      return adapter.h(type, next, [])
    }
    return adapter.h(type, next, kids.map(node))
  }

  function convertRender(render: unknown) {
    if (isElement(render)) {
      const { children, ...own } = render.props
      const normalized = adapter.props(render.type, own)
      // A test-file function component forwards `ref` as a prop, which a node's `ref` would hide.
      if (adapter.renderTakesNode && typeof render.type !== 'function') {
        return build(render.type, normalized, toList(children), render.key)
      }
      return (injected: Record<string, any>) => {
        const ownKids = toList(children)
        const { children: injectedChildren, ...rest } = injected ?? {}
        const merged = mergeRenderProps(normalized, rest)
        if (ownKids.length === 0 && injectedChildren !== undefined) {
          merged.children = injectedChildren
        }
        return build(render.type, merged, ownKids, render.key)
      }
    }
    if (typeof render === 'function') {
      return (props: Record<string, any>, state: unknown) => node((render as any)(props, state))
    }
    return render
  }

  function node(value: unknown): unknown {
    if (Array.isArray(value)) {
      return value.map(node)
    }
    if (!isElement(value)) {
      return value
    }
    return element(value)
  }

  function element(el: NeutralElement): unknown {
    const { type, key } = el
    const { children, ...props } = el.props
    if (type === Fragment) {
      return adapter.h(adapter.Fragment, key === null ? {} : { key }, toList(children).map(node))
    }
    return build(type, adapter.props(type, props), toList(children), key)
  }

  // The node type is the adapter's own, which this module does not know.
  return { node: node as (value: unknown) => any, build }
}
