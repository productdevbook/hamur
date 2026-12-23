// @vitest-environment jsdom
// @vitest-environment-options {"pretendToBeVisual": true}
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { SOURCES, renderCitation } from '../citation-fixture'

type Rendered = ReturnType<typeof renderCitation>

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('Citation through bindPart', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let citation: typeof import('../../src/citation')
  let warn: ReturnType<typeof vi.spyOn>
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    citation = await import('../../src/citation')
  })
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(async () => {
    vi.useRealTimers()
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    await settle()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    ;(await import('@hamur/ui-utils/warn')).reset()
  })

  const render = (given?: Parameters<typeof renderCitation>[2]) => {
    const rendered = renderCitation(k, citation.citationPrimitive, given)
    cleanups.push(rendered.unmount)
    return rendered
  }
  const evaluate = (slot: string, props: object, options: object = {}) => {
    const instance = k.kernel.createInstance(citation.citationPrimitive, {
      host: k.testHost.host('server'),
      options: { sources: SOURCES, baseId: 'root', ...options } as never,
    })
    const result = instance.part(slot as never, props as never).evaluate(props as never)
    return { ...result, instance }
  }
  const shown = ({ pages }: Rendered) =>
    pages.filter((page) => page.isConnected && !page.hasAttribute('hidden')).map((page) => page.id)
  const rendered = ({ pages }: Rendered) => pages.filter((page) => page.isConnected).length
  const mouse = (element: Element, type: string, init: object = {}) =>
    element.dispatchEvent(
      new (type.startsWith('pointer') ? PointerEvent : MouseEvent)(type, {
        bubbles: !type.endsWith('enter') && !type.endsWith('leave'),
        cancelable: true,
        pointerType: 'mouse',
        ...init,
      } as object),
    )
  const press = (element: Element, pointerType = 'mouse') => {
    mouse(element, 'pointerdown', { pointerType })
    mouse(element, 'mousedown')
    mouse(element, 'click', { detail: 1 })
  }
  const hover = (element: Element) => {
    mouse(element, 'pointerenter')
    mouse(element, 'mouseenter')
    mouse(element, 'mousemove')
  }
  const waitForFocus = (element: Element) =>
    vi.waitFor(() => expect(document.activeElement).toBe(element))

  describe('server rendering', () => {
    it.each([
      { name: 'one source', sources: 'b', label: 'Source 2: Beta', text: '2', count: '1' },
      { name: 'two sources', sources: ['c', 'a'], label: 'Sources 1, 3', text: '1, 3', count: '2' },
      { name: 'a run', sources: ['a', 'b', 'c'], label: 'Sources 1–3', text: '1–3', count: '3' },
    ])('names a Trigger with $name', ({ sources, label, text, count }) => {
      const { attrs, instance } = evaluate('trigger', { key: 'm', sources })
      expect(attrs['aria-label']).toBe(label)
      expect(attrs['data-count']).toBe(count)
      expect(attrs['aria-haspopup']).toBe('dialog')
      expect(attrs['aria-expanded']).toBe('false')
      expect(
        citation.getCitationText('trigger', instance.state, instance.options, { sources }),
      ).toBe(text)
    })

    it('links a NoteRef to the entry of its source', () => {
      const { attrs } = evaluate('noteRef', { key: 'm', source: 'b' })
      expect(attrs['aria-label']).toBe('Note 2')
      expect(attrs.href).toBe('#root-source-2')
      const entry = evaluate('listItem', { key: 'b', source: 'b' })
      expect(entry.attrs.id).toBe('root-source-2')
      expect(entry.attrs.value).toBe('2')
      expect(entry.attrs.tabindex).toBe('-1')
    })

    it('has no back link without references', () => {
      expect(evaluate('backLink', { key: 'x', source: 'a' }).present).toBe(false)
    })

    it('has the back links and the marker ids of references', () => {
      const references = ['a', ['b', 'a'], 'c']
      const back = (source: string, reference?: number) =>
        evaluate('backLink', { key: 'x', source, reference }, { references })
      expect(back('a', 1).attrs.href).toBe('#root-ref-1-1')
      expect(back('a', 2).attrs.href).toBe('#root-ref-1-2')
      expect(back('a', 2).attrs['aria-label']).toBe('Back to text, reference b')
      expect(back('a', 3).present).toBe(false)
      expect(back('b').attrs.href).toBe('#root-ref-1-2')
      expect(back('b').attrs['aria-label']).toBe('Back to text')
      expect(evaluate('listItem', { key: 'a', source: 'a' }, { references }).state).toMatchObject({
        references: 2,
      })

      const id = (slot: string, props: object) => evaluate(slot, props, { references }).attrs.id
      expect(id('trigger', { key: 'm', sources: ['a', 'b'], occurrence: 2 })).toBe('root-ref-1-2')
      expect(id('noteRef', { key: 'm', source: 'c' })).toBe('root-ref-3-1')
      expect(id('noteRef', { key: 'm', source: 'a' })).toBe('m')
      expect(id('noteRef', { key: 'm', id: 'mine', source: 'c' })).toBe('mine')
    })

    it("links back to the author's marker id that references name", () => {
      const references = ['a', { sources: ['a', 'b'], id: 'claim' }, 'b']
      const back = (source: string, reference: number) =>
        evaluate('backLink', { key: 'x', source, reference }, { references }).attrs.href
      expect(back('a', 1)).toBe('#root-ref-1-1')
      expect(back('a', 2)).toBe('#claim')
      expect(back('b', 1)).toBe('#claim')
      expect(back('b', 2)).toBe('#root-ref-2-1')
    })
  })

  describe('labels', () => {
    it("lets the author's name win", () => {
      expect(
        evaluate('trigger', { key: 'm', sources: 'a', 'aria-label': 'Mine' }).attrs['aria-label'],
      ).toBe('Mine')
    })

    it('leaves the name to the text for an empty label', () => {
      const { attrs } = evaluate('noteRef', { key: 'm', source: 'a' }, { labels: { note: '' } })
      expect(attrs['aria-label']).toBe(undefined)
    })
  })

  describe('an unknown source', () => {
    it('renders a Trigger as text and warns', async () => {
      const { attrs, instance } = evaluate('trigger', { key: 'm', sources: 'x' })
      expect(attrs).toMatchObject({ id: 'm', 'data-unresolved': '', 'data-count': '0' })
      expect(attrs['aria-haspopup']).toBe(undefined)
      expect(attrs.tabindex).toBe(undefined)
      expect(citation.getCitationTriggerTag(instance.options, { sources: 'x' })).toBe('span')
      expect(citation.getCitationTriggerTag(instance.options, { sources: 'a' })).toBe('button')
      expect(evaluate('noteRef', { key: 'm', source: 'x' }).attrs.href).toBe(undefined)

      const parts = render({ markers: [{ key: 'm1', sources: 'x' }] })
      press(parts.markers[0].element)
      expect(parts.instance.state.open).toBe(false)
      await settle()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('"x"'))
    })

    it('does not follow a NoteRef to an entry of its id, nor link the entry back', async () => {
      const onNavigate = vi.fn()
      const parts = render({ options: { onNavigate }, markers: [{ key: 'n1', source: 'a' }] })
      const [{ element }] = parts.markers
      await settle()
      expect(parts.entries[0].backLinks[0].isConnected).toBe(true)

      parts.instance.update({ sources: SOURCES.slice(1), baseId: 'root', onNavigate } as never)
      element.click()

      expect(element.hasAttribute('href')).toBe(false)
      expect(onNavigate).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(document.body)
      expect(parts.entries[0].backLinks[0].isConnected).toBe(false)
    })

    it('opens once its source arrives', () => {
      const parts = render({ markers: [{ key: 'm1', sources: 'x' }] })
      const [{ element }] = parts.markers
      parts.instance.update({
        sources: [...SOURCES, { id: 'x', title: 'Late' }],
        baseId: 'root',
      } as never)
      expect(element.getAttribute('aria-label')).toBe('Source 4: Late')
      expect(element.hasAttribute('data-unresolved')).toBe(false)
      press(element)
      expect(parts.instance.state.payload).toEqual([{ id: 'x', title: 'Late' }])
    })
  })

  describe('popup', () => {
    it('opens on a press with the focus on the popup, named by the Title', async () => {
      const parts = render()
      const [{ element }] = parts.markers
      element.focus()
      press(element)
      expect(element.getAttribute('aria-expanded')).toBe('true')
      await waitForFocus(parts.popup)
      expect(parts.popup.getAttribute('role')).toBe('dialog')
      expect(parts.popup.getAttribute('aria-labelledby')).toBe(parts.title.id)
      expect(parts.popup.hasAttribute('aria-describedby')).toBe(false)
      const { state, options } = parts.instance
      expect(citation.getCitationText('title', state, options)).toBe('Source 1')
    })

    it.each([
      { name: 'the popup for true', initialFocus: () => true, to: 'popup' as const },
      { name: 'the popup for null', initialFocus: () => null, to: 'popup' as const },
      {
        name: 'the element it returns',
        initialFocus: () => document.querySelector('[data-slot="citation-close"]'),
        to: 'close' as const,
      },
    ])('initialFocus gives the focus to $name', async ({ initialFocus, to }) => {
      const parts = render({ popup: { initialFocus } })
      press(parts.markers[0].element)
      await waitForFocus(parts[to])
    })

    it('opens on a touch press', () => {
      const parts = render()
      press(parts.markers[0].element, 'touch')
      expect(parts.instance.state.open).toBe(true)
    })

    it('returns the focus to the marker on Escape', async () => {
      const parts = render()
      const [{ element }] = parts.markers
      element.focus()
      press(element)
      await waitForFocus(parts.popup)
      parts.popup.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      expect(parts.instance.state.open).toBe(false)
      await waitForFocus(element)
    })

    it('opens after the hover delay without moving the focus', () => {
      vi.useFakeTimers()
      const parts = render()
      hover(parts.markers[0].element)
      vi.advanceTimersByTime(250)
      expect(parts.instance.state.open).toBe(false)
      vi.advanceTimersByTime(100)
      expect(parts.instance.state.open).toBe(true)
      vi.advanceTimersByTime(100)
      expect(document.activeElement).toBe(document.body)
    })

    it.each([
      { name: 'another marker leaves', leaves: 1, open: true },
      { name: 'the hovered marker leaves', leaves: 0, open: false },
    ])('ends the hover delay with open $open when $name', ({ leaves, open }) => {
      vi.useFakeTimers()
      const parts = render({
        markers: [
          { key: 'm1', sources: 'a' },
          { key: 'm2', sources: 'b' },
        ],
      })
      hover(parts.markers[0].element)
      vi.advanceTimersByTime(250)
      expect(parts.instance.state.open).toBe(false)
      parts.markers[leaves].unmount()
      vi.advanceTimersByTime(100)
      expect(parts.instance.state.open).toBe(open)
    })

    it('unmounts through actionsRef after preventUnmountOnClose', async () => {
      const actionsRef = { current: null as null | { unmount(): void } }
      const parts = render({
        options: {
          actionsRef,
          onOpenChange: (open: boolean, details: { preventUnmountOnClose(): void }) => {
            if (!open) details.preventUnmountOnClose()
          },
        },
      })
      press(parts.markers[0].element)
      await waitForFocus(parts.popup)
      parts.close.click()
      expect(parts.instance.state.open).toBe(false)
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(parts.popup.isConnected).toBe(true)
      actionsRef.current!.unmount()
      await vi.waitFor(() => expect(parts.popup.isConnected).toBe(false))
    })

    it('stays open on a click soon after a hover open', () => {
      vi.useFakeTimers()
      const parts = render()
      const [{ element }] = parts.markers
      hover(element)
      vi.advanceTimersByTime(350)
      expect(parts.instance.state.open).toBe(true)
      press(element)
      expect(parts.instance.state.open).toBe(true)
    })

    it('does not open on hover with openOnHover false', () => {
      vi.useFakeTimers()
      const parts = render({ markers: [{ key: 'm1', sources: 'a', openOnHover: false }] })
      hover(parts.markers[0].element)
      vi.advanceTimersByTime(1000)
      expect(parts.instance.state.open).toBe(false)
    })

    it('does not open when the marker gets the focus', async () => {
      const parts = render()
      parts.markers[0].element.focus()
      await settle()
      expect(document.activeElement).toBe(parts.markers[0].element)
      expect(parts.instance.state.open).toBe(false)
    })

    it('closes when the open marker is removed', async () => {
      const parts = render({
        markers: [
          { key: 'm1', sources: 'a' },
          { key: 'm2', sources: 'b' },
        ],
      })
      press(parts.markers[0].element)
      expect(parts.instance.state.open).toBe(true)
      parts.markers[1].unmount()
      await settle()
      expect(parts.instance.state.open).toBe(true)
      parts.markers[0].unmount()
      await settle()
      expect(parts.instance.state.open).toBe(false)
    })

    it('stays open while markers and sources are appended', async () => {
      const parts = render({ markers: [{ key: 'm1', sources: ['a', 'x'] }] })
      press(parts.markers[0].element)
      expect(parts.previous.isConnected).toBe(false)
      parts.addMarker({ key: 'm2', sources: 'b' })
      parts.instance.update({
        sources: [...SOURCES, { id: 'x', title: 'Late' }],
        baseId: 'root',
      } as never)
      await settle()
      expect(parts.instance.state.open).toBe(true)
      expect(parts.previous.isConnected).toBe(true)
      expect(shown(parts)).toEqual([parts.pages[0].id])
    })
  })

  describe('pager', () => {
    it('renders nothing with one source', () => {
      const parts = render()
      press(parts.markers[0].element)
      expect(rendered(parts)).toBe(1)
      expect(parts.previous.isConnected).toBe(false)
      expect(parts.next.isConnected).toBe(false)
    })

    it('pages with a stop at each bound and announces only a change', () => {
      const parts = render({ markers: [{ key: 'm1', sources: ['a', 'b', 'c'] }] })
      press(parts.markers[0].element)
      expect(rendered(parts)).toBe(3)
      expect(parts.pages[0].hasAttribute('hidden')).toBe(false)
      expect(parts.previous.getAttribute('aria-disabled')).toBe('true')
      expect(parts.previous.hasAttribute('disabled')).toBe(false)
      expect(parts.previous.getAttribute('aria-label')).toBe('Previous source')
      expect(parts.status.textContent).toBe('')

      parts.previous.click()
      expect(parts.status.textContent).toBe('')
      parts.next.click()
      expect(parts.status.textContent).toBe('2 of 3')
      expect(parts.pages[0].hasAttribute('hidden')).toBe(true)
      expect(parts.pages[1].hasAttribute('data-active')).toBe(true)
      parts.next.focus()
      parts.next.click()
      parts.next.click()
      expect(parts.status.textContent).toBe('3 of 3')
      expect(parts.next.getAttribute('aria-disabled')).toBe('true')
      expect(document.activeElement).toBe(parts.next)
      expect(parts.listLink.getAttribute('href')).toBe('#root-source-3')
    })

    const two = () =>
      render({
        markers: [
          { key: 'm1', sources: ['a', 'b'] },
          { key: 'm2', sources: ['b', 'c'] },
        ],
      })

    it('starts at the first source of another marker, by press', () => {
      const parts = two()
      press(parts.markers[0].element)
      parts.next.click()
      expect(parts.pages[1].hasAttribute('hidden')).toBe(false)
      press(parts.markers[1].element)
      expect(parts.instance.state.open).toBe(true)
      expect(citation.getCitationPages(parts.instance.state).source?.id).toBe('b')
      expect(citation.getCitationPages(parts.instance.state).index).toBe(0)
      expect(parts.status.textContent).toBe('')
      expect(parts.pages[0].isConnected).toBe(false)
    })

    it('starts at the first source of another marker, by hover', () => {
      vi.useFakeTimers()
      const parts = two()
      hover(parts.markers[0].element)
      vi.advanceTimersByTime(350)
      parts.next.click()
      expect(citation.getCitationPages(parts.instance.state).index).toBe(1)
      mouse(parts.markers[0].element, 'mouseleave', { relatedTarget: document.body })
      hover(parts.markers[1].element)
      vi.advanceTimersByTime(1000)
      expect(parts.instance.state.activeTrigger.value).toBe('m2')
      expect(citation.getCitationPages(parts.instance.state).index).toBe(0)
    })

    it('starts over when the same marker opens again', () => {
      const parts = two()
      const [{ element }] = parts.markers
      press(element)
      parts.next.click()
      expect(citation.getCitationPages(parts.instance.state).index).toBe(1)
      parts.close.click()
      expect(parts.instance.state.open).toBe(false)
      press(element)
      expect(parts.instance.state.open).toBe(true)
      expect(citation.getCitationPages(parts.instance.state).index).toBe(0)
      expect(parts.status.textContent).toBe('')
    })
  })

  describe('navigation', () => {
    const notes = [
      { key: 'n1', source: 'a' },
      { key: 'n2', source: 'b' },
      { key: 'n3', source: 'a' },
    ]

    it('closes the popup from ListLink and leaves the focus on the entry', async () => {
      const reasons: string[] = []
      const parts = render({
        options: {
          onOpenChange: (_: boolean, details: { reason: string }) => reasons.push(details.reason),
        },
      })
      const [{ element }] = parts.markers
      element.focus()
      press(element)
      await waitForFocus(parts.popup)
      parts.listLink.click()
      expect(parts.instance.state.open).toBe(false)
      expect(reasons).toEqual(['trigger-press', 'link-press'])
      const entry = parts.entries[0].element
      expect(document.activeElement).toBe(entry)
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(parts.popup.isConnected).toBe(false)
      expect(document.activeElement).toBe(entry)
      expect(entry.hasAttribute('data-active')).toBe(true)

      parts.entries[0].backLinks[0].click()
      expect(document.activeElement).toBe(element)
      // The browser follows the href after the click and gives the marker the focus once more.
      await new Promise((resolve) => setTimeout(resolve, 50))
      press(element)
      await waitForFocus(parts.popup)
      parts.close.click()
      await waitForFocus(element)
    })

    it('goes back to the marker last used, else to the first', async () => {
      const parts = render({ markers: notes })
      await settle()
      const [back] = parts.entries[0].backLinks
      expect(back.getAttribute('href')).toBe('#n1')
      back.click()
      expect(document.activeElement).toBe(parts.markers[0].element)

      parts.markers[2].element.click()
      expect(document.activeElement).toBe(parts.entries[0].element)
      expect(back.getAttribute('href')).toBe('#n3')
      back.click()
      expect(document.activeElement).toBe(parts.markers[2].element)
    })

    it('links each reference in document order, whatever order they mount in', async () => {
      const parts = render({
        markers: notes,
        backLinks: [1, 2, 3].map((reference) => ({ reference })),
      })
      const { element } = parts.addMarker({ key: 'n0', source: 'a' })
      parts.text.prepend(element)
      await settle()
      const { backLinks } = parts.entries[0]
      expect(backLinks.map((link) => link.getAttribute('href'))).toEqual(['#n0', '#n1', '#n3'])
      expect(backLinks[2].getAttribute('aria-label')).toBe('Back to text, reference c')
      backLinks[2].click()
      expect(document.activeElement).toBe(parts.markers[2].element)
      expect(parts.entries[1].backLinks.map((link) => link.isConnected)).toEqual([
        true,
        false,
        false,
      ])
    })

    it('marks the pair until a press outside it', () => {
      const parts = render({ markers: notes })
      const active = () =>
        [...parts.markers.map((marker) => marker.element), ...parts.entries.map((e) => e.element)]
          .filter((element) => element.hasAttribute('data-active'))
          .map((element) => element.id)
      parts.markers[0].element.click()
      expect(active()).toEqual(['n1', 'root-source-1'])
      parts.markers[1].element.click()
      expect(active()).toEqual(['n2', 'root-source-2'])
      mouse(parts.entries[1].element, 'pointerdown')
      expect(active()).toEqual(['n2', 'root-source-2'])
      mouse(document.body, 'pointerdown')
      expect(active()).toEqual([])
    })

    it.each([
      { type: 'note', link: (p: Rendered) => p.markers[0].element },
      { type: 'back', link: (p: Rendered) => p.entries[0].backLinks[0] },
    ])('reports a $type navigation, which preventDefault stops', async ({ type, link }) => {
      const onNavigate = vi.fn((details: { event: Event }) => details.event.preventDefault())
      const parts = render({ options: { onNavigate }, markers: notes })
      await settle()
      expect(mouse(link(parts), 'click')).toBe(false)
      expect(onNavigate).toHaveBeenCalledTimes(1)
      expect(onNavigate.mock.calls[0][0]).toMatchObject({ type, source: 'a', reason: 'link-press' })
      expect(document.activeElement).toBe(document.body)
    })

    it('keeps the popup open when a list navigation is stopped', () => {
      const onNavigate = vi.fn((details: { event: Event }) => details.event.preventDefault())
      const parts = render({ options: { onNavigate } })
      press(parts.markers[0].element)
      parts.listLink.click()
      expect(onNavigate.mock.calls[0][0]).toMatchObject({ type: 'list', source: 'a' })
      expect(parts.instance.state.open).toBe(true)
    })

    it('leaves a modified click to the browser', () => {
      const onNavigate = vi.fn()
      const parts = render({ options: { onNavigate }, markers: notes })
      const [{ element }] = parts.markers
      const native = vi.fn((event: Event) => event.preventDefault())
      document.body.addEventListener('click', native, { once: true })
      mouse(element, 'click', { ctrlKey: true })
      expect(native).toHaveBeenCalledTimes(1)
      expect(onNavigate).not.toHaveBeenCalled()
      element.click()
      expect(onNavigate).toHaveBeenCalledTimes(1)
    })
  })

  describe('definition', () => {
    it('has an element and a docs entry for every slot', () => {
      const slots = Object.keys(citation.citationPrimitive.slots)
      expect(Object.keys(citation.citationTags).toSorted()).toEqual(slots.toSorted())
      const { parts } = citation.citationDocs
      const documented = Object.values(parts).flatMap((part) => ('slot' in part ? [part.slot] : []))
      expect(documented.toSorted()).toEqual(slots.toSorted())
    })
  })
})
