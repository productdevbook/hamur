<script lang="ts">
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  let {
    instance: _instance,
    uid: _uid,
    options: _options,
    rest: _rest,
  }: {
    instance: AnyInstance
    uid: string
    options: () => Record<string, any>
    rest: () => Record<string, any>
  } = $props()

  const part = usePart('editable', 'status', () => ({}), () => ({}), { presence: false })
</script>

<Part {part} tag="div" />
