import { fieldPrimitive, fieldTags } from '@hamur/ui-dom/field'
import { defineParts } from '../internals/primitive'
import {
  fieldDescription,
  fieldError,
  fieldItem,
  fieldLabel,
  fieldRoot,
  validationRoot,
} from '../internals/field'
import { Input } from '../input'

const parts = defineParts(fieldPrimitive, fieldTags, {
  parts: {
    root: fieldRoot,
    item: fieldItem,
    label: fieldLabel,
    description: fieldDescription,
    error: fieldError,
  },
})

/** A form control's label, description and error: `<hamur-field>` and its parts. */
export const Field = {
  Root: validationRoot(parts.Root),
  Item: parts.Item,
  Label: parts.Label,
  Description: parts.Description,
  Error: parts.Error,
  Control: Input,
}
