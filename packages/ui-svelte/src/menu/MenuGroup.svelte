<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useMenuGroup } from './menuParts.svelte'
  import type { MenuGroupProps } from './types'

  /** Groups related menu items. Renders a `<div>` element. */
  let { ref = $bindable(null), ...rest }: MenuGroupProps = $props()
  const uid = $props.id()
  const hooked = useMenuGroup(false, () => ({}), () => rest, uid)
  const part = usePart('menu', 'group', hooked.slot, hooked.rest, {
    ref: (node) => (ref = node),
    instance: hooked.instance,
  })
</script>

<Part {part} tag="div" />
