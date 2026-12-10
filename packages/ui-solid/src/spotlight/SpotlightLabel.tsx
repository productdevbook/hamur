import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './SpotlightRoot'

export interface SpotlightLabelProps extends PartProps<Record<string, never>> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * A title that labels the spotlight.
 * Renders an `<h2>` element.
 */
export function SpotlightTitle(props: SpotlightLabelProps): JSX.Element {
  return createComponent(parts.Title, props as never)
}

/**
 * A paragraph with additional information about the spotlight.
 * Renders a `<p>` element.
 */
export function SpotlightDescription(props: SpotlightLabelProps): JSX.Element {
  return createComponent(parts.Description, props as never)
}

export type SpotlightTitleProps = SpotlightLabelProps
export type SpotlightDescriptionProps = SpotlightLabelProps
