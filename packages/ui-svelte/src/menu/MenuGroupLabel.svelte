<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { useMenuGroupLabel } from './menuParts.svelte'
  import type { MenuGroupLabelProps } from './types'

  /** An accessible label that is associated with its parent group. Renders a `<div>` element. */
  let { ref = $bindable(null), ...rest }: MenuGroupLabelProps = $props()
  const uid = $props.id()
  const hooked = useMenuGroupLabel(() => rest, uid)
  const part = usePart('menu', 'groupLabel', hooked.slot, hooked.rest, {
    ref: (node) => (ref = node),
    instance: hooked.instance,
  })
</script>

<Part {part} tag="div" />
