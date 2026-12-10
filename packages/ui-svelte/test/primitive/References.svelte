<script lang="ts" module>
  import type { ReferencesPrimitive } from './references'
  export const primitive: { current: ReferencesPrimitive | undefined } = { current: undefined }
</script>

<script lang="ts">
  import Part from '../../src/internals/Part.svelte'
  import { provideInstance, usePart, usePrimitive } from '../../src/internals/primitive.svelte'

  let { open }: { open?: boolean } = $props()
  const uid = $props.id()
  const instance = usePrimitive(primitive.current!, () => ({ defaultOpen: open }), uid)
  provideInstance(instance)
  const parts = ['label', 'control', 'trigger', 'popup'].map((slot) =>
    usePart('references', slot, () => ({}), () => ({})),
  )
  const options = [0, 1].map((key) =>
    usePart('references', 'option', () => ({ key }), () => ({})),
  )
</script>

<Part part={parts[0]} tag="label" />
<Part part={parts[1]} tag="input" />
{#each options as option}
  <Part part={option} tag="span" />
{/each}
<Part part={parts[2]} tag="button" />
<Part part={parts[3]} tag="div" />
