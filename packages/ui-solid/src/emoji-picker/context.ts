import { emojiPickerPrimitive } from '@hamur/ui-dom/emoji-picker'
import { useRootInstance } from '../internals/primitive'

/** The instance of the enclosing EmojiPicker.Root. */
export const useEmojiPickerInstance = () => useRootInstance(emojiPickerPrimitive, 'EmojiPicker')
