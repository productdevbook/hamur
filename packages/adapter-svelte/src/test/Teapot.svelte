<script lang="ts">
  import { createError } from "hamur/app"

  throw createError({ status: 418, message: "teapot" })
</script>

<p>Teapot</p>
