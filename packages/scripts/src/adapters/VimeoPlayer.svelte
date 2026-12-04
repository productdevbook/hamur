<script lang="ts">
  import Facade from "./Facade.svelte"
  import type { VimeoFacadeProps, FacadeProps } from "./svelte-facades.ts"

  let { trigger, children, loading, error, ...rest }: VimeoFacadeProps & FacadeProps = $props()
</script>

<Facade name="VimeoPlayer" source={{ kind: "vimeo", props: rest }} {trigger} {children} {loading} {error} />
