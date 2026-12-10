import type { Primitive } from '../../../packages/ui-core/src/primitive/index'

/**
 * The slots a primitive renders as parts, in order: those with a tag, never the capability slots
 * (`hiddenInput`'s inputs, which a renderer renders after the control) or `fieldControl`'s
 * `fieldLabel` and `fieldDescription` (id registrations that render nothing).
 */
export function partSlots(primitive: Primitive, tags: Record<string, string>) {
  const capability = primitive.capabilities as Record<string, { slots?: readonly string[] }>
  const skipped = new Set<string>(capability.hiddenInput?.slots ?? [])
  if (capability.fieldControl) {
    skipped.add('fieldLabel')
    skipped.add('fieldDescription')
  }
  return Object.keys(tags).filter((slot) => !skipped.has(slot))
}
