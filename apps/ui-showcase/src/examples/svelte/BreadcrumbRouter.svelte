<script lang="ts">
  import type { Snippet } from 'svelte'
  import { Breadcrumb } from '@hamur/ui-svelte/breadcrumb'
  import { play } from '../play'

  const routes = [
    { label: 'Home', path: '/' },
    { label: 'Projects', path: '/projects' },
    { label: 'Base UI', path: '/projects/base-ui' },
    { label: 'Settings', path: '/projects/base-ui/settings' },
  ]

  let path = $state(routes[routes.length - 1].path)
  const trail = $derived(routes.slice(0, routes.findIndex((route) => route.path === path) + 1))

  function navigate(event: MouseEvent, to: string) {
    if (event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    path = to
  }
</script>

{#snippet appLink({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <a {...props} onclick={(event) => navigate(event, String(props.href))}>{@render children?.()}</a>
{/snippet}

<div class="stack">
  <Breadcrumb.Root {...play('Root')}>
    <Breadcrumb.List class="breadcrumb-list" {...play('List')}>
      {#each trail as route, index (route.path)}
        {#if index > 0}
          <Breadcrumb.Separator class="breadcrumb-separator" {...play('Separator')} />
        {/if}
        <Breadcrumb.Item class="breadcrumb-item" {...play('Item')}>
          <Breadcrumb.Link
            class="breadcrumb-link"
            href={route.path}
            active={index === trail.length - 1}
            render={appLink}
            {...play('Link')}
          >
            {route.label}
          </Breadcrumb.Link>
        </Breadcrumb.Item>
      {/each}
    </Breadcrumb.List>
  </Breadcrumb.Root>
  <p class="muted">Route {path}</p>
  <div>
    <button type="button" class="button" onclick={() => (path = routes[routes.length - 1].path)}>
      Open Settings
    </button>
  </div>
</div>
