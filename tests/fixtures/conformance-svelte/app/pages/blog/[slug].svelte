<script module lang="ts">
  import { param, read } from "@hamur/adapter-svelte"
  import { loadBlogSlug } from "#server"

  export const reads = { blogSlug: read(loadBlogSlug, { slug: param("slug") }) }
</script>

<script lang="ts">
  import { Link, useData, useFetch } from "@hamur/adapter-svelte"

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.blogSlug
    },
  }
  const echo = useFetch<{ echo: string }>(() => `/api/echo/${data.value.post}`)
</script>

<main>
  <h1>Post: {data.value.post}</h1>
  <p>Echo: {echo.data?.echo ?? "loading"}</p>
  <Link to="/blog/b">Blog b</Link>
  <Link to={{ name: "blog-slug", params: { slug: "c" } }}>Blog c</Link>
</main>
