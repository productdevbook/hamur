import { formPrimitive, formTags } from '@hamur/ui-core/form'
import { defineParts } from '../internals/primitive'
import { formRoot } from '../internals/field'

/** A form that validates its fields on submit: `<hamur-form>` around your `<form>`. */
export const Form = defineParts(formPrimitive, formTags, { parts: { root: formRoot } }).Root
