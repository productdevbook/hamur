<script module>
  export const meta = { layout: "keep" }
</script>

<script lang="ts">
  import { createError } from "hamur/app"

  throw createError({ message: "lay kaboom" })
</script>

<main>
  <h1>Lay throw</h1>
</main>
