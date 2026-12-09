<script lang="ts">
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import Part from '../internals/Part.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { assignRef, getHiddenInputType } from '../internals/valuePopup.svelte'

  let {
    options,
    rest,
  }: {
    instance: AnyInstance
    uid: string
    options: () => Record<string, any>
    rest: () => Record<string, any>
  } = $props()

  const field = useFieldContext()
  const type = $derived(
    getHiddenInputType(
      field.provided,
      field.name ?? options().name,
      undefined,
      options().required,
      rest().inputRef,
    ),
  )
  const part = usePart('color-picker', 'hiddenInput', () => ({}), () => ({ type }), {
    presence: false,
    ref(node) {
      field.validation.inputRef.current = node as HTMLInputElement | null
      assignRef(rest().inputRef, node)
    },
  })
</script>

<Part {part} tag="input" />
