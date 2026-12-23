/**
 * The tree half of the Solid neutral layer: turns neutral elements into Solid components without
 * the JSX compiler (`createComponent` for components, `dynamic` for intrinsic elements).
 *
 * Solid has no virtual DOM to diff, so a render of the test tree yields descriptors (`Node`) and
 * a positional reconciler keeps one Solid instance per position: the same type (and key) at the
 * same place updates in place through reactive props, anything else mounts anew, as React does.
 *
 * This module runs twice in a test run: as itself (the client, under `adapter.tsx`) and as the
 * server copy (`?bnssr`, under `server.ts`, see `test/ssr/serverGraph.mts`), where `solid-js` and
 * `@solidjs/web` are the server builds. Both copies build the same owner tree for the same
 * element, which is what makes the server's hydration keys match the client's.
 */
import {
  $PROXY,
  createEffect,
  Errored,
  createMemo,
  createSignal,
  mapArray,
  onCleanup,
  untrack,
} from 'solid-js'
import type { Accessor } from 'solid-js'
import { createComponent, dynamic, isServer } from '@solidjs/web'
import { styleToString } from '@hamur/ui-core'
import {
  commitEffects,
  createConverter,
  createHookInstance,
  disposeEffects,
  isElement,
  renderWithHooks,
} from '@hamur/ui-behavior-tests/neutral'
import type { NodeAdapter } from '@hamur/ui-behavior-tests/neutral'

// ---------------------------------------------------------------------------------------------
// Descriptors and the reconciler
// ---------------------------------------------------------------------------------------------

const Fragment = Symbol.for('neutral.solid.fragment')

/** What `adapter.h` returns: a node of the test tree, rendered by `renderList`. */
class Node {
  constructor(
    readonly type: unknown,
    readonly props: Record<string, any>,
    readonly key: unknown,
    readonly kids: unknown[],
  ) {}
}

const typeIds = new WeakMap<object, number>()
let nextTypeId = 0
function typeId(type: unknown) {
  if (typeof type === 'string') {
    return type
  }
  // A registered symbol (the Fragment) cannot be a weak map key.
  if (typeof type === 'symbol') {
    return `s${String(type.description)}`
  }
  let id = typeIds.get(type as object)
  if (id === undefined) {
    id = nextTypeId++
    typeIds.set(type as object, id)
  }
  return `#${id}`
}

/**
 * A position's identity, as React matches children: a keyed node by type and key, an unkeyed one
 * by type and index. A node whose identity changes mounts anew.
 */
function identity(node: unknown, index: number) {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return `e${index}`
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return `t${index}`
  }
  if (node instanceof Node) {
    return `n${typeId(node.type)}:${node.key === null || node.key === undefined ? `i${index}` : `k${String(node.key)}`}`
  }
  // A Solid value: what a part passes as children (nodes, an accessor), or a DOM node.
  return `f${index}`
}

// A nested array keeps its own key space (React: a sibling does not move when the array grows or
// shrinks), so it is a keyless fragment at its position.
function toList(value: unknown): unknown[] {
  return Array.isArray(value)
    ? value.map((item) => (Array.isArray(item) ? new Node(Fragment, {}, null, item) : item))
    : [value]
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i])

/** Renders a reactive list of nodes, keeping each position's instance while its identity holds. */
export function renderList(source: Accessor<unknown>) {
  const list = createMemo(() => toList(source()))
  const ids = createMemo(() => list().map(identity), { equals: sameList })
  return mapArray(ids, (id, index) => {
    let last: unknown
    // Between a change of the list and the remap, a position may hold another kind of node.
    const current = createMemo(() => {
      const node = list()[index()]
      if (identity(node, index()) === id) {
        last = node
      }
      return last
    })
    return renderOne(id[0], current)
  })
}

function renderOne(kind: string, current: Accessor<any>): unknown {
  if (kind === 'e') {
    return undefined
  }
  if (kind === 't') {
    return () => String(current() ?? '')
  }
  if (kind === 'f') {
    return () => current()
  }
  const { type } = untrack(current) as Node
  if (type === Fragment) {
    return renderList(() => (current() as Node).kids)
  }
  if (typeof type === 'string') {
    return renderElement(type, current)
  }
  return renderComponent(type as (props: any) => any, current)
}

const isRefObject = (value: unknown): value is { current: unknown } =>
  value !== null && typeof value === 'object' && 'current' in value && !Array.isArray(value)

const refFunctions = new WeakMap<object, (element: unknown) => void>()

