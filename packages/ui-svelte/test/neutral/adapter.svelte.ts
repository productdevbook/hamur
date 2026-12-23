/**
 * The Svelte side of the neutral test layer (`@hamur/ui-behavior-tests/neutral`): turns
 * neutral elements into the `h()` nodes the Svelte test helpers render, and supplies the Svelte
 * flushing helpers the upstream tests need.
 */
import { onDestroy, untrack } from 'svelte'
import { afterEach, beforeEach } from 'vitest'
import type { Snippet } from 'svelte'
import { BROWSER } from 'esm-env'
import { createAttachmentKey } from 'svelte/attachments'
import RenderSnippet from './shims/RenderSnippet.svelte'
import Tree from '../upstream/fixtures/Tree.svelte'
import { Carousel } from '../../src/carousel'
import { Cascader } from '../../src/cascader'
import { Combobox } from '../../src/combobox'
import { Lightbox } from '../../src/lightbox'
import { Spotlight } from '../../src/spotlight'
import { TokenField } from '../../src/token-field'
import { MentionInput } from '../../src/mention-input'
import { PromptInput } from '../../src/prompt-input'
import { SortableList } from '../../src/sortable-list'
import { Treegrid } from '../../src/treegrid'
import { Virtualizer } from '../../src/virtualizer'
import { getVirtualizerValueKey } from '@hamur/ui-dom'
import {
  commitEffects,
  createConverter,
  createHookInstance,
  disposeEffects,
  isElement,
  renderWithHooks,
} from '@hamur/ui-behavior-tests/neutral'
import type { NodeAdapter } from '@hamur/ui-behavior-tests/neutral'
import { installNeutralMatchers } from '../../../../tests/ui/src/neutral/matchers'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import * as helpers from '../upstream/helpers'
import { frameSensitiveTests } from '../../../../tests/ui/src/neutral/frameSensitive'

// The helpers register jest-dom's matchers, which would replace the neutral ones.
installNeutralMatchers()

beforeEach(({ task }) => {
  if (frameSensitiveTests.includes(task.name)) {
    helpers.harness.skipFrameWait = true
    helpers.harness.skipMacrotaskWait = true
  }
})

const FILE = Symbol.for('hamur/file')
const SERVER_COMPONENTS = Symbol.for('hamur/ssr')
const SERVER_RENDER = Symbol.for('hamur/ssr-render')

/**
 * In the server copy of this module (`BROWSER` is false, see `test/ssr/serverGraph.mts`), the
 * server copy of a client component that a test file put in a neutral element. Every compiled
 * component carries its file name; the server copies register themselves under it.
 */
function forServer(type: any) {
  if (BROWSER || typeof type !== 'function' || !type[FILE]) {
    return type
  }
  const server = (globalThis as any)[SERVER_COMPONENTS]?.get(type[FILE])
  if (!server) {
    throw new Error(`No server copy of ${type[FILE]} is loaded (see test/neutral/server.ts).`)
  }
  return server
}

/**
 * Upstream's `ReactDOMServer.renderToString`: the server copy of the adapter renders the element
 * with `render` from `svelte/server`. The test files that call it load that copy first
 * (`vitest.neutral.config.mts`).
 */
export function renderServerMarkup(element: unknown): string {
  const render = (globalThis as any)[SERVER_RENDER] as ((element: unknown) => string) | undefined
  if (!render) {
    throw new Error('The server copy of the adapter (test/neutral/server.ts) is not loaded.')
  }
  return render(element)
}

// Upstream's renderer removes its server container after each test, hydrated or not.
const serverContainers = new Set<HTMLElement>()
afterEach(() => {
  serverContainers.forEach((container) => container.remove())
  serverContainers.clear()
})

/**
 * `createRenderer().renderToString` of the neutral layer: puts the server markup of `element` in
 * a container in the document; `hydrate()` hydrates it with the same element (Svelte's `hydrate`)
 * and resolves like `render`.
 */
export function renderToString(element: unknown, options?: { container?: HTMLElement }) {
  const container = options?.container ?? document.createElement('div')
  if (!container.isConnected) {
    document.body.append(container)
    serverContainers.add(container)
  }
  container.innerHTML = renderServerMarkup(element)
  return {
    container,
    hydrate: () => mount(() => converter.node(element as any), {}, { container, hydrate: true }),
  }
}

export const { act, flush, isJSDOM, randomStringValue, screen, waitFor } = helpers
export const mount = helpers.render
/** Applies pending state to the DOM now; the fake clock's `tick` calls it, as React's `act` renders. */
export { flushSync } from 'svelte'

