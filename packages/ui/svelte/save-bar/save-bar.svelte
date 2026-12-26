<script lang="ts">
  import { SaveBar as SaveBarPrimitive, type SaveBarRootProps } from '@hamur/ui-svelte/save-bar'

  let props: SaveBarRootProps = $props()
</script>

<SaveBarPrimitive.Root {...props} />
