// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { renderLog } from '../log-fixture'

const isJSDOM = /jsdom/.test(navigator.userAgent)

const microtasks = async () => {
  for (let index = 0; index < 5; index += 1) await Promise.resolve()
}

describe.skipIf(!isJSDOM)('logPrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let log: typeof import('../../src/log')
  let unmount: (() => void) | undefined
  beforeAll(async () => {
    k = await loadKernel()
    log = await import('../../src/log')
  })
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    unmount?.()
    unmount = undefined
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
  const render = async (given: Parameters<typeof renderLog>[2] = {}) => {
    const rendered = renderLog(k, log.logPrimitive, given)
    unmount = rendered.unmount
    await microtasks()
    return rendered
  }
  const announced = async (delay = 1000) => {
    await microtasks()
    vi.advanceTimersByTime(delay)
  }

  describe('attributes', () => {
    it('writes the role, the tab stop and the state', async () => {
      const { viewport, root, region } = await render({ lines: 2 })
      expect(viewport.getAttribute('role')).toBe('log')
      expect(viewport.getAttribute('aria-live')).toBe('off')
      expect(viewport.getAttribute('tabindex')).toBe('0')
      expect(viewport.hasAttribute('data-following')).toBe(true)
      expect(root.hasAttribute('data-following')).toBe(true)
      expect(root.hasAttribute('data-unread')).toBe(false)
      expect(region!.getAttribute('aria-live')).toBe('polite')
      expect(region!.hasAttribute('role')).toBe(false)
      expect(region!.hasAttribute('aria-atomic')).toBe(false)
    })

    it('leaves the live role to the browser with `native`', async () => {
      const { viewport } = await render({ options: { announce: 'native' } })
      expect(viewport.hasAttribute('aria-live')).toBe(false)
    })

    it('marks a pending Item busy', () => {
      const instance = k.kernel.createInstance(log.logPrimitive, {
        host: k.testHost.host(),
        options: {},
      })
      const busy = instance.part('item', { key: 'a', pending: true }).evaluate({ pending: true })
      expect(busy.attrs['aria-busy']).toBe('true')
      expect(busy.attrs['data-pending']).toBe('')
      const done = instance.part('item', { key: 'b' }).evaluate({ pending: false })
      expect(done.attrs['aria-busy']).toBe(undefined)
    })
  })

  describe('announcements', () => {
    it('says nothing of the first Items', async () => {
      const { said } = await render({ lines: 2 })
      await announced()
      expect(said()).toEqual([])
    })

    it('says the Items of one window together, one element each', async () => {
      const { said, line } = await render({ lines: 2 })
      line('One')
      await microtasks()
      vi.advanceTimersByTime(600)
      line('Two')
      await microtasks()
      vi.advanceTimersByTime(399)
      expect(said()).toEqual([])
      vi.advanceTimersByTime(1)
      expect(said()).toEqual(['One', 'Two'])
    })

    it('says the first Items of an empty log', async () => {
      const { said, line } = await render()
      line('Hello')
      await announced()
      expect(said()).toEqual(['Hello'])
    })

    it('says the count above `announceLimit`', async () => {
      const { said, line } = await render({ lines: 1, options: { announceLimit: 1 } })
      line('One')
      line('Two')
      await announced()
      expect(said()).toEqual(['2 new messages'])
    })

    it('empties the region after a while', async () => {
      const { said, line } = await render({ lines: 1 })
      line('One')
      await announced()
      vi.advanceTimersByTime(6999)
      expect(said()).toEqual(['One'])
      vi.advanceTimersByTime(1)
      expect(said()).toEqual([])
    })

    it('says a pending Item once, when it is done', async () => {
      const { said, line } = await render({ lines: 1 })
      const reply = line('Hel', { pending: true })
      await announced()
      expect(said()).toEqual([])
      reply.element.textContent = 'Hello'
      reply.update({ pending: false })
      await announced()
      expect(said()).toEqual(['Hello'])
      vi.advanceTimersByTime(7000)
      reply.update({ pending: false, title: 'x' })
      await announced()
      expect(said()).toEqual([])
    })

    it.each([
      { name: 'an Item with `announce={false}`', options: {}, props: { announce: false } },
      { name: '`announce="off"`', options: { announce: 'off' }, props: {} },
      { name: '`announce="native"`', options: { announce: 'native' }, props: {} },
    ])('is silent for $name', async ({ options, props }) => {
      const { said, line } = await render({ lines: 1, options })
      line('One', props)
      await announced()
      expect(said()).toEqual([])
    })

    it('is silent for an Item taken off the end before its window ends', async () => {
      const { said, line } = await render({ lines: 1 })
      line('Kept')
      const retracted = line('Typo')
      await microtasks()
      vi.advanceTimersByTime(500)
      retracted.remove()
      line('New')
      await microtasks()
      vi.advanceTimersByTime(500)
      expect(said()).toEqual(['Kept', 'New'])
    })

    it('is silent for an Item retracted while a newer one stays', async () => {
      const { said, line } = await render({ lines: 2 })
      const retracted = line('Typo')
      line('Kept')
      await microtasks()
      vi.advanceTimersByTime(500)
      retracted.remove()
      await microtasks()
      vi.advanceTimersByTime(500)
      expect(said()).toEqual(['Kept'])
    })

    it('is silent for older Items', async () => {
      const { said, line } = await render({ lines: 2 })
      line('Older', {}, true)
      await announced()
      expect(said()).toEqual([])
    })

    it('is silent for the Items that fill a cleared log', async () => {
      const { said, line, lines } = await render({ lines: 2 })
      for (const each of lines) each.remove()
      await microtasks()
      line('Another')
      await announced()
      expect(said()).toEqual([])
      line('New')
      await announced()
      expect(said()).toEqual(['New'])
    })

    it('is silent and follows when no known Item is left', async () => {
      const { said, line, lines, instance } = await render({
        lines: 2,
        options: { defaultFollowing: false },
      })
      for (const each of lines) each.remove()
      line('Another')
      line('Conversation')
      await announced()
      expect(said()).toEqual([])
      expect(instance.state.following).toBe(true)
    })

    it('is silent for the commit `resync` covers, and speaks after it', async () => {
      const { said, line, api, instance } = await render({
        lines: 2,
        options: { defaultFollowing: false },
      })
      line('Other branch')
      api.resync()
      await announced()
      expect(said()).toEqual([])
      expect(instance.state.unread).toBe(0)
      line('New')
      await announced()
      expect(said()).toEqual(['New'])
    })

    it('takes the text from `getItemText`', async () => {
      const getItemText = (item: Element) => `Ada: ${item.textContent}`
      const { said, line } = await render({ lines: 1, options: { getItemText } })
      line('Hi')
      await announced()
      expect(said()).toEqual(['Ada: Hi'])
    })

    it('writes a message of a composing component', async () => {
      const { said, api, instance } = await render()
      api.announce('Response 2 of 3')
      expect(said()).toEqual(['Response 2 of 3'])
      instance.update({ announce: 'off' } as never)
      api.announce('Silent')
      expect(said()).toEqual(['Response 2 of 3'])
    })
  })

  describe('getLogItemText', () => {
    it('reads what is rendered and leaves out what is marked', () => {
      const item = document.createElement('div')
      item.innerHTML =
        '<p>Hel<b>lo</b></p><p>there</p><img alt="A cat"><span hidden>no</span>' +
        '<i aria-hidden="true">no</i><div data-log-ignore>thinking</div>' +
        '<span style="display:none">no</span><style>no</style>'
      document.body.append(item)
      expect(log.getLogItemText(item)).toBe('Hello there A cat')
    })
  })

  describe('unread', () => {
    it('counts the Items that arrive while released, and not older ones', async () => {
      const { instance, line, lines, root, button } = await render({
        lines: 3,
        options: { defaultFollowing: false },
      })
      line()
      const last = line()
      line('Older', {}, true)
      await microtasks()
      expect(instance.state.unread).toBe(2)
      expect(root.hasAttribute('data-unread')).toBe(true)
      expect(button.getAttribute('data-count')).toBe('2')
      expect(log.logJumpLabel(instance.state, instance.options)).toBe('2 new')
      lines[0].remove()
      await microtasks()
      expect(instance.state.unread).toBe(2)
      last.remove()
      await microtasks()
      expect(instance.state.unread).toBe(1)
    })

    it('takes off an Item retracted while a newer one stays, and none that was read', async () => {
      const { instance, line, lines } = await render({
        lines: 3,
        options: { defaultFollowing: false },
      })
      const retracted = line()
      line()
      await microtasks()
      expect(instance.state.unread).toBe(2)
      lines[1].remove()
      await microtasks()
      expect(instance.state.unread).toBe(2)
      retracted.remove()
      await microtasks()
      expect(instance.state.unread).toBe(1)
    })

    it('counts nothing in a log that is cleared after unread Items were trimmed', async () => {
      const { instance, line, lines } = await render({
        lines: 1,
        options: { defaultFollowing: false },
      })
      const added = [line(), line(), line()]
      await microtasks()
      lines[0].remove()
      added[0].remove()
      await microtasks()
      expect(instance.state.unread).toBe(3)
      added[1].remove()
      added[2].remove()
      await microtasks()
      expect(instance.state.unread).toBe(0)
    })

    it('counts nothing while following', async () => {
      const { instance, line } = await render({ lines: 1 })
      line()
      await microtasks()
      expect(instance.state.unread).toBe(0)
    })
  })

  describe('an Item that takes the place of another', () => {
    const open = async (props: Record<string, unknown> = {}, lines = 2) => {
      const rendered = await render({ lines, options: { defaultFollowing: false } })
      const optimistic = rendered.line('Hi', props)
      const reply = rendered.line('Reply')
      await microtasks()
      const replace = async (next: Record<string, unknown> = {}) => {
        optimistic.remove()
        const real = rendered.line('Hi there', next)
        rendered.content.insertBefore(real.element, reply.element)
        await microtasks()
        return real
      }
      return { ...rendered, replace }
    }

    it.each([{ lines: 2 }, { lines: 0 }])(
      'stays counted and is said once in its place, after $lines Items',
      async ({ lines }) => {
        const { instance, said, replace } = await open({}, lines)
        expect(instance.state.unread).toBe(2)
        vi.advanceTimersByTime(500)
        await replace()
        expect(instance.state.unread).toBe(2)
        vi.advanceTimersByTime(500)
        expect(said()).toEqual(['Hi there', 'Reply'])
      },
    )

    it('is not said again when the other was', async () => {
      const { instance, said, replace } = await open()
      await announced()
      expect(said()).toEqual(['Hi', 'Reply'])
      vi.advanceTimersByTime(7000)
      const real = await replace()
      await announced()
      expect(said()).toEqual([])
      expect(instance.state.unread).toBe(2)
      real.remove()
      await microtasks()
      expect(instance.state.unread).toBe(1)
    })

    it.each([{ pending: false }, { pending: true }])(
      'is said when it is done where the other was pending, pending: $pending',
      async ({ pending }) => {
        const { said, replace } = await open({ pending: true })
        await announced()
        expect(said()).toEqual(['Reply'])
        vi.advanceTimersByTime(7000)
        const real = await replace({ pending })
        if (pending) {
          await announced()
          expect(said()).toEqual([])
          real.update({ pending: false })
        }
        await announced()
        expect(said()).toEqual(['Hi there'])
      },
    )
  })

  it('keeps the count when the oldest go behind a pinned first Item', async () => {
    const { instance, line } = await render({ lines: 1, options: { defaultFollowing: false } })
    const oldest = line()
    line()
    await microtasks()
    expect(instance.state.unread).toBe(2)
    oldest.remove()
    line()
    await microtasks()
    expect(instance.state.unread).toBe(3)
  })

  it('counts and says nothing for an Item moved to the end', async () => {
    const { instance, lines, line, said } = await render({
      lines: 3,
      options: { defaultFollowing: false },
    })
    lines[0].move()
    await announced()
    expect(instance.state.unread).toBe(0)
    expect(said()).toEqual([])
    line('New')
    await announced()
    expect(instance.state.unread).toBe(1)
    expect(said()).toEqual(['New'])
  })

  it('holds an Item once after it was bound again', async () => {
    const { instance, line } = await render({
      lines: 2,
      options: { defaultFollowing: false },
    })
    line()
    const last = line()
    last.move()
    await microtasks()
    expect(instance.state.unread).toBe(2)
    last.move()
    await microtasks()
    last.remove()
    await microtasks()
    expect(instance.state.unread).toBe(1)
  })

  it('keeps its Items and Status when the instance is destroyed and kept again', async () => {
    const { instance, line, said } = await render({
      lines: 2,
      options: { defaultFollowing: false },
    })
    instance.keep()
    instance.destroy()
    instance.keep()
    line('New')
    await announced()
    expect(instance.state.unread).toBe(1)
    expect(said()).toEqual(['New'])
  })

  describe('JumpToEnd', () => {
    it('is there only while released, and follows with focus on the Viewport', async () => {
      const onFollowingChange = vi.fn()
      const { button, viewport, instance, line } = await render({
        lines: 1,
        options: { defaultFollowing: false, onFollowingChange },
      })
      line()
      await microtasks()
      expect(button.isConnected).toBe(true)
      button.focus()
      expect(document.activeElement).toBe(button)
      button.click()
      expect(onFollowingChange).toHaveBeenCalledTimes(1)
      expect(onFollowingChange.mock.calls[0][0]).toBe(true)
      expect(onFollowingChange.mock.calls[0][1].reason).toBe('trigger-press')
      expect(onFollowingChange.mock.calls[0][1].trigger).toBe(button)
      expect(document.activeElement).toBe(viewport)
      expect(instance.state.unread).toBe(0)
      expect(button.isConnected).toBe(false)
    })

    it('leaves focus and the state when the change is canceled', async () => {
      const { button, instance } = await render({
        options: {
          defaultFollowing: false,
          onFollowingChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
        },
      })
      button.focus()
      button.click()
      expect(instance.state.following).toBe(false)
      expect(document.activeElement).toBe(button)
    })

    it('moves focus once a controlled `following` answers', async () => {
      const { button, instance, viewport } = await render({ options: { following: false } })
      button.click()
      expect(document.activeElement).not.toBe(viewport)
      instance.update({ following: true } as never)
      expect(document.activeElement).toBe(viewport)
    })

    it('is inert while following with `keepMounted`', async () => {
      const { button, instance } = await render({
        options: { following: true },
        jump: { keepMounted: true },
      })
      expect(button.isConnected).toBe(true)
      expect(button.hasAttribute('inert')).toBe(true)
      instance.update({ following: false } as never)
      expect(button.hasAttribute('inert')).toBe(false)
    })
  })

  it('gives `scrollToEnd` through `actionsRef`', async () => {
    const actionsRef = { current: null as { scrollToEnd(): void } | null }
    const onFollowingChange = vi.fn()
    const rendered = await render({
      options: { actionsRef, defaultFollowing: false, onFollowingChange },
    })
    actionsRef.current!.scrollToEnd()
    expect(onFollowingChange.mock.calls[0][1].reason).toBe('imperative-action')
    expect(rendered.instance.state.following).toBe(true)
    rendered.unmount()
    unmount = undefined
    expect(actionsRef.current).toBe(null)
  })

  describe('warnings', () => {
    const warnings = () =>
      vi
        .mocked(console.warn)
        .mock.calls.map((call) => String(call[0]))
        .join('\n')

    it('asks for a name', async () => {
      const { viewport } = await render({
        before: (element) => element.removeAttribute('aria-label'),
      })
      expect(viewport.hasAttribute('aria-label')).toBe(false)
      vi.advanceTimersByTime(0)
      expect(warnings()).toContain('no accessible name')
    })

    it('asks for a Status when there is something to say', async () => {
      const { line } = await render({ lines: 1, status: false })
      expect(warnings()).not.toContain('Log.Status')
      line('One')
      await announced()
      expect(warnings()).toContain('Log.Status')
    })
  })
})

describe.skipIf(!isJSDOM)('getLogPrehydrationScript', () => {
  it('escapes the id, so it cannot close the script', async () => {
    const { getLogPrehydrationScript } = await import('../../src/log-prehydration')
    const script = getLogPrehydrationScript({ targetId: '</script>' })
    expect(script).not.toContain('</script>')
    expect(() => new Function(script)).not.toThrow()
  })
})
