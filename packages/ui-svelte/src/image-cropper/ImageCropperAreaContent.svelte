<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getImageCropperInstructionsText } from '@hamur/ui-dom/image-cropper'
  import Part from '../internals/Part.svelte'
  import { usePart, useInstance, useSelect } from '../internals/primitive.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const text = useSelect(useInstance('image-cropper')!, getImageCropperInstructionsText)
  const part = usePart('image-cropper', 'instructions', () => ({}), () => ({ children: label }))
</script>

{#snippet label()}{text.value}{/snippet}

{@render children?.()}<Part {part} tag="span" />
