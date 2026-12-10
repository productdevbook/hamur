<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { useFieldContext } from '../internals/internals.svelte'
  import { usePart } from '../internals/primitive.svelte'
  import { assignRef } from '../internals/valuePopup.svelte'

  let { rest }: { instance?: unknown; uid?: string; options?: unknown; rest: () => Record<string, any> } =
    $props()
  const { validation } = useFieldContext()
  let element: HTMLInputElement | null = null
  const part = usePart('image-cropper', 'hiddenInput', () => ({}), () => ({}), {
    presence: false,
    ref: (node) => {
      if (node) {
        element = node as HTMLInputElement
        validation.inputRef.current = element
        assignRef(rest().inputRef, element)
      } else {
        if (validation.inputRef.current === element) validation.inputRef.current = null
        assignRef(rest().inputRef, null)
        element = null
      }
    },
  })
</script>

<Part {part} tag="input" />
