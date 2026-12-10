import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MarqueeAuditFixture from './fixtures/MarqueeAuditFixture.svelte'
import MarqueeOutsideFixture from './fixtures/MarqueeOutsideFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

class ActionsRef {
  current: Record<string, (...args: any[]) => void> | null = null
}

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

async function render(props: Record<string, any> = {}, fixture: any = MarqueeAuditFixture) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(fixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  return {
    container,
    get,
    root: () => get('root')!,
    viewport: () => get('viewport')!,
    content: () => get('content')!,
    control: () => get('control')!,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      get(id)!.click()
      await settle()
    },
  }
}

describe.skipIf(isBrowser)('Marquee: structure', () => {
  it('renders a marquee Root that is not a live region, a Viewport and a Content', async () => {
    const view = await render()
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().getAttribute('role')).toBe('marquee')
    expect(view.root().getAttribute('aria-live')).toBe('off')
    expect(view.root().getAttribute('aria-label')).toBe('News')
    expect(view.viewport().tagName).toBe('DIV')
    expect(view.content().tagName).toBe('DIV')
    expect(view.content().getAttribute('data-index')).toBe('0')
    expect(view.content().hasAttribute('data-copy')).toBe(false)
    expect(view.content().textContent).toBe('A')
    expect(view.container.querySelectorAll('[data-copy]').length).toBe(0)
  })

  it('writes the state attributes on every part', async () => {
    const view = await render({
      root: { orientation: 'vertical', reverse: true },
      viewport: { style: 'height: 100px' },
    })
    for (const part of [view.root(), view.viewport(), view.content(), view.control()]) {
      expect(part.getAttribute('data-orientation')).toBe('vertical')
      expect(part.hasAttribute('data-reverse')).toBe(true)
      expect(part.hasAttribute('data-playing')).toBe(true)
    }
  })

  it('writes the Viewport layout style with the CSS variables', async () => {
    const view = await render()
    expect(view.viewport().style.overflow).toContain('clip')
    expect(view.viewport().style.getPropertyValue('--marquee-duration')).not.toBe('')
  })

  it('renders the style element of the Root', async () => {
    const view = await render()
    expect(view.container.querySelector('style')!.textContent).toContain('@keyframes')
  })
})

