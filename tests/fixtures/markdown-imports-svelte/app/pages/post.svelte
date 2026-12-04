<script lang="ts">
  import post, { frontmatter, headings, html } from "../content/post.md"
</script>

<main>
  <h1>Imported</h1>
  <p id="title">{String(frontmatter.title)}</p>
  <p id="count">{headings.length}</p>
  <p id="default-count">{post.headings.length}</p>
  <div id="post">{@html html}</div>
</main>
