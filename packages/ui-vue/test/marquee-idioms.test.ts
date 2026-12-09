import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CSPProvider } from '../src/csp-provider'
import { Marquee } from '../src/marquee'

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
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement

const marquee = (
  rootProps: Record<string, unknown> = {},
  controlProps: Record<string, unknown> = {},
) =>
  h(Marquee.Root, { 'data-testid': 'root', ...rootProps }, () => [
    h(Marquee.PlayControl, { 'data-testid': 'control', ...controlProps }),
    h(Marquee.Viewport, { 'data-testid': 'viewport' }, () =>
      h(Marquee.Content, { 'data-testid': 'content' }, () => h('span', 'Acme')),
    ),
  ])

describe('Marquee: the idioms of the Marquee before the primitive', () => {
  it('renders the Root as a marquee with its keyframes style before the Viewport, and the original Content', async () => {
    const container = mount(() => marquee())
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('marquee')
    expect(root.getAttribute('aria-live')).toBe('off')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.hasAttribute('data-playing')).toBe(true)
    expect(root.hasAttribute('data-reverse')).toBe(false)
    const style = container.querySelector('style')!
    expect(style.textContent).toContain('@keyframes')
    const viewport = byId(container, 'viewport')
    expect(style.compareDocumentPosition(viewport) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(viewport.style.display).toBe('flex')
    expect(viewport.style.flexDirection).toBe('row')
    expect(viewport.style.getPropertyValue('--marquee-duration')).toBe('0s')
    expect(viewport.hasAttribute('data-playing')).toBe(true)
    const content = byId(container, 'content')
    expect(content.getAttribute('data-index')).toBe('0')
    expect(content.hasAttribute('data-copy')).toBe(false)
    expect(content.hasAttribute('aria-hidden')).toBe(false)
    expect(content.textContent).toBe('Acme')
    expect(viewport.querySelectorAll('[data-index]').length).toBe(1)
  })

  it('names the PlayControl by its action and toggles with valueChange and update:playing', async () => {
    const changes: [boolean, string][] = []
    const updates: boolean[] = []
    const container = mount(() =>
      marquee({
        onPlayingChange: (playing: boolean, d: { reason: string }) =>
          changes.push([playing, d.reason]),
        'onUpdate:playing': (playing: boolean) => updates.push(playing),
      }),
    )
    await settle()
    const control = byId(container, 'control')
    expect(control.tagName).toBe('BUTTON')
    expect(control.getAttribute('type')).toBe('button')
    expect(control.getAttribute('aria-label')).toBe('Pause scrolling')
    expect(control.hasAttribute('aria-disabled')).toBe(false)
    control.click()
    await settle()
    expect(changes).toEqual([[false, 'trigger-press']])
    expect(updates).toEqual([false])
    expect(control.getAttribute('aria-label')).toBe('Start scrolling')
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(false)
    expect(byId(container, 'content').hasAttribute('data-playing')).toBe(false)
    control.click()
    await settle()
    expect(changes.at(-1)).toEqual([true, 'trigger-press'])
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(true)
  })

  it('holds a controlled playing and honors a canceled change', async () => {
    const playing = ref(true)
    const container = mount(() => marquee({ playing: playing.value, onPlayingChange: () => {} }))
    await settle()
    byId(container, 'control').click()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(true)
    playing.value = false
    await settle()
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(false)
    expect(byId(container, 'control').getAttribute('aria-label')).toBe('Start scrolling')

    const canceled = mount(() =>
      marquee({ onPlayingChange: (_: boolean, d: { cancel(): void }) => d.cancel() }),
    )
    await settle()
    byId(canceled, 'control').click()
    await settle()
    expect(byId(canceled, 'root').hasAttribute('data-playing')).toBe(true)
  })

  it('starts stopped with defaultPlaying false', async () => {
    const container = mount(() => marquee({ defaultPlaying: false }))
    await settle()
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(false)
    expect(byId(container, 'control').getAttribute('aria-label')).toBe('Start scrolling')
  })

  it('takes the PlayControl name from its text or its own attributes', async () => {
    const control = (props: Record<string, unknown>, children?: () => unknown) =>
      mount(() =>
        h(Marquee.Root, null, () =>
          h(Marquee.PlayControl, { 'data-testid': 'control', ...props }, children as never),
        ),
      )
    const text = control({}, () => 'Pause')
    const label = control({ 'aria-label': 'Mine' })
    const by = control({ 'aria-labelledby': 'x' })
    const hidden = control({}, () => h('svg', { 'aria-hidden': 'true' }, 'icon'))
    await settle()
    expect(byId(text, 'control').hasAttribute('aria-label')).toBe(false)
    expect(byId(label, 'control').getAttribute('aria-label')).toBe('Mine')
    expect(byId(by, 'control').hasAttribute('aria-label')).toBe(false)
    expect(byId(by, 'control').getAttribute('aria-labelledby')).toBe('x')
    expect(byId(hidden, 'control').getAttribute('aria-label')).toBe('Pause scrolling')
  })

  it('takes custom labels', async () => {
    const container = mount(() => marquee({ labels: { pause: 'Arrêter', play: 'Lire' } }))
    await settle()
    expect(byId(container, 'control').getAttribute('aria-label')).toBe('Arrêter')
  })

  it('disables the PlayControl with overflowOnly while the content fits, keeping its focus', async () => {
    const container = mount(() => marquee({ overflowOnly: true }))
    await settle()
    const control = byId(container, 'control')
    expect(control.getAttribute('aria-disabled')).toBe('true')
    expect(control.hasAttribute('disabled')).toBe(false)
    control.click()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(true)
  })

  it('fills actionsRef and acts through it', async () => {
    const actionsRef = { current: null as null | Record<string, (...args: any[]) => void> }
    const container = mount(() => marquee({ actionsRef }))
    await settle()
    expect(Object.keys(actionsRef.current ?? {}).sort()).toEqual(['pause', 'play', 'restart'])
    actionsRef.current!.pause()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(false)
    actionsRef.current!.play()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(true)
  })

  it('writes the orientation and the direction of the motion', async () => {
    const container = mount(() => marquee({ orientation: 'vertical', reverse: true }))
    await settle()
    const root = byId(container, 'root')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-reverse')).toBe(true)
    const viewport = byId(container, 'viewport')
    expect(viewport.style.flexDirection).toBe('column')
    expect(viewport.getAttribute('data-orientation')).toBe('vertical')
    expect(byId(container, 'content').hasAttribute('data-reverse')).toBe(true)
  })

  it('renders the style with the nonce of the CSPProvider, or none when it disables style elements', async () => {
    const nonced = mount(() => h(CSPProvider, { nonce: 'abc' }, () => marquee()))
    await settle()
    expect(nonced.querySelector('style')!.getAttribute('nonce')).toBe('abc')
    const without = mount(() => h(CSPProvider, { disableStyleElements: true }, () => marquee()))
    await settle()
    expect(without.querySelector('style')).toBeNull()
  })

  it('takes className as a function, style, a render function, a render element and rootRef', async () => {
    const control = ref<{ rootRef: { current: HTMLElement | null } } | null>(null)
    const container = mount(() =>
      h(
        Marquee.Root,
        { className: (state: { playing: boolean }) => (state.playing ? 'on' : 'off') },
        () => [
          h(Marquee.PlayControl, { ref: control, 'data-testid': 'control' }),
          h(Marquee.Viewport, { style: { color: 'red' }, 'data-testid': 'viewport' }, () =>
            h(Marquee.Content, { render: h('ul'), 'data-testid': 'content' }, () => h('li', 'a')),
          ),
        ],
      ),
    )
    await settle()
    expect(container.querySelector('[role="marquee"]')!.className).toBe('on')
    expect(byId(container, 'viewport').style.color).toBe('red')
    expect(byId(container, 'viewport').style.display).toBe('flex')
    expect(byId(container, 'content').tagName).toBe('UL')
    expect(control.value!.rootRef.current).toBe(byId(container, 'control'))
  })

  it('warns once for parts outside a Root and renders them without state', async () => {
    const container = mount(() =>
      h('div', [
        h(Marquee.Viewport, { 'data-testid': 'viewport' }, () =>
          h(Marquee.Content, { 'data-testid': 'content' }, () => 'x'),
        ),
        h(Marquee.PlayControl, { 'data-testid': 'control' }),
      ]),
    )
    await settle()
    const viewport = byId(container, 'viewport')
    expect(viewport.hasAttribute('data-playing')).toBe(false)
    expect(viewport.getAttribute('style') ?? '').not.toContain('--marquee-duration')
    expect(byId(container, 'content').hasAttribute('data-index')).toBe(false)
    expect(byId(container, 'control').hasAttribute('aria-label')).toBe(false)
    const warned = logs.flatMap((log) => log.mock.calls).map((call) => String(call[0]))
    expect(warned.length).toBeGreaterThan(0)
    expect(warned.every((message) => message.includes('Marquee'))).toBe(true)
    logs.forEach((log) => log.mockRestore())
    logs = []
  })

  it('renders on the server and hydrates without a log', async () => {
    const render = () => h('div', [marquee({ 'aria-label': 'Partners' })])
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="marquee"')
    expect(html).toContain('aria-label="Pause scrolling"')
    expect(html).toContain('<style')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(byId(container, 'root').getAttribute('aria-label')).toBe('Partners')
    byId(container, 'control').click()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(false)
  })
})
