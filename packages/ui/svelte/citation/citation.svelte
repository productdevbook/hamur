<script lang="ts">
  import { Citation as CitationPrimitive, type CitationRootProps } from '@hamur/ui-svelte/citation'

  let props: CitationRootProps = $props()
</script>

<CitationPrimitive.Root {...props} />
