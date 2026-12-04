<script lang="ts">
  import { createError } from "hamur/app"

  throw createError({ status: 418, message: "setup teapot" })
</script>

<main>
  <h1>Setup throw</h1>
</main>
