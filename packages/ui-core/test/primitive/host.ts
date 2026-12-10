/**
 * The test host (BN-433): the counters every renderer is held to (attribute evaluations per part
 * per update, parts notified per change, renders per part), measured on a kernel with no
 * framework. Free of Vitest, so `scripts/perf` runs it too.
 */
import type * as Kernel from '../../src/primitive'

type Reactivity = Kernel.Reactivity

export interface HostStats {
  /** Reactive subscriptions made (`watch` calls that track). */
  subscriptions: number
}

/** Wraps the kernel's graph so the test host counts its subscriptions. */
export function countWatches(reactivity: Reactivity, stats: HostStats): Reactivity {
  return {
    ...reactivity,
    watch(fn) {
      stats.subscriptions += 1
      return reactivity.watch(fn)
    },
  }
}

export interface RenderedPart<SS = unknown> {
  readonly result: Kernel.PartResult<SS>
  /** Evaluations of the part, the first render included. */
  readonly renders: number
  /** Re-evaluations after the first, each a notification of the part. */
  readonly notified: number
  props: Record<string, unknown> | undefined
  unmount(): void
}

export interface TestHost {
  readonly stats: HostStats
  host(env?: 'server' | 'browser'): Kernel.PrimitiveHost
  /** Renders a part as a renderer does: evaluated, then re-evaluated when notified. */
  render<P extends Kernel.Primitive, K extends Kernel.SlotName<P>>(
    instance: Kernel.Instance<P>,
    slot: K,
    props?: Record<string, unknown>,
  ): RenderedPart<Kernel.SlotStateOf<P, K>>
}

export function createTestHost(stats: HostStats = { subscriptions: 0 }): TestHost {
  const generated = { count: 0 }
  return {
    stats,
    host: (env = 'browser') => ({ env }),
    render(instance, slot, props) {
      const handle = instance.part(slot, props)
      const part = {
        result: undefined as unknown as Kernel.PartResult<any>,
        renders: 0,
        get notified() {
          return Math.max(0, part.renders - 1)
        },
        props,
        unmount: () => {},
      }
      // A renderer registers the part's id, the author's winning over the one it generates.
      generated.count += 1
      const unregister = handle.register((props?.id as string) ?? `${slot}-${generated.count}`)
      const stop = handle.watch(
        () => part.props,
        (result) => {
          part.renders += 1
          part.result = result
        },
      )
      part.unmount = () => {
        stop()
        unregister()
      }
      return part
    },
  }
}
