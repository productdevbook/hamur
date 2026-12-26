<script lang="ts">
  import { TruncatedText as TruncatedTextPrimitive } from '@hamur/ui-svelte/truncated-text'
  import type { TruncatedTextRootProps } from '@hamur/ui-svelte/truncated-text'
  let props: TruncatedTextRootProps = $props()
</script>

<TruncatedTextPrimitive.Root {...props} />
