<script lang="ts">
  import type { Snippet } from 'svelte'
  import AngleSliderInput from './parts/AngleSliderInput.svelte'
  import { useAngleSliderThumbInput } from './angleSliderParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const thumb = useAngleSliderThumbInput()
</script>

{@render children?.()}<AngleSliderInput {...thumb.props()} {@attach thumb.attach} />
