// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { createSections } from '../section-layout'
import { mount } from './mount'

async function loadAlphabetIndex() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/alphabet-index')
  return { ...k, kernel, ...module }
}

const TOPS: Record<string, number> = { A: 0, C: 700, D: 1600, F: 2900 }
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
/** Where the strip is on the page: letters of 20px from here. */
const STRIP_TOP = 50
const HEADING_TOP = 100

const middleOf = (letter: string, letters = LETTERS) =>
  STRIP_TOP + letters.indexOf(letter) * 20 + 10

const pointer = (type: string, target: EventTarget, init: PointerEventInit = {}) => {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    isPrimary: true,
    buttons: type === 'pointerup' ? 0 : 1,
    ...init,
  })
  target.dispatchEvent(event)
  return event
}
const press = (target: EventTarget, name: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: name,
    ...init,
  })
  target.dispatchEvent(event)
  return event
}

const clickOf = (pointerId?: number) =>
  pointerId === undefined
    ? new MouseEvent('click', { bubbles: true, detail: 1 })
    : new PointerEvent('click', { bubbles: true, detail: 1, pointerId, pointerType: 'mouse' })

describe('alphabetIndexPrimitive', () => {
  let s: Awaited<ReturnType<typeof loadAlphabetIndex>>
  let layout: ReturnType<typeof createSections>
  let warnings: ReturnType<typeof vi.spyOn>
  const unmounts: (() => void)[] = []
  const changes: [string | null, string][] = []

  beforeEach(async () => {
    vi.useFakeTimers()
    s = await loadAlphabetIndex()
    warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
    changes.length = 0
    layout = createSections({}, { height: 600, content: 3000 })
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    layout.remove()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted
  }
  const settle = (ms = 20) => vi.advanceTimersByTimeAsync(ms)
  const warned = (text: string) =>
    warnings.mock.calls.some(([message]: unknown[]) => String(message).includes(text))

  const setup = async (
    options: Record<string, unknown> = {},
    {
      letters = LETTERS,
      tops = TOPS,
      disabled = letters.filter((letter) => !(letter in tops)),
      listProps = {},
      textOf = (value: string) => value,
    } = {},
  ) => {
    const instance = s.kernel.createInstance(s.alphabetIndexPrimitive, {
      host: s.testHost.host(),
      options: {
        onValueChange: (value: string | null, details: { reason: string }) =>
          changes.push([value, details.reason]),
        ...options,
      },
    })
    const root = part(instance, 'root', { tag: 'div', container: () => layout.scroller })
      .element as HTMLElement
    const sections: Record<string, HTMLElement> = {}
    const addSection = (value: string, top: number) => {
      const mounted = part(instance, 'section', {
        tag: 'div',
        props: { value },
        container: () => root,
      })
      layout.flow[value] = top
      mounted.element.getBoundingClientRect = () => {
        const start = HEADING_TOP + layout.flow[value] - layout.size.top
        return { top: start, bottom: start + 30, height: 30 } as DOMRect
      }
      sections[value] = mounted.element
      return mounted
    }
    for (const [value, top] of Object.entries(tops)) addSection(value, top)
    const list = part(instance, 'list', { tag: 'div', props: listProps, container: () => root })
      .element as HTMLElement
    list.getBoundingClientRect = () => ({ top: STRIP_TOP, height: 200 }) as DOMRect
    Object.defineProperty(list, 'offsetHeight', { value: 200 })
    const items: Record<string, HTMLElement> = {}
    letters.forEach((value, index) => {
      const { element } = part(instance, 'item', {
        tag: 'button',
        props: { value, disabled: disabled.includes(value) },
        container: () => list,
      })
      element.textContent = textOf(value)
      element.getBoundingClientRect = () => ({ top: STRIP_TOP + index * 20, height: 20 }) as DOMRect
      items[value] = element
    })
    const bubble = part(instance, 'bubble', { tag: 'div', container: () => root }).element
    await settle()
    return { instance, root, list, items, sections, bubble, addSection }
  }

  const stops = (items: Record<string, HTMLElement>) =>
    Object.keys(items).filter((letter) => items[letter].getAttribute('tabindex') === '0')
  const activeLetters = (items: Record<string, HTMLElement>) =>
    Object.keys(items).filter((letter) => items[letter].getAttribute('aria-current') === 'true')

  describe('semantics', () => {
    it('is a named vertical toolbar of buttons', async () => {
      const { list, items } = await setup()
      expect(list.getAttribute('role')).toBe('toolbar')
      expect(list.getAttribute('aria-orientation')).toBe('vertical')
      expect(list.getAttribute('aria-label')).toBe('Alphabetical index')
      expect(items.A.getAttribute('type')).toBe('button')
      expect(items.A.hasAttribute('aria-disabled')).toBe(false)
      expect(items.B.getAttribute('aria-disabled')).toBe('true')
      expect(items.B.hasAttribute('disabled')).toBe(false)
      expect(items.B.getAttribute('data-disabled')).toBe('')
    })

    it('takes its name from `labels`, and from the List before that', async () => {
      const { list } = await setup({ labels: { list: 'Contacts' } })
      expect(list.getAttribute('aria-label')).toBe('Contacts')
      const own = await setup({}, { listProps: { 'aria-label': 'Own' } })
      expect(own.list.getAttribute('aria-label')).toBe('Own')
      const other = await setup({}, { listProps: { 'aria-labelledby': 'title' } })
      expect(other.list.hasAttribute('aria-label')).toBe(false)
      expect(other.list.getAttribute('aria-labelledby')).toBe('title')
    })

    it('hides the Bubble from assistive technology and renders it only while a pointer is down', async () => {
      const { items, bubble } = await setup()
      expect(bubble.isConnected).toBe(false)
      pointer('pointerdown', items.C, { clientY: middleOf('C') })
      expect(bubble.isConnected).toBe(true)
      expect(bubble.getAttribute('aria-hidden')).toBe('true')
    })
  })

  describe('the active section', () => {
    it('follows the scroll and marks the Item and the Section', async () => {
      const { items, sections } = await setup()
      expect(changes).toEqual([['A', 'scroll']])
      expect(activeLetters(items)).toEqual(['A'])
      layout.scrollTo(700)
      expect(changes.at(-1)).toEqual(['C', 'scroll'])
      expect(activeLetters(items)).toEqual(['C'])
      expect(items.C.getAttribute('data-active')).toBe('')
      expect(sections.C.getAttribute('data-active')).toBe('')
      expect(sections.A.hasAttribute('data-active')).toBe(false)
    })

    it('keeps a controlled value until it changes, and never scrolls for it', async () => {
      const { instance, items } = await setup({ value: 'A' })
      layout.scrollTo(700)
      expect(changes).toEqual([['C', 'scroll']])
      expect(activeLetters(items)).toEqual(['A'])
      instance.update({ value: 'D' })
      expect(activeLetters(items)).toEqual(['D'])
      expect(layout.size.top).toBe(700)
    })

    it('reads again when a Section grows above the reader', async () => {
      const { root, items } = await setup()
      layout.scrollTo(700)
      expect(activeLetters(items)).toEqual(['C'])
      let height = 3000
      Object.defineProperty(root, 'offsetHeight', { get: () => height })
      layout.scrollTo(0)
      layout.scrollTo(700)
      expect(activeLetters(items)).toEqual(['C'])
      height = 3500
      layout.size.content = 3500
      for (const letter of ['C', 'D', 'F']) layout.flow[letter] += 500
      layout.scroller.className = 'grown'
      await settle()
      expect(activeLetters(items)).toEqual(['A'])
    })

    it('is the first in the page of two Sections side by side, whichever was bound first', async () => {
      const { root, items, addSection } = await setup()
      root.prepend(addSection('E', 700).element)
      layout.scrollTo(700)
      expect(activeLetters(items)).toEqual(['E'])
    })

    it('reads a Section that is added, and forgets one that is removed', async () => {
      const { items, addSection } = await setup()
      layout.scrollTo(1000)
      expect(activeLetters(items)).toEqual(['C'])
      const added = addSection('E', 900)
      await settle()
      expect(activeLetters(items)).toEqual(['E'])
      added.unmount()
      await settle()
      expect(activeLetters(items)).toEqual(['C'])
    })
  })

  describe('the tab stop', () => {
    it('is one Item: the active letter, following the scroll until an Item had the focus', async () => {
      const { items } = await setup()
      expect(stops(items)).toEqual(['A'])
      layout.scrollTo(700)
      expect(stops(items)).toEqual(['C'])
      items.D.focus()
      expect(stops(items)).toEqual(['D'])
      layout.scrollTo(0)
      expect(activeLetters(items)).toEqual(['A'])
      expect(stops(items)).toEqual(['D'])
    })

    it('starts on the default letter, else the first enabled one, before anything is bound', () => {
      const evaluate = (options: Record<string, unknown>, disabled = ['A']) => {
        const instance = s.kernel.createInstance(s.alphabetIndexPrimitive, {
          host: s.testHost.host(),
          options,
        })
        return LETTERS.filter((value) => {
          const props = { value, disabled: disabled.includes(value) }
          const { attrs } = instance.part('item', props as never).evaluate(props as never)
          return attrs.tabindex === '0'
        })
      }
      expect(evaluate({ defaultValue: 'C' })).toEqual(['C'])
      expect(evaluate({})).toEqual(['B'])
      expect(evaluate({ defaultValue: 'C' }, ['C', 'D'])).toEqual(['E'])
    })

    it.each([
      { name: 'empty', value: 'B' },
      { name: 'not rendered', value: 'Z' },
    ])(
      'is the first enabled Item once bound when the active letter is $name',
      async ({ value }) => {
        const { items } = await setup({ value })
        expect(stops(items)).toEqual(['A'])
      },
    )
  })

  describe('keys', () => {
    it('moves the focus over the enabled letters without wrapping or scrolling', async () => {
      const { items } = await setup()
      items.A.focus()
      expect(press(items.A, 'ArrowDown').defaultPrevented).toBe(true)
      await settle()
      expect(document.activeElement).toBe(items.C)
      press(items.C, 'End')
      await settle()
      expect(document.activeElement).toBe(items.F)
      press(items.F, 'ArrowDown')
      await settle()
      expect(document.activeElement).toBe(items.F)
      press(items.F, 'ArrowUp')
      await settle()
      expect(document.activeElement).toBe(items.D)
      press(items.D, 'Home')
      await settle()
      expect(document.activeElement).toBe(items.A)
      press(items.A, 'ArrowUp')
      await settle()
      expect(document.activeElement).toBe(items.A)
      expect(layout.size.top).toBe(0)
      expect(changes).toEqual([['A', 'scroll']])
    })

    it('moves to a typed letter of any script', async () => {
      const letters = ['А', 'Б', 'Ж']
      const { items } = await setup({}, { letters, tops: { А: 0, Б: 700, Ж: 1600 } })
      items['А'].focus()
      press(items['А'], 'ж')
      await settle()
      expect(document.activeElement).toBe(items['Ж'])
    })

    it('moves to a typed letter whose Item has spaces around its text', async () => {
      const { items } = await setup({}, { textOf: (value) => ` ${value} ` })
      items.A.focus()
      press(items.A, 'd')
      await settle()
      expect(document.activeElement).toBe(items.D)
    })

    it('moves to each letter typed quickly after another, and to one of two characters', async () => {
      const letters = ['A', 'C', 'Ch', 'D']
      const { items } = await setup({}, { letters, tops: { A: 0, C: 700, Ch: 1200, D: 1600 } })
      const type = async (letter: string, key: string) => {
        press(items[letter], key)
        await settle()
        return document.activeElement!.textContent
      }
      items.A.focus()
      expect(await type('A', 'c')).toBe('C')
      expect(await type('C', 'h')).toBe('Ch')
      expect(await type('Ch', 'd')).toBe('D')
      expect(await type('D', 'a')).toBe('A')
    })

    it('jumps with Space and moves the focus to the Section, which gives its tabindex back', async () => {
      const { items, sections } = await setup()
      items.C.focus()
      expect(press(items.C, ' ').defaultPrevented).toBe(true)
      expect(layout.size.top).toBe(700)
      expect(changes.at(-1)).toEqual(['C', 'keyboard'])
      expect(document.activeElement).toBe(sections.C)
      expect(sections.C.getAttribute('tabindex')).toBe('-1')
      items.C.focus()
      expect(sections.C.hasAttribute('tabindex')).toBe(false)
    })

    it('jumps with Enter, whose click the browser sends', async () => {
      const { items, sections } = await setup()
      items.D.focus()
      press(items.D, 'Enter')
      items.D.click()
      expect(changes.at(-1)).toEqual(['D', 'keyboard'])
      expect(document.activeElement).toBe(sections.D)
    })

    it('does nothing on a letter that is `disabled`', async () => {
      const { items } = await setup({}, { disabled: ['C'] })
      items.C.focus()
      press(items.C, ' ')
      items.C.click()
      expect(layout.size.top).toBe(0)
      expect(document.activeElement).toBe(items.C)
    })
  })

  describe('a press', () => {
    it('jumps when the pointer is released, and moves no focus', async () => {
      const { items } = await setup()
      pointer('pointerdown', items.C, { clientY: middleOf('C') })
      expect(layout.size.top).toBe(0)
      const mouse = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      items.C.dispatchEvent(mouse)
      expect(mouse.defaultPrevented).toBe(true)
      pointer('pointerup', items.C, { clientY: middleOf('C') })
      expect(layout.size.top).toBe(700)
      expect(changes.at(-1)).toEqual(['C', 'item-press'])
      layout.size.top = 10
      items.C.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      expect(layout.size.top).toBe(10)
      expect(document.activeElement).toBe(document.body)
    })

    it('moves the focus for a click of assistive technology, which has no pointer', async () => {
      const { items, sections } = await setup()
      items.C.click()
      expect(changes.at(-1)).toEqual(['C', 'item-press'])
      expect(document.activeElement).toBe(sections.C)
    })

    it('jumps without the focus for a click of a pointer whose press never reached the List', async () => {
      const { items } = await setup()
      items.C.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      expect(changes.at(-1)).toEqual(['C', 'item-press'])
      expect(layout.size.top).toBe(700)
      expect(document.activeElement).toBe(document.body)
    })

    it('goes from an empty letter to the next enabled one, else the previous', async () => {
      const { items } = await setup()
      pointer('pointerdown', items.B, { clientY: middleOf('B') })
      pointer('pointerup', items.B, { clientY: middleOf('B') })
      expect(changes.at(-1)).toEqual(['C', 'item-press'])
      pointer('pointerdown', items.G, { clientY: middleOf('G') })
      pointer('pointerup', items.G, { clientY: middleOf('G') })
      expect(changes.at(-1)).toEqual(['F', 'item-press'])
    })

    it('holds the letter of a short last section until the next scroll', async () => {
      const { items } = await setup()
      pointer('pointerdown', items.D, { clientY: middleOf('D') })
      pointer('pointerup', items.D, { clientY: middleOf('D') })
      layout.flow.D = 2850
      layout.scrollTo(2400)
      layout.scrollEnd()
      await settle(300)
      expect(activeLetters(items)).toEqual(['D'])
      layout.scrollTo(700)
      expect(activeLetters(items)).toEqual(['C'])
    })

    it.each([{ pointerId: 1 }, { pointerId: undefined }])(
      'does nothing for the click of a press that Escape ended (pointerId: $pointerId)',
      async ({ pointerId }) => {
        const { items, sections } = await setup()
        pointer('pointerdown', items.C, { clientY: middleOf('C') })
        press(document.body, 'Escape')
        pointer('pointerup', items.C, { clientY: middleOf('C') })
        items.C.dispatchEvent(clickOf(pointerId))
        expect(layout.size.top).toBe(0)
        items.C.click()
        expect(layout.size.top).toBe(700)
        expect(document.activeElement).toBe(sections.C)
      },
    )

    it('still jumps by key and assistive technology after a press with no click', async () => {
      const { items } = await setup()
      const cancel = () => {
        pointer('pointerdown', items.C, { clientY: middleOf('C') })
        press(document.body, 'Escape')
      }
      cancel()
      items.D.focus()
      press(items.D, ' ')
      expect(changes.at(-1)).toEqual(['D', 'keyboard'])
      cancel()
      items.F.click()
      expect(changes.at(-1)).toEqual(['F', 'item-press'])
    })

    it('does nothing for the click of a second pointer, nor for the first one again', async () => {
      const { items } = await setup()
      pointer('pointerdown', items.C, { clientY: middleOf('C') })
      const second = { clientY: middleOf('D'), pointerId: 2 }
      pointer('pointerdown', items.D, second)
      pointer('pointerup', items.D, second)
      items.D.dispatchEvent(clickOf(2))
      expect(layout.size.top).toBe(0)
      pointer('pointerup', items.C, { clientY: middleOf('C') })
      expect(layout.size.top).toBe(700)
      layout.size.top = 10
      items.C.dispatchEvent(clickOf(1))
      expect(layout.size.top).toBe(10)
    })

    it('ignores another button and another pointer', async () => {
      const { items, bubble } = await setup()
      pointer('pointerdown', items.C, { clientY: middleOf('C'), button: 2 })
      expect(bubble.isConnected).toBe(false)
      pointer('pointerdown', items.C, { clientY: middleOf('C') })
      pointer('pointermove', document, { clientY: middleOf('F'), pointerId: 2 })
      pointer('pointerup', document, { clientY: middleOf('F'), pointerId: 2 })
      expect(layout.size.top).toBe(0)
      expect(bubble.isConnected).toBe(true)
    })

    it('scrolls although the change is canceled', async () => {
      const { items } = await setup({
        defaultValue: 'A',
        onValueChange: (_: string, details: { cancel(): void }) => details.cancel(),
      })
      pointer('pointerdown', items.C, { clientY: middleOf('C') })
      pointer('pointerup', items.C, { clientY: middleOf('C') })
      expect(layout.size.top).toBe(700)
      expect(activeLetters(items)).toEqual(['A'])
    })
  })

  describe('a scrub', () => {
    it('jumps live at each letter reached, clamped to the strip, and shows it', async () => {
      const { root, list, items, bubble } = await setup()
      pointer('pointerdown', items.A, { clientY: middleOf('A') })
      expect(bubble.style.getPropertyValue('--alphabet-index-item-center')).toBe('10px')
      pointer('pointermove', items.A, { clientY: middleOf('A') + 5 })
      expect(changes).toHaveLength(1)
      for (const element of [root, list]) expect(element.getAttribute('data-scrubbing')).toBe('')
      pointer('pointermove', document, { clientY: middleOf('C') })
      expect(layout.size.top).toBe(700)
      expect(changes.at(-1)).toEqual(['C', 'scrub'])
      expect(bubble.style.getPropertyValue('--alphabet-index-item-center')).toBe('50px')
      pointer('pointermove', document, { clientY: 5000 })
      expect(changes.at(-1)).toEqual(['F', 'scrub'])
      pointer('pointermove', document, { clientY: -5000 })
      expect(changes.at(-1)).toEqual(['A', 'scrub'])
      expect(layout.size.top).toBe(0)
      const count = changes.length
      pointer('pointerup', document, { clientY: -5000 })
      expect(changes).toHaveLength(count)
      expect(bubble.getAttribute('data-closed')).toBe('')
      for (const element of [root, list]) expect(element.hasAttribute('data-scrubbing')).toBe(false)
      expect(document.activeElement).toBe(document.body)
    })

    it.each([
      { name: 'Escape', end: () => press(document.body, 'Escape') },
      { name: 'pointercancel', end: () => pointer('pointercancel', document) },
    ])('goes back to where it started on $name', async ({ end }) => {
      const { items, list } = await setup()
      layout.scrollTo(720)
      pointer('pointerdown', items.C, { clientY: middleOf('C') })
      pointer('pointermove', document, { clientY: middleOf('F') })
      expect(layout.size.top).toBe(2900)
      const event = end()
      expect(layout.size.top).toBe(720)
      expect(changes.at(-1)).toEqual(['C', 'scrub'])
      expect(event.defaultPrevented).toBe(event.type === 'keydown')
      expect(list.hasAttribute('data-scrubbing')).toBe(false)
      pointer('pointermove', document, { clientY: middleOf('F') })
      expect(layout.size.top).toBe(720)
    })

    it('leaves Escape alone without a press, while composing and when it is handled', async () => {
      const { items, list } = await setup()
      expect(press(document.body, 'Escape').defaultPrevented).toBe(false)
      pointer('pointerdown', items.A, { clientY: middleOf('A') })
      pointer('pointermove', document, { clientY: middleOf('C') })
      expect(press(document.body, 'Escape', { isComposing: true }).defaultPrevented).toBe(false)
      const handle = (event: Event) => event.preventDefault()
      window.addEventListener('keydown', handle, true)
      press(document.body, 'Escape')
      window.removeEventListener('keydown', handle, true)
      expect(layout.size.top).toBe(700)
      expect(list.getAttribute('data-scrubbing')).toBe('')
    })

    it('gives the capture of the pointer back on Escape', async () => {
      const { items, list } = await setup()
      let captured: number | null = null
      list.setPointerCapture = (id) => void (captured = id)
      list.hasPointerCapture = (id) => captured === id
      list.releasePointerCapture = () => void (captured = null)
      pointer('pointerdown', items.A, { clientY: middleOf('A') })
      pointer('pointermove', document, { clientY: middleOf('C') })
      expect(captured).toBe(1)
      press(document.body, 'Escape')
      expect(captured).toBe(null)
    })

    it('goes back when the capture of the List is lost, not the capture of an Item', async () => {
      const { items, list } = await setup()
      layout.scrollTo(20)
      pointer('pointerdown', items.A, { clientY: middleOf('A') })
      pointer('pointermove', document, { clientY: middleOf('C') })
      pointer('lostpointercapture', items.A)
      expect(list.getAttribute('data-scrubbing')).toBe('')
      pointer('lostpointercapture', list)
      expect(list.hasAttribute('data-scrubbing')).toBe(false)
      expect(layout.size.top).toBe(20)
    })

    it('ends when the List unmounts', async () => {
      const { items } = await setup()
      pointer('pointerdown', items.A, { clientY: middleOf('A') })
      for (const unmount of unmounts.splice(0).toReversed()) unmount()
      pointer('pointermove', document, { clientY: middleOf('C') })
      expect(layout.size.top).toBe(0)
    })
  })

  describe('a Virtualizer in place of the Sections', () => {
    it('follows, jumps to and focuses its groups, also one that mounts later', async () => {
      const host = await import('../../src/virtualizer-host')
      const { root, items } = await setup({}, { tops: {}, disabled: ['B', 'E', 'G'] })
      expect(changes).toEqual([])
      const wrappers: Record<string, HTMLElement> = {}
      const restore = vi.fn()
      const saves = vi.fn(() => restore)
      const listeners = new Set<() => void>()
      const groups = Object.entries(TOPS).map(([key, offset]) => ({ key, offset }))
      const handle = {
        enabled: true,
        getScrollElement: () => layout.scroller,
        readGroups: () => groups,
        getGroupElement: (key: string) => wrappers[key] ?? null,
        scrollToGroup: vi.fn((key: string) => {
          layout.size.top = TOPS[key]
          return true
        }),
        savePosition: saves,
        subscribeKeys: (listener: () => void) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
      }
      host.setVirtualizerElement(root, handle as never)
      host.publishVirtualizer(root)
      await settle()
      expect(changes).toEqual([['A', 'scroll']])
      layout.scrollTo(700)
      expect(changes.at(-1)).toEqual(['C', 'scroll'])

      items.F.focus()
      items.F.click()
      expect(handle.scrollToGroup).toHaveBeenCalledWith('F', { paddingStart: 0 })
      expect(changes.at(-1)).toEqual(['F', 'item-press'])
      expect(document.activeElement).toBe(items.F)
      wrappers.F = document.createElement('div')
      root.append(wrappers.F)
      await settle()
      expect(document.activeElement).toBe(wrappers.F)

      items.D.focus()
      items.D.click()
      items.A.focus()
      wrappers.D = document.createElement('div')
      root.append(wrappers.D)
      await settle()
      expect(document.activeElement).toBe(items.A)

      pointer('pointerdown', items.A, { clientY: middleOf('A') })
      pointer('pointermove', document, { clientY: middleOf('D') })
      expect(restore).not.toHaveBeenCalled()
      press(document.body, 'Escape')
      expect(restore).toHaveBeenCalledTimes(1)

      expect(listeners.size).toBe(1)
      host.setVirtualizerElement(root, null)
      host.publishVirtualizer(root)
      expect(listeners.size).toBe(0)
      await settle()
      expect(changes.at(-1)![0]).toBe(null)
    })
  })

  describe('actionsRef', () => {
    it('scrolls to a Section without the focus, and is cleared on unmount', async () => {
      const ref: { current: { scrollToSection(value: string): void } | null } = { current: null }
      await setup({ actionsRef: ref })
      ref.current!.scrollToSection('D')
      expect(layout.size.top).toBe(1600)
      expect(changes.at(-1)).toEqual(['D', 'imperative-action'])
      expect(document.activeElement).toBe(document.body)
      ref.current!.scrollToSection('missing')
      expect(layout.size.top).toBe(1600)
      for (const unmount of unmounts.splice(0).toReversed()) unmount()
      expect(ref.current).toBe(null)
    })
  })

  describe('warnings', () => {
    it('names an enabled Item that has no Section after a second', async () => {
      await setup({}, { disabled: ['B', 'E'] })
      expect(warned('the Item "G"')).toBe(false)
      await settle(1100)
      expect(warned('the Item "G"')).toBe(true)
      expect(warned('the Item "B"')).toBe(false)
      expect(warned('the Item "A"')).toBe(false)
    })
  })
})
