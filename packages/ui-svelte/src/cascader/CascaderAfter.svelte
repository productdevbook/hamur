<script lang="ts">
  import { NOOP } from '@hamur/ui-utils/empty'
  import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
  import { handleHiddenInputInvalid, styleToString } from '@hamur/ui-core'
  import { cascaderValueOf } from '@hamur/ui-dom/cascader'
  import type { CascaderOptions, CascaderView } from '@hamur/ui-dom/cascader'
  import { getTreeHiddenInputs } from '@hamur/ui-dom/tree'
  import { useFieldContext } from '../internals/internals.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import { toSvelteProps } from '../internals/render'
  import { assignRef, getHiddenInputType } from '../internals/valuePopup.svelte'
  import { cascaderApi, useCascaderShared } from './cascaderParts.svelte'
  import type { CascaderRootProps } from './types'

  /** The validation input and the hidden entries of the value, after the Root's children. */
  let { rest }: { rest: () => CascaderRootProps } = $props()

  const shared = useCascaderShared()
  // The Root's Impl created its instance before this renders.
  const instance = shared.instance!
  const api = cascaderApi(instance)
  const field = useFieldContext()
  const { validation } = field
  const read = <T,>(select: (state: CascaderView, options: CascaderOptions) => T) =>
    useSelect(instance, select)
  const value = read((state, options) => cascaderValueOf(state, options))
  const revision = read((state) => state.revision)
  const multiple = read((_, options) => options.multiple)
  const cascade = read((_, options) => options.cascade && options.multiple)
  const required = read((_, options) => options.required)
  const readOnly = read((_, options) => options.readOnly)
  const form = read((_, options) => options.form)
  const itemToStringValue = read((_, options) => options.itemToStringValue)
  const ownName = read((_, options) => options.name)
  const ownDisabled = read((_, options) => options.disabled)

  const disabled = $derived(Boolean(field.disabled) || Boolean(ownDisabled.value))
  const name = $derived(field.name ?? ownName.value)
  const hidden = $derived.by(() => {
    void revision.value
    return getTreeHiddenInputs({
      value: cascade.value ? api.controller.getFormValue() : value.value,
      multiple: Boolean(multiple.value),
      name,
      id: shared.id,
      required: Boolean(required.value),
      itemToStringValue: itemToStringValue.value,
    })
  })

  function validationInput(node: HTMLInputElement) {
    shared.input = node
    validation.inputRef.current = node
    assignRef(rest().inputRef, node)
    return () => {
      shared.input = null
      if (validation.inputRef.current === node) validation.inputRef.current = null
      assignRef(rest().inputRef, null)
    }
  }

  const inputProps = $derived(
    toSvelteProps({
      ...validation.getValidationProps(disabled, {
        onFocus() {
          const { trigger } = (instance.state as unknown as CascaderView).box
          if (trigger) trigger.focus()
          else api.controller.focusHighlighted()
        },
        onInput: NOOP,
      }),
      ...hidden.input,
      form: form.value,
      type: getHiddenInputType(
        field.provided,
        name,
        undefined,
        Boolean(required.value),
        rest().inputRef,
      ),
      disabled,
      readOnly: Boolean(readOnly.value),
      style: styleToString(
        (name ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
      ),
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }),
  )
</script>

<input {...inputProps} {@attach validationInput} />{#each hidden.entries as entry (entry.key)}<input type="hidden" form={form.value} name={entry.name} value={entry.value} {disabled} />{/each}
