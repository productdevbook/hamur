import { TextareaAutosize as TextareaAutosizeDirective } from '../../../../src/textarea-autosize'
import type { PartDef } from '../../renderer'

export const TextareaAutosize = {
  kind: 'part',
  directive: TextareaAutosizeDirective,
  tag: 'textarea',
  outputs: {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onHeightChange: ['heightChange', (height) => [height]],
  },
} satisfies PartDef
