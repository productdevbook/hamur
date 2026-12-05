<script lang="ts">
  import { useId } from "@hamur/adapter-svelte"

  const { label }: { label: string } = $props()
  const id = useId()
</script>

<div>
  <label for={id}>{label}</label>
  <input {id} />
</div>
