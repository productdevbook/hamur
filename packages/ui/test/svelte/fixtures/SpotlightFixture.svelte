<script lang="ts">
  import {
    Spotlight,
    SpotlightBackdrop,
    SpotlightClose,
    SpotlightCollection,
    SpotlightDescription,
    SpotlightEmpty,
    SpotlightInput,
    SpotlightItem,
    SpotlightList,
    SpotlightPopup,
    SpotlightPortal,
    SpotlightStatus,
    SpotlightTitle,
    SpotlightTrigger,
    SpotlightViewport,
  } from '../../../svelte/spotlight'

  let {
    title,
    description,
    label,
    commands,
  }: { title: string; description: string; label: string; commands: string[] } = $props()
</script>

<Spotlight items={commands}>
  <SpotlightTrigger>Open palette</SpotlightTrigger>
  <SpotlightPortal>
    <SpotlightBackdrop />
    <SpotlightViewport>
      <SpotlightPopup>
        <SpotlightTitle>{title}</SpotlightTitle>
        <SpotlightDescription>{description}</SpotlightDescription>
        <SpotlightInput aria-label={label} />
        <SpotlightEmpty>No commands found.</SpotlightEmpty>
        <SpotlightList>
          <SpotlightCollection>
            {#snippet children(command: string)}
              <SpotlightItem value={command}>{command}</SpotlightItem>
            {/snippet}
          </SpotlightCollection>
        </SpotlightList>
        <SpotlightStatus>3 results</SpotlightStatus>
        <SpotlightClose />
      </SpotlightPopup>
    </SpotlightViewport>
  </SpotlightPortal>
</Spotlight>
