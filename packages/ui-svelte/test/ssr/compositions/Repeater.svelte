<script lang="ts">
  import { Repeater } from '../../../src/repeater'
</script>

<Repeater.Root name="lines" defaultValue={['a', 'b']}>
  <Repeater.List>
    {#snippet children(line)}
      <Repeater.Item value={line}>
        <Repeater.Handle />
        <span>{line}</span>
        <Repeater.MoveButton to="next">Down</Repeater.MoveButton>
        <Repeater.Remove />
      </Repeater.Item>
    {/snippet}
  </Repeater.List>
  <Repeater.Add>Add line</Repeater.Add>
  <Repeater.Undo>Undo remove</Repeater.Undo>
</Repeater.Root>
