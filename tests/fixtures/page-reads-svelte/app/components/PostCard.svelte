<script lang="ts">
  import { Link } from "@hamur/adapter-svelte"

  const { post }: { post: { title: string; view: string } } = $props()
</script>

<main>
  <h1>{post.title}</h1>
  <p>View: {post.view}</p>
  <Link to="/cards/second">Second card</Link>
</main>
