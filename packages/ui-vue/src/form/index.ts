import { formPrimitive, formTags } from '@hamur/ui-core/form'
import { formRoot } from '../field-parts'
import { createBareParts } from '../primitive'
import { enableActions } from '@hamur/ui-core/action'

enableActions()

const parts = createBareParts(formPrimitive, formTags, formRoot)

/** A native form element with consolidated error handling. Renders a `<form>` element. */
export const Form = parts.Root
