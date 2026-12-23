'use client'
import * as React from 'react'
import { citationTags, getCitationText, getCitationTriggerTag } from '@hamur/ui-dom/citation'
import { usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { CitationContext, parts } from '../root/CitationRoot'

const Trigger = parts.Trigger

/**
 * A marker in the text that opens the popup with its sources. Its text is their numbers unless
 * it has children.
 * Renders a `<button>` element, or a `<span>` while none of its sources is known.
 */
export function CitationTrigger(componentProps: CitationTrigger.Props): React.JSX.Element {
  const props = componentProps as CitationTrigger.Props & { ref?: React.Ref<HTMLElement> }
  const { sources, render, children } = props
  const instance = useRootInstance(CitationContext, 'Citation')
  const tag = useSelect(instance, (_, options) => getCitationTriggerTag(options, { sources }))
  const text = useSelect(instance, (state, options) =>
    getCitationText('trigger', state, options, { sources }),
  )
  return (
    <Trigger {...props} render={render ?? (tag === 'span' ? <span /> : undefined)}>
      {children ?? text}
    </Trigger>
  )
}

/**
 * A footnote marker: a link to the entry of its source in the list, which works without script.
 * Its text is the number unless it has children.
 * Renders an `<a>` element.
 */
export function CitationNoteRef(componentProps: CitationNoteRef.Props): React.ReactElement | null {
  const props = componentProps as CitationNoteRef.Props & UsePartProps
  const instance = useRootInstance(CitationContext, 'Citation')
  const key = `base-ui-${React.useId()}`
  const { source } = componentProps
  const text = useSelect(instance, (state, options) =>
    getCitationText('noteRef', state, options, { source }),
  )
  const own = { ...props, partKey: props.id ?? key, children: componentProps.children ?? text }
  return usePart(instance, 'noteRef', own, citationTags.noteRef)
}

export interface CitationTriggerState {
  /**
   * Whether the marker is disabled.
   */
  disabled: boolean
  /**
   * Whether the popup is open and was opened by this marker.
   */
  open: boolean
  /**
   * The number of sources the marker cites.
   */
  count: number
  /**
   * Whether no source of the Root has the marker's ids.
   */
  unresolved: boolean
}

export interface CitationTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CitationTriggerState> {
  /**
   * The id of the source it cites, or a list of ids.
   */
  sources: string | readonly string[]
  /**
   * Which of the markers with this first number it is, from 1, when `references` cites a source
   * more than once. It gives the marker the id its back link names before the page's script runs.
   */
  occurrence?: number | undefined
  /**
   * Whether the popup also opens when a mouse rests on the marker.
   * @default true
   */
  openOnHover?: boolean | undefined
  /**
   * How long to wait before the popup may be opened on hover. Specified in milliseconds.
   *
   * Requires the `openOnHover` prop.
   * @default 300
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the popup that was opened on hover.
   * Specified in milliseconds.
   *
   * Requires the `openOnHover` prop.
   * @default 100
   */
  closeDelay?: number | undefined
  /**
   * ID of the marker. In addition to being forwarded to the rendered element, it is also used to
   * specify the active trigger for the popup in controlled mode (with the CitationRoot `triggerId` prop).
   */
  id?: string | undefined
}

export interface CitationNoteRefState {
  /**
   * Whether the marker was last navigated from or to.
   */
  active: boolean
  /**
   * Whether no source of the Root has the marker's id.
   */
  unresolved: boolean
}

export interface CitationNoteRefProps extends BaseUIComponentProps<'a', CitationNoteRefState> {
  /**
   * The id of the source or note it refers to.
   */
  source: string
  /**
   * Which of the markers with this first number it is, from 1, when `references` cites a source
   * more than once. It gives the marker the id its back link names before the page's script runs.
   */
  occurrence?: number | undefined
}

export namespace CitationTrigger {
  export type State = CitationTriggerState
  export type Props = CitationTriggerProps
}

export namespace CitationNoteRef {
  export type State = CitationNoteRefState
  export type Props = CitationNoteRefProps
}
