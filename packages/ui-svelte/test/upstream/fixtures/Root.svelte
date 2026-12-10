<script lang="ts">
  import Tree from './Tree.svelte'

  let {
    factory,
    initialProps,
  }: { factory: (props: any) => any; initialProps: Record<string, any> } = $props()

  // svelte-ignore state_referenced_locally
  const current = $state({ ...initialProps })

  export function setProps(next: Record<string, any>) {
    Object.assign(current, next)
  }
</script>

<Tree node={factory(current)} />
