import { PromptInputInput, PromptInputRoot, PromptInputSubmit } from '../../../../src/prompt-input'
import type { PartDef } from '../../renderer'

export const PromptInput = {
  Root: {
    kind: 'part',
    directive: PromptInputRoot,
    tag: 'form',
    outputs: {},
  } satisfies PartDef,
  Input: {
    kind: 'part',
    directive: PromptInputInput,
    tag: 'textarea',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onHeightChange: ['heightChange', (height) => [height]],
    },
  } satisfies PartDef,
  Submit: {
    kind: 'part',
    directive: PromptInputSubmit,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
}
