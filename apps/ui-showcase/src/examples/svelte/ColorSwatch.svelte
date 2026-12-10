<script lang="ts">
  import { ColorSwatch } from '@hamur/ui-svelte/color-swatch'
  import { play } from '../play'

  const colors = [
    { color: '#6699cc', caption: '#6699cc' },
    { color: 'rgb(229 72 77 / 0.5)', caption: 'Red at 50%' },
    { color: null, caption: 'None' },
  ]
</script>

<ul class="color-swatch-list">
  {#each colors as item (item.caption)}
    <li>
      <ColorSwatch.Root class="color-swatch color-swatch-large" color={item.color} {...play('Root')} />
      <span class="muted">{item.caption}</span>
    </li>
  {/each}
</ul>
