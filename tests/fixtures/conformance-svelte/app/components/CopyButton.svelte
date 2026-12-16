<script lang="ts">
  import { useHead } from "@hamur/adapter-svelte"
  import copy from "./copy.ts?script"

  useHead({ script: [copy] })
</script>

<button type="button" data-copy="">Copy</button>
