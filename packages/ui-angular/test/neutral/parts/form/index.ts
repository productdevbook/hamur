import { FormRoot } from '../../../../src/form'
import type { PartDef } from '../../renderer'

export const Form = {
  kind: 'part',
  directive: FormRoot,
  tag: 'form',
  outputs: { onFormSubmit: ['formSubmit', (event) => [event.values, event.details]] },
  onlyGiven: ['onFormSubmit'],
} satisfies PartDef
