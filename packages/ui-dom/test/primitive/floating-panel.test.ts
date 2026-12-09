// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function load() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const panel = await import('../../src/floating-panel')
  return { ...k, kernel, panel }
}

describe('FloatingPanel through bindPart', () => {
  let s: Awaited<ReturnType<typeof load>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await load()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.panel.floatingPanelPrimitive, {
      host: s.testHost.host(),
      options: {
        defaultPosition: { x: 10, y: 20 },
        defaultSize: { width: 300, height: 200 },
        ...options,
      },
    })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part.element
  }
  const open = (options: Record<string, unknown> = {}) => {
    const instance = create({ defaultOpen: true, ...options })
    const portal = render(instance, 'portal', { tag: 'div' })
    const popup = render(instance, 'popup', { tag: 'div', container: () => portal })
    const part = (slot: string, props: Record<string, unknown> = {}, tag = 'div') =>
      render(instance, slot, { tag, props, container: () => popup })
    return { instance, popup, part }
  }

  it('renders the open Popup as a non-modal dialog, a tab stop while it moves or resizes', () => {
    const { popup } = open()
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.hasAttribute('aria-modal')).toBe(false)
    expect(popup.getAttribute('tabindex')).toBe('0')
  })

  it('is no tab stop when it neither moves nor resizes', () => {
    const { popup } = open({ draggable: false, resizable: false })
    expect(popup.getAttribute('tabindex')).toBe('-1')
  })

  it('maximizes on a Maximize press and hides the Body on a Minimize press', () => {
    const onStageChange = vi.fn()
    const { popup, part } = open({ onStageChange })
    const body = part('body')
    const maximize = part('maximize', { key: 'max' }, 'button')
    const minimize = part('minimize', { key: 'min' }, 'button')
    expect(maximize.getAttribute('aria-pressed')).toBe('false')
    expect(maximize.getAttribute('aria-label')).toBe('Maximize')
    maximize.click()
    expect(onStageChange.mock.calls[0][0]).toBe('maximized')
    expect(onStageChange.mock.calls[0][1].reason).toBe('maximize-press')
    expect(maximize.getAttribute('aria-pressed')).toBe('true')
    expect(popup.hasAttribute('data-maximized')).toBe(true)
    minimize.click()
    expect(body.hasAttribute('hidden')).toBe(true)
    expect(popup.hasAttribute('data-minimized')).toBe(true)
  })

  it('names the toggles from labels and an aria-label prop over it', () => {
    const { part } = open({ labels: { maximize: 'Agrandir' } })
    const maximize = part('maximize', { key: 'max' }, 'button')
    const minimize = part('minimize', { key: 'min', 'aria-label': 'Fold' }, 'button')
    expect(maximize.getAttribute('aria-label')).toBe('Agrandir')
    expect(minimize.getAttribute('aria-label')).toBe('Fold')
  })

  it('writes the DragHandle and ResizeHandle attributes, disabled while maximized', () => {
    const { part } = open({ defaultStage: 'maximized' })
    const drag = part('dragHandle')
    const resize = part('resizeHandle', { position: 'bottom-right' })
    expect(drag.style.touchAction).toBe('none')
    expect(drag.hasAttribute('data-disabled')).toBe(true)
    expect(resize.getAttribute('aria-hidden')).toBe('true')
    expect(resize.getAttribute('data-position')).toBe('bottom-right')
    expect(resize.hasAttribute('data-disabled')).toBe(true)
  })
})
