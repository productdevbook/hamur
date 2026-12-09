<script lang="ts">
  import type { Snippet } from 'svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  let {
    slot,
    tag = 'div',
    slotProps = {},
    children,
  }: {
    slot: string
    tag?: string
    slotProps?: Record<string, unknown>
    children?: Snippet | undefined
  } = $props()
  // svelte-ignore state_referenced_locally
  const part = usePart('virtualizer', slot, () => slotProps, () => ({ children }), {
    presence: false,
  })
</script>

<Part {part} {tag} />
