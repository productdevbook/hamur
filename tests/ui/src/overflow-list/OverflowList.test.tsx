import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  GEOMETRY,
  Nested,
  OverflowBreadcrumb,
  OverflowTabs,
  OverflowToolbar,
  PlainTabs,
  PlainToolbar,
  Provided,
  Row,
  activeElement,
  activeId,
  after,
  allItems,
  before,
  button,
  byTestId,
  composes,
  entries,
  focus,
  frames,
  hiddenEntries,
  hiddenIds,
  ids,
  indicator,
  item,
  layout,
  overflows,
  perform,
  ported,
  recordFrames,
  resize,
  root,
  runScripts,
  settle,
  shownIds,
  snapshot,
  spec,
  tabStops,
  tick,
  trigger,
  triggerText,
  useResizeObserverRecorder,
  useWarningClock,
  watchFocusOut,
} from './fixtures'

const HIDDEN_OVERRIDDEN = /^(?=[^]*hidden)(?=[^]*display)(?=[^]*:not\(\[hidden\]\))/
const ROOT_SIZE = /^(?=[^]*OverflowList\.Root)(?=[^]*size)(?=[^]*content)/
const SQUEEZED = /^(?=[^]*OverflowList\.Item)(?=[^]*flex-shrink)/
const PINNED_FIT = /^(?=[^]*OverflowList\.Root)(?=[^]*pinned)/
const NOT_FLEX = /^(?=[^]*OverflowList\.Root)(?=[^]*display)(?=[^]*flex)(?=[^]*grid)/
const NO_INDICATOR = /^(?=[^]*OverflowList\.Indicator)(?=[^]*hidden)/

const THREE = GEOMETRY.three

const stop = async () => {
  await tick(50)
  if (!isJSDOM) {
    await frames(3)
  }
}

const count = (hidden: number) => (hidden >= 10 ? 40 : 30)

function expectSettled() {
  expect(shownIds()).toEqual(ids(3))
  expect(triggerText()).toBe('+11')
  expect(trigger().offsetWidth).toBe(40)
  expect(overflows()).toBe(false)
}

const rowWith = (onHiddenItemsChange: any) => (
  <Row width={THREE} rootProps={{ onHiddenItemsChange }} />
)

