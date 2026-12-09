<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  let { index }: { index: number } = $props()
  // svelte-ignore state_referenced_locally
  const part = usePart('tags-input', 'nameInput', () => ({ key: index }), () => ({}), {
    presence: false,
  })
</script>

<Part {part} tag="input" />
