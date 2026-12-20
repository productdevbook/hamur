<script lang="ts">
  import { formNode, type CmsFormProps } from "../form.ts"
  import CmsNodes from "./CmsNodes.svelte"

  let { form, action, fields }: CmsFormProps = $props()
  const node = $derived(
    formNode({ form, ...(action === undefined ? {} : { action }), ...(fields === undefined ? {} : { fields }) }),
  )
</script>

{#if node}<CmsNodes list={[node]} />{/if}
