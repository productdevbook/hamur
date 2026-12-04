<script lang="ts">
  import { Link } from "../index.ts"
  import { keep } from "./link-probe.ts"
</script>

<Link to="/b" replace scroll={false} custom>
  {#snippet children(link)}
    {@const kept = keep(link)}
    <button onclick={kept.navigate}>Go</button>
  {/snippet}
</Link>
