import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Breadcrumb } from '../src/breadcrumb'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

const quiet = () => {
  for (const log of logs)
    (log as { mockImplementation(fn: () => void): void }).mockImplementation(() => {})
}
const messages = () => logs.flatMap((log) => log.mock.calls.map((call) => String(call[0])))
const clearLogs = () => {
  for (const log of logs) (log as { mockClear(): void }).mockClear()
}

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

const trail = (items: string[], collapse: Record<string, unknown> = {}, rootProps = {}) =>
  h(Breadcrumb.Root, { 'data-testid': 'root', ...rootProps }, () =>
    h(Breadcrumb.List, { 'data-testid': 'list' }, () =>
      h(Breadcrumb.Collection, { items, ...collapse }, (entry: any) =>
        entry.type === 'ellipsis'
          ? [
              h(Breadcrumb.Separator, { 'data-testid': `sep-${entry.key}` }),
              h(Breadcrumb.Item, null, () =>
                h(
                  'button',
                  { 'aria-label': entry.label, 'data-testid': `hidden-${entry.key}` },
                  h(Breadcrumb.Ellipsis, { 'data-testid': `ellipsis-${entry.key}` }),
                ),
              ),
            ]
          : [
              !entry.first ? h(Breadcrumb.Separator, { 'data-testid': `sep-${entry.key}` }) : null,
              h(Breadcrumb.Item, { 'data-testid': `item-${entry.key}` }, () =>
                entry.last
                  ? h(Breadcrumb.Page, { 'data-testid': 'page' }, () => entry.item)
                  : h(Breadcrumb.Link, { href: `/${entry.item}` }, () => entry.item),
              ),
            ],
      ),
    ),
  )

const serverTrail = () => trail(['a', 'b', 'c', 'd', 'e'], { maxItems: 3 })

