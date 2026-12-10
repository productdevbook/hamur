<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { useComboboxItem } from '../combobox/comboboxParts.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useSpotlightCommand } from './spotlightParts.svelte'
  import type { SpotlightItemProps } from './types'

  let { ref = $bindable(null), value, disabled, nativeButton, closeOnClick, ...rest }: SpotlightItemProps = $props()
  const uid = $props.id()
  useSpotlightCommand()
  const hooked = useComboboxItem(() => ({ value, disabled, nativeButton, closeOnClick }), () => rest, uid)
  const part = usePart('combobox', 'item', hooked.slot, hooked.rest, { ref: (node) => (ref = node) })
</script>

<Part {part} tag="div" />