/** A ref object as the callback Solid takes, the same callback for the same object. */
function refFunction(ref: unknown) {
  if (!isRefObject(ref)) {
    return ref
  }
  let fn = refFunctions.get(ref)
  if (!fn) {
    fn = (element) => {
      ref.current = element
    }
    refFunctions.set(ref, fn)
  }
  return fn
}

/** The props of an element as Solid's `spread` takes them: `style` objects as text. */
function elementProps(props: Record<string, any>) {
  const out: Record<string, any> = {}
  for (const name of Object.keys(props)) {
    const value = props[name]
    out[name] =
      name === 'style' && value && typeof value === 'object' ? styleToString(value) : value
  }
  return out
}

/**
 * An intrinsic element: `dynamic` creates it once and `spread`s a props object whose values follow
 * the current node. Its children list is made once, so a rerender updates them in place.
 */
function renderElement(tag: string, current: Accessor<Node>) {
  const props = createMemo(() => elementProps(current().props))
  const children = renderList(() => current().kids)
  // An element with `innerHTML` (React's `dangerouslySetInnerHTML`) takes no children: inserting
  // an empty list would clear the markup that was just written.
  const takesChildren = () => !('innerHTML' in props())
  const view: object = new Proxy(
    {},
    {
      get: (_, name): unknown =>
        name === $PROXY
          ? view
          : name === 'children'
            ? takesChildren()
              ? children
              : undefined
            : typeof name === 'string'
              ? props()[name]
              : undefined,
      has: (_, name) =>
        name === $PROXY ||
        (name === 'children' && takesChildren()) ||
        (typeof name === 'string' && name in props()),
      ownKeys: () =>
        takesChildren() ? [...Object.keys(props()), 'children'] : Object.keys(props()),
      getOwnPropertyDescriptor: (_, name) =>
        (name === 'children' && takesChildren()) || (typeof name === 'string' && name in props())
          ? { configurable: true, enumerable: true, get: () => (view as any)[name] }
          : undefined,
    },
  )
  return createComponent(
    dynamic(() => tag),
    view as Record<string, unknown>,
  )
}

/**
 * The props a part hands its `render` function (or a function child), seen by the test's
 * function: `children` is read once, where the part calls it, so a later run of the function (its
 * memo re-runs when a prop it read changes) does not create the part's children again; a `ref`
 * array (`[internalRef, props.ref]`) is one callback, as React merges refs.
 */
function injectedView(props: Record<string, any>) {
  if (!props || typeof props !== 'object') {
    return props
  }
  const hasChildren = untrack(() => 'children' in props)
  // A value with neither (a Combobox item handed to a template child) stays itself: the test
  // compares it by identity.
  if (!hasChildren && !untrack(() => 'ref' in props)) {
    return props
  }
  const children = hasChildren ? untrack(() => props.children) : undefined
  const refs = new WeakMap<object, (element: unknown) => void>()
  const view: Record<string, any> = new Proxy(props, {
    get(target, name, receiver) {
      if (name === 'children') {
        return children
      }
      const value = Reflect.get(target, name, receiver)
      if (name === 'ref' && Array.isArray(value)) {
        let fn = refs.get(value)
        if (!fn) {
          fn = (element) => {
            for (const ref of value.flat(Infinity)) {
              ;(refFunction(ref) as ((element: unknown) => void) | undefined)?.(element)
            }
          }
          refs.set(value, fn)
        }
        return fn
      }
      return value
    },
  })
  return view
}

/**
 * A component (a part, or the host of a test-file function component). Its props follow the
 * current node; `children` and `render` are functions that stay the same while the node's
 * changes, as a Solid part binds them once, and what they return follows the node.
 */
