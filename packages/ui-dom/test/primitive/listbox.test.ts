// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadListbox() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const { listboxPrimitive } = await import('../../src/listbox')
  return { ...k, kernel, listboxPrimitive }
}

describe('Listbox through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadListbox>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadListbox()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
  })

  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }

  it('marks the indicator of a selected item with data-selected', () => {
    const instance = s.kernel.createInstance(s.listboxPrimitive, {
      host: s.testHost.host(),
      options: { value: 'a' },
    })
    render(instance, 'root', { tag: 'div' })
    const selected = render(instance, 'itemIndicator', {
      props: { value: 'a', keepMounted: true },
    }).element
    const unselected = render(instance, 'itemIndicator', {
      props: { id: 'indicator-b', value: 'b', keepMounted: true },
    }).element
    expect(selected.getAttribute('data-selected')).toBe('')
    expect(unselected.isConnected).toBe(true)
    expect(unselected.hasAttribute('data-selected')).toBe(false)
  })
})
