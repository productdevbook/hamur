import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { usePart } from './primitive'

/** Renders one slot as `tag`, for a part the renderer adds itself (a hidden input). */
export function SlotPart(props: {
  instance: AnyInstance
  slot: string
  tag: string
  ref?: unknown
}) {
  return usePart(props.instance, props.slot, { ref: props.ref as never }, props.tag)
}
