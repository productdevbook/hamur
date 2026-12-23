<script lang="ts">
  import { getRollingNumberDisplay, getRollingNumberText } from '@hamur/ui-dom/rolling-number'
  import { useInstance, useSelect } from '../internals/primitive.svelte'
  import RollingNumberPart from './RollingNumberPart.svelte'
  import RollingNumberPlace from './RollingNumberPlace.svelte'

  let { children }: { children?: undefined } = $props()
  const instance = useInstance('rolling-number')!
  const text = useSelect(instance, getRollingNumberText)
  const display = useSelect(instance, getRollingNumberDisplay)
</script>

<RollingNumberPart name="value">{text.value}</RollingNumberPart><RollingNumberPart name="display">{#each display.value.before as place (place.key)}<RollingNumberPlace {place} />{/each}<RollingNumberPart name="number" tag="bdi">{#each display.value.number as place (place.key)}<RollingNumberPlace {place} />{/each}</RollingNumberPart>{#each display.value.after as place (place.key)}<RollingNumberPlace {place} />{/each}</RollingNumberPart><RollingNumberPart name="status" />
