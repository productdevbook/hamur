<script lang="ts">
  import { useScript } from "@hamur/scripts/svelte"

  const script = useScript("/hello.js")
</script>

<main>
  <h1>Scripts</h1>
  <p>Script status: {script.status.current}</p>
</main>
