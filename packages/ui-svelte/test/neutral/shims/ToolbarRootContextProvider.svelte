<script lang="ts">
  import type { Snippet } from 'svelte'
  import { setToolbarRootContext } from '../../../src/toolbar/context'
  import type { ToolbarRootContext } from '../../../src/toolbar/context'

  let { value, children }: { value: ToolbarRootContext; children?: Snippet } = $props()

  setToolbarRootContext({
    get disabled() {
      return value.disabled
    },
    get orientation() {
      return value.orientation
    },
  })
</script>

{@render children?.()}
