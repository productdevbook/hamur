<script lang="ts">
  import { untrack } from 'svelte'
  import Part from '../internals/Part.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { assignRef } from '../internals/valuePopup.svelte'
  import { useFileUploadInputRef } from './fileUploadParts.svelte'

  const { validation } = useFieldContext()
  const inputRef = useFileUploadInputRef()
  let held: HTMLInputElement | null = null
  const part = usePart('file-upload', 'input', () => ({}), () => ({}), {
    presence: false,
    ref(node) {
      if (node) validation.inputRef.current = node as HTMLInputElement
      else if (held && validation.inputRef.current === held) validation.inputRef.current = null
      held = node as HTMLInputElement | null
      untrack(() => assignRef(inputRef(), node))
    },
  })
</script>

<Part {part} tag="input" />
