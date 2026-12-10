<script lang="ts">
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  let { instance }: { instance?: unknown; uid?: string; options?: unknown; rest?: unknown } = $props()
  void instance
  const status = usePart('data-table', 'status', () => ({}), () => ({}), { presence: false })
</script>

<Part part={status} tag="div" />