const BUBBLING_COUNTERPARTS: Record<string, string> = {
  mouseEnter: 'mouseOver',
  mouseLeave: 'mouseOut',
  pointerEnter: 'pointerOver',
  pointerLeave: 'pointerOut',
}

/**
 * `fireEvent.<anything>` from @testing-library/dom followed by a flush, as React's `fireEvent` does.
 * React's `onChange` of a text control runs for the `input` and the `change` event, so
 * `fireEvent.change` on one also dispatches `input` (what a Svelte `oninput` listener hears).
 */
export const fireEvent = new Proxy(helpers.fireEvent, {
  get(target, property, receiver) {
    if (property === 'change') {
      return async (element: Element, init?: object) => {
        const result = domFireEvent.change(element, init)
        const type = (element as HTMLInputElement).type
        if (
          (element.tagName === 'INPUT' &&
            type !== 'checkbox' &&
            type !== 'radio' &&
            type !== 'file') ||
          element.tagName === 'TEXTAREA'
        ) {
          domFireEvent.input(element, init)
        }
        await helpers.flush()
        return result
      }
    }
    if (property in target) {
      return Reflect.get(target, property, receiver)
    }
    const fire = (domFireEvent as any)[property]
    if (typeof fire !== 'function') {
      return fire
    }
    const bubbling = BUBBLING_COUNTERPARTS[property as string]
    if (bubbling) {
      return async (element: Element, init?: object) => {
        const result = fire(element, init)
        // As @testing-library/react does: React derives `onMouseEnter` of every ancestor from the
        // bubbling `mouseover`, where a native `mouseenter` listener only hears its own element.
        ;(domFireEvent as any)[bubbling](element, init)
        await helpers.flush()
        return result
      }
    }
    return async (...args: unknown[]) => {
      const result = fire(...args)
      await helpers.flush()
      return result
    }
  },
})

// DOM events that a React test writes as `onX` and a Svelte element takes as `onx`.
const DOM_EVENT =
  /^on(Click|DoubleClick|Key(Down|Up|Press)|Pointer[A-Za-z]*|Mouse[A-Za-z]*|Touch[A-Za-z]*|Focus|Blur|FocusIn|FocusOut|Input|Change|Submit|Reset|Invalid|Scroll|Wheel|ContextMenu|Drag[A-Za-z]*|Drop|Paste|Copy|Cut)$/

/** A compiled snippet: Svelte's development build gives each one its own `toString`. */
const isSnippet = (value: unknown): value is Snippet =>
  typeof value === 'function' && Object.prototype.hasOwnProperty.call(value, 'toString')

const isRefObject = (value: unknown): value is { current: unknown } =>
  value !== null &&
  typeof value === 'object' &&
  Object.getPrototypeOf(value) === Object.prototype &&
  Object.keys(value).length === 1 &&
  'current' in value

const reactiveRefs = new WeakSet<object>()
const autoFocused = new WeakSet<Element>()
const innerHtmlKey = createAttachmentKey()

/**
 * React reads a ref's `current` on every render, so a portal `container` ref that a later render
 * points at another element moves the portal. A Svelte part reads it in an effect, which re-runs
 * only for reactive state: the ref's `current` becomes a `$state` (what a Svelte consumer writes).
 */
function reactiveRef<T extends { current: unknown }>(ref: T): T {
  if (!reactiveRefs.has(ref)) {
    reactiveRefs.add(ref)
    let current = $state.raw(ref.current)
    Object.defineProperty(ref, 'current', {
      enumerable: true,
      get: () => current,
      set: (next) => {
        current = next
      },
    })
  }
  return ref
}

// Props that carry nodes: a placeholder, the labels of `items`, a selected value with a `label`.
const CONVERTED_PROPS = new Set([
  'placeholder',
  'items',
  'filteredItems',
  'value',
  'defaultValue',
  'selectedValue',
])

const convertedValues = new WeakMap<object, unknown>()

/**
 * A snippet that renders a neutral element through the test tree. Svelte calls a snippet with
 * the anchor to render at, and a compiled component is a function of the anchor and its props.
 */
function nodeSnippet(value: unknown): Snippet {
  const node = converter.node(value)
  const snippet = (anchor: unknown) => (Tree as any)(anchor, { node })
  return snippet as unknown as Snippet
}

/**
 * A snippet that renders what a neutral template function returns for the snippet's arguments,
 * which Svelte passes as getters.
 */
function templateSnippet(template: (...args: any[]) => unknown): Snippet<any[]> {
  // Svelte's client passes a snippet's arguments as getters, its server renderer as values.
  const snippet = (anchor: unknown, ...args: unknown[]) =>
    (Tree as any)(anchor, {
      get node() {
        return converter.node(
          template(...args.map((arg) => (typeof arg === 'function' ? arg() : arg))),
        )
      },
    })
  return snippet as unknown as Snippet<any[]>
}

