import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { Marquee } from '../src/marquee'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

let warnSpy: ReturnType<typeof vi.spyOn>
let errorSpy: ReturnType<typeof vi.spyOn>
let cleanup: (() => void) | undefined

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup?.()
  cleanup = undefined
  warnSpy.mockRestore()
  errorSpy.mockRestore()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  reset()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanup = () => {
    act(() => root.unmount())
    container.remove()
  }
  return container
}

function Basic(props: Partial<Marquee.Root.Props> & { control?: React.ReactNode }) {
  const { control = <Marquee.PlayControl />, ...rootProps } = props
  return (
    <React.Fragment>
      <h2 id="title">Partners</h2>
      <Marquee.Root aria-labelledby="title" {...rootProps}>
        {control}
        <Marquee.Viewport style={{ gap: 24 }}>
          <Marquee.Content render={<ul />}>
            <li>
              <a href="/a">A</a>
            </li>
            <li>
              <a href="/b">B</a>
            </li>
          </Marquee.Content>
        </Marquee.Viewport>
      </Marquee.Root>
    </React.Fragment>
  )
}

function parts(container: Element) {
  const root = container.querySelector('[aria-labelledby="title"]') as HTMLElement
  const button = container.querySelector('button')!
  const content = container.querySelector('ul')!
  return { root, button, viewport: content.parentElement!, content }
}

describe('Marquee (react-next)', () => {
  it('renders the Root, the named PlayControl and the original only', async () => {
    const container = await render(<Basic />)
    const { root, button, viewport, content } = parts(container)
    expect(root.getAttribute('aria-live')).toBe('off')
    expect(root.getAttribute('aria-labelledby')).toBe('title')
    expect(root.hasAttribute('data-playing')).toBe(true)
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(button.getAttribute('type')).toBe('button')
    expect(button.getAttribute('aria-label')).toBe('Pause scrolling')
    expect(button.hasAttribute('aria-pressed')).toBe(false)
    expect(viewport.getAttribute('role')).toBe(null)
    expect(viewport.style.getPropertyValue('--marquee-duration')).toBe('0s')
    expect(viewport.style.overflowX).toBe('clip')
    expect(content.getAttribute('data-index')).toBe('0')
    expect(content.hasAttribute('data-copy')).toBe(false)
    expect(content.style.animationName).toBe('none')
    expect(container.querySelectorAll('ul')).toHaveLength(1)
  })

  it('takes a role, labels and a text name from the app', async () => {
    const container = await render(
      <Basic
        role="region"
        labels={{ pause: 'Pausar', play: 'Iniciar' }}
        control={<Marquee.PlayControl>Stop</Marquee.PlayControl>}
      />,
    )
    const { root, button } = parts(container)
    expect(root.getAttribute('role')).toBe('region')
    expect(button.hasAttribute('aria-label')).toBe(false)
  })

  it('toggles playing with the PlayControl and renames it', async () => {
    const onPlayingChange = vi.fn()
    const container = await render(
      <Basic onPlayingChange={onPlayingChange} labels={{ play: 'Iniciar' }} />,
    )
    const { root, button } = parts(container)
    await act(async () => button.click())
    expect(onPlayingChange).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    expect(root.hasAttribute('data-playing')).toBe(false)
    expect(button.getAttribute('aria-label')).toBe('Iniciar')
    await act(async () => button.click())
    expect(button.getAttribute('aria-label')).toBe('Pause scrolling')
  })

  it('holds on mouse hover without changing playing', async () => {
    const onPlayingChange = vi.fn()
    const container = await render(<Basic onPlayingChange={onPlayingChange} />)
    const { root, content } = parts(container)
    await act(async () => {
      root.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType: 'mouse' }))
    })
    expect(root.hasAttribute('data-paused')).toBe(true)
    expect(content.hasAttribute('data-paused')).toBe(true)
    await act(async () => {
      root.dispatchEvent(Object.assign(new Event('pointerleave'), { pointerType: 'mouse' }))
    })
    expect(root.hasAttribute('data-paused')).toBe(false)
    expect(onPlayingChange).not.toHaveBeenCalled()
  })

  it('stops under reduced motion at mount, and the PlayControl starts it', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      addEventListener() {},
      removeEventListener() {},
    }))
    const onPlayingChange = vi.fn()
    const container = await render(<Basic onPlayingChange={onPlayingChange} />)
    const { root, button } = parts(container)
    expect(onPlayingChange).not.toHaveBeenCalled()
    expect(root.hasAttribute('data-playing')).toBe(false)
    expect(root.hasAttribute('data-reduced-motion')).toBe(true)
    expect(button.getAttribute('aria-label')).toBe('Start scrolling')
    await act(async () => button.click())
    expect(root.hasAttribute('data-playing')).toBe(true)
  })

  it('plays and pauses through actionsRef', async () => {
    const actionsRef = React.createRef<Marquee.Root.Actions>()
    const onPlayingChange = vi.fn()
    const container = await render(
      <Basic actionsRef={actionsRef} onPlayingChange={onPlayingChange} />,
    )
    await act(async () => actionsRef.current!.pause())
    expect(parts(container).root.hasAttribute('data-playing')).toBe(false)
    await act(async () => actionsRef.current!.play())
    expect(onPlayingChange).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ reason: 'imperative-action' }),
    )
  })

  it('stays as a controlled playing says', async () => {
    const container = await render(<Basic playing />)
    const { root, button } = parts(container)
    await act(async () => button.click())
    expect(root.hasAttribute('data-playing')).toBe(true)
  })

  it('renders on the server without copies or motion and hydrates', async () => {
    const html = renderToString(<Basic />)
    expect(html).toContain('role="marquee"')
    expect(html).toContain('aria-label="Pause scrolling"')
    expect(html).toContain('animation-name:none')
    expect(html).not.toContain('data-copy')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, <Basic />)
    })
    cleanup = () => {
      act(() => root!.unmount())
      container.remove()
    }
    expect(errorSpy).not.toHaveBeenCalled()
    expect(parts(container).button.getAttribute('aria-label')).toBe('Pause scrolling')
  })

  describe('warnings', () => {
    it('warns once after a tick without a PlayControl', async () => {
      await render(<Basic control={null} />)
      await act(async () => vi.advanceTimersByTime(0))
      expect(warnSpy).toHaveBeenCalledTimes(1)
      expect(String(warnSpy.mock.calls[0][0])).toContain('Marquee.PlayControl')
    })

    it('does not warn without a PlayControl when playing is controlled', async () => {
      await render(<Basic control={null} playing />)
      await act(async () => vi.advanceTimersByTime(0))
      expect(warnSpy).not.toHaveBeenCalled()
    })

    it('warns for a part outside a Root', async () => {
      await render(<Marquee.PlayControl />)
      expect(String(warnSpy.mock.calls[0][0])).toContain('<Marquee.PlayControl>')
    })

    it('warns for a Content outside a Viewport', async () => {
      await render(
        <Marquee.Root>
          <Marquee.PlayControl />
          <Marquee.Content />
        </Marquee.Root>,
      )
      expect(String(warnSpy.mock.calls[0][0])).toContain('<Marquee.Viewport>')
    })
  })

  it('fires nothing after unmount', async () => {
    await render(<Basic control={null} />)
    cleanup?.()
    cleanup = undefined
    await act(async () => vi.advanceTimersByTime(0))
    expect(warnSpy).not.toHaveBeenCalled()
  })
})
