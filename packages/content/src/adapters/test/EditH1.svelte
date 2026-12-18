<script lang="ts">
  import { editAttrs } from "../svelte.ts"
</script>

<h1 {...editAttrs({ collection: "posts", id: "a" }, "title")}>T</h1>
