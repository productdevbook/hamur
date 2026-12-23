// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { OverflowListController } from '../src/overflow-list'

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

const isJSDOM = /jsdom/.test(navigator.userAgent)

it.skipIf(isJSDOM)('fits before paint without a resize loop when More changes height', async () => {
  const root = document.createElement('div')
  root.style.cssText = 'display:flex;align-items:center;width:1200px'
  const controller = new OverflowListController(() => ({
    orientation: 'horizontal',
    collapseFrom: 'end',
    maxVisibleItems: undefined,
    labels: undefined,
    onHiddenItemsChange: undefined,
  }))
  const items = Array.from({ length: 10 }, (_, i) => {
    const item = document.createElement('div')
    item.style.cssText = 'flex:none;width:100px;height:20px'
    item.textContent = String(i)
    root.append(item)
    controller.registerItem({}, item, { value: String(i), pinned: false, priority: 0 })
    return item
  })
  const more = document.createElement('button')
  more.textContent = 'More'
  more.style.cssText = 'flex:none;width:60px;height:32px'
  root.append(more)
  controller.registerIndicator(more, { alwaysVisible: false })
  const errors: string[] = []
  const onError = (event: ErrorEvent) => {
    if (event.message.includes('ResizeObserver loop')) errors.push(event.message)
  }
  window.addEventListener('error', onError)
  document.body.append(root)
  try {
    controller.mount(root)
    await frame()
    await frame()
    expect(more.hidden).toBe(true)
    expect(root.offsetHeight).toBe(20)
    for (const width of [300, 1200, 300]) {
      // Sample before any frame requested by the resize callback can repair an overflow.
      root.style.width = `${width}px`
      await frame()
      expect(root.scrollWidth).toBe(width)
      expect(root.offsetHeight).toBe(width === 300 ? 32 : 20)
      expect(more.hidden).toBe(width === 1200)
      expect(items.filter((item) => !item.hidden)).toHaveLength(width === 300 ? 2 : 10)
    }
    await frame()
    expect(errors).toEqual([])
  } finally {
    window.removeEventListener('error', onError)
    controller.dispose()
    root.remove()
  }
})
