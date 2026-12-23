// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { FollowController } from '../src/follow'
import type { FollowParams } from '../src/follow'
import { getLogPrehydrationScript } from '../src/log-prehydration'
import { bindPart } from '../src/primitive'
import { renderLog } from './log-fixture'

const isJSDOM = /jsdom/.test(navigator.userAgent)

/** Lets the scroll events, the observers and the timers of a frame run. */
const frames = async (count = 3) => {
  for (let index = 0; index < count; index += 1) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
  }
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** A scroll of the reader's: a position the component did not write, and its event. */
const scrollTo = async (element: HTMLElement, top: number) => {
  element.scrollTop = top
  await frames()
}
const pointer = (type: string, target: EventTarget, init: PointerEventInit = {}) =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, buttons: 1, ...init }))

describe.skipIf(isJSDOM)('Log layout', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let log: typeof import('../src/log')
  let virtualizer: typeof import('../src/virtualizer')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    log = await import('../src/log')
    virtualizer = await import('../src/virtualizer')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).reverse()) cleanup()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })
  const render = async (given: Parameters<typeof renderLog>[2] = {}) => {
    const rendered = renderLog(k, log.logPrimitive, { lines: 50, ...given })
    cleanups.push(rendered.unmount)
    await frames()
    return rendered
  }
  const following = (rendered: { instance: { state: any } }) =>
    rendered.instance.state.following as boolean

  describe('while following', () => {
    it('opens at the end and follows new and growing Items', async () => {
      const { distance, line, viewport } = await render()
      expect(viewport.scrollTop).toBeGreaterThan(0)
      expect(distance()).toBeLessThan(1)
      const last = line()
      await frames()
      expect(distance()).toBeLessThan(1)
      last.element.style.height = '300px'
      await frames()
      expect(distance()).toBeLessThan(1)
    })

    it('stays at the end when the Viewport shrinks', async () => {
      const rendered = await render()
      rendered.viewport.style.height = '90px'
      await frames()
      expect(rendered.distance()).toBeLessThan(1)
      expect(following(rendered)).toBe(true)
    })

    it('is released by a scroll in the frame the content shrinks', async () => {
      const rendered = await render()
      rendered.lines[45].element.style.display = 'none'
      await scrollTo(rendered.viewport, 0)
      expect(following(rendered)).toBe(false)
      expect(rendered.viewport.scrollTop).toBe(0)
    })

    it('stays when the content shrinks', async () => {
      const rendered = await render()
      for (const each of rendered.lines.slice(20)) each.remove()
      await frames()
      expect(following(rendered)).toBe(true)
      rendered.line()
      await frames()
      expect(rendered.distance()).toBeLessThan(1)
    })

    it('stays at the end of a log that drops as many lines as it adds', async () => {
      const { distance, line, lines, viewport } = await render()
      for (let index = 0; index < 5; index += 1) {
        lines[index].remove()
        line()
        await frames()
      }
      expect(viewport.scrollTop).toBeGreaterThan(0)
      expect(distance()).toBeLessThan(1)
    })

    it('writes at once under a smooth `scroll-behavior`', async () => {
      const { distance, line } = await render({ style: 'scroll-behavior:smooth' })
      line()
      await frames(2)
      expect(distance()).toBeLessThan(1)
    })

    it('goes to the end when it is shown again', async () => {
      const { distance, root, line } = await render()
      root.style.display = 'none'
      await frames()
      line()
      root.style.display = ''
      await frames()
      expect(distance()).toBeLessThan(1)
    })
  })

  describe('release', () => {
    it('is released by a scroll past the threshold and not within it', async () => {
      const rendered = await render()
      const end = rendered.viewport.scrollTop
      await scrollTo(rendered.viewport, end - 10)
      expect(following(rendered)).toBe(true)
      await scrollTo(rendered.viewport, end - 60)
      expect(following(rendered)).toBe(false)
      const { scrollTop } = rendered.viewport
      rendered.line()
      await frames()
      expect(rendered.viewport.scrollTop).toBe(scrollTop)
      expect(rendered.instance.state.unread).toBe(1)
    })

    it.each([
      { name: 'scrollIntoView', move: (element: HTMLElement) => element.scrollIntoView() },
      {
        name: 'focus',
        move: (element: HTMLElement) => {
          element.tabIndex = 0
          element.focus()
        },
      },
    ])('is released by $name', async ({ move }) => {
      const rendered = await render()
      move(rendered.lines[5].element)
      await frames()
      expect(following(rendered)).toBe(false)
    })

    it('follows again on a scroll back to the end', async () => {
      const rendered = await render()
      const end = rendered.viewport.scrollTop
      await scrollTo(rendered.viewport, 100)
      expect(following(rendered)).toBe(false)
      await scrollTo(rendered.viewport, end)
      expect(following(rendered)).toBe(true)
      rendered.line()
      await frames()
      expect(rendered.distance()).toBeLessThan(1)
    })

    it('goes to the end from JumpToEnd', async () => {
      const rendered = await render()
      await scrollTo(rendered.viewport, 100)
      rendered.button.click()
      await frames()
      expect(following(rendered)).toBe(true)
      expect(rendered.distance()).toBeLessThan(1)
      expect(document.activeElement).toBe(rendered.viewport)
    })

    it('is released past the threshold after a small scroll back', async () => {
      const rendered = await render()
      const end = rendered.viewport.scrollTop
      await scrollTo(rendered.viewport, end - 15)
      await scrollTo(rendered.viewport, end - 14)
      expect(following(rendered)).toBe(true)
      await scrollTo(rendered.viewport, end - 20)
      expect(following(rendered)).toBe(false)
      rendered.line()
      await frames()
      expect(rendered.viewport.scrollTop).toBe(end - 20)
    })

    it.each([
      { name: 'stays where it is when the change is canceled', cancels: true },
      { name: 'goes to the end when it is not', cancels: false },
    ])('scrollToEnd() $name', async ({ cancels }) => {
      const actionsRef = { current: null as { scrollToEnd(): void } | null }
      const onFollowingChange = (next: boolean, details: { cancel(): void }) => {
        if (next && cancels) details.cancel()
      }
      const rendered = await render({
        options: { actionsRef, defaultFollowing: false, onFollowingChange },
      })
      await scrollTo(rendered.viewport, 100)
      actionsRef.current!.scrollToEnd()
      await frames()
      expect(following(rendered)).toBe(!cancels)
      if (cancels) expect(rendered.viewport.scrollTop).toBe(100)
      else expect(rendered.distance()).toBeLessThan(1)
    })

    it('scrollToEnd() catches up while following', async () => {
      const rendered = await render()
      await scrollTo(rendered.viewport, rendered.viewport.scrollTop - 10)
      expect(rendered.distance()).toBeGreaterThan(5)
      expect(following(rendered)).toBe(true)
      rendered.api.scrollToEnd()
      await frames()
      expect(rendered.distance()).toBeLessThan(1)
    })

    it('marks the start', async () => {
      const { viewport } = await render()
      expect(viewport.hasAttribute('data-at-start')).toBe(false)
      await scrollTo(viewport, 0)
      expect(viewport.hasAttribute('data-at-start')).toBe(true)
    })
  })

  describe('pauses', () => {
    it('does not scroll while a pointer is down, and catches up after', async () => {
      const { distance, line, lines, viewport } = await render()
      const { scrollTop } = viewport
      pointer('pointerdown', lines[49].element)
      line()
      await frames()
      expect(viewport.scrollTop).toBe(scrollTop)
      pointer('pointerup', document.body, { buttons: 0 })
      await frames()
      expect(distance()).toBeLessThan(1)
    })

    it('ends when the pointer comes back without its button', async () => {
      const { distance, line, lines } = await render()
      pointer('pointerdown', lines[49].element)
      line()
      await frames()
      expect(distance()).toBeGreaterThan(1)
      pointer('pointermove', document.body, { buttons: 0 })
      await frames()
      expect(distance()).toBeLessThan(1)
    })

    it('keeps the trigger of what a press opens, and follows the next Item', async () => {
      const { distance, line, viewport } = await render()
      const { element } = line('')
      const trigger = document.createElement('button')
      trigger.textContent = 'Details'
      const panel = document.createElement('div')
      panel.style.cssText = 'height:400px;display:none'
      trigger.onclick = () => {
        panel.style.display = 'block'
      }
      element.append(trigger, panel)
      await frames()
      const { top } = trigger.getBoundingClientRect()
      trigger.click()
      await frames()
      expect(trigger.getBoundingClientRect().top).toBe(top)
      await wait(550)
      expect(trigger.getBoundingClientRect().top).toBe(top)
      expect(viewport.hasAttribute('data-following')).toBe(true)
      line()
      await frames()
      expect(distance()).toBeLessThan(1)
    })

    it.each([
      { name: 'a gap of the Content', lines: 50, target: 'content' },
      { name: 'the Content of a log that starts to overflow', lines: 5, target: 'content' },
      { name: 'the padding of the Viewport', lines: 50, target: 'viewport' },
    ] as const)('catches up after a press on $name', async ({ lines, target }) => {
      const rendered = await render({ lines })
      rendered[target].click()
      for (let index = 0; index < 10; index += 1) rendered.line()
      await frames()
      expect(rendered.distance()).toBeGreaterThan(1)
      await wait(550)
      expect(rendered.distance()).toBeLessThan(1)
      expect(following(rendered)).toBe(true)
    })

    it('catches up after a press on a reply that started above the Viewport', async () => {
      const { distance, line, viewport } = await render()
      const { element } = line()
      element.style.height = '400px'
      await frames()
      expect(element.getBoundingClientRect().top).toBeLessThan(viewport.getBoundingClientRect().top)
      element.click()
      element.style.height = '460px'
      await frames()
      expect(distance()).toBeGreaterThan(1)
      await wait(550)
      expect(distance()).toBeLessThan(1)
    })

    it('keeps a trigger that the edge of the Viewport cuts', async () => {
      const { line, viewport } = await render()
      const { element } = line('')
      const trigger = document.createElement('button')
      trigger.style.cssText = 'display:block;height:40px'
      const panel = document.createElement('div')
      panel.style.height = '170px'
      trigger.onclick = () => {
        panel.style.height = '570px'
      }
      element.append(trigger, panel)
      await frames()
      const { top } = trigger.getBoundingClientRect()
      expect(top - viewport.getBoundingClientRect().top).toBeCloseTo(-10, 0)
      trigger.click()
      await wait(550)
      expect(trigger.getBoundingClientRect().top).toBe(top)
    })

    it('holds through the api until it is let go', async () => {
      const { api, distance, line } = await render()
      const release = api.holdFollowing()
      line()
      await frames()
      expect(distance()).toBeGreaterThan(1)
      release()
      expect(distance()).toBeLessThan(1)
    })
  })

  describe.each([{ anchoring: 'auto' }, { anchoring: 'none' }])(
    'the place while released, overflow-anchor $anchoring',
    ({ anchoring }) => {
      const style = `overflow-anchor:${anchoring}`

      it.each([
        { name: 'the start', top: 0 },
        { name: 'the middle', top: 410 },
      ])('keeps the lines in view on a prepend at $name', async ({ top }) => {
        const { line, lines, viewport } = await render({ style })
        await scrollTo(viewport, top)
        const seen = lines[Math.floor(top / 20)].element
        const before = seen.getBoundingClientRect().top
        for (let index = 0; index < 10; index += 1) line(undefined, {}, true)
        await frames()
        expect(Math.abs(seen.getBoundingClientRect().top - before)).toBeLessThan(1)
        expect(viewport.scrollTop).toBeGreaterThan(top)
      })

      it.each([
        { name: 'back by the height of the new lines', to: 300 },
        { name: 'back by less', to: 370 },
        { name: 'on by less', to: 460 },
      ])('keeps a scroll with no event yet on a prepend: $name', async ({ to }) => {
        const { line, lines, viewport } = await render({ style })
        await scrollTo(viewport, 400)
        viewport.scrollTop = to
        const seen = lines[25].element
        const before = seen.getBoundingClientRect().top
        for (let index = 0; index < 5; index += 1) line(undefined, {}, true)
        await frames()
        expect(Math.abs(seen.getBoundingClientRect().top - before)).toBeLessThan(1)
        expect(viewport.scrollTop).toBe(to + 100)
        expect(viewport.style.getPropertyValue('overflow-anchor')).toBe(anchoring)
      })

      it('keeps the lines on a prepend whose layout was read before', async () => {
        const { line, lines, viewport } = await render({ style })
        await scrollTo(viewport, 400)
        const seen = lines[25].element
        const before = seen.getBoundingClientRect().top
        for (let index = 0; index < 5; index += 1) line(undefined, {}, true)
        expect(viewport.scrollHeight).toBeGreaterThan(1050)
        await frames()
        expect(Math.abs(seen.getBoundingClientRect().top - before)).toBeLessThan(1)
      })

      it.each([{ to: 300 }, { to: 370 }, { to: 460 }])(
        'keeps a scroll to $to with no event yet on a prepend whose layout was read before',
        async ({ to }) => {
          const { line, lines, viewport } = await render({ style })
          await scrollTo(viewport, 400)
          viewport.scrollTop = to
          const seen = lines[25].element
          const before = seen.getBoundingClientRect().top
          for (let index = 0; index < 5; index += 1) line(undefined, {}, true)
          expect(viewport.scrollHeight).toBeGreaterThan(1050)
          await frames()
          expect(Math.abs(seen.getBoundingClientRect().top - before)).toBeLessThan(1)
          expect(viewport.scrollTop).toBe(to + 100)
        },
      )

      it('keeps the lines on a prepend whose layout is read before its Items bind', async () => {
        const { content, instance, lines, viewport } = await render({ style })
        await scrollTo(viewport, 400)
        const seen = lines[25].element
        const before = seen.getBoundingClientRect().top
        const added = Array.from({ length: 5 }, () => document.createElement('div'))
        for (const element of added) element.style.height = '20px'
        content.prepend(...added)
        expect(viewport.scrollHeight).toBeGreaterThan(1050)
        added.forEach((element, index) => {
          cleanups.push(bindPart(instance, 'item', element, { key: `older-${index}` }))
        })
        await frames()
        expect(Math.abs(seen.getBoundingClientRect().top - before)).toBeLessThan(1)
      })

      it.each([
        { name: 'the browser may anchor them', to: 430, own: '' },
        { name: 'the Content opts out of anchoring', to: 370, own: 'none' },
      ])('keeps a scroll in the frame a line above grows where $name', async ({ to, own }) => {
        const { content, lines, viewport } = await render({ style })
        content.style.setProperty('overflow-anchor', own)
        await scrollTo(viewport, 400)
        const seen = lines[25].element
        let before = 0
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            viewport.scrollTop = to
            before = seen.getBoundingClientRect().top
            lines[2].element.style.height = '120px'
            resolve()
          })
        })
        await frames()
        expect(Math.abs(seen.getBoundingClientRect().top - before)).toBeLessThan(1)
      })

      it('keeps a scroll made in the frame a new line resizes the Content', async () => {
        const { line, viewport } = await render({ style })
        await scrollTo(viewport, 400)
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            viewport.scrollTop = 300
            line()
            resolve()
          })
        })
        await frames()
        expect(viewport.scrollTop).toBe(300)
      })

      it('keeps a scroll made in the frame a line above grows', async () => {
        const { lines, viewport } = await render({ style })
        await scrollTo(viewport, 400)
        const seen = lines[25].element
        let before = 0
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            viewport.scrollTop = 370
            before = seen.getBoundingClientRect().top
            lines[2].element.style.height = '120px'
            resolve()
          })
        })
        await frames()
        expect(Math.abs(seen.getBoundingClientRect().top - before)).toBeLessThan(1)
      })

      it('follows again on a scroll to the end with no event yet on a prepend', async () => {
        const rendered = await render({ style })
        await scrollTo(rendered.viewport, 400)
        expect(following(rendered)).toBe(false)
        rendered.viewport.scrollTop = rendered.viewport.scrollHeight
        for (let index = 0; index < 5; index += 1) rendered.line(undefined, {}, true)
        await frames()
        expect(rendered.distance()).toBeLessThan(1)
        expect(following(rendered)).toBe(true)
      })

      it('keeps the lines when so many above go that the end comes up', async () => {
        const { lines, viewport } = await render({ style })
        await scrollTo(viewport, 700)
        const seen = lines[38].element
        const before = seen.getBoundingClientRect().top
        for (let index = 0; index < 20; index += 1) lines[index].remove()
        await frames()
        expect(Math.abs(seen.getBoundingClientRect().top - before)).toBeLessThan(1)
      })

      it('keeps them when old lines go as new ones come', async () => {
        const { line, lines, viewport } = await render({ style })
        await scrollTo(viewport, 410)
        const seen = lines[22].element
        const before = seen.getBoundingClientRect().top
        for (let index = 0; index < 4; index += 1) {
          lines[index].remove()
          line()
        }
        await frames()
        expect(Math.abs(seen.getBoundingClientRect().top - before)).toBeLessThan(1)
      })

      it('keeps the others when the first line in view goes', async () => {
        const { lines, viewport } = await render({ style })
        await scrollTo(viewport, 410)
        const seen = lines[23].element
        const before = seen.getBoundingClientRect().top
        for (let index = 5; index < 22; index += 1) lines[index].remove()
        await frames()
        expect(Math.abs(seen.getBoundingClientRect().top - before)).toBeLessThan(1)
      })

      it('gives the scroller its own overflow-anchor back', async () => {
        const { viewport } = await render({ style })
        expect(viewport.style.getPropertyValue('overflow-anchor')).toBe('none')
        await scrollTo(viewport, 410)
        expect(viewport.style.getPropertyValue('overflow-anchor')).toBe(anchoring)
      })
    },
  )

  it('gives an important overflow-anchor back with its priority', async () => {
    const { line, viewport } = await render({ style: 'overflow-anchor:auto !important' })
    const own = () => [
      viewport.style.getPropertyValue('overflow-anchor'),
      viewport.style.getPropertyPriority('overflow-anchor'),
    ]
    expect(own()).toEqual(['none', ''])
    await scrollTo(viewport, 400)
    expect(own()).toEqual(['auto', 'important'])
    line(undefined, {}, true)
    await frames()
    expect(viewport.scrollTop).toBe(420)
    expect(own()).toEqual(['auto', 'important'])
  })

  it('takes the end again when a log is followed in the commit that changes its lines', async () => {
    const { api, distance, line, viewport } = await render({ style: 'overflow-anchor:auto' })
    await scrollTo(viewport, 400)
    line(undefined, {}, true)
    api.scrollToEnd()
    await frames()
    expect(distance()).toBeLessThan(1)
    expect(viewport.style.getPropertyValue('overflow-anchor')).toBe('none')
    await scrollTo(viewport, 400)
    expect(viewport.style.getPropertyValue('overflow-anchor')).toBe('auto')
  })

  it.each([
    { name: 'released', defaultFollowing: false, value: 'auto', writes: 0 },
    { name: 'following', defaultFollowing: true, value: 'none', writes: 1 },
  ])(
    'writes the style of a $name Viewport $writes times as it mounts',
    async ({ defaultFollowing, value, writes }) => {
      const records: MutationRecord[] = []
      const observer = new MutationObserver((added) => records.push(...added))
      const { viewport } = await render({
        options: { defaultFollowing },
        style: 'overflow-anchor:auto',
        before: (element) => observer.observe(element, { attributeFilter: ['style'] }),
      })
      observer.disconnect()
      expect(viewport.style.getPropertyValue('overflow-anchor')).toBe(value)
      expect(records).toHaveLength(writes)
    },
  )

  it('opens at a given element, released', async () => {
    let target: Element | undefined
    const rendered = await render({
      options: { defaultFollowing: false, getInitialElement: () => target! },
      before: (viewport) => {
        target = viewport.firstElementChild!.children[20]
      },
    })
    expect(rendered.viewport.scrollTop).toBe(400)
    expect(following(rendered)).toBe(false)
    rendered.api.scrollToElement(rendered.lines[10].element)
    expect(rendered.viewport.scrollTop).toBe(200)
  })

  describe('with a Virtualizer', () => {
    const renderVirtual = async (
      given: Parameters<typeof renderLog>[2] = {},
      overrides: Record<string, unknown> = {},
      item: Record<string, unknown> = {},
    ) => {
      const rendered = await render({ lines: 0, ...given })
      const { content, viewport, line } = rendered
      const root = document.createElement('div')
      const inner = document.createElement('div')
      inner.style.position = 'relative'
      root.append(inner)
      content.append(root)
      const params = {
        collection: Array.from({ length: 300 }, (_, index) => `m${index}`),
        groupSizes: null,
        layout: 'list',
        orientation: 'vertical',
        columns: 1,
        estimatedItemSize: 30,
        estimatedColumnWidth: 120,
        activeItem: null,
        keepMounted: [],
        setSize: 300,
        itemAria: 'none',
        anchor: 'end',
        scrollElement: viewport,
        direction: 'ltr',
        initialItemCount: 15,
        enabled: true,
        endReachedThreshold: 0,
        startReachedThreshold: 0,
        ...overrides,
      }
      const controller = new virtualizer.VirtualizerController(() => params as never)
      const rows = new Map<string, () => void>()
      const items = new Map<string, ReturnType<typeof line>>()
      const draw = () => {
        const snapshot = controller.getRenderSnapshot()
        inner.style.height = `${snapshot.spacerSize}px`
        const seen = new Set<string>()
        for (const row of snapshot.sections.flatMap((section) => section.rows)) {
          seen.add(row.key)
          if (!rows.has(row.key)) {
            const each = line(`Message ${row.key}`, item)
            items.set(row.key, each)
            each.element.style.cssText =
              'position:absolute;height:20px;line-height:20px;left:0;right:0;overflow:hidden'
            inner.append(each.element)
            controller.measureRef(row.key)(each.element)
            rows.set(row.key, () => {
              controller.measureRef(row.key)(null)
              each.remove()
            })
          }
          const element = controller.handle.getRowElement(row.key) as HTMLElement
          element.style.top = `${controller.getItemMetrics(row.index)!.offset}px`
        }
        for (const [key, drop] of rows) {
          if (seen.has(key)) continue
          drop()
          rows.delete(key)
        }
      }
      const stop = controller.subscribe(draw)
      cleanups.push(() => {
        stop()
        controller.dispose()
      })
      draw()
      controller.mount(root)
      controller.sync()
      await frames(6)
      const add = async (...keys: string[]) => {
        params.collection = [...params.collection, ...keys]
        controller.sync()
        await frames(6)
      }
      return { ...rendered, add, params, controller, rows, items }
    }

    it('follows appends and a shrinking Viewport', async () => {
      const rendered = await renderVirtual()
      expect(rendered.viewport.scrollTop).toBeGreaterThan(1000)
      expect(rendered.distance()).toBeLessThan(1)
      await rendered.add('a', 'b')
      expect(rendered.distance()).toBeLessThan(1)
      expect(rendered.rows.has('b')).toBe(true)
      rendered.viewport.style.height = '90px'
      await frames(6)
      expect(rendered.distance()).toBeLessThan(1)
      expect(following(rendered)).toBe(true)
    })

    it('follows from within `endThreshold` of the end', async () => {
      const rendered = await renderVirtual()
      await scrollTo(rendered.viewport, rendered.viewport.scrollTop - 10)
      expect(rendered.distance()).toBeGreaterThan(5)
      await rendered.add('a')
      expect(rendered.distance()).toBeLessThan(1)
    })

    it('counts what arrives while released, and jumps to the end', async () => {
      const rendered = await renderVirtual()
      await scrollTo(rendered.viewport, 2000)
      const { scrollTop } = rendered.viewport
      await rendered.add('a', 'b')
      expect(rendered.viewport.scrollTop).toBe(scrollTop)
      expect(rendered.instance.state.unread).toBe(2)
      rendered.button.click()
      await frames(6)
      expect(rendered.distance()).toBeLessThan(1)
      expect(rendered.instance.state.unread).toBe(0)
    })

    it('does not count or say the rows a scroll mounts', async () => {
      const rendered = await renderVirtual({ options: { announceDelay: 0 } })
      await scrollTo(rendered.viewport, 2000)
      await frames()
      expect(rendered.instance.state.unread).toBe(0)
      expect(rendered.said()).toEqual([])
    })

    it('says a mounted row by its text and one that is not by the count', async () => {
      const rendered = await renderVirtual({ options: { announceDelay: 0 } })
      await rendered.add('a')
      expect(rendered.said()).toEqual(['Message a'])
      await scrollTo(rendered.viewport, 2000)
      await rendered.add('b')
      expect(rendered.said()).toEqual(['1 new message'])
    })

    it.each([
      { announce: 'text', expected: ['Message a'] },
      { announce: 'count', expected: ['1 new message'] },
    ])('says a row that is done before the batch once with $announce', async (row) => {
      const rendered = await renderVirtual(
        { options: { announce: row.announce, announceDelay: 300 } },
        {},
        { pending: true },
      )
      await rendered.add('a')
      expect(rendered.said()).toEqual([])
      rendered.items.get('a')!.update({ pending: false })
      await wait(350)
      expect(rendered.said()).toEqual(row.expected)
    })

    it('leaves a row retracted before its window ends out of the count and the Status', async () => {
      const rendered = await renderVirtual({
        options: { announceDelay: 1000, defaultFollowing: false },
      })
      await rendered.add('c', 'd')
      expect(rendered.instance.state.unread).toBe(2)
      expect(rendered.rows.has('d')).toBe(true)
      rendered.params.collection = rendered.params.collection.filter((key) => key !== 'c')
      rendered.controller.sync()
      await frames(6)
      expect(rendered.said()).toEqual([])
      expect(rendered.instance.state.unread).toBe(1)
      await wait(1000)
      expect(rendered.said()).toEqual(['Message d'])
    })

    it('leaves out a row that was done and then retracted before its window ends', async () => {
      const rendered = await renderVirtual(
        { options: { announceDelay: 300 } },
        {},
        { pending: true },
      )
      await rendered.add('c', 'd')
      await wait(350)
      rendered.items.get('c')!.update({ pending: false })
      rendered.items.get('d')!.update({ pending: false })
      rendered.params.collection = rendered.params.collection.filter((key) => key !== 'c')
      rendered.controller.sync()
      await wait(350)
      expect(rendered.said()).toEqual(['Message d'])
    })

    it('leaves out a first row that was done and then retracted before its window ends', async () => {
      const rendered = await renderVirtual(
        { options: { announceDelay: 300 } },
        {},
        { pending: true },
      )
      rendered.items.get('m298')!.update({ pending: false })
      rendered.items.get('m299')!.update({ pending: false })
      rendered.params.collection = rendered.params.collection.filter((key) => key !== 'm299')
      rendered.controller.sync()
      await wait(350)
      expect(rendered.said()).toEqual(['Message m298'])
    })

    it.each([{ pending: false }, { pending: true }])(
      'keeps a row with a new key in the count and says it once, pending: $pending',
      async ({ pending }) => {
        const rendered = await renderVirtual(
          { options: { announceDelay: 1000, defaultFollowing: false } },
          {},
          { pending },
        )
        await rendered.add('a', 'tmp', 'c')
        expect(rendered.instance.state.unread).toBe(3)
        if (pending) await wait(1000)
        expect(rendered.said()).toEqual([])
        rendered.params.collection = rendered.params.collection.map((key) =>
          key === 'tmp' ? 'real' : key,
        )
        rendered.controller.sync()
        await frames(6)
        expect(rendered.instance.state.unread).toBe(3)
        rendered.items.get('real')!.update({ pending: false })
        await wait(1000)
        expect(rendered.said()).toEqual(
          pending ? ['Message real'] : ['Message a', 'Message real', 'Message c'],
        )
      },
    )

    it.each([
      { name: 'stays where it is when the change is canceled', cancels: true },
      { name: 'goes to the end when it is not', cancels: false },
    ])('scrollToEnd() $name', async ({ cancels }) => {
      const onFollowingChange = (next: boolean, details: { cancel(): void }) => {
        if (next && cancels) details.cancel()
      }
      const rendered = await renderVirtual({
        options: { defaultFollowing: false, onFollowingChange },
      })
      await scrollTo(rendered.viewport, 2000)
      const { scrollTop } = rendered.viewport
      rendered.api.scrollToEnd()
      await frames(6)
      expect(following(rendered)).toBe(!cancels)
      if (cancels) expect(rendered.viewport.scrollTop).toBe(scrollTop)
      else expect(rendered.distance()).toBeLessThan(1)
    })

    it('holds the Virtualizer too while a pointer is down', async () => {
      const rendered = await renderVirtual()
      const { scrollTop } = rendered.viewport
      pointer('pointerdown', rendered.content)
      await rendered.add('a')
      expect(rendered.viewport.scrollTop).toBe(scrollTop)
      pointer('pointerup', document.body, { buttons: 0 })
      await frames()
      expect(rendered.distance()).toBeLessThan(1)
    })

    it('warns when it does not stay at the end', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await renderVirtual({}, { anchor: 'start' })
      await wait(20)
      expect(warn.mock.calls.flat().join(' ')).toContain('anchor="end"')
    })
  })

  describe('getLogPrehydrationScript', () => {
    const run = (
      options?: Parameters<typeof getLogPrehydrationScript>[0],
      state = 'data-following',
    ) => {
      const holder = document.createElement('div')
      holder.innerHTML =
        `<div ${state} style="height:100px;overflow:auto;scroll-behavior:smooth">` +
        '<div style="height:300px"></div><div id="mark" style="height:500px"></div></div>'
      document.body.append(holder)
      const script = document.createElement('script')
      script.textContent = getLogPrehydrationScript(options)
      holder.append(script)
      return holder.firstElementChild!.scrollTop
    }

    it('scrolls the element before it to its end at once', () => {
      expect(run()).toBe(700)
    })

    it('scrolls to the element with `targetId`, or the end without it', () => {
      expect(run({ targetId: 'mark' })).toBe(300)
      document.body.innerHTML = ''
      expect(run({ targetId: 'none' })).toBe(700)
    })

    it('leaves a log that is not following where it is, unless it opens at an element', () => {
      expect(run(undefined, '')).toBe(0)
      document.body.innerHTML = ''
      expect(run({ targetId: 'none' }, '')).toBe(0)
      document.body.innerHTML = ''
      expect(run({ targetId: 'mark' }, '')).toBe(300)
    })
  })

  describe('FollowController with an element target', () => {
    const setup = async (overrides: Partial<FollowParams> = {}) => {
      const viewport = document.createElement('div')
      viewport.style.cssText = 'height:200px;overflow:auto;scroll-padding-top:40px'
      viewport.innerHTML = '<div style="height:50px"></div>'.repeat(40)
      document.body.append(viewport)
      let current = viewport.children[0]
      let isFollowing = true
      const onFollowingChange = vi.fn((next: boolean) => {
        isFollowing = next
      })
      const follow = new FollowController(() => ({
        target: () => current,
        threshold: 0,
        reattach: false,
        isFollowing: () => isFollowing,
        onFollowingChange,
        ...overrides,
      }))
      cleanups.push(() => follow.dispose())
      follow.setViewport(viewport)
      await frames()
      const show = async (index: number) => {
        current = viewport.children[index]
        follow.update()
        await frames()
      }
      return { viewport, show, onFollowingChange }
    }

    it('scrolls only when the element is not fully in view, under the scroll padding', async () => {
      const { viewport, show } = await setup()
      await show(2)
      expect(viewport.scrollTop).toBe(0)
      await show(10)
      expect(viewport.scrollTop).toBe(460)
    })

    it('is released by a scroll and not followed again at the element', async () => {
      const { viewport, show, onFollowingChange } = await setup()
      await show(10)
      await scrollTo(viewport, 600)
      expect(onFollowingChange.mock.calls.map(([next]) => next)).toEqual([false])
      await scrollTo(viewport, 460)
      expect(onFollowingChange).toHaveBeenCalledTimes(1)
      await show(20)
      expect(viewport.scrollTop).toBe(460)
    })
  })
})
