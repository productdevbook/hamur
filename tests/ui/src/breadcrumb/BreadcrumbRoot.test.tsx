import { describe, expect, it } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen, within } from '@mui/internal-test-utils'
import { CollectionTrail, Trail, ellipsisEntry, list, markup, root, sequence } from './fixtures'

/**
 * Breadcrumb.Root, Breadcrumb.List and Breadcrumb.Item: the navigation landmark and its name
 * (`labels.root`, the app's `aria-label` or `aria-labelledby`), the `ol` and its `li` Items without
 * roles, `render`, `className` and `style` on every part, the DOM order in a right-to-left page,
 * and the server render. Decisions 1, 2, 11, 12 and 15 and the Labels and SSR sections of
 * `docs/design/log/breadcrumb.md`; 5.1 to 5.3, 5.5 and 5.10 of `breadcrumb-research.md`.
 */
describe('<Breadcrumb.Root />', () => {
  const { render, renderToString } = createRenderer()

  describe('landmark and name', () => {
    it('renders a nav landmark named "Breadcrumb"', async () => {
      await render(<Trail />)
      const nav = screen.getByRole('navigation', { name: 'Breadcrumb' })
      expect(nav).toBe(root())
      expect(nav.tagName).toBe('NAV')
      expect(nav).toHaveAttribute('aria-label', 'Breadcrumb')
    })

    it('replaces the name with the aria-label the app gives', async () => {
      await render(<Trail rootProps={{ 'aria-label': 'You are here' }} />)
      expect(screen.getByRole('navigation', { name: 'You are here' })).toBe(root())
      expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBe(null)
    })

    it('replaces the name with aria-labelledby and writes no aria-label beside it', async () => {
      await render(
        <div>
          <h2 id="trail-heading">Location</h2>
          <Trail rootProps={{ 'aria-labelledby': 'trail-heading' }} />
        </div>,
      )
      expect(root()).toHaveAttribute('aria-labelledby', 'trail-heading')
      expect(root()).not.toHaveAttribute('aria-label')
      expect(screen.getByRole('navigation', { name: 'Location' })).toBe(root())
    })

    it('takes its name from labels.root', async () => {
      await render(<Trail rootProps={{ labels: { root: 'Fil d’Ariane' } }} />)
      expect(screen.getByRole('navigation', { name: 'Fil d’Ariane' })).toBe(root())
    })

    it('ignores an undefined labels.root override', async () => {
      await render(<Trail rootProps={{ labels: { root: undefined } }} />)
      expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBe(root())
    })

    it('replaces the nav with the element render gives, keeping the name', async () => {
      await render(<Trail rootProps={{ render: <div role="navigation" /> }} />)
      expect(root().tagName).toBe('DIV')
      expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBe(root())
    })
  })

  describe('list and items', () => {
    it('renders the List as an ol and each Item as an li, without roles or ARIA', async () => {
      await render(<Trail />)
      expect(list().tagName).toBe('OL')
      expect(list()).not.toHaveAttribute('role')
      const item = screen.getByTestId('item-0')
      expect(item.tagName).toBe('LI')
      expect(item.parentElement).toBe(list())
      for (const element of [list(), item]) {
        expect(element.getAttributeNames().filter((name) => name.startsWith('aria-'))).toEqual([])
      }
    })

    it('exposes the Items, and not the Separators, as list items', async () => {
      await render(<Trail />)
      const items = within(list()).getAllByRole('listitem')
      expect(items).toEqual([0, 1, 2, 3].map((index) => screen.getByTestId(`item-${index}`)))
      expect(list().children).toHaveLength(7)
    })
  })

  describe('className, style and render', () => {
    it.each([
      { name: 'Root', prop: 'rootProps', testId: 'root' },
      { name: 'List', prop: 'listProps', testId: 'list' },
      { name: 'Item', prop: 'itemProps', testId: 'item-0' },
      { name: 'Link', prop: 'linkProps', testId: 'link-0' },
      { name: 'Page', prop: 'pageProps', testId: 'page' },
      { name: 'Separator', prop: 'separatorProps', testId: 'separator-0' },
    ])('passes className and style to $name', async ({ prop, testId }) => {
      await render(<Trail {...{ [prop]: { className: 'custom', style: { color: 'red' } } }} />)
      expect(screen.getByTestId(testId)).toHaveClass('custom')
      expect(screen.getByTestId(testId).style.color).toBe('red')
    })

    it.each([
      { name: 'List', prop: 'listProps', testId: 'list' },
      { name: 'Item', prop: 'itemProps', testId: 'item-0' },
      { name: 'Page', prop: 'pageProps', testId: 'page' },
    ])('renders $name as the element render gives', async ({ prop, testId }) => {
      await render(<Trail {...{ [prop]: { render: <section /> } }} />)
      expect(screen.getByTestId(testId).tagName).toBe('SECTION')
    })
  })

  describe('direction', () => {
    it('keeps the DOM order root first in a right-to-left page, with no direction attribute', async () => {
      await render(
        <div dir="rtl">
          <Trail current="link" />
        </div>,
      )
      expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
        'Home',
        'Docs',
        'Components',
        'Navigation',
      ])
      expect(screen.getByTestId('separator-0')).not.toHaveAttribute('data-direction')
      expect(root()).not.toHaveAttribute('data-direction')
    })
  })

  describe('server rendering', () => {
    it('renders the final markup on the server, a collapsed Collection included', async () => {
      const { container } = await renderToString(
        <CollectionTrail collectionProps={{ maxItems: 4, itemsAfterCollapse: 2 }} />,
      )
      const nav = container.querySelector('nav')!
      expect(nav).toHaveAttribute('aria-label', 'Breadcrumb')
      expect(nav.querySelector('ol')).not.toBe(null)
      expect(sequence(container)).toEqual(['Home', '…', 'API', 'Props'])
      expect(ellipsisEntry(container)).toHaveAttribute('data-label', 'Show hidden levels')
      expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
      expect(container.querySelector('[aria-current="page"]')!.textContent).toBe('Props')
      const separators = Array.from(container.querySelectorAll('ol > [aria-hidden="true"]'))
      expect(separators.map((separator) => separator.textContent)).toEqual(['/', '/', '/'])
    })

    it('hydrates the server markup without a change, a warning or an error, and equals a client render', async () => {
      const element = <CollectionTrail collectionProps={{ maxItems: 4, itemsAfterCollapse: 2 }} />
      const { container, hydrate } = await renderToString(element)
      const nav = container.querySelector('nav')!
      const server = markup(nav)
      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
      expect(container.querySelector('nav')).toBe(nav)
      expect(markup(nav)).toBe(server)

      const { container: client } = await render(element)
      expect(markup(client.querySelector('nav')!)).toBe(server)
    })
  })
})
