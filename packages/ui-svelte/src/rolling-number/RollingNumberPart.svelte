<script lang="ts">
  import type { Snippet } from 'svelte'
  import Part from '../internals/Part.svelte'
  import { usePart } from '../internals/primitive.svelte'

  let {
    name,
    tag = 'span',
    props = {},
    children,
  }: {
    name: string
    tag?: string
    props?: Record<string, unknown>
    children?: Snippet | undefined
  } = $props()
  // svelte-ignore state_referenced_locally
  const part = usePart('rolling-number', name, () => props, () => ({ children }))
</script>

<Part {part} {tag} />
