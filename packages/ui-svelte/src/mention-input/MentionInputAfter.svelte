<script lang="ts">
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import ComboboxInputs from '../combobox/ComboboxInputs.svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  // The status region follows the hidden inputs, which belong to the Root's own state: the
  // `inputRef` is the text field's, not theirs.
  let {
    instance,
    uid,
    options,
  }: { instance: AnyInstance; uid: string; options: () => Record<string, any> } = $props()

  const hidden = () => {
    const { inputRef: _inputRef, ...rest } = options()
    return rest
  }
  const part = usePart('combobox', 'status', () => ({}), () => ({}), { presence: false })
</script>

<ComboboxInputs {instance} {uid} options={hidden} /><Part {part} tag="div" />
