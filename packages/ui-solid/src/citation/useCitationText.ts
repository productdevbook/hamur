import { createMemo } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getCitationText } from '@hamur/ui-dom/citation'
import { useSelect } from '../internals/primitive'

type Read = (state: any, options: any) => unknown

export const sourcesOf: Read = (_, options) => options.sources
export const referencesOf: Read = (_, options) => options.references
export const labelsOf: Read = (_, options) => options.labels
export const markersOf: Read = (state) => state.markers
export const pagedOf: Read = (state) => state.paged
export const payloadOf: Read = (state) => state.payload
export const activeTriggerOf: Read = (state) => state.activeTrigger

/** A part's default text, read again when what `reads` select changes. */
export function useCitationText(
  instance: AnyInstance,
  part: Parameters<typeof getCitationText>[0],
  reads: readonly Read[],
  props: () => object = () => ({}),
): Accessor<string> {
  const values = reads.map((read) => useSelect(instance, read))
  return createMemo(() => {
    for (const value of values) value()
    return getCitationText(part, instance.state, instance.options, props())
  })
}
