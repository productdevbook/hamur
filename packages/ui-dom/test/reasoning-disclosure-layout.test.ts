import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { renderReasoningDisclosure } from './reasoning-disclosure-fixture'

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

const LINES = '<div style="height:400px"></div>'

describe.skipIf(typeof document === 'undefined')('ReasoningDisclosure in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/reasoning-disclosure')
  let log: typeof import('../src/log')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/reasoning-disclosure')
    log = await import('../src/log')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    document.getSelection()?.removeAllRanges()
  })

  const render = async (
    options: Record<string, unknown> = {},
    given: Parameters<typeof renderReasoningDisclosure>[2] = {},
  ) => {
    const rendered = renderReasoningDisclosure(k, module, {
      content: LINES,
      viewportStyle: 'height:100px;width:200px;overflow:auto',
      ...given,
      options: { closeDelay: 150, ...options },
    })
    cleanups.push(rendered.unmount)
    await frames()
    return rendered
  }
  type Rendered = Awaited<ReturnType<typeof render>>
  const grow = async ({ viewport }: Rendered, height = 300) => {
    const line = document.createElement('div')
    line.style.height = `${height}px`
    viewport.append(line)
    await frames()
    return line
  }

  describe('while running', () => {
    it('opens at the end and follows new and growing content', async () => {
      const rendered = await render({ status: 'running' })
      expect(rendered.viewport.scrollTop).toBeGreaterThan(0)
      expect(rendered.distance()).toBeLessThan(1)
      expect(rendered.viewport.hasAttribute('data-following')).toBe(true)
      const line = await grow(rendered)
      expect(rendered.distance()).toBeLessThan(1)
      line.style.height = '900px'
      await frames()
      expect(rendered.distance()).toBeLessThan(1)
    })

    it.each([
      { name: 'an inline child', content: '<span>Start</span>' },
      { name: 'the Viewport itself', content: 'Start' },
    ])('follows text that streams into $name', async ({ content }) => {
      const rendered = await render({ status: 'running' }, { content })
      const text = (rendered.viewport.querySelector('span') ?? rendered.viewport).firstChild as Text
      expect(rendered.viewport.scrollHeight).toBeLessThanOrEqual(100)
      text.appendData(' and more words'.repeat(100))
      await frames()
      expect(rendered.viewport.scrollTop).toBeGreaterThan(0)
      expect(rendered.distance()).toBeLessThan(1)
    })

    it('opens at the end again after the reader closed it', async () => {
      const rendered = await render({ status: 'running' }, { panel: { keepMounted: true } })
      await scrollTo(rendered.viewport, 50)
      expect(rendered.viewport.hasAttribute('data-following')).toBe(false)
      rendered.trigger.click()
      await frames()
      expect(rendered.panel.hidden).toBe(true)
      rendered.trigger.click()
      await frames()
      expect(rendered.distance()).toBeLessThan(1)
      expect(rendered.viewport.hasAttribute('data-following')).toBe(true)
    })

    it('is released by a scroll back, and follows again at the end', async () => {
      const rendered = await render({ status: 'running' })
      await scrollTo(rendered.viewport, 100)
      await grow(rendered)
      expect(rendered.viewport.scrollTop).toBe(100)
      await scrollTo(rendered.viewport, rendered.viewport.scrollHeight)
      await grow(rendered)
      expect(rendered.distance()).toBeLessThan(1)
    })

    it('takes `endThreshold`', async () => {
      const rendered = await render({ status: 'running' }, { viewport: { endThreshold: 80 } })
      const end = rendered.viewport.scrollTop
      await scrollTo(rendered.viewport, end - 60)
      expect(rendered.viewport.hasAttribute('data-following')).toBe(true)
      await scrollTo(rendered.viewport, end - 100)
      expect(rendered.viewport.hasAttribute('data-following')).toBe(false)
    })
  })

  describe('at the end of a run', () => {
    it('shows the last output, and follows nothing after it', async () => {
      const rendered = await render({ status: 'running', closeWhenDone: false })
      rendered.update({ status: 'done' })
      await grow(rendered)
      expect(rendered.distance()).toBeLessThan(1)
      expect(rendered.viewport.hasAttribute('data-following')).toBe(false)
      const { scrollTop } = rendered.viewport
      await grow(rendered)
      expect(rendered.viewport.scrollTop).toBe(scrollTop)
    })

    it.each([
      { name: 'stays open after a scroll back in the run', when: 'running', top: 50, open: true },
      { name: 'stays open after a scroll back in the delay', when: 'done', top: 50, open: true },
      { name: 'closes after no scroll', when: 'none', top: 0, open: false },
    ])('$name', async ({ when, top, open }) => {
      const rendered = await render({ status: 'running', closeDelay: 400 })
      if (when === 'running') await scrollTo(rendered.viewport, top)
      rendered.update({ status: 'done' })
      await frames()
      if (when === 'done') await scrollTo(rendered.viewport, top)
      await wait(500)
      await frames()
      expect(rendered.isOpen()).toBe(open)
    })

    it.each([
      { name: 'a scroll whose event has not come', unread: true },
      { name: 'a scroll read with new output before its event', unread: false },
    ])('stays open after $name', async ({ unread }) => {
      const rendered = await render({ status: 'running', closeDelay: 400 })
      rendered.update({ status: 'done' })
      await frames()
      expect(rendered.distance()).toBeLessThan(1)
      if (unread) {
        const hold = (event: Event) => event.stopImmediatePropagation()
        window.addEventListener('scroll', hold, true)
        cleanups.push(() => window.removeEventListener('scroll', hold, true))
      } else {
        rendered.viewport.append(document.createElement('br'))
      }
      rendered.viewport.scrollTop = 50
      await wait(500)
      await frames()
      expect(rendered.isOpen()).toBe(true)
    })

    it.each([
      { name: 'with the run', early: false },
      { name: 'before the run', early: true },
    ])('follows another run from the end, for output that comes $name', async ({ early }) => {
      const rendered = await render({ status: 'running', closeWhenDone: false })
      rendered.update({ status: 'done' })
      await frames()
      const growing = grow(rendered)
      if (early) await growing
      rendered.update({ status: 'running' })
      await growing
      expect(rendered.distance()).toBeLessThan(1)
      expect(rendered.viewport.hasAttribute('data-following')).toBe(true)
    })

    it('does not start with a reader who is up in the finished text', async () => {
      const rendered = await render({ defaultOpen: true })
      expect(rendered.viewport.scrollTop).toBe(0)
      rendered.update({ status: 'running' })
      await grow(rendered)
      expect(rendered.viewport.scrollTop).toBe(0)
    })
  })

  it.each([{ keepMounted: false }, { keepMounted: true }])(
    'opens a finished block at its start (keepMounted: $keepMounted)',
    async ({ keepMounted }) => {
      const rendered = await render({}, { panel: { keepMounted } })
      rendered.trigger.click()
      await frames()
      expect(rendered.viewport.scrollTop).toBe(0)
      expect(rendered.viewport.hasAttribute('data-at-start')).toBe(true)
      await scrollTo(rendered.viewport, 200)
      expect(rendered.viewport.hasAttribute('data-at-start')).toBe(false)
      rendered.trigger.click()
      await frames()
      rendered.trigger.click()
      await frames()
      expect(rendered.viewport.scrollTop).toBe(0)
    },
  )

  describe('rendered open by a server', () => {
    const link = '<a href="#a">source</a>' + LINES
    it.each([
      {
        name: 'scrolled',
        before: (viewport: HTMLElement) => void (viewport.scrollTop = 100),
        top: 100,
      },
      {
        name: 'focused a link of',
        before: (viewport: HTMLElement) =>
          viewport.querySelector('a')!.focus({ preventScroll: true }),
        top: 0,
      },
      {
        name: 'selected text of',
        before: (viewport: HTMLElement) =>
          document.getSelection()!.selectAllChildren(viewport.querySelector('a')!),
        top: 0,
      },
    ])('stays with a reader who $name the output before it is attached', async (given) => {
      const rendered = await render({ status: 'running' }, { content: link, before: given.before })
      await grow(rendered)
      expect(rendered.viewport.scrollTop).toBe(given.top)
      expect(rendered.viewport.hasAttribute('data-following')).toBe(false)
      document.getSelection()!.removeAllRanges()
      rendered.link.blur()
      rendered.update({ status: 'done' })
      await wait(250)
      await frames()
      expect(rendered.isOpen()).toBe(true)
    })

    it('goes to the end and closes for a reader who did nothing', async () => {
      const rendered = await render({ status: 'running' }, { content: link, before() {} })
      expect(rendered.viewport.scrollTop).toBeGreaterThan(0)
      expect(rendered.distance()).toBeLessThan(1)
      rendered.update({ status: 'done' })
      await wait(250)
      await frames()
      expect(rendered.isOpen()).toBe(false)
    })
  })

  describe('the tab stop of the Viewport', () => {
    const stop = ({ viewport }: Rendered) => [
      viewport.getAttribute('role'),
      viewport.getAttribute('tabindex'),
      viewport.getAttribute('aria-labelledby'),
    ]

    it('is there, with a role and a name, only while it overflows', async () => {
      const rendered = await render({ status: 'running' }, { content: '<p>Short</p>' })
      expect(stop(rendered)).toEqual([null, null, null])
      const line = await grow(rendered)
      expect(stop(rendered)).toEqual(['group', '0', 'trigger-id'])
      line.remove()
      await frames()
      expect(stop(rendered)).toEqual([null, null, null])
    })

    it('stays while it has focus', async () => {
      const rendered = await render({ status: 'running' }, { content: '<p>Short</p>' })
      const line = await grow(rendered)
      rendered.viewport.focus()
      line.remove()
      await frames()
      expect(document.activeElement).toBe(rendered.viewport)
      rendered.trigger.focus()
      await frames()
      expect(stop(rendered)).toEqual([null, null, null])
    })
  })

  it('leaves the trace out of the text a log announces', async () => {
    const item = document.createElement('div')
    document.body.append(item)
    const rendered = await render(
      { status: 'running' },
      { container: item, status: false, content: '<p>Secret trace</p>' },
    )
    item.append('The answer')
    expect(rendered.panel.textContent).toBe('Secret trace')
    const text = log.getLogItemText(item)
    expect(text).toContain('The answer')
    expect(text).not.toContain('Secret')
  })
})
