<script lang="ts">
  import * as Parts from './parts/index.parts'

  let {
    model,
    counts,
  }: {
    model: { tree: any }
    counts: Map<string, number>
  } = $props()

  const handlers = (on: Record<string, unknown> | undefined) =>
    Object.fromEntries(Object.entries(on ?? {}).map(([type, handler]) => [`on${type}`, handler]))
  const part = (name: string, spec: any = {}) => ({
    ...spec.props,
    ...handlers(spec.on),
    class: (state: unknown) => {
      counts.set(name, (counts.get(name) ?? 0) + 1)
      return spec.className?.(state)
    },
  })
</script>

{#snippet rootRender(props: any)}
  {@const rendered = model.tree.root.render}
  <svelte:element this={rendered.tag} {...handlers(rendered.on)} {...props} {...rendered.attrs}>
    {@render props.children?.()}
  </svelte:element>
{/snippet}

{#snippet triggerItem(props: any)}
  {@const key = model.tree.trigger.renderItem}
  <Parts.Item {...props} {key} data-key={key} />
{/snippet}

<Parts.Root
  {...model.tree.options}
  {...part('root', model.tree.root)}
  render={model.tree.root?.render ? rootRender : undefined}
>
  {#each model.tree.items ?? [] as key (key)}
    <Parts.Item {key} data-key={key} {...part(`item:${key}`)} />
  {/each}
  {#if model.tree.trigger}
    <Parts.Trigger
      {...part('trigger', model.tree.trigger)}
      render={model.tree.trigger.renderItem === undefined ? undefined : triggerItem}
    />
  {/if}
  {#if model.tree.popup}
    <Parts.Popup {...part('popup', model.tree.popup)} />
  {/if}
</Parts.Root>
