<script lang="ts">
  import { createError } from "hamur/app"

  throw createError({ status: 500, fatal: true })
</script>

<p>Fatal</p>
