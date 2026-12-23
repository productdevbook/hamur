// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { loadSearchHighlight, renderSearchHighlight } from '../search-highlight-fixture'
import type { LoadedSearchHighlight } from '../search-highlight-fixture'

class FakeHighlight extends Set<Range> {
  priority = 0
}

const isJSDOM = typeof navigator !== 'undefined' && /jsdom/.test(navigator.userAgent)

describe.skipIf(!isJSDOM)('searchHighlightPrimitive', () => {
  let s: LoadedSearchHighlight
  let highlights: Map<string, FakeHighlight>
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    s = await loadSearchHighlight(loadKernel)
  })
  beforeEach(() => {
    vi.useFakeTimers()
    highlights = new Map()
    vi.stubGlobal('CSS', { highlights })
    vi.stubGlobal('Highlight', FakeHighlight)
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    vi.unstubAllGlobals()
    vi.useRealTimers()
    document.body.innerHTML = ''
    document.documentElement.lang = ''
  })

  const render = (
    html: string,
    options: Record<string, unknown> = {},
    given?: Parameters<typeof renderSearchHighlight>[3],
  ) => {
    const rendered = renderSearchHighlight(s, html, options, given)
    cleanups.push(rendered.unmount)
    return rendered
  }
  const marked = (name = 'search-highlight') =>
    [...(highlights.get(name) ?? [])].map((range) => range.toString())
  const current = () => [...(highlights.get('search-highlight-current') ?? [])][0]
  /** The mutation observer's microtask, then the frame it asks for. */
  const mutate = async (change: () => void) => {
    change()
    await Promise.resolve()
    vi.advanceTimersByTime(20)
  }

  it('marks what is typed and changes no DOM', () => {
    const html = '<p>One <b>c</b>at</p><p>two cats</p>'
    const { type, content, root, instance, countText } = render(html)
    expect(root.hasAttribute('data-searching')).toBe(false)
    expect(countText()).toBe('')
    type('cat')
    expect(marked()).toEqual(['cat', 'cat'])
    expect(current().startContainer.parentElement!.localName).toBe('b')
    expect(instance.state.index).toBe(0)
    expect(countText()).toBe('1/2')
    expect(root.hasAttribute('data-searching')).toBe(true)
    expect(content.innerHTML).toBe(html)
    type('dog')
    expect(marked()).toEqual([])
    expect(countText()).toBe('No results')
    expect(root.hasAttribute('data-no-results')).toBe(true)
    type('')
    expect(countText()).toBe('')
    expect(root.hasAttribute('data-no-results')).toBe(false)
  })

  it('renders nothing found on the server', () => {
    const instance = s.kernel.createInstance(s.searchHighlightPrimitive, {
      host: s.testHost.host('server'),
      options: { defaultQuery: 'cat' },
    })
    const root = s.testHost.render(instance, 'root')
    expect(root.result.attrs['data-searching']).toBe('')
    expect(root.result.attrs['data-no-results']).toBeUndefined()
    expect(s.searchHighlightCountText(instance.state, instance.options)).toBe('')
    const next = s.testHost.render(instance, 'next').result.attrs
    expect(next['aria-disabled']).toBe('true')
    expect(next.disabled).toBeUndefined()
    expect(next['aria-label']).toBe('Next match')
  })

  it('steps with Enter and Shift+Enter, and wraps', () => {
    const onIndexChange = vi.fn()
    const { type, press, instance } = render('<p>cat cat cat</p>', { onIndexChange })
    type('cat')
    expect(onIndexChange.mock.calls[0][0]).toBe(0)
    expect(onIndexChange.mock.calls[0][1].reason).toBe('query')
    press('Enter')
    expect(instance.state.index).toBe(1)
    expect(onIndexChange.mock.calls[1][1].reason).toBe('keyboard')
    expect(onIndexChange.mock.calls[1][1].range.startOffset).toBe(4)
    expect(current().startOffset).toBe(4)
    press('Enter')
    press('Enter')
    expect(instance.state.index).toBe(0)
    press('Enter', { shiftKey: true })
    expect(instance.state.index).toBe(2)
  })

  it('stops at the ends without loop, with a button that keeps the focus', () => {
    const { type, press, instance, next, previous } = render('<p>cat cat</p>', { loop: false })
    type('cat')
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect(next.hasAttribute('aria-disabled')).toBe(false)
    next.focus()
    next.click()
    expect(instance.state.index).toBe(1)
    expect(next.getAttribute('aria-disabled')).toBe('true')
    expect(next.hasAttribute('data-disabled')).toBe(true)
    expect(next.hasAttribute('disabled')).toBe(false)
    expect(document.activeElement).toBe(next)
    next.click()
    press('Enter')
    expect(instance.state.index).toBe(1)
  })

  it('reports the buttons and the actions', () => {
    const onIndexChange = vi.fn()
    const actionsRef = { current: null as any }
    const rendered = render('<p>cat cat cat</p>', { onIndexChange, actionsRef })
    rendered.type('cat')
    onIndexChange.mockClear()
    rendered.next.click()
    rendered.previous.click()
    actionsRef.current.next()
    actionsRef.current.previous()
    actionsRef.current.goTo(2)
    actionsRef.current.goTo(3)
    expect(onIndexChange.mock.calls.map(([index, { reason }]) => [index, reason])).toEqual([
      [1, 'next-press'],
      [0, 'previous-press'],
      [1, 'imperative-action'],
      [0, 'imperative-action'],
      [2, 'imperative-action'],
    ])
    expect(onIndexChange.mock.calls[0][1].trigger).toBe(rendered.next)
    rendered.unmount()
    expect(actionsRef.current).toBeNull()
  })

  it('stays where it is when a step is canceled', () => {
    const { type, press, instance, status } = render('<p>cat cat</p>', {
      onIndexChange: (_: number, details: any) => details.reason === 'keyboard' && details.cancel(),
    })
    type('cat')
    press('Enter')
    expect(instance.state.index).toBe(0)
    expect(current().startOffset).toBe(0)
    expect(status.textContent).toBe('')
  })

  it('announces the results once typing pauses, and a step at once', () => {
    const { type, press, status } = render('<p>one cat</p><p>two cats</p>')
    type('ca')
    vi.advanceTimersByTime(400)
    type('cat')
    vi.advanceTimersByTime(400)
    expect(status.textContent).toBe('')
    vi.advanceTimersByTime(100)
    expect(status.textContent).toBe('2 results')
    press('Enter')
    expect(status.textContent).toBe('2 of 2: two cats')
    type('catx')
    vi.advanceTimersByTime(500)
    expect(status.textContent).toBe('No results')
    type('')
    expect(status.textContent).toBe('')
  })

  it('does not announce the results after a step', () => {
    const { type, press, status } = render('<p>cat</p>')
    type('cat')
    press('Enter')
    expect(status.textContent).toBe('1 of 1: cat')
    vi.advanceTimersByTime(1000)
    expect(status.textContent).toBe('1 of 1: cat')
  })

  it('keeps the current match when text comes before and after it, in silence', async () => {
    const onIndexChange = vi.fn()
    const onCountChange = vi.fn()
    const { type, press, content, status, instance } = render('<p>cat a</p><p>cat b</p>', {
      onIndexChange,
      onCountChange,
    })
    type('cat')
    press('Enter')
    const node = current().startContainer
    const said = status.textContent
    onIndexChange.mockClear()
    onCountChange.mockClear()
    await mutate(() => {
      content.insertAdjacentHTML('afterbegin', '<p>cat 0</p>')
      content.insertAdjacentHTML('beforeend', '<p>cat 9</p>')
    })
    expect(instance.state).toMatchObject({ index: 2, count: 4 })
    expect(current().startContainer).toBe(node)
    expect(onIndexChange.mock.calls[0][1].reason).toBe('content')
    expect(onCountChange).toHaveBeenCalledTimes(1)
    expect(onCountChange.mock.calls[0][0]).toBe(4)
    expect(onCountChange.mock.calls[0][1].reason).toBe('content')
    vi.advanceTimersByTime(1000)
    expect(status.textContent).toBe(said)
  })

  it('keeps the match in a text node that is written again', async () => {
    const { type, press, content, instance } = render('<p>cat cat</p>')
    type('cat')
    press('Enter')
    await mutate(() => {
      ;(content.querySelector('p')!.firstChild as Text).data = 'cat cat and cat'
    })
    expect(instance.state).toMatchObject({ index: 1, count: 3 })
  })

  it('stays on the match that text put before it in its node moves', async () => {
    const { type, press, content, instance } = render('<p>cat A cat B cat C</p>')
    type('cat')
    press('Enter')
    await mutate(() => (content.querySelector('p')!.firstChild as Text).insertData(0, 'cat X '))
    expect(instance.state).toMatchObject({ index: 2, count: 4 })
    await mutate(() => (content.querySelector('p')!.firstChild as Text).insertData(12, 'cat Y '))
    expect(instance.state).toMatchObject({ index: 3, count: 5 })
    expect(current().startOffset).toBe(18)
  })

  it('takes the nearest following match when the current one goes', async () => {
    const { type, press, content, instance } = render(
      '<p>cat a</p><p>cat b</p><p>cat c</p><p>cat d</p>',
    )
    type('cat')
    press('Enter')
    await mutate(() => content.children[1].remove())
    expect(instance.state).toMatchObject({ index: 1, count: 3 })
    expect(current().startContainer.textContent).toBe('cat c')
    await mutate(() => {
      content.children[2].remove()
      content.children[1].remove()
    })
    expect(instance.state).toMatchObject({ index: 0, count: 1 })
  })

  it('steps on content that changed in the same frame', () => {
    const { type, press, content, instance } = render('<p>cat</p>')
    type('cat')
    content.insertAdjacentHTML('beforeend', '<p>cat</p>')
    press('Enter')
    expect(instance.state).toMatchObject({ index: 1, count: 2 })
  })

  it('leaves the marks of another one on the page', () => {
    const first = render('<p>cat</p>')
    const second = render('<p>dog dog</p>')
    first.type('cat')
    second.type('dog')
    expect(marked()).toEqual(['cat', 'dog', 'dog'])
    first.type('')
    expect(marked()).toEqual(['dog', 'dog'])
    first.type('cat')
    second.unmount()
    expect(marked()).toEqual(['cat'])
    first.unmount()
    expect(highlights.size).toBe(0)
  })

  it('works without the Highlight API', () => {
    vi.stubGlobal('CSS', {})
    const { type, press, instance } = render('<p>cat cat</p>')
    type('cat')
    press('Enter')
    expect(instance.state).toMatchObject({ index: 1, count: 2 })
  })

  it('leaves out what has data-search-highlight-ignore', () => {
    const { type, instance } = render('<p><i data-search-highlight-ignore>1</i>1</p>')
    type('1')
    expect(instance.state.count).toBe(1)
  })

  it.each(['hidden', 'inert', 'data-search-highlight-ignore'])(
    'searches nothing while the Content is %s',
    async (attribute) => {
      const { type, content, instance } = render('<p>cat</p>')
      type('cat')
      expect(instance.state.count).toBe(1)
      await mutate(() => content.setAttribute(attribute, ''))
      expect(instance.state.count).toBe(0)
      await mutate(() => content.removeAttribute(attribute))
      expect(instance.state.count).toBe(1)
    },
  )

  it('lets go of a Content that is taken away, and searches the next one', async () => {
    const onCountChange = vi.fn()
    const { type, press, instance, countText, status, content, removeContent, addContent } = render(
      '<p>cat cat</p>',
      { onCountChange },
    )
    type('cat')
    press('Enter')
    type('cat ')
    removeContent()
    vi.advanceTimersByTime(1000)
    expect(instance.state).toMatchObject({ index: -1, count: 0 })
    expect(onCountChange.mock.calls.at(-1)![0]).toBe(0)
    expect(countText()).toBe('')
    expect(status.textContent).toBe('2 of 2: cat cat')
    press('Enter')
    expect(instance.state.index).toBe(-1)
    content.innerHTML = '<p>one cat and two</p>'
    addContent()
    expect(instance.state).toMatchObject({ index: 0, count: 1 })
    expect(marked()).toEqual(['cat '])
  })

  describe('work', () => {
    const lines = (count: number) =>
      Array.from({ length: count }, (_, index) => `<p>line ${index}</p>`).join('')

    it('reads the Content once for the queries typed, and a change alone', async () => {
      const { type, content, instance } = render(lines(100))
      const spy = vi.spyOn(window, 'getComputedStyle')
      cleanups.push(() => spy.mockRestore())
      /** How many paragraphs were read since the last call. */
      const read = () => {
        const count = spy.mock.calls.filter(([element]) => element.localName === 'p').length
        spy.mockClear()
        return count
      }
      type('l')
      expect(read()).toBeGreaterThan(99)
      type('li')
      type('lin')
      // The one it scrolls to.
      expect(read()).toBeLessThan(3)
      await mutate(() => content.insertAdjacentHTML('beforeend', '<p>line <b>100</b></p>'))
      expect(instance.state.count).toBe(101)
      expect(read()).toBe(1)
      await mutate(() => {
        ;(content.children[3].firstChild as Text).data = 'lane'
      })
      expect(instance.state.count).toBe(100)
      expect(read()).toBe(0)
    })

    it('reads the Content again for a new search, and when it is told to', () => {
      const actionsRef = { current: null as any }
      const { type, content, instance } = render('<p>cat</p><p>cat</p>', { actionsRef })
      type('cat')
      expect(instance.state.count).toBe(2)
      content.querySelector('p')!.style.display = 'none'
      actionsRef.current.refresh()
      expect(instance.state.count).toBe(1)
      content.querySelector('p')!.style.display = ''
      type('')
      type('cat')
      expect(instance.state.count).toBe(2)
    })

    it('makes one segmenter for a search of many rows', () => {
      const made = vi.fn()
      const { Segmenter } = Intl
      vi.stubGlobal('Intl', {
        ...Intl,
        Segmenter: class extends Segmenter {
          constructor(...given: ConstructorParameters<typeof Segmenter>) {
            super(...given)
            made()
          }
        },
      })
      const { type, instance } = render('', {
        wholeWord: true,
        source: { count: 200, getText: () => 'caf\u00e9 cat', scrollToIndex() {} },
      })
      type('cat')
      expect(instance.state.count).toBe(200)
      expect(made.mock.calls.length).toBeLessThan(3)
    })
  })

  it('searches again when an option changes', () => {
    const { type, update, instance } = render('<p>Cat caf\u00e9 cat concat</p>')
    type('cat')
    expect(instance.state.count).toBe(3)
    update({ caseSensitive: true })
    expect(instance.state.count).toBe(2)
    update({ caseSensitive: false, wholeWord: true })
    expect(instance.state.count).toBe(2)
    update({ wholeWord: false, minLength: 4 })
    expect(instance.state.count).toBe(0)
    type('cafe')
    expect(instance.state.count).toBe(1)
    update({ minLength: 1, accentSensitive: true })
    expect(instance.state.count).toBe(0)
  })

  it("lower-cases as the document's language does", () => {
    document.documentElement.lang = 'tr'
    const { type, update, instance } = render('<p>ISPARTA</p>')
    type('isparta')
    expect(instance.state.count).toBe(0)
    update({ locale: 'en' })
    expect(instance.state.count).toBe(1)
  })

  it('stops at maxMatches', () => {
    const { type, instance, countText } = render('<p>aaaaa</p>', { maxMatches: 3 })
    type('a')
    expect(instance.state).toMatchObject({ count: 3, limited: true })
    expect(countText()).toBe('1/3+')
    expect(marked()).toHaveLength(3)
  })

  it('reports that there are more than maxMatches, and that there are not', async () => {
    const onCountChange = vi.fn()
    const { type, content } = render('<p>a</p><p>a</p>', { maxMatches: 2, onCountChange })
    type('a')
    await mutate(() => content.insertAdjacentHTML('beforeend', '<p>a</p>'))
    await mutate(() => content.lastElementChild!.remove())
    expect(onCountChange.mock.calls.map(([count, { limited }]) => [count, limited])).toEqual([
      [2, false],
      [2, true],
      [2, false],
    ])
  })

  it('marks under another name', () => {
    const { type, update } = render('<p>cat</p>', { highlightName: 'find' })
    type('cat')
    expect([...highlights.keys()]).toEqual(['find', 'find-current'])
    expect(highlights.get('find-current')!.priority).toBe(1)
    update({ highlightName: 'other' })
    expect([...highlights.keys()]).toEqual(['other', 'other-current'])
    expect(marked('other')).toEqual(['cat'])
  })

  it('does not search in the middle of a composition', () => {
    const { input, type, instance } = render('<p>cat</p>')
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    type('cat')
    expect(instance.state.query).toBe('')
    expect(instance.state.count).toBe(0)
    input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
    expect(instance.state.count).toBe(1)
  })

  it('clears with Escape', () => {
    const onQueryChange = vi.fn()
    const { type, press, instance } = render('<p>cat</p>', { onQueryChange })
    type('cat')
    press('Escape')
    expect(instance.state).toMatchObject({ query: '', index: -1, count: 0 })
    expect(onQueryChange.mock.calls.at(-1)![1].reason).toBe('escape-key')
    expect(marked()).toEqual([])
  })

  describe('controlled', () => {
    const flush = () => vi.advanceTimersByTimeAsync(0)

    it('announces and marks a step once the app has taken it', async () => {
      const { type, press, instance, status } = render(
        '<p>cat a</p><p>cat b</p>',
        {},
        {
          controlled: true,
        },
      )
      type('cat')
      await flush()
      expect(instance.state).toMatchObject({ query: 'cat', index: 0, count: 2 })
      press('Enter')
      expect(status.textContent).toBe('')
      await flush()
      expect(instance.state.index).toBe(1)
      expect(status.textContent).toBe('2 of 2: cat b')
      expect(current().startContainer.textContent).toBe('cat b')
    })

    it('goes to an index the app sets', async () => {
      const { update, content } = render('<p>cat</p><details><summary>s</summary>cat</details>', {
        query: 'cat',
        index: 0,
      })
      update({ index: 1 })
      expect(content.querySelector('details')!.open).toBe(true)
      expect(current().startContainer.parentElement!.localName).toBe('details')
    })

    it('keeps the index the app refuses to change', async () => {
      const { press, content } = render('<p>cat</p><details><summary>s</summary>cat</details>', {
        query: 'cat',
        index: 0,
      })
      press('Enter')
      await flush()
      expect(current().startContainer.parentElement!.localName).toBe('p')
      expect(content.querySelector('details')!.open).toBe(false)
    })
  })

  describe('folds', () => {
    const html = '<p>cat</p><div hidden="until-found">cat</div>'

    it('counts a folded match, and opens it on the step to it', () => {
      const onReveal = vi.fn()
      const { type, press, content, instance } = render(html, { onReveal })
      const panel = content.querySelector('div')!
      const onBeforeMatch = vi.fn()
      content.addEventListener('beforematch', onBeforeMatch)
      type('cat')
      expect(instance.state.count).toBe(2)
      expect(onReveal).not.toHaveBeenCalled()
      press('Enter')
      expect(onBeforeMatch).toHaveBeenCalledTimes(1)
      expect(onBeforeMatch.mock.calls[0][0].target).toBe(panel)
      expect(panel.hasAttribute('hidden')).toBe(false)
      expect(onReveal.mock.calls).toEqual([[panel]])
    })

    it('opens nothing while typing, and the match it is on with the first Enter', () => {
      const { type, press, content, instance } = render(
        '<div hidden="until-found">cat</div><p>cat</p>',
      )
      type('cat')
      expect(instance.state.index).toBe(0)
      expect(content.querySelector('[hidden]')).not.toBeNull()
      press('Enter')
      expect(instance.state.index).toBe(0)
      expect(content.querySelector('[hidden]')).toBeNull()
      vi.advanceTimersByTime(50)
      press('Enter')
      expect(instance.state.index).toBe(1)
    })

    it('goes past a fold its owner keeps closed', () => {
      const { type, press, content, instance } = render(
        '<div hidden="until-found">cat</div><p>cat</p>',
      )
      const panel = content.querySelector('div')!
      panel.addEventListener('beforematch', () =>
        setTimeout(() => requestAnimationFrame(() => panel.setAttribute('hidden', 'until-found'))),
      )
      type('cat')
      press('Enter')
      vi.advanceTimersByTime(50)
      expect(panel.getAttribute('hidden')).toBe('until-found')
      expect(instance.state).toMatchObject({ index: 0, count: 2 })
      press('Enter')
      expect(instance.state.index).toBe(1)
    })
  })

  describe('folds without loop', () => {
    const only = '<details><summary>s</summary>cat</details>'

    it('opens the only match with Next, which then has nowhere to go', async () => {
      const { type, next, content, instance } = render(only, { loop: false })
      type('cat')
      expect(instance.state.index).toBe(0)
      expect(next.hasAttribute('aria-disabled')).toBe(false)
      next.click()
      expect(content.querySelector('details')!.open).toBe(true)
      await vi.advanceTimersByTimeAsync(100)
      expect(next.getAttribute('aria-disabled')).toBe('true')
      await mutate(() => content.querySelector('details')!.removeAttribute('open'))
      expect(next.hasAttribute('aria-disabled')).toBe(false)
    })

    it('has nowhere to go once the fold is refused', async () => {
      const { type, next, content } = render('<div hidden="until-found">cat</div>', { loop: false })
      const panel = content.querySelector('div')!
      panel.addEventListener('beforematch', () =>
        setTimeout(() => requestAnimationFrame(() => panel.setAttribute('hidden', 'until-found'))),
      )
      type('cat')
      expect(next.hasAttribute('aria-disabled')).toBe(false)
      next.click()
      await vi.advanceTimersByTimeAsync(100)
      expect(panel.getAttribute('hidden')).toBe('until-found')
      expect(next.getAttribute('aria-disabled')).toBe('true')
    })
  })

  describe('with a source', () => {
    const texts = ['cat', 'dog', 'cat and cat', 'bird', 'cat']
    const renderRows = (options: Record<string, unknown> = {}, shown = [0, 1]) => {
      const row = (index: number) => `<div data-index="${index}">${texts[index]}</div>`
      const scrollToIndex = vi.fn((index: number) => {
        requestAnimationFrame(() => {
          rendered.content.innerHTML = row(index)
        })
      })
      const rendered = render(shown.map(row).join(''), {
        source: { count: texts.length, getText: (index: number) => texts[index], scrollToIndex },
        ...options,
      })
      return { ...rendered, scrollToIndex }
    }

    it('counts every row and marks the rendered ones', () => {
      const { type, instance } = renderRows()
      type('cat')
      expect(instance.state).toMatchObject({ count: 4, index: 0 })
      expect(marked()).toEqual(['cat'])
    })

    it('renders the row of a match and takes the same one in it', async () => {
      const onIndexChange = vi.fn()
      const { type, press, scrollToIndex, status } = renderRows({ onIndexChange })
      type('cat')
      press('Enter')
      expect(scrollToIndex.mock.calls).toEqual([[2]])
      expect(onIndexChange.mock.calls.at(-1)![1].range).toBeUndefined()
      expect(status.textContent).toBe('2 of 4: cat and cat')
      await vi.advanceTimersByTimeAsync(100)
      expect(current().startOffset).toBe(0)
      press('Enter')
      expect(current().startOffset).toBe(8)
      expect(scrollToIndex).toHaveBeenCalledTimes(1)
    })

    it('leaves a row that never comes', async () => {
      const { type, press, instance, scrollToIndex } = renderRows()
      type('cat')
      scrollToIndex.mockImplementation(() => {})
      press('Enter')
      await vi.advanceTimersByTimeAsync(5000)
      expect(vi.getTimerCount()).toBe(0)
      expect(instance.state.index).toBe(1)
    })

    it('marks no match past maxMatches', () => {
      const { type, instance } = renderRows({ maxMatches: 2 }, [0, 2, 4])
      type('cat')
      expect(instance.state).toMatchObject({ count: 2, limited: true })
      expect(marked()).toEqual(['cat', 'cat'])
      expect([...highlights.get('search-highlight')!].map((range) => range.startOffset)).toEqual([
        0, 0,
      ])
    })

    it('goes for the row of the match that a change made current', async () => {
      const { type, press, update, content, instance } = renderRows()
      type('cat')
      const scrolled: number[] = []
      const sourceOf = (rows: string[]) => ({
        count: rows.length,
        getText: (index: number) => rows[index],
        scrollToIndex: (index: number) => {
          scrolled.push(index)
        },
      })
      update({ source: sourceOf(texts) })
      press('Enter')
      expect(scrolled).toEqual([2])
      update({ source: sourceOf(['cat', 'dog', 'bird', 'fish', 'cat']) })
      expect(instance.state).toMatchObject({ index: 1, count: 2 })
      expect(scrolled).toEqual([2, 4])
      content.innerHTML = '<div data-index="4">cat</div>'
      await vi.advanceTimersByTimeAsync(100)
      expect(current().startContainer.parentElement!.dataset.index).toBe('4')
      expect(vi.getTimerCount()).toBe(0)
    })

    it('keeps the match when rows are added', () => {
      const { type, press, update, instance } = renderRows()
      type('cat')
      press('Enter')
      const more = [...texts, 'cat']
      update({
        source: { count: more.length, getText: (index: number) => more[index], scrollToIndex() {} },
      })
      expect(instance.state).toMatchObject({ index: 1, count: 5 })
    })
  })

  it('keeps its match and its marks when it is bound again', () => {
    const onIndexChange = vi.fn()
    const { type, press, rebind, instance } = render('<p>cat cat</p>', { onIndexChange })
    type('cat')
    press('Enter')
    onIndexChange.mockClear()
    rebind()
    expect(instance.state).toMatchObject({ index: 1, count: 2 })
    expect(onIndexChange).not.toHaveBeenCalled()
    expect(marked()).toEqual(['cat', 'cat'])
    expect(current().startOffset).toBe(4)
  })

  it('starts on defaultIndex and announces nothing', () => {
    const { instance, status } = render('<p>cat cat cat</p>', {
      defaultQuery: 'cat',
      defaultIndex: 2,
    })
    expect(instance.state).toMatchObject({ index: 2, count: 3 })
    vi.advanceTimersByTime(1000)
    expect(status.textContent).toBe('')
  })
})
