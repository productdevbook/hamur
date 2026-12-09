<script lang="ts">
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { selectValueText } from './segmentFieldParts.svelte'

  let { instance }: { instance: AnyInstance } = $props()

  // svelte-ignore state_referenced_locally
  const text = useSelect(instance, selectValueText)
  // svelte-ignore state_referenced_locally
  const part = usePart(instance.primitive.name, 'valueText', () => ({}), () => ({ children: content }), {
    presence: false,
  })
</script>

{#snippet content()}{text.value}{/snippet}
<Part {part} tag="span" />
