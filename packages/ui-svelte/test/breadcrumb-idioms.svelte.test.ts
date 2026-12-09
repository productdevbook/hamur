import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BreadcrumbAuditFixture from './fixtures/BreadcrumbAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state<Record<string, any>>({ ref: null, ...props })
  apps.push(mount(BreadcrumbAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)!
  return {
    container,
    current,
    get,
    entries: () =>
      [...container.querySelectorAll<HTMLElement>('li[data-testid^=entry-]')].map(
        (item) => item.textContent?.trim() ?? '',
      ),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

describe('Breadcrumb: parts', () => {
  it('renders the landmark, the list and the items as nav, ol and li', async () => {
    const view = await render()
    expect(view.get('root').tagName).toBe('NAV')
    expect(view.get('root').getAttribute('aria-label')).toBe('Breadcrumb')
    expect(view.get('list').tagName).toBe('OL')
    expect(view.get('item').tagName).toBe('LI')
    expect(view.get('link').tagName).toBe('A')
    expect(view.get('page').tagName).toBe('SPAN')
  })

  it('names the landmark from aria-label, aria-labelledby and labels', async () => {
    const own = await render({ root: { 'aria-label': 'Where you are' } })
    expect(own.get('root').getAttribute('aria-label')).toBe('Where you are')
    const labelled = await render({ root: { 'aria-labelledby': 'heading' } })
    expect(labelled.get('root').hasAttribute('aria-label')).toBe(false)
    expect(labelled.get('root').getAttribute('aria-labelledby')).toBe('heading')
    const labels = await render({ root: { labels: { root: 'Chemin' } } })
    expect(labels.get('root').getAttribute('aria-label')).toBe('Chemin')
    await labels.update({ root: { labels: { root: 'Pfad' } } })
    expect(labels.get('root').getAttribute('aria-label')).toBe('Pfad')
  })

  it('marks the active link as the current page and states it', async () => {
    const plain = await render()
    expect(plain.get('link').hasAttribute('aria-current')).toBe(false)
    expect(plain.get('link').hasAttribute('data-active')).toBe(false)
    const view = await render({ link: { active: true } })
    expect(view.get('link').getAttribute('aria-current')).toBe('page')
    expect(view.get('link').hasAttribute('data-active')).toBe(true)
    expect(view.get('link').getAttribute('href')).toBe('/')
    await view.update({ link: { active: false } })
    expect(view.get('link').hasAttribute('aria-current')).toBe(false)
  })

  it('lets an aria-current given to the link win', async () => {
    const view = await render({ link: { active: true, 'aria-current': 'location' } })
    expect(view.get('link').getAttribute('aria-current')).toBe('location')
  })

  it('marks the page as the current page', async () => {
    const view = await render()
    expect(view.get('page').getAttribute('aria-current')).toBe('page')
  })

  it('renders the separator and the ellipsis hidden with their default text', async () => {
    const view = await render()
    expect(view.get('separator').tagName).toBe('LI')
    expect(view.get('separator').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('separator').textContent).toBe('/')
    expect(view.get('custom-separator').textContent).toBe('>')
    expect(view.get('ellipsis').tagName).toBe('SPAN')
    expect(view.get('ellipsis').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('ellipsis').textContent).toBe('…')
  })
})

describe('Breadcrumb: outside a Root', () => {
  it('renders every part but the Collection as it does inside', async () => {
    const view = await render({ variant: 'outside' })
    expect(view.get('list').tagName).toBe('OL')
    expect(view.get('item').tagName).toBe('LI')
    expect(view.get('link').getAttribute('aria-current')).toBe('page')
    expect(view.get('link').hasAttribute('data-active')).toBe(true)
    expect(view.get('page').getAttribute('aria-current')).toBe('page')
    expect(view.get('separator').textContent).toBe('/')
    expect(view.get('separator').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('ellipsis').textContent).toBe('…')
  })

  it('throws a pointed error for a Collection outside a Root', () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() =>
      mount(BreadcrumbAuditFixture, {
        target: container,
        props: { variant: 'collection-outside' },
      }),
    ).toThrow('BreadcrumbRootContext is missing')
  })
})

