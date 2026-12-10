import { createComponent, flush, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { makeEventPreventable } from '@hamur/ui-core/props'
import type { FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { FieldRootContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { invoke, usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useComboboxInstance, useComboboxPositionerInside } from './store'

export interface ComboboxInputState extends FieldRootState {
  open: boolean
  disabled: boolean
  readOnly: boolean
  popupSide: string | null
  listEmpty: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface ComboboxInputProps extends PartProps<ComboboxInputState> {
  id?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  [attribute: string]: any
}

const rootIdOf = (_: unknown, options: { id?: string }) => options.id
const textOf = (state: { inputText: string }) => state.inputText

/**
 * A text input to search for items in the list.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxInput(props: ComboboxInputProps): JSX.Element {
  const instance = useComboboxInstance()
  const insidePopup = useComboboxPositionerInside()
  const rootId = useSelect(instance, rootIdOf)
  const inputText = useSelect(instance, textOf)
  const labelable = useLabelableContext()
  const id = useBaseUiId(() => props.id ?? (insidePopup ? undefined : rootId()))
  const element = () =>
    usePart(
      instance,
      'input',
      merge(props, {
        get id() {
          return id()
        },
        insidePopup,
        get autocomplete() {
          return props.autocomplete ?? props.autoComplete
        },
        get autocapitalize() {
          return props.autocapitalize ?? props.autoCapitalize
        },
        get autocorrect() {
          return props.autocorrect ?? props.autoCorrect
        },
        get spellcheck() {
          return props.spellcheck ?? props.spellCheck
        },
        get fieldLabelId() {
          return labelable.labelId
        },
        // A typed value the app did not take (a controlled value it kept) is shown as it is again.
        onInput(event: Event) {
          invoke(props.onInput, event)
          const target = event.currentTarget as HTMLInputElement
          queueMicrotask(() => {
            flush()
            const text = untrack(inputText)
            if (target.value !== text) target.value = text
          })
        },
        // A `change` from a blur reads the input right after a reset: write what is pending first.
        onChange(event: Event) {
          flush()
          // The popup's input that left with the popup has no say in the value any more.
          if (!(event.target as Element).isConnected) {
            makeEventPreventable(event)
            ;(event as Event & { preventBaseUIHandler(): void }).preventBaseUIHandler()
          }
          invoke(props.onChange, event)
        },
      }) as UsePartProps,
      'input',
    )
  // The popup's own input is not the Field's control: a rendered Field control inside sees none.
  return insidePopup
    ? createComponent(FieldRootContext, {
        value: null,
        get children() {
          return element()
        },
      })
    : element()
}
