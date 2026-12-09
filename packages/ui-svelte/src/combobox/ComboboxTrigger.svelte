<script lang="ts">
  import { comboboxPrimitive as primitive } from '@hamur/ui-dom/combobox-primitive'
  import Part from '../internals/Part.svelte'
  import {
    useFieldContext,
    useLabelableContext,
    useLabelableId,
  } from '../internals/internals.svelte'
  import { requireRoot } from '../internals/options.svelte'
  import { usePopupTrigger } from '../internals/primitive-popup.svelte'
  import { useSelect } from '../internals/primitive.svelte'
  import type { ComboboxTriggerProps } from './types'

  let { id, disabled, nativeButton, ref = $bindable(null), ...rest }: ComboboxTriggerProps = $props()
  const uid = $props.id()
  const instance = requireRoot('combobox')
  const inside = useSelect(instance, (state) => Boolean(state.inputInsidePopup))
  const rootId = useSelect(instance, (_, options) => options.id as string | undefined)
  const labelable = useLabelableContext()
  const field = useFieldContext()
  // The trigger is the Field's control while the input is in the popup.
  useLabelableId({ id: () => (inside.value ? id : undefined) })
  const part = usePopupTrigger(
    primitive,
    () => undefined,
    () => ({
      key: id ?? `base-ui-${uid}`,
      disabled,
      nativeButton,
      fieldLabelId: labelable.labelId,
    }),
    () =>
      field.validation.getValidationProps(
        Boolean(field.disabled) || Boolean(disabled) || Boolean(instance.options.disabled),
        { ...rest, id: inside.value ? (id ?? rootId.value) : id },
      ),
    { ref: (node) => queueMicrotask(() => (ref = node as typeof ref)) },
  )
</script>

<Part {part} tag="button" />
