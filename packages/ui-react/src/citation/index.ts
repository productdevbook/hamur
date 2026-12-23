export * as Citation from './index.parts'

export type * from './root/CitationRoot'
export type * from './marker/CitationMarker'
export type * from './popup/CitationPopupParts'
export type * from './list/CitationList'

export type {
  CitationLabels,
  CitationNavigateDetails,
  CitationReference,
  CitationReferences,
  CitationSource,
} from '@hamur/ui-core'
export type { CitationRootChangeEventDetails as CitationChangeEventDetails } from './root/CitationRoot'
