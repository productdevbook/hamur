<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { useToastProviderContext } from './context'
  import ToastAnnouncer from './parts/ToastAnnouncer.svelte'
  import ToastGuard from './parts/ToastGuard.svelte'
  import ToastContentNode from './ToastContentNode.svelte'
  import type { ToastObject, ToastViewportProps } from './types'

  let { ref = $bindable(null), children, ...rest }: ToastViewportProps = $props()

  const toasts = useSelect(useToastProviderContext(), (state) => state.toasts as ToastObject[])
  const alerts = $derived(toasts.value.filter((toast: ToastObject) => toast.priority === 'high'))
  const part = usePart('toast', 'viewport', () => ({}), () => ({ ...rest, children: inner }), {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

{#snippet inner()}<ToastGuard key="start" />{@render children?.()}<ToastGuard key="end" />{/snippet}
{#snippet read()}{#each alerts as toast (toast.id)}<div role="alert" aria-atomic="true"><div><ToastContentNode content={toast.title} /></div><div><ToastContentNode content={toast.description} /></div></div>{/each}{/snippet}<ToastGuard key="before" /><!--
--><Part {part} tag="div" /><!--
--><ToastAnnouncer children={read} />
