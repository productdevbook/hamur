<script lang="ts">
  import { useOutletContext } from "../index.ts"

  const value = useOutletContext<string>()
</script>

<u>{value.value}</u>
