import { describe, expect, it } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  CollectionTrail,
  ExpandableTrail,
  LEVELS,
  ellipsisEntry,
  hidden,
  keys,
  keysWith,
  list,
  sequence,
  wait,
} from './fixtures'

/**
 * Breadcrumb.Collection: the entries it hands its child, the collapse by count (`maxItems`, a
 * threshold, with `itemsBeforeCollapse` and `itemsAfterCollapse`), which never hides a single
 * level or the last one, the ellipsis entry and its label with `{count}`, the hidden levels in a
 * Menu, inline expansion by raising `maxItems`, and the `maxItems` development warning. Decisions
 * 6, 7 and 14 and the Collapse, Labels and Development warnings sections of
 * `docs/design/log/breadcrumb.md`; 5.3, 5.4 and 5.10 of `breadcrumb-research.md`.
 */
const labels = (count: number) => LEVELS.slice(0, count).map((level) => level.label)

describe('<Breadcrumb.Collection />', () => {
  const { render } = createRenderer()

  describe('entries', () => {
    it('renders every level when maxItems is not given', async () => {
      await render(<CollectionTrail />)
      expect(sequence()).toEqual(labels(7))
      expect(ellipsisEntry()).toBe(null)
    })

    it('renders no element of its own: the List holds the Items and Separators directly', async () => {
      await render(<CollectionTrail count={3} />)
      const children = Array.from(list().children)
      expect(children.map((child) => child.tagName)).toEqual(['LI', 'LI', 'LI', 'LI', 'LI'])
      expect(children.map((child) => child.getAttribute('aria-hidden'))).toEqual([
        null,
        'true',
        null,
        'true',
        null,
      ])
    })

    it('keys each item entry item-<index> and marks the first and last by rendered position', async () => {
      await render(<CollectionTrail count={4} />)
      expect(keys()).toEqual(['item-0', 'item-1', 'item-2', 'item-3'])
      expect(keysWith('data-first')).toEqual(['item-0'])
      expect(keysWith('data-last')).toEqual(['item-3'])
      expect(screen.getByText('Navigation')).toHaveAttribute('aria-current', 'page')
    })

    it('keeps the index of each level in items, and first and last, when collapsed', async () => {
      await render(<CollectionTrail collectionProps={{ maxItems: 4, itemsAfterCollapse: 2 }} />)
      expect(keys()).toEqual(['item-0', 'ellipsis', 'item-5', 'item-6'])
      expect(
        Array.from(document.querySelectorAll('[data-index]')).map((entry) =>
          entry.getAttribute('data-index'),
        ),
      ).toEqual(['0', '5', '6'])
      expect(keysWith('data-first')).toEqual(['item-0'])
      expect(keysWith('data-last')).toEqual(['item-6'])
    })
  })

  describe('collapse', () => {
    it.each([
      { name: 'the count equals maxItems', count: 4, maxItems: 4 },
      { name: 'the count is under maxItems', count: 3, maxItems: 5 },
    ])('renders every level when $name', async ({ count, maxItems }) => {
      await render(<CollectionTrail count={count} collectionProps={{ maxItems }} />)
      expect(sequence()).toEqual(labels(count))
      expect(ellipsisEntry()).toBe(null)
    })

    it.each([
      {
        name: '7 levels, maxItems 4, 1 before and 2 after',
        count: 7,
        props: { maxItems: 4, itemsBeforeCollapse: 1, itemsAfterCollapse: 2 },
        shown: ['Home', '…', 'API', 'Props'],
        hiddenLevels: ['Docs', 'Components', 'Navigation', 'Breadcrumb'],
      },
      {
        name: '5 levels, maxItems 4, 1 before and 2 after',
        count: 5,
        props: { maxItems: 4, itemsBeforeCollapse: 1, itemsAfterCollapse: 2 },
        shown: ['Home', '…', 'Navigation', 'Breadcrumb'],
        hiddenLevels: ['Docs', 'Components'],
      },
      {
        name: '7 levels, maxItems 3, the default 1 before and 1 after',
        count: 7,
        props: { maxItems: 3 },
        shown: ['Home', '…', 'Props'],
        hiddenLevels: ['Docs', 'Components', 'Navigation', 'Breadcrumb', 'API'],
      },
      {
        name: '5 levels, maxItems 2, 0 before and 1 after',
        count: 5,
        props: { maxItems: 2, itemsBeforeCollapse: 0 },
        shown: ['…', 'Breadcrumb'],
        hiddenLevels: ['Home', 'Docs', 'Components', 'Navigation'],
      },
    ])('collapses $name', async ({ count, props, shown, hiddenLevels }) => {
      await render(<CollectionTrail count={count} collectionProps={props} />)
      expect(sequence()).toEqual(shown)
      expect(hidden()).toEqual(hiddenLevels)
    })

    it('treats maxItems as a threshold, not a total: 6 levels, maxItems 3, 2 before and 2 after show four levels and the ellipsis', async () => {
      await expect(async () => {
        await render(
          <CollectionTrail
            count={6}
            collectionProps={{ maxItems: 3, itemsBeforeCollapse: 2, itemsAfterCollapse: 2 }}
          />,
        )
        await wait(20)
      }).toWarnDev('Breadcrumb')
      expect(sequence()).toEqual(['Home', 'Docs', '…', 'Breadcrumb', 'API'])
      expect(hidden()).toEqual(['Components', 'Navigation'])
    })

    it('does not collapse when only one level would be hidden', async () => {
      await expect(async () => {
        await render(
          <CollectionTrail
            count={4}
            collectionProps={{ maxItems: 3, itemsBeforeCollapse: 1, itemsAfterCollapse: 2 }}
          />,
        )
        await wait(20)
      }).toWarnDev('Breadcrumb')
      expect(sequence()).toEqual(labels(4))
      expect(ellipsisEntry()).toBe(null)
    })

    it('does not collapse when the levels kept before and after cover every level', async () => {
      await expect(async () => {
        await render(
          <CollectionTrail
            count={5}
            collectionProps={{ maxItems: 4, itemsBeforeCollapse: 3, itemsAfterCollapse: 3 }}
          />,
        )
        await wait(20)
      }).toWarnDev('Breadcrumb')
      expect(sequence()).toEqual(labels(5))
      expect(ellipsisEntry()).toBe(null)
    })

    it('keeps the last level visible when itemsAfterCollapse is 0', async () => {
      await render(
        <CollectionTrail count={6} collectionProps={{ maxItems: 3, itemsAfterCollapse: 0 }} />,
      )
      expect(sequence()).toEqual(['Home', '…', 'API'])
      expect(keysWith('data-last')).toEqual(['item-5'])
      expect(screen.getByText('API')).toHaveAttribute('aria-current', 'page')
    })

    it('treats a negative itemsBeforeCollapse as 0', async () => {
      await render(
        <CollectionTrail count={5} collectionProps={{ maxItems: 2, itemsBeforeCollapse: -1 }} />,
      )
      expect(sequence()).toEqual(['…', 'Breadcrumb'])
      expect(keysWith('data-first')).toEqual([])
    })
  })

  describe('the ellipsis entry', () => {
    it('carries the hidden levels, their range in items, the key "ellipsis" and the label "Show hidden levels"', async () => {
      await render(<CollectionTrail collectionProps={{ maxItems: 4, itemsAfterCollapse: 2 }} />)
      const entry = ellipsisEntry()!
      expect(entry).toHaveAttribute('data-label', 'Show hidden levels')
      expect(entry).toHaveAttribute('data-start', '1')
      expect(entry).toHaveAttribute('data-end', '5')
      expect(hidden()).toEqual(['Docs', 'Components', 'Navigation', 'Breadcrumb'])
      expect(entry).not.toHaveAttribute('data-first')
      expect(entry).not.toHaveAttribute('data-last')
    })

    it('substitutes {count} in labels.ellipsis with the number of hidden levels', async () => {
      await render(
        <CollectionTrail
          rootProps={{ labels: { ellipsis: 'Show {count} more levels' } }}
          collectionProps={{ maxItems: 4, itemsAfterCollapse: 2 }}
        />,
      )
      expect(ellipsisEntry()).toHaveAttribute('data-label', 'Show 4 more levels')
    })

    it('ignores an undefined labels.ellipsis override', async () => {
      await render(
        <CollectionTrail
          rootProps={{ labels: { ellipsis: undefined } }}
          collectionProps={{ maxItems: 3 }}
        />,
      )
      expect(ellipsisEntry()).toHaveAttribute('data-label', 'Show hidden levels')
    })
  })

  describe('hidden levels in a Menu', () => {
    it('names the trigger with the entry’s label and lists the hidden levels as links when opened', async () => {
      const { user } = await render(
        <CollectionTrail menu collectionProps={{ maxItems: 4, itemsAfterCollapse: 2 }} />,
      )
      const trigger = screen.getByRole('button', { name: 'Show hidden levels' })
      expect(trigger).toBe(screen.getByTestId('ellipsis-trigger'))
      expect(screen.getByTestId('ellipsis').parentElement).toBe(trigger)
      expect(screen.getByTestId('ellipsis')).toHaveAttribute('aria-hidden', 'true')
      expect(screen.queryByTestId('hidden-levels')).toBe(null)

      await user.click(trigger)

      const items = await screen.findAllByRole('menuitem')
      expect(items.map((item) => item.textContent)).toEqual([
        'Docs',
        'Components',
        'Navigation',
        'Breadcrumb',
      ])
      expect(items.map((item) => item.tagName)).toEqual(['A', 'A', 'A', 'A'])
      expect(items.map((item) => item.getAttribute('href'))).toEqual(
        LEVELS.slice(1, 5).map((level) => level.href),
      )
    })
  })

  describe('inline expansion', () => {
    it('renders every level after a button raises maxItems, and focus stays on the button', async () => {
      const { user } = await render(<ExpandableTrail />)
      const button = screen.getByRole('button', { name: 'Show all levels' })
      expect(sequence()).toEqual(['Home', '…', 'Props'])

      await user.click(button)

      expect(sequence()).toEqual(labels(7))
      expect(ellipsisEntry()).toBe(null)
      expect(button).toHaveFocus()
    })
  })

  describe('development warnings', () => {
    it('warns once when itemsBeforeCollapse plus itemsAfterCollapse reach maxItems', async () => {
      await expect(async () => {
        await render(
          <CollectionTrail
            count={6}
            collectionProps={{ maxItems: 3, itemsBeforeCollapse: 2, itemsAfterCollapse: 2 }}
          />,
        )
        await wait(20)
      }).toWarnDev('Breadcrumb')
    })

    it('does not warn when they stay under maxItems', async () => {
      await expect(async () => {
        await render(<CollectionTrail count={6} collectionProps={{ maxItems: 3 }} />)
        await wait(20)
      }).not.toWarnDev()
    })
  })
})
