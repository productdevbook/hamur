<script module lang="ts">
  import { param, read, searchParam } from "@hamur/adapter-svelte"
  import { getPost } from "#server"

  export const meta = { layout: "section" }

  export const reads = { post: read(getPost, { id: param("id"), view: searchParam("view") }) }
</script>

<script lang="ts">
  import { Link, useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>{data.value.post.title}</h1>
  <p>View: {data.value.post.view}</p>
  <Link to="/articles/two">Next</Link>
  <Link to="/articles/two?view=full">Full</Link>
  <Link to="/articles/gone">Gone</Link>
  <Link to="/articles/away">Away</Link>
</main>
