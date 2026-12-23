<script lang="ts">
  import { Link } from "@hamur/adapter-svelte"
  import type { ErrorPageProps } from "hamur/app"

  let { error }: { error: ErrorPageProps } = $props()
</script>

<svelte:head>
  <title>{error.status} & lost</title>
  <meta name="robots" content="none" />
</svelte:head>

<h1>Lost</h1>
<Link to="/">Home</Link>
