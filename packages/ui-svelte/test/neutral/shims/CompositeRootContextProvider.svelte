<script lang="ts">
  import type { Snippet } from 'svelte'
  import { provideCompositeRootContext } from '../../../src/internals/composite.svelte'
  import type { CompositeRootContextValue } from '../../../src/internals/composite.svelte'

  let { value, children }: { value: CompositeRootContextValue; children?: Snippet } = $props()

  provideCompositeRootContext({
    get highlightedIndex() {
      return value.highlightedIndex
    },
    onHighlightedIndexChange: (index, shouldScrollIntoView) =>
      value.onHighlightedIndexChange(index, shouldScrollIntoView),
    get highlightItemOnHover() {
      return value.highlightItemOnHover
    },
    relayKeyboardEvent: (event) => value.relayKeyboardEvent(event),
  })
</script>

{@render children?.()}
