<script lang="ts">
  import { Form } from "../index.ts"
  import StatusInner from "./StatusInner.svelte"

  let { inside }: { inside: boolean } = $props()
</script>

{#if inside}
  <Form><StatusInner /></Form>
{:else}
  <StatusInner />
{/if}
