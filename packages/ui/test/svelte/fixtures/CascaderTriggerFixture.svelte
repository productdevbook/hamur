<script lang="ts">
  import { Cascader, CascaderClear, CascaderTrigger, CascaderValue } from '../../../svelte/cascader'

  const CHILDREN: Record<string, string[]> = {
    asia: ['japan', 'korea'],
    japan: ['tokyo', 'osaka'],
    korea: ['seoul'],
    europe: ['france'],
    france: ['paris'],
  }
  const data = {
    items: ['asia', 'europe'],
    getItemChildren: (value: string) => CHILDREN[value],
    itemToStringLabel: (value: string) => value[0].toUpperCase() + value.slice(1),
  }
</script>

<Cascader {...data} defaultValue="tokyo">
  <CascaderTrigger aria-label="Location">
    <CascaderValue placeholder="Choose a city" />
  </CascaderTrigger>
  <CascaderClear />
</Cascader>
