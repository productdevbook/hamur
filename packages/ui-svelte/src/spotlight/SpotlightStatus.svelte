<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useSpotlightStatus } from './spotlightParts.svelte'
  import type { SpotlightStatusProps } from './types'

  let { ref = $bindable(null), delay, ...rest }: SpotlightStatusProps = $props()
  const hooked = useSpotlightStatus(() => ({ delay }), () => rest)
  const part = usePart('combobox', 'status', hooked.slot, hooked.rest, { ref: (node) => (ref = node) })
</script>

<Part {part} tag="div" />
