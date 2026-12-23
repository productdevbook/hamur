<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { useInstance, usePart } from '../internals/primitive.svelte'
  import type { WheelPickerItemProps } from './types'

  let {
    value,
    ref = $bindable(null),
    ...rest
  }: WheelPickerItemProps & { ref?: HTMLDivElement | null | undefined } = $props()
  const uid = $props.id()
  if (!useInstance('wheel-picker-column')) {
    throw new Error(
      'Base UI: WheelPickerColumnContext is missing. <WheelPicker.Item> must be placed within <WheelPicker.Column>.',
    )
  }
  const part = usePart('wheel-picker-column', 'item', () => ({ value, key: uid }), () => rest, {
    ref: (node) => (ref = node as typeof ref),
  })
</script>

<Part {part} tag="div" />