function renderComponent(type: (props: any) => any, current: Accessor<Node>) {
  const hasKids = createMemo(() => current().kids.length > 0)
  const childKind = createMemo(() => typeof current().props.children)
  const renderKind = createMemo(() => typeof current().props.render)
  const functionChild = (...args: unknown[]) => {
    const result = createMemo(() => {
      const fn = current().props.children
      return typeof fn === 'function'
        ? fn(...args.map((arg) => injectedView(arg as Record<string, any>)))
        : undefined
    })
    return renderList(result)
  }
  // A function child takes arguments: a part tells it from an accessor of JSX (no parameters), as
  // Solid's `children` helper does.
  Object.defineProperty(functionChild, 'length', { value: 1 })
  const render = (props: Record<string, any>, state: unknown) => {
    const view = injectedView(props)
    const result = createMemo(() => {
      const fn = current().props.render
      return typeof fn === 'function' ? fn(view, state) : undefined
    })
    return renderList(result)
  }
  const read = (name: string) => {
    if (name === 'children') {
      if (childKind() === 'function') {
        return functionChild
      }
      // Each read creates the children, as compiled JSX does, inside the part's scope (its
      // context reaches them); the part resolves them once.
      return hasKids()
        ? untrack(() => renderList(() => current().kids))
        : untrack(() => current().props.children)
    }
    if (name === 'render' && renderKind() === 'function') {
      return render
    }
    return current().props[name]
  }
  // Only `locale` re-runs the keys: nothing in Combobox reads it reactively, and a host re-render is
  // what makes an accessor that closes over test state return its new result. A controlled `value`
  // or `open`, or an inline callback, must not re-create the part's children.
  const snapshot = createMemo(
    () => {
      const props = current().props
      const names = Object.keys(props)
      return {
        names: hasKids() && !names.includes('children') ? [...names, 'children'] : names,
        values: names.map((name) => (name === 'locale' ? props[name] : undefined)),
      }
    },
    {
      equals: (a, b) =>
        sameList(a.names, b.names) && a.values.every((value, i) => Object.is(value, b.values[i])),
    },
  )
  const keys = () => snapshot().names
  const props: Record<string, any> = new Proxy(
    {},
    {
      get: (_, name) =>
        name === $PROXY ? props : typeof name === 'string' ? read(name) : undefined,
      has: (_, name) => name === $PROXY || (typeof name === 'string' && keys().includes(name)),
      ownKeys: () => keys(),
      getOwnPropertyDescriptor: (_, name) =>
        typeof name === 'string' && keys().includes(name)
          ? { configurable: true, enumerable: true, get: () => read(name) }
          : undefined,
    },
  )
  return createComponent(type, props)
}

// ---------------------------------------------------------------------------------------------
// The node adapter
// ---------------------------------------------------------------------------------------------

/**
 * The Solid components the layer knows: everything the package exports per component (the module
 * `@base-ui/react/<id>` resolves to) and the fixtures. Any other function in a neutral element is a
 * function component of a test file, hosted with the neutral hooks runtime.
 */
const components = new WeakSet<object>()

/**
 * Where each copy's components sit, by module, export and member (`../../src/dialog/index.ts:
 * Dialog.Root`): the server copy finds the server component of a client component a test file put
 * in a neutral element under the same place.
 */
interface Places {
  client: WeakMap<object, string>
  server: Map<string, object>
}
const places: Places = ((globalThis as any)[Symbol.for('hamur/solid-places')] ??= {
  client: new WeakMap(),
  server: new Map(),
})

function register(value: unknown, place: string, depth = 0) {
  if (typeof value === 'function') {
    components.add(value)
    if (isServer) {
      places.server.set(place, value)
    } else if (!places.client.has(value)) {
      places.client.set(value, place)
    }
  }
  if (depth < 1 && value && (typeof value === 'object' || typeof value === 'function')) {
    for (const [name, member] of Object.entries(value)) {
      if (typeof member === 'function') {
        register(member, `${place}.${name}`, depth + 1)
      }
    }
  }
}
for (const [file, module] of Object.entries(
  import.meta.glob(['../../src/*/index.ts', './fixtures/*.tsx'], { eager: true }),
)) {
  for (const [name, value] of Object.entries(module as object)) {
    register(value, `${file}:${name}`)
  }
}

/**
 * The component this copy renders for `type`: in the server copy, the server component in the
 * place of a client one; otherwise `type`.
 */
function own(type: unknown) {
  if (!isServer || typeof type !== 'function') {
    return type
  }
  const place = places.client.get(type)
  if (place === undefined) {
    return type
  }
  const server = places.server.get(place)
  if (!server) {
    throw new Error(
      `Base UI test: no server copy of ${place} is loaded (see test/neutral/server.ts).`,
    )
  }
  return server
}

/** True for a Solid component the layer renders with `createComponent`. */
export function isSolidComponent(type: unknown) {
  return typeof type === 'function' && components.has(type)
}

// React prop names an intrinsic element takes under another name in Solid 2.
const ELEMENT_EVENTS: Record<string, string> = {
  onDoubleClick: 'onDblClick',
  // React's `onFocus`/`onBlur` hear a descendant's focus (React listens to `focusin`/`focusout`).
  onFocus: 'onFocusIn',
  onBlur: 'onFocusOut',
}
// React-only props with no attribute.
const DROPPED = new Set(['suppressHydrationWarning', 'suppressContentEditableWarning'])

/** The elements an `autoFocus` prop has focused once. */
const autoFocused = new WeakSet<HTMLElement>()

