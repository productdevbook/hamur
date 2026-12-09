<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useMenuGroup } from './menuParts.svelte'
  import type { MenuRadioGroupProps } from './types'

  /** Groups related radio items. Renders a `<div>` element. */
  let {
    value,
    defaultValue,
    disabled,
    onValueChange,
    ref = $bindable(null),
    ...rest
  }: MenuRadioGroupProps = $props()
  const uid = $props.id()
  const hooked = useMenuGroup(
    true,
    () => ({ value, defaultValue, disabled, onValueChange }),
    () => rest,
    uid,
  )
  const part = usePart('menu', 'radioGroup', hooked.slot, hooked.rest, {
    ref: (node) => (ref = node),
    instance: hooked.instance,
  })
</script>

<Part {part} tag="div" />
