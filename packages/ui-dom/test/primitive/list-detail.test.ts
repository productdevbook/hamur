// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { renderListDetail } from '../list-detail-fixture'
import type { ListDetailFixtureOptions } from '../list-detail-fixture'

/** jsdom has no layout: the panes are painted as the page's CSS would, by the Root's `data-view`. */
const layout = { stacked: false, hidden: false }

class Resizes {
  static callbacks = new Set<() => void>()
  static targets = new Set<Element>()
  constructor(private readonly callback: () => void) {}
  observe(target: Element) {
    Resizes.callbacks.add(this.callback)
    Resizes.targets.add(target)
  }
  unobserve(target: Element) {
    Resizes.targets.delete(target)
  }
  disconnect() {
    Resizes.callbacks.delete(this.callback)
  }
  static run() {
    for (const callback of Array.from(Resizes.callbacks)) callback()
  }
}

describe('listDetailPrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../../src/list-detail')
  let bindPart: typeof import('../../src/primitive').bindPart
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../../src/list-detail')
    bindPart = (await import('../../src/primitive')).bindPart
  })
  beforeEach(() => {
    layout.stacked = false
    layout.hidden = false
    vi.stubGlobal('ResizeObserver', Resizes)
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => {
      callback()
      return 0
    })
    vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
      const isPainted = () => {
        if (!this.isConnected || layout.hidden) return false
        if (!layout.stacked) return true
        const root = this.closest('[data-view]')
        const hidden = root?.children[root.getAttribute('data-view') === 'list' ? 1 : 0]
        return !hidden?.contains(this)
      }
      return (isPainted() ? [{}] : []) as unknown as DOMRectList
    })
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const settle = async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve()
  }
  const resize = (stacked: boolean) => {
    layout.stacked = stacked
    Resizes.run()
  }
  const render = (stacked: boolean, given: ListDetailFixtureOptions = {}) => {
    const rendered = renderListDetail(k, module.listDetailPrimitive, bindPart, given)
    unmounts.push(rendered.unmount)
    resize(stacked)
    return rendered
  }
  const press = async (element: HTMLElement, init: MouseEventInit = {}) => {
    element.focus()
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
    element.dispatchEvent(event)
    await settle()
    return event
  }
  const addInput = () => {
    const input = document.createElement('input')
    document.body.append(input)
    return input
  }

  describe('attributes', () => {
    it('writes the view and the open item, with no layout known', () => {
      const instance = k.kernel.createInstance(module.listDetailPrimitive, {
        host: k.testHost.host('server'),
        options: { defaultValue: 'a' },
      })
      expect(instance.part('root').evaluate().attrs).toMatchObject({ 'data-view': 'detail' })
      expect(instance.part('root').evaluate().attrs['data-stacked']).toBe(undefined)
      expect(instance.part('root').evaluate().attrs['data-empty']).toBe(undefined)
      expect(instance.part('root').evaluate().attrs['data-activation-direction']).toBe(undefined)
      expect(instance.part('back').evaluate().attrs.hidden).toBe(undefined)
      expect(instance.part('empty').evaluate().present).toBe(false)
      const item = (value: string) => instance.part('item', { value }).evaluate({ value }).attrs
      expect(item('a')).toMatchObject({
        type: 'button',
        'aria-current': 'true',
        'data-selected': '',
      })
      expect(item('b')['aria-current']).toBe(undefined)
    })

    it('has the direction of a controlled change in the render that shows it', () => {
      const instance = k.kernel.createInstance(module.listDetailPrimitive, {
        host: k.testHost.host(),
        options: { value: null },
      })
      const direction = () => instance.part('root').evaluate().attrs['data-activation-direction']
      expect(direction()).toBe(undefined)
      instance.update({ value: 'a' })
      expect(direction()).toBe('forward')
    })

    it('follows a press and Back', async () => {
      const { root, item, back, empty } = render(true)
      expect(root.dataset.view).toBe('list')
      expect(root.dataset.empty).toBe('')
      expect(empty.style.display).toBe('')
      await press(item('a'))
      expect(root.dataset.view).toBe('detail')
      expect(root.dataset.activationDirection).toBe('forward')
      expect(root.hasAttribute('data-empty')).toBe(false)
      expect(empty.style.display).toBe('none')
      expect(item('a').getAttribute('aria-current')).toBe('true')
      await press(back)
      expect(root.dataset.view).toBe('list')
      expect(root.dataset.activationDirection).toBe('backward')
      expect(item('a').hasAttribute('aria-current')).toBe(false)
    })

    it('names a Detail that is a landmark by its Title, and no plain element', () => {
      const section = render(false, { detailTag: 'section' })
      expect(section.detail.getAttribute('aria-labelledby')).toBe(section.title!.id)
      section.removeTitle()
      expect(section.detail.hasAttribute('aria-labelledby')).toBe(false)
      expect(render(false).detail.hasAttribute('aria-labelledby')).toBe(false)
    })

    it('follows a name and a role the app gives the Detail later', async () => {
      const { detail, title } = render(false, { detailTag: 'section' })
      expect(detail.getAttribute('aria-labelledby')).toBe(title!.id)
      detail.setAttribute('aria-label', 'Message')
      await settle()
      expect(detail.hasAttribute('aria-labelledby')).toBe(false)
      detail.removeAttribute('aria-label')
      await settle()
      expect(detail.getAttribute('aria-labelledby')).toBe(title!.id)
      const plain = render(false)
      plain.detail.setAttribute('role', 'region')
      await settle()
      expect(plain.detail.getAttribute('aria-labelledby')).toBe(plain.title!.id)
    })
  })

  describe('the layout', () => {
    it('reports the stacked state it sees and hides Back beside the list', () => {
      const onStackedChange = vi.fn()
      const { root, list, detail, back } = render(true, { options: { onStackedChange } })
      const parts = [root, list, detail, back]
      expect(parts.map((part) => part.hasAttribute('data-stacked'))).toEqual(Array(4).fill(true))
      expect(back.hidden).toBe(false)
      expect(onStackedChange.mock.calls.map(([value, { reason }]) => [value, reason])).toEqual([
        [true, 'none'],
      ])
      resize(false)
      expect(parts.map((part) => part.hasAttribute('data-stacked'))).toEqual(Array(4).fill(false))
      expect(back.hidden).toBe(true)
      expect(onStackedChange.mock.calls[1][0]).toBe(false)
      expect(onStackedChange.mock.calls[1][1].reason).toBe('container-resize')
    })

    it('keeps the last state while the Root itself is hidden', () => {
      const onStackedChange = vi.fn()
      const { root } = render(true, { options: { onStackedChange } })
      vi.mocked(Element.prototype.getClientRects).mockReturnValue([] as unknown as DOMRectList)
      Resizes.run()
      expect(root.dataset.stacked).toBe('')
      expect(onStackedChange).toHaveBeenCalledTimes(1)
    })

    it('stops observing a pane that is replaced', () => {
      const { instance, list } = render(false)
      const next = document.createElement('div')
      list.after(next)
      const unbind = bindPart(instance, 'list', next)
      expect(Resizes.targets).toContain(next)
      unbind()
      expect(Resizes.targets).not.toContain(next)
    })

    it('leaves a frame that comes after the unmount alone', () => {
      const frames: (() => void)[] = []
      vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback))
      vi.stubGlobal('cancelAnimationFrame', () => {})
      const { unmount } = render(true)
      expect(frames).toHaveLength(1)
      unmount()
      expect(frames[0]).not.toThrow()
    })

    it('warns about a missing pane', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const instance = k.kernel.createInstance(module.listDetailPrimitive, {
        host: k.testHost.host(),
      })
      const root = document.createElement('div')
      document.body.append(root)
      unmounts.push(bindPart(instance, 'root', root))
      await new Promise((resolve) => setTimeout(resolve, 5))
      expect(warn.mock.calls.flat().join()).toContain('without both of its panes')
      warn.mockClear()
      render(false)
      await new Promise((resolve) => setTimeout(resolve, 5))
      expect(warn).not.toHaveBeenCalled()
    })
  })

  describe('presses', () => {
    it('reports the reason, and a canceled change keeps the pane', async () => {
      const onValueChange = vi.fn()
      const { root, item, back } = render(true, { options: { onValueChange } })
      await press(item('a'))
      expect(onValueChange.mock.calls[0][0]).toBe('a')
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      await press(item('a'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      onValueChange.mockImplementation((_, details) => details.cancel())
      await press(back)
      expect(onValueChange.mock.calls[1][0]).toBe(null)
      expect(onValueChange.mock.calls[1][1].reason).toBe('close-press')
      expect(root.dataset.view).toBe('detail')
      expect(document.activeElement).toBe(back)
    })

    it('ignores a disabled Item', async () => {
      const onValueChange = vi.fn()
      const options = { onValueChange }
      const itemProps = { a: { disabled: true } }
      const button = render(true, { options, itemProps }).item('a') as HTMLButtonElement
      expect(button.disabled).toBe(true)
      const link = render(true, { options, itemProps, links: true })
      expect(link.item('a').getAttribute('aria-disabled')).toBe('true')
      expect((await press(link.item('a'))).defaultPrevented).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
      await press(link.item('b'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('changes on a link and leaves the navigation to it, unless it is canceled', async () => {
      const onValueChange = vi.fn()
      const { root, item } = render(true, { links: true, options: { onValueChange } })
      expect(item('a').hasAttribute('type')).toBe(false)
      expect(item('a').hasAttribute('role')).toBe(false)
      expect((await press(item('a'))).defaultPrevented).toBe(false)
      expect(root.dataset.view).toBe('detail')
      onValueChange.mockImplementation((_, details) => details.cancel())
      expect((await press(item('b'))).defaultPrevented).toBe(true)
      expect(item('a').getAttribute('aria-current')).toBe('true')
    })

    it.each([
      { name: 'Ctrl', init: { ctrlKey: true } },
      { name: 'Meta', init: { metaKey: true } },
      { name: 'Shift', init: { shiftKey: true } },
      { name: 'the middle button', init: { button: 1 } },
    ])('leaves a link pressed with $name to the browser', async ({ init }) => {
      const onValueChange = vi.fn()
      const { item } = render(true, { links: true, options: { onValueChange } })
      expect((await press(item('a'), init)).defaultPrevented).toBe(false)
      expect(onValueChange).not.toHaveBeenCalled()
      item('b').setAttribute('target', '_blank')
      await press(item('b'))
      expect(onValueChange).not.toHaveBeenCalled()
      await press(item('c'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('leaves Space on a link to the page', async () => {
      const onValueChange = vi.fn()
      const { item } = render(true, { links: true, options: { onValueChange } })
      for (const type of ['keydown', 'keyup']) {
        const event = new KeyboardEvent(type, { key: ' ', bubbles: true, cancelable: true })
        expect(item('a').dispatchEvent(event)).toBe(true)
      }
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('focus while stacked', () => {
    it.each([{ deferred: false }, { deferred: true }])(
      'goes to the Title and back to the Item, deferred $deferred',
      async ({ deferred }) => {
        const { item, title, back } = render(true, { deferred })
        await press(item('b'))
        expect(document.activeElement).toBe(title)
        expect(title!.getAttribute('tabindex')).toBe('-1')
        await press(back)
        expect(document.activeElement).toBe(item('b'))
        expect(title!.hasAttribute('tabindex')).toBe(false)
      },
    )

    it('moves for a change the app makes', async () => {
      const { item, title, input, update } = render(true, { options: { value: null } })
      item('c').focus()
      update({ value: 'c' })
      await settle()
      expect(document.activeElement).toBe(title)
      input.focus()
      update({ value: 'a' })
      await settle()
      expect(document.activeElement).toBe(title)
      update({ value: null })
      await settle()
      expect(document.activeElement).toBe(item('a'))
    })

    it('takes nothing on mount, with an item open too', async () => {
      const open = render(true, { options: { defaultValue: 'a' } })
      await settle()
      expect(document.activeElement).toBe(document.body)
      open.unmount()
      layout.stacked = true
      const { root, item, unmount } = renderListDetail(k, module.listDetailPrimitive, bindPart, {
        options: { defaultValue: 'a' },
      })
      unmounts.push(unmount)
      item('c').focus()
      resize(true)
      expect(root.dataset.stacked).toBe('')
      expect(document.activeElement).toBe(item('c'))
    })

    it('leaves a field elsewhere on the page alone', async () => {
      const outside = addInput()
      const { root, item, update } = render(true, { options: { value: null } })
      item('a').focus()
      outside.focus()
      update({ value: 'a' })
      await settle()
      expect(root.dataset.view).toBe('detail')
      expect(document.activeElement).toBe(outside)
    })

    it('leaves what the app focused with the change', async () => {
      const { item, input, update } = render(true, { options: { value: null } })
      item('a').focus()
      update({ value: 'a' })
      input.focus()
      await settle()
      expect(document.activeElement).toBe(input)
    })

    it('moves after a press that gave the button no focus, not after a blur', async () => {
      const { item, title, update } = render(true, { options: { value: null } })
      item('a').focus()
      item('a').blur()
      update({ value: 'a' })
      await settle()
      expect(document.activeElement).toBe(document.body)
      update({ value: null })
      await settle()
      item('a').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      expect(document.activeElement).toBe(document.body)
      update({ value: 'a' })
      await settle()
      expect(document.activeElement).toBe(title)
    })

    it('goes to the Detail without a Title, and to the Title once it loads', async () => {
      const { item, detail, addTitle, removeTitle } = render(true)
      removeTitle()
      await press(item('a'))
      expect(document.activeElement).toBe(detail)
      const title = addTitle()
      expect(document.activeElement).toBe(title)
      title.remove()
      expect(document.activeElement).toBe(document.body)
      const next = addTitle()
      expect(document.activeElement).toBe(next)
    })

    it('takes no focus for a Title that comes after the reader moved on', async () => {
      const { item, input, detail, addTitle, removeTitle } = render(true)
      removeTitle()
      await press(item('a'))
      expect(document.activeElement).toBe(detail)
      input.focus()
      addTitle()
      expect(document.activeElement).toBe(input)
    })

    it('falls back to the last focused element of the List, then to the List', async () => {
      const { list, item, removeItem, back } = render(true)
      const row = document.createElement('button')
      list.append(row)
      await press(item('a'))
      removeItem('a')
      await press(back)
      expect(document.activeElement).toBe(list)
      row.focus()
      await press(item('b'))
      row.focus()
      await press(back)
      expect(document.activeElement).toBe(item('b'))
    })

    it('returns to a row of the app with no Item for the value', async () => {
      const { list, title, back, update } = render(true, {
        items: [],
        options: { value: null },
      })
      const rows = [document.createElement('button'), document.createElement('button')]
      list.append(...rows)
      rows[1].focus()
      update({ value: 'row' })
      await settle()
      expect(document.activeElement).toBe(title)
      back.focus()
      update({ value: null })
      await settle()
      expect(document.activeElement).toBe(rows[1])
    })

    it('uses `initialFocus` and `finalFocus`', async () => {
      const target = addInput()
      const rendered = render(true, {
        options: { initialFocus: () => rendered.input, finalFocus: { current: target } },
      })
      const { item, input, back } = rendered
      await press(item('a'))
      expect(document.activeElement).toBe(input)
      await press(back)
      expect(document.activeElement).toBe(target)
      rendered.update({ initialFocus: false, finalFocus: false })
      await press(item('b'))
      expect(document.activeElement).toBe(item('b'))
      await press(back)
      expect(document.activeElement).toBe(back)
    })
  })

  describe('focus side by side', () => {
    it('stays through a press and a controlled change', async () => {
      const { root, item, update } = render(false, { options: { value: null } })
      item('a').focus()
      update({ value: 'a' })
      await settle()
      expect(root.dataset.view).toBe('detail')
      expect(document.activeElement).toBe(item('a'))
      update({ value: null })
      await settle()
      expect(document.activeElement).toBe(item('a'))
    })

    it('is repaired when the change removed the element that had it', async () => {
      const { title, detail, item, update } = render(false, { options: { value: 'a' } })
      const addDelete = () => {
        const button = document.createElement('button')
        detail.append(button)
        button.focus()
        return button
      }
      const first = addDelete()
      update({ value: 'b' })
      first.remove()
      await settle()
      expect(document.activeElement).toBe(title)
      const second = addDelete()
      update({ value: null })
      second.remove()
      await settle()
      expect(document.activeElement).toBe(item('b'))
    })
  })

  describe('focus when the layout changes', () => {
    it('leaves the pane that hides, for the Title or the list', () => {
      const open = render(false, { options: { defaultValue: 'a' } })
      open.item('c').focus()
      resize(true)
      expect(document.activeElement).toBe(open.title)
      resize(false)
      expect(document.activeElement).toBe(open.title)
      open.unmount()
      const closed = render(false)
      closed.item('c').focus()
      closed.input.focus()
      resize(true)
      expect(document.activeElement).toBe(closed.item('c'))
    })

    it('leaves the Back a wider layout hides, for the Title', () => {
      const { root, back, title } = render(true, { options: { defaultValue: 'a' } })
      back.focus()
      resize(false)
      expect(root.hasAttribute('data-stacked')).toBe(false)
      expect(document.activeElement).toBe(title)
    })

    it('moves nothing after the reader left the pane that hides', async () => {
      const { root, item, note } = render(false, { options: { defaultValue: 'b' } })
      item('a').focus()
      item('a').blur()
      await settle()
      resize(true)
      expect(root.dataset.stacked).toBe('')
      expect(document.activeElement).toBe(document.body)
      resize(false)
      item('a').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await settle()
      note.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      resize(true)
      expect(root.dataset.view).toBe('detail')
      expect(root.dataset.stacked).toBe('')
      expect(document.activeElement).toBe(document.body)
    })

    it('waits for a layout when the value changes in a hidden Root', async () => {
      const { root, item, title, update } = render(true, { options: { value: null } })
      item('a').focus()
      layout.hidden = true
      Resizes.run()
      update({ value: 'a' })
      await settle()
      expect(root.dataset.view).toBe('detail')
      expect(document.activeElement).toBe(item('a'))
      layout.hidden = false
      Resizes.run()
      expect(document.activeElement).toBe(title)
    })

    it('stays in the pane that is kept, and moves nothing when focus is elsewhere', () => {
      const { root, input } = render(false, { options: { defaultValue: 'a' } })
      input.focus()
      resize(true)
      expect(root.dataset.stacked).toBe('')
      expect(document.activeElement).toBe(input)
      resize(false)
      const outside = addInput()
      outside.focus()
      resize(true)
      expect(root.dataset.stacked).toBe('')
      expect(document.activeElement).toBe(outside)
    })
  })
})
