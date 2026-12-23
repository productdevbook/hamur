import type { Context } from '@hamur/ui-core/primitive/index'

const RELEASES_PER_TASK = 20

/** Coalesce part bindings until the renderer commits or the current microtask ends. */
export function tableRevisions(
  context: Context<any, any>,
  box: {
    controller: { readonly changes: number } | undefined
    bump: ((release?: boolean) => void) | undefined
  },
) {
  let seen = -1
  let raised = 0
  let queued = false
  const raise = () => {
    queued = false
    seen = box.controller?.changes ?? -1
    context.set('revision', context.state.revision + 1)
  }
  // Every raise evaluates every part: past the first bump of a task (a table's first render binds
  // a part per cell, over as many microtasks as the renderer flushes in), the rest wait for one
  // raise, at the Root's next `sync()` (in the renderer's commit) or a microtask later. A release
  // raises at once up to twenty a task: a removed row's cells give the tab stop away before the
  // renderer's next flush.
  const flush = () => {
    if (queued && !context.instance.destroyed) raise()
  }
  box.bump = (release) => {
    if (raised++ === 0) setTimeout(() => (raised = 0))
    if (raised === 1 || (release && raised <= RELEASES_PER_TASK)) return raise()
    if (queued) return
    queued = true
    queueMicrotask(flush)
  }
  return { raise, flush, notify: (changes: number) => changes !== seen && raise() }
}
