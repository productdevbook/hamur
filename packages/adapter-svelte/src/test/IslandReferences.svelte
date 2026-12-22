<script lang="ts">
  import { badge, counter, toggle } from "../../../../tests/utils/island-reference.ts"
  import Island from "../Island.svelte"

  let { which }: { which: string } = $props()
</script>

<Island component={which === "toggle" ? toggle : counter} props={{ start: 1 }} on="visible" persist="p" />
<Island component={badge} />
