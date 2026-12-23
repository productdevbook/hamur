import { createComponent, merge, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { tooltipProviderPrimitive } from '@hamur/ui-dom/tooltip'
import { getTruncatedTextRuns, truncatedTextPrimitive } from '@hamur/ui-dom/truncated-text'
import type { TruncatedTextOptions, TruncatedTextRun } from '@hamur/ui-dom/truncated-text'
import { instanceContext, useRootInstance, useSelect } from '../internals/primitive'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './TruncatedTextRoot'

export interface TruncatedTextTextState {
  /** Whether the text is cut. */
  truncated: boolean
  /** Whether the tooltip is open. */
  open: boolean
}

export interface TruncatedTextTextProps extends PartProps<TruncatedTextTextState> {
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
  [attribute: string]: any
}

const layoutOf = (_: unknown, options: TruncatedTextOptions) =>
  `${options.truncate}:${options.endLength}`

function textOf(node: unknown): string | undefined {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (typeof node === 'function' && !node.length) return textOf(node())
  if (!Array.isArray(node) || !node.length) return undefined
  const runs = node.map(textOf)
  return runs.includes(undefined) ? undefined : runs.join('')
}

const renderRun = (run: TruncatedTextRun): JSX.Element => (
  <span style={run.style} aria-hidden={run.hidden ? 'true' : undefined}>
    {typeof run.content === 'string' ? run.content : run.content.map(renderRun)}
  </span>
)

/**
 * The text that is cut, and the element the tooltip is anchored to. Use `render` for a link, a
 * button or a heading.
 * Renders a `<span>` element.
 */
export function TruncatedTextText(props: TruncatedTextTextProps): JSX.Element {
  const instance = useRootInstance(truncatedTextPrimitive, 'TruncatedText')
  const provider = useContext(instanceContext(tooltipProviderPrimitive))
  const layout = useSelect(instance, layoutOf)
  const text = () =>
    props.text ?? (layout().startsWith('middle') ? textOf(props.children) : undefined)
  const content = (state: unknown) => {
    layout()
    const runs = getTruncatedTextRuns(instance.options as TruncatedTextOptions, { text: text() })
    if (runs) return runs.map(renderRun)
    const own = props.children as unknown
    return ((typeof own === 'function' && own.length ? own(state) : own) ??
      props.text) as JSX.Element
  }
  return createComponent(
    parts.Text,
    merge(props, {
      get text() {
        return text()
      },
      provider,
      children: content,
    }) as never,
  )
}
