<script lang="ts">
  import { createError } from "hamur/app"

  throw createError({ status: 410, message: "Gone" })
</script>
