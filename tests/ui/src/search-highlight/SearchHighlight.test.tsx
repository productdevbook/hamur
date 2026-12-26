import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent } from '@mui/internal-test-utils'
import { frames, reasons, settle, tick, values } from '../neutral/timing'
import {
  Controlled,
  Find,
  Folded,
  InAccordion,
  InField,
  InForm,
  Scrolled,
  Two,
  Virtualized,
  Windowed,
  byTestId,
  click,
  content,
  count,
  counted,
  current,
  currentIn,
  input,
  marked,
  next,
  ported,
  press,
  previous,
  priority,
  root,
  shown,
  spoken,
  status,
  type,
  useHighlights,
  useSearchClock,
} from './fixtures'

/**
 * The behavior tests of SearchHighlight. Upstream has no such part, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter and on the React mirror.
 */

// A custom element takes no `render` prop and no function as a child.
const customElementParts = customElements.get('hamur-search-highlight') != null

const needle = () => content().querySelector('p')!.textContent

describe.skipIf(!ported)('<SearchHighlight />', () => {
  const renderer = createRenderer()
  const { render, renderToString } = renderer
  useHighlights()

  describe('on a clock', () => {
    useSearchClock()

    describe('markup', () => {
      it('renders the parts with the status region as the last child of the Root', async () => {
        await render(<Find />)

        expect(root().lastElementChild).toBe(status())
        expect(status()).toHaveAttribute('aria-live', 'polite')
        expect(status()).toHaveAttribute('aria-atomic', 'true')
        expect(status().style.position).toBe('fixed')
        expect(spoken()).toBe('')
        expect(count()).toHaveAttribute('aria-hidden', 'true')
        expect(counted()).toBe('')
        expect(previous()).toHaveAttribute('aria-label', 'Previous match')
        expect(next()).toHaveAttribute('aria-label', 'Next match')
        for (const button of [previous(), next()]) {
          expect(button).toHaveAttribute('aria-disabled', 'true')
          expect(button).toHaveAttribute('data-disabled', '')
          expect(button).not.toHaveAttribute('disabled')
        }
        for (const element of [root(), content(), count()]) {
          expect(element).not.toHaveAttribute('data-searching')
          expect(element).not.toHaveAttribute('data-no-results')
        }
      })

      it('takes the names of the buttons from the labels and from an aria-label', async () => {
        await render(
          <Find
            rootProps={{ labels: { previous: 'Back', next: 'Forth' } }}
            nextProps={{ 'aria-label': 'Onwards' }}
          />,
        )

        expect(previous()).toHaveAttribute('aria-label', 'Back')
        expect(next()).toHaveAttribute('aria-label', 'Onwards')
      })
    })

    describe('matching', () => {
      it('keeps the registered ranges on the matches of the initial query', async () => {
        await render(
          <React.Suspense fallback={null}>
            <Find rootProps={{ defaultQuery: 'cat' }}>
              <p>One cat and another cat</p>
            </Find>
          </React.Suspense>,
        )
        await settle()

        expect(counted()).toBe('1/2')
        expect(marked()).toEqual(['cat', 'cat'])
        expect(current()?.toString()).toBe('cat')
      })

      it('marks what is typed, counts it and leaves the DOM as it was', async () => {
        await render(<Find />)
        const html = content().innerHTML

        await type('cat')

        expect(marked()).toEqual(['cat', 'cat'])
        expect(currentIn()).toBe('c')
        expect(priority('search-highlight-current')).toBeGreaterThan(priority('search-highlight'))
        expect(counted()).toBe('1/2')
        for (const element of [root(), content(), count()]) {
          expect(element).toHaveAttribute('data-searching', '')
          expect(element).not.toHaveAttribute('data-no-results')
        }
        expect(next()).not.toHaveAttribute('aria-disabled')
        expect(content().innerHTML).toBe(html)

        await type('dog')

        expect(marked()).toEqual([])
        expect(counted()).toBe('No results')
        expect(root()).toHaveAttribute('data-no-results', '')
        expect(next()).toHaveAttribute('aria-disabled', 'true')

        await type('')

        expect(counted()).toBe('')
        expect(root()).not.toHaveAttribute('data-no-results')
        expect(root()).not.toHaveAttribute('data-searching')
      })

      it('matches across elements in a block, and not from one block into the next', async () => {
        await render(<Find />)

        await type('one cat')
        expect(marked()).toEqual(['One cat'])
        await type('cattwo')
        expect(marked()).toEqual([])
      })

      it.each([
        { name: 'case', option: 'caseSensitive', query: 'CAFE', loose: ['Café', 'cafe'] },
        { name: 'accents', option: 'accentSensitive', query: 'café', loose: ['Café', 'cafe'] },
      ])('folds $name unless $option', async ({ option, query, loose }) => {
        const { setProps } = await render(<Find lines={['Café', 'cafe']} />)
        await type(query)
        expect(marked()).toEqual(loose)

        await setProps({ rootProps: { [option]: true } })
        await settle()

        expect(marked()).not.toEqual(loose)
        expect(marked().length).toBeLessThan(2)
      })

      it('matches whole words alone with wholeWord', async () => {
        await render(<Find rootProps={{ wholeWord: true }} />)

        await type('cat')

        expect(marked()).toEqual(['cat'])
        expect(currentIn()).toBe('c')
      })

      it('lower-cases as the locale does', async () => {
        const { setProps } = await render(<Find lines={['KIRMIZI']} />)
        await type('kırmızı')
        expect(marked()).toEqual([])

        await setProps({ rootProps: { locale: 'tr' } })
        await settle()

        expect(marked()).toEqual(['KIRMIZI'])
      })

      it('searches from minLength characters', async () => {
        await render(<Find rootProps={{ minLength: 3 }} />)

        await type('ca')
        expect(marked()).toEqual([])
        expect(counted()).toBe('')
        expect(root()).not.toHaveAttribute('data-searching')
        await type('cat')
        expect(marked()).toHaveLength(2)
      })

      it('stops at maxMatches and says that there are more', async () => {
        const onCountChange = vi.fn()
        await render(<Find rootProps={{ maxMatches: 2, onCountChange }} lines={['a a', 'a']} />)

        await type('a')

        expect(marked()).toEqual(['a', 'a'])
        expect(counted()).toBe('1/2+')
        expect(values(onCountChange)).toEqual([2])
        expect(onCountChange.mock.calls[0][1].limited).toBe(true)
        expect(onCountChange.mock.calls[0][1].reason).toBe('query')
      })

      it('leaves out what is ignored, inert or hidden, and not what is aria-hidden', async () => {
        await render(
          <Find>
            <p data-search-highlight-ignore="">cat ignored</p>
            <p {...({ inert: true } as object)}>cat inert</p>
            <p hidden>cat hidden</p>
            <p aria-hidden="true">cat decoration</p>
          </Find>,
        )

        await type('cat')

        expect(marked()).toEqual(['cat'])
        expect(currentIn()).toBe('cat decoration')
      })

      it('marks under the highlightName', async () => {
        await render(<Find rootProps={{ highlightName: 'log-find' }} />)

        await type('cat')

        expect(marked('log-find')).toHaveLength(2)
        expect(current('log-find')).toBeDefined()
        expect(marked()).toEqual([])
      })

      it('searches and counts without the Highlight API', async () => {
        vi.stubGlobal('Highlight', undefined)
        await render(<Find />)

        await type('cat')
        await press('Enter')

        expect(counted()).toBe('2/2')
        expect(spoken()).toBe('2 of 2: two cats')
      })

      it('clears with Escape', async () => {
        await render(<Find />)
        await type('cat')

        await press('Escape')

        expect(input().value).toBe('')
        expect(marked()).toEqual([])
        expect(current()).toBeUndefined()
        expect(counted()).toBe('')
      })

      it('does not search in the middle of a composition', async () => {
        const onQueryChange = vi.fn()
        await render(<Find rootProps={{ onQueryChange }} />)

        await act(async () => {
          fireEvent.compositionStart(input())
        })
        await type('ca')
        expect(marked()).toEqual([])
        expect(onQueryChange).not.toHaveBeenCalled()

        input().value = 'cat'
        await act(async () => {
          fireEvent.compositionEnd(input())
        })
        await settle()

        expect(marked()).toHaveLength(2)
        expect(values(onQueryChange)).toEqual(['cat'])
      })
    })

    describe('stepping', () => {
      const lines = ['cat one', 'cat two', 'cat three']

      it('goes on with Enter and back with Shift+Enter, and wraps', async () => {
        const onIndexChange = vi.fn()
        await render(<Find rootProps={{ onIndexChange }} lines={lines} />)
        await type('cat')
        expect(values(onIndexChange)).toEqual([0])

        await press('Enter')
        expect(currentIn()).toBe('cat two')
        expect(counted()).toBe('2/3')
        await press('Enter')
        await press('Enter')
        expect(currentIn()).toBe('cat one')
        await press('Enter', { shiftKey: true })
        expect(currentIn()).toBe('cat three')

        expect(values(onIndexChange)).toEqual([0, 1, 2, 0, 2])
        expect(reasons(onIndexChange)).toEqual([
          'query',
          'keyboard',
          'keyboard',
          'keyboard',
          'keyboard',
        ])
        expect(onIndexChange.mock.calls[1][1].range.toString()).toBe('cat')
      })

      it('steps with the buttons, which keep the focus and leave the selection', async () => {
        const onIndexChange = vi.fn()
        await render(<Find rootProps={{ onIndexChange }} lines={lines} />)
        await type('cat')
        onIndexChange.mockClear()

        await act(async () => next().focus())
        await click(next())
        expect(currentIn()).toBe('cat two')
        expect(document.activeElement).toBe(next())
        expect(window.getSelection()!.toString()).toBe('')
        await click(previous())
        expect(currentIn()).toBe('cat one')

        expect(reasons(onIndexChange)).toEqual(['next-press', 'previous-press'])
      })

      it('leaves the focus in the input on Enter', async () => {
        await render(<Find lines={lines} />)
        await act(async () => input().focus())
        await type('cat')

        await press('Enter')

        expect(document.activeElement).toBe(input())
      })

      it('stops at the ends with loop false, the button staying focusable', async () => {
        await render(<Find rootProps={{ loop: false }} lines={['cat one', 'cat two']} />)
        await type('cat')
        expect(previous()).toHaveAttribute('aria-disabled', 'true')
        expect(next()).not.toHaveAttribute('aria-disabled')

        await act(async () => next().focus())
        await click(next())
        expect(next()).toHaveAttribute('aria-disabled', 'true')
        expect(next()).toHaveAttribute('data-disabled', '')
        expect(next()).not.toHaveAttribute('disabled')
        expect(previous()).not.toHaveAttribute('aria-disabled')
        expect(document.activeElement).toBe(next())
        await click(next())
        await press('Enter')

        expect(currentIn()).toBe('cat two')
      })

      it('stays where it is when a step is canceled', async () => {
        await render(
          <Find
            rootProps={{
              onIndexChange(_: number, details: { reason: string; cancel(): void }) {
                if (details.reason === 'keyboard') details.cancel()
              },
            }}
            lines={lines}
          />,
        )
        await type('cat')

        await press('Enter')

        expect(currentIn()).toBe('cat one')
        expect(spoken()).toBe('')
      })

      it('steps from actionsRef', async () => {
        const actionsRef: { current: any } = { current: null }
        const onIndexChange = vi.fn()
        await render(<Find rootProps={{ actionsRef, onIndexChange }} lines={lines} />)
        await type('cat')
        onIndexChange.mockClear()

        for (const run of [
          () => actionsRef.current.next(),
          () => actionsRef.current.previous(),
          () => actionsRef.current.goTo(2),
          () => actionsRef.current.goTo(3),
        ]) {
          await act(async () => run())
          await settle()
        }

        expect(values(onIndexChange)).toEqual([1, 0, 2])
        expect(new Set(reasons(onIndexChange))).toEqual(new Set(['imperative-action']))
        expect(currentIn()).toBe('cat three')
      })

      it('takes a controlled query and index', async () => {
        const onQueryChange = vi.fn()
        const onIndexChange = vi.fn()
        await render(<Controlled onQueryChange={onQueryChange} onIndexChange={onIndexChange} />)

        await click(byTestId('set-query'))
        expect(input().value).toBe('cat')
        expect(currentIn()).toBe('cat one')
        expect(onQueryChange).not.toHaveBeenCalled()

        await press('Enter')
        expect(currentIn()).toBe('cat two')
        expect(spoken()).toBe('2 of 3: cat two')

        await click(byTestId('set-index'))
        expect(currentIn()).toBe('cat three')
        expect(spoken()).toBe('2 of 3: cat two')
        expect(values(onIndexChange)).toEqual([0, 1])

        await type('two')
        expect(onQueryChange).toHaveBeenLastCalledWith('two')
      })

      it('keeps the index a controlling app does not change', async () => {
        const onIndexChange = vi.fn()
        await render(<Find rootProps={{ index: 0, onIndexChange }} lines={lines} />)
        await type('cat')
        onIndexChange.mockClear()

        await press('Enter')

        expect(values(onIndexChange)).toEqual([1])
        expect(currentIn()).toBe('cat one')
        expect(counted()).toBe('1/3')
      })

      it('starts on defaultQuery and defaultIndex, and says nothing', async () => {
        await render(<Find rootProps={{ defaultQuery: 'cat', defaultIndex: 1 }} lines={lines} />)
        await tick(1000)

        expect(input().value).toBe('cat')
        expect(currentIn()).toBe('cat two')
        expect(counted()).toBe('2/3')
        expect(spoken()).toBe('')
      })

      it.skipIf(customElementParts)('hands Count its state', async () => {
        await render(
          <Find
            countProps={{
              children: (state: { index: number; count: number }) =>
                `${state.index + 1} of ${state.count}`,
            }}
            lines={lines}
          />,
        )

        await type('cat')

        expect(counted()).toBe('1 of 3')
      })
    })

    describe('announcements', () => {
      it('says the number of results once typing pauses, and a step at once', async () => {
        await render(<Find />)

        await type('ca')
        await tick(400)
        await type('cat')
        await tick(400)
        expect(spoken()).toBe('')
        await tick(100)
        expect(spoken()).toBe('2 results')
        await press('Enter')
        expect(spoken()).toBe('2 of 2: two cats')
        await type('catx')
        await tick(500)
        expect(spoken()).toBe('No results')
        await type('')
        expect(spoken()).toBe('')
      })

      it('says the labels, and nothing for an empty one', async () => {
        const { setProps } = await render(
          <Find
            rootProps={{ labels: { results: '{total} hits', announcement: '{current}/{total}' } }}
          />,
        )
        await type('cat')
        await tick(500)
        expect(spoken()).toBe('2 hits')
        await press('Enter')
        expect(spoken()).toBe('2/2')

        await setProps({ rootProps: { labels: { announcement: '' } } })
        await press('Enter')

        expect(spoken()).toBe('2/2')
        expect(counted()).toBe('1/2')
      })

      it('says nothing when the content changes', async () => {
        const onCountChange = vi.fn()
        const { setProps } = await render(<Find rootProps={{ onCountChange }} lines={['cat a']} />)
        await type('cat')
        await tick(500)
        expect(spoken()).toBe('1 result')

        await setProps({ lines: ['cat a', 'cat b'] })
        await tick(1000)

        expect(counted()).toBe('1/2')
        expect(spoken()).toBe('1 result')
        expect(reasons(onCountChange)).toEqual(['query', 'content'])
      })
    })

    describe('changing content', () => {
      it('keeps the current match when text comes before and after it', async () => {
        const { setProps } = await render(<Find lines={['cat a', 'cat b']} />)
        await type('cat')
        await press('Enter')

        await setProps({ lines: ['cat 0', 'cat a', 'cat b', 'cat c'] })
        await tick(50)

        expect(currentIn()).toBe('cat b')
        expect(counted()).toBe('3/4')
        expect(marked()).toHaveLength(4)
      })

      it('takes the nearest following match when the current one goes', async () => {
        const { setProps } = await render(<Find lines={['cat a', 'cat b', 'cat c']} />)
        await type('cat')
        await press('Enter')

        await setProps({ lines: ['cat a', 'cat c'] })
        await tick(50)

        expect(currentIn()).toBe('cat c')
        expect(counted()).toBe('2/2')
      })

      it('leaves the marks of another one on the page, and takes its own with it', async () => {
        const { setProps } = await render(<Two />)
        await type('cat', byTestId('first-input') as HTMLInputElement)
        await type('cat', byTestId('second-input') as HTMLInputElement)
        expect(marked()).toEqual(['cat', 'cat'])

        await setProps({ second: false })
        await settle()

        expect(marked()).toEqual(['cat'])
        expect(current().startContainer.parentElement!.textContent).toBe('first cat')
      })
    })

    describe('folded content', () => {
      it('opens nothing while typing, and the fold on the step to its match', async () => {
        const onReveal = vi.fn()
        await render(<Folded rootProps={{ onReveal }} />)

        await type('needle')
        await shown()
        expect(counted()).toBe('1/3')
        expect(byTestId('trigger')).toHaveAttribute('aria-expanded', 'false')
        expect(byTestId('details')).not.toHaveAttribute('open')

        await press('Enter')
        await shown()
        expect(byTestId('trigger')).toHaveAttribute('aria-expanded', 'true')
        expect(currentIn()).toBe('folded needle')
        expect(byTestId('details')).not.toHaveAttribute('open')

        await press('Enter')
        await shown()
        expect(byTestId('details')).toHaveAttribute('open')
        expect(onReveal.mock.calls.map(([element]) => element.textContent)).toEqual([
          'folded needle',
          'detailed needle',
        ])
      })

      it('opens the fold of the match it is on with the first Enter', async () => {
        await render(
          <Find>
            <details data-testid="details">
              <summary>More</summary>
              <p>detailed needle</p>
              <p>another needle</p>
            </details>
          </Find>,
        )
        await type('needle')

        await press('Enter')
        await shown()

        expect(byTestId('details')).toHaveAttribute('open')
        expect(counted()).toBe('1/2')
      })

      it('goes past a fold its owner keeps closed', async () => {
        await render(<Folded onOpenChange={(_, details) => details.cancel()} />)
        await type('needle')

        await press('Enter')
        await shown()
        expect(byTestId('trigger')).toHaveAttribute('aria-expanded', 'false')
        expect(counted()).toBe('2/3')

        await press('Enter')
        await shown()
        expect(counted()).toBe('3/3')
      })

      it('opens an Accordion panel', async () => {
        await render(<InAccordion />)
        await type('orders')
        expect(byTestId('trigger')).toHaveAttribute('aria-expanded', 'false')

        await press('Enter')
        await shown()

        expect(byTestId('trigger')).toHaveAttribute('aria-expanded', 'true')
        expect(byTestId('panel')).not.toHaveAttribute('hidden')
      })
    })

    it('opens the only match with Next, which then has nowhere to go', async () => {
      await render(
        <Find rootProps={{ loop: false }}>
          <details data-testid="details">
            <summary>More</summary>
            <p>detailed needle</p>
          </details>
        </Find>,
      )
      await type('needle')
      expect(next()).not.toHaveAttribute('aria-disabled')

      await click(next())
      await shown()

      expect(byTestId('details')).toHaveAttribute('open')
      expect(next()).toHaveAttribute('aria-disabled', 'true')
    })

    describe('with a source', () => {
      it('counts every row, marks the rendered ones and renders the row of a step', async () => {
        const scrolls = vi.fn()
        await render(<Windowed scrolls={scrolls} />)

        await type('needle')
        await tick(100)
        expect(counted()).toBe('1/10')
        expect(marked()).toEqual(['needle'])

        await press('Enter')
        await tick(100)

        expect(scrolls).toHaveBeenLastCalledWith(10)
        expect(counted()).toBe('2/10')
        expect(currentIn()).toBe('row 10 needle')
        expect(spoken()).toBe('2 of 10: row 10 needle')

        await press('Enter', { shiftKey: true })
        await tick(100)
        expect(currentIn()).toBe('row 0 needle')
      })
    })

    it('leaves a field in the Content to the form around it', async () => {
      const onFormSubmit = vi.fn()
      await render(<InForm onFormSubmit={onFormSubmit} />)
      expect(byTestId('city-label')).toHaveAttribute('for', byTestId('city').id)

      await click(byTestId('submit'))
      expect(values(onFormSubmit)).toEqual([{ city: 'Van' }])

      await act(async () => {
        fireEvent.change(byTestId('city'), { target: { value: '' } })
      })
      await click(byTestId('submit'))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(byTestId('city')).toHaveAttribute('aria-invalid', 'true')
    })

    it('is not tied to a Field around it', async () => {
      await render(<InField />)

      expect(input()).not.toHaveAttribute('disabled')
      expect(input()).not.toHaveAttribute('aria-labelledby')
      expect(byTestId('outer-label').getAttribute('for')).not.toBe(input().id || 'none')
      await type('cat')
      expect(marked()).toHaveLength(2)
    })
  })

  describe.skipIf(isJSDOM)('scrolling', () => {
    const inside = (inset = 0) => {
      const box = content().getBoundingClientRect()
      const rect = current().getBoundingClientRect()
      return rect.top >= box.top + inset - 1 && rect.bottom <= box.bottom - inset + 1
    }

    it('scrolls to a match out of view, clear of scrollInsetBlock', async () => {
      await render(<Scrolled needles={[30]} rootProps={{ scrollInsetBlock: 30 }} />)

      await type('needle')
      await frames(3)

      expect(content().scrollTop).toBeGreaterThan(0)
      expect(inside(30)).toBe(true)
    })

    it('takes the first match from what is in view, and does not scroll to it', async () => {
      await render(<Scrolled needles={[0, 21, 35]} />)
      content().scrollTop = 400

      await type('needle')
      await frames(3)

      expect(counted()).toBe('2/3')
      expect(content().scrollTop).toBe(400)
    })

    it('does not scroll on mount', async () => {
      await render(<Scrolled rootProps={{ defaultQuery: 'needle' }} />)
      await frames(5)

      expect(counted()).toBe('1/1')
      expect(content().scrollTop).toBe(0)
    })

    it('steps to a row of a Virtualizer that is not rendered, and back', async () => {
      await render(<Virtualized />)
      await type('needle')
      await frames(5)
      expect(counted()).toBe('1/2')

      await press('Enter')
      await vi.waitFor(() => expect(currentIn()).toBe('entry 7999 needle'))
      expect(counted()).toBe('2/2')

      await press('Enter')
      await vi.waitFor(() => expect(currentIn()).toBe('entry 3999 needle'))
      expect(counted()).toBe('1/2')
    })
  })

  describe.skipIf(!renderToString)('server rendering', () => {
    it('renders the content as written with no count, and searches once hydrated', async () => {
      const { container, hydrate } = await renderToString(
        <Find rootProps={{ defaultQuery: 'cat' }} />,
      )
      const find = (id: string) => container.querySelector(`[data-testid="${id}"]`)!

      expect(find('count').textContent!.trim()).toBe('')
      expect(find('next').getAttribute('aria-disabled')).toBe('true')
      expect(find('next').hasAttribute('disabled')).toBe(false)
      expect(find('root').hasAttribute('data-no-results')).toBe(false)
      expect(find('content').textContent).toContain('two cats')

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(counted()).toBe('1/2')
      expect(marked()).toEqual(['cat', 'cat'])
      expect(needle()).toBe('One cat')
    })
  })
})
