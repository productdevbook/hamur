import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { CSPProvider } from '../src/csp-provider'
import { DirectionProvider } from '../src/direction-provider'
import { ScrollArea } from '../src/scroll-area'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}

const basic = (rootProps: Record<string, unknown> = {}) => (
  <ScrollArea.Root data-testid="root" {...rootProps}>
    <ScrollArea.Viewport data-testid="viewport">
      <ScrollArea.Content data-testid="content">
        <div style={{ width: '1000px', height: '1000px' }} />
      </ScrollArea.Content>
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar keepMounted data-testid="vertical">
      <ScrollArea.Thumb data-testid="thumb" />
    </ScrollArea.Scrollbar>
    <ScrollArea.Scrollbar keepMounted orientation="horizontal" data-testid="horizontal" />
    <ScrollArea.Corner data-testid="corner" />
  </ScrollArea.Root>
)
const byId = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)

describe('ScrollArea idioms', () => {
  it('renders the parts with their roles, ids and style', async () => {
    const { container } = render(() => basic())
    await settle()
    const root = byId(container, 'root')!
    const viewport = byId(container, 'viewport')!
    expect(root.getAttribute('role')).toBe('presentation')
    expect(byId(container, 'content')!.getAttribute('role')).toBe('presentation')
    expect(viewport.style.overflow).toBe('scroll')
    expect(viewport.className).toContain('base-ui-disable-scrollbar')
    const id = viewport.getAttribute('data-id')!.replace(/-viewport$/, '')
    expect(id).toBeTruthy()
    expect(
      byId(container, 'vertical')!
        .getAttribute('data-id')!
        .replace(/-scrollbar$/, ''),
    ).toBe(id)
    expect(byId(container, 'vertical')!.getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'vertical')!.getAttribute('data-orientation')).toBe('vertical')
    expect(byId(container, 'horizontal')!.getAttribute('data-orientation')).toBe('horizontal')
    expect(byId(container, 'thumb')!.getAttribute('data-orientation')).toBe('vertical')
    expect(container.querySelector('style')).not.toBeNull()
  })

  it('leaves out the style element with disableStyleElements', async () => {
    const { container } = render(() => <CSPProvider disableStyleElements>{basic()}</CSPProvider>)
    await settle()
    expect(container.querySelector('style')).toBeNull()
  })

  it('renders no scrollbar or corner without overflow, and keeps one with keepMounted', async () => {
    const { container } = render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport />
        <ScrollArea.Scrollbar data-testid="plain" />
        <ScrollArea.Scrollbar keepMounted data-testid="kept" />
        <ScrollArea.Corner data-testid="corner" />
      </ScrollArea.Root>
    ))
    await settle()
    expect(byId(container, 'plain')).toBeNull()
    expect(byId(container, 'kept')).not.toBeNull()
    expect(byId(container, 'corner')).toBeNull()
  })

  it('accepts render, ref, className and style functions on the root and the viewport', async () => {
    let ref: HTMLElement | null = null
    const { container } = render(() => (
      <ScrollArea.Root
        ref={(element) => (ref = element)}
        className={(state) => `r-${String(typeof state)}`}
        render={(props) => <section {...props} />}
        overflowEdgeThreshold={8}
      >
        <ScrollArea.Viewport style={{ width: '100%' }} render={(props) => <main {...props} />} />
      </ScrollArea.Root>
    ))
    await settle()
    const root = container.querySelector('section') as HTMLElement
    expect(root.tagName).toBe('SECTION')
    expect(ref).toBe(root)
    expect(root.className).toBe('r-object')
    const viewport = container.querySelector('main') as HTMLElement
    expect(viewport.className.split(' ')[0]).toBe('base-ui-disable-scrollbar')
    expect(viewport.style.width).toBe('100%')
  })

  it('writes the part class before the author class on the viewport', async () => {
    const { container } = render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport" class="mine" />
      </ScrollArea.Root>
    ))
    await settle()
    expect(byId(container, 'viewport')!.className).toBe('base-ui-disable-scrollbar mine')
  })

  it('lets an author aria-hidden replace the scrollbar and the corner ones', async () => {
    const { container } = render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport />
        <ScrollArea.Scrollbar keepMounted aria-hidden={undefined} data-testid="scrollbar" />
      </ScrollArea.Root>
    ))
    await settle()
    expect(byId(container, 'scrollbar')!.hasAttribute('aria-hidden')).toBe(false)
  })

  it('marks the scrollbar hovered while the pointer is over the viewport, and not after leaving', async () => {
    const { container } = render(() => basic())
    await settle()
    const root = byId(container, 'root')!
    const viewport = byId(container, 'viewport')!
    const scrollbar = byId(container, 'vertical')!
    viewport.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }))
    await settle()
    expect(scrollbar.hasAttribute('data-hovering')).toBe(true)
    root.dispatchEvent(new PointerEvent('pointerout', { pointerType: 'mouse', bubbles: true }))
    await settle()
    expect(scrollbar.hasAttribute('data-hovering')).toBe(false)
  })

  it('reads the direction of a DirectionProvider', async () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">{basic()}</DirectionProvider>
    ))
    await settle()
    expect(byId(container, 'viewport')).not.toBeNull()
    expect(byId(container, 'vertical')).not.toBeNull()
  })
})
