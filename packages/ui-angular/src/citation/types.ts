import type { CitationLabels, CitationNavigateDetails, CitationSource } from '@hamur/ui-core'
import type { PopoverRuntime } from '@hamur/ui-dom/popups/popoverRuntime'

export type { CitationLabels, CitationNavigateDetails, CitationSource }

export interface CitationChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface CitationOpenChangeEvent {
  open: boolean
  details: CitationChangeEventDetails
}

export type CitationStore = PopoverRuntime['store']
