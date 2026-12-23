import * as React from 'react'
import * as ListDetailModule from '@base-ui/react/list-detail'
import { Splitter } from '@base-ui/react/splitter'
import { afterEach, beforeEach, vi } from 'vitest'
import { screen } from '@mui/internal-test-utils'
import { isJSDOM } from '#test-utils'
import { frames, perform, settle } from '../neutral/timing'

/**
 * Shared by the List Detail suite. The module is read through its namespace: an adapter without the
 * port gets the unported stub, which has no `ListDetail`, and the suite skips (`ported`) instead of
 * failing to link.
 */
const namespace = ListDetailModule as Record<string, any>

export const ListDetail = namespace.ListDetail
export const ported = ListDetail != null

export const byTestId = (id: string) => screen.getByTestId(id)
export const queryTestId = (id: string) => screen.queryByTestId(id)
export const root = () => byTestId('root')
export const list = () => byTestId('list')
export const detail = () => byTestId('detail')
export const title = () => byTestId('title')
export const back = () => byTestId('back')
export const field = () => byTestId('field') as HTMLInputElement
export const outside = () => byTestId('outside') as HTMLInputElement
export const item = (value: string) => byTestId(`item-${value}`)
/** Not rendered, or, for a custom element the page authors, hidden. */
export const gone = (id: string) => {
  const element = queryTestId(id)
  return element === null || (element.localName.includes('-') && element.hasAttribute('hidden'))
}
export const focused = () => document.activeElement

const NARROW = 300
const WIDE = 800

const CSS = `
  .list-detail-box { container-type: inline-size; }
  :where(.list-detail-box) :where([data-testid='root'], [data-testid='list'], [data-testid='detail'], [data-testid='title']) { display: block; }
  :where(.list-detail-box) [data-testid^='item-'] { display: block; height: 40px; }
  @container (max-width: 400px) {
    [data-testid='root'][data-view='list'] [data-testid='detail'],
    [data-testid='root'][data-view='detail'] [data-testid='list'],
    [data-testid='root'][data-view='list'] .list-detail-detail-panel,
    [data-testid='root'][data-view='detail'] .list-detail-list-panel,
    .list-detail-separator { display: none; }
    .list-detail-list-panel, .list-detail-detail-panel { min-width: 0 !important; max-width: none !important; }
  }
`

/** jsdom has no layout: the panes are painted as the page's CSS would, by the Root's `data-view`. */
const painted = { stacked: false }
const resizes = new Set<() => void>()

class Resizes {
  constructor(private readonly callback: () => void) {}
  observe() {
    resizes.add(this.callback)
    queueMicrotask(() => resizes.has(this.callback) && this.callback())
  }
  unobserve() {}
  disconnect() {
    resizes.delete(this.callback)
  }
}

export function useLayout() {
  let style: HTMLStyleElement | undefined
  beforeEach(() => {
    painted.stacked = false
    if (!isJSDOM) {
      style = document.createElement('style')
      style.textContent = CSS
      document.head.append(style)
      return
    }
    vi.stubGlobal('ResizeObserver', Resizes)
    vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function rects(this: Element) {
      const view = this.closest('[data-view]')?.getAttribute('data-view')
      const hidden = view === 'list' ? 'detail' : 'list'
      const shown =
        this.isConnected &&
        !this.closest('[hidden]') &&
        !(painted.stacked && view && this.closest(`[data-testid="${hidden}"]`))
      return (shown ? [{}] : []) as unknown as DOMRectList
    })
  })
  afterEach(() => {
    style?.remove()
    resizes.clear()
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  })
}

/** The layout of the next render. */
export function startStacked(stacked: boolean) {
  painted.stacked = stacked
}

export const boxWidth = (stacked: boolean) => `${stacked ? NARROW : WIDE}px`

export async function observed() {
  await settle()
  await frames(3)
}

export async function setStacked(stacked: boolean) {
  painted.stacked = stacked
  await perform(() => {
    if (isJSDOM) Array.from(resizes).forEach((resize) => resize())
    else byTestId('box').style.width = boxWidth(stacked)
  })
  await observed()
}

export async function focus(element: HTMLElement) {
  await perform(() => element.focus())
}

/** A press that focuses first, as a keyboard press does. */
export async function press(element: HTMLElement) {
  await perform(() => {
    element.focus()
    element.click()
  })
  await observed()
}

/** Dispatches a click and reports whether a link would have followed it; the page never does. */
export async function follows(element: HTMLElement, init: MouseEventInit = {}) {
  let followed = false
  const listener = (event: Event) => {
    followed = !event.defaultPrevented
    event.preventDefault()
  }
  // Past the document, where the custom elements run their handlers.
  window.addEventListener('click', listener)
  await perform(() => {
    element.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: 1,
        ...init,
      }),
    )
  })
  window.removeEventListener('click', listener)
  await observed()
  return followed
}

export interface SceneProps {
  stacked?: boolean
  items?: string[]
  rootProps?: Record<string, any>
  itemProps?: Record<string, Record<string, any>>
  detailProps?: Record<string, any>
  /** Items rendered as links, with `nativeButton={false}`. */
  links?: boolean
  target?: string
  withTitle?: boolean
  landmark?: boolean
}

