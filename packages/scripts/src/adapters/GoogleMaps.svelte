<script lang="ts">
  import Facade from "./Facade.svelte"
  import type { MapsFacadeProps, FacadeProps } from "./svelte-facades.ts"

  let { trigger, children, loading, error, ...rest }: MapsFacadeProps & FacadeProps = $props()
</script>

<Facade name="GoogleMaps" source={{ kind: "maps", props: rest }} {trigger} {children} {loading} {error} />
