<script lang="ts">
  import Facade from "./Facade.svelte"
  import type { CrispFacadeProps, FacadeProps } from "./svelte-facades.ts"

  let { trigger, children, loading, error, ...rest }: CrispFacadeProps & FacadeProps = $props()
</script>

<Facade name="CrispFacade" source={{ kind: "crisp", props: rest }} {trigger} {children} {loading} {error} />
