import type { FieldRootState, ChangeEventDetails, TextareaAutosizeActions } from '@hamur/ui-core'
import { textareaAutosizePrimitive, textareaAutosizeTags } from '@hamur/ui-dom/textarea-autosize'
import { createParts } from '../primitive'
import { textareaAutosize } from './capability'

export type { TextareaAutosizeActions }
export type TextareaAutosizeState = FieldRootState
export type TextareaAutosizeChangeEventDetails = ChangeEventDetails

/**
 * A native textarea that grows with its text between `minRows` and `maxRows` and works with
 * Field. Renders a `<textarea>` element.
 */
export const TextareaAutosize = createParts(
  textareaAutosizePrimitive,
  textareaAutosizeTags,
  textareaAutosize,
).Root
