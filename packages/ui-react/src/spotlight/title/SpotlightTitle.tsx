'use client'
import type * as React from 'react'
import { spotlightPrimitive, spotlightTags } from '@hamur/ui-dom/spotlight'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A heading that labels the spotlight.
 * Renders an `<h2>` element.
 */
export const SpotlightTitle = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')
  .Title as unknown as React.ForwardRefExoticComponent<
  Omit<SpotlightTitle.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
>

export interface SpotlightTitleProps extends BaseUIComponentProps<'h2', SpotlightTitleState> {}

export interface SpotlightTitleState {}

export namespace SpotlightTitle {
  export type Props = SpotlightTitleProps
  export type State = SpotlightTitleState
}
