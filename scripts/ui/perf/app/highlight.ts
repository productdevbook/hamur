/**
 * The 1,000-item highlight benchmark (BN-433) on the kernel's test host, no framework: 1,000 parts
 * of the test primitive's keyed `item` slot, then the highlight moved item to item. Built by
 * `highlight.ts`, production mode.
 */
import * as kernel from '../../../../packages/ui-core/src/primitive'
import { defineTestPrimitive } from '../../../../packages/ui-core/test/primitive/fixture'
import { createTestHost } from '../../../../packages/ui-core/test/primitive/host'

export function run({ items, moves }: { items: number; moves: number }) {
  const calls = new Map<string, number>()
  const testHost = createTestHost()
  const evaluations = () => calls.get('item:data-highlighted') ?? 0

  const mountStart = performance.now()
  const instance = kernel.createInstance(defineTestPrimitive(kernel, calls), {
    host: testHost.host(),
  })
  const parts = Array.from({ length: items }, (_, key) =>
    testHost.render(instance, 'item', { key }),
  )
  const mount = performance.now() - mountStart
  const notified = () => parts.reduce((sum, part) => sum + part.notified, 0)

  instance.api.highlight(0)
  const perMove: { notified: number; evaluations: number; time: number }[] = []
  for (let move = 1; move <= moves; move++) {
    const [n, e] = [notified(), evaluations()]
    const start = performance.now()
    instance.api.highlight(move % items)
    const time = performance.now() - start
    perMove.push({ notified: notified() - n, evaluations: evaluations() - e, time })
  }
  instance.destroy()
  return {
    items,
    moves,
    mount,
    subscriptions: testHost.stats.subscriptions,
    perMove,
  }
}
