<script module>
  import { loadBrisk } from "#server"
  import { read } from "hamur/app"

  export const reads = { brisk: read(loadBrisk) }

  export const meta = { layout: "counter" }
</script>

<h1 id="brisk">Brisk page</h1>
