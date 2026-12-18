// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadBottomNavigation() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/bottom-navigation')
  return { ...k, kernel, ...module }
}

const HEIGHT = '--bottom-navigation-height'
const style = () => document.documentElement.style.getPropertyValue(HEIGHT)
const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name, ...init }),
  )
const press = (target: Element) =>
  target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }))
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
/** The observer's microtask, then the check it starts a tick later. */
const settle = async () => {
  await tick()
  await tick()
}

/** A ResizeObserver the test calls by hand. */
class Resizes {
  static callbacks: (() => void)[] = []
  constructor(callback: () => void) {
    Resizes.callbacks.push(callback)
  }
  observe() {}
  disconnect() {}
  static fire() {
    for (const callback of Resizes.callbacks) callback()
  }
}

/** Scroll sizes for an element jsdom does not lay out. */
function scrollable(element: HTMLElement, scrollHeight: number, clientHeight: number, start = 0) {
  let top = start
  Object.defineProperties(element, {
    scrollHeight: { configurable: true, value: scrollHeight },
    clientHeight: { configurable: true, value: clientHeight },
    scrollTop: {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = value
      },
    },
  })
  return (to: number) => {
    top = to
    element.dispatchEvent(new Event('scroll'))
  }
}

/** Defines `name` on the window the components read (`ownerWindow`); returns the restore. */
function stubWindow(name: string, value: unknown) {
  const windows = new Set<object>([window, document.defaultView!])
  const before = [...windows].map((each) => Object.getOwnPropertyDescriptor(each, name))
  for (const each of windows) Object.defineProperty(each, name, { configurable: true, value })
  return () =>
    [...windows].forEach((each, index) => {
      if (before[index]) Object.defineProperty(each, name, before[index]!)
      else delete (each as Record<string, unknown>)[name]
    })
}

type Loaded = Awaited<ReturnType<typeof loadBottomNavigation>>

function setup(get: () => Loaded) {
  const unmounts: (() => void)[] = []
  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted
  }
  const navigation = (options: Record<string, unknown> = {}, rootProps: object = {}) => {
    const s = get()
    const instance = s.kernel.createInstance(s.bottomNavigationPrimitive, {
      host: s.testHost.host(),
      options,
    })
    const root = part(instance, 'root', {
      tag: 'nav',
      props: { 'aria-label': 'Main', ...rootProps },
    }).element as HTMLElement
    const list = part(instance, 'list', { tag: 'ul', container: () => root }).element
    const item = (
      link: Record<string, unknown> | null,
      { label = 'Destination', badge = false, icon = true } = {},
    ) => {
      const each = s.kernel.createInstance(s.bottomNavigationItemPrimitive, {
        host: s.testHost.host(),
      })
      const li = part(each, 'root', { tag: 'li', container: () => list }).element
      if (!link) {
        const trigger = document.createElement('button')
        trigger.textContent = 'More'
        li.append(trigger)
        return { instance: each, li, trigger }
      }
      const anchor = part(each, 'link', {
        tag: 'a',
        props: link,
        container: () => li,
      }).element as HTMLAnchorElement
      if (link.href) anchor.setAttribute('href', String(link.href))
      const n = list.children.length
      const parts = {
        icon: icon ? part(each, 'icon', { tag: 'span', container: () => anchor }).element : null,
        label: label
          ? part(each, 'label', {
              tag: 'span',
              props: { id: `label-${n}` },
              container: () => anchor,
            }).element
          : null,
        badge: badge
          ? part(each, 'badge', {
              tag: 'span',
              props: { id: `badge-${n}` },
              container: () => anchor,
            })
          : null,
      }
      parts.label?.append(label)
      return { instance: each, li, anchor, ...parts }
    }
    return { instance, root, list, item }
  }
  return {
    navigation,
    unmountAll() {
      for (const unmount of unmounts.splice(0).toReversed()) unmount()
    },
    unmounts,
  }
}

