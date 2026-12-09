// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadPreviewCard() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const { previewCardPrimitive } = await import('../../src/preview-card')
  return { ...k, kernel, previewCardPrimitive }
}

describe('PreviewCard through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadPreviewCard>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadPreviewCard()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (options: Record<string, unknown> = {}) =>
    s.kernel.createInstance(s.previewCardPrimitive, { host: s.testHost.host(), options })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }

  describe('asleep', () => {
    it('adds no document listener for 100 closed preview cards, and the first hover opens one', () => {
      const added = vi.spyOn(document, 'addEventListener')
      const instances = Array.from({ length: 100 }, () => create())
      const triggers = instances.map(
        (instance, index) =>
          render(instance, 'trigger', {
            tag: 'a',
            props: { id: `trigger-${index}`, key: `trigger-${index}`, delay: 0 },
          }).element,
      )
      for (const instance of instances) {
        render(instance, 'portal')
        render(instance, 'positioner')
        render(instance, 'popup')
      }
      expect(added).toHaveBeenCalledTimes(0)
      expect(instances.some((instance) => instance.awake)).toBe(false)

      triggers[7].dispatchEvent(new MouseEvent('mouseenter'))
      expect(instances[7].awake).toBe(true)
      expect(instances[7].state.open).toBe(true)
      expect(triggers[7].hasAttribute('data-popup-open')).toBe(true)
      expect(instances.filter((instance) => instance.awake)).toHaveLength(1)
    })
  })
})
