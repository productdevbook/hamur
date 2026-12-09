import { flushSync, getContext, onDestroy, setContext, untrack } from 'svelte'
import type { SplitterSize, SplitterValue } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getSplitterFallbackShare } from '@hamur/ui-dom/splitter'
import type { SplitterApi, SplitterFallbackPanel } from '@hamur/ui-dom/splitter'
import { useDirection } from '../internals/direction.svelte'
import { attachRootAfterParts } from '../internals/lateRoot.svelte'

type Props = Record<string | symbol, any>

/** The Panels registered in render order, and the share the Panels without a size render before the first layout. */
interface Registry {
  share: number
  add(panel: SplitterFallbackPanel): () => void
  attach(instance: AnyInstance, options: () => Props): void
}

const registryKey = Symbol('Splitter')

const missing = () =>
  new Error(
    'Base UI: SplitterRootContext is missing. Splitter parts must be placed within <Splitter.Root>.',
  )

/**
 * The Root's internal options. A Svelte Root cannot see the Panels among its children, so a Panel
 * registers when it renders and `fallbackShare` is what the Panels so far leave of 100, shared among
 * those without a size: the server and the first client render give the same share.
 */
export function useSplitterRootOptions(_uid: string) {
  let instance: AnyInstance | undefined
  let options: (() => Props) | undefined
  const panels: SplitterFallbackPanel[] = []
  const registry: Registry = {
    share: 0,
    add(panel) {
      panels.push(panel)
      const current = options?.()
      const next = getSplitterFallbackShare(
        panels,
        current?.value as SplitterValue | undefined,
        current?.defaultValue as SplitterValue | undefined,
      )
      if (next !== registry.share) {
        registry.share = next
        if (instance) untrack(() => instance!.update(options!() as never))
      }
      return () => void panels.splice(panels.indexOf(panel), 1)
    },
    attach(next, read) {
      instance = next
      options = read
    },
  }
  setContext(registryKey, registry)
  return () => ({ fallbackShare: registry.share, flush: flushSync })
}

/** The direction reaches the layout's keys and the Panels' registry the instance it renders with. */
export function useSplitterRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  getContext<Registry>(registryKey).attach(instance, options)
  attachRootAfterParts(instance)
  const direction = useDirection()
  const { setRtl } = instance.api as unknown as SplitterApi
  $effect.pre(() => setRtl(direction.value === 'rtl'))
  return restProps
}

const labelling = (restProps: () => Props) => ({
  'aria-label': restProps()['aria-label'],
  'aria-labelledby': restProps()['aria-labelledby'],
})

/** A Panel: keyed by its `value`, else by a key of its own, and naming the Separators it sits beside. */
export function useSplitterPanel(slotProps: () => Props, restProps: () => Props, uid: string) {
  const registry = getContext<Registry | undefined>(registryKey)
  if (!registry) throw missing()
  const first = slotProps()
  onDestroy(
    registry.add({
      value: first.value as string | undefined,
      defaultSize: first.defaultSize as SplitterSize | undefined,
    }),
  )
  return {
    slot: () => {
      const own = slotProps()
      return { ...own, key: own.value ?? `base-ui-${uid}`, ...labelling(restProps) }
    },
    rest: () => ({ id: `base-ui-${uid}`, ...restProps() }),
  }
}

/** A Separator: keyed by a key of its own, and named by the author's `aria-label` or `aria-labelledby`. */
export function useSplitterSeparator(slotProps: () => Props, restProps: () => Props, uid: string) {
  if (!getContext<Registry | undefined>(registryKey)) throw missing()
  return { slot: () => ({ ...slotProps(), key: uid, ...labelling(restProps) }), rest: restProps }
}
