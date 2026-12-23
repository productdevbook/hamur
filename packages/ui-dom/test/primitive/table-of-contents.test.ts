// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { createSections } from '../section-layout'
import { mount } from './mount'

async function loadTableOfContents() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/table-of-contents')
  return { ...k, kernel, ...module }
}

const TOPS = { one: 0, two: 700, three: 1600, four: 2350 }
const FRAME = 20
/** Past both checks of a scroll that did not come. */
const QUIET = 300
const MISSING = 1100

describe('tableOfContentsPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadTableOfContents>>
  let layout: ReturnType<typeof createSections>
  const unmounts: (() => void)[] = []
  const changes: [string | null, string][] = []

  beforeAll(async () => {
    s = await loadTableOfContents()
  })
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    changes.length = 0
    layout = createSections(TOPS)
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    layout.remove()
    document.body.innerHTML = ''
    history.replaceState(null, '', '/')
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted
  }
  const setup = (
    links: Record<string, unknown>[] = Object.keys(TOPS).map((id) => ({ href: `#${id}` })),
    options: Record<string, unknown> = {},
    { rootProps = {}, prepare = (_: HTMLElement) => {} } = {},
  ) => {
    const instance = s.kernel.createInstance(s.tableOfContentsPrimitive, {
      host: s.testHost.host(),
      options: {
        onValueChange: (value: string | null, details: { reason: string }) =>
          changes.push([value, details.reason]),
        ...options,
      },
    } as never)
    const root = part(instance, 'root', { tag: 'nav', props: rootProps }).element as HTMLElement
    prepare(root)
    const list = part(instance, 'list', { tag: 'ul', container: () => root }).element
    const add = (props: Record<string, unknown>, into: Element = list) => {
      const item = s.kernel.createInstance(s.tableOfContentsItemPrimitive, {
        host: s.testHost.host(),
        options: { root: instance },
      } as never)
      const li = part(item, 'root', { tag: 'li', container: () => into }).element
      const link = part(item, 'link', { tag: 'a', props, container: () => li })
      return { li, link: link.element as HTMLAnchorElement, unmount: link.unmount }
    }
    const items = links.map((props) => add(props))
    return { instance, root, list, items, add }
  }
  const frame = () => vi.advanceTimersByTime(FRAME)
  const current = () =>
    Array.from(document.querySelectorAll('[aria-current="location"]'), (link) =>
      link.getAttribute('href'),
    )
  /** Returns whether the browser would follow it; the listener on `window` keeps it from that. */
  const press = (link: HTMLElement, init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init })
    let isFollowed = true
    const stop = () => {
      isFollowed = !event.defaultPrevented
      event.preventDefault()
    }
    const end = link.isConnected ? window : link.getRootNode()
    end.addEventListener('click', stop)
    link.dispatchEvent(event)
    end.removeEventListener('click', stop)
    return isFollowed
  }

  it('is a landmark with the default name, the one of `labels`, or its own', () => {
    expect(setup().root.getAttribute('aria-label')).toBe('On this page')
    expect(setup([], { labels: { root: 'Contents' } }).root.getAttribute('aria-label')).toBe(
      'Contents',
    )
    const named = setup([], {}, { rootProps: { 'aria-label': 'Mine' } }).root
    expect(named.getAttribute('aria-label')).toBe('Mine')
    const labelled = setup([], {}, { rootProps: { 'aria-labelledby': 'title' } }).root
    expect(labelled.hasAttribute('aria-label')).toBe(false)
    expect(labelled.getAttribute('aria-labelledby')).toBe('title')
  })

  it('marks the current Link and its Item only, and follows the scroll', () => {
    const { items } = setup()
    frame()
    expect(current()).toEqual(['#one'])
    layout.scrollTo(700)
    expect(current()).toEqual(['#two'])
    expect(items.map(({ li }) => li.getAttribute('data-active'))).toEqual([null, '', null, null])
    expect(items.map(({ link }) => link.getAttribute('data-active'))).toEqual([
      null,
      '',
      null,
      null,
    ])
    expect(changes).toEqual([
      ['one', 'initial'],
      ['two', 'scroll'],
    ])
  })

  it('does not mark the Item around the List of the current one', () => {
    const { items, add } = setup([{ href: '#one' }])
    const nested = document.createElement('ul')
    items[0].li.append(nested)
    const child = add({ href: '#two' }, nested)
    frame()
    layout.scrollTo(700)
    expect(child.li.hasAttribute('data-active')).toBe(true)
    expect(items[0].li.hasAttribute('data-active')).toBe(false)
  })

  it('keeps `defaultValue` until a section is found', () => {
    layout.headings.one.remove()
    setup([{ href: '#one' }], { defaultValue: 'one' })
    expect(current()).toEqual(['#one'])
    frame()
    expect(current()).toEqual(['#one'])
    expect(changes).toEqual([])
  })

  it('asks for a controlled value and keeps it', () => {
    setup(undefined, { value: 'one' })
    frame()
    layout.scrollTo(700)
    layout.scrollTo(710)
    expect(current()).toEqual(['#one'])
    expect(changes).toEqual([['two', 'scroll']])
  })

  it('keeps the value when its change is canceled', () => {
    setup(undefined, {
      defaultValue: 'one',
      onValueChange: (_: string, details: { cancel(): void }) => details.cancel(),
    })
    frame()
    layout.scrollTo(700)
    expect(current()).toEqual(['#one'])
  })

  it('makes the section of a pressed Link current at once, through its scroll', () => {
    const { items } = setup()
    frame()
    expect(press(items[3].link)).toBe(true)
    expect(current()).toEqual(['#four'])
    layout.scrollTo(700)
    layout.scrollTo(2350)
    layout.scrollEnd()
    expect(changes.slice(1)).toEqual([['four', 'link-press']])
    layout.scrollTo(1600)
    expect(current()).toEqual(['#three'])
  })

  it.each([
    { name: 'a modifier', init: { ctrlKey: true }, props: {} },
    { name: 'another window', init: {}, props: { target: '_blank' } },
    { name: 'a download', init: {}, props: { download: '' } },
  ])('leaves a press with $name alone', ({ init, props }) => {
    const { items } = setup([{ href: '#one' }, { href: '#two' }])
    for (const [name, value] of Object.entries(props)) items[1].link.setAttribute(name, value!)
    frame()
    items[1].link.addEventListener('click', (event) => event.preventDefault())
    press(items[1].link, init)
    expect(current()).toEqual(['#one'])
    expect(layout.headings.two.hasAttribute('tabindex')).toBe(false)
  })

  it('leaves a press the app prevented alone', () => {
    const { items } = setup()
    frame()
    items[1].li.addEventListener('click', (event) => event.preventDefault(), { capture: true })
    press(items[1].link)
    expect(current()).toEqual(['#one'])
  })

  it('lets the section take focus until it loses it', () => {
    const { items } = setup()
    frame()
    press(items[1].link)
    const heading = layout.headings.two
    expect(heading.getAttribute('tabindex')).toBe('-1')
    heading.focus()
    vi.advanceTimersByTime(QUIET)
    expect(heading.getAttribute('tabindex')).toBe('-1')
    heading.blur()
    expect(heading.hasAttribute('tabindex')).toBe(false)
  })

  it('takes the `tabindex` back from a section that got no focus', () => {
    const { items } = setup()
    frame()
    items[1].link.focus()
    press(items[1].link)
    items[1].link.focus()
    expect(layout.headings.two.getAttribute('tabindex')).toBe('-1')
    vi.advanceTimersByTime(QUIET)
    expect(layout.headings.two.hasAttribute('tabindex')).toBe(false)
  })

  it('follows a press before its first reading, and takes that `tabindex` back too', () => {
    const { items } = setup()
    press(items[1].link)
    expect(current()).toEqual(['#two'])
    expect(layout.headings.two.getAttribute('tabindex')).toBe('-1')
    frame()
    expect(current()).toEqual(['#two'])
    vi.advanceTimersByTime(QUIET)
    expect(layout.headings.two.hasAttribute('tabindex')).toBe(false)
    expect(changes).toEqual([['two', 'link-press']])
  })

  it('leaves the section alone for a press while its Root is not bound', () => {
    const { items } = setup()
    unmounts[0]()
    press(items[1].link)
    expect(layout.headings.two.hasAttribute('tabindex')).toBe(false)
  })

  it('leaves a section with its own `tabindex`, and every one without `focusTarget`', () => {
    layout.headings.two.setAttribute('tabindex', '0')
    const { items } = setup()
    frame()
    press(items[1].link)
    expect(layout.headings.two.getAttribute('tabindex')).toBe('0')
    const plain = setup(undefined, { focusTarget: false })
    frame()
    press(plain.items[2].link)
    expect(layout.headings.three.hasAttribute('tabindex')).toBe(false)
  })

  it('starts at the section of the fragment', () => {
    history.replaceState(null, '', '#three')
    setup()
    frame()
    expect(changes).toEqual([['three', 'initial']])
  })

  it.each([
    { name: 'a section that mounts late', event: null, ends: ['late', 'initial'] },
    { name: 'none once the reader took over', event: 'wheel', ends: ['four', 'scroll'] },
    { name: 'none once the fragment changed', event: 'hashchange', ends: ['four', 'scroll'] },
  ])('starts at the fragment of $name', async ({ event, ends }) => {
    history.replaceState(null, '', '#late')
    setup([...Object.keys(TOPS), 'late'].map((id) => ({ href: `#${id}` })))
    frame()
    expect(changes).toEqual([['one', 'initial']])
    layout.scrollTo(2300)
    if (event === 'hashchange') history.replaceState(null, '', '/')
    if (event) layout.scroller.dispatchEvent(new Event(event, { bubbles: true }))
    layout.flow.four = 2380
    layout.add('late', 2390)
    await vi.advanceTimersByTimeAsync(FRAME)
    layout.scrollTo(2385)
    layout.scrollTo(2390)
    layout.scrollEnd()
    vi.advanceTimersByTime(QUIET)
    expect(changes.at(-1)).toEqual(ends)
  })

  it('follows a changed fragment, and only while the page ends there', () => {
    setup()
    frame()
    history.replaceState(null, '', '#four')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(changes.at(-1)).toEqual(['four', 'hash-change'])
    vi.advanceTimersByTime(QUIET)
    expect(changes.at(-1)).toEqual(['one', 'scroll'])
    window.dispatchEvent(new PopStateEvent('popstate'))
    layout.scrollTo(2350)
    layout.scrollEnd()
    vi.advanceTimersByTime(QUIET)
    expect(changes.at(-1)).toEqual(['four', 'hash-change'])
  })

  it('follows a URL of this page, and never one of another', () => {
    const { items } = setup([
      { href: `${location.pathname}#one` },
      { href: `${location.href.split('#')[0]}#two` },
      { href: '/other#three' },
    ])
    frame()
    layout.scrollTo(700)
    expect(items[1].link.getAttribute('aria-current')).toBe('location')
    layout.scrollTo(1600)
    expect(items[2].link.hasAttribute('aria-current')).toBe(false)
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
  })

  it('follows a Link that is added or removed', () => {
    const { items, add } = setup([{ href: '#one' }, { href: '#two' }])
    frame()
    layout.scrollTo(1600)
    expect(current()).toEqual(['#two'])
    const late = add({ href: '#three' })
    frame()
    expect(current()).toEqual(['#three'])
    late.unmount()
    frame()
    expect(changes.at(-1)).toEqual(['two', 'scroll'])
    expect(items[1].link.getAttribute('aria-current')).toBe('location')
  })

  describe('its own scroll box', () => {
    const box = (options = {}) => {
      const nav = setup(undefined, options, {
        prepare(root) {
          root.style.overflowY = 'auto'
          Object.defineProperties(root, {
            clientHeight: { value: 100 },
            scrollHeight: { value: 400 },
            scrollTop: { value: 0, writable: true },
          })
          root.getBoundingClientRect = () => ({ top: 0, bottom: 100 }) as DOMRect
        },
      })
      nav.items.forEach(({ link }, index) => {
        link.getBoundingClientRect = () => {
          const top = index * 60 - nav.root.scrollTop
          return { top, bottom: top + 30 } as DOMRect
        }
      })
      return nav
    }

    it('scrolls by itself to keep the current Link in view, and never the page', () => {
      const scrollIntoView = vi.fn()
      Element.prototype.scrollIntoView = scrollIntoView
      const { root } = box()
      frame()
      expect(root.scrollTop).toBe(0)
      layout.scrollTo(2350)
      expect(root.scrollTop).toBe(110)
      layout.scrollTo(0)
      expect(root.scrollTop).toBe(0)
      expect(scrollIntoView).not.toHaveBeenCalled()
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
    })

    it('stays while the pointer or the focus is in it', () => {
      const { root, items } = box()
      frame()
      root.dispatchEvent(new MouseEvent('pointerenter'))
      layout.scrollTo(2350)
      expect(root.scrollTop).toBe(0)
      root.dispatchEvent(new MouseEvent('pointerleave'))
      layout.scrollTo(1600)
      expect(root.scrollTop).toBe(50)
      items[0].link.focus()
      layout.scrollTo(2350)
      expect(root.scrollTop).toBe(50)
    })
  })

  it('warns once for a missing section and for two Links to one', () => {
    setup([{ href: '#one' }, { href: '#one' }, { href: '#gone' }, { href: '/other#there' }])
    vi.advanceTimersByTime(FRAME)
    expect(console.warn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(MISSING)
    const text = vi.mocked(console.warn).mock.calls.map(([message]) => String(message))
    expect(text).toHaveLength(2)
    expect(text[0]).toContain('two Links point to "one"')
    expect(text[1]).toContain('no element has the id "gone"')
  })

  it('does not warn for a section that mounts late', () => {
    setup([{ href: '#one' }, { href: '#late' }])
    vi.advanceTimersByTime(500)
    layout.add('late', 1000)
    vi.advanceTimersByTime(MISSING)
    expect(console.warn).not.toHaveBeenCalled()
  })

  it('keeps its Links and its tracking when the instance is destroyed and kept again', () => {
    const { instance, items, add } = setup([{ href: '#one' }, { href: '#two' }])
    frame()

    instance.destroy()
    ;(instance as unknown as { keep(): void }).keep()

    layout.scrollTo(1600)
    expect(current()).toEqual(['#two'])
    add({ href: '#three' })
    frame()
    expect(current()).toEqual(['#three'])
    press(items[0].link)
    expect(current()).toEqual(['#one'])
  })

  it('follows nothing once it is unmounted', () => {
    const { items } = setup()
    frame()
    press(items[1].link)
    changes.length = 0
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    expect(layout.headings.two.hasAttribute('tabindex')).toBe(false)
    layout.scrollTo(1600)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    vi.advanceTimersByTime(MISSING)
    expect(changes).toEqual([])
  })
})
