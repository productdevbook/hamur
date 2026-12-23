<script module>
  import { loadSlow } from "#server"
  import { read } from "hamur/app"

  export const reads = { slow: read(loadSlow) }

  export const meta = { layout: "counter" }
</script>

<h1 id="slow">Slow page</h1>
