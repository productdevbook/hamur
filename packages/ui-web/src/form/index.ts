import { formPrimitive, formTags } from '@hamur/ui-core/form'
import { defineParts } from '../internals/primitive'
import { formRoot, validationRoot } from '../internals/field'
import { enableActions } from '@hamur/ui-core/action'

enableActions()

/** A form that validates its fields on submit: `<hamur-form>` around your `<form>`. */
export const Form = validationRoot(
  defineParts(formPrimitive, formTags, { parts: { root: formRoot } }).Root,
)
