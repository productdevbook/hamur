import {
  PasswordInputIndicator,
  PasswordInputInput,
  PasswordInputRoot,
  PasswordInputToggle,
} from '../../../../src/password-input'
import type { PartDef } from '../../renderer'

export const PasswordInput = {
  Root: {
    kind: 'part',
    directive: PasswordInputRoot,
    tag: 'div',
    outputs: {
      onVisibleChange: ['visibleChange', (event) => [event.visible, event.details]],
    },
  } satisfies PartDef,
  Input: {
    kind: 'part',
    directive: PasswordInputInput,
    tag: 'input',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Toggle: {
    kind: 'part',
    directive: PasswordInputToggle,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: PasswordInputIndicator,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
