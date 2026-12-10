import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/marquee/index'

const ITEM = 60
const GAP = 24
const PITCH = 4 * ITEM + 4 * GAP
const SPEED = 50
const PAUSE = 'Pause scrolling'
const PLAY = 'Start scrolling'

const tick = () => new Promise((resolve) => setTimeout(resolve, 30))
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

interface Options {
  root?: string
  control?: string
  count?: number
  vertical?: boolean
}

async function mount({ root = '', control, count = 4, vertical = false }: Options = {}) {
  const container = document.createElement('div')
  const viewportStyle = vertical
    ? `width:200px;height:300px;gap:${GAP}px`
    : `width:400px;height:30px;gap:${GAP}px`
  const item = vertical
    ? 'flex:none;height:40px;width:200px'
    : `flex:none;width:${ITEM}px;height:30px`
  const items = Array.from(
    { length: count },
    (_, index) =>
      `<li style="${item}"><a href="#partner-${index + 1}" style="display:block;height:100%">Partner ${index + 1}</a></li>`,
  ).join('')
  container.innerHTML = `
    <h2 id="partners">Partners</h2>
    <button type="button" id="before">before</button>
    <hamur-marquee aria-labelledby="partners" ${root}>
      <hamur-marquee-play-control><button type="button">${control ?? '<svg viewBox="0 0 10 10" width="10" height="10"><path d="M0 0L10 10" /></svg>'}</button></hamur-marquee-play-control>
      <hamur-marquee-viewport style="${viewportStyle}">
        <hamur-marquee-content style="display:flex;flex-direction:${vertical ? 'column' : 'row'};gap:${GAP}px">${items}</hamur-marquee-content>
      </hamur-marquee-viewport>
    </hamur-marquee>
    <button type="button" id="after">after</button>`
  document.body.append(container)
  await tick()
  return container
}

const root = () => document.querySelector<HTMLElement>('hamur-marquee')!
const playControl = () =>
  document.querySelector<HTMLButtonElement>('hamur-marquee-play-control button')!
const viewport = () => document.querySelector<HTMLElement>('hamur-marquee-viewport')!
const contents = () => [
  ...viewport().querySelectorAll<HTMLElement>(':scope > hamur-marquee-content'),
]
const original = () => contents()[0]
const copies = () => contents().slice(1)
const parts = () => [root(), playControl(), viewport(), original()]
const links = (element: Element) => [...element.querySelectorAll('a')]
const animationOf = (element: Element) => element.getAnimations()[0] as CSSAnimation

function playingSpy() {
  const spy = vi.fn()
  root().addEventListener('playingchange', (event) => {
    const { value, details } = (event as CustomEvent).detail
    spy(value, details)
  })
  return spy
}
const values = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.map((call) => call[0])
const reasons = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.map((call) => call[1].reason)

async function untilCopies(count: number) {
  for (let index = 0; index < 120 && copies().length !== count; index += 1) await frame()
  expect(copies()).toHaveLength(count)
}

describe('Marquee markup', () => {
  it('writes role marquee and aria-live off on the Root, named by its heading', async () => {
    await mount()
    expect(root()).toHaveAttribute('role', 'marquee')
    expect(root()).toHaveAttribute('aria-live', 'off')
    expect(root()).not.toHaveAttribute('aria-roledescription')
    expect(root()).toHaveAccessibleName('Partners')
  })

  it('names the PlayControl "Pause scrolling" by aria-label, without aria-pressed', async () => {
    await mount()
    expect(playControl()).toHaveAttribute('aria-label', PAUSE)
    expect(playControl()).toHaveAccessibleName(PAUSE)
    expect(playControl()).not.toHaveAttribute('aria-pressed')
  })

  it('gives a PlayControl with text no aria-label', async () => {
    await mount({ control: 'Pause' })
    expect(playControl()).not.toHaveAttribute('aria-label')
    expect(playControl()).toHaveAccessibleName('Pause')
  })

  it('marks the original Content data-index 0 with no data-copy and no ARIA', async () => {
    await mount()
    expect(original()).toHaveAttribute('data-index', '0')
    expect(original()).not.toHaveAttribute('data-copy')
    expect(original()).not.toHaveAttribute('aria-hidden')
    expect(
      viewport()
        .getAttributeNames()
        .filter((name) => name.startsWith('aria-')),
    ).toEqual([])
  })

  it('lays out a horizontal Viewport as a row clipped on the inline axis', async () => {
    await mount()
    expect(viewport().style.display).toBe('flex')
    expect(viewport().style.flexDirection).toBe('row')
    expect(viewport().style.overflowX).toBe('clip')
    expect(viewport().style.getPropertyValue('--marquee-translate')).toBe(
      'calc(-100% - var(--marquee-gap)) 0',
    )
  })

  it('writes data-orientation vertical and the vertical translate with orientation="vertical"', async () => {
    await mount({ root: 'orientation="vertical"', vertical: true })
    for (const part of parts()) expect(part).toHaveAttribute('data-orientation', 'vertical')
    expect(viewport().style.flexDirection).toBe('column')
    expect(viewport().style.getPropertyValue('--marquee-translate')).toBe(
      '0 calc(-100% - var(--marquee-gap))',
    )
  })

  it('puts the motion style just before the Root and removes it with the Root', async () => {
    const container = await mount()
    const style = root().previousElementSibling
    expect(style?.localName).toBe('style')
    expect(style?.textContent).toContain('@keyframes base-ui-marquee')
    root().remove()
    await tick()
    expect(container.querySelector('style')).toBeNull()
  })
})