describe('bottomNavigationPrimitive', () => {
  let s: Loaded
  const t = setup(() => s)
  beforeAll(async () => {
    s = await loadBottomNavigation()
  })
  const restores: (() => void)[] = []
  beforeEach(() => {
    Resizes.callbacks = []
    restores.push(stubWindow('ResizeObserver', Resizes))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    t.unmountAll()
    document.body.innerHTML = ''
    for (const restore of restores.splice(0).toReversed()) restore()
    vi.restoreAllMocks()
  })

  const four = () => {
    const nav = t.navigation()
    const items = [
      nav.item({ href: '#a' }),
      nav.item({ href: '#b' }),
      nav.item({ href: '#c' }),
      nav.item(null),
    ]
    return {
      ...nav,
      targets: [...items.slice(0, 3).map((each) => each.anchor!), items[3].trigger!],
    }
  }

  const scrolling = (collapseOnScroll: string, start = 0) => {
    const container = document.createElement('div')
    document.body.append(container)
    const scrollTo = scrollable(container, 2000, 600, start)
    const nav = t.navigation({ collapseOnScroll, scrollContainer: container })
    Object.defineProperty(nav.root, 'offsetHeight', { configurable: true, value: 64 })
    Resizes.fire()
    return { ...nav, container, scrollTo }
  }

  it('marks the one active Link as the current page, and its Item, Icon, Label and Badge', () => {
    const { item } = t.navigation()
    const home = item({ href: '#home', active: true }, { badge: true })
    const inbox = item({ href: '#inbox' }, { badge: true })
    expect(home.anchor.getAttribute('aria-current')).toBe('page')
    for (const element of [home.anchor, home.li, home.icon, home.label, home.badge!.element]) {
      expect(element!.getAttribute('data-active')).toBe('')
    }
    expect(inbox.anchor.hasAttribute('aria-current')).toBe(false)
    for (const element of [inbox.anchor, inbox.li, inbox.icon, inbox.label]) {
      expect(element!.hasAttribute('data-active')).toBe(false)
    }
  })

  it('names the Link by its Label, also while the Label is not displayed', () => {
    const { item } = t.navigation()
    const each = item({ href: '#home' }, { label: 'Home' })
    each.label!.style.display = 'none'
    expect(each.anchor.getAttribute('aria-labelledby')).toBe(each.label!.id)
  })

  it('describes the Link by its Badge while it is rendered', () => {
    const { item } = t.navigation()
    const each = item({ href: '#inbox' }, { badge: true })
    expect(each.anchor.getAttribute('aria-describedby')).toBe(each.badge!.element.id)
    each.badge!.unmount()
    expect(each.anchor.hasAttribute('aria-describedby')).toBe(false)
  })

  it('hides the Icon from assistive technology', () => {
    const { item } = t.navigation()
    expect(item({ href: '#home' }).icon!.getAttribute('aria-hidden')).toBe('true')
  })

  describe('keys', () => {
    it('moves with Right, Left, Home and End without wrapping, and reaches a trigger', () => {
      const { targets } = four()
      targets[0].focus()
      expect(key(targets[0], 'ArrowRight')).toBe(false)
      expect(document.activeElement).toBe(targets[1])
      key(targets[1], 'End')
      expect(document.activeElement).toBe(targets[3])
      key(targets[3], 'ArrowRight')
      expect(document.activeElement).toBe(targets[3])
      key(targets[3], 'ArrowLeft')
      expect(document.activeElement).toBe(targets[2])
      key(targets[2], 'Home')
      expect(document.activeElement).toBe(targets[0])
      key(targets[0], 'ArrowLeft')
      expect(document.activeElement).toBe(targets[0])
    })

    it('swaps Left and Right right to left', () => {
      const { root, targets } = four()
      root.style.direction = 'rtl'
      targets[1].focus()
      key(targets[1], 'ArrowLeft')
      expect(document.activeElement).toBe(targets[2])
      key(targets[2], 'ArrowRight')
      expect(document.activeElement).toBe(targets[1])
    })

    it('ignores the keys with a modifier, the vertical keys and `navigationKeys={false}`', () => {
      const { targets, instance } = four()
      targets[0].focus()
      for (const init of [
        { altKey: true },
        { ctrlKey: true },
        { metaKey: true },
        { shiftKey: true },
      ]) {
        expect(key(targets[0], 'ArrowRight', init)).toBe(true)
        expect(document.activeElement).toBe(targets[0])
      }
      expect(key(targets[0], 'ArrowDown')).toBe(true)
      instance.update({ navigationKeys: false })
      expect(key(targets[0], 'ArrowRight')).toBe(true)
      expect(document.activeElement).toBe(targets[0])
    })
  })

  describe('collapseOnScroll', () => {
    it('collapses on a scroll down and expands on a scroll back up, never inert or hidden', () => {
      const { root, item, scrollTo } = scrolling('down')
      const link = item({ href: '#home' }).anchor!
      scrollTo(300)
      expect(root.getAttribute('data-collapsed')).toBe('')
      for (const element of [root, link]) {
        expect(element.hasAttribute('inert')).toBe(false)
        expect(element.hasAttribute('aria-hidden')).toBe(false)
        expect(element.hasAttribute('hidden')).toBe(false)
      }
      scrollTo(280)
      expect(root.hasAttribute('data-collapsed')).toBe(false)
    })

    it('collapses on a scroll up from the end with "up"', () => {
      const { root, scrollTo } = scrolling('up', 1400)
      scrollTo(1360)
      expect(root.hasAttribute('data-collapsed')).toBe(false)
      scrollTo(1000)
      expect(root.getAttribute('data-collapsed')).toBe('')
      scrollTo(1400)
      expect(root.hasAttribute('data-collapsed')).toBe(false)
    })

    it('does not collapse with "never"', () => {
      const { root, scrollTo } = scrolling('never')
      scrollTo(300)
      expect(root.hasAttribute('data-collapsed')).toBe(false)
    })

    it('expands when focus enters it', () => {
      const { root, item, scrollTo } = scrolling('down')
      const link = item({ href: '#home' }).anchor!
      scrollTo(300)
      expect(root.getAttribute('data-collapsed')).toBe('')
      link.focus()
      expect(root.hasAttribute('data-collapsed')).toBe(false)
    })

    it('expands on a press inside it, leaving the press to the Link', () => {
      const { root, item, scrollTo } = scrolling('down')
      const link = item({ href: '#home' }).anchor!
      scrollTo(300)
      expect(root.getAttribute('data-collapsed')).toBe('')
      expect(press(link)).toBe(true)
      expect(root.hasAttribute('data-collapsed')).toBe(false)
    })

    it('expands when the active Link changes', async () => {
      const { root, item, scrollTo } = scrolling('down')
      const home = item({ href: '#home', active: true })
      const inbox = item({ href: '#inbox' })
      scrollTo(300)
      expect(root.getAttribute('data-collapsed')).toBe('')
      home.anchor!.removeAttribute('data-active')
      inbox.anchor!.setAttribute('data-active', '')
      await tick()
      expect(root.hasAttribute('data-collapsed')).toBe(false)
    })

    it('expands when `collapseOnScroll` becomes "never"', () => {
      const { root, instance, container, scrollTo } = scrolling('down')
      scrollTo(300)
      expect(root.getAttribute('data-collapsed')).toBe('')
      instance.update({ collapseOnScroll: 'never', scrollContainer: container })
      expect(root.hasAttribute('data-collapsed')).toBe(false)
    })
  })

  describe('the height variable', () => {
    it('is written, follows a resize, is held while collapsed and removed on unmount', () => {
      const container = document.createElement('div')
      document.body.append(container)
      const scrollTo = scrollable(container, 2000, 600)
      const { root, item } = t.navigation({ collapseOnScroll: 'down', scrollContainer: container })
      const link = item({ href: '#home' }).anchor!
      expect(style()).toBe('0px')
      Object.defineProperty(root, 'offsetHeight', { configurable: true, value: 64 })
      Resizes.fire()
      expect(style()).toBe('64px')
      scrollTo(300)
      expect(root.getAttribute('data-collapsed')).toBe('')
      Object.defineProperty(root, 'offsetHeight', { configurable: true, value: 40 })
      Resizes.fire()
      expect(style()).toBe('64px')
      link.focus()
      expect(style()).toBe('40px')
      t.unmountAll()
      expect(style()).toBe('')
    })
  })

  describe('data-keyboard-open', () => {
    it('is set while an editable element has focus and the visual viewport shrinks', () => {
      const viewport = Object.assign(new EventTarget(), { height: window.innerHeight, scale: 1 })
      restores.push(stubWindow('visualViewport', viewport))
      const { root } = t.navigation()
      const input = document.createElement('input')
      const button = document.createElement('button')
      document.body.append(input, button)
      input.focus()
      expect(root.hasAttribute('data-keyboard-open')).toBe(false)
      viewport.height = window.innerHeight - 300
      viewport.dispatchEvent(new Event('resize'))
      expect(root.getAttribute('data-keyboard-open')).toBe('')
      viewport.scale = 2
      viewport.height = window.innerHeight
      viewport.dispatchEvent(new Event('resize'))
      expect(root.getAttribute('data-keyboard-open')).toBe('')
      viewport.scale = 1
      viewport.height = window.innerHeight - 300
      button.focus()
      expect(root.hasAttribute('data-keyboard-open')).toBe(false)
    })
  })
})

