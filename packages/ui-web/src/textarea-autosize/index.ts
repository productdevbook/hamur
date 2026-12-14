import { textareaAutosizePrimitive, textareaAutosizeTags } from '@hamur/ui-dom/textarea-autosize'
import { defineControl } from '../internals/form'
import { autosizeTextarea } from '../internals/textarea'

const parts = defineControl(textareaAutosizePrimitive, textareaAutosizeTags, {
  parts: { root: autosizeTextarea },
})

/** A textarea growing between `min-rows` and `max-rows`: the element around your `<textarea>`. */
export const TextareaAutosize = parts.Root
