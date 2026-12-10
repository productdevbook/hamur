import { createEffect, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { Breadcrumb } from '../src/breadcrumb'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}

beforeEach(() => {
  reset()
})

const ITEMS = ['Home', 'Library', 'Data', 'Reports', 'Current']

const trail = (
  rootProps: Record<string, unknown> = {},
  collection: Record<string, unknown> = {},
) => (
  <Breadcrumb.Root {...rootProps}>
    <Breadcrumb.List>
      <Breadcrumb.Collection items={ITEMS} {...collection}>
        {(entry) =>
          entry.type === 'ellipsis' ? (
            <>
              <Breadcrumb.Item>
                <button type="button" aria-label={entry.label} data-testid="more">
                  <Breadcrumb.Ellipsis />
                </button>
              </Breadcrumb.Item>
              <Breadcrumb.Separator />
            </>
          ) : (
            <>
              <Breadcrumb.Item>
                {entry.last ? (
                  <Breadcrumb.Page>{entry.item}</Breadcrumb.Page>
                ) : (
                  <Breadcrumb.Link href={`/${entry.item}`}>{entry.item}</Breadcrumb.Link>
                )}
              </Breadcrumb.Item>
              {entry.last ? null : <Breadcrumb.Separator />}
            </>
          )
        }
      </Breadcrumb.Collection>
    </Breadcrumb.List>
  </Breadcrumb.Root>
)

const texts = (container: Element) =>
  [...container.querySelectorAll('li')].map((li) => li.textContent)

