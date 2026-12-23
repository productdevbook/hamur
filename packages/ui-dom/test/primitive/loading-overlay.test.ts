// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { CONTENT, renderLoadingOverlay } from '../loading-overlay-fixture'

const PARTS = { overlay: 'Saving <button>Cancel</button>' }

describe('loadingOverlayPrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../../src/loading-overlay')
  let bindPart: typeof import('../../src/primitive').bindPart
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../../src/loading-overlay')
    bindPart = (await import('../../src/primitive')).bindPart
  })

  const unmounts: (() => void)[] = []
  let warnings: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    vi.useFakeTimers()
    warnings = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const render = (
    options: Record<string, unknown> = {},
    given: Parameters<typeof renderLoadingOverlay>[3] = {},
  ) => {
    const rendered = renderLoadingOverlay(k, module.loadingOverlayPrimitive, bindPart, {
      ...PARTS,
      options,
      ...given,
    })
    unmounts.push(rendered.unmount)
    return rendered
  }
  type Rendered = ReturnType<typeof render>
  const isBlocked = ({ content }: Rendered) => content.hasAttribute('inert')
  const pass = (ms: number) => vi.advanceTimersByTime(ms)
  const cancelOf = ({ overlay }: Rendered) => overlay.querySelector('button')!
  const addButton = () => {
    const button = document.createElement('button')
    document.body.append(button)
    return button
  }
  /** Starts a load with focus in the first field and waits until it is blocked. */
  const block = (rendered: Rendered) => {
    rendered.first.focus()
    rendered.update({ loading: true })
    pass(200)
    expect(isBlocked(rendered)).toBe(true)
  }
  /** An animation on `element` that ends when the test says so. */
  const animate = (element: HTMLElement) => {
    let end = () => {}
    const finished = new Promise<void>((resolve) => {
      end = resolve
    })
    element.getAnimations = () => [{ finished }] as unknown as Animation[]
    return async () => {
      end()
      await vi.advanceTimersByTimeAsync(0)
    }
  }

  describe('the time', () => {
    it('shows nothing for a load shorter than the delay', () => {
      const onBlockedChange = vi.fn()
      const rendered = render({ onBlockedChange })
      rendered.first.focus()
      rendered.update({ loading: true })
      expect(rendered.content.getAttribute('aria-busy')).toBe('true')
      expect(rendered.root.getAttribute('data-loading')).toBe('')
      pass(199)
      rendered.update({ loading: false })
      pass(5000)
      expect(rendered.content.hasAttribute('aria-busy')).toBe(false)
      expect(isBlocked(rendered)).toBe(false)
      expect(rendered.overlay.isConnected).toBe(false)
      expect(rendered.status.textContent).toBe('')
      expect(document.activeElement).toBe(rendered.first)
      expect(onBlockedChange).not.toHaveBeenCalled()
    })

    it('blocks the Content alone at the delay', () => {
      const rendered = render()
      rendered.update({ loading: true })
      pass(199)
      expect(isBlocked(rendered)).toBe(false)
      pass(1)
      expect(isBlocked(rendered)).toBe(true)
      expect(rendered.overlay.isConnected).toBe(true)
      expect(rendered.overlay.closest('[inert]')).toBe(null)
      expect(rendered.status.closest('[inert],[aria-busy]')).toBe(null)
      expect(rendered.status.textContent).toBe('Loading')
      expect(rendered.content.getAttribute('data-visible')).toBe('')
      expect(rendered.overlay.getAttribute('data-open')).toBe('')
    })

    it('stays for the minimum duration, no longer busy', async () => {
      const rendered = render()
      rendered.update({ loading: true })
      pass(300)
      rendered.update({ loading: false })
      expect(rendered.content.hasAttribute('aria-busy')).toBe(false)
      pass(399)
      expect(isBlocked(rendered)).toBe(true)
      expect(rendered.overlay.isConnected).toBe(true)
      pass(1)
      expect(isBlocked(rendered)).toBe(false)
      await vi.advanceTimersByTimeAsync(50)
      expect(rendered.overlay.isConnected).toBe(false)
    })

    it('neither says it twice nor starts the clock again when it loads while held', () => {
      const onBlockedChange = vi.fn()
      const rendered = render({ onBlockedChange })
      rendered.update({ loading: true })
      pass(300)
      expect(rendered.status.textContent).toBe('Loading')
      rendered.status.textContent = ''
      rendered.update({ loading: false })
      rendered.update({ loading: true })
      pass(200)
      rendered.update({ loading: false })
      pass(199)
      expect(isBlocked(rendered)).toBe(true)
      expect(onBlockedChange).toHaveBeenCalledTimes(1)
      expect(rendered.status.textContent).toBe('')
      pass(1)
      expect(isBlocked(rendered)).toBe(false)
      expect(onBlockedChange).toHaveBeenCalledTimes(2)
    })

    it('follows a delay changed while it waits', () => {
      const rendered = render()
      rendered.update({ loading: true })
      pass(100)
      rendered.update({ delay: 1000 })
      pass(800)
      expect(isBlocked(rendered)).toBe(false)
      rendered.update({ delay: 50 })
      expect(isBlocked(rendered)).toBe(true)
    })

    it('waits for a load that began before it mounted, and blocks at once with no delay', () => {
      const waiting = render({ loading: true })
      expect(isBlocked(waiting)).toBe(false)
      pass(200)
      expect(isBlocked(waiting)).toBe(true)
      expect(isBlocked(render({ loading: true, delay: 0 }))).toBe(true)
    })
  })

  describe('focus', () => {
    it('leaves the Content before it is inert and returns after', () => {
      const rendered = render()
      const inertOnBlur: boolean[] = []
      rendered.first.addEventListener('blur', () => inertOnBlur.push(isBlocked(rendered)))
      block(rendered)
      expect(inertOnBlur).toEqual([false])
      expect(document.activeElement).toBe(rendered.root)
      expect(rendered.root.getAttribute('tabindex')).toBe('-1')
      const inertOnFocus: boolean[] = []
      rendered.first.addEventListener('focus', () => inertOnFocus.push(isBlocked(rendered)))
      pass(500)
      rendered.update({ loading: false })
      expect(inertOnFocus).toEqual([false])
      expect(document.activeElement).toBe(rendered.first)
      expect(rendered.root.hasAttribute('tabindex')).toBe(false)
    })

    it('is blocked and given back before the renderer patches the Content', async () => {
      const seen: unknown[] = []
      const rendered = render(
        {
          delay: 0,
          minDuration: 0,
          onBlockedChange: (blocked: boolean) =>
            seen.push([blocked, isBlocked(rendered), document.activeElement === rendered.first]),
        },
        { deferred: true },
      )
      const settle = () => vi.advanceTimersByTimeAsync(0)
      await settle()
      rendered.first.focus()
      rendered.update({ loading: true })
      await settle()
      rendered.update({ loading: false })
      await settle()
      expect(seen).toEqual([
        [true, true, false],
        [false, false, true],
      ])
    })

    it('touches nothing when it was elsewhere', () => {
      const rendered = render()
      const outside = addButton()
      outside.focus()
      rendered.update({ loading: true })
      pass(700)
      expect(isBlocked(rendered)).toBe(true)
      expect(document.activeElement).toBe(outside)
      outside.blur()
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      expect(document.activeElement).toBe(document.body)
    })

    it('does not pull back a user who moved on', () => {
      const rendered = render()
      const outside = addButton()
      block(rendered)
      outside.focus()
      pass(500)
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      expect(document.activeElement).toBe(outside)
    })

    it('returns from the body', () => {
      const rendered = render()
      block(rendered)
      rendered.root.blur()
      expect(document.activeElement).toBe(document.body)
      pass(500)
      rendered.update({ loading: false })
      expect(document.activeElement).toBe(rendered.first)
    })

    it.each([
      { name: 'removed', lose: (element: HTMLInputElement) => element.remove() },
      {
        name: 'disabled',
        lose: (element: HTMLInputElement) => {
          element.disabled = true
        },
      },
    ])('stays on the Root when the element was $name', ({ lose }) => {
      const rendered = render()
      block(rendered)
      lose(rendered.first)
      pass(500)
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      expect(document.activeElement).toBe(rendered.root)
    })

    it('leaves the Overlay for the element, else for the Root', () => {
      const rendered = render()
      block(rendered)
      cancelOf(rendered).focus()
      pass(500)
      rendered.update({ loading: false })
      expect(document.activeElement).toBe(rendered.first)

      rendered.first.blur()
      rendered.update({ loading: true })
      pass(200)
      cancelOf(rendered).focus()
      expect(document.activeElement).toBe(cancelOf(rendered))
      pass(500)
      rendered.update({ loading: false })
      expect(document.activeElement).toBe(rendered.root)
    })

    it('goes to `finalFocus`, and stays on the Root with `false`', () => {
      const outside = addButton()
      const rendered = render({ finalFocus: () => outside })
      block(rendered)
      pass(500)
      rendered.update({ loading: false })
      expect(document.activeElement).toBe(outside)

      rendered.update({ finalFocus: false })
      block(rendered)
      pass(500)
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      expect(document.activeElement).toBe(rendered.root)
    })

    it('stays where a `finalFocus` that returns nothing moved it', () => {
      const rendered = render()
      const city = rendered.content.querySelectorAll('input')[1]
      rendered.update({ finalFocus: () => city.focus() })
      block(rendered)
      pass(500)
      expect(document.activeElement).toBe(rendered.root)
      rendered.update({ loading: false })
      expect(document.activeElement).toBe(city)
    })

    it.each([
      { name: 'it had focus', field: 'content' as const, options: {} },
      {
        name: '`finalFocus` gives it',
        field: 'first' as const,
        options: { finalFocus: () => document.querySelector('[tabindex="0"]') },
      },
    ])('returns to the Content itself when $name', ({ field, options }) => {
      const rendered = render(options)
      rendered.content.tabIndex = 0
      rendered[field].focus()
      rendered.update({ loading: true })
      pass(700)
      expect(document.activeElement).toBe(rendered.root)
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      expect(document.activeElement).toBe(rendered.content)
    })

    it('is left to the app from `onBlockedChange`', () => {
      const seen: unknown[] = []
      const rendered = render({
        onBlockedChange(blocked: boolean, details: { reason: string }) {
          seen.push([blocked, details.reason, isBlocked(rendered)])
          if (!blocked) rendered.content.querySelectorAll('input')[1].focus()
        },
      })
      block(rendered)
      pass(500)
      rendered.update({ loading: false })
      expect(seen).toEqual([
        [true, 'none', true],
        [false, 'none', false],
      ])
      expect((document.activeElement as HTMLInputElement).name).toBe('city')
    })

    it('is found in a shadow tree', () => {
      const host = document.createElement('div')
      document.body.append(host)
      const shadow = host.attachShadow({ mode: 'open' })
      const rendered = render({}, { container: shadow })
      block(rendered)
      expect(shadow.activeElement).toBe(rendered.root)
      pass(500)
      rendered.update({ loading: false })
      expect(shadow.activeElement).toBe(rendered.first)
    })
  })

  describe('one inside another', () => {
    const nest = () => {
      const outer = render({}, { content: '<div></div>' })
      const inner = render({}, { container: outer.content.firstElementChild! })
      return { outer, inner }
    }

    it('returns to the element once both are given back, the inner one first', () => {
      const { outer, inner } = nest()
      block(inner)
      outer.update({ loading: true })
      pass(200)
      expect(document.activeElement).toBe(outer.root)
      pass(500)
      inner.update({ loading: false })
      expect(isBlocked(inner)).toBe(false)
      expect(document.activeElement).toBe(outer.root)
      outer.update({ loading: false })
      expect(document.activeElement).toBe(inner.first)
    })

    it('waits on the inner Root when the outer one is given back first', () => {
      const { outer, inner } = nest()
      inner.first.focus()
      outer.update({ loading: true })
      pass(200)
      expect(isBlocked(outer)).toBe(true)
      expect(document.activeElement).toBe(outer.root)
      inner.update({ loading: true })
      pass(700)
      expect(isBlocked(inner)).toBe(true)
      outer.update({ loading: false })
      expect(document.activeElement).toBe(inner.root)
      inner.update({ loading: false })
      expect(document.activeElement).toBe(inner.first)
    })

    it.each(['content', 'root'] as const)(
      'returns to the inner %s itself when the inner one is not blocked',
      (slot) => {
        const { outer, inner } = nest()
        block(inner)
        pass(500)
        inner.update({ loading: false })
        expect(document.activeElement).toBe(inner.first)
        inner[slot].tabIndex = 0
        inner[slot].focus()
        outer.update({ loading: true })
        pass(200)
        expect(document.activeElement).toBe(outer.root)
        pass(500)
        outer.update({ loading: false })
        expect(document.activeElement).toBe(inner[slot])
      },
    )

    it('returns to the inner Content once both are given back', () => {
      const { outer, inner } = nest()
      inner.content.tabIndex = 0
      inner.content.focus()
      inner.update({ loading: true })
      pass(200)
      outer.update({ loading: true })
      pass(700)
      inner.update({ loading: false })
      expect(document.activeElement).toBe(outer.root)
      outer.update({ loading: false })
      expect(document.activeElement).toBe(inner.content)
    })

    it.each([
      { name: 'the element', finalFocus: 'input' },
      { name: 'the inner Root with `false`', finalFocus: false },
    ])('leaves the inner `finalFocus` to the outer one: $name', ({ finalFocus }) => {
      const { outer, inner } = nest()
      const other = document.createElement('input')
      inner.root.after(other)
      const resolve = vi.fn(() => (finalFocus ? other : false))
      inner.update({ finalFocus: resolve })
      block(inner)
      outer.update({ loading: true })
      pass(700)
      inner.update({ loading: false })
      expect(isBlocked(inner)).toBe(false)
      expect(document.activeElement).toBe(outer.root)
      expect(resolve).not.toHaveBeenCalled()
      outer.update({ loading: false })
      expect(document.activeElement).toBe(finalFocus ? other : inner.root)
      expect(resolve).toHaveBeenCalledTimes(1)
    })

    it('stays where the inner `finalFocus` moved it once the outer one is given back', () => {
      const { outer, inner } = nest()
      const city = inner.content.querySelectorAll('input')[1]
      inner.update({ finalFocus: () => city.focus() })
      block(inner)
      outer.update({ loading: true })
      pass(700)
      inner.update({ loading: false })
      expect(document.activeElement).toBe(outer.root)
      outer.update({ loading: false })
      expect(document.activeElement).toBe(city)
    })

    describe.each([
      { blocked: 'inner, middle, outer' },
      { blocked: 'outer, middle, inner' },
      { blocked: 'outer, inner, middle' },
    ])('three levels, blocked $blocked', ({ blocked }) => {
      it.each([
        { released: 'inner, middle, outer' },
        { released: 'inner, outer, middle' },
        { released: 'middle, inner, outer' },
        { released: 'middle, outer, inner' },
        { released: 'outer, inner, middle' },
        { released: 'outer, middle, inner' },
      ])('decides every `finalFocus` once, released $released', ({ released }) => {
        const decided: string[] = []
        const decide = (name: string) => ({
          finalFocus: () => {
            decided.push(name)
            return true
          },
        })
        const outer = render(decide('outer'), { content: '<div></div>' })
        const middle = render(decide('middle'), {
          content: '<div></div>',
          container: outer.content.firstElementChild!,
        })
        const inner = render(decide('inner'), { container: middle.content.firstElementChild! })
        const regions: Record<string, Rendered> = { outer, middle, inner }
        inner.first.focus()
        for (const name of blocked.split(', ')) {
          regions[name].update({ loading: true })
          pass(200)
          expect(isBlocked(regions[name])).toBe(true)
        }
        pass(500)
        expect(document.activeElement).toBe(outer.root)
        for (const name of released.split(', ')) {
          regions[name].update({ loading: false })
          expect(isBlocked(regions[name])).toBe(false)
          const holder = [outer, middle, inner].find(isBlocked)
          expect(document.activeElement).toBe(holder ? holder.root : inner.first)
        }
        expect(decided).toEqual(['outer', 'middle', 'inner'])
      })
    })

    it('uses the inner `finalFocus` for a load that began and ended under the outer one', () => {
      const { outer, inner } = nest()
      const other = document.createElement('input')
      inner.root.after(other)
      inner.update({ finalFocus: () => other })
      inner.first.focus()
      outer.update({ loading: true })
      pass(200)
      inner.update({ loading: true })
      pass(700)
      inner.update({ loading: false })
      expect(document.activeElement).toBe(outer.root)
      outer.update({ loading: false })
      expect(document.activeElement).toBe(other)
    })

    it.each([
      { name: 'the element that had it', from: 'input' },
      { name: 'the inner Root when none had', from: 'body' },
    ])('comes back from a gone control of the inner Overlay to $name', async ({ from }) => {
      const { outer, inner } = nest()
      if (from === 'input') block(inner)
      else {
        inner.update({ loading: true })
        pass(200)
      }
      cancelOf(inner).focus()
      outer.update({ loading: true })
      pass(700)
      expect(document.activeElement).toBe(outer.root)
      inner.update({ loading: false })
      await vi.advanceTimersByTimeAsync(100)
      expect(inner.overlay.isConnected).toBe(false)
      outer.update({ loading: false })
      expect(document.activeElement).toBe(from === 'input' ? inner.first : inner.root)
    })

    it('waits on the inner Root when its control is gone and it is still blocked', () => {
      const { outer, inner } = nest()
      block(inner)
      cancelOf(inner).focus()
      outer.update({ loading: true })
      pass(700)
      cancelOf(inner).remove()
      outer.update({ loading: false })
      expect(document.activeElement).toBe(inner.root)
      inner.update({ loading: false })
      expect(document.activeElement).toBe(inner.first)
    })

    it('returns to the control of the inner Overlay while the inner one is blocked', () => {
      const { outer, inner } = nest()
      block(inner)
      cancelOf(inner).focus()
      outer.update({ loading: true })
      pass(700)
      expect(document.activeElement).toBe(outer.root)
      outer.update({ loading: false })
      expect(document.activeElement).toBe(cancelOf(inner))
    })

    it('keeps the element through a second inner load under the outer one', () => {
      const { outer, inner } = nest()
      block(inner)
      outer.update({ loading: true })
      pass(700)
      inner.update({ loading: false })
      inner.update({ loading: true })
      pass(700)
      outer.update({ loading: false })
      expect(document.activeElement).toBe(inner.root)
      inner.update({ loading: false })
      expect(document.activeElement).toBe(inner.first)
    })

    it('does not pull back a user who moved on while the outer one was blocked', () => {
      const { outer, inner } = nest()
      const outside = addButton()
      block(inner)
      outer.update({ loading: true })
      pass(700)
      outside.focus()
      inner.update({ loading: false })
      outer.update({ loading: false })
      expect(isBlocked(outer)).toBe(false)
      expect(document.activeElement).toBe(outside)
    })
  })

  describe('the announcements', () => {
    it('says the end after the start, and empties the region later', () => {
      const rendered = render()
      expect(rendered.status.getAttribute('role')).toBe('status')
      rendered.update({ loading: true })
      pass(700)
      expect(rendered.status.textContent).toBe('Loading')
      rendered.update({ loading: false })
      expect(rendered.status.textContent).toBe('Loading finished')
      pass(7000)
      expect(rendered.status.textContent).toBe('')
    })

    it.each([
      { labels: { loading: '' }, during: '', after: '' },
      { labels: { loaded: '' }, during: 'Loading', after: '' },
      { labels: { loading: 'Saving', loaded: 'Done' }, during: 'Saving', after: 'Done' },
    ])('says "$during" and then "$after" with $labels', ({ labels, during, after }) => {
      const rendered = render({ labels })
      rendered.update({ loading: true })
      pass(700)
      expect(isBlocked(rendered)).toBe(true)
      expect(rendered.status.textContent).toBe(during)
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      expect(rendered.status.textContent).toBe(after)
    })

    it('waits for a region that was just added', () => {
      const rendered = render({ loading: true, delay: 0, minDuration: 0 })
      expect(isBlocked(rendered)).toBe(true)
      expect(rendered.status.textContent).toBe('')
      pass(200)
      expect(rendered.status.textContent).toBe('Loading')
    })

    it.each([{ rootFirst: false }, { rootFirst: true }])(
      'waits for it in a page open for longer than the wait, with $rootFirst for rootFirst',
      ({ rootFirst }) => {
        pass(1000)
        const rendered = render({ loading: true, delay: 0 }, { rootFirst })
        pass(199)
        expect(isBlocked(rendered)).toBe(true)
        expect(rendered.status.textContent).toBe('')
        pass(1)
        expect(rendered.status.textContent).toBe('Loading')
      },
    )

    it('says no end when the start was not said yet', () => {
      const rendered = render({ loading: true, delay: 0, minDuration: 0 })
      pass(100)
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      pass(1000)
      expect(rendered.status.textContent).toBe('')
    })
  })

  describe('the Overlay', () => {
    it('starts for a frame and stays until its exit animation ends', async () => {
      const rendered = render()
      rendered.update({ loading: true })
      pass(200)
      expect(rendered.overlay.hasAttribute('data-starting-style')).toBe(true)
      pass(500)
      expect(rendered.overlay.hasAttribute('data-starting-style')).toBe(false)
      const end = animate(rendered.overlay)
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      expect(rendered.overlay.hasAttribute('data-ending-style')).toBe(true)
      expect(rendered.overlay.hasAttribute('data-closed')).toBe(true)
      expect(rendered.overlay.hasAttribute('inert')).toBe(true)
      await vi.advanceTimersByTimeAsync(100)
      expect(rendered.overlay.isConnected).toBe(true)
      await end()
      expect(rendered.overlay.isConnected).toBe(false)
    })

    it('comes back at once when it loads again during the exit', async () => {
      const onBlockedChange = vi.fn()
      const rendered = render({ onBlockedChange })
      rendered.update({ loading: true })
      pass(700)
      const end = animate(rendered.overlay)
      rendered.update({ loading: false })
      await vi.advanceTimersByTimeAsync(50)
      rendered.update({ loading: true })
      expect(isBlocked(rendered)).toBe(true)
      expect(rendered.overlay.hasAttribute('data-ending-style')).toBe(false)
      expect(rendered.overlay.hasAttribute('data-starting-style')).toBe(false)
      expect(rendered.overlay.hasAttribute('inert')).toBe(false)
      await end()
      expect(rendered.overlay.isConnected).toBe(true)
      expect(onBlockedChange.mock.calls.map(([blocked]) => blocked)).toEqual([true, false, true])
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(true)
    })

    it('is hidden and inert while it is kept and not shown', async () => {
      const rendered = render({}, { overlayProps: { keepMounted: true } })
      const read = () => [
        rendered.overlay.isConnected,
        rendered.overlay.hasAttribute('hidden'),
        rendered.overlay.hasAttribute('inert'),
      ]
      expect(read()).toEqual([true, true, true])
      rendered.update({ loading: true })
      pass(200)
      expect(read()).toEqual([true, false, false])
      expect(rendered.overlay.hasAttribute('data-starting-style')).toBe(true)
      pass(500)
      expect(rendered.overlay.hasAttribute('data-starting-style')).toBe(false)
      rendered.update({ loading: false })
      await vi.advanceTimersByTimeAsync(50)
      expect(read()).toEqual([true, true, true])
    })
  })

  describe('from the server', () => {
    it('is rendered blocked, with an empty status region', () => {
      const instance = k.kernel.createInstance(module.loadingOverlayPrimitive, {
        host: k.testHost.host('server'),
        options: { loading: true, hydrating: true },
      })
      expect(instance.part('content').evaluate({}).attrs).toMatchObject({
        inert: '',
        'aria-busy': 'true',
      })
      const overlay = instance.part('overlay').evaluate({})
      expect(overlay.present).toBe(true)
      expect(overlay.attrs['data-starting-style']).toBe(undefined)
      expect(instance.part('status').evaluate({}).attrs.role).toBe('status')
    })

    it('is neither entered nor held after hydration', async () => {
      const rendered = render({ loading: true, hydrating: true })
      expect(isBlocked(rendered)).toBe(true)
      expect(rendered.overlay.isConnected).toBe(true)
      expect(rendered.overlay.hasAttribute('data-starting-style')).toBe(false)
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      await vi.advanceTimersByTimeAsync(50)
      expect(rendered.overlay.isConnected).toBe(false)
    })
  })

  describe('mounting', () => {
    it.each([
      { phase: 'waiting', at: 100, loading: true },
      { phase: 'shown', at: 300, loading: true },
      { phase: 'holding', at: 300, loading: false },
    ])('leaves no timer and no attribute behind while $phase', ({ at, loading }) => {
      const onBlockedChange = vi.fn()
      const rendered = render({ onBlockedChange })
      rendered.first.focus()
      rendered.update({ loading: true })
      pass(at)
      rendered.update({ loading })
      expect(vi.getTimerCount()).toBe(at === 300 && loading ? 0 : 1)
      unmounts.pop()!()
      const calls = onBlockedChange.mock.calls.length
      expect(vi.getTimerCount()).toBe(0)
      expect(rendered.content.hasAttribute('inert')).toBe(false)
      pass(5000)
      expect(onBlockedChange).toHaveBeenCalledTimes(calls)
    })

    it('goes on when it is bound again on the same instance', () => {
      const rendered = render()
      rendered.update({ loading: true })
      pass(100)
      rendered.rebind()
      pass(99)
      expect(isBlocked(rendered)).toBe(false)
      pass(1)
      expect(isBlocked(rendered)).toBe(true)
      pass(500)
      animate(rendered.overlay)
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      expect(rendered.overlay.isConnected).toBe(true)
    })

    it('stays blocked, and says nothing again, when it is bound again while shown', () => {
      const rendered = render()
      rendered.update({ loading: true })
      pass(300)
      expect(rendered.status.textContent).toBe('Loading')
      rendered.status.textContent = ''
      rendered.rebind()
      expect(isBlocked(rendered)).toBe(true)
      pass(500)
      expect(rendered.status.textContent).toBe('')
      rendered.update({ loading: false })
      expect(isBlocked(rendered)).toBe(false)
      expect(rendered.status.textContent).toBe('Loading finished')
    })

    it('blocks a Content that binds after the Root', () => {
      const rendered = render({ loading: true, delay: 0 }, { rootFirst: true })
      expect(isBlocked(rendered)).toBe(true)
      pass(200)
      expect(rendered.status.textContent).toBe('Loading')
    })
  })

  describe('the warnings', () => {
    const warned = () => warnings.mock.calls.flat().join('')

    it('warns once shown without an Overlay', () => {
      const rendered = render({ loading: true }, { overlay: null })
      expect(warned()).toBe('')
      pass(201)
      expect(isBlocked(rendered)).toBe(true)
      expect(warned()).toContain('no Overlay is rendered')
    })

    it('says nothing with every part', () => {
      const rendered = render({ loading: true }, { content: CONTENT })
      pass(201)
      expect(isBlocked(rendered)).toBe(true)
      expect(warned()).toBe('')
    })
  })
})
