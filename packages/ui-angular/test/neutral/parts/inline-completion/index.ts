import {
  InlineCompletionAccept,
  InlineCompletionGhost,
  InlineCompletionInput,
  InlineCompletionRoot,
} from '../../../../src/inline-completion'
import type { PartDef } from '../../renderer'

export const InlineCompletion = {
  Root: {
    kind: 'part',
    directive: InlineCompletionRoot,
    tag: 'div',
    outputs: {
      onSuggestionChange: ['suggestionChange', (event) => [event.suggestion, event.details]],
    },
  } satisfies PartDef,
  Input: {
    kind: 'part',
    directive: InlineCompletionInput,
    tag: 'textarea',
    outputs: { onValueChange: ['valueChange', (event) => [event.value, event.details]] },
  } satisfies PartDef,
  Ghost: {
    kind: 'part',
    directive: InlineCompletionGhost,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Accept: {
    kind: 'part',
    directive: InlineCompletionAccept,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
}