describe('Breadcrumb: Collection', () => {
  it('renders each level without a collapse', async () => {
    const view = await render({ variant: 'collection' })
    expect(view.entries()).toEqual(['Home', 'Docs', 'Components', 'Navigation', 'Breadcrumb'])
    expect(view.get('entry-4').querySelector('span')!.getAttribute('aria-current')).toBe('page')
    expect(view.get('entry-0').querySelector('a')!.getAttribute('href')).toBe('/')
  })

  it('collapses past maxItems into one ellipsis entry named by the labels', async () => {
    const view = await render({ variant: 'collection', collection: { maxItems: 3 } })
    expect(view.entries()).toEqual(['Home', '…', 'Breadcrumb'])
    expect(view.get('trigger').getAttribute('aria-label')).toBe('Show hidden levels')
  })

  it('keeps the levels before and after the collapse', async () => {
    const view = await render({
      variant: 'collection',
      collection: { maxItems: 4, itemsBeforeCollapse: 2, itemsAfterCollapse: 1 },
    })
    expect(view.entries()).toEqual(['Home', 'Docs', '…', 'Breadcrumb'])
  })

  it('names the ellipsis from labels with the count, and follows a change of them', async () => {
    const view = await render({
      variant: 'collection',
      root: { labels: { ellipsis: 'Show {count} more' } },
      collection: { maxItems: 3 },
    })
    expect(view.get('trigger').getAttribute('aria-label')).toBe('Show 3 more')
    await view.update({ root: { labels: { ellipsis: 'Zeige {count}' } } })
    expect(view.get('trigger').getAttribute('aria-label')).toBe('Zeige 3')
  })

  it('follows a change of items and of maxItems', async () => {
    const view = await render({ variant: 'collection', collection: { maxItems: 3 } })
    await view.update({ collection: {} })
    expect(view.entries().length).toBe(5)
    await view.update({
      items: [
        { label: 'A', href: '/a' },
        { label: 'B', href: '/b' },
      ],
    })
    expect(view.entries()).toEqual(['A', 'B'])
  })

  it('warns once in development when the kept levels reach maxItems', async () => {
    await render({ variant: 'collection', collection: { maxItems: 2 } })
    expect(errors.length).toBeGreaterThan(0)
    expect(String(errors[0][0])).toContain('maxItems')
    errors.splice(0)
  })
})

describe('Breadcrumb: Separator inside an Item', () => {
  it('warns in development when a separator li is inside an item', async () => {
    await render({ variant: 'separator-in-item' })
    expect(errors.length).toBe(1)
    expect(String(errors[0][0])).toContain('Separator')
    errors.splice(0)
  })
})

describe('Breadcrumb: rendering idioms', () => {
  it('renders through a render snippet with props and state', async () => {
    const view = await render({ variant: 'render' })
    expect(view.get('root').tagName).toBe('DIV')
    expect(view.get('root').getAttribute('data-rendered')).toBe('yes')
    expect(view.get('root').getAttribute('aria-label')).toBe('Breadcrumb')
    expect(view.get('link').getAttribute('data-seen')).toBe('true')
    expect(view.get('link').getAttribute('aria-current')).toBe('page')
    expect(view.get('link').textContent?.trim()).toBe('Home')
  })

  it('takes class and style as strings, objects and functions of the state', async () => {
    const view = await render({
      link: {
        active: true,
        class: (state: any) => (state.active ? 'current' : 'other'),
        style: (state: any) => ({ opacity: state.active ? '0.5' : '1' }),
      },
      list: { class: ['one', 'two'], style: 'color: red' },
    })
    expect(view.get('link').className).toBe('current')
    expect(view.get('link').style.opacity).toBe('0.5')
    expect(view.get('list').className).toBe('one two')
    expect(view.get('list').style.color).toBe('red')
    await view.update({
      link: { active: false, class: (state: any) => (state.active ? 'current' : 'other') },
    })
    expect(view.get('link').className).toBe('other')
  })

  it('binds the ref to the nav element', async () => {
    const view = await render()
    expect(view.current.ref).toBe(view.get('root'))
  })

  it('runs the handlers of the author, in either spelling', async () => {
    // preventDefault keeps a browser run from following the link out of the test page.
    const onclick = vi.fn((event: Event) => event.preventDefault())
    const onClick = vi.fn((event: Event) => event.preventDefault())
    const view = await render({ link: { onclick } })
    view.get('link').click()
    await settle()
    expect(onclick).toHaveBeenCalledTimes(1)
    const camel = await render({ link: { onClick } })
    camel.get('link').click()
    await settle()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('passes attributes through to the element', async () => {
    const view = await render({ list: { id: 'trail', 'data-extra': 'x', title: 'Trail' } })
    expect(view.get('list').id).toBe('trail')
    expect(view.get('list').getAttribute('data-extra')).toBe('x')
    expect(view.get('list').title).toBe('Trail')
  })
})
