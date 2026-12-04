<script lang="ts">
  import { Outlet, useLayoutSegment, useLayoutSegments } from "../index.ts"

  const segment = useLayoutSegment()
  const segments = useLayoutSegments()
</script>

<div><i>blog={String(segment.value)}:{segments.value.join("/")}</i><Outlet /></div>
