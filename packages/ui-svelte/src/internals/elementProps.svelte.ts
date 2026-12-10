import { untrack } from 'svelte'
import { BROWSER } from 'esm-env'
import { createAttachmentKey } from 'svelte/attachments'
import { on } from 'svelte/events'
import { getStateAttributes, mergeClassNames, mergePropsN } from '@hamur/ui-core'
import type { Props, PropsInput, StateAttributesMapping } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { eventsAfterPartsOf, takesKeysAfterRows } from '@hamur/ui-dom/keys-after-rows'
import { listenAfterDelegated } from '@hamur/ui-dom/popups/event'
import { ATTRS, assignNeutralAttr, assignSvelteProps, styleToText, toClassString } from './render'

export interface ElementPropsOptions<State> {
  tag: string
  state: () => State
  /** The part's rest props: `class`, `style`, events and attributes. */
  attrs: () => Props
  /** Whether the part renders through `render` (the props then carry the ref attachment). */
  render: () => unknown
  props: () => (PropsInput | typeof ATTRS)[]
  mapping?: (() => StateAttributesMapping<State> | undefined) | undefined
  /** Internal element refs. Called with the element, then `null` on teardown. */
  refs: () => ((element: any) => void)[]
  /** The part's bindable `ref`. */
  setRef: (element: HTMLElement | null) => void
  /** Whether the part's ref may run after the refs of the parts inside it (see `directRef`). */
  leaf?: boolean | undefined
  /**
   * Whether the client writes the first style with the element, before it is inserted, as React
   * does, instead of in the attachment after it. Later changes still go declaration by
   * declaration.
   */
  styleOnCreate?: boolean | undefined
}

export interface ElementProps {
  /** The attributes, handlers and attachments to spread on the element. */
  readonly props: Record<string | symbol, any>
  /** The ref as an action, for a template that renders the element (`use:element.ref`). */
  readonly ref: (node: Element) => { destroy: () => void } | undefined
}

/**
 * `useRenderElement` of the Svelte adapter: merges Base UI props, state attributes and the user's
 * attributes into what a part spreads on its element, or hands to `render`. `Element.svelte` and
 * the parts that render their own template use it.
 */
