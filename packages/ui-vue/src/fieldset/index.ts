import { fieldsetPrimitive, fieldsetTags } from '@hamur/ui-core/fieldset'
import { fieldsetRoot } from '../field-parts'
import { createBareParts } from '../primitive'

const parts = createBareParts(fieldsetPrimitive, fieldsetTags, fieldsetRoot)

/** Groups a shared legend with related controls. Renders a `<fieldset>` element. */
const FieldsetRoot = parts.Root

/** An accessible label that is automatically associated with the fieldset. Renders a `<div>` element. */
const FieldsetLegend = parts.Legend

export const Fieldset = { Root: FieldsetRoot, Legend: FieldsetLegend }