describe('Breadcrumb idioms', () => {
  it('renders the landmark, the list, the levels, the separators and the page', async () => {
    const { container } = render(() => trail())
    await settle()
    const nav = container.querySelector('nav')!
    expect(nav.getAttribute('aria-label')).toBe('Breadcrumb')
    expect(nav.querySelector('ol')).not.toBeNull()
    expect(container.querySelectorAll('a').length).toBe(4)
    const page = container.querySelector('span[aria-current="page"]')!
    expect(page.textContent).toBe('Current')
    expect(page.tagName).toBe('SPAN')
    const separators = [...container.querySelectorAll('li[aria-hidden="true"]')]
    expect(separators.length).toBe(4)
    expect(separators[0].textContent).toBe('/')
    expect(container.querySelector('a')!.getAttribute('aria-current')).toBe(null)
  })

  it('names the landmark with labels.root, and yields to aria-label and aria-labelledby', async () => {
    const [labels, setLabels] = createSignal<{ root?: string } | undefined>({ root: 'Trail' })
    const { container } = render(() => (
      <>
        <Breadcrumb.Root labels={labels()} data-testid="a" />
        <Breadcrumb.Root labels={{ root: 'Ignored' }} aria-label="Own" data-testid="b" />
        <Breadcrumb.Root labels={{ root: 'Ignored' }} aria-labelledby="x" data-testid="c" />
      </>
    ))
    await settle()
    const nav = (id: string) => container.querySelector(`[data-testid="${id}"]`)!
    expect(nav('a').getAttribute('aria-label')).toBe('Trail')
    expect(nav('b').getAttribute('aria-label')).toBe('Own')
    expect(nav('c').getAttribute('aria-label')).toBe(null)
    expect(nav('c').getAttribute('aria-labelledby')).toBe('x')
    setLabels(undefined)
    await settle()
    expect(nav('a').getAttribute('aria-label')).toBe('Breadcrumb')
  })

  it('marks a Link active with aria-current and data-active, following a signal', async () => {
    const [active, setActive] = createSignal(false)
    const { container } = render(() => (
      <Breadcrumb.Root>
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <Breadcrumb.Link
              href="/here"
              active={active()}
              className={(state) => (state.active ? 'on' : 'off')}
              style={(state) => ({ '--active': state.active ? '1' : '0' })}
            />
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb.Root>
    ))
    await settle()
    const link = container.querySelector('a')!
    expect(link.getAttribute('href')).toBe('/here')
    expect(link.getAttribute('aria-current')).toBe(null)
    expect(link.hasAttribute('data-active')).toBe(false)
    expect(link.className).toBe('off')
    expect(link.style.getPropertyValue('--active')).toBe('0')
    setActive(true)
    await settle()
    expect(link.getAttribute('aria-current')).toBe('page')
    expect(link.hasAttribute('data-active')).toBe(true)
    expect(link.getAttribute('href')).toBe('/here')
    expect(link.className).toBe('on')
    expect(link.style.getPropertyValue('--active')).toBe('1')
  })

  it('lets an aria-current on the Link win, and keeps the author attributes', async () => {
    const { container } = render(() => (
      <Breadcrumb.Root>
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <Breadcrumb.Link href="/a" active aria-current="location" data-testid="link" />
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb.Root>
    ))
    await settle()
    expect(container.querySelector('a')!.getAttribute('aria-current')).toBe('location')
  })

  it('renders the parts as other elements with render, and hands out the ref', async () => {
    let list: HTMLElement | null = null
    let root: HTMLElement | null = null
    const { container } = render(() => (
      <Breadcrumb.Root ref={(element) => (root = element)} render={(props) => <div {...props} />}>
        <Breadcrumb.List ref={(element) => (list = element)}>
          <Breadcrumb.Item>
            <Breadcrumb.Link
              render={(props, state) => (
                <button {...props} data-active-state={String(state.active)} />
              )}
            />
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb.Root>
    ))
    await settle()
    expect(root).toBe(container.firstElementChild)
    expect((root as unknown as HTMLElement).tagName).toBe('DIV')
    expect(list).toBe(container.querySelector('ol'))
    const button = container.querySelector('button')!
    expect(button.getAttribute('data-active-state')).toBe('false')
  })

  it('uses the text of the children for a Separator and an Ellipsis, or the default', async () => {
    const { container } = render(() => (
      <Breadcrumb.Root>
        <Breadcrumb.List>
          <Breadcrumb.Separator>&gt;</Breadcrumb.Separator>
          <Breadcrumb.Separator />
          <Breadcrumb.Item>
            <Breadcrumb.Ellipsis />
            <Breadcrumb.Ellipsis>more</Breadcrumb.Ellipsis>
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb.Root>
    ))
    await settle()
    const [first, second] = [...container.querySelectorAll('li[aria-hidden="true"]')]
    expect(first.textContent).toBe('>')
    expect(second.textContent).toBe('/')
    const [empty, named] = [...container.querySelectorAll('span[aria-hidden="true"]')]
    expect(empty.textContent).toBe('…')
    expect(named.textContent).toBe('more')
  })

  it('collapses the trail with maxItems, and gives the ellipsis its label', async () => {
    const { container } = render(() => trail({}, { maxItems: 3 }))
    await settle()
    expect(texts(container).filter((text) => text !== '/')).toEqual(['Home', '…', 'Current'])
    const more = container.querySelector('[data-testid="more"]')!
    expect(more.getAttribute('aria-label')).toBe('Show hidden levels')
  })

  it('follows the items, the collapse options and the labels of its Root as signals', async () => {
    const [items, setItems] = createSignal(ITEMS)
    const [maxItems, setMaxItems] = createSignal<number | undefined>(undefined)
    const [labels, setLabels] = createSignal<{ ellipsis: string } | undefined>(undefined)
    const { container } = render(() => (
      <Breadcrumb.Root labels={labels()}>
        <Breadcrumb.List>
          <Breadcrumb.Collection items={items()} maxItems={maxItems()}>
            {(entry) =>
              entry.type === 'ellipsis' ? (
                <Breadcrumb.Item>
                  <span data-testid="more" aria-label={entry.label}>
                    …
                  </span>
                </Breadcrumb.Item>
              ) : (
                <Breadcrumb.Item>
                  <Breadcrumb.Page>{entry.item}</Breadcrumb.Page>
                </Breadcrumb.Item>
              )
            }
          </Breadcrumb.Collection>
        </Breadcrumb.List>
      </Breadcrumb.Root>
    ))
    await settle()
    expect(texts(container)).toEqual(ITEMS)
    setMaxItems(3)
    await settle()
    expect(texts(container)).toEqual(['Home', '…', 'Current'])
    expect(container.querySelector('[data-testid="more"]')!.getAttribute('aria-label')).toBe(
      'Show hidden levels',
    )
    setLabels({ ellipsis: '{count} hidden' })
    await settle()
    expect(container.querySelector('[data-testid="more"]')!.getAttribute('aria-label')).toBe(
      '3 hidden',
    )
    setItems([...ITEMS, 'Extra'])
    await settle()
    expect(texts(container)).toEqual(['Home', '…', 'Extra'])
    expect(container.querySelector('[data-testid="more"]')!.getAttribute('aria-label')).toBe(
      '4 hidden',
    )
    setMaxItems(undefined)
    await settle()
    expect(texts(container)).toEqual([...ITEMS, 'Extra'])
  })

  it('calls the Collection child once per key, keeps the elements, and follows the entry through getters', async () => {
    const [items, setItems] = createSignal(['a', 'b'])
    const calls: string[] = []
    const lasts = new Map<string, boolean>()
    const indexes = new Map<string, number>()
    const { container } = render(() => (
      <Breadcrumb.Root>
        <Breadcrumb.List>
          <Breadcrumb.Collection items={items()}>
            {(entry, index) => {
              const id = entry.key
              calls.push(id)
              createEffect(
                () => [(entry as { last: boolean }).last, index()] as const,
                ([last, at]) => {
                  lasts.set(id, last)
                  indexes.set(id, at)
                },
              )
              return (
                <Breadcrumb.Item data-key={entry.key}>
                  <Breadcrumb.Page>{entry.type === 'item' ? entry.item : ''}</Breadcrumb.Page>
                </Breadcrumb.Item>
              )
            }}
          </Breadcrumb.Collection>
        </Breadcrumb.List>
      </Breadcrumb.Root>
    ))
    await settle()
    const first = container.querySelector('[data-key="item-0"]')
    expect(calls).toEqual(['item-0', 'item-1'])
    setItems(['a', 'b', 'c'])
    await settle()
    expect(container.querySelector('[data-key="item-0"]')).toBe(first)
    expect(calls).toEqual(['item-0', 'item-1', 'item-2'])
    expect(texts(container)).toEqual(['a', 'b', 'c'])
    expect(lasts.get('item-1')).toBe(false)
    expect(lasts.get('item-2')).toBe(true)
    expect(indexes.get('item-2')).toBe(2)
  })

  it('warns once when the kept levels reach maxItems, and not otherwise', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => trail({}, { maxItems: 4 }))
    await settle()
    expect(warn).not.toHaveBeenCalled()
    render(() => trail({}, { maxItems: 2 }))
    await settle()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toMatch(/itemsBeforeCollapse.*maxItems/)
    warn.mockRestore()
  })

  it('warns when a Separator li renders inside an Item, not with a span render', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <Breadcrumb.Root>
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <Breadcrumb.Separator render={(props) => <span {...props} />} />
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb.Root>
    ))
    await settle()
    await settle()
    expect(warn).not.toHaveBeenCalled()
    render(() => (
      <Breadcrumb.Root>
        <Breadcrumb.List>
          <Breadcrumb.Item>
            <Breadcrumb.Separator />
          </Breadcrumb.Item>
        </Breadcrumb.List>
      </Breadcrumb.Root>
    ))
    await settle()
    await settle()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toMatch(/Separator.*Item/)
    warn.mockRestore()
  })

  it('renders every part but the Collection outside a Root', async () => {
    const [active, setActive] = createSignal(false)
    const { container } = render(() => (
      <ol>
        <Breadcrumb.List data-testid="list" />
        <Breadcrumb.Item data-testid="item" />
        <Breadcrumb.Link href="/a" active={active()} data-testid="link" />
        <Breadcrumb.Page data-testid="page" />
        <Breadcrumb.Separator data-testid="separator" />
        <Breadcrumb.Ellipsis data-testid="ellipsis" />
      </ol>
    ))
    await settle()
    const at = (id: string) => container.querySelector(`[data-testid="${id}"]`)!
    expect(at('list').tagName).toBe('OL')
    expect(at('item').tagName).toBe('LI')
    expect(at('page').getAttribute('aria-current')).toBe('page')
    expect(at('separator').textContent).toBe('/')
    expect(at('ellipsis').getAttribute('aria-hidden')).toBe('true')
    expect(at('link').getAttribute('aria-current')).toBe(null)
    setActive(true)
    await settle()
    expect(at('link').getAttribute('aria-current')).toBe('page')
  })

  it('throws for a Collection outside a Root', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() =>
      render(() => <Breadcrumb.Collection items={[]}>{() => null}</Breadcrumb.Collection>),
    ).toThrow(/BreadcrumbRootContext is missing/)
    error.mockRestore()
  })
})
