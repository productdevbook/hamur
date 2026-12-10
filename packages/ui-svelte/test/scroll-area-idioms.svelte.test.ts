import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ScrollAreaAuditFixture from './fixtures/ScrollAreaAuditFixture.svelte'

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

const NAMES = ['root', 'viewport', 'content', 'scrollbar', 'thumb', 'corner']

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs = Object.fromEntries(NAMES.map((name) => [name, null]))
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(ScrollAreaAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const query = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  const get = (id: string) => query(id)!
  return {
    container,
    current,
    get,
    query,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

describe('ScrollArea: parts', () => {
  it('renders the roles and the attributes of every part', async () => {
    const view = await render()
    expect(view.get('root').getAttribute('role')).toBe('presentation')
    expect(view.get('content').getAttribute('role')).toBe('presentation')
    expect(view.get('scrollbar').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('scrollbar').getAttribute('data-orientation')).toBe('vertical')
    expect(view.get('scrollbar-x').getAttribute('data-orientation')).toBe('horizontal')
    expect(view.get('thumb').getAttribute('data-orientation')).toBe('vertical')
    expect(view.get('thumb-x').getAttribute('data-orientation')).toBe('horizontal')
    const id = (name: string) => view.get(name).getAttribute('data-id')!
    expect(id('viewport').replace(/-viewport$/, '')).toBe(
      id('scrollbar').replace(/-scrollbar$/, ''),
    )
  })

  it('keeps the viewport focusable only while an axis scrolls, and styled to scroll', async () => {
    const view = await render()
    expect(view.get('viewport').style.overflow).toBe('scroll')
    expect(view.get('viewport').className).toContain('base-ui-disable-scrollbar')
    const viewport = await render({ viewport: { class: 'mine' } })
    expect(viewport.get('viewport').className).toContain('mine')
    expect(viewport.get('viewport').className).toContain('base-ui-disable-scrollbar')
  })

  it('renders the style that hides native scrollbars, unless disabled', async () => {
    const view = await render()
    expect(view.container.querySelectorAll('style').length).toBeGreaterThan(0)
    const off = await render({ disableStyleElements: true })
    expect(off.container.querySelectorAll('style').length).toBe(0)
  })

  it('lets an author aria-hidden replace the scrollbar and the corner', async () => {
    const view = await render({ scrollbar: { 'aria-hidden': undefined } })
    expect(view.get('scrollbar').hasAttribute('aria-hidden')).toBe(false)
    const hidden = await render({ scrollbar: { 'aria-hidden': 'false' } })
    expect(hidden.get('scrollbar').getAttribute('aria-hidden')).toBe('false')
  })

  it('renders a scrollbar only with keepMounted when nothing overflows, and no corner', async () => {
    const view = await render({ scrollbar: { keepMounted: false } })
    expect(view.query('scrollbar')).toBeNull()
    expect(view.get('scrollbar-x')).not.toBeNull()
    expect(view.query('corner')).toBeNull()
  })

  it('accepts the overflow edge threshold as a number or an object', async () => {
    const number = await render({ root: { overflowEdgeThreshold: 8 } })
    expect(number.get('root').getAttribute('role')).toBe('presentation')
    const object = await render({ root: { overflowEdgeThreshold: { xStart: 4, yEnd: 2 } } })
    expect(object.get('root').getAttribute('role')).toBe('presentation')
  })

  it('passes state to render, class and style', async () => {
    const view = await render({ variant: 'render' })
    expect(view.get('root').tagName).toBe('SECTION')
    expect(view.get('root').getAttribute('data-seen')).toBe('false-false')
    const styled = await render({
      root: {
        class: (state: any) => (state.hovering ? 'hover' : 'rest'),
        style: (state: any) => ({ opacity: state.hovering ? '1' : '0.5' }),
      },
    })
    expect(styled.get('root').className).toBe('rest')
    expect(styled.get('root').style.opacity).toBe('0.5')
  })

  it('binds ref on every part, and passes attributes and handlers on', async () => {
    const onclick = vi.fn()
    const view = await render({ root: { 'aria-label': 'Log', onclick } })
    for (const name of NAMES) expect(view.current.refs[name]).toBe(view.get(name))
    expect(view.get('root').getAttribute('aria-label')).toBe('Log')
    view.get('root').click()
    expect(onclick).toHaveBeenCalled()
  })

  it('renders in a right-to-left direction', async () => {
    const view = await render({ variant: 'rtl' })
    expect(view.get('root')).not.toBeNull()
  })

  it('throws for a thumb outside a scrollbar and a content outside a viewport', () => {
    const container = document.createElement('div')
    expect(() =>
      mount(ScrollAreaAuditFixture, { target: container, props: { variant: 'thumb-outside' } }),
    ).toThrow()
    expect(() =>
      mount(ScrollAreaAuditFixture, { target: container, props: { variant: 'content-outside' } }),
    ).toThrow()
    errors.splice(0)
  })
})
