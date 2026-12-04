<script lang="ts">
  import { useResponseHeader } from "@hamur/adapter-svelte"

  useResponseHeader("x-a").value = "1"
  useResponseHeader("set-cookie").value = "c321=1; Path=/"
</script>

<main>
  <h1>Response</h1>
</main>
