import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getVirtualizerPartLayout } from '@hamur/ui-dom/virtualizer'
import type { VirtualizerApi } from '@hamur/ui-dom/virtualizer'
import { useDirection } from '../internals/direction.svelte'
import { useIdScope } from '../internals/internals.svelte'
import { useView } from '../internals/primitive-form.svelte'
import { useVirtualizerHostContext, useVirtualizerHostState } from './context.svelte'

type Props = Record<string | symbol, any>

/** The host the Virtualizer windows, its state and the direction come from the contexts above it. */
export function useVirtualizerRootOptions(uid: string) {
  useIdScope(uid)
  const host = useVirtualizerHostContext()
  const hostState = useVirtualizerHostState()
  const direction = useDirection()
  return () => ({
    host,
    hostState: hostState ? hostState.current : null,
    direction: direction.value,
  })
}

const queued = new WeakSet<AnyInstance>()

/** Once the flush is over: the rows bind after the Root's effect, and the controller measures them. */
function afterCommit(instance: AnyInstance) {
  if (queued.has(instance)) return
  queued.add(instance)
  queueMicrotask(() => {
    queued.delete(instance)
    if (!instance.destroyed) (instance.api as unknown as VirtualizerApi).afterRender()
  })
}

/** The Root is a `<tbody>` in the table layout; the controller reads the params after every commit. */
export function useVirtualizerRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const version = useView(instance, (view) => view.state.version)
  const layout = useView(instance, (view) => getVirtualizerPartLayout(view.options))
  $effect(() => {
    void [options(), version.value]
    untrack(() => afterCommit(instance))
  })
  return { rest: restProps, tag: () => (layout.value === 'table' ? 'tbody' : 'div') }
}