describe.skipIf(!ported)('<OverflowList />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders the Root, Item and Indicator as divs with no role and no ARIA attribute', async () => {
      await render(<Row rootProps={{ maxVisibleItems: 3 }} />)

      for (const element of [root(), item('A'), item('E'), indicator()]) {
        expect(element.tagName).toBe('DIV')
        expect(element).not.toHaveAttribute('role')
        expect(element.getAttributeNames().filter((name) => name.startsWith('aria-'))).toEqual([])
      }
      expect(root()).not.toHaveAttribute('aria-orientation')
    })

    it.each([
      { name: 'ul', tag: 'UL', element: <ul /> },
      { name: 'ol', tag: 'OL', element: <ol /> },
    ])(
      'renders a $name list through render on the Root, the Items and the Indicator',
      async ({ tag, element }) => {
        await render(
          <Row
            list={false}
            rootProps={{ render: element }}
            itemProps={{ render: <li /> }}
            indicatorProps={{ render: <li /> }}
          />,
        )

        expect(root().tagName).toBe(tag)
        expect(allItems().map((child) => child.tagName)).toEqual(['LI', 'LI', 'LI', 'LI', 'LI'])
        expect(indicator().tagName).toBe('LI')
        expect(indicator().parentElement).toBe(root())
      },
    )

    it.each([
      { name: 'hides', alwaysVisible: false, hidden: true },
      { name: 'shows', alwaysVisible: true, hidden: false },
    ])(
      '$name the Indicator with alwaysVisible $alwaysVisible while no Item is hidden',
      async ({ alwaysVisible, hidden }) => {
        await render(<Row indicatorProps={{ alwaysVisible }} />)

        expect(hiddenIds()).toEqual([])
        expect(indicator().hasAttribute('hidden')).toBe(hidden)
      },
    )

    it.each([
      { name: 'horizontal by default', orientation: undefined, expected: 'horizontal' },
      { name: 'horizontal', orientation: 'horizontal', expected: 'horizontal' },
      { name: 'vertical', orientation: 'vertical', expected: 'vertical' },
    ])('writes data-orientation on the Root: $name', async ({ orientation, expected }) => {
      await render(
        <Row
          width={orientation === 'vertical' ? null : undefined}
          height={orientation === 'vertical' ? 1000 : undefined}
          rootProps={{ orientation }}
        />,
      )

      expect(root()).toHaveAttribute('data-orientation', expected)
      expect(root()).not.toHaveAttribute('aria-orientation')
    })

    it('writes data-pinned on the pinned Items only', async () => {
      await render(<Row items={spec(4, { B: { pinned: true }, D: { pinned: true } })} />)

      expect(allItems().map((element) => element.hasAttribute('data-pinned'))).toEqual([
        false,
        true,
        false,
        true,
      ])
    })

    it('writes data-overflowing on the Root and the hidden count on the Indicator while Items are hidden', async () => {
      await render(<Row rootProps={{ maxVisibleItems: 3 }} />)

      expect(root()).toHaveAttribute('data-overflowing')
      expect(indicator()).toHaveAttribute('data-hidden-count', '2')
      expect(triggerText()).toBe('+2')
    })

    it('writes no data-overflowing on the Root while no Item is hidden', async () => {
      await render(<Row />)

      expect(hiddenIds()).toEqual([])
      expect(root()).not.toHaveAttribute('data-overflowing')
      expect(triggerText()).toBe('+0')
    })

    it.each([
      { name: 'the default', labels: undefined, label: 'More items' },
      { name: 'an empty override', labels: {}, label: 'More items' },
      {
        name: 'a label with the count',
        labels: { indicator: '{count} more items' },
        label: '2 more items',
      },
    ])('names the trigger from the Indicator state with $name', async ({ labels, label }) => {
      await render(<Row rootProps={{ maxVisibleItems: 3, labels }} />)

      expect(trigger()).toHaveAttribute('aria-label', label)
    })

    it('passes the state to the className of the Root and the Items', async () => {
      await render(
        <Row
          items={spec(5, { A: { pinned: true } })}
          rootProps={{
            maxVisibleItems: 3,
            className: (state: any) =>
              `count-${state.hiddenCount} ${state.overflowing ? 'over' : 'fit'} ${state.orientation}`,
          }}
          itemProps={{
            className: (state: any) =>
              `${state.hidden ? 'gone' : 'shown'}-${state.pinned ? 'pinned' : 'loose'}`,
          }}
        />,
      )

      expect(root()).toHaveClass('count-2', 'over', 'horizontal')
      expect(item('A')).toHaveClass('shown-pinned')
      expect(item('B')).toHaveClass('shown-loose')
      expect(item('E')).toHaveClass('gone-loose')
    })

    it('hides an Item with the hidden attribute and writes nothing else on it', async () => {
      await render(<Row rootProps={{ maxVisibleItems: 3 }} />)

      expect(hiddenIds()).toEqual(['D', 'E'])
      expect(item('E').getAttributeNames().toSorted()).toEqual(
        [...item('B').getAttributeNames(), 'hidden'].toSorted(),
      )
      expect(item('E').getAttribute('style')).toBe(item('B').getAttribute('style'))
      expect(item('E')).not.toHaveAttribute('aria-hidden')
      expect(item('E')).not.toHaveAttribute('inert')
      expect(item('E')).not.toHaveAttribute('tabindex')
    })
  })

  describe('prop: maxVisibleItems', () => {
    it.each([
      { name: 'the last Items by default', cap: 3, hidden: ['D', 'E'] },
      {
        name: 'the first Items with collapseFrom="start"',
        cap: 3,
        collapseFrom: 'start',
        hidden: ['A', 'B'],
      },
      { name: 'no Item when the cap is above the count', cap: 9, hidden: [] },
      { name: 'every Item but the first with a cap of one', cap: 1, hidden: ['B', 'C', 'D', 'E'] },
      {
        name: 'the lowest priority first',
        cap: 3,
        priorities: { A: 2, B: 0, C: 1, D: 0, E: 2 },
        hidden: ['B', 'D'],
      },
      {
        name: 'the end side among Items of equal priority',
        cap: 4,
        priorities: { A: 0, B: 0, C: 1, D: 1, E: 1 },
        hidden: ['B'],
      },
      {
        name: 'the start side among Items of equal priority with collapseFrom="start"',
        cap: 4,
        collapseFrom: 'start',
        priorities: { A: 0, B: 0, C: 1, D: 1, E: 1 },
        hidden: ['A'],
      },
      {
        name: 'only unpinned Items, the pinned ones counting toward the cap',
        cap: 3,
        collapseFrom: 'start',
        pinned: ['A', 'B'],
        hidden: ['C', 'D'],
      },
      {
        name: 'every Item but the first and the pinned last one with a cap of two',
        cap: 2,
        pinned: ['E'],
        hidden: ['B', 'C', 'D'],
      },
      {
        name: 'every unpinned Item when more are pinned than the cap',
        cap: 1,
        pinned: ['A', 'B'],
        hidden: ['C', 'D', 'E'],
      },
    ])('hides $name', async ({ cap, collapseFrom, priorities = {}, pinned = [], hidden }) => {
      const overrides: Record<string, any> = {}
      for (const id of ids(5)) {
        overrides[id] = { priority: (priorities as any)[id], pinned: pinned.includes(id) }
      }
      await render(
        <Row items={spec(5, overrides)} rootProps={{ maxVisibleItems: cap, collapseFrom }} />,
      )

      expect(hiddenIds()).toEqual(hidden)
      expect(shownIds()).toEqual(ids(5).filter((id) => !hidden.includes(id)))
      expect(indicator().hasAttribute('hidden')).toBe(hidden.length === 0)
    })
  })

  describe('<OverflowList.HiddenItems />', () => {
    it.each([
      { name: 'the last Items', collapseFrom: 'end', expected: hiddenEntries(['D', 3], ['E', 4]) },
      {
        name: 'the first Items',
        collapseFrom: 'start',
        expected: hiddenEntries(['A', 0], ['B', 1]),
      },
    ])(
      'calls its child once per hidden Item in DOM order with the value and the index among all Items: $name',
      async ({ collapseFrom, expected }) => {
        await render(<Row rootProps={{ maxVisibleItems: 3, collapseFrom }} />)

        expect(entries()).toEqual(expected)
      },
    )

    it('renders nothing while no Item is hidden', async () => {
      await render(<Row />)

      expect(hiddenIds()).toEqual([])
      expect(byTestId('hidden-list').children).toHaveLength(0)
    })

    it('gives an Item without a value an undefined value and its index', async () => {
      await render(
        <Row items={[...spec(3), { id: 'x' }, { id: 'y' }]} rootProps={{ maxVisibleItems: 3 }} />,
      )

      expect(entries()).toEqual([
        { value: undefined, index: 3 },
        { value: undefined, index: 4 },
      ])
    })

    it('writes no aria-posinset or aria-setsize', async () => {
      await render(<Row rootProps={{ maxVisibleItems: 3 }} />)

      expect(entries()).toHaveLength(2)
      for (const element of [
        byTestId('hidden-list'),
        ...Array.from(byTestId('hidden-list').children),
      ]) {
        expect(element).not.toHaveAttribute('aria-posinset')
        expect(element).not.toHaveAttribute('aria-setsize')
      }
    })
  })

  describe('nesting', () => {
    it('registers Items and the Indicator with the nearest Root only', async () => {
      await render(<Nested outerCap={2} innerCap={1} />)

      expect(hiddenIds(byTestId('outer'))).toEqual(['O3'])
      expect(hiddenIds(byTestId('inner'))).toEqual(['I2', 'I3'])
      expect(byTestId('outer-indicator')).toHaveAttribute('data-hidden-count', '1')
      expect(byTestId('inner-indicator')).toHaveAttribute('data-hidden-count', '2')
      expect(Array.from(byTestId('outer-list').children).map((entry) => entry.textContent)).toEqual(
        ['O3'],
      )
      expect(Array.from(byTestId('inner-list').children).map((entry) => entry.textContent)).toEqual(
        ['I2', 'I3'],
      )
    })
  })

  describe('prop: actionsRef', () => {
    it('gives measure() once mounted', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Row rootProps={{ maxVisibleItems: 3, actionsRef }} />)

      expect(typeof actionsRef.current?.measure).toBe('function')
      await perform(() => actionsRef.current.measure())
      expect(hiddenIds()).toEqual(['D', 'E'])
    })
  })

  describe('observers', () => {
    const observers = useResizeObserverRecorder()

    it.skipIf(!isJSDOM)(
      'observes the Root by its border box, every visible Item and the Indicator, and no hidden Item',
      async () => {
        await render(<Row rootProps={{ maxVisibleItems: 3 }} />)

        expect(observers.watching(root())).toBe(true)
        expect(observers.optionsOf(root())).toEqual({ box: 'border-box' })
        for (const id of ['A', 'B', 'C']) {
          expect(observers.watching(item(id))).toBe(true)
        }
        expect(observers.watching(indicator())).toBe(true)
        for (const id of ['D', 'E']) {
          expect(observers.watching(item(id))).toBe(false)
        }
      },
    )

    it.skipIf(!isJSDOM)('disconnects every observer when it unmounts', async () => {
      const { unmount } = await render(<Row rootProps={{ maxVisibleItems: 3 }} />)
      expect(observers.live().length).toBeGreaterThan(0)

      unmount()

      expect(observers.live()).toHaveLength(0)
    })
  })

  describe('server and hydration', () => {
    it('renders the Items past maxVisibleItems hidden and the Indicator with its count', async () => {
      const { container } = await renderToString(<Row rootProps={{ maxVisibleItems: 3 }} />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      expect(
        ['A', 'B', 'C', 'D', 'E'].map((id) => server(`item-${id}`).hasAttribute('hidden')),
      ).toEqual([false, false, false, true, true])
      expect(server('indicator')).not.toHaveAttribute('hidden')
      expect(server('indicator')).toHaveAttribute('data-hidden-count', '2')
    })

    it('renders every Item and hides the Indicator without maxVisibleItems', async () => {
      const { container } = await renderToString(<Row />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      for (const id of ids(5)) {
        expect(server(`item-${id}`)).not.toHaveAttribute('hidden')
      }
      expect(server('indicator')).toHaveAttribute('hidden')
      expect(server('root')).not.toHaveAttribute('data-overflowing')
    })

    it('renders the Items past the cap by render order from the collapse side, then applies priority after hydration', async () => {
      const { container, hydrate } = await renderToString(
        <Row
          items={spec(5, { D: { priority: 5 }, E: { priority: 5 } })}
          rootProps={{ maxVisibleItems: 3 }}
        />,
      )
      const hidden = Array.from(container.querySelectorAll('[data-testid^="item-"]'))
        .filter((element) => element.hasAttribute('hidden'))
        .map((element) => element.getAttribute('data-testid'))

      expect(hidden).toEqual(['item-D', 'item-E'])

      await hydrate()
      await settle()

      expect(hiddenIds()).toEqual(['B', 'C'])
    })

    it('hydrates without a warning or an error and keeps the hidden Items', async () => {
      const { hydrate } = await renderToString(<Row rootProps={{ maxVisibleItems: 3 }} />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(hiddenIds()).toEqual(['D', 'E'])
      expect(indicator()).not.toHaveAttribute('hidden')
      expect(triggerText()).toBe('+2')
    })

    it('renders no script by default', async () => {
      const { container } = await renderToString(<Row />)

      expect(container.querySelector('script')).toBe(null)
    })

    it.each([
      { name: 'a list', list: true },
      { name: 'a div', list: false },
    ])(
      'renders the prehydration script as the last child of the Root in $name',
      async ({ list }) => {
        const { container } = await renderToString(
          <Row
            list={false}
            rootProps={{
              renderBeforeHydration: true,
              render: list ? <ul /> : undefined,
            }}
            itemProps={list ? { render: <li /> } : undefined}
            indicatorProps={list ? { render: <li /> } : undefined}
          />,
        )
        const server = container.querySelector('[data-testid="root"]') as HTMLElement
        const script = server.lastElementChild as HTMLScriptElement

        expect(script.tagName).toBe('SCRIPT')
        expect(script.textContent).not.toBe('')
        expect(server.querySelectorAll('script')).toHaveLength(1)
      },
    )

    it.skipIf(!isJSDOM)('gives the prehydration script the nonce of the CSP provider', async () => {
      const { container } = await renderToString(
        <Provided nonce="abc123" rootProps={{ renderBeforeHydration: true }} />,
      )

      expect(container.querySelector('script')).toHaveAttribute('nonce', 'abc123')
    })

    it('hydrates the Root with the prehydration script without a warning or an error', async () => {
      const { hydrate } = await renderToString(
        <Row rootProps={{ renderBeforeHydration: true, maxVisibleItems: 3 }} />,
      )

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(hiddenIds()).toEqual(['D', 'E'])
    })

    it.skipIf(isJSDOM)(
      'fits the server HTML before hydration, and hydration keeps it',
      async () => {
        const { container, hydrate } = await renderToString(
          <Row width={THREE} rootProps={{ renderBeforeHydration: true }} />,
        )
        const server = (testId: string) =>
          container.querySelector(`[data-testid="${testId}"]`) as HTMLElement
        expect(server('item-D')).not.toHaveAttribute('hidden')
        expect(server('indicator')).toHaveAttribute('hidden')

        runScripts(container)

        expect(
          ['A', 'B', 'C', 'D', 'E'].map((id) => server(`item-${id}`).hasAttribute('hidden')),
        ).toEqual([false, false, false, true, true])
        expect(server('indicator')).not.toHaveAttribute('hidden')
        expect(server('indicator')).toHaveAttribute('data-hidden-count', '2')
        expect(server('trigger').textContent).toBe('+0')

        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
        await layout()

        expect(hiddenIds()).toEqual(['D', 'E'])
        expect(indicator()).not.toHaveAttribute('hidden')
        expect(indicator()).toHaveAttribute('data-hidden-count', '2')
        expect(triggerText()).toBe('+2')
      },
    )
  })

  describe.skipIf(isJSDOM)('fitting', () => {
    it.each([
      { width: 270, shown: 5 },
      { width: 266, shown: 5 },
      { width: 265, shown: 4 },
      { width: 246, shown: 4 },
      { width: 245, shown: 3 },
      { width: 192, shown: 3 },
      { width: 191, shown: 2 },
    ])(
      'shows $shown of five Items in $width px, keeping room for the Indicator and its gap',
      async ({ width, shown }) => {
        await render(<Row width={width} />)

        expect(shownIds()).toEqual(ids(shown))
        expect(hiddenIds()).toEqual(ids(5).slice(shown))
        expect(indicator().hasAttribute('hidden')).toBe(shown === 5)
        expect(triggerText()).toBe(`+${5 - shown}`)
        expect(overflows()).toBe(false)
      },
    )

    it('keeps an Item that fits only without the Indicator when it is the only one that would hide', async () => {
      await render(<Row width={GEOMETRY.total} />)

      expect(hiddenIds()).toEqual([])
      expect(indicator()).toHaveAttribute('hidden')
    })

    it.each([
      {
        name: 'an Indicator that is always visible and does not fit with every Item',
        always: true,
        width: 270,
        hidden: ['E'],
        indicatorHidden: false,
      },
      {
        name: 'an Indicator that is always visible and fits with every Item',
        always: true,
        width: 300,
        hidden: [],
        indicatorHidden: false,
      },
      {
        name: 'an Indicator that is not always visible and every Item fits',
        always: false,
        width: 270,
        hidden: [],
        indicatorHidden: true,
      },
    ])(
      'reserves the Indicator only when needed: $name',
      async ({ always, width, hidden, indicatorHidden }) => {
        await render(<Row width={width} indicatorProps={{ alwaysVisible: always }} />)

        expect(hiddenIds()).toEqual(hidden)
        expect(indicator().hasAttribute('hidden')).toBe(indicatorHidden)
      },
    )

    it('does not round sizes: five 50.4 px Items do not fit in 267 px', async () => {
      await render(<Row width={267} items={spec(5).map((entry) => ({ ...entry, size: 50.4 }))} />)

      expect(hiddenIds()).toEqual(['E'])
    })

    it('counts a total within 0.5 px of the available size as fitting', async () => {
      await render(
        <Row width={GEOMETRY.total} items={spec(5).map((entry) => ({ ...entry, size: 50.08 }))} />,
      )

      expect(hiddenIds()).toEqual([])
      expect(indicator()).toHaveAttribute('hidden')
    })

    it.each([
      { name: 'Item margins', width: 294, shown: 4, style: { margin: '0 6px' }, on: 'item' },
      {
        name: 'Item margins one pixel short',
        width: 293,
        shown: 3,
        style: { margin: '0 6px' },
        on: 'item',
      },
      {
        name: 'the Indicator’s margins',
        width: 256,
        shown: 4,
        style: { margin: '0 5px' },
        on: 'indicator',
      },
      {
        name: 'the Indicator’s margins one pixel short',
        width: 255,
        shown: 3,
        style: { margin: '0 5px' },
        on: 'indicator',
      },
    ])('counts $name on the axis', async ({ width, shown, style, on }) => {
      await render(
        <Row
          width={width}
          items={on === 'item' ? spec(5).map((entry) => ({ ...entry, style })) : spec(5)}
          indicatorStyle={on === 'indicator' ? style : undefined}
        />,
      )

      expect(shownIds()).toEqual(ids(shown))
    })

    it.each([
      { name: 'no gap', gap: 0, width: 250, shown: 5 },
      { name: 'a normal gap, which is 0', gap: null, width: 250, shown: 5 },
      { name: 'a gap of 20 px', gap: 20, width: 260, shown: 3 },
    ])('counts the Root’s column-gap: $name', async ({ gap, width, shown }) => {
      await render(<Row width={width} gap={gap} />)

      expect(shownIds()).toEqual(ids(shown))
    })

    it('measures the Root’s content box, without its padding', async () => {
      await render(<Row width={THREE - 5} rootStyle={{ padding: '0 20px' }} />)

      expect(shownIds()).toEqual(['A', 'B', 'C'])
    })

    it('measures heights when vertical', async () => {
      await render(
        <Row
          width={null}
          height={THREE}
          rootProps={{ orientation: 'vertical' }}
          rootStyle={{ width: '300px' }}
        />,
      )

      expect(shownIds()).toEqual(['A', 'B', 'C'])
      expect(root().scrollHeight).toBeLessThanOrEqual(root().clientHeight)
    })

    it.each([{ dir: 'ltr' }, { dir: 'rtl' }])('hides the same Items in $dir', async ({ dir }) => {
      await render(<Row dir={dir as 'ltr' | 'rtl'} width={THREE} />)

      expect(hiddenIds()).toEqual(['D', 'E'])
    })

    it.each([
      { name: 'flex', style: {} },
      { name: 'inline-flex', style: { display: 'inline-flex' } },
      {
        name: 'grid',
        style: { display: 'grid', gridAutoFlow: 'column', gridAutoColumns: 'max-content' },
      },
    ])('fits a $name Root and warns about nothing', async ({ style }) => {
      await expect(async () => {
        await render(<Row width={THREE} rootStyle={style} />)
        await layout()
      }).not.toWarnDev()

      expect(hiddenIds()).toEqual(['D', 'E'])
    })

    it('never hides a large Item to keep a smaller one after it: the hidden set is a prefix', async () => {
      await render(
        <Row
          width={200}
          items={[
            { value: 'A' },
            { value: 'B' },
            { value: 'C', size: 150 },
            { value: 'D', size: 30 },
          ]}
        />,
      )

      expect(hiddenIds()).toEqual(['C', 'D'])
    })

    it('hides more than maxVisibleItems when the Items do not fit', async () => {
      await render(<Row width={191} rootProps={{ maxVisibleItems: 4 }} />)

      expect(shownIds()).toEqual(['A', 'B'])
    })

    it('hides only what maxVisibleItems says when there is room', async () => {
      await render(<Row width={1000} rootProps={{ maxVisibleItems: 3 }} />)

      expect(shownIds()).toEqual(['A', 'B', 'C'])
      expect(indicator()).not.toHaveAttribute('hidden')
    })
  })

  describe.skipIf(isJSDOM)('order', () => {
    it.each([
      { name: 'the last Items by default', hidden: ['D', 'E'] },
      {
        name: 'the first Items with collapseFrom="start"',
        collapseFrom: 'start',
        hidden: ['A', 'B'],
      },
      {
        name: 'the lowest priority first',
        priorities: { A: 3, B: 0, C: 2, D: 0, E: 1 },
        hidden: ['B', 'D'],
      },
      {
        name: 'the Items of the lowest priority, at the start, before the others',
        priorities: { A: 0, B: 0, C: 1, D: 1, E: 1 },
        hidden: ['A', 'B'],
      },
      {
        name: 'a priority below zero before the others',
        priorities: { A: -1 },
        hidden: ['A', 'E'],
      },
      {
        name: 'three Items by priority, then side',
        width: 191,
        priorities: { A: 2, B: 0, C: 1, D: 0, E: 2 },
        hidden: ['B', 'C', 'D'],
      },
      {
        name: 'the Items after a pinned one at the start',
        collapseFrom: 'start',
        pinned: ['A'],
        hidden: ['B', 'C'],
      },
    ])(
      'hides $name',
      async ({ width = THREE, collapseFrom, priorities = {}, pinned = [], hidden }) => {
        const overrides: Record<string, any> = {}
        for (const id of ids(5)) {
          overrides[id] = { priority: (priorities as any)[id], pinned: pinned.includes(id) }
        }
        await render(<Row width={width} items={spec(5, overrides)} rootProps={{ collapseFrom }} />)

        expect(hiddenIds()).toEqual(hidden)
        expect(overflows()).toBe(false)
      },
    )

    it('never hides a pinned Item, however narrow the Root', async () => {
      await expect(async () => {
        await render(<Row width={20} items={spec(5, { C: { pinned: true } })} />)
        await layout()
      }).toWarnDev(PINNED_FIT)

      expect(shownIds()).toEqual(['C'])
    })
  })

  describe.skipIf(isJSDOM)('the Indicator’s width', () => {
    it('measures again after the count changes its size: mounted in a narrow Root', async () => {
      await render(<Row width={250} items={spec(14)} indicatorSize={count} />)
      await layout()

      expectSettled()
    })

    it('measures again after the count changes its size: after the Root narrows', async () => {
      await render(<Row width={300} items={spec(14)} indicatorSize={count} />)
      await layout()
      expect(shownIds()).toHaveLength(5)
      expect(triggerText()).toBe('+9')

      await resize(250)

      expectSettled()
    })

    it('settles at a width where the count and the Indicator’s size chase each other, and stays settled', async () => {
      await render(
        <Row width={250} items={spec(14)} indicatorSize={(hidden) => (hidden === 10 ? 40 : 30)} />,
      )
      await layout()

      const seen = await recordFrames(() => {}, 30)

      expect(seen).toHaveLength(30)
      expect(new Set(seen.map((entry) => entry.count))).toEqual(new Set(['+11']))
      expect(new Set(seen.map((entry) => entry.hidden.length))).toEqual(new Set([11]))
      expect(overflows()).toBe(false)
    })
  })

  describe.skipIf(isJSDOM)('measuring again', () => {
    it('follows the Root’s size', async () => {
      await render(<Row width={270} />)
      expect(hiddenIds()).toEqual([])

      await resize(THREE)
      expect(hiddenIds()).toEqual(['D', 'E'])

      await resize(270)
      expect(hiddenIds()).toEqual([])
    })

    it('measures again when a visible Item changes size', async () => {
      await render(<Row width={GEOMETRY.total} />)
      expect(hiddenIds()).toEqual([])

      await perform(() => {
        item('A').style.width = '100px'
      })
      await layout()

      expect(hiddenIds()).toEqual(['D', 'E'])
    })

    it.each([
      {
        name: 'an Item is added',
        width: 270,
        before: spec(5),
        after: spec(6),
        hiddenBefore: [],
        hiddenAfter: ['E', 'F'],
      },
      {
        name: 'an Item is removed',
        width: THREE,
        before: spec(5),
        after: spec(3),
        hiddenBefore: ['D', 'E'],
        hiddenAfter: [],
      },
      {
        name: 'the Items are reordered',
        width: THREE,
        before: spec(5),
        after: ['E', 'B', 'C', 'A', 'D'].map((value) => ({ value })),
        hiddenBefore: ['D', 'E'],
        hiddenAfter: ['A', 'D'],
      },
    ])(
      'measures again when $name',
      async ({ width, before: from, after: to, hiddenBefore, hiddenAfter }) => {
        const { setProps } = await render(<Row width={width} items={from} />)
        expect(hiddenIds()).toEqual(hiddenBefore)

        await setProps({ items: to })
        await layout()

        expect(hiddenIds()).toEqual(hiddenAfter)
      },
    )

    it.each([
      {
        name: 'an Item becomes pinned',
        change: { items: spec(5, { E: { pinned: true } }) },
        hiddenAfter: ['C', 'D'],
      },
      {
        name: 'an Item’s priority changes',
        change: { items: spec(5, { A: { priority: -1 } }) },
        hiddenAfter: ['A', 'E'],
      },
      {
        name: 'collapseFrom changes',
        change: { rootProps: { collapseFrom: 'start' } },
        hiddenAfter: ['A', 'B'],
      },
      {
        name: 'maxVisibleItems is set',
        base: { width: 270 },
        change: { rootProps: { maxVisibleItems: 2 } },
        hiddenBefore: [],
        hiddenAfter: ['C', 'D', 'E'],
      },
      {
        name: 'alwaysVisible is turned on',
        base: { width: 270 },
        change: { indicatorProps: { alwaysVisible: true } },
        hiddenBefore: [],
        hiddenAfter: ['E'],
      },
      {
        name: 'orientation changes',
        base: { height: 1000 },
        change: { rootProps: { orientation: 'vertical' } },
        hiddenAfter: [],
      },
    ])(
      'measures again when $name',
      async ({ base, change, hiddenBefore = ['D', 'E'], hiddenAfter }) => {
        const { setProps } = await render(<Row width={THREE} {...base} />)
        expect(hiddenIds()).toEqual(hiddenBefore)

        await setProps(change)
        await layout()

        expect(hiddenIds()).toEqual(hiddenAfter)
      },
    )

    it.each([
      {
        name: 'document.fonts finishes loading',
        run: () => document.fonts.dispatchEvent(new Event('loadingdone')),
      },
      {
        name: 'actionsRef.current.measure() is called',
        run: (actionsRef: { current: any }) => actionsRef.current.measure(),
      },
    ])('measures again when $name', async ({ run }) => {
      const actionsRef: { current: any } = { current: null }
      await render(<Row width={THREE} rootProps={{ actionsRef }} />)
      await layout()
      expect(hiddenIds()).toEqual(['D', 'E'])
      await perform(() => {
        item('E').style.width = '10px'
        button('E').style.width = '10px'
      })
      await layout()
      expect(hiddenIds()).toEqual(['D', 'E'])

      await perform(() => run(actionsRef))
      await layout()

      expect(hiddenIds()).toEqual([])
      expect(indicator()).toHaveAttribute('hidden')
    })

    it('keeps its state while a display: none ancestor gives it no size, and works again after', async () => {
      const actionsRef: { current: any } = { current: null }
      await render(<Row width={THREE} rootProps={{ actionsRef }} />)
      expect(hiddenIds()).toEqual(['D', 'E'])
      const wrapper = root().parentElement as HTMLElement

      await perform(() => {
        wrapper.style.display = 'none'
      })
      await layout()
      await perform(() => actionsRef.current.measure())
      await layout()

      expect(hiddenIds()).toEqual(['D', 'E'])
      expect(indicator()).not.toHaveAttribute('hidden')

      await perform(() => {
        wrapper.style.display = ''
      })
      await layout()
      expect(hiddenIds()).toEqual(['D', 'E'])

      await resize(270)
      expect(hiddenIds()).toEqual([])
    })
  })

  describe.skipIf(isJSDOM)('before paint', () => {
    it('has the final hidden set and count when the mount is done', async () => {
      await render(<Row width={THREE} />)

      expect(snapshot()).toEqual({ hidden: ['D', 'E'], count: '+2' })
      expect(indicator()).not.toHaveAttribute('hidden')
    })

    it('shows the final hidden set and count in the first frame after a resize, and no frame with every Item', async () => {
      await render(<Row width={270} />)
      await layout()
      expect(snapshot()).toEqual({ hidden: [], count: '+0' })

      const seen = await recordFrames(() => {
        root().style.width = `${THREE}px`
      })

      expect(seen).toEqual(Array.from({ length: 4 }, () => ({ hidden: ['D', 'E'], count: '+2' })))
    })

    it('shows the final set in the first frame after the Root grows', async () => {
      await render(<Row width={THREE} />)
      await layout()
      expect(snapshot()).toEqual({ hidden: ['D', 'E'], count: '+2' })

      const seen = await recordFrames(() => {
        root().style.width = '270px'
      })

      expect(seen).toEqual(Array.from({ length: 4 }, () => ({ hidden: [], count: '+0' })))
    })
  })

  describe.skipIf(isJSDOM)('hidden means gone', () => {
    it('removes a hidden Item from layout, the accessibility tree and the tab order', async () => {
      const { user } = await render(<Row width={THREE} around />)
      await layout()

      expect(hiddenIds()).toEqual(['D', 'E'])
      expect(item('D')).not.toBeVisible()
      expect(item('D').getBoundingClientRect().width).toBe(0)
      expect(screen.queryByRole('button', { name: 'D' })).toBe(null)
      expect(screen.getByRole('button', { name: 'C' })).toBe(button('C'))

      await focus(before())
      const order: Array<string | null> = []
      for (let step = 0; step < 5; step += 1) {
        await user.tab()
        order.push(activeId())
      }

      expect(order).toEqual(['button-A', 'button-B', 'button-C', 'trigger', 'after'])
    })

    it('writes nothing but hidden on the Items it hides', async () => {
      await render(<Row width={THREE} />)

      expect(item('E').getAttributeNames().toSorted()).toEqual(
        [...item('B').getAttributeNames(), 'hidden'].toSorted(),
      )
      expect(item('E').getAttribute('style')).toBe(item('B').getAttribute('style'))
      expect(indicator().getAttributeNames()).not.toContain('hidden')
    })

    it('hides again an Item that was hidden, with the attribute and nothing else', async () => {
      await render(<Row width={270} />)
      await resize(THREE)
      await resize(270)
      await resize(THREE)

      expect(item('D').getAttributeNames().toSorted()).toEqual(
        [...item('B').getAttributeNames(), 'hidden'].toSorted(),
      )
      expect(item('D').getAttribute('style')).toBe(item('B').getAttribute('style'))
    })
  })

  describe('focus', () => {
    describe.skipIf(isJSDOM)('in an Item that is about to hide', () => {
      it('moves to the trigger before the Item hides, without a scroll', async () => {
        const { user } = await render(<Row width={270} around />)
        await focus(button('D'))
        expect(activeId()).toBe('button-D')
        const focusSpy = vi.spyOn(trigger(), 'focus')
        const leaving = watchFocusOut(button('D'))

        await resize(THREE)

        expect(hiddenIds()).toEqual(['D', 'E'])
        expect(activeElement()).toBe(trigger())
        expect(leaving.related).toEqual([trigger()])
        expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true })
        leaving.stop()
        await user.tab()
        expect(activeId()).toBe('after')
      })

      it('moves to the last tabbable of the Item before it when the Indicator has none', async () => {
        await render(<Row width={270} around focusable={false} />)
        await focus(button('D'))
        expect(activeId()).toBe('button-D')

        await resize(THREE)

        expect(hiddenIds()).toEqual(['D', 'E'])
        expect(activeElement()).toBe(button('C'))
      })

      it('moves to the nearest visible Item after it when none is visible before it', async () => {
        await render(
          <Row width={270} around focusable={false} rootProps={{ collapseFrom: 'start' }} />,
        )
        await focus(button('A'))
        expect(activeId()).toBe('button-A')

        await resize(THREE)

        expect(hiddenIds()).toEqual(['A', 'B'])
        expect(activeElement()).toBe(button('C'))
      })

      it('leaves focus alone in an Item that stays visible', async () => {
        await render(<Row width={270} around />)
        await focus(button('A'))

        await resize(THREE)

        expect(hiddenIds()).toEqual(['D', 'E'])
        expect(activeElement()).toBe(button('A'))
      })
    })

    describe.skipIf(isJSDOM)('in the Indicator', () => {
      it('keeps the Indicator while it holds focus, and hides it at the first measure after focus leaves', async () => {
        const actionsRef: { current: any } = { current: null }
        await render(<Row width={THREE} around rootProps={{ actionsRef }} />)
        await focus(trigger())
        expect(indicator()).not.toHaveAttribute('hidden')

        await resize(270)

        expect(hiddenIds()).toEqual([])
        expect(indicator()).not.toHaveAttribute('hidden')
        expect(activeElement()).toBe(trigger())
        expect(byTestId('hidden-list').children).toHaveLength(0)

        await focus(after())
        await perform(() => actionsRef.current.measure())
        await layout()

        expect(indicator()).toHaveAttribute('hidden')
      })

      it('keeps the Indicator while an element in it has aria-expanded="true", and hides it after it closes', async () => {
        const actionsRef: { current: any } = { current: null }
        const { user } = await render(
          <Row width={THREE} around expandable rootProps={{ actionsRef }} />,
        )
        await user.click(trigger())
        expect(trigger()).toHaveAttribute('aria-expanded', 'true')
        await user.click(after())
        expect(activeElement()).toBe(after())

        await resize(270)

        expect(hiddenIds()).toEqual([])
        expect(indicator()).not.toHaveAttribute('hidden')

        await user.click(trigger())
        expect(trigger()).toHaveAttribute('aria-expanded', 'false')
        await user.click(after())
        await perform(() => actionsRef.current.measure())
        await layout()

        expect(indicator()).toHaveAttribute('hidden')
      })
    })
  })

  describe.skipIf(isJSDOM)('<OverflowList.HiddenItems /> as the Root resizes', () => {
    it('follows the hidden Items, in DOM order', async () => {
      await render(<Row width={270} />)
      expect(entries()).toEqual([])

      await resize(THREE)
      expect(entries()).toEqual(hiddenEntries(['D', 3], ['E', 4]))

      await resize(191)
      expect(entries()).toEqual(hiddenEntries(['C', 2], ['D', 3], ['E', 4]))

      await resize(270)
      expect(entries()).toEqual([])
    })
  })

  describe.skipIf(isJSDOM)('prop: onHiddenItemsChange', () => {
    it('is called with the initial reason when the first measure hides Items', async () => {
      const onHiddenItemsChange = vi.fn()
      await render(rowWith(onHiddenItemsChange))
      await layout()

      expect(onHiddenItemsChange).toHaveBeenCalledTimes(1)
      expect(onHiddenItemsChange.mock.calls[0][0]).toEqual(hiddenEntries(['D', 3], ['E', 4]))
      expect(onHiddenItemsChange.mock.calls[0][1].reason).toBe('initial')
    })

    it('is not called when the first measure hides nothing', async () => {
      const onHiddenItemsChange = vi.fn()
      await render(<Row width={270} rootProps={{ onHiddenItemsChange }} />)
      await layout()

      expect(onHiddenItemsChange).not.toHaveBeenCalled()
    })

    it('is called with the container-resize reason, once per change of the set', async () => {
      const onHiddenItemsChange = vi.fn()
      await render(rowWith(onHiddenItemsChange))
      await layout()
      onHiddenItemsChange.mockClear()

      await resize(191)
      expect(onHiddenItemsChange).toHaveBeenCalledTimes(1)
      expect(onHiddenItemsChange.mock.calls[0][0]).toEqual(
        hiddenEntries(['C', 2], ['D', 3], ['E', 4]),
      )
      expect(onHiddenItemsChange.mock.calls[0][1].reason).toBe('container-resize')

      await resize(190)
      expect(onHiddenItemsChange).toHaveBeenCalledTimes(1)

      await resize(270)
      expect(onHiddenItemsChange).toHaveBeenCalledTimes(2)
      expect(onHiddenItemsChange.mock.calls[1][0]).toEqual([])
      expect(onHiddenItemsChange.mock.calls[1][1].reason).toBe('container-resize')
    })

    it('is called with the none reason when the Items or the props change the set', async () => {
      const onHiddenItemsChange = vi.fn()
      const { setProps } = await render(rowWith(onHiddenItemsChange))
      await layout()
      onHiddenItemsChange.mockClear()

      await setProps({ items: spec(3) })
      await layout()

      expect(onHiddenItemsChange).toHaveBeenCalledTimes(1)
      expect(onHiddenItemsChange.mock.calls[0][0]).toEqual([])
      expect(onHiddenItemsChange.mock.calls[0][1].reason).toBe('none')
    })

    it('is a notification: cancel() does not undo the hiding', async () => {
      const onHiddenItemsChange = vi.fn((_items: unknown, details: any) => {
        details.cancel()
      })
      await render(rowWith(onHiddenItemsChange))
      await layout()

      expect(onHiddenItemsChange).toHaveBeenCalledTimes(1)
      expect(hiddenIds()).toEqual(['D', 'E'])
      expect(indicator()).not.toHaveAttribute('hidden')
    })
  })

  describe('warnings', () => {
    useWarningClock()

    it('warns once for an Item hidden while no Indicator is mounted', async () => {
      await expect(async () => {
        await render(<Row indicator={false} list={false} rootProps={{ maxVisibleItems: 3 }} />)
        await stop()
      }).toWarnDev(NO_INDICATOR)

      await expect(async () => {
        await tick(1000)
      }).not.toWarnDev()
    })

    it('warns once per Root: a rerender and a new measure repeat no warning', async () => {
      const actionsRef: { current: any } = { current: null }
      let update!: (props: object) => Promise<void>
      await expect(async () => {
        const result = await render(
          <Row indicator={false} list={false} rootProps={{ maxVisibleItems: 3, actionsRef }} />,
        )
        update = result.setProps
        await stop()
      }).toWarnDev(NO_INDICATOR)

      await expect(async () => {
        await update({ rootProps: { maxVisibleItems: 2, actionsRef } })
        await perform(() => actionsRef.current.measure())
        await stop()
      }).not.toWarnDev()
    })

    it('warns about nothing for a well-formed row', async () => {
      await expect(async () => {
        await render(<Row rootProps={{ maxVisibleItems: 3 }} />)
        await stop()
      }).not.toWarnDev()
    })

    it('warns about nothing on the server', async () => {
      await expect(async () => {
        await renderToString(
          <Row indicator={false} list={false} rootProps={{ maxVisibleItems: 3 }} />,
        )
        await stop()
      }).not.toWarnDev()
    })

    it.skipIf(isJSDOM)('warns once when the app’s CSS overrides hidden on an Item', async () => {
      await expect(async () => {
        await render(
          <Row
            width={THREE}
            items={spec(5).map((entry) => ({ ...entry, style: { display: 'flex' } }))}
          />,
        )
        await stop()
      }).toWarnDev(HIDDEN_OVERRIDDEN)

      await expect(async () => {
        await resize(191)
        await stop()
      }).not.toWarnDev()
    })

    it.skipIf(isJSDOM)('warns once when the Root’s own size depends on its Items', async () => {
      await expect(async () => {
        await render(<Row width={null} rootStyle={{ display: 'inline-flex', maxWidth: '200px' }} />)
        await stop()
      }).toWarnDev(ROOT_SIZE)

      await expect(async () => {
        await stop()
      }).not.toWarnDev()
    })

    it.skipIf(isJSDOM)('warns once for a visible Item that shrinks instead of hiding', async () => {
      await expect(async () => {
        await render(
          <Row
            width={200}
            items={spec(5).map((entry) => ({
              ...entry,
              style: { flex: '0 1 auto', minWidth: 0 },
            }))}
          />,
        )
        await stop()
      }).toWarnDev(SQUEEZED)
    })

    it.skipIf(isJSDOM)(
      'warns once when the pinned Items and the Indicator do not fit',
      async () => {
        await expect(async () => {
          await render(
            <Row width={100} items={spec(4, { A: { pinned: true }, B: { pinned: true } })} />,
          )
          await stop()
        }).toWarnDev(PINNED_FIT)

        expect(shownIds()).toEqual(['A', 'B'])
      },
    )

    it.skipIf(isJSDOM)('warns once when the Root is not a flex or grid container', async () => {
      await expect(async () => {
        await render(<Row width={THREE} rootStyle={{ display: 'block', height: '24px' }} />)
        await stop()
      }).toWarnDev(NOT_FLEX)
    })
  })

  describe.skipIf(!composes)('composite tab stop', () => {
    it.each([
      { name: 'Toolbar', Fixture: PlainToolbar },
      { name: 'Tabs', Fixture: PlainTabs },
    ])(
      'moves the tab stop of a $name to the first rendered Item when the Item holding it is hidden',
      async ({ Fixture }) => {
        await render(<Fixture />)
        expect(item('A')).toHaveAttribute('tabindex', '0')
        expect(item('B')).toHaveAttribute('tabindex', '-1')

        await perform(() => {
          item('A').hidden = true
        })
        await settle()

        expect(item('B')).toHaveAttribute('tabindex', '0')
        expect(item('C')).toHaveAttribute('tabindex', '-1')
      },
    )

    describe.skipIf(!isJSDOM)('an Item that holds focus', () => {
      it.each([
        { name: 'Toolbar', Fixture: PlainToolbar },
        { name: 'Tabs', Fixture: PlainTabs },
      ])('keeps the tab stop of a $name on it when it gets hidden', async ({ Fixture }) => {
        await render(<Fixture />)
        await focus(item('A'))
        expect(activeId()).toBe('item-A')

        await perform(() => {
          item('A').hidden = true
        })
        await settle()

        expect(item('A')).toHaveAttribute('tabindex', '0')
        expect(item('B')).toHaveAttribute('tabindex', '-1')
      })
    })
  })

  describe.skipIf(isJSDOM || !composes)('in a Toolbar', () => {
    it('moves the tab stop off a hidden Item, so Tab still reaches the toolbar', async () => {
      const { user } = await render(<OverflowToolbar width={270} collapseFrom="start" />)
      expect(tabStops()).toEqual(['item-A'])

      await resize(THREE)

      expect(hiddenIds()).toEqual(['A', 'B'])
      expect(tabStops()).toEqual(['item-C'])
      await focus(before())
      await user.tab()
      expect(activeId()).toBe('item-C')
    })

    it('reaches the trigger with the arrow keys as one more roving stop, and comes back', async () => {
      const { user } = await render(<OverflowToolbar width={THREE} collapseFrom="start" />)
      await layout()
      expect(hiddenIds()).toEqual(['A', 'B'])
      await focus(item('E'))

      await user.keyboard('{ArrowRight}')
      expect(activeId()).toBe('trigger')

      await user.keyboard('{ArrowLeft}')
      expect(activeId()).toBe('item-E')
    })

    it('lists the hidden Items in the trigger’s menu, in DOM order', async () => {
      const { user } = await render(<OverflowToolbar width={THREE} />)
      await layout()
      expect(hiddenIds()).toEqual(['D', 'E'])

      await user.click(trigger())

      const menuItems = await screen.findAllByRole('menuitem')
      expect(menuItems.map((element) => element.textContent)).toEqual(['D', 'E'])
    })
  })

  describe.skipIf(isJSDOM || !composes)('in Tabs', () => {
    it('keeps the selected tab, which is pinned, and hides the others from the end', async () => {
      await render(<OverflowTabs width={THREE} defaultValue="E" />)
      await layout()

      expect(hiddenIds()).toEqual(['C', 'D'])
      expect(item('E')).toHaveAttribute('aria-selected', 'true')
      expect(item('E')).toHaveAttribute('data-pinned')
    })

    it('selects a hidden tab chosen in the menu, pins it, and hides another', async () => {
      const { user } = await render(<OverflowTabs width={THREE} />)
      await layout()
      expect(hiddenIds()).toEqual(['D', 'E'])

      await user.click(trigger())
      await user.click(await screen.findByTestId('menu-D'))
      await layout()

      expect(item('D')).toHaveAttribute('aria-selected', 'true')
      expect(item('D')).toHaveAttribute('data-pinned')
      expect(hiddenIds()).toEqual(['C', 'E'])
    })

    it('moves the tab stop off a hidden selected tab, so Tab still reaches the tab list', async () => {
      const { user } = await render(<OverflowTabs width={270} collapseFrom="start" pin={false} />)
      expect(tabStops()).toEqual(['item-A'])

      await resize(THREE)

      expect(hiddenIds()).toEqual(['A', 'B'])
      expect(tabStops()).toEqual(['item-C'])
      await focus(before())
      await user.tab()
      expect(activeId()).toBe('item-C')
    })
  })

  describe.skipIf(isJSDOM || !composes)('in a Breadcrumb', () => {
    it('collapses from the start and keeps the first level and the page', async () => {
      await render(<OverflowBreadcrumb width={252} />)
      await layout()

      expect(hiddenIds()).toEqual(['Docs', 'Lib', 'UI'])
      expect(shownIds()).toEqual(['Home', 'Tabs', 'Page'])
      expect(indicator().previousElementSibling).toBe(item('Home'))
    })

    it('keeps only the first level and the page when nothing else fits', async () => {
      await render(<OverflowBreadcrumb width={240} />)
      await layout()

      expect(shownIds()).toEqual(['Home', 'Page'])
    })

    it('lists the hidden levels as links in the trigger’s menu', async () => {
      const { user } = await render(<OverflowBreadcrumb width={252} />)
      await layout()

      await user.click(trigger())

      const links = await screen.findAllByRole('menuitem')
      expect(links.map((element) => element.textContent)).toEqual(['Docs', 'Lib', 'UI'])
      expect(links.map((element) => element.getAttribute('href'))).toEqual(['/Docs', '/Lib', '/UI'])
    })
  })
})