describe('bottom navigation warnings', () => {
  let s: Loaded
  const t = setup(() => s)
  let warnings: ReturnType<typeof vi.spyOn>
  beforeEach(async () => {
    s = await loadBottomNavigation()
    warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    t.unmountAll()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })
  const warned = (text: string) =>
    warnings.mock.calls.some(([message]) => String(message).includes(text))

  it('warns for a second active Link', async () => {
    const { item } = t.navigation()
    item({ href: '#a', active: true })
    await settle()
    expect(warned('more than one Link')).toBe(false)
    item({ href: '#b', active: true })
    await settle()
    expect(warned('more than one Link')).toBe(true)
  })

  it('warns for a sixth Item, a trigger counted', async () => {
    const { item } = t.navigation()
    for (const href of ['#a', '#b', '#c', '#d']) item({ href })
    item(null)
    await settle()
    expect(warned('more than 5 Items')).toBe(false)
    item({ href: '#e' })
    await settle()
    expect(warned('more than 5 Items')).toBe(true)
  })

  it('warns for an `a` without `href`', async () => {
    const { item } = t.navigation()
    item({ href: '#a' })
    await settle()
    expect(warned('without `href`')).toBe(false)
    item({})
    await settle()
    expect(warned('without `href`')).toBe(true)
  })

  it('warns for a Link with no name, but not for one with `aria-label`', async () => {
    const { item } = t.navigation()
    item({ href: '#a' })
    const icon = item({ href: '#b' }, { label: '' })
    icon.anchor!.setAttribute('aria-label', 'Search')
    await settle()
    expect(warned('no accessible name')).toBe(false)
    item({ href: '#c' }, { label: '' })
    await settle()
    expect(warned('no accessible name')).toBe(true)
  })

  it('warns for a second Root in the document', () => {
    t.navigation()
    expect(warned('a second Root')).toBe(false)
    t.navigation()
    expect(warned('a second Root')).toBe(true)
  })
})
