import { createEffect, createMemo, createRenderEffect, For, onCleanup, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { NOOP } from '@hamur/ui-utils/empty'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { handleHiddenInputInvalid } from '@hamur/ui-core'
import { getTreeHiddenInputs } from '@hamur/ui-dom/tree'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { useFieldsetContext } from '../fieldset/context'
import { useFieldContext, useFormContext, useLabelableContext } from './field'
import { useBaseUiId } from './ids'
import { getHiddenInputType } from './popups/valuePopup'
import { toSolidProps } from './props'
import { applyRefs } from './refs'

type Props = Record<string, any>

export interface TreeFormSource {
  /** The Root's props, which the Field control, the name and the hidden inputs read. */
  props: Props
  link: { write(input: GroupFieldInput): void; sync(input: GroupFieldInput): void }
  controller: { getFormValue(): unknown; syncForm(element: HTMLInputElement | null): void }
  value: () => unknown
  revision: () => number
  /** Where focus goes when the validation input is focused (a Form's first invalid control). */
  focus: () => void
}

/**
 * The Field side of a tree-shaped value (TreeSelect, Cascader): the Root is the Field's control
 * under `id`, its value is what the hidden inputs submit, and the hidden inputs render after the
 * Root's children. Returns the hidden inputs.
 */
export function useTreeForm(source: TreeFormSource): () => JSX.Element {
  const { props, link, controller } = source
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const { validation } = field
  const id = useBaseUiId(() => props.id)
  const input = {
    field,
    form,
    labelable,
    scope: undefined,
    get id() {
      return id()
    },
    get legendId() {
      return fieldset?.legendId
    },
  } as unknown as GroupFieldInput
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, id(), undefined),
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
      ] as const,
    write,
    { defer: true },
  )

  let element: HTMLInputElement | null = null
  const disabled = () => Boolean(field.disabled || props.disabled)
  const name = () => field.name ?? props.name
  const hidden = createMemo(() => {
    source.revision()
    return getTreeHiddenInputs({
      value: props.cascade && props.multiple ? controller.getFormValue() : source.value(),
      multiple: Boolean(props.multiple),
      name: name(),
      id: id(),
      required: Boolean(props.required),
      itemToStringValue: props.itemToStringValue,
    })
  })
  createEffect(
    () =>
      [
        id(),
        source.value(),
        source.revision(),
        props.disabled,
        props.name,
        props.form,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
      ] as const,
    () =>
      untrack(() => {
        link.sync(input)
        controller.syncForm(element)
      }),
  )
  onCleanup(() => controller.syncForm(null))

  const setHiddenInput = (next: HTMLInputElement | null) => {
    element = next
    validation.inputRef.current = next
    applyRefs(
      untrack(() => props.inputRef),
      next,
    )
  }
  const hiddenInputProps = createMemo(() =>
    toSolidProps({
      ...validation.getValidationProps(disabled(), { onFocus: source.focus }),
      ...hidden().input,
      form: props.form,
      type: getHiddenInputType(
        field.provided,
        name(),
        undefined,
        Boolean(props.required),
        props.inputRef,
      ),
      disabled: disabled(),
      readOnly: Boolean(props.readOnly),
      style: (name() ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }),
  )
  return () => [
    <input {...hiddenInputProps()} ref={setHiddenInput} onChange={NOOP} />,
    <For each={hidden().entries}>
      {(entry) => (
        <input
          type="hidden"
          form={props.form}
          name={entry.name}
          value={entry.value}
          disabled={disabled()}
        />
      )}
    </For>,
  ]
}
