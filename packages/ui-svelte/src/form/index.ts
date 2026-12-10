import { enableActions } from '@hamur/ui-core/action'

enableActions()

export { Root as Form } from './parts/index.parts'
export type { FormActions, FormProps, FormErrors, FormSubmitEventDetails } from './types'
