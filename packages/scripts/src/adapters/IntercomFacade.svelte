<script lang="ts">
  import Facade from "./Facade.svelte"
  import type { IntercomFacadeProps, FacadeProps } from "./svelte-facades.ts"

  let { trigger, children, loading, error, ...rest }: IntercomFacadeProps & FacadeProps = $props()
</script>

<Facade name="IntercomFacade" source={{ kind: "intercom", props: rest }} {trigger} {children} {loading} {error} />
