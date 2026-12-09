<script lang="ts">
  import { useMediaQuery } from '../../../src/unstable-use-media-query'

  const wide = useMediaQuery('(min-width: 600px)')
</script>

<span>{String(wide.value)}</span>
