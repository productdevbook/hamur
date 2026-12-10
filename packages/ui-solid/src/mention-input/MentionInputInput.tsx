import { createMemo, flush, isHydrating, merge, untrack, useContext } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import { getMentionInputValue, mentionInputPrimitive } from '@hamur/ui-dom/mention-input'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { invoke, usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { MentionInputRootContextProvider } from './context'
import type { MentionInputRootState } from './MentionInputRoot'

const RESTORING = ['onInput', 'onCompositionEnd']

/**
 * The text field the mentions are typed in: the Combobox's input over the Mention Input's own
 * text. A change the app did not take leaves the text as it was, as React's controlled field.
 * Renders a `<textarea>` element.
 *
 * Documentation: [Base UI Mention Input](https://base-ui.com/react/components/mention-input)
 */
export function MentionInputInput(props: MentionInputInputProps): JSX.Element {
  const instance = useRootInstance(mentionInputPrimitive, 'MentionInput')
  const root = useContext(MentionInputRootContextProvider)
  const field = useFieldContext()
  const labelable = useLabelableContext()
  const rootId = useSelect(instance, (_, options) => options.id as string | undefined)
  const rootDisabled = useSelect(instance, (_, options) => Boolean(options.disabled))
  const id = useBaseUiId(() => props.id ?? rootId())
  const disabled = createMemo(() => Boolean(field.disabled || rootDisabled() || props.disabled))
  const restoring = Object.fromEntries(
    RESTORING.map((name) => [
      name,
      (event: Event) => {
        invoke((props as Record<string, unknown>)[name], event)
        const element = event.currentTarget as HTMLTextAreaElement | HTMLInputElement
        queueMicrotask(() => {
          flush()
          const text = getMentionInputValue(instance.state as never, instance.options as never)
          if (element.value !== text) element.value = text
        })
      },
    ]),
  )
  // A form's reset puts the text back to what the field started with; the server's textarea holds
  // it already, and writing it while hydrating would write it again after the first render.
  const initial =
    isServer || isHydrating()
      ? {}
      : {
          'prop:defaultValue': untrack(() =>
            getMentionInputValue(instance.state as never, instance.options as never),
          ),
        }
  const part = merge(props, restoring, initial, {
    get id() {
      return id()
    },
    get disabled() {
      return disabled()
    },
    get fieldLabelId() {
      return labelable.labelId
    },
    // Solid removes a `false` attribute, and `spellcheck` is an enumerated one.
    get spellcheck() {
      const value = props.spellcheck ?? props.spellCheck
      return value == null ? undefined : String(value)
    },
    get ref() {
      return [props.ref, root?.inputRef]
    },
  })
  return usePart(instance, 'input', part as UsePartProps, 'textarea')
}

export interface MentionInputInputState extends FieldRootState, MentionInputRootState {
  /** Indicates which side the popup is positioned relative to its anchor. */
  popupSide: 'top' | 'bottom' | 'left' | 'right' | 'inline-start' | 'inline-end' | null
  /** Present when the filtered list is empty. */
  listEmpty: boolean
}

export interface MentionInputInputProps extends PartProps<MentionInputInputState> {
  id?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  [attribute: string]: any
}

export namespace MentionInputInput {
  export type State = MentionInputInputState
  export type Props = MentionInputInputProps
}
