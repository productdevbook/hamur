<script lang="ts">
  import { useLinkStatus } from "../index.ts"

  const status = useLinkStatus()
</script>

<i>{Object.keys(status).join()} {status.pending}</i>
