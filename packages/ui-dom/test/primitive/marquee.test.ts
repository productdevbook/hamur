// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadMarquee() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const module = await import('../../src/marquee')
  return { ...k, kernel, ...module }
}

describe('marqueePrimitive', () => {
  let s: Awaited<ReturnType<typeof loadMarquee>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadMarquee()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.marqueePrimitive, { host: s.testHost.host(), options })
  const part = (...args: Parameters<typeof mount>) => {
    const mounted = mount(...args)
    unmounts.push(mounted.unmount)
    return mounted
  }

  it('writes the playing state and names the PlayControl by what pressing it does', () => {
    const instance = create()
    const root = part(instance, 'root', { tag: 'div' }).element
    const control = part(instance, 'playControl', { tag: 'button' }).element

    expect(root.getAttribute('role')).toBe('marquee')
    expect(root.hasAttribute('data-playing')).toBe(true)
    expect(control.getAttribute('aria-label')).toBe('Pause scrolling')

    control.click()
    expect(root.hasAttribute('data-playing')).toBe(false)
    expect(root.hasAttribute('data-paused')).toBe(false)
    expect(control.getAttribute('aria-label')).toBe('Start scrolling')
  })

  it('keeps a controlled playing value and reports the press', () => {
    const calls: unknown[] = []
    const instance = create({
      playing: true,
      onPlayingChange: (value: boolean) => calls.push(value),
    })
    part(instance, 'root', { tag: 'div' })
    const control = part(instance, 'playControl', { tag: 'button' }).element

    control.click()
    expect(calls).toEqual([false])
    expect(control.getAttribute('aria-label')).toBe('Pause scrolling')
  })

  it('renders no extra Content copy until the Viewport is measured, the first one not hidden', () => {
    const instance = create()
    expect(s.getMarqueeCopies(instance.state as never, instance.options as never)).toBe(0)
    const content = part(instance, 'content', { tag: 'div', props: { index: 0 } }).element
    expect(content.getAttribute('data-index')).toBe('0')
    expect(content.hasAttribute('aria-hidden')).toBe(false)
  })
})
