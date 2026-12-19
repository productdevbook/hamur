<script lang="ts">
  import { ImageCompare } from '@hamur/ui-svelte/image-compare'
  import photo from '../../assets/image-cropper-photo.jpg'
  import { play } from './_play'

  const presets = [
    { label: 'After only', value: 0 },
    { label: 'Split', value: 50 },
    { label: 'Before only', value: 100 },
  ]
  let value = $state(50)
</script>

<div class="stack">
  <ImageCompare.Root
    class="image-compare"
    {value}
    {...play('Root', { onValueChange: (next: number) => (value = next) })}
  >
    <ImageCompare.Before class="image-compare-layer image-compare-before" {...play('Before')}>
      <img src={photo} alt="The lake photo before editing, in muted grey" />
      <span class="image-compare-label">Before</span>
    </ImageCompare.Before>
    <ImageCompare.After class="image-compare-layer image-compare-after" {...play('After')}>
      <img src={photo} alt="The lake photo after editing, in full color" />
      <span class="image-compare-label">After</span>
    </ImageCompare.After>
    <ImageCompare.Divider class="image-compare-divider" {...play('Divider')} />
    <ImageCompare.Handle
      class="image-compare-handle"
      aria-label="Photo before and after editing"
      {...play('Handle')}
    />
  </ImageCompare.Root>
  <div class="image-compare-actions">
    {#each presets as preset (preset.label)}
      <button class="button" type="button" onclick={() => (value = preset.value)}>
        {preset.label}
      </button>
    {/each}
  </div>
  <p class="muted">Showing {value}% of Before</p>
</div>
