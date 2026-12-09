<script lang="ts">
  import { SegmentGroup } from '@hamur/ui-svelte/segment-group'

  type Align = 'left' | 'center' | 'right'

  const alignments: { value: Align; label: string; lines: string[] }[] = [
    { value: 'left', label: 'Align left', lines: ['M4 6h16', 'M4 12h10', 'M4 18h14'] },
    { value: 'center', label: 'Align center', lines: ['M4 6h16', 'M7 12h10', 'M5 18h14'] },
    { value: 'right', label: 'Align right', lines: ['M4 6h16', 'M10 12h10', 'M6 18h14'] },
  ]
  let align = $state<Align>('left')
</script>

<div class="stack">
  <div class="row">
    <SegmentGroup.Root
      class="segment-group"
      aria-label="Text alignment"
      value={align}
      onValueChange={(next: Align) => (align = next)}
    >
      <SegmentGroup.Indicator class="segment-group-indicator" />
      {#each alignments as alignment (alignment.value)}
        <SegmentGroup.Item
          class="segment-group-item segment-group-icon"
          value={alignment.value}
          aria-label={alignment.label}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            {#each alignment.lines as d (d)}
              <path {d} />
            {/each}
          </svg>
        </SegmentGroup.Item>
      {/each}
    </SegmentGroup.Root>
    <button type="button" class="button segment-group-reset" onclick={() => (align = 'left')}>
      Reset
    </button>
  </div>
  <p class="segment-group-preview" style:text-align={align}>
    The quick brown fox jumps over the lazy dog.
  </p>
  <p class="muted segment-group-value">Alignment: {align}</p>
</div>
