import { createComponent, createMemo, createUniqueId, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { citationPrimitive, getCitationTriggerTag } from '@hamur/ui-dom/citation'
import type { PartProps } from '../internals/primitive-popup'
import { useRootInstance, useSelect } from '../internals/primitive'
import { parts } from './CitationRoot'
import { sourcesOf, useCitationText } from './useCitationText'

export interface CitationTriggerState {
  /** Whether the marker is disabled. */
  disabled: boolean
  /** Whether the popup is open and was opened by this marker. */
  open: boolean
  /** The number of sources the marker cites. */
  count: number
  /** Whether no source of the Root has the marker's ids. */
  unresolved: boolean
}

export interface CitationTriggerProps extends PartProps<CitationTriggerState> {
  /** The id of the source it cites, or a list of ids. */
  sources: string | readonly string[]
  /** Which of the markers with this first number it is, from 1. */
  occurrence?: number | undefined
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** Whether the popup also opens when a mouse rests on the marker. @default true */
  openOnHover?: boolean | undefined
  /** How long to wait before the popup may be opened on hover, in milliseconds. @default 300 */
  delay?: number | undefined
  /** How long to wait before closing a popup opened on hover, in milliseconds. @default 100 */
  closeDelay?: number | undefined
  /** The id of the marker, also the `triggerId` of a controlled popup. */
  id?: string | undefined
  [attribute: string]: any
}

/**
 * A marker in the text that opens the popup with its sources. Its text is their numbers unless it
 * has children.
 * Renders a `<button>` element, or a `<span>` while none of its sources is known.
 */
export function CitationTrigger(props: CitationTriggerProps): JSX.Element {
  const instance = useRootInstance(citationPrimitive, 'Citation')
  const sources = useSelect(instance, sourcesOf)
  const button = createMemo(() => {
    sources()
    return getCitationTriggerTag(instance.options, { sources: props.sources }) === 'button'
  })
  const text = useCitationText(instance, 'trigger', [sourcesOf], () => ({ sources: props.sources }))
  const children = createMemo(() => props.children)
  const own = merge(omit(props, 'children'), {
    get children() {
      return children() ?? text()
    },
  })
  const unresolved = merge(own, {
    get render() {
      return props.render ?? ((attributes: object) => <span {...attributes} />)
    },
  })
  return createMemo(() => {
    const isButton = button()
    return untrack(() => createComponent(parts.Trigger, (isButton ? own : unresolved) as never))
  }) as unknown as JSX.Element
}

export interface CitationNoteRefState {
  /** Whether the marker was last navigated from or to. */
  active: boolean
  /** Whether no source of the Root has the marker's id. */
  unresolved: boolean
}

export interface CitationNoteRefProps extends PartProps<CitationNoteRefState> {
  /** The id of the source or note it refers to. */
  source: string
  /** Which of the markers with this first number it is, from 1. */
  occurrence?: number | undefined
  [attribute: string]: any
}

/**
 * A footnote marker: a link to the entry of its source in the list, which works without script.
 * Its text is the number unless it has children.
 * Renders an `<a>` element.
 */
export function CitationNoteRef(props: CitationNoteRefProps): JSX.Element {
  const instance = useRootInstance(citationPrimitive, 'Citation')
  const generated = `base-ui-${createUniqueId()}`
  const text = useCitationText(instance, 'noteRef', [sourcesOf], () => ({ source: props.source }))
  const children = createMemo(() => props.children)
  return createComponent(
    parts.NoteRef,
    merge(omit(props, 'children'), {
      get key() {
        return props.id ?? generated
      },
      get children() {
        return children() ?? text()
      },
    }) as never,
  )
}