/** The controls whose `defaultValue` or `defaultChecked` has been set. */
const initialized = new WeakSet<HTMLElement>()

function intrinsicProps(type: string, props: Record<string, any>) {
  const out: Record<string, any> = {}
  for (const name of Object.keys(props)) {
    const value = props[name]
    if (DROPPED.has(name)) {
      continue
    }
    if (name === 'className') {
      out.class = value
    } else if (name === 'htmlFor') {
      out.for = value
    } else if (name === 'ref') {
      if (value !== null && value !== undefined) {
        out.ref = refFunction(value)
      }
    } else if (name === 'dangerouslySetInnerHTML') {
      // eslint-disable-next-line no-underscore-dangle -- React's prop shape
      out.innerHTML = value?.__html ?? ''
    } else if (name === 'autoFocus') {
      // React focuses an `autoFocus` element when it mounts and writes no attribute (below).
      continue
    } else if (name === 'defaultValue' || name === 'defaultChecked') {
      // React sets the initial value of an uncontrolled control when it mounts (below).
      continue
    } else if (
      name === 'onChange' &&
      (type === 'textarea' ||
        (type === 'input' && !['checkbox', 'radio', 'file'].includes(props.type)))
    ) {
      // React's `onChange` of a text control fires on every input.
      out.onInput = value
    } else if (ELEMENT_EVENTS[name]) {
      out[ELEMENT_EVENTS[name]] = value
    } else if (/^(aria|data)-/.test(name) && typeof value === 'boolean') {
      // React writes `true` and `false` out; Solid writes `true` as empty and removes `false`.
      out[name] = String(value)
    } else {
      out[name] = value
    }
  }
  const initial = ['defaultValue', 'defaultChecked'].filter((name) => props[name] !== undefined)
  if (initial.length > 0) {
    // A Solid spread writes an unknown prop as an attribute, which sets no initial value. The ref
    // sets the default and the current value once per element, as React does on mount (the
    // default of a `<textarea>` is its text, which inserting the children replaces).
    const ref = out.ref as ((element: unknown) => void) | undefined
    out.ref = (element: HTMLElement) => {
      ref?.(element)
      if (!initialized.has(element)) {
        initialized.add(element)
        for (const name of initial) {
          ;(element as any)[name] = props[name]
          if (name === 'defaultValue' && props.value === undefined) {
            ;(element as any).value = props[name]
          } else if (name === 'defaultChecked' && props.checked === undefined) {
            ;(element as any).checked = props[name]
          }
        }
      }
    }
  }
  if (props.autoFocus) {
    // A Solid ref runs before the element is attached, so the focus waits for a microtask. The
    // ref runs again whenever the spread re-applies; React focuses only when the element mounts.
    const ref = out.ref as ((element: unknown) => void) | undefined
    out.ref = (element: HTMLElement) => {
      ref?.(element)
      if (!autoFocused.has(element)) {
        autoFocused.add(element)
        queueMicrotask(() => element.focus())
      }
    }
  }
  return out
}

// Props that carry nodes: a placeholder, the labels of `items`, a selected value with a `label`.
const CONVERTED_PROPS = new Set([
  'placeholder',
  'items',
  'filteredItems',
  'value',
  'defaultValue',
  'selectedValue',
  'trailing',
])

const RENDER_FUNCTION_PROPS = new Set(['renderGroupHeader'])

const convertedValues = new WeakMap<object, unknown>()

/**
 * Converts the neutral elements inside a prop value (also in arrays and plain objects) to
 * functions that render them, which is what a Solid part takes for a label (it renders a
 * function as JSX it calls). A value with none stays as it is, and one with some converts once,
 * so the same object (an item and the value that selects it) stays the same object.
 */
function convertNodes(value: unknown): unknown {
  if (isElement(value)) {
    return () => untrack(() => renderList(() => converter.node(value)))
  }
  const isArray = Array.isArray(value)
  if (
    !isArray &&
    !(value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype)
  ) {
    return value
  }
  if (convertedValues.has(value as object)) {
    return convertedValues.get(value as object)
  }
  convertedValues.set(value as object, value)
  const entries: Array<[unknown, unknown, string?]> = isArray
    ? (value as unknown[]).map((entry) => [entry, convertNodes(entry)])
    : Object.keys(value as object).map((key) => {
        const entry = (value as Record<string, unknown>)[key]
        return [entry, convertNodes(entry), key]
      })
  let result: unknown = value
  if (entries.some(([before, after]) => before !== after)) {
    result = isArray
      ? entries.map(([, after]) => after)
      : Object.fromEntries(entries.map(([, after, key]) => [key, after]))
  }
  convertedValues.set(value as object, result)
  return result
}

