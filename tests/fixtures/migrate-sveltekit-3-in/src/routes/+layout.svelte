<script lang="ts">
  import type { LayoutProps } from "./$types";
  import { resolve } from "$app/paths";
  import { year } from "#lib";

  let { children }: LayoutProps = $props();
</script>

<nav><a href={resolve("/")}>Home</a></nav>
{@render children()}
<footer>{year}</footer>
