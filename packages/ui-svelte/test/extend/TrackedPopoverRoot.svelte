<script lang="ts">
  import type { Snippet } from 'svelte'
  import { trackedPopover } from '@hamur/ui-behavior-tests/extend'
  import { usePart } from '../../src/primitive-api'

  let { children }: { children?: Snippet } = $props()
  const uid = $props.id()
  usePart(trackedPopover, null, () => ({}), uid)
</script>

{@render children?.()}
