<script lang="ts">
  import { Link, useSearch } from "../index.ts"

  let { probe }: { probe?: { set?: unknown } } = $props()
  const page = useSearch((search) => (search as unknown as { page: number }).page)
  if (probe) probe.set = page.set
</script>

<Link to="/posts" query={(prev: { page: number }) => ({ ...prev, page: prev.page + 1, tab: "a" })}>next</Link><i
  >{page.value}</i
>
