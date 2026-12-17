<script lang="ts">
  import { SkipNavLink } from '../../../svelte/skip-nav-link'

  let { label, targetId }: { label: string; targetId: string } = $props()
</script>

<SkipNavLink>{label}</SkipNavLink>
<header><a href="/">Home</a></header>
<main id={targetId}><h1>Dashboard</h1></main>
