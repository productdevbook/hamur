<script lang="ts">
  import { useFormStatus } from "../index.ts"

  const status = useFormStatus()
</script>

<i>{status.pending} {String(status.data)} {String(status.action)}</i>
