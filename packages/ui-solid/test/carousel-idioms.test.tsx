import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Carousel } from '../src/carousel'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const click = async (element: HTMLElement) => {
  element.click()
  await settle()
}

function carousel(rootProps: Record<string, unknown> = {}, extra?: () => JSX.Element) {
  return (
    <Carousel.Root data-testid="root" {...rootProps}>
      <Carousel.Viewport data-testid="viewport">
        {[0, 1, 2, 3].map((index) => (
          <Carousel.Slide data-testid={`slide-${index}`}>Slide {index + 1}</Carousel.Slide>
        ))}
      </Carousel.Viewport>
      <Carousel.Previous data-testid="previous" />
      <Carousel.Next data-testid="next" />
      <Carousel.Value data-testid="value" />
      {extra?.()}
    </Carousel.Root>
  )
}

const tabs = () => (
  <Carousel.TabList data-testid="tablist">
    {(page) => (
      <Carousel.Tab data-testid={`tab-${page.index}`} page={page.index}>
        {page.index + 1}
      </Carousel.Tab>
    )}
  </Carousel.TabList>
)

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

// A browser measures real layout, which changes the pages; the neutral suite covers it.
describe.skipIf(isBrowser)('Carousel idioms', () => {
  it('renders the Root as a region, the Viewport as a live region and the Slides as named groups', async () => {
    const { container } = render(() => carousel())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('region')
    expect(root.getAttribute('aria-roledescription')).toBe('carousel')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    const viewport = q(container, 'viewport')
    expect(viewport.getAttribute('aria-live')).toBe('polite')
    expect(viewport.style.overflowX).toBe('auto')
    expect(viewport.style.scrollSnapType).toContain('x mandatory')
    const slide = q(container, 'slide-1')
    expect(slide.getAttribute('role')).toBe('group')
    expect(slide.getAttribute('aria-roledescription')).toBe('slide')
    expect(slide.getAttribute('aria-label')).toBe('2 of 4')
    expect(slide.getAttribute('data-index')).toBe('1')
    expect(q(container, 'slide-0').hasAttribute('data-active')).toBe(true)
    expect(slide.hasAttribute('data-active')).toBe(false)
    expect(q(container, 'value').textContent).toBe('1 of 4')
  })

  it('names the controls, links them to the Viewport and keeps Previous focusable on the first page', async () => {
    const { container } = render(() => carousel())
    await settle()
    const viewport = q(container, 'viewport')
    const previous = q(container, 'previous')
    const next = q(container, 'next')
    expect(previous.tagName).toBe('BUTTON')
    expect(previous.getAttribute('aria-label')).toBe('Previous slide')
    expect(next.getAttribute('aria-label')).toBe('Next slide')
    expect(previous.getAttribute('aria-controls')).toBe(viewport.id)
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect(previous.hasAttribute('disabled')).toBe(false)
    expect(previous.hasAttribute('data-disabled')).toBe(true)
    expect(next.hasAttribute('data-disabled')).toBe(false)
  })

  it('moves an uncontrolled value with Next and Previous and reports the reason, the page and the count', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => carousel({ onValueChange }))
    await settle()
    await click(q(container, 'next'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(1)
    expect(onValueChange.mock.calls[0][1].reason).toBe('next-press')
    expect(onValueChange.mock.calls[0][1].page).toBe(1)
    expect(onValueChange.mock.calls[0][1].pageCount).toBe(4)
    expect(q(container, 'value').textContent).toBe('2 of 4')
    expect(q(container, 'slide-1').hasAttribute('data-active')).toBe(true)
    await click(q(container, 'previous'))
    expect(onValueChange.mock.calls[1][0]).toBe(0)
    expect(onValueChange.mock.calls[1][1].reason).toBe('previous-press')
    expect(q(container, 'value').textContent).toBe('1 of 4')
  })

  it('starts at defaultValue, and loops from the last page with loop', async () => {
    const { container } = render(() => carousel({ defaultValue: 3, loop: true }))
    await settle()
    expect(q(container, 'value').textContent).toBe('4 of 4')
    expect(q(container, 'next').hasAttribute('data-disabled')).toBe(false)
    await click(q(container, 'next'))
    expect(q(container, 'value').textContent).toBe('1 of 4')
  })

  it('keeps a controlled value until the app changes it, and a canceled change goes nowhere', async () => {
    const [value, setValue] = createSignal(1)
    const onValueChange = vi.fn((_: number, details: { cancel(): void }) => details.cancel())
    const { container } = render(() =>
      carousel({
        get value() {
          return value()
        },
        onValueChange,
      }),
    )
    await settle()
    expect(q(container, 'value').textContent).toBe('2 of 4')
    await click(q(container, 'next'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(q(container, 'value').textContent).toBe('2 of 4')
    setValue(3)
    await settle()
    expect(q(container, 'value').textContent).toBe('4 of 4')
    expect(q(container, 'slide-3').hasAttribute('data-active')).toBe(true)
    expect(q(container, 'next').hasAttribute('data-disabled')).toBe(true)
  })

  it('disables the controls with disabled, and ignores a press while it is', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      carousel({ onValueChange }, () => <Carousel.Next data-testid="off" disabled />),
    )
    await settle()
    const off = q(container, 'off')
    expect(off.getAttribute('aria-disabled')).toBe('true')
    await click(off)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('writes the vertical orientation to the Root, the Viewport and the Slides', async () => {
    const { container } = render(() => carousel({ orientation: 'vertical' }))
    await settle()
    expect(q(container, 'root').getAttribute('data-orientation')).toBe('vertical')
    const viewport = q(container, 'viewport')
    expect(viewport.style.overflowY).toBe('auto')
    expect(viewport.style.scrollSnapType).toContain('y mandatory')
    expect(q(container, 'slide-0').getAttribute('data-orientation')).toBe('vertical')
  })

  it('makes the Slides tab panels, linked to the Tabs, when there is a TabList', async () => {
    const { container } = render(() => carousel({}, tabs))
    await settle()
    const list = q(container, 'tablist')
    expect(list.getAttribute('role')).toBe('tablist')
    expect(list.getAttribute('aria-label')).toBe('Choose slide to display')
    const slide = q(container, 'slide-2')
    expect(slide.getAttribute('role')).toBe('tabpanel')
    expect(slide.hasAttribute('aria-roledescription')).toBe(false)
    const tab = q(container, 'tab-2')
    expect(tab.getAttribute('role')).toBe('tab')
    expect(tab.getAttribute('aria-controls')).toBe(slide.id)
    expect(slide.id).not.toBe('')
    expect(q(container, 'tab-0').getAttribute('aria-selected')).toBe('true')
    expect(tab.getAttribute('aria-selected')).toBe('false')
    expect(q(container, 'tab-0').getAttribute('tabindex')).toBe('0')
    expect(tab.getAttribute('tabindex')).toBe('-1')
    expect(tab.hasAttribute('aria-label')).toBe(false)
    expect(container.querySelectorAll('[role="tab"]').length).toBe(4)
  })

  it('selects a page with a Tab press and with the arrow keys of the TabList', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => carousel({ onValueChange }, tabs))
    await settle()
    await click(q(container, 'tab-2'))
    expect(onValueChange.mock.calls[0][0]).toBe(2)
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(q(container, 'value').textContent).toBe('3 of 4')
    expect(q(container, 'tab-2').getAttribute('aria-selected')).toBe('true')
    const tab = q(container, 'tab-2')
    tab.focus()
    await settle()
    tab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await settle()
    expect(onValueChange.mock.calls[1][0]).toBe(3)
    expect(onValueChange.mock.calls[1][1].reason).toBe('keyboard')
    expect(q(container, 'value').textContent).toBe('4 of 4')
  })

  it('renders the AutoplayControl only with autoplay, named by what pressing it does', async () => {
    const off = render(() =>
      carousel({}, () => <Carousel.AutoplayControl data-testid="autoplay" />),
    )
    await settle()
    expect(q(off.container, 'autoplay')).toBeNull()
    off.unmount()
    const onPlayingChange = vi.fn()
    const { container } = render(() =>
      carousel({ autoplay: true, onPlayingChange }, () => (
        <Carousel.AutoplayControl data-testid="autoplay" />
      )),
    )
    await settle()
    const control = q(container, 'autoplay')
    expect(control.tagName).toBe('BUTTON')
    expect(control.getAttribute('aria-label')).toBe('Stop automatic slide show')
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(true)
    expect(q(container, 'viewport').getAttribute('aria-live')).toBe('off')
    await click(control)
    expect(onPlayingChange).toHaveBeenCalledTimes(1)
    expect(onPlayingChange.mock.calls[0][0]).toBe(false)
    expect(onPlayingChange.mock.calls[0][1].reason).toBe('autoplay-press')
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(false)
    expect(control.getAttribute('aria-label')).toBe('Start automatic slide show')
    expect(q(container, 'viewport').getAttribute('aria-live')).toBe('polite')
  })

  it('follows a controlled playing, and starts stopped with defaultPlaying false', async () => {
    const [playing, setPlaying] = createSignal(true)
    const { container } = render(() =>
      carousel({
        autoplay: true,
        get playing() {
          return playing()
        },
      }),
    )
    await settle()
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(true)
    setPlaying(false)
    await settle()
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(false)
    const stopped = render(() => carousel({ autoplay: true, defaultPlaying: false }))
    await settle()
    expect(q(stopped.container, 'root').hasAttribute('data-playing')).toBe(false)
  })

  it('fills actionsRef with the actions', async () => {
    const actionsRef: { current: Carousel.Root.Actions | null } = { current: null }
    const onValueChange = vi.fn()
    const { container } = render(() => carousel({ actionsRef, onValueChange }))
    await settle()
    expect(Object.keys(actionsRef.current ?? {})).toEqual([
      'scrollTo',
      'next',
      'previous',
      'play',
      'stop',
    ])
    actionsRef.current!.scrollTo(2)
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe(2)
    expect(onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
    expect(q(container, 'value').textContent).toBe('3 of 4')
  })

  it('takes the texts from labels', async () => {
    const { container } = render(() =>
      carousel({
        labels: {
          root: 'galerie',
          next: 'Suivant',
          slide: 'diapo',
          value: '{page} sur {pageCount}',
        },
      }),
    )
    await settle()
    expect(q(container, 'root').getAttribute('aria-roledescription')).toBe('galerie')
    expect(q(container, 'next').getAttribute('aria-label')).toBe('Suivant')
    expect(q(container, 'slide-0').getAttribute('aria-roledescription')).toBe('diapo')
  })

  it('gives the Value a function child of the value, the page and the page count', async () => {
    const { container } = render(() =>
      carousel({}, () => (
        <Carousel.Value data-testid="custom">
          {(state) => `${state.value}/${state.page}/${state.pageCount}`}
        </Carousel.Value>
      )),
    )
    await settle()
    expect(q(container, 'custom').textContent).toBe('0/0/4')
    expect(q(container, 'custom').tagName).toBe('SPAN')
    await click(q(container, 'next'))
    expect(q(container, 'custom').textContent).toBe('1/1/4')
  })

  it('gives className, style, children and render a function of the part state', async () => {
    const { container } = render(() => (
      <Carousel.Root
        data-testid="root"
        className={(state: { orientation: string }) => `root-${state.orientation}`}
      >
        <Carousel.Viewport
          data-testid="viewport"
          style={(state: { scrolling: boolean }) => ({
            outline: state.scrolling ? '1px solid' : 'none',
          })}
        >
          <Carousel.Slide
            data-testid="slide"
            render={(props: Record<string, unknown>, state: { active: boolean }) => (
              <section {...props} data-rendered={String(state.active)} />
            )}
          >
            {(state: { index: number }) => `slide ${state.index}`}
          </Carousel.Slide>
        </Carousel.Viewport>
        <Carousel.Next data-testid="next" class="next-class" />
      </Carousel.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('root-horizontal')
    expect(q(container, 'viewport').style.outlineStyle).toBe('none')
    const slide = q(container, 'slide')
    expect(slide.tagName).toBe('SECTION')
    expect(slide.getAttribute('data-rendered')).toBe('true')
    expect(slide.textContent).toBe('slide 0')
    expect(slide.getAttribute('role')).toBe('group')
    expect(q(container, 'next').className).toBe('next-class')
  })

  it('merges the author attributes and handlers, and calls refs with the elements', async () => {
    const onClick = vi.fn()
    let root: HTMLElement | undefined
    let viewport: HTMLElement | undefined
    const { container } = render(() => (
      <Carousel.Root
        data-testid="root"
        ref={(element: HTMLElement) => (root = element)}
        aria-label="Photos"
      >
        <Carousel.Viewport ref={(element: HTMLElement) => (viewport = element)} id="strip">
          <Carousel.Slide aria-label="First">one</Carousel.Slide>
          <Carousel.Slide>two</Carousel.Slide>
        </Carousel.Viewport>
        <Carousel.Next data-testid="next" onClick={onClick} />
      </Carousel.Root>
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(root?.getAttribute('aria-label')).toBe('Photos')
    expect(viewport?.id).toBe('strip')
    expect(q(container, 'next').getAttribute('aria-controls')).toBe('strip')
    expect(container.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('First')
    await click(q(container, 'next'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('renders no prehydration script in a client-only render', async () => {
    const { container } = render(() => (
      <Carousel.Root>
        <Carousel.Viewport renderBeforeHydration>
          <Carousel.Slide>one</Carousel.Slide>
        </Carousel.Viewport>
      </Carousel.Root>
    ))
    await settle()
    expect(container.querySelector('script')).toBeNull()
  })

  it('throws outside a Root, naming the parts that need one', () => {
    for (const part of [
      () => <Carousel.Viewport />,
      () => <Carousel.Slide />,
      () => <Carousel.Next />,
      () => <Carousel.Value />,
    ]) {
      expect(message(part)).toBe(
        'Base UI: CarouselRootContext is missing. Carousel parts must be placed within <Carousel.Root>.',
      )
    }
  })
})
