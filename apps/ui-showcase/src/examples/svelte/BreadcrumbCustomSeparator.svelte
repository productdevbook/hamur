<script lang="ts">
  import { Breadcrumb } from '@hamur/ui-svelte/breadcrumb'
  import { play } from '../play'

  const trail = [
    { label: 'Home', href: '#home' },
    { label: 'Settings', href: '#settings' },
    { label: 'Account', href: '#account' },
  ]
</script>

<Breadcrumb.Root {...play('Root')}>
  <Breadcrumb.List class="breadcrumb-list" {...play('List')}>
    {#each trail as level (level.href)}
      <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
        <Breadcrumb.Link class="breadcrumb-link" href={level.href} {...play('Link')}>
          {level.label}
        </Breadcrumb.Link>
      </Breadcrumb.Item>
      <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')}>
        <svg class="breadcrumb-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" />
        </svg>
      </Breadcrumb.Separator>
    {/each}
    <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
      <Breadcrumb.Page class="breadcrumb-page" {...play('Page')}>Security</Breadcrumb.Page>
    </Breadcrumb.Item>
  </Breadcrumb.List>
</Breadcrumb.Root>
