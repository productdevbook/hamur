<script lang="ts">
  import type { Snippet } from 'svelte'
  import ImageCompareInput from './parts/ImageCompareInput.svelte'
  import { useImageCompareHandleInput } from './imageCompareParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const handle = useImageCompareHandleInput()
</script>

{@render children?.()}<ImageCompareInput {...handle.props()} {@attach handle.attach} />
