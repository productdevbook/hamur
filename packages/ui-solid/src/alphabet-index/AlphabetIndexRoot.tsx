import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { alphabetIndexPrimitive, alphabetIndexTags } from '@hamur/ui-dom/alphabet-index'
import type {
  AlphabetIndexActions,
  AlphabetIndexChangeDetails,
  AlphabetIndexChangeReason,
} from '@hamur/ui-dom/alphabet-index'
import type { AlphabetIndexLabels } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const alphabetIndexParts = createParts(alphabetIndexPrimitive, alphabetIndexTags)

export type { AlphabetIndexLabels }
export type AlphabetIndexRootActions = AlphabetIndexActions
export type AlphabetIndexRootValueChangeEventReason = AlphabetIndexChangeReason
export type AlphabetIndexRootValueChangeEventDetails = AlphabetIndexChangeDetails

/**
 * Groups the Sections of a list and the strip of letters beside it, and follows the scroll. A grouped
 * `Virtualizer` inside it, its group keys the letters, takes the place of the Sections.
 * Renders a `<div>` element.
 */
export function AlphabetIndexRoot(props: AlphabetIndexRootProps): JSX.Element {
  return createComponent(alphabetIndexParts.Root, props as never)
}

export interface AlphabetIndexRootState {
  /**
   * The value of the active Section.
   */
  value: string | null
  /**
   * Whether a pointer is down on the List.
   */
  scrubbing: boolean
}

export interface AlphabetIndexRootProps
  extends
    PartProps<AlphabetIndexRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The value of the active Section, or `null` for none. It marks the Item and the Section, and never
   * scrolls. The server marks the default one.
   */
  value?: string | null | undefined
  /**
   * The value of the Section that is active at first, when the component is uncontrolled.
   * @default null
   */
  defaultValue?: string | null | undefined
  /**
   * Event handler called when the active Section changes.
   */
  onValueChange?:
    | ((value: string | null, eventDetails: AlphabetIndexRootValueChangeEventDetails) => void)
    | undefined
  /**
   * A ref to imperative actions: `scrollToSection(value)`.
   */
  actionsRef?: { current: AlphabetIndexRootActions | null } | undefined
  /**
   * The texts of the index: `list`, the name of the List when it has no `aria-label` or
   * `aria-labelledby` ("Alphabetical index").
   */
  labels?: Partial<AlphabetIndexLabels> | undefined
}

export namespace AlphabetIndexRoot {
  export type State = AlphabetIndexRootState
  export type Props = AlphabetIndexRootProps
}
