import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopconfirmRoot'

export interface PopconfirmLabelProps extends PartProps<Record<string, never>> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * A heading that labels the popconfirm.
 * Renders an `<h2>` element.
 */
export function PopconfirmTitle(props: PopconfirmLabelProps): JSX.Element {
  return createComponent(parts.Title, props as never)
}

/**
 * A paragraph that describes what the confirmed action does.
 * Renders a `<p>` element.
 */
export function PopconfirmDescription(props: PopconfirmLabelProps): JSX.Element {
  return createComponent(parts.Description, props as never)
}

export type PopconfirmTitleProps = PopconfirmLabelProps
export type PopconfirmDescriptionProps = PopconfirmLabelProps
