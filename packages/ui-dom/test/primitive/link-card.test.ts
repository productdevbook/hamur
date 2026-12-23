// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadLinkCard(webkit = false) {
  vi.stubGlobal('CSS', { supports: () => webkit })
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/link-card')
  const { reset } = await import('@hamur/ui-utils/warn')
  vi.unstubAllGlobals()
  return { ...k, kernel, ...module, reset }
}

const isJSDOM = /jsdom/.test(navigator.userAgent)

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function fire(target: EventTarget, type: string, init: MouseEventInit = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, composed: true, ...init })
  target.dispatchEvent(event)
  return event
}
const middle = (target: EventTarget) => fire(target, 'auxclick', { button: 1 })
const prevent = (event: Event) => event.preventDefault()
const spyOpen = () =>
  vi.spyOn(document.defaultView as Window, 'open').mockImplementation(() => null)

describe('linkCardPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadLinkCard>>
  const cleanups: (() => void)[] = []

  beforeAll(async () => {
    s = await loadLinkCard()
  })

  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    window.getSelection()!.removeAllRanges()
    document.body.replaceChildren()
    window.history.replaceState(null, '', window.location.pathname)
    vi.restoreAllMocks()
    s.reset()
  })

  function card(
    link: Record<string, string> | null = { href: '#post' },
    { tag = 'div', props = {}, container = undefined as (() => Element) | undefined } = {},
  ) {
    const instance = s.kernel.createInstance(s.linkCardPrimitive, { host: s.testHost.host() })
    const rootPart = mount(instance, 'root', { tag, props, container })
    cleanups.push(rootPart.unmount)
    const root = rootPart.element as HTMLElement
    const addLink = (attributes: Record<string, string>) => {
      const part = mount(instance, 'link', { tag: 'a', container: () => root })
      for (const name in attributes) part.element.setAttribute(name, attributes[name])
      let mounted = true
      const unmount = () => {
        if (mounted) part.unmount()
        mounted = false
      }
      cleanups.push(unmount)
      const clicks: MouseEvent[] = []
      part.element.addEventListener('click', (event) => {
        clicks.push(event as MouseEvent)
        event.preventDefault()
      })
      return { link: part.element as HTMLAnchorElement, clicks, unmount }
    }
    const first = link ? addLink(link) : null
    const text = document.createElement('p')
    text.textContent = 'Selectable text'
    root.append(text)
    return { instance, root, text, addLink, first, clicks: first?.clicks ?? [] }
  }

  function counted() {
    const open = spyOpen()
    const made = card()
    return { ...made, followed: () => made.clicks.length + open.mock.calls.length }
  }

  function withHandler(onClick: (event: Event) => void) {
    const open = spyOpen()
    const { root, text, instance } = card(null)
    const part = mount(instance, 'link', { tag: 'a', container: () => root })
    cleanups.push(part.unmount)
    part.element.setAttribute('href', '#post')
    part.element.addEventListener('click', onClick)
    return { open, text, link: part.element as HTMLAnchorElement }
  }

  it('gives neither part a role or a tab stop', () => {
    const { root, first } = card()
    expect(root.getAttribute('data-slot')).toBe('link-card')
    expect(first!.link.getAttribute('data-slot')).toBe('link-card-link')
    for (const element of [root, first!.link]) {
      expect(element.hasAttribute('role')).toBe(false)
      expect(element.hasAttribute('tabindex')).toBe(false)
    }
  })

  describe('data-linked', () => {
    it('is absent on the server', () => {
      const instance = s.kernel.createInstance(s.linkCardPrimitive, {
        host: s.testHost.host('server'),
      })
      const part = instance.part('root' as never, {})
      expect(part.evaluate({}).attrs['data-linked']).toBe(undefined)
    })

    it('follows the href of the link, and the link', async () => {
      const { root, first } = card()
      await tick()
      expect(root.hasAttribute('data-linked')).toBe(true)

      first!.link.removeAttribute('href')
      await tick()
      expect(root.hasAttribute('data-linked')).toBe(false)

      first!.link.setAttribute('href', '#other')
      await tick()
      expect(root.hasAttribute('data-linked')).toBe(true)

      first!.unmount()
      expect(root.hasAttribute('data-linked')).toBe(false)
    })
  })

  describe('a click on the surface', () => {
    it('clicks the link once, with the keys and the detail of the press', () => {
      const { text, clicks } = card()
      fire(text, 'click', { ctrlKey: true, shiftKey: true, detail: 1 })
      expect(clicks).toHaveLength(1)
      expect(clicks[0]).toMatchObject({
        ctrlKey: true,
        shiftKey: true,
        metaKey: false,
        altKey: false,
        detail: 1,
      })
      fire(text, 'click', { metaKey: true, altKey: true })
      expect(clicks[1]).toMatchObject({ ctrlKey: false, metaKey: true, altKey: true })
    })

    it('reaches an ancestor once, as the click on the link', () => {
      const outer = document.createElement('div')
      document.body.append(outer)
      const { text, first } = card(undefined, { container: () => outer })
      const targets: unknown[] = []
      outer.addEventListener('click', (event) => targets.push(event.target))
      fire(text, 'click')
      expect(targets).toEqual([first!.link])
    })

    it('leaves a press it does not follow to the ancestors', () => {
      const outer = document.createElement('div')
      document.body.append(outer)
      const { text } = card(null, { container: () => outer })
      const targets: unknown[] = []
      outer.addEventListener('click', (event) => targets.push(event.target))
      fire(text, 'click')
      expect(targets).toEqual([text])
    })

    it('follows once when the press is handed over twice', () => {
      const { instance, root, text, clicks } = card()
      root.addEventListener('click', (event) => instance.api.press(event as MouseEvent, root))
      fire(text, 'click')
      expect(clicks).toHaveLength(1)
    })

    it('follows from a table row', () => {
      const body = document.createElement('tbody')
      document.body.append(body)
      const { text, clicks } = card(undefined, { tag: 'tr', container: () => body })
      fire(text, 'click')
      expect(clicks).toHaveLength(1)
    })

    it('does nothing without a link, or without its href', () => {
      const { text, first, clicks } = card({})
      fire(text, 'click')
      expect(clicks).toHaveLength(0)
      first!.link.setAttribute('href', '#post')
      fire(text, 'click')
      expect(clicks).toHaveLength(1)
    })
  })

  // The module reads the engine as it loads, and a browser keeps the copy it loaded first.
  describe.skipIf(!isJSDOM)('in WebKit, which follows a dispatched click in the same tab', () => {
    let blink: typeof s

    beforeAll(async () => {
      blink = s
      s = await loadLinkCard(true)
    })

    afterAll(() => {
      s = blink
    })

    it.each([{ ctrlKey: true }, { shiftKey: true }])(
      'opens a new tab after one click on the link for $0',
      async (keys) => {
        const clicks: [boolean, boolean][] = []
        const { open, text, link } = withHandler((event) => {
          event.stopPropagation()
          clicks.push([(event as MouseEvent).ctrlKey, event.defaultPrevented])
        })
        fire(text, 'click', keys)
        await tick()
        expect(clicks).toEqual([['ctrlKey' in keys, false]])
        expect(open.mock.calls).toEqual([[link.href, '_blank', 'noopener']])
        expect(window.location.hash).toBe('')
      },
    )

    it('clicks the link once for Alt, and neither leaves the page nor opens a tab', async () => {
      const clicks: [boolean, boolean][] = []
      const { open, text } = withHandler((event) => {
        clicks.push([(event as MouseEvent).altKey, event.defaultPrevented])
      })
      fire(text, 'click', { altKey: true })
      await tick()
      expect(clicks).toEqual([[true, false]])
      expect(window.location.hash).toBe('')
      expect(open).not.toHaveBeenCalled()
    })

    it('opens a new tab for Alt with a key that opens one', () => {
      const { open, text, link } = withHandler(() => {})
      fire(text, 'click', { altKey: true, shiftKey: true })
      expect(open.mock.calls).toEqual([[link.href, '_blank', 'noopener']])
    })

    it('opens nothing when the app prevents the click on the link', () => {
      const seen: boolean[] = []
      const { open, text } = withHandler((event) => {
        event.preventDefault()
        seen.push(event.defaultPrevented)
      })
      fire(text, 'click', { ctrlKey: true })
      expect(seen).toEqual([true])
      expect(open).not.toHaveBeenCalled()
    })

    it('leaves a plain click to the link', async () => {
      const { open, text } = withHandler(() => {})
      fire(text, 'click')
      await tick()
      expect(window.location.hash).toBe('#post')
      expect(open).not.toHaveBeenCalled()
    })
  })

  it('leaves a click on the link alone', () => {
    const { first, clicks } = card()
    fire(first!.link, 'click')
    expect(clicks).toHaveLength(1)
  })

  describe('a middle press on the surface', () => {
    it('opens the href in a new tab whatever the target of the link', () => {
      const open = spyOpen()
      const { text, first, clicks } = card({ href: '#post', target: '_self' })
      expect(middle(text).defaultPrevented).toBe(true)
      expect(open.mock.calls).toEqual([[first!.link.href, '_blank', 'noopener']])
      expect(clicks).toHaveLength(0)
    })

    it('sends no referrer when the link asks for none', () => {
      const open = spyOpen()
      const { text } = card({ href: '#post', rel: 'nofollow noreferrer' })
      middle(text)
      expect(open.mock.calls[0][2]).toBe('noopener,noreferrer')
    })

    it('ignores the other buttons, and a middle press on a control or on the link', () => {
      const open = spyOpen()
      const { root, text, first } = card()
      const button = document.createElement('button')
      root.append(button)
      fire(text, 'auxclick', { button: 2 })
      middle(button)
      middle(first!.link)
      expect(open).not.toHaveBeenCalled()
      middle(text)
      expect(open).toHaveBeenCalledTimes(1)
    })

    it('holds the default of the middle mousedown on the surface only', () => {
      const { text, first } = card()
      expect(fire(text, 'mousedown', { button: 1 }).defaultPrevented).toBe(true)
      expect(fire(text, 'mousedown', { button: 0 }).defaultPrevented).toBe(false)
      expect(fire(first!.link, 'mousedown', { button: 1 }).defaultPrevented).toBe(false)
    })
  })

  describe.each([
    { type: 'click', button: 0 },
    { type: 'auxclick', button: 1 },
  ])('$type is not followed', ({ type, button }) => {
    it('on a control inside the card, in a shadow root too', () => {
      const { root, text, followed } = counted()
      const host = document.createElement('span')
      host.attachShadow({ mode: 'open' }).innerHTML = '<i></i><button><b></b></button>'
      const label = document.createElement('label')
      root.append(host, label)
      fire(label, type, { button })
      fire(host.shadowRoot!.querySelector('b')!, type, { button })
      expect(followed()).toBe(0)
      fire(host.shadowRoot!.querySelector('i')!, type, { button })
      expect(followed()).toBe(1)
      fire(text, type, { button })
      expect(followed()).toBe(2)
    })

    it('while text is selected in the card, only', () => {
      const { text, followed } = counted()
      const outside = document.createElement('p')
      outside.textContent = 'outside'
      document.body.append(outside)
      const selection = window.getSelection()!
      selection.setBaseAndExtent(outside.firstChild!, 0, text.firstChild!, 4)
      fire(text, type, { button })
      expect(followed()).toBe(0)
      selection.selectAllChildren(outside)
      fire(text, type, { button })
      expect(followed()).toBe(1)
    })

    it.each([
      { name: 'down on a control and up on the surface', down: 'button', up: 'p' },
      { name: 'down on the surface and up on a control', down: 'p', up: 'button' },
    ])('when the press goes $name', async ({ down, up }) => {
      const { root, followed } = counted()
      root.append(document.createElement('button'))
      const cross = (from: string, to: string) => {
        fire(root.querySelector(from)!, 'mousedown', { button })
        fire(root.querySelector(to)!, 'mouseup', { button })
      }
      cross(down, up)
      fire(root, type, { button })
      expect(followed()).toBe(0)
      cross('p', 'p')
      fire(root, type, { button })
      expect(followed()).toBe(1)
      cross(down, up)
      await tick()
      fire(root, type, { button })
      expect(followed()).toBe(2)
    })

    it('after the app prevented it', () => {
      const { text, followed } = counted()
      text.addEventListener(type, prevent)
      fire(text, type, { button })
      expect(followed()).toBe(0)
      text.removeEventListener(type, prevent)
      fire(text, type, { button })
      expect(followed()).toBe(1)
    })

    it('by the outer card when it is on a nested one', () => {
      const { root, followed } = counted()
      const inner = card(undefined, { container: () => root })
      fire(inner.text, type, { button })
      expect(inner.clicks.length + followed()).toBe(1)
      if (type === 'click') expect(inner.clicks).toHaveLength(1)
    })
  })

  it('follows neither card for a press on a nested one without a link', () => {
    const { root, clicks } = card()
    const inner = card(null, { container: () => root })
    fire(inner.text, 'click')
    expect(clicks).toHaveLength(0)
  })

  it('warns about a second link and follows the first in document order', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { root, text, addLink, first } = card()
    await tick()
    expect(warn).not.toHaveBeenCalled()

    const second = addLink({ href: '#second' })
    root.prepend(second.link)
    await tick()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0])).toContain('more than one Link')

    fire(text, 'click')
    expect(second.clicks).toHaveLength(1)
    expect(first!.clicks).toHaveLength(0)
  })

  it('does not warn when one link replaces another', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { addLink, first } = card()
    addLink({ href: '#next' })
    first!.unmount()
    await tick()
    expect(warn).not.toHaveBeenCalled()
  })

  it('finds the card around an element, across a shadow root', () => {
    const { root, text } = card(undefined, { props: { 'data-slot': 'card' } })
    root.setAttribute('data-slot', 'card')
    text.attachShadow({ mode: 'open' }).innerHTML = '<b></b>'
    expect(s.closestLinkCard(text.shadowRoot!.querySelector('b'))).toBe(root)
    expect(s.closestLinkCard(document.body)).toBe(null)
  })
})