export function useElementProps<State extends Record<string, any>>(
  options: ElementPropsOptions<State>,
): ElementProps {
  const { tag } = options

  // A spread attachment: it follows the props onto whichever element `render` puts them on.
  const attachmentKey = createAttachmentKey()
  function attach(node: Element) {
    const element = node as HTMLElement
    options.setRef(element)
    // Callbacks write to the stores of the parts; they must not subscribe this attachment.
    const callbacks = untrack(options.refs)
    untrack(() => {
      for (const callback of callbacks) {
        callback(element)
      }
    })
    return () => {
      options.setRef(null)
      untrack(() => {
        for (const callback of callbacks) {
          callback(null)
        }
      })
    }
  }

  // Svelte writes a changed `style` string as a whole (`cssText`), which would drop what other code
  // wrote on the element, such as the hover interactions' `pointer-events` or `size()` variables.
  // On the client the style is applied declaration by declaration instead, like Vue and React do.
  // The attachment reads the computed style, so it runs again when the props change, and does
  // nothing when the text is the same as the one applied.
  const styleKey = createAttachmentKey()
  function applyStyle(node: Element) {
    applyStyleText(node as HTMLElement, computed.style, createdStyle)
  }

  // A leaf part's template applies the ref with `use:element.ref`: one effect, where an attachment
  // in a spread costs four. Svelte creates an action after the element's children, so the ref then
  // runs after those of the parts inside it; the parts that may contain others keep the ref in the
  // spread, which runs before its children's, as the ports of their logic expect. When the
  // attributes carry attachments (a parent's `render` spread them), the ref stays in the spread
  // too, so it runs before them. Decided once: attachments the attributes gain later run after
  // the ref anyway.
  const directRef =
    !!options.leaf && untrack(() => Object.getOwnPropertySymbols(options.attrs()).length === 0)
  const action = (node: Element) => (directRef ? { destroy: attach(node) } : undefined)

  // Once a part has had a style, its attachment stays, so a style that goes away is removed. A part
  // that never has one (most of them) skips the attachment and its effects.
  let everStyled = false
  // The style the element is created with (`styleOnCreate`), kept so the spread never changes it.
  let createdStyle: string | undefined
  let created = false
  const computed = $derived.by(() => {
    const state = options.state()
    const attrs = options.attrs()
    const render = options.render()
    // One pass over the attributes (a rest-props proxy): `class`, `style`, the others under their
    // neutral names, and the attachments.
    let classAttr: unknown
    let styleAttr: unknown
    const neutralAttrs: Props = {}
    const symbols: symbol[] = []
    for (const key of Reflect.ownKeys(attrs)) {
      if (typeof key === 'symbol') {
        symbols.push(key)
      } else if (key === 'class') {
        classAttr = attrs.class
      } else if (key === 'style') {
        styleAttr = attrs.style
      } else {
        assignNeutralAttr(neutralAttrs, key, attrs[key])
      }
    }
    const inputs: PropsInput[] = [getStateAttributes(state, options.mapping?.())]
    let hasAttrs = false
    for (const input of options.props()) {
      if (input === ATTRS) {
        hasAttrs = true
        inputs.push(neutralAttrs)
      } else {
        inputs.push(input as PropsInput)
      }
    }
    if (!hasAttrs) {
      inputs.push(neutralAttrs)
    }
    const out: Record<string | symbol, any> = {}
    const mergedStyle = assignSvelteProps(out, mergePropsN(inputs))
    const className = toClassString(typeof classAttr === 'function' ? classAttr(state) : classAttr)
    const own = styleToText(typeof styleAttr === 'function' ? styleAttr(state) : styleAttr)
    const text = mergedStyle && own ? `${mergedStyle} ${own}` : mergedStyle || own
    const style = text ? String(text) : undefined
    out.class = mergeClassNames(out.class, className)
    // Attachments (symbol keys) are not names to translate: the ones a parent part's `render`
    // spread onto this part (`<Menu.Trigger {...props}>`) must reach the element, or the parent's
    // ref (its composite registration, say) never sees it. They run after this part's own, so
    // the outer part wins when two parts register the same element.
    if (render || !directRef) {
      out[attachmentKey] = attach
    }
    for (const symbol of symbols) {
      out[symbol] = (attrs as Record<symbol, unknown>)[symbol]
    }
    if (tag === 'button' && !render) {
      out.type ??= 'button'
    }
    if (!BROWSER) {
      out.style = style
      // The client sets these as properties; the server writes the attributes they reflect, as
      // React's server renderer does, instead of `defaultvalue` and `defaultchecked`.
      if ('defaultValue' in out) {
        out.value ??= out.defaultValue
        delete out.defaultValue
      }
      if ('defaultChecked' in out) {
        out.checked ??= out.defaultChecked
        delete out.defaultChecked
      }
    } else {
      if (options.styleOnCreate) {
        if (!created) {
          created = true
          createdStyle = style
        }
        out.style = createdStyle
      }
      if (style || everStyled) {
        everStyled = true
        out[styleKey] = applyStyle
      }
    }
    return { props: out, style }
  })

  return {
    get props() {
      return computed.props
    },
    ref: action,
  }
}

const appliedStyles = new WeakMap<
  Element,
  { text: string | undefined; declarations: Map<string, [string, string]> }
>()

/**
 * A part's commit (`update`) once its element shows the evaluation: Svelte writes a changed `style`
 * in an attachment after the part's effects, so the commit waits for that write (decision 186).
 */
export function styleCommit<T>(update: (next: T) => void) {
  let due: unknown
  let shown: unknown
  let waiting: { next: T } | undefined
  return {
    /** `evaluate` reads the part's props, whose evaluation records the `style` it writes. */
    commit(next: T, evaluate: () => unknown) {
      untrack(() => {
        evaluate()
        if (due === shown) update(next)
        else waiting = { next }
      })
    },
    attach(text: string | undefined) {
      due = text
      return (target: Element) => {
        applyStyleText(target as HTMLElement, (shown = text))
        const held = waiting
        waiting = undefined
        if (held) untrack(() => update(held.next))
      }
    },
  }
}

