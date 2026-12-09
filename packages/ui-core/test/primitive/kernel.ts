import { vi } from 'vitest'
import { countWatches, createTestHost } from './host'
import type { HostStats, TestHost } from './host'

/** A fresh copy of the kernel, with a test host whose counters see the graph's subscriptions. */
export async function loadKernel() {
  const stats: HostStats = { subscriptions: 0 }
  vi.resetModules()
  vi.doMock('../../src/primitive/graph', async (importOriginal) => {
    const graph = await importOriginal<typeof import('../../src/primitive/graph')>()
    return { ...graph, createGraph: () => countWatches(graph.createGraph(), stats) }
  })
  const kernel = await import('../../src/primitive')
  const internals = await import('../../src/primitive/define')
  vi.doUnmock('../../src/primitive/graph')
  const testHost: TestHost = createTestHost(stats)
  return { kernel, internals, testHost, stats }
}
