<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  const part = usePart('file-upload', 'status', () => ({}), () => ({}), { presence: false })
</script>

<Part {part} tag="div" />
