<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import StickyStyle from '../sticky/StickyStyle.svelte'
  import type { SaveBarBarProps } from './types'

  let { ref = $bindable(null), ...rest }: SaveBarBarProps = $props()
  const part = usePart(
    'save-bar',
    'bar',
    () => ({}),
    () => rest,
    { ref: (node) => (ref = node as typeof ref) },
  )
</script>

<StickyStyle /><Part {part} tag="div" />