/**
 * A function child among other children (a Body's row function next to its Empty): the convert
 * layer converts a lone function child only, so its result is converted here.
 */
function siblingFunction(child: unknown) {
  if (typeof child !== 'function') {
    return child
  }
  const render = (...args: unknown[]) => {
    const result = createMemo(() =>
      converter.node((child as (...args: unknown[]) => unknown)(...args)),
    )
    return renderList(result)
  }
  Object.defineProperty(render, 'length', { value: Math.max(child.length, 1) })
  return render
}

const adapter: NodeAdapter = {
  Fragment,
  functionChildren: true,
  nestedArrays: true,
  h(written, props, children) {
    const type = own(written)
    const { key = null, ...rest } = props
    if (type === Fragment) {
      return new Node(Fragment, {}, key, children)
    }
    // A `children` value next to no child nodes: a part's children handed to a `render` element
    // (Solid nodes or an accessor). A function stays a function child of a part.
    if (
      children.length === 0 &&
      rest.children !== undefined &&
      (typeof type === 'string' || typeof rest.children !== 'function')
    ) {
      const { children: given, ...others } = rest
      return new Node(type, others, key, [given])
    }
    return new Node(
      type,
      rest,
      key,
      typeof type === 'string' ? children : children.map(siblingFunction),
    )
  },
  isComponent: (type) => typeof type !== 'function' || components.has(own(type) as object),
  host(fn) {
    function Host(props: { p: Record<string, any> }) {
      const [version, setVersion] = createSignal(0)
      const instance = createHookInstance(() => setVersion((value) => value + 1))
      // Every render commits its effects, as in React: a component that renders `null` again
      // returns an equal tree, which would not run the commit effect below.
      const tree = createMemo(
        () => {
          version()
          const p = props.p
          return converter.node(renderWithHooks(instance, () => fn(p)))
        },
        { equals: false },
      )
      // The children are created before this host's effect, so their effects run first (Solid
      // runs applies in creation order, BN-195 As built 2), as React runs a child's first.
      const view = renderList(tree)
      // Untracked: an effect callback of the test may read a part's live `state`, which Solid
      // reports in an effect callback that is not a tracking scope.
      createEffect(tree, () => {
        untrack(() => commitEffects(instance))
      })
      onCleanup(() => disposeEffects(instance))
      return view
    }
    // A stub component (`shims/unported.tsx`) answers every property, `name` included.
    Object.defineProperty(Host, 'name', {
      value: typeof fn.name === 'string' && fn.name ? fn.name : 'Host',
    })
    return Host
  },
  props(type, props) {
    if (typeof type === 'string') {
      return intrinsicProps(type, props)
    }
    if (typeof type === 'function' && !components.has(own(type) as object)) {
      // A test-file function component takes its props as written (`ref` is a prop it forwards).
      return props
    }
    const out: Record<string, any> = {}
    for (const name of Object.keys(props)) {
      const value = props[name]
      if (name === 'ref') {
        if (value !== null && value !== undefined) {
          out.ref = refFunction(value)
        }
      } else if (name === 'className') {
        // A part takes a string as `class`, as Solid elements do, and a function of its state as
        // `className` (02-adapters, Solid: "Neutral props to Solid" and "`render`").
        out[typeof value === 'function' ? 'className' : 'class'] = value
      } else if (name === 'srcSet') {
        out.srcset = value
      } else if (RENDER_FUNCTION_PROPS.has(name) && typeof value === 'function') {
        out[name] = (...args: unknown[]) =>
          renderList(
            createMemo(() =>
              converter.node(value(...args.map((arg) => injectedView(arg as Record<string, any>)))),
            ),
          )
      } else if (CONVERTED_PROPS.has(name)) {
        // Select and Combobox take labels as JSX (a placeholder, the labels of `items`).
        out[name] = convertNodes(value)
      } else {
        out[name] = value
      }
    }
    return out
  },
}

export const converter = createConverter(adapter)

/**
 * The root of a test tree, the same on the server and in the client (`mount`, `hydrate`): an error
 * boundary around the reconciled list of what `factory` returns. Solid would halt its reactive
 * system on an uncaught error (and report it to `window` in a browser); `onError` gets it instead,
 * as React's `render` and `act` throw what a render threw.
 */
export function renderRoot(factory: () => unknown, onError: (error: unknown) => void) {
  return createComponent(Errored, {
    fallback: (error: Accessor<unknown>) => {
      onError(untrack(error))
      return undefined
    },
    get children() {
      return renderList(createMemo(factory)) as any
    },
  })
}
