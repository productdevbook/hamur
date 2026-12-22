<script lang="ts">
  import { untrack } from 'svelte'
  import { useColorMode } from '../../../src/color-mode'
  import type { ColorMode } from '../../../src/color-mode'
  import Tree from '../../upstream/fixtures/Tree.svelte'
  import { converter } from '../adapter.svelte'

  let {
    colorMode,
    serverPreference,
    view,
  }: {
    colorMode: ColorMode
    serverPreference?: 'light' | 'dark' | 'system' | null
    view: (state: object) => unknown
  } = $props()

  const color = untrack(() => useColorMode(colorMode, { serverPreference }))
  const node = $derived(
    converter.node(
      view({
        preference: color.preference,
        mode: color.mode,
        systemMode: color.systemMode,
        forced: color.forced,
        setPreference: color.setPreference,
      }),
    ),
  )
</script>

<Tree {node} />
