<script lang="ts">
  import type { Snippet } from 'svelte'
  import FocusTrapAfterGuard from './parts/FocusTrapAfterGuard.svelte'
  import FocusTrapBeforeGuard from './parts/FocusTrapBeforeGuard.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

<FocusTrapBeforeGuard />{@render children?.()}<FocusTrapAfterGuard />
