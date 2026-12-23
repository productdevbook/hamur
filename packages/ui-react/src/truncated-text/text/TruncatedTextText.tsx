'use client'
import * as React from 'react'
import { parseStyleObject } from '@hamur/ui-core/props'
import { tooltipProviderPrimitive } from '@hamur/ui-dom/tooltip'
import { getTruncatedTextRuns } from '@hamur/ui-dom/truncated-text'
import type { TruncatedTextOptions, TruncatedTextRun } from '@hamur/ui-dom/truncated-text'
import { instanceContext, useSelect } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'
import { parts, useTruncatedTextInstance } from '../parts'

const layoutOf = (_: unknown, options: TruncatedTextOptions) =>
  `${options.truncate}:${options.endLength}`

function textOf(node: React.ReactNode): string | undefined {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (!Array.isArray(node) || !node.length) return undefined
  const runs = node.map(textOf)
  return runs.includes(undefined) ? undefined : runs.join('')
}

// A browser without `Intl.Segmenter` keeps the server's split.
const renderRun = ({ name, style, hidden, content }: TruncatedTextRun): React.ReactElement => (
  <span
    key={name}
    style={parseStyleObject(style)}
    aria-hidden={hidden || undefined}
    suppressHydrationWarning
  >
    {typeof content === 'string' ? content : content.map(renderRun)}
  </span>
)

/**
 * The text that is cut, and the element the tooltip is anchored to. Use `render` for a link, a
 * button or a heading.
 * Renders a `<span>` element.
 */
export const TruncatedTextText = function TruncatedTextText(componentProps: Record<string, any>) {
  const instance = useTruncatedTextInstance()
  const provider = React.useContext(instanceContext(tooltipProviderPrimitive))
  useSelect(instance, layoutOf)
  const { children, text = textOf(children) } = componentProps
  const runs = getTruncatedTextRuns(instance.options as TruncatedTextOptions, { text })
  return (parts.Text as (props: Record<string, any>) => React.ReactElement)({
    ...componentProps,
    text,
    provider,
    children: runs ? runs.map(renderRun) : (children ?? text),
  })
} as unknown as React.ForwardRefExoticComponent<
  Omit<TruncatedTextText.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface TruncatedTextTextState {
  /**
   * Whether the text is cut.
   */
  truncated: boolean
  /**
   * Whether the tooltip is open.
   */
  open: boolean
}

export interface TruncatedTextTextProps extends BaseUIComponentProps<
  'span',
  TruncatedTextTextState
> {
  /**
   * The whole string, where the component cannot read it from the children.
   */
  text?: string | undefined
  /**
   * How long to wait before opening the tooltip on hover. Specified in milliseconds.
   * @default 600
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the tooltip. Specified in milliseconds.
   * @default 0
   */
  closeDelay?: number | undefined
  /**
   * Whether the tooltip closes when the Text is clicked.
   * @default true
   */
  closeOnClick?: boolean | undefined
}

export namespace TruncatedTextText {
  export type State = TruncatedTextTextState
  export type Props = TruncatedTextTextProps
}
