import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AvatarState, ImageLoadingStatus } from '@hamur/ui-core'
import { avatarPrimitive, avatarTags } from '@hamur/ui-dom/avatar'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

const parts = createParts(avatarPrimitive, { root: avatarTags.root })

/**
 * Displays a user's profile picture, initials, or fallback icon.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export function AvatarRoot(props: AvatarRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export type { ImageLoadingStatus }

export interface AvatarRootState extends AvatarState {}

export interface AvatarRootProps
  extends
    PartProps<AvatarRootState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace AvatarRoot {
  export type State = AvatarRootState
  export type Props = AvatarRootProps
}
