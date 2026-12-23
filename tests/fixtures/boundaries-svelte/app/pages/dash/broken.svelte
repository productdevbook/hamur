<script module lang="ts">
  import { loadBroken } from "#server"
  import { read } from "hamur/app"

  export const reads = { broken: read(loadBroken) }
</script>

<h1>Broken page ok</h1>
