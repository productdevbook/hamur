<script lang="ts">
  import { ColorSwatch } from '@hamur/ui-svelte/color-swatch'
  import { play } from './_play'

  const labels = {
    colorBlue: 'sky',
    transparentColorName: '{color}, {percent} see-through',
    noColor: 'Not set',
  }
  const colors = [
    { color: '#6699cc', caption: 'sky' },
    { color: 'rgb(229 72 77 / 0.5)', caption: 'red, 50% see-through' },
    { color: null, caption: 'Not set' },
  ]
</script>

<ul class="color-swatch-list">
  {#each colors as item (item.caption)}
    <li>
      <ColorSwatch.Root class="color-swatch color-swatch-large" color={item.color} {labels} {...play('Root')} />
      <span class="muted">{item.caption}</span>
    </li>
  {/each}
</ul>
