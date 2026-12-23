<script module lang="ts">
  import { loadShopId } from "#server"
  import { read } from "hamur/app"

  export const reads = { shopId: read(loadShopId) }
</script>

<h1>Product</h1>
