<script lang="ts">
  import { Outlet, useLayoutSegment, useLayoutSegments } from "../index.ts"

  const segment = useLayoutSegment()
  const segments = useLayoutSegments()
</script>

<div><i>layout={String(segment.value)}:{segments.value.join("/")}</i><Outlet /></div>