/**
 * Converts the neutral elements inside a prop value (also in arrays and plain objects) to
 * snippets, which is what a Svelte part takes for a label. A value with none stays as it is, and
 * one with some converts once, so the same object (an item and the value that selects it) stays
 * the same object.
 */
function convertNodes(value: unknown): unknown {
  if (isElement(value)) {
    return nodeSnippet(value)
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

const adapter: NodeAdapter = {
  Fragment: helpers.Fragment,
  functionChildren: true,
  // React gives an array child its own key space. Flattened, `<>{triggers}{root}</>` put the root
  // at the index of the trigger that unmounted, so the unkeyed `{#each}` of the test tree remounted
  // the root with a fresh store (a closed popup that never reported its close).
  nestedArrays: true,
  h(rawType, props, children) {
    const type = forServer(rawType)
    // Upstream's `Combobox.List` renders a function child once for each item. A Svelte snippet
    // does not tell whether it takes the item, so the Svelte list renders its children once and
    // the item template goes in a `Collection`, which renders the same items. `MentionInput.List`
    // is Combobox's under its own namespace (possibly wrapped), with its own `Collection`, and
    // `TokenField.List` and `Spotlight.List` have their own as well.
    const collection =
      type === Combobox.List
        ? Combobox.Collection
        : type === MentionInput.List
          ? MentionInput.Collection
          : type === TokenField.List
            ? TokenField.Collection
            : type === Spotlight.List
              ? Spotlight.Collection
              : null
    if (collection && typeof props.children === 'function' && !isSnippet(props.children)) {
      const { children: template, ...rest } = props
      return helpers.h(type as any, rest, [
        helpers.h(collection as any, { children: template }, []),
      ] as any)
    }
    // `SortableList.List` calls its `children` snippet once per value entry. Static children
    // (React renders them once) are rendered with the first entry only.
    if (type === SortableList.List && children.length > 0 && typeof props.children !== 'function') {
      return helpers.h(
        type as any,
        { ...props, children: (_item: unknown, index: number) => (index === 0 ? children : null) },
        [],
      )
    }
    // Upstream's `Carousel.TabList` calls a function child for each page. The Svelte list renders
    // its `children` snippet once with the pages, which the per-page function maps over.
    if (
      type === Carousel.TabList &&
      typeof props.children === 'function' &&
      !isSnippet(props.children)
    ) {
      const template = props.children as (page: unknown, index: number) => unknown
      return helpers.h(
        type as any,
        {
          ...props,
          children: (pages: Array<{ index: number }>) =>
            pages.map((page) => template(page, page.index)),
        },
        [],
      )
    }
    // Upstream's `Cascader.Columns` and `Cascader.Column` call a function child for each column
    // and each item. The Svelte parts render their `children` snippet once with the list, which
    // the per-entry function maps over.
    if (
      (type === Cascader.Columns || type === Cascader.Column) &&
      typeof props.children === 'function' &&
      !isSnippet(props.children)
    ) {
      const template = props.children as (entry: unknown, index: number) => unknown
      return helpers.h(
        type as any,
        {
          ...props,
          children: (list: readonly unknown[]) =>
            list.map((entry, index) => template(entry, index)),
        },
        [],
      )
    }
    // Upstream's `Treegrid.Body` calls a function child for each visible row, beside its other
    // children. The Svelte Body renders its `children` snippet once with the rows, which the
    // function maps over, keyed by the row's value as React keys them.
    if (type === Treegrid.Body) {
      const template = [props.children, ...children].find(
        (child) => typeof child === 'function' && !isSnippet(child),
      ) as ((row: unknown, index: number) => unknown) | undefined
      if (template) {
        const others = children.filter((child) => typeof child !== 'function')
        return helpers.h(
          type as any,
          {
            ...props,
            children: (rows: readonly { value: unknown }[]) => [
              rows.map((row, index) =>
                helpers.h(
                  helpers.Fragment as any,
                  { key: getVirtualizerValueKey(row.value, index) },
                  [converter.node(template(row, index))] as any,
                ),
              ),
              ...others,
            ],
          },
          [],
        )
      }
    }
    // Upstream's function child of `Lightbox.Viewport` is the Svelte Viewport's `item` snippet.
    if (
      type === Lightbox.Viewport &&
      typeof props.children === 'function' &&
      !isSnippet(props.children)
    ) {
      const { children: template, ...rest } = props
      return helpers.h(type as any, { ...rest, item: templateSnippet(template) }, [])
    }
    // The suite's `renderGroupHeader` and `trailing` are the Svelte Virtualizer's snippets.
    if (type === Virtualizer && ('renderGroupHeader' in props || isElement(props.trailing))) {
      const { renderGroupHeader, trailing, ...rest } = props
      return helpers.h(
        type as any,
        {
          ...rest,
          groupHeader:
            typeof renderGroupHeader === 'function'
              ? templateSnippet(renderGroupHeader)
              : undefined,
          trailing: isElement(trailing) ? nodeSnippet(trailing) : trailing,
        },
        children as any,
      )
    }
    // A part's `children` snippet, handed to a component that is a `render` element
    // (`render={<Menu.RadioGroup />}`): the test tree would call a function `children` as a slot
    // that returns nodes, so it renders the snippet as a child instead.
    if (
      typeof type === 'function' &&
      children.length === 0 &&
      isSnippet(props.children) &&
      adapter.isComponent(type)
    ) {
      const { children: snippet, ...rest } = props
      return helpers.h(type as any, rest, [helpers.h(RenderSnippet as any, { snippet })])
    }
    return helpers.h(type as any, props, children as any)
  },
  // Compiled Svelte components take `($$anchor, $$props)`; a test-file function component takes props.
  isComponent: (type) => typeof type !== 'function' || forServer(type).length >= 2,
  host(fn) {
    return helpers.defineComponent((live) => {
      let version = $state(0)
      const instance = createHookInstance(() => {
        version += 1
      })
      // Effects of a function component run once its DOM is in place, and again after every
      // render, including one that new props caused (`setProps`), not only its own state.
      let renders = $state(0)
      $effect(() => {
        void renders
        commitEffects(instance)
      })
      onDestroy(() => disposeEffects(instance))
      return () => {
        void version
        const node = converter.node(renderWithHooks(instance, () => fn(live.p)))
        untrack(() => {
          renders += 1
        })
        return node
      }
    })
  },
  props(type, props) {
    const out: Record<string, any> = {}
    const host = typeof type === 'function' && type.length < 2
    // Svelte hands a `render` function its ref as a symbol-keyed attachment: keep those keys.
    for (const name of Reflect.ownKeys(props) as string[]) {
      const value = props[name]
      if (typeof name === 'symbol') {
        out[name] = value
      } else if (host) {
        // A test-file function component takes its props as written.
        out[name] = value
      } else if (name === 'className') {
        out.class = value
      } else if (name === 'htmlFor') {
        out.for = value
      } else if (name === 'srcSet') {
        out.srcset = value
      } else if (name === 'ref') {
        if (value === null || value === undefined) {
          continue
        }
        out.ref =
          typeof value === 'function'
            ? value
            : (element: unknown) => {
                value.current = element
              }
      } else if (name === 'onSubmit' && (type === PromptInput.Root || type === TokenField.Root)) {
        // Their `onSubmit` is an option (the message, the value), not the form's native submit.
        out[name] = value
      } else if (/^on[A-Z]/.test(name) && (typeof type === 'string' || DOM_EVENT.test(name))) {
        out[name === 'onDoubleClick' ? 'ondblclick' : name.toLowerCase()] = value
      } else if (CONVERTED_PROPS.has(name) && typeof type !== 'string') {
        // Select and Combobox take labels as snippets (a placeholder, the labels of `items`).
        out[name] = convertNodes(value)
      } else if (name === 'container' && isRefObject(value)) {
        out[name] = reactiveRef(value)
      } else if (name === 'autoFocus' && typeof type === 'string') {
        out.autofocus = value
      } else if (name === 'dangerouslySetInnerHTML' && typeof type === 'string') {
        // React sets the markup as the element's content (`<style dangerouslySetInnerHTML>` in
        // the animation tests); as an attribute it would be "[object Object]".
        out[innerHtmlKey as any] = (element: Element) => {
          const html = value?.__html ?? ''
          if (element.innerHTML !== html) {
            element.innerHTML = html
          }
        }
      } else {
        out[name] = value
      }
    }
    // React focuses an `autoFocus` element when it mounts; Svelte only focuses an `autofocus`
    // element when nothing else holds focus. The ref is a new function on every render of the test
    // tree, which runs again for the same element, so an element is focused once.
    if (typeof type === 'string' && props.autoFocus) {
      const ref = out.ref as ((element: unknown) => void) | undefined
      out.ref = (element: HTMLElement | null) => {
        ref?.(element)
        if (element && !autoFocused.has(element)) {
          autoFocused.add(element)
          element.focus()
        }
      }
    }
    return out
  },
}

export const converter = createConverter(adapter)
