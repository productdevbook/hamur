<script lang="ts">
  import Facade from "./Facade.svelte"
  import type { YouTubeFacadeProps, FacadeProps } from "./svelte-facades.ts"

  let { trigger, children, loading, error, ...rest }: YouTubeFacadeProps & FacadeProps = $props()
</script>

<Facade name="YouTubePlayer" source={{ kind: "youtube", props: rest }} {trigger} {children} {loading} {error} />
