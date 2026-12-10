import type { FormSubmitEventDetails } from '@hamur/ui-core'
import { Form, FormRoot } from './parts'
import { enableActions } from '@hamur/ui-core/action'

enableActions()

export { Form, FormRoot }
export type { FormRootState } from './parts'

export interface FormActions {
  validate(fieldName?: string): void
}

export interface FormSubmitEvent {
  values: Record<string, unknown>
  details: FormSubmitEventDetails
}
