<script lang="ts">
  import type { Snippet } from "svelte"
  import { useHead } from "@hamur/adapter-svelte"

  let { children }: { children?: Snippet } = $props()

  useHead({
    style: [
      { innerHTML: ".styled-keyed{color:rgb(1, 2, 3)}", key: "styled-keyed" },
      { innerHTML: ".styled-plain{color:rgb(4, 5, 6)}" },
    ],
  })
</script>

<div>
  <header class="styled-keyed styled-plain">Styled layout</header>
  {@render children?.()}
</div>
