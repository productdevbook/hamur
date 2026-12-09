<script lang="ts">
  import { useMediaQuery } from '../../src/unstable-use-media-query'
  import type { UseMediaQueryOptions } from '../../src/unstable-use-media-query'

  let { query, options }: { query: string; options?: UseMediaQueryOptions } = $props()

  // Functions, so the hook follows the fixture's props.
  const matches = useMediaQuery(
    () => query,
    () => options ?? {},
  )
</script>

<span data-testid="result">{String(matches.value)}</span>
