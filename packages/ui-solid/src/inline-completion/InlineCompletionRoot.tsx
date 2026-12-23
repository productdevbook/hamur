import { createComponent, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  InlineCompletionAcceptEventDetails,
  InlineCompletionDismissEventDetails,
  InlineCompletionLabels,
  InlineCompletionRequest,
  InlineCompletionSuggestionAction,
  InlineCompletionUnit,
} from '@hamur/ui-core'
import type { AnyInstance, ChangeDetailsOf, PrimitiveOptions } from '@hamur/ui-core/primitive/index'
import { inlineCompletionPrimitive, inlineCompletionTags } from '@hamur/ui-dom/inline-completion'
import type { InlineCompletionActions } from '@hamur/ui-dom/inline-completion'
import { CompletionRootContext } from '../internals/completion-root'
import type { PartProps } from '../internals/Element'
import { createParts, usePart } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'span')
}

/** The status region as the Root's last child. */
const capability: RootCapability = (instance, _options, props) => ({
  props: merge(props, {
    get children() {
      return (state: unknown) =>
        createComponent(CompletionRootContext, {
          value: instance,
          get children() {
            const children = props.children
            return [
              typeof children === 'function' && children.length
                ? (children as (state: unknown) => JSX.Element)(state)
                : (children as JSX.Element),
              createComponent(Status, { instance }),
            ] as unknown as JSX.Element
          },
        })
    },
  }),
})

const parts = createParts(inlineCompletionPrimitive, inlineCompletionTags, capability)

/**
 * Offers a continuation of the text in the field inside it: an `InlineCompletion.Input` or a
 * `PromptInput.Input`.
 * Renders a `<div>` element.
 */
export function InlineCompletionRoot(props: InlineCompletionRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

/**
 * The suggestion, drawn after the caret in the text style of the field and hidden from assistive
 * technology. Give it a color. The component writes its content, so it takes no children.
 * Renders a `<div>` element.
 */
export function InlineCompletionGhost(props: InlineCompletionGhostProps): JSX.Element {
  return createComponent(parts.Ghost, omit(props as Record<string, unknown>, 'children') as never)
}

/**
 * Accepts the whole suggestion, for a touch screen. Hidden without a suggestion and left out of
 * the tab order.
 * Renders a `<button>` element.
 */
export function InlineCompletionAccept(props: InlineCompletionAcceptProps): JSX.Element {
  return createComponent(parts.Accept, props as never)
}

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

export interface InlineCompletionRootProps
  extends
    PartProps<InlineCompletionRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The text offered after the caret, to stream it or to ask for it on your own schedule.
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
    | ((suggestion: string, eventDetails: InlineCompletionRootSuggestionChangeEventDetails) => void)
    | undefined
  /**
   * A function that returns the text to offer after `request.value`, or a promise of it, with a
   * `signal` that is aborted when the text or the caret changes. A failure shows nothing.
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
    | ((text: string, eventDetails: InlineCompletionRootAcceptEventDetails) => void)
    | undefined
  /**
   * Callback fired when the suggestion is dismissed with Escape or `actionsRef.current.dismiss()`.
   */
  onDismiss?: ((eventDetails: InlineCompletionRootDismissEventDetails) => void) | undefined
  /**
   * The texts the component adds, in English by default. An empty one is left out.
   */
  labels?: Partial<InlineCompletionLabels> | undefined
  /**
   * A ref to imperative actions: `accept(unit)`, `dismiss()` and `request()`.
   */
  actionsRef?: { current: InlineCompletionActions | null } | undefined
}

export type InlineCompletionRootSuggestionChangeEventDetails = ChangeDetailsOf<
  PrimitiveOptions<typeof inlineCompletionPrimitive>['suggestion']
>
export type InlineCompletionRootAcceptEventDetails = InlineCompletionAcceptEventDetails
export type InlineCompletionRootDismissEventDetails = InlineCompletionDismissEventDetails
export type InlineCompletionRootActions = InlineCompletionActions

export namespace InlineCompletionRoot {
  export type Props = InlineCompletionRootProps
  export type State = InlineCompletionRootState
  export type Labels = InlineCompletionLabels
  export type Actions = InlineCompletionRootActions
  export type Request = InlineCompletionRequest
  export type Unit = InlineCompletionUnit
  export type SuggestionChangeEventDetails = InlineCompletionRootSuggestionChangeEventDetails
  export type AcceptEventDetails = InlineCompletionRootAcceptEventDetails
  export type DismissEventDetails = InlineCompletionRootDismissEventDetails
}

export interface InlineCompletionGhostState {
  /**
   * Whether a suggestion is shown.
   */
  suggestion: boolean
}

export interface InlineCompletionGhostProps
  extends
    PartProps<InlineCompletionGhostState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace InlineCompletionGhost {
  export type Props = InlineCompletionGhostProps
  export type State = InlineCompletionGhostState
}

export type InlineCompletionAcceptState = InlineCompletionGhostState

export interface InlineCompletionAcceptProps
  extends
    PartProps<InlineCompletionAcceptState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace InlineCompletionAccept {
  export type Props = InlineCompletionAcceptProps
  export type State = InlineCompletionAcceptState
}
