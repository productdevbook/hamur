<script lang="ts">
  import type { AnyInstance } from '@hamur/ui-core/primitive/index'
  import Part from '../Part.svelte'
  import { usePart } from '../primitive.svelte'

  let {
    instance,
    uid: _uid,
    options: _options,
    rest: _rest,
  }: {
    instance: AnyInstance
    uid: string
    options: () => Record<string, any>
    rest: () => Record<string, any>
  } = $props()

  // svelte-ignore state_referenced_locally
  const part = usePart(instance.primitive.name, 'status', () => ({}), () => ({}), {
    presence: false,
  })
</script>

<Part {part} tag="div" />
