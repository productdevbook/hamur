import { children as resolveChildren, createSignal, merge, onCleanup, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import { getClipboardTriggerText } from '@hamur/ui-dom'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'

/**
 * The text of resolved children before they are mounted: DOM nodes in the browser, strings and
 * markup on the server, where an element whose own tag is `aria-hidden` (the Indicator) is skipped.
 */
export function getNodesText(value: unknown): string {
  if (value == null || typeof value === 'boolean') {
    return ''
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value)
  }
  if (Array.isArray(value)) {
    return value.map(getNodesText).join('')
  }
  if (typeof value === 'function') {
    return getNodesText(untrack(value as () => unknown))
  }
  if (typeof Node !== 'undefined' && value instanceof Node) {
    if (!(value instanceof globalThis.Element)) return value.textContent ?? ''
    return value.getAttribute('aria-hidden') === 'true' ? '' : getClipboardTriggerText(value)
  }
  const markup = (value as { t?: unknown }).t
  if (markup !== undefined) {
    const html = Array.isArray(markup) ? markup.join('') : String(markup)
    if (/^<[^>]*\saria-hidden(="true")?[\s/>]/.test(html)) {
      return ''
    }
    return decodeEntities(html.replace(/<[^>]*>/g, ''))
  }
  return ''
}

function decodeEntities(text: string) {
  return text.indexOf('&') < 0
    ? text
    : text
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&')
}

/** A part's state as its evaluation gives it, followed through the instance's own reactivity. */
export function usePartState(instance: AnyInstance, slot: string): Record<string, unknown> {
  const handle = instance.part(slot as never)
  let state: () => any = () => handle.evaluate().state ?? {}
  // Read from `first`, not from the signal the watch writes: a signal read after a write during hydration renders its reader again.
  const first = untrack(() => handle.evaluate().state ?? {})
  if (!isServer) {
    const [signal, setState] = createSignal<unknown>(first, { ownedWrite: true, equals: false })
    onCleanup(
      instance.watch((tracker) => setState(handle.evaluate(undefined, tracker).state ?? {})),
    )
    state = signal as () => any
  }
  const view: Record<string, unknown> = {}
  for (const name of Object.keys(first)) {
    Object.defineProperty(view, name, { enumerable: true, get: () => state()[name] })
  }
  return view
}

/**
 * A trigger's props with its children resolved ahead of its element (a function child gets the
 * part's state) and their text as the internal `text` prop: the server's single pass names the
 * trigger from it, and the client until its element is bound and read.
 */
export function withChildrenText<P extends { children?: unknown }>(
  props: P,
  instance: AnyInstance,
  slot: string,
) {
  const state = usePartState(instance, slot)
  const resolved = resolveChildren(() => {
    const children = props.children
    return (typeof children === 'function' ? children(state) : children) as JSX.Element
  })
  untrack(resolved)
  return merge(props, {
    get children() {
      return resolved()
    },
    get text() {
      return getNodesText(resolved())
    },
  })
}
