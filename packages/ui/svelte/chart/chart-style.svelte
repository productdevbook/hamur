<script lang="ts">
  import { THEMES, type ChartConfig } from './chart-container.svelte'

  let { id, config }: { id: string; config: ChartConfig } = $props()

  // A series without `color` or `theme` takes the next of the five chart tokens.
  const colorConfig = $derived(
    Object.entries(config).map(([key, itemConfig], position) => [
      key,
      itemConfig.theme ??
        itemConfig.color ??
        (position < 5 ? `var(--chart-${position + 1})` : undefined),
    ]) as [string, string | Record<keyof typeof THEMES, string> | undefined][],
  )

  const css = $derived(
    Object.entries(THEMES)
      .map(
        ([theme, prefix]) => `
${prefix} [data-chart=${id}] {
${colorConfig
  .map(([key, color]) => {
    const value = typeof color === 'object' ? color[theme as keyof typeof THEMES] : color
    return value ? `  --color-${key}: ${value};` : null
  })
  .filter(Boolean)
  .join('\n')}
}
`,
      )
      .join('\n'),
  )
</script>

<!-- shadcn-svelte's element: svelte2tsx blanks a `<style>` written in the markup, even inside
`{@html}`, so the type check would lose the read of `css`. -->
{#if colorConfig.some(([, color]) => color)}
  <svelte:element this={'style'}>{css}</svelte:element>
{/if}
