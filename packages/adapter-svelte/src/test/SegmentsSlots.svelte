<script lang="ts">
  import { useLayoutSegment, useLayoutSegments } from "../index.ts"

  const slots = ["team", "modal", "fallback", "nope"].map((name) => ({
    name,
    segment: useLayoutSegment(name),
    segments: useLayoutSegments(name),
  }))
</script>

<div
  >{#each slots as { name, segment, segments }}<i>{name}={String(segment.value)}:{segments.value.join("/")}</i
    >{/each}</div
>
