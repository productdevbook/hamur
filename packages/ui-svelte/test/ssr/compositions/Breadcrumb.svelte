<script lang="ts">
  import { Breadcrumb } from '../../../src/breadcrumb'

  const levels = [
    { label: 'Home', href: '/' },
    { label: 'Docs', href: '/docs' },
    { label: 'Components', href: '/docs/components' },
    { label: 'Navigation', href: '/docs/components/navigation' },
    { label: 'Breadcrumb', href: '/docs/components/navigation/breadcrumb' },
  ]
</script>

<Breadcrumb.Root>
  <Breadcrumb.List>
    <Breadcrumb.Collection items={levels} maxItems={3}>
      {#snippet children(entry)}
        {#if entry.type === 'ellipsis'}
          <Breadcrumb.Separator />
          <Breadcrumb.Item>
            <button type="button" aria-label={entry.label}><Breadcrumb.Ellipsis /></button>
          </Breadcrumb.Item>
        {:else}
          {#if !entry.first}<Breadcrumb.Separator />{/if}
          <Breadcrumb.Item>
            {#if entry.last}
              <Breadcrumb.Page>{entry.item.label}</Breadcrumb.Page>
            {:else}
              <Breadcrumb.Link href={entry.item.href}>{entry.item.label}</Breadcrumb.Link>
            {/if}
          </Breadcrumb.Item>
        {/if}
      {/snippet}
    </Breadcrumb.Collection>
  </Breadcrumb.List>
</Breadcrumb.Root>
<Breadcrumb.Root aria-label="Location">
  <Breadcrumb.List>
    <Breadcrumb.Item><Breadcrumb.Link href="/">Home</Breadcrumb.Link></Breadcrumb.Item>
    <Breadcrumb.Separator>›</Breadcrumb.Separator>
    <Breadcrumb.Item><Breadcrumb.Link href="/docs" active>Docs</Breadcrumb.Link></Breadcrumb.Item>
  </Breadcrumb.List>
</Breadcrumb.Root>
<p>after</p>