describe('Marquee playback', () => {
  it('is playing at mount: data-playing on every part, no data-paused', async () => {
    await mount()
    for (const part of parts()) {
      expect(part).toHaveAttribute('data-playing')
      expect(part).not.toHaveAttribute('data-paused')
    }
  })

  it('toggles playing with the PlayControl with reason trigger-press, its name following', async () => {
    await mount()
    const spy = playingSpy()
    await userEvent.click(playControl())
    await tick()
    expect(values(spy)).toEqual([false])
    expect(reasons(spy)).toEqual(['trigger-press'])
    expect(playControl()).toHaveAccessibleName(PLAY)
    expect(root()).not.toHaveAttribute('data-playing')

    await userEvent.click(playControl())
    await tick()
    expect(values(spy)).toEqual([false, true])
    expect(playControl()).toHaveAccessibleName(PAUSE)
    expect(root()).toHaveAttribute('data-playing')
  })

  it('keeps playing when the change is cancelled', async () => {
    await mount()
    const spy = playingSpy()
    root().addEventListener('playingchange', (event) =>
      (event as CustomEvent).detail.details.cancel(),
    )
    await userEvent.click(playControl())
    await tick()
    expect(values(spy)).toEqual([false])
    expect(root()).toHaveAttribute('data-playing')
    expect(playControl()).toHaveAccessibleName(PAUSE)
  })

  it('starts paused with playing="false"', async () => {
    await mount({ root: 'playing="false"' })
    expect(root()).not.toHaveAttribute('data-playing')
    expect(playControl()).toHaveAccessibleName(PLAY)
  })

  it('holds on a mouse hover without a playingchange and resumes when the pointer leaves', async () => {
    await mount()
    const spy = playingSpy()
    await userEvent.hover(viewport())
    await tick()
    for (const part of parts()) {
      expect(part).toHaveAttribute('data-paused')
      expect(part).toHaveAttribute('data-playing')
    }
    await userEvent.hover(document.querySelector('#after')!)
    await tick()
    expect(root()).not.toHaveAttribute('data-paused')
    expect(spy).not.toHaveBeenCalled()
  })

  it('stops with reason focus-in when keyboard focus enters the Root', async () => {
    await mount()
    const spy = playingSpy()
    document.querySelector<HTMLElement>('#before')!.focus()
    await userEvent.keyboard('{Tab}')
    await tick()
    expect(playControl()).toHaveFocus()
    expect(values(spy)).toEqual([false])
    expect(reasons(spy)).toEqual(['focus-in'])
    expect(root()).not.toHaveAttribute('data-playing')
  })

  it('plays and pauses through actionsRef with reason imperative-action', async () => {
    await mount()
    const actionsRef = { current: null as null | { play(): void; pause(): void } }
    ;(root() as any).actionsRef = actionsRef
    const spy = playingSpy()
    await tick()
    actionsRef.current!.pause()
    await tick()
    expect(root()).not.toHaveAttribute('data-playing')
    actionsRef.current!.play()
    await tick()
    expect(root()).toHaveAttribute('data-playing')
    expect(values(spy)).toEqual([false, true])
    expect(reasons(spy)).toEqual(['imperative-action', 'imperative-action'])
  })
})

describe('Marquee copies and motion', () => {
  it('draws ceil(400 / 336) = 2 copies, aria-hidden, data-copy, data-index 1 and 2, and reads the gap', async () => {
    await mount()
    await untilCopies(2)
    copies().forEach((copy, index) => {
      expect(copy).toHaveAttribute('aria-hidden', 'true')
      expect(copy).toHaveAttribute('data-copy')
      expect(copy).toHaveAttribute('data-index', String(index + 1))
    })
    expect(viewport().style.getPropertyValue('--marquee-gap')).toBe(`${GAP}px`)
  })

  it('gives each copy its own elements and takes its links out of the Tab order', async () => {
    await mount()
    await untilCopies(2)
    const items = contents().flatMap((element) => [...element.querySelectorAll('li')])
    expect(new Set(items).size).toBe(12)
    for (const link of links(original())) expect(link).not.toHaveAttribute('tabindex')
    for (const copy of copies())
      for (const link of links(copy)) expect(link).toHaveAttribute('tabindex', '-1')
  })

  it('walks the original’s four links with Tab and leaves the Root on the fifth', async () => {
    await mount()
    await untilCopies(2)
    playControl().focus()
    for (const link of links(original())) {
      await userEvent.keyboard('{Tab}')
      expect(link).toHaveFocus()
    }
    await userEvent.keyboard('{Tab}')
    expect(document.querySelector('#after')).toHaveFocus()
  })

  it('draws more copies when the Viewport grows', async () => {
    await mount()
    await untilCopies(2)
    viewport().style.width = '800px'
    await untilCopies(3)
  })

  it('runs base-ui-marquee, linear and infinite, for 336 / 50 = 6.72 s once measured', async () => {
    await mount()
    await untilCopies(2)
    for (let index = 0; index < 120 && !animationOf(original()); index += 1) await frame()
    const animation = animationOf(original())
    expect(animation.animationName).toBe('base-ui-marquee')
    expect(animation.playState).toBe('running')
    expect(getComputedStyle(original()).animationTimingFunction).toBe('linear')
    expect(Number(animation.effect!.getComputedTiming().duration)).toBeCloseTo(
      (PITCH / SPEED) * 1000,
      0,
    )
    expect(animation.effect!.getComputedTiming().iterations).toBe(Infinity)
  })

  it('pauses every Content’s animation when the PlayControl stops it', async () => {
    await mount()
    await untilCopies(2)
    for (let index = 0; index < 120 && !animationOf(original()); index += 1) await frame()
    await userEvent.click(playControl())
    await frame()
    await frame()
    for (const element of contents()) expect(animationOf(element).playState).toBe('paused')
  })
})
