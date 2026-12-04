<script lang="ts">
  import { useFormStatus } from "@hamur/adapter-svelte"

  const status = useFormStatus()
</script>

<button disabled={status.pending}>Save</button>
<p>Form pending: {status.pending}</p>
<p>Form action: {status.action ?? "none"}</p>
