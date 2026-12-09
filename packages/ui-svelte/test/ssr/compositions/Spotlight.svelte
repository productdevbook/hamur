<script lang="ts">
  import { Spotlight } from '../../../src/spotlight'

  const commands = ['a', 'b', 'c']
</script>

<Spotlight.Root items={commands} hotkey="Mod+K">
  <Spotlight.Trigger>Open</Spotlight.Trigger>
  <Spotlight.Portal>
    <Spotlight.Backdrop />
    <Spotlight.Popup>
      <Spotlight.Title>Commands</Spotlight.Title>
      <Spotlight.Input aria-label="Search commands" />
      <Spotlight.Empty>None</Spotlight.Empty>
      <Spotlight.Status>Results</Spotlight.Status>
      <Spotlight.List>
        <Spotlight.Collection>
          {#snippet children(command: string)}
            <Spotlight.Item value={command}>{command}</Spotlight.Item>
          {/snippet}
        </Spotlight.Collection>
      </Spotlight.List>
      <Spotlight.Close>Close</Spotlight.Close>
    </Spotlight.Popup>
  </Spotlight.Portal>
</Spotlight.Root>
