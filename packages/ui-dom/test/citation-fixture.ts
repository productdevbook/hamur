import type { loadKernel } from '../../ui-core/test/primitive/kernel'
import { mount } from './primitive/mount'

export const SOURCES = [
  { id: 'a', title: 'Alpha' },
  { id: 'b', title: 'Beta' },
  { id: 'c', title: 'Gamma' },
]

export type Marker =
  | { key: string; sources: string | string[]; occurrence?: number; [prop: string]: unknown }
  | { key: string; source: string; occurrence?: number; [prop: string]: unknown }

/** A text of markers, the popup with a page per source, and the list with a back link per entry. */
export function renderCitation(
  k: Awaited<ReturnType<typeof loadKernel>>,
  primitive: typeof import('../src/citation').citationPrimitive,
  given: {
    options?: Record<string, unknown>
    markers?: Marker[]
    backLinks?: object[]
    popup?: Record<string, unknown>
    portal?: Record<string, unknown>
  } = {},
) {
  const unmounts: (() => void)[] = []
  const instance = k.kernel.createInstance(primitive, {
    host: k.testHost.host(),
    options: { sources: SOURCES, baseId: 'root', ...given.options },
  })
  const text = document.createElement('p')
  document.body.append(text)
  const add = (slot: string, options: Parameters<typeof mount>[2]) => {
    const part = mount(instance, slot, options)
    unmounts.push(part.unmount)
    return part
  }
  const addMarker = (props: Marker) => {
    const slot = 'source' in props ? 'noteRef' : 'trigger'
    return add(slot, {
      tag: slot === 'trigger' ? 'button' : 'a',
      props,
      container: () => text,
    })
  }
  const markers = (given.markers ?? [{ key: 'm1', sources: 'a' }]).map(addMarker)

  const portal = add('portal', { tag: 'div', props: given.portal }).element
  const positioner = add('positioner', { tag: 'div', container: () => portal }).element
  const popup = add('popup', {
    tag: 'div',
    props: given.popup,
    container: () => positioner,
  }).element
  const inPopup = (slot: string, tag: string, props = {}) =>
    add(slot, { tag, props, container: () => popup }).element
  const title = inPopup('title', 'h2')
  const previous = inPopup('previous', 'button')
  const next = inPopup('next', 'button')
  const status = inPopup('status', 'div')
  const pages = SOURCES.map(({ id }) => inPopup('page', 'div', { key: id, source: id }))
  const listLink = inPopup('listLink', 'a')
  const close = inPopup('close', 'button')

  const list = add('list', { tag: 'ol' }).element
  const entries = SOURCES.map(({ id }) => {
    const element = add('listItem', {
      tag: 'li',
      props: { key: id, source: id },
      container: () => list,
    }).element
    const backLinks = (given.backLinks ?? [{}]).map(
      (props, index) =>
        add('backLink', {
          tag: 'a',
          props: { key: `${id}-${index}`, source: id, ...props },
          container: () => element,
        }).element,
    )
    return { element, backLinks }
  })

  return {
    instance,
    text,
    markers,
    addMarker,
    popup,
    title,
    previous,
    next,
    status,
    pages,
    listLink,
    close,
    list,
    entries,
    unmount() {
      for (const unmount of unmounts.splice(0).toReversed()) unmount()
      instance.destroy()
      text.remove()
    },
  }
}
