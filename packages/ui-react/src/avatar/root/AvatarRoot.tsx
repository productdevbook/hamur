'use client'
import type * as React from 'react'
import type { AvatarState, ImageLoadingStatus } from '@hamur/ui-core'
import { avatarPrimitive, avatarTags } from '@hamur/ui-dom/avatar'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

/**
 * Displays a user's profile picture, initials, or fallback icon.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export const AvatarRoot = createParts(avatarPrimitive, { root: avatarTags.root })
  .Root as unknown as (
  props: AvatarRoot.Props & React.RefAttributes<HTMLSpanElement>,
) => React.JSX.Element

export type { ImageLoadingStatus }

export interface AvatarRootState extends AvatarState {}

export interface AvatarRootProps extends BaseUIComponentProps<'span', AvatarRootState> {}

export namespace AvatarRoot {
  export type State = AvatarRootState
  export type Props = AvatarRootProps
}
