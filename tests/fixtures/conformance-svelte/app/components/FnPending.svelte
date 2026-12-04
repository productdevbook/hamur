<script lang="ts">
  import { useFormStatus } from "@hamur/adapter-svelte"

  const status = useFormStatus()
</script>

<p>Function form pending: {status.pending}</p>
