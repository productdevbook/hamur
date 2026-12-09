<script lang="ts">
  import { Breadcrumb } from '../../src/breadcrumb'

  let {
    variant = 'static',
    root = {},
    list = {},
    link = {},
    page = {},
    separator = {},
    ellipsis = {},
    collection = {},
    items = [
      { label: 'Home', href: '/' },
      { label: 'Docs', href: '/docs' },
      { label: 'Components', href: '/docs/components' },
      { label: 'Navigation', href: '/docs/components/navigation' },
      { label: 'Breadcrumb', href: '/docs/components/navigation/breadcrumb' },
    ],
    ref = $bindable(null),
  }: Record<string, any> = $props()
</script>

{#if variant === 'static'}
  <Breadcrumb.Root data-testid="root" bind:ref {...root}>
    <Breadcrumb.List data-testid="list" {...list}>
      <Breadcrumb.Item data-testid="item">
        <Breadcrumb.Link data-testid="link" href="/" {...link}>Home</Breadcrumb.Link>
      </Breadcrumb.Item>
      <Breadcrumb.Separator data-testid="separator" {...separator} />
      <Breadcrumb.Item>
        <Breadcrumb.Page data-testid="page" {...page}>Docs</Breadcrumb.Page>
      </Breadcrumb.Item>
      <Breadcrumb.Separator data-testid="custom-separator">&gt;</Breadcrumb.Separator>
      <Breadcrumb.Item>
        <button type="button" data-testid="trigger"><Breadcrumb.Ellipsis data-testid="ellipsis" {...ellipsis} /></button>
      </Breadcrumb.Item>
    </Breadcrumb.List>
  </Breadcrumb.Root>
{:else if variant === 'render'}
  <Breadcrumb.Root data-testid="root" {...root}>
    {#snippet render(props: Record<string, any>)}
      <div {...props} data-rendered="yes">{@render props.children?.()}</div>
    {/snippet}
    <Breadcrumb.List>
      <Breadcrumb.Item>
        <Breadcrumb.Link data-testid="link" href="/" active {...link}>
          {#snippet render(props: Record<string, any>, state: Record<string, any>)}
            <a {...props} data-seen={String(state.active)}>{@render props.children?.()}</a>
          {/snippet}
          Home
        </Breadcrumb.Link>
      </Breadcrumb.Item>
    </Breadcrumb.List>
  </Breadcrumb.Root>
{:else if variant === 'outside'}
  <Breadcrumb.List data-testid="list">
    <Breadcrumb.Item data-testid="item"><Breadcrumb.Link data-testid="link" href="/" active>Home</Breadcrumb.Link></Breadcrumb.Item>
    <Breadcrumb.Separator data-testid="separator" />
    <Breadcrumb.Item><Breadcrumb.Page data-testid="page">Docs</Breadcrumb.Page></Breadcrumb.Item>
    <Breadcrumb.Ellipsis data-testid="ellipsis" />
  </Breadcrumb.List>
{:else if variant === 'collection-outside'}
  <Breadcrumb.Collection {items}>
    {#snippet children()}x{/snippet}
  </Breadcrumb.Collection>
{:else if variant === 'separator-in-item'}
  <Breadcrumb.Root>
    <Breadcrumb.List>
      <Breadcrumb.Item><Breadcrumb.Separator data-testid="separator" /></Breadcrumb.Item>
    </Breadcrumb.List>
  </Breadcrumb.Root>
{:else if variant === 'collection'}
  <Breadcrumb.Root data-testid="root" {...root}>
    <Breadcrumb.List>
      <Breadcrumb.Collection {items} {...collection}>
        {#snippet children(entry, index)}
          {#if entry.type === 'ellipsis'}
            <Breadcrumb.Item data-testid="entry-{index}">
              <button type="button" aria-label={entry.label} data-testid="trigger"><Breadcrumb.Ellipsis /></button>
            </Breadcrumb.Item>
          {:else}
            {@const level = entry.item as { label: string; href: string }}
            <Breadcrumb.Item data-testid="entry-{index}">
              {#if entry.last}
                <Breadcrumb.Page>{level.label}</Breadcrumb.Page>
              {:else}
                <Breadcrumb.Link href={level.href}>{level.label}</Breadcrumb.Link>
              {/if}
            </Breadcrumb.Item>
          {/if}
        {/snippet}
      </Breadcrumb.Collection>
    </Breadcrumb.List>
  </Breadcrumb.Root>
{/if}
