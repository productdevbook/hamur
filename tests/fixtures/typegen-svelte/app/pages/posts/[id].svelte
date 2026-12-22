<script module lang="ts">
  import { getPost } from "#server"
  import { param, read } from "hamur/app"

  export const reads = { post: read(getPost, { id: param("id") }) }
</script>

<h1>post</h1>
