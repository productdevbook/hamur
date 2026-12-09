<script lang="ts">
  import { useDirection } from '../internals/direction.svelte'
  import Part from '../internals/Part.svelte'
  import { usePopupPositioner } from '../internals/primitive-popup-anchored.svelte'
  import type { MentionInputPositionerProps } from './types'

  /** Positions the popup against the trigger character in the field. Renders a `<div>`. */
  let {
    anchor,
    positionMethod,
    side,
    sideOffset,
    align = 'start',
    alignOffset,
    collisionBoundary,
    collisionPadding,
    sticky,
    arrowPadding,
    disableAnchorTracking,
    collisionAvoidance,
    ref = $bindable(null),
    ...rest
  }: MentionInputPositionerProps = $props()
  const uid = $props.id()
  const direction = useDirection()
  const part = usePopupPositioner(
    'combobox',
    uid,
    () => ({
      anchor,
      positionMethod,
      side,
      sideOffset,
      align,
      alignOffset,
      collisionBoundary,
      collisionPadding,
      sticky,
      arrowPadding,
      disableAnchorTracking,
      collisionAvoidance,
    }),
    () => ({ dir: direction.value, ...rest }),
    { ref: (node) => (ref = node as typeof ref) },
  )
</script>

<Part {part} tag="div" />