describe.skipIf(isBrowser)('Marquee: PlayControl and playing', () => {
  it('names the PlayControl by what pressing it does and toggles it', async () => {
    const onPlayingChange = vi.fn()
    const view = await render({ root: { onPlayingChange } })
    expect(view.control().tagName).toBe('BUTTON')
    expect(view.control().getAttribute('aria-label')).toBe('Pause scrolling')
    await view.click('control')
    expect(onPlayingChange).toHaveBeenCalledTimes(1)
    expect(onPlayingChange.mock.calls[0][0]).toBe(false)
    expect(onPlayingChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(view.control().getAttribute('aria-label')).toBe('Start scrolling')
    expect(view.root().hasAttribute('data-playing')).toBe(false)
    await view.click('control')
    expect(view.root().hasAttribute('data-playing')).toBe(true)
  })

  it('does not name a PlayControl with visible text, and uses the author label', async () => {
    const view = await render({ controlText: 'Pause' })
    expect(view.control().textContent).toBe('Pause')
    expect(view.control().hasAttribute('aria-label')).toBe(false)
    const own = await render({ controlText: 'Pause', control: { 'aria-label': 'Stop' } })
    expect(own.control().getAttribute('aria-label')).toBe('Stop')
  })

  it('follows the text the PlayControl renders later', async () => {
    const view = await render()
    expect(view.control().getAttribute('aria-label')).toBe('Pause scrolling')
    await view.update({ controlText: 'Pause' })
    expect(view.control().hasAttribute('aria-label')).toBe(false)
  })

  it('replaces the labels the author gives', async () => {
    const view = await render({ root: { labels: { pause: 'Hold' } } })
    expect(view.control().getAttribute('aria-label')).toBe('Hold')
  })

  it('starts stopped with defaultPlaying false', async () => {
    const view = await render({ root: { defaultPlaying: false } })
    expect(view.root().hasAttribute('data-playing')).toBe(false)
    expect(view.control().getAttribute('aria-label')).toBe('Start scrolling')
  })

  it('keeps a controlled playing value until the app changes it', async () => {
    const onPlayingChange = vi.fn()
    const view = await render({ root: { playing: true, onPlayingChange } })
    await view.click('control')
    expect(onPlayingChange).toHaveBeenCalledWith(false, expect.anything())
    expect(view.root().hasAttribute('data-playing')).toBe(true)
    await view.update({ root: { playing: false, onPlayingChange } })
    expect(view.root().hasAttribute('data-playing')).toBe(false)
  })

  it('keeps playing when onPlayingChange cancels the change', async () => {
    const view = await render({
      root: { onPlayingChange: (_: boolean, details: { cancel(): void }) => details.cancel() },
    })
    await view.click('control')
    expect(view.root().hasAttribute('data-playing')).toBe(true)
  })

  it('disables the PlayControl, still focusable, while overflowOnly and the content fits', async () => {
    const view = await render({ root: { overflowOnly: true } })
    expect(view.control().getAttribute('aria-disabled')).toBe('true')
    expect(view.control().hasAttribute('disabled')).toBe(false)
    const free = await render()
    expect(free.control().hasAttribute('aria-disabled')).toBe(false)
  })

  it('sets actionsRef.current with play, pause and restart', async () => {
    const actionsRef = new ActionsRef()
    const view = await render({ root: { actionsRef } })
    expect(new Set(Object.keys(actionsRef.current!))).toEqual(new Set(['pause', 'play', 'restart']))
    actionsRef.current!.pause()
    await settle()
    expect(view.root().hasAttribute('data-playing')).toBe(false)
    actionsRef.current!.play()
    await settle()
    expect(view.root().hasAttribute('data-playing')).toBe(true)
  })

  it('leaves actionsRef.current null once the Root unmounts', async () => {
    const actionsRef = new ActionsRef()
    await render({ root: { actionsRef } })
    expect(actionsRef.current).not.toBeNull()
    unmount(apps.pop()!)
    expect(actionsRef.current).toBeNull()
  })
})

describe.skipIf(isBrowser)('Marquee: Svelte idioms', () => {
  it('binds ref on every part', async () => {
    const refs: Record<string, any> = {}
    const view = await render({ record: (name: string, value: unknown) => (refs[name] = value) })
    expect(refs.refs.root).toBe(view.root())
    expect(refs.refs.viewport).toBe(view.viewport())
    expect(refs.refs.content).toBe(view.content())
    expect(refs.refs.control).toBe(view.control())
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      root: {
        class: (state: { playing: boolean }) => (state.playing ? 'moving' : 'still'),
        style: (state: { orientation: string }) => `--o: ${state.orientation}`,
      },
      content: { class: 'plain', style: { color: 'red' } },
    })
    expect(view.root().className).toBe('moving')
    expect(view.root().style.getPropertyValue('--o')).toBe('horizontal')
    expect(view.content().className).toBe('plain')
    expect(view.content().style.color).toBe('red')
    await view.click('control')
    expect(view.root().className).toBe('still')
  })

  it('renders the Root and the Content through render snippets with props and state', async () => {
    const view = await render({ root: { reverse: true }, renderRoot: true, renderContent: true })
    expect(view.root().tagName).toBe('SECTION')
    expect(view.root().getAttribute('data-rendered-playing')).toBe('true')
    expect(view.root().getAttribute('role')).toBe('marquee')
    expect(view.content().tagName).toBe('ARTICLE')
    expect(view.content().getAttribute('data-rendered-reverse')).toBe('true')
    expect(view.content().textContent).toBe('A')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const onclick = vi.fn()
    const view = await render({
      root: { id: 'news', 'data-x': '1' },
      viewport: { title: 't' },
      control: { onclick },
    })
    expect(view.root().id).toBe('news')
    expect(view.root().getAttribute('data-x')).toBe('1')
    expect(view.viewport().title).toBe('t')
    await view.click('control')
    expect(onclick).toHaveBeenCalledTimes(1)
    expect(view.root().hasAttribute('data-playing')).toBe(false)
  })

  it('runs an attachment on the Content', async () => {
    const attached: HTMLElement[] = []
    const view = await render({ attachContent: (node: HTMLElement) => void attached.push(node) })
    expect(attached).toEqual([view.content()])
  })

  it('renders parts outside a Root with no state and warns for each', async () => {
    const view = await render({}, MarqueeOutsideFixture)
    expect(view.viewport().tagName).toBe('DIV')
    expect(view.content().textContent).toBe('content')
    expect(view.content().hasAttribute('data-copy')).toBe(false)
    expect(view.control().tagName).toBe('BUTTON')
    expect(view.control().hasAttribute('data-playing')).toBe(false)
    const messages = errors.splice(0).map((entry) => String(entry[0]))
    expect(
      messages.some((message) => message.includes('<Marquee.Viewport> must be placed within')),
    ).toBe(true)
    expect(
      messages.some((message) => message.includes('<Marquee.Content> must be placed within')),
    ).toBe(true)
    expect(
      messages.some((message) => message.includes('<Marquee.PlayControl> must be placed within')),
    ).toBe(true)
  })
})
