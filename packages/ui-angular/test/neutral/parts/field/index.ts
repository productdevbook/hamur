import {
  FieldControl,
  FieldDescription,
  FieldError,
  FieldItem,
  FieldLabel,
  FieldRoot,
  FieldValidity,
} from '../../../../src/field'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const Field = {
  Root: part(FieldRoot, 'div'),
  Item: part(FieldItem, 'div'),
  Label: part(FieldLabel, 'label'),
  Description: part(FieldDescription, 'p'),
  Error: part(FieldError, 'div'),
  Control: part(FieldControl, 'input', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  }),
  Validity: {
    kind: 'part',
    directive: FieldValidity,
    tag: 'ng-template',
    outputs: {},
    validity: true,
  } satisfies PartDef,
}
