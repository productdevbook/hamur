import { avatarPrimitive, avatarTags } from '@hamur/ui-dom/avatar'
import { defineParts } from '../internals/primitive'
import { avatarFallback, avatarImage } from '../internals/avatar'

const parts = defineParts(avatarPrimitive, avatarTags, {
  parts: { image: avatarImage, fallback: avatarFallback },
})

/** A user's picture, initials or icon: `<hamur-avatar>`, an image around your `<img>`, a fallback. */
export const Avatar = { Root: parts.Root, Image: parts.Image, Fallback: parts.Fallback }
