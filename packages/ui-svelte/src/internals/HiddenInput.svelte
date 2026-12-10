<script lang="ts">
  import Part from './Part.svelte'
  import { usePart } from './primitive.svelte'

  // A slot of the `hiddenInput` capability: it never animates in or out.
  let {
    name,
    slot,
    ref,
  }: { name: string; slot: string; ref?: ((element: HTMLElement | null) => void) | undefined } =
    $props()
  // svelte-ignore state_referenced_locally
  const part = usePart(name, slot, () => ({}), () => ({}), { presence: false, ref })
</script>

<Part {part} tag="input" />
