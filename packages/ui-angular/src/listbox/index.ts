import type { ChangeEventDetails, REASONS } from '@hamur/ui-core'

export * from './parts'

export type ListboxChangeEventDetails = ChangeEventDetails<
  typeof REASONS.pointer | typeof REASONS.keyboard
>

export interface ListboxValueChangeEvent {
  value: any
  details: ListboxChangeEventDetails
}
