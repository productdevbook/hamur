<script lang="ts">
  import { browser } from "$app/env";
  import { SHOP } from "$app/env/public";
</script>

<h1>{SHOP}</h1>
<p>{browser ? "browser" : "server"}</p>