export function Scene({
  stacked = false,
  items = ['a', 'b', 'c'],
  rootProps = {},
  itemProps = {},
  detailProps = {},
  links = false,
  target,
  withTitle = true,
  landmark = false,
}: SceneProps) {
  return (
    <div className="list-detail-box" data-testid="box" style={{ width: boxWidth(stacked) }}>
      <ListDetail.Root data-testid="root" {...rootProps}>
        <ListDetail.List data-testid="list">
          {items.map((value) => (
            <ListDetail.Item
              key={value}
              value={value}
              data-testid={`item-${value}`}
              {...(links
                ? { nativeButton: false, render: <a href={`#${value}`} target={target} /> }
                : {})}
              {...itemProps[value]}
            >
              {value}
            </ListDetail.Item>
          ))}
        </ListDetail.List>
        <ListDetail.Detail
          data-testid="detail"
          {...(landmark ? { render: <section /> } : {})}
          {...detailProps}
        >
          <ListDetail.Back data-testid="back">Back</ListDetail.Back>
          {withTitle ? <ListDetail.Title data-testid="title">Message</ListDetail.Title> : null}
          <input data-testid="field" aria-label="Reply" />
          <ListDetail.Empty data-testid="empty">Nothing open</ListDetail.Empty>
        </ListDetail.Detail>
      </ListDetail.Root>
      <input data-testid="outside" aria-label="Outside" />
    </div>
  )
}

/** Rows of the app's own, with no Item: it sets `value` itself, as with a grid list. */
export function OwnRows({ stacked = false }: { stacked?: boolean }) {
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <div className="list-detail-box" data-testid="box" style={{ width: boxWidth(stacked) }}>
      <ListDetail.Root data-testid="root" value={value} onValueChange={setValue}>
        <ListDetail.List data-testid="list">
          <button type="button" data-testid="row-a" onClick={() => setValue('a')}>
            a
          </button>
          <button type="button" data-testid="row-b" onClick={() => setValue('b')}>
            b
          </button>
        </ListDetail.List>
        <ListDetail.Detail data-testid="detail">
          <ListDetail.Back data-testid="back">Back</ListDetail.Back>
          <ListDetail.Title data-testid="title">Message</ListDetail.Title>
        </ListDetail.Detail>
      </ListDetail.Root>
    </div>
  )
}

const entry = () => (window.history.state as { item?: string } | null)?.item ?? null

/** The docs' router recipe over the History API: a URL per item, and Back that leaves no detail behind. */
export function Routed() {
  const [value, setValue] = React.useState<string | null>(entry)
  React.useEffect(() => {
    const read = () => setValue(entry())
    window.addEventListener('popstate', read)
    return () => window.removeEventListener('popstate', read)
  }, [])

  const go = (next: string | null, details: { event: Event }) => {
    details.event.preventDefault()
    if (next !== null) window.history.pushState({ item: next }, '', `#${next}`)
    else if ((window.history.state as { deep?: boolean } | null)?.deep) {
      window.history.replaceState(null, '', '#list')
    } else {
      window.history.back()
      return
    }
    setValue(next)
  }

  return (
    <div className="list-detail-box" data-testid="box" style={{ width: boxWidth(true) }}>
      <ListDetail.Root data-testid="root" value={value} onValueChange={go}>
        <ListDetail.List data-testid="list">
          <ListDetail.Item
            value="a"
            data-testid="item-a"
            nativeButton={false}
            render={<a href="#a" />}
          >
            a
          </ListDetail.Item>
        </ListDetail.List>
        <ListDetail.Detail data-testid="detail">
          <ListDetail.Back data-testid="back">Back</ListDetail.Back>
          <ListDetail.Title data-testid="title">Message</ListDetail.Title>
        </ListDetail.Detail>
      </ListDetail.Root>
    </div>
  )
}

const exampleCss = Object.values(
  import.meta.glob<string>('../../../../apps/ui-examples/app/styles/ListDetail.css', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
)[0]

/** A List Detail in the open Detail of another, laid out by the stylesheet of the examples. */
export function Nested() {
  return (
    <div className="list-detail-box" style={{ width: boxWidth(true) }}>
      <style>{exampleCss}</style>
      <ListDetail.Root className="list-detail" data-testid="root" defaultValue="a">
        <ListDetail.List className="list-detail-list" data-testid="list" />
        <ListDetail.Detail className="list-detail-detail" data-testid="detail">
          <ListDetail.Root className="list-detail" data-testid="inner-root">
            <ListDetail.List className="list-detail-list" data-testid="inner-list">
              <ListDetail.Item value="b">b</ListDetail.Item>
            </ListDetail.List>
            <ListDetail.Detail className="list-detail-detail" data-testid="inner-detail" />
          </ListDetail.Root>
        </ListDetail.Detail>
      </ListDetail.Root>
    </div>
  )
}

/** A Splitter between the panes: each Panel holds one, and the narrow CSS hides the Panel. */
export function Split({ onValueChange }: { onValueChange?: (sizes: unknown) => void }) {
  return (
    <div className="list-detail-box" data-testid="box" style={{ width: boxWidth(false) }}>
      <ListDetail.Root data-testid="root">
        <Splitter.Root style={{ display: 'flex', height: '200px' }} onValueChange={onValueChange}>
          <Splitter.Panel
            value="list"
            aria-label="List"
            className="list-detail-list-panel"
            data-testid="list-panel"
            defaultSize="240px"
            minSize="200px"
          >
            <ListDetail.List data-testid="list">
              <ListDetail.Item value="a" data-testid="item-a">
                a
              </ListDetail.Item>
            </ListDetail.List>
          </Splitter.Panel>
          <Splitter.Separator className="list-detail-separator" data-testid="separator" />
          <Splitter.Panel
            value="detail"
            aria-label="Detail"
            className="list-detail-detail-panel"
            data-testid="detail-panel"
          >
            <ListDetail.Detail data-testid="detail">
              <ListDetail.Title data-testid="title">Message</ListDetail.Title>
            </ListDetail.Detail>
          </Splitter.Panel>
        </Splitter.Root>
      </ListDetail.Root>
    </div>
  )
}
