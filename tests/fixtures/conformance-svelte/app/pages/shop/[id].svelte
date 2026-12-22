<script module lang="ts">
  import { loadShopId } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { shopId: read(loadShopId) }
</script>

<h1>K61 product</h1>
