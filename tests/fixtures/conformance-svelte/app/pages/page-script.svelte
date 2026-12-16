<script lang="ts">
  import { HeadScript, Link } from "@hamur/adapter-svelte"
  import CopyButton from "../components/CopyButton.svelte"
  import copy from "../components/copy.ts?script"
</script>

<main>
  <h1>Page script</h1>
  <HeadScript {...copy} />
  <CopyButton />
  <CopyButton />
  <p><Link to="/about">Leave page script</Link></p>
</main>
