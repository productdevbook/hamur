import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import type { SearchHighlightApi } from '../src/search-highlight'
import { renderPart } from './render-part'

type Options = Record<string, unknown>

export async function loadSearchHighlight(load: typeof loadKernel) {
  const k = await load()
  return {
    ...k,
    ...(await import('../src/search-highlight')),
    ...(await import('../src/search-field')),
    ...(await import('../src/bound-root')),
    ...(await import('../src/primitive')),
  }
}

export type LoadedSearchHighlight = Awaited<ReturnType<typeof loadSearchHighlight>>

/**
 * A SearchHighlight over the DOM with a Search Field in its Search. With `controlled` the app keeps
 * `query` and `index` and gives them back a microtask later, as a framework's render does.
 */
export function renderSearchHighlight(
  s: LoadedSearchHighlight,
  html: string,
  options: Options = {},
  { controlled = false, container = document.body as HTMLElement } = {},
) {
  let current: Options = { ...options }
  const update = (next: Options) => {
    current = { ...current, ...next }
    instance.update(current)
  }
  if (controlled) {
    const { onQueryChange, onIndexChange } = options as Record<
      string,
      ((value: unknown, details: { isCanceled: boolean }) => void) | undefined
    >
    current = {
      query: '',
      index: -1,
      ...options,
      onQueryChange(query: unknown, details: { isCanceled: boolean }) {
        onQueryChange?.(query, details)
        if (!details.isCanceled) queueMicrotask(() => update({ query }))
      },
      onIndexChange(index: unknown, details: { isCanceled: boolean }) {
        onIndexChange?.(index, details)
        if (!details.isCanceled) queueMicrotask(() => update({ index }))
      },
    }
  }
  const host = s.testHost.host()
  const instance = s.kernel.createInstance(s.searchHighlightPrimitive, { host, options: current })
  const field = s.kernel.createInstance(s.searchFieldPrimitive, {
    host,
    options: s.getBoundOptions(instance as never, s.searchHighlightSearch) as never,
  })
  const control = s.kernel.createInstance(s.searchFieldInputPrimitive, {
    host,
    options: { root: field } as never,
  })
  const stopBound = s.bindRoot(instance as never, field as never, s.searchHighlightSearch)

  const root = document.createElement('div')
  root.innerHTML =
    '<div><input></div><div></div><button></button><button></button><div></div><div></div>'
  const [search, count, previous, next, content, status] = Array.from(
    root.children,
  ) as HTMLElement[]
  const input = search.firstElementChild as HTMLInputElement
  content.innerHTML = html
  container.append(root)

  const bindOrder = () => {
    const part = (slot: string, element: HTMLElement) =>
      renderPart(s.bindPart, instance as never, slot, element)
    return [
      renderPart(s.bindPart, control as never, 'root', input),
      renderPart(s.bindPart, field as never, 'root', search),
      part('count', count),
      part('previous', previous),
      part('next', next),
      part('content', content),
      part('status', status),
      part('root', root),
    ]
  }
  let unbinds = bindOrder()
  const CONTENT = 5
  const unbind = () => {
    for (const each of unbinds.splice(0)) each()
  }

  return {
    instance,
    api: instance.api as SearchHighlightApi,
    root,
    search,
    input,
    count,
    previous,
    next,
    content,
    status,
    update,
    countText: () => s.searchHighlightCountText(instance.state, instance.options),
    type(value: string) {
      input.value = value
      input.dispatchEvent(new Event('input', { bubbles: true }))
    },
    press(key: string, init: KeyboardEventInit = {}) {
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
      )
    },
    /** Unbinds and binds again on the same instance, as StrictMode does. */
    rebind() {
      unbind()
      instance.destroy()
      unbinds = bindOrder()
      instance.keep()
    },
    /** Takes the Content away and leaves the Root, as a conditional render does. */
    removeContent() {
      unbinds[CONTENT]()
      unbinds[CONTENT] = () => {}
      content.remove()
    },
    addContent() {
      status.before(content)
      unbinds[CONTENT] = renderPart(s.bindPart, instance as never, 'content', content)
    },
    unmount() {
      unbind()
      stopBound()
      for (const each of [control, field, instance]) each.destroy()
      root.remove()
    },
  }
}

export type RenderedSearchHighlight = ReturnType<typeof renderSearchHighlight>