/** Writes `text` as the element's style declaration by declaration, keeping what others wrote. */
export function applyStyleText(
  element: HTMLElement,
  text: string | undefined,
  createdStyle?: string | undefined,
) {
  let previous = appliedStyles.get(element)
  if (!previous && createdStyle !== undefined) {
    previous = { text: createdStyle, declarations: parseStyle(element, createdStyle) }
  }
  if (previous && previous.text === text) {
    appliedStyles.set(element, previous)
    return
  }
  const next = parseStyle(element, text)
  // The first style of an element with none written yet goes in one write: declaration by
  // declaration, a focus guard's visually hidden style was a dozen mutations. It goes through
  // the CSSOM, so the attribute is the browser's serialization, as React's per-property writes
  // leave it (`border: 0px`, `-webkit-user-select` folded into `user-select` in Chromium).
  // A hydrated element already carries the server's text, which is the same.
  const written = element.getAttribute('style')
  if (!previous && (written === null || written === (text ?? ''))) {
    if (text && written !== text) {
      element.style.cssText = text
    }
    appliedStyles.set(element, { text, declarations: next })
    return
  }
  for (const [name, [value, priority]] of next) {
    const before = previous?.declarations.get(name)
    if (!before || before[0] !== value || before[1] !== priority) {
      element.style.setProperty(name, value, priority)
    }
  }
  if (previous) {
    for (const name of previous.declarations.keys()) {
      if (!next.has(name)) {
        element.style.removeProperty(name)
      }
    }
  }
  appliedStyles.set(element, { text, declarations: next })
}

/**
 * The declarations of a style text as written, shorthands included: `border: 1px solid var(--c)`
 * stays one declaration. Expanded into longhands through the CSSOM, a shorthand with `var()` has
 * empty longhands, so writing those dropped the border.
 */
function parseStyle(_element: HTMLElement, text: string | undefined) {
  const declarations = new Map<string, [string, string]>()
  if (!text) {
    return declarations
  }
  let depth = 0
  let quote = ''
  let start = 0
  const add = (end: number) => {
    const declaration = text.slice(start, end)
    const colon = declaration.indexOf(':')
    if (colon === -1) {
      return
    }
    const name = declaration.slice(0, colon).trim()
    let value = declaration.slice(colon + 1).trim()
    let priority = ''
    const important = /!\s*important\s*$/i.exec(value)
    if (important) {
      priority = 'important'
      value = value.slice(0, important.index).trim()
    }
    if (name && value) {
      declarations.set(name.startsWith('--') ? name : name.toLowerCase(), [value, priority])
    }
  }
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (quote) {
      if (char === '\\') {
        i += 1
      } else if (char === quote) {
        quote = ''
      }
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '(') {
      depth += 1
    } else if (char === ')') {
      depth = Math.max(0, depth - 1)
    } else if (char === ';' && depth === 0) {
      add(i)
      start = i + 1
    }
  }
  add(text.length)
  return declarations
}

const keysAtRoot = new WeakSet<AnyInstance>()

/**
 * The roving group of `instance` takes its keys on its root element, after the delegated handlers at
 * and below it and before the ones above it, so a key it handled does not reach an ancestor's handler
 * (`stopEventPropagation`). The other groups take them on the document, after every delegated handler.
 */
export const handleKeysAtRoot = (instance: AnyInstance) => void keysAtRoot.add(instance)

/** A roving group's `keydown`, on its root element or the document (see `handleKeysAtRoot`). */
export const listenRoving = (instance: AnyInstance, element: Element, listener: EventListener) =>
  keysAtRoot.has(instance)
    ? on(element, 'keydown', listener)
    : listenAfterDelegated(element, 'keydown', listener, true)

const heldListeners = new WeakMap<Element, Record<string, EventListener>>()

/**
 * The delegated handlers (`onkeydown`...) of the events a slot takes after the parts inside it
 * (dom's `eventsAfterParts`), which call the listeners the part's binding added: they follow the
 * delegated handlers of the parts inside the element, and a handler that prevents one stops the
 * slot's own.
 */
export const heldProps = (types: readonly string[]) =>
  Object.fromEntries(
    types.map((type) => [
      `on${type}`,
      (event: Event) => heldListeners.get(event.currentTarget as Element)?.[type]?.(event),
    ]),
  )

/**
 * The listener of a slot's `type` that follows the delegated handlers inside its element: the keys
 * of a roving group or of a list of rows, and the events a primitive holds. `undefined` for the
 * others. A held listener is called by the part's delegated handler; an event it stops does not
 * reach the root's other listeners (a Dialog's).
 */
export function listenAfterInside(
  instance: AnyInstance,
  slot: string,
  roving: boolean,
  element: Element,
  type: string,
  listener: EventListener,
) {
  if ((roving || takesKeysAfterRows(instance.primitive, slot)) && type === 'keydown') {
    return listenRoving(instance, element, listener)
  }
  if (!eventsAfterPartsOf(instance.primitive, slot).includes(type)) return undefined
  const listeners = heldListeners.get(element) ?? {}
  heldListeners.set(element, listeners)
  listeners[type] = (event) => {
    listener(event)
    if (event.cancelBubble) event.stopImmediatePropagation()
  }
  return () => void delete listeners[type]
}
