<script lang="ts">
  import { useLoadingIndicator } from "../index.ts"

  const indicator = useLoadingIndicator()
  const keys = Object.keys(indicator).sort().join(",")
</script>

<p>{`${keys}|${indicator.progress}|${indicator.isLoading}|${indicator.error}|${typeof indicator.start}`}</p>
