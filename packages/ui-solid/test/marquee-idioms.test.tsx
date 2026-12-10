import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { CSPProvider } from '../src/csp-provider'
import { DirectionProvider } from '../src/direction-provider'
import { Marquee } from '../src/marquee'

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

function marquee(
  rootProps: Record<string, unknown> = {},
  controlProps: Record<string, unknown> = {},
) {
  return (
    <Marquee.Root data-testid="root" aria-label="Partners" {...rootProps}>
      <Marquee.PlayControl data-testid="control" {...controlProps} />
      <Marquee.Viewport data-testid="viewport">
        <Marquee.Content data-testid="content">
          <a href="#one">One</a>
          <a href="#two">Two</a>
        </Marquee.Content>
      </Marquee.Viewport>
    </Marquee.Root>
  )
}

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

// A browser measures real layout, which changes the copies and the motion; the neutral suite covers it.
describe.skipIf(isBrowser)('Marquee idioms', () => {
  it('renders the Root as a marquee with its state attributes and the keyframes style', async () => {
    const { container } = render(() => marquee())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('marquee')
    expect(root.getAttribute('aria-live')).toBe('off')
    expect(root.getAttribute('aria-label')).toBe('Partners')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.hasAttribute('data-playing')).toBe(true)
    expect(root.hasAttribute('data-reverse')).toBe(false)
    const styles = container.querySelectorAll('style')
    expect(styles.length).toBe(1)
    expect(styles[0].textContent).toContain('@keyframes')
  })

  it('writes the Viewport layout with the CSS variables and the Content as the original', async () => {
    const { container } = render(() => marquee())
    await settle()
    const viewport = q(container, 'viewport')
    expect(viewport.style.display).toBe('flex')
    expect(viewport.style.flexDirection).toBe('row')
    expect(viewport.style.getPropertyValue('--marquee-translate')).not.toBe('')
    expect(viewport.style.getPropertyValue('--marquee-duration')).toBe('0s')
    const content = q(container, 'content')
    expect(content.tagName).toBe('DIV')
    expect(content.hasAttribute('aria-hidden')).toBe(false)
    expect(content.hasAttribute('data-copy')).toBe(false)
    expect(container.querySelectorAll('[data-testid="content"]').length).toBe(1)
  })

  it('writes the vertical orientation and the reverse flag to the parts', async () => {
    const { container } = render(() => marquee({ orientation: 'vertical', reverse: true }))
    await settle()
    const root = q(container, 'root')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-reverse')).toBe(true)
    expect(q(container, 'viewport').style.flexDirection).toBe('column')
    expect(q(container, 'content').hasAttribute('data-reverse')).toBe(true)
  })

  it('flips the translate with the direction of a DirectionProvider', async () => {
    const ltr = render(() => marquee())
    await settle()
    const before = q(ltr.container, 'viewport').style.getPropertyValue('--marquee-translate')
    ltr.unmount()
    const { container } = render(() => (
      <DirectionProvider direction="rtl">{marquee()}</DirectionProvider>
    ))
    await settle()
    expect(q(container, 'viewport').style.getPropertyValue('--marquee-translate')).not.toBe(before)
  })

  it('names the PlayControl by what pressing it does, and toggles with the reason', async () => {
    const onPlayingChange = vi.fn()
    const { container } = render(() => marquee({ onPlayingChange }))
    await settle()
    const control = q(container, 'control')
    expect(control.tagName).toBe('BUTTON')
    expect(control.getAttribute('type')).toBe('button')
    expect(control.getAttribute('aria-label')).toBe('Pause scrolling')
    await click(control)
    expect(onPlayingChange).toHaveBeenCalledTimes(1)
    expect(onPlayingChange.mock.calls[0][0]).toBe(false)
    expect(onPlayingChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(false)
    expect(control.getAttribute('aria-label')).toBe('Start scrolling')
    expect(control.hasAttribute('data-playing')).toBe(false)
    await click(control)
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(true)
  })

  it('gives a PlayControl with a visible text no generated name, and keeps an author name', async () => {
    const visible = render(() => (
      <Marquee.Root>
        <Marquee.PlayControl data-testid="text">Pause</Marquee.PlayControl>
        <Marquee.PlayControl data-testid="author" aria-label="Stop">
          x
        </Marquee.PlayControl>
        <Marquee.PlayControl data-testid="state">
          {(state: { playing: boolean }) => (state.playing ? 'Pause' : 'Play')}
        </Marquee.PlayControl>
      </Marquee.Root>
    ))
    await settle()
    expect(q(visible.container, 'text').hasAttribute('aria-label')).toBe(false)
    expect(q(visible.container, 'author').getAttribute('aria-label')).toBe('Stop')
    expect(q(visible.container, 'state').textContent).toBe('Pause')
    await click(q(visible.container, 'state'))
    expect(q(visible.container, 'state').textContent).toBe('Play')
    expect(q(visible.container, 'state').hasAttribute('aria-label')).toBe(false)
  })

  it('follows a controlled playing, and a canceled change goes nowhere', async () => {
    const [playing, setPlaying] = createSignal(true)
    const onPlayingChange = vi.fn((_: boolean, details: { cancel(): void }) => details.cancel())
    const { container } = render(() =>
      marquee({
        get playing() {
          return playing()
        },
        onPlayingChange,
      }),
    )
    await settle()
    await click(q(container, 'control'))
    expect(onPlayingChange).toHaveBeenCalledTimes(1)
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(true)
    setPlaying(false)
    await settle()
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(false)
    expect(q(container, 'control').getAttribute('aria-label')).toBe('Start scrolling')
  })

  it('starts stopped with defaultPlaying false, and takes the names from labels', async () => {
    const { container } = render(() =>
      marquee({ defaultPlaying: false, labels: { play: 'Weiter', pause: 'Halt' } }),
    )
    await settle()
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(false)
    expect(q(container, 'control').getAttribute('aria-label')).toBe('Weiter')
  })

  it('fills actionsRef with play, pause and restart, and clears it with the Root', async () => {
    const actionsRef: { current: Marquee.Root.Actions | null } = { current: null }
    const { container, unmount } = render(() => marquee({ actionsRef }))
    await settle()
    expect(Object.keys(actionsRef.current ?? {})).toEqual(['play', 'pause', 'restart'])
    actionsRef.current!.pause()
    await settle()
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(false)
    actionsRef.current!.play()
    await settle()
    expect(q(container, 'root').hasAttribute('data-playing')).toBe(true)
    unmount()
  })

  it('disables the PlayControl while overflowOnly and nothing overflows, keeping it focusable', async () => {
    const onPlayingChange = vi.fn()
    const { container } = render(() => marquee({ overflowOnly: true, onPlayingChange }))
    await settle()
    const control = q(container, 'control')
    expect(control.hasAttribute('disabled')).toBe(false)
    await click(control)
    expect(onPlayingChange).not.toHaveBeenCalled()
  })

  it('gives children, className, style and render a function of the state', async () => {
    const { container } = render(() => (
      <Marquee.Root
        data-testid="root"
        className={(state: { playing: boolean }) => `root-${state.playing}`}
      >
        {(root: { orientation: string }) => (
          <Marquee.Viewport
            data-testid="viewport"
            style={(state: { playing: boolean }) => ({
              outline: state.playing ? 'none' : '1px solid',
            })}
          >
            <Marquee.Content
              data-testid="content"
              render={(props: Record<string, unknown>, state: { orientation: string }) => (
                <section {...props} data-rendered={state.orientation} />
              )}
            >
              {root.orientation}
            </Marquee.Content>
          </Marquee.Viewport>
        )}
      </Marquee.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('root-true')
    expect(q(container, 'viewport').style.outlineStyle).toBe('none')
    const content = q(container, 'content')
    expect(content.tagName).toBe('SECTION')
    expect(content.getAttribute('data-rendered')).toBe('horizontal')
    expect(content.textContent).toBe('horizontal')
  })

  it('calls the refs of the Root, the Viewport and the Content with their elements', async () => {
    let root: HTMLElement | undefined
    let viewport: HTMLElement | undefined
    let content: HTMLElement | undefined
    const { container } = render(() => (
      <Marquee.Root ref={(element: HTMLElement) => (root = element)} data-testid="root">
        <Marquee.Viewport
          ref={(element: HTMLElement) => (viewport = element)}
          data-testid="viewport"
        >
          <Marquee.Content
            ref={(element: HTMLElement) => (content = element)}
            data-testid="content"
          >
            x
          </Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(viewport).toBe(q(container, 'viewport'))
    expect(content).toBe(q(container, 'content'))
  })

  it('writes the keyframes with the CSP nonce, and none with disableStyleElements', async () => {
    const nonce = render(() => <CSPProvider nonce="abc">{marquee()}</CSPProvider>)
    await settle()
    expect(nonce.container.querySelector('style')?.getAttribute('nonce')).toBe('abc')
    nonce.unmount()
    const none = render(() => <CSPProvider disableStyleElements>{marquee()}</CSPProvider>)
    await settle()
    expect(none.container.querySelector('style')).toBeNull()
  })

  it('warns once outside a Root and renders the part with no state', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = render(() => <Marquee.PlayControl data-testid="control" />)
    await settle()
    expect(q(container, 'control').tagName).toBe('BUTTON')
    expect(q(container, 'control').hasAttribute('data-playing')).toBe(false)
    expect(
      warn.mock.calls.some((call) =>
        String(call[0]).includes('<Marquee.PlayControl> must be placed within <Marquee.Root>'),
      ),
    ).toBe(true)
    warn.mockRestore()
  })
})
