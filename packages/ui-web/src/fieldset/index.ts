import { fieldsetPrimitive, fieldsetTags } from '@hamur/ui-core/fieldset'
import { defineParts } from '../internals/primitive'
import { fieldsetRoot } from '../internals/field'

const parts = defineParts(fieldsetPrimitive, fieldsetTags, { parts: { root: fieldsetRoot } })

/** Related controls and their legend: `<hamur-fieldset>` around your `<fieldset>`, and its legend. */
export const Fieldset = { Root: parts.Root, Legend: parts.Legend }
