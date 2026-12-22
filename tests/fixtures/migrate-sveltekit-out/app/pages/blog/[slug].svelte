<script module lang="ts">
  import { loadBlogSlug } from "#server";
  import { param, read } from "@hamur/adapter-svelte";

  export const reads = { blogSlug: read(loadBlogSlug, { params: { slug: param("slug") } }) };
</script>

<script lang="ts">
  import { navigateTo } from "@hamur/adapter-svelte";

  let { data } = $props();

  function back() {
    void navigateTo("/");
  }
</script>

<h1>{data.title}</h1>
<p>Post {data.slug}, read by load</p>
<button onclick={back}>Back</button>
