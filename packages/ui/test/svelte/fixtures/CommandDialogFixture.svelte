<script lang="ts">
  import { CommandDialog } from '../../../svelte/command'
  import CommandFixture from './CommandFixture.svelte'

  let { groups }: { groups: { value: string; items: string[] }[] } = $props()
</script>

<CommandDialog defaultOpen class="mt-7">
  <CommandFixture {groups} />
</CommandDialog>
