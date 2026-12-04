<script lang="ts">
  import { getPost } from "#server"

  let title = $state("none")
</script>

<main>
  <h1>Functions</h1>
  <button type="button" onclick={async () => (title = (await getPost("hello")).title)}>Call getPost</button>
  <p>Title: {title}</p>
</main>
