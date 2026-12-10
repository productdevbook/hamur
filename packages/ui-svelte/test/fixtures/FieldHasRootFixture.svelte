<script lang="ts">
  import { Field } from '../../src/field'
  import FieldHasRootProbe from './FieldHasRootProbe.svelte'

  let { inside = false }: { inside?: boolean } = $props()
</script>

{#if inside}
  <Field.Root><FieldHasRootProbe /></Field.Root>
{:else}
  <FieldHasRootProbe />
{/if}
