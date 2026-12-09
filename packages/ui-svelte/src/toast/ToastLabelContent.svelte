<script lang="ts">
  import { getContext } from 'svelte'
  import type { Snippet } from 'svelte'
  import { fieldKey, useRootScope } from './context'
  import ToastContentNode from './ToastContentNode.svelte'
  import { isRenderableContent } from './utils'

  // What a title, a description or an action shows: its author's children, or the toast's own
  // content. An action's own content comes first.
  let { children }: { children?: Snippet | undefined } = $props()

  const scope = useRootScope()
  const field = getContext<'title' | 'description' | 'action'>(fieldKey)
  const content = $derived(field === 'action' ? scope.toast.actionProps?.children : scope.toast[field])
</script>

{#if field === 'action' ? isRenderableContent(content) : !children}<ToastContentNode {content} />{:else}{@render children?.()}{/if}
