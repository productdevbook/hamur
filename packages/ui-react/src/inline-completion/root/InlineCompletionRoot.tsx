'use client'
import * as React from 'react'
import { inlineCompletionPrimitive, inlineCompletionTags } from '@hamur/ui-dom/inline-completion'
import type { InlineCompletionActions } from '@hamur/ui-dom/inline-completion'
import type {
  InlineCompletionAcceptEventDetails,
  InlineCompletionDismissEventDetails,
  InlineCompletionLabels,
  InlineCompletionRequest,
  InlineCompletionSuggestionAction,
  InlineCompletionUnit,
} from '@hamur/ui-core'
import type { AnyInstance, ChangeDetailsOf, PrimitiveOptions } from '@hamur/ui-core/primitive/index'
import { CompletionRootContext } from '../../internals/completion-root'
import { createParts, usePart } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

/** The status region as the Root's last child. */
const inlineCompletionRoot: RootCapability = (instance, _options, props) => ({
  props: {
    ...props,
    children: (
      <CompletionRootContext.Provider value={instance}>
        {props.children as React.ReactNode}
        <Status instance={instance} />
      </CompletionRootContext.Provider>
    ),
  },
})

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'span')
}

const parts = createParts(inlineCompletionPrimitive, inlineCompletionTags, inlineCompletionRoot)

/**
 * Offers a continuation of the text in the field inside it: an `InlineCompletion.Input` or a
 * `PromptInput.Input`.
 * Renders a `<div>` element.
 */
export const InlineCompletionRoot = parts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<InlineCompletionRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

const Ghost = parts.Ghost as unknown as React.FC<Record<string, unknown>>

/**
 * The suggestion, drawn after the caret in the text style of the field and hidden from assistive
 * technology. Give it a color. The component writes its content, so it takes no children.
 * Renders a `<div>` element.
 */
export const InlineCompletionGhost = function InlineCompletionGhost(
  props: InlineCompletionGhost.Props,
) {
  const { children: _children, ...rest } = props as InlineCompletionGhost.Props & {
    children?: unknown
  }
  return <Ghost {...rest} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<InlineCompletionGhost.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

/**
 * Accepts the whole suggestion, for a touch screen. Hidden without a suggestion and left out of
 * the tab order.
 * Renders a `<button>` element.
 */
export const InlineCompletionAccept = parts.Accept as unknown as React.ForwardRefExoticComponent<
  Omit<InlineCompletionAccept.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface InlineCompletionRootState {
  /**
   * Whether a suggestion is shown.
   */
  suggestion: boolean
  /**
   * Whether `suggestionAction` runs.
   */
  pending: boolean
  /**
   * Whether suggestions are off.
   */
  disabled: boolean
}

export interface InlineCompletionRootProps extends BaseUIComponentProps<
  'div',
  InlineCompletionRootState
> {
  /**
   * The text offered after the caret, to stream it or to ask for it on your own schedule. It is
   * shown only while the caret is at the end of the focused field and no input method composes.
   */
  suggestion?: string | undefined
  /**
   * The text offered when the component is initially rendered.
   */
  defaultSuggestion?: string | undefined
  /**
   * Event handler called when the suggestion changes.
   */
  onSuggestionChange?:
    | ((
        suggestion: string,
        eventDetails: InlineCompletionRoot.SuggestionChangeEventDetails,
      ) => void)
    | undefined
  /**
   * A function that returns the text to offer after `request.value`, or a promise of it. It runs
   * once typing has paused for `delay`, with a `signal` that is aborted when the text or the caret
   * changes. A failure shows nothing.
   */
  suggestionAction?: InlineCompletionSuggestionAction | undefined
  /**
   * How long typing pauses before a suggestion is asked for, in milliseconds.
   * @default 300
   */
  delay?: number | undefined
  /**
   * The length of the text from which a suggestion is asked for.
   * @default 1
   */
  minLength?: number | undefined
  /**
   * How long a suggestion stands before screen readers hear it, in milliseconds.
   * @default 1000
   */
  announceDelay?: number | undefined
  /**
   * Whether suggestions are off. The field keeps working.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Callback fired before accepted text is inserted. Call `eventDetails.cancel()` to insert
   * nothing.
   */
  onAccept?:
    | ((text: string, eventDetails: InlineCompletionRoot.AcceptEventDetails) => void)
    | undefined
  /**
   * Callback fired when the suggestion is dismissed with Escape or `actionsRef.current.dismiss()`.
   */
  onDismiss?: ((eventDetails: InlineCompletionRoot.DismissEventDetails) => void) | undefined
  /**
   * The texts the component adds, in English by default. An empty one is left out.
   */
  labels?: Partial<InlineCompletionLabels> | undefined
  /**
   * A ref to imperative actions: `accept(unit)`, `dismiss()` and `request()`.
   */
  actionsRef?: React.RefObject<InlineCompletionActions | null> | undefined
}

export type InlineCompletionRootSuggestionChangeEventDetails = ChangeDetailsOf<
  PrimitiveOptions<typeof inlineCompletionPrimitive>['suggestion']
>
export type InlineCompletionRootSuggestionChangeEventReason =
  InlineCompletionRootSuggestionChangeEventDetails['reason']
export type InlineCompletionRootAcceptEventDetails = InlineCompletionAcceptEventDetails
export type InlineCompletionRootAcceptEventReason = InlineCompletionAcceptEventDetails['reason']
export type InlineCompletionRootDismissEventDetails = InlineCompletionDismissEventDetails
export type InlineCompletionRootDismissEventReason = InlineCompletionDismissEventDetails['reason']
export type InlineCompletionRootActions = InlineCompletionActions

export namespace InlineCompletionRoot {
  export type State = InlineCompletionRootState
  export type Props = InlineCompletionRootProps
  export type Labels = InlineCompletionLabels
  export type Actions = InlineCompletionRootActions
  export type Request = InlineCompletionRequest
  export type Unit = InlineCompletionUnit
  export type SuggestionChangeEventReason = InlineCompletionRootSuggestionChangeEventReason
  export type SuggestionChangeEventDetails = InlineCompletionRootSuggestionChangeEventDetails
  export type AcceptEventReason = InlineCompletionRootAcceptEventReason
  export type AcceptEventDetails = InlineCompletionRootAcceptEventDetails
  export type DismissEventReason = InlineCompletionRootDismissEventReason
  export type DismissEventDetails = InlineCompletionRootDismissEventDetails
}

export interface InlineCompletionGhostState {
  /**
   * Whether a suggestion is shown.
   */
  suggestion: boolean
}

export interface InlineCompletionGhostProps extends Omit<
  BaseUIComponentProps<'div', InlineCompletionGhostState>,
  'children'
> {}

export namespace InlineCompletionGhost {
  export type State = InlineCompletionGhostState
  export type Props = InlineCompletionGhostProps
}

export interface InlineCompletionAcceptState {
  /**
   * Whether a suggestion is shown.
   */
  suggestion: boolean
}

export interface InlineCompletionAcceptProps extends BaseUIComponentProps<
  'button',
  InlineCompletionAcceptState
> {}

export namespace InlineCompletionAccept {
  export type State = InlineCompletionAcceptState
  export type Props = InlineCompletionAcceptProps
}
