import { OTPFieldInput, OTPFieldRoot } from '../../../../src/otp-field'
import type { PartDef } from '../../renderer'
import { Separator } from '../separator'

export const OTPField = {
  Root: {
    kind: 'part',
    directive: OTPFieldRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueComplete: ['valueComplete', (event) => [event.value, event.details]],
      onValueInvalid: ['valueInvalid', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Separator,
  Input: { kind: 'part', directive: OTPFieldInput, tag: 'input', outputs: {} } satisfies PartDef,
}
