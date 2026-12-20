<script lang="ts">
  import { formNode, type CmsFormProps, type FormNode } from "../form.ts"

  let { form, action, fields }: CmsFormProps = $props()
  const node = $derived(
    formNode({ form, ...(action === undefined ? {} : { action }), ...(fields === undefined ? {} : { fields }) }),
  )
</script>

{#snippet nodes(
  list: FormNode[],
)}{#each list as one}{#if typeof one === "string"}{one}{:else if one[0] === "input"}<input
        {...one[1]}
      />{:else}<svelte:element this={one[0]} {...one[1]}>{@render nodes(one.slice(2) as FormNode[])}</svelte:element
      >{/if}{/each}{/snippet}{#if node}{@render nodes([node])}{/if}
