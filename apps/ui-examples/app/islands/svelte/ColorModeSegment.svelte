<script lang="ts" module>
  import { createColorMode, useColorMode, type ColorModePreference } from '@hamur/ui-svelte/color-mode'

  const colorMode = createColorMode({ storageKey: 'color-mode-segment', darkClass: null })
</script>

<script lang="ts">
  import { SegmentGroup } from '@hamur/ui-svelte/segment-group'

  const choices: { value: ColorModePreference; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ]
  const color = useColorMode(colorMode)
</script>

<div class="stack">
  <SegmentGroup.Root
    class="segment-group"
    aria-label="Color mode"
    value={color.mode ? color.preference : null}
    onValueChange={color.setPreference}
    disabled={color.forced}
  >
    <SegmentGroup.Indicator class="segment-group-indicator" />
    {#each choices as choice (choice.value)}
      <SegmentGroup.Item class="segment-group-item" value={choice.value}>
        {choice.label}
      </SegmentGroup.Item>
    {/each}
  </SegmentGroup.Root>
  <p class="color-mode-card" data-mode={color.mode}>
    {color.mode ? `Showing ${color.mode} mode` : 'Waiting for the system setting'}
  </p>
</div>
