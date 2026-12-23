/** Layout for sections in jsdom, which has none: a scroll container with headings in its flow. */

/** The px between the window's top and an element container's. */
const PORT_TOP = 100

export function createSections(
  tops: Record<string, number>,
  { height = 600, content = 3000, page = false } = {},
) {
  const scroller = page ? document.documentElement : document.createElement('div')
  if (!page) {
    scroller.style.overflowY = 'auto'
    document.body.append(scroller)
  }
  const size = { height, content, top: 0 }
  const place = page ? 0 : PORT_TOP
  const rect = (top: number, tall: number) => ({ top, bottom: top + tall, height: tall }) as DOMRect
  Object.defineProperties(scroller, {
    clientHeight: { configurable: true, get: () => size.height },
    offsetHeight: { configurable: true, get: () => size.height },
    scrollHeight: { configurable: true, get: () => size.content },
    scrollTop: {
      configurable: true,
      get: () => size.top,
      set: (top: number) => {
        size.top = top
      },
    },
  })
  // A browser's own does not write the `scrollTop` above.
  scroller.scrollTo = (options?: ScrollToOptions | number) => {
    size.top = Number((options as ScrollToOptions).top)
  }
  if (!page) scroller.getBoundingClientRect = () => rect(place, size.height)

  const flow = { ...tops }
  const headings: Record<string, HTMLElement> = {}
  const add = (id: string, top: number, into: Node = page ? document.body : scroller) => {
    const heading = document.createElement('h2')
    heading.id = id
    flow[id] = top
    heading.getBoundingClientRect = () => rect(place + flow[id] - size.top, 30)
    into.appendChild(heading)
    headings[id] = heading
    return heading
  }
  for (const id of Object.keys(tops)) add(id, tops[id])

  return {
    scroller,
    size,
    flow,
    headings,
    add,
    scrollTo(top: number) {
      size.top = top
      ;(page ? document : scroller).dispatchEvent(new Event('scroll', { bubbles: page }))
    },
    scrollEnd() {
      ;(page ? document : scroller).dispatchEvent(new Event('scrollend', { bubbles: page }))
    },
    remove() {
      for (const heading of Object.values(headings)) heading.remove()
      if (!page) scroller.remove()
      for (const name of [
        'clientHeight',
        'offsetHeight',
        'scrollHeight',
        'scrollTop',
        'scrollTo',
      ]) {
        delete (scroller as unknown as Record<string, unknown>)[name]
      }
      scroller.removeAttribute('style')
    },
  }
}
