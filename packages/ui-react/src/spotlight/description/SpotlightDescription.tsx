'use client'
import type * as React from 'react'
import { spotlightPrimitive, spotlightTags } from '@hamur/ui-dom/spotlight'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

/**
 * A paragraph with additional information about the spotlight.
 * Renders a `<p>` element.
 */
export const SpotlightDescription = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')
  .Description as unknown as React.ForwardRefExoticComponent<
  Omit<SpotlightDescription.Props, 'ref'> & React.RefAttributes<HTMLParagraphElement>
>

export interface SpotlightDescriptionProps extends BaseUIComponentProps<
  'p',
  SpotlightDescriptionState
> {}

export interface SpotlightDescriptionState {}

export namespace SpotlightDescription {
  export type Props = SpotlightDescriptionProps
  export type State = SpotlightDescriptionState
}
