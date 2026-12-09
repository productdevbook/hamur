<script lang="ts">
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import HiddenInput from '../internals/HiddenInput.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { assignRef } from '../internals/valuePopup.svelte'
  import SegmentFieldValueText from './SegmentFieldValueText.svelte'

  let {
    instance,
    rest,
  }: {
    instance: AnyInstance
    uid: string
    options: () => Record<string, any>
    rest: () => Record<string, any>
  } = $props()

  const { validation } = useFieldContext()
  // svelte-ignore state_referenced_locally
  const name = instance.primitive.name
  function ref(node: HTMLElement | null) {
    validation.inputRef.current = node as HTMLInputElement | null
    assignRef(rest().inputRef, node)
  }
</script>

<SegmentFieldValueText {instance} /><HiddenInput {name} slot="hiddenInput" {ref} />
