<script lang="ts">
  import { unstable_useHasFieldRoot } from '../../src/field'

  const has = unstable_useHasFieldRoot()
</script>

<span data-testid="has">{String(has)}</span>