describe('Breadcrumb: the idioms of the Breadcrumb before the primitive', () => {
  it('renders the landmark, the list, the items, links, the page and the separators', async () => {
    const container = mount(() => trail(['Home', 'Docs', 'Page']))
    await settle()
    const root = byId(container, 'root')!
    expect(root.tagName).toBe('NAV')
    expect(root.getAttribute('aria-label')).toBe('Breadcrumb')
    expect(byId(container, 'list')!.tagName).toBe('OL')
    const items = container.querySelectorAll('ol > li')
    expect([...items].map((li) => li.getAttribute('aria-hidden') ?? li.tagName)).toEqual([
      'LI',
      'true',
      'LI',
      'true',
      'LI',
    ])
    expect(container.querySelectorAll('a').length).toBe(2)
    expect(container.querySelector('a')!.getAttribute('href')).toBe('/Home')
    const page = byId(container, 'page')!
    expect(page.tagName).toBe('SPAN')
    expect(page.getAttribute('aria-current')).toBe('page')
    expect(page.textContent).toBe('Page')
    const separator = container.querySelector('li[aria-hidden="true"]')!
    expect(separator.textContent).toBe('/')
  })

  it('names the landmark with labels.root unless it has aria-label or aria-labelledby', async () => {
    const container = mount(() => [
      trail(['a'], {}, { 'data-testid': 'labels', labels: { root: 'Trail' } }),
      trail(
        ['a'],
        {},
        { 'data-testid': 'named', 'aria-label': 'Where', labels: { root: 'Trail' } },
      ),
      trail(['a'], {}, { 'data-testid': 'by', 'aria-labelledby': 'heading' }),
    ])
    await settle()
    expect(byId(container, 'labels')!.getAttribute('aria-label')).toBe('Trail')
    expect(byId(container, 'named')!.getAttribute('aria-label')).toBe('Where')
    expect(byId(container, 'by')!.hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'by')!.getAttribute('aria-labelledby')).toBe('heading')
  })

  it('collapses the trail into an ellipsis entry named with labels.ellipsis', async () => {
    const container = mount(() =>
      trail(['a', 'b', 'c', 'd', 'e'], { maxItems: 3 }, { labels: { ellipsis: '{count} more' } }),
    )
    await settle()
    const hidden = container.querySelector<HTMLElement>('[data-testid^="hidden-"]')!
    expect(hidden.getAttribute('aria-label')).toBe('3 more')
    const ellipsis = container.querySelector('[data-testid^="ellipsis-"]')!
    expect(ellipsis.tagName).toBe('SPAN')
    expect(ellipsis.getAttribute('aria-hidden')).toBe('true')
    expect(ellipsis.textContent).toBe('…')
    expect(container.querySelectorAll('ol > li:not([aria-hidden])').length).toBe(3)
  })

  it('follows a change of the items and of labels', async () => {
    const items = ref(['a', 'b'])
    const labels = ref({ root: 'One' })
    const container = mount(() => trail(items.value, {}, { labels: labels.value }))
    await settle()
    expect(container.querySelectorAll('ol > li:not([aria-hidden])').length).toBe(2)
    items.value = ['a', 'b', 'c']
    labels.value = { root: 'Two' }
    await settle()
    expect(container.querySelectorAll('ol > li:not([aria-hidden])').length).toBe(3)
    expect(byId(container, 'root')!.getAttribute('aria-label')).toBe('Two')
  })

  it('marks an active link as the current page and keeps its href', async () => {
    const container = mount(() =>
      h(Breadcrumb.Root, null, () =>
        h(Breadcrumb.List, null, () =>
          h(Breadcrumb.Item, null, () => [
            h(Breadcrumb.Link, { href: '/x', active: true, 'data-testid': 'on' }, () => 'On'),
            h(
              Breadcrumb.Link,
              { href: '/y', active: true, 'aria-current': 'location', 'data-testid': 'own' },
              () => 'Own',
            ),
            h(Breadcrumb.Link, { href: '/z', 'data-testid': 'off' }, () => 'Off'),
          ]),
        ),
      ),
    )
    await settle()
    const on = byId(container, 'on')!
    expect(on.getAttribute('aria-current')).toBe('page')
    expect(on.hasAttribute('data-active')).toBe(true)
    expect(on.getAttribute('href')).toBe('/x')
    expect(byId(container, 'own')!.getAttribute('aria-current')).toBe('location')
    expect(byId(container, 'off')!.hasAttribute('aria-current')).toBe(false)
    expect(byId(container, 'off')!.hasAttribute('data-active')).toBe(false)
  })

  it('gives the link state to the class function and the render function', async () => {
    const container = mount(() =>
      h(Breadcrumb.Root, null, () =>
        h(Breadcrumb.List, null, () =>
          h(Breadcrumb.Item, null, () => [
            h(
              Breadcrumb.Link,
              {
                href: '/x',
                active: true,
                className: (state: any) => (state.active ? 'is-active' : 'idle'),
                'data-testid': 'classed',
              },
              () => 'A',
            ),
            h(
              Breadcrumb.Link,
              {
                href: '/y',
                render: (props: any, state: any) =>
                  h('span', { ...props, 'data-active-state': String(state.active) }),
                'data-testid': 'rendered',
              },
              () => 'B',
            ),
          ]),
        ),
      ),
    )
    await settle()
    expect(byId(container, 'classed')!.className).toBe('is-active')
    expect(byId(container, 'rendered')!.tagName).toBe('SPAN')
    expect(byId(container, 'rendered')!.getAttribute('data-active-state')).toBe('false')
  })

  it('renders a custom separator and ellipsis in place of the defaults', async () => {
    const container = mount(() =>
      h(Breadcrumb.Root, null, () =>
        h(Breadcrumb.List, null, () => [
          h(Breadcrumb.Separator, { 'data-testid': 'sep' }, () => '>'),
          h(Breadcrumb.Item, null, () =>
            h(Breadcrumb.Ellipsis, { 'data-testid': 'dots' }, () => '...'),
          ),
        ]),
      ),
    )
    await settle()
    expect(byId(container, 'sep')!.textContent).toBe('>')
    expect(byId(container, 'dots')!.textContent).toBe('...')
  })

  it('merges the class and the style of an author with its own', async () => {
    const container = mount(() =>
      h(Breadcrumb.Root, { class: 'nav', style: { color: 'red' }, 'data-testid': 'root' }, () =>
        h(Breadcrumb.List, null),
      ),
    )
    await settle()
    const root = byId(container, 'root')!
    expect(root.className).toBe('nav')
    expect(root.style.color).toBe('red')
  })

  it('exposes the root element as $el', async () => {
    const root = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(Breadcrumb.Root, { ref: root, 'data-testid': 'root' }, () => h(Breadcrumb.List)),
    )
    await settle()
    expect(root.value!.$el).toBe(byId(container, 'root'))
  })

  it('warns for a trail whose kept levels reach maxItems, when the props change', async () => {
    quiet()
    const max = ref(5)
    mount(() =>
      trail(['a', 'b', 'c'], {
        maxItems: max.value,
        itemsBeforeCollapse: 2,
        itemsAfterCollapse: 2,
      }),
    )
    await settle()
    expect(messages()).toEqual([])
    max.value = 3
    await settle()
    expect(messages().length).toBe(1)
    expect(messages()[0]).toContain('Breadcrumb')
    clearLogs()
  })

  it('warns when a separator li sits inside an item', async () => {
    quiet()
    mount(() =>
      h(Breadcrumb.Root, null, () =>
        h(Breadcrumb.List, null, () => h(Breadcrumb.Item, null, () => h(Breadcrumb.Separator))),
      ),
    )
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(messages().length).toBe(1)
    expect(messages()[0]).toContain('Separator')
    clearLogs()
  })

  it('throws outside a Root', () => {
    quiet()
    const container = document.createElement('div')
    const app = createApp({ render: () => h(Breadcrumb.Collection, { items: [] }, () => []) })
    expect(() => app.mount(container)).toThrow(/BreadcrumbRootContext is missing/)
    clearLogs()
  })

  it('renders on the server and hydrates with no mismatch', async () => {
    const render = serverTrail
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toMatch(/<nav[^>]* aria-label="Breadcrumb"/)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(container.querySelector('nav')!.getAttribute('aria-label')).toBe('Breadcrumb')
  })
})
