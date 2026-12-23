<script lang="ts">
  import { SectionNav } from '@hamur/ui-svelte/section-nav'
  import { play } from './_play'

  const sections = [
    { id: 'source', label: 'Code', count: 0 },
    { id: 'issues', label: 'Issues', count: 12 },
    { id: 'pulls', label: 'Pull requests', count: 3 },
    { id: 'settings', label: 'Settings', count: 0 },
  ]
  let active = $state('source')

  const label = (id: string | undefined) => sections.find((section) => section.id === id)?.label

  function choose(event: MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    active = id
  }
</script>

<div class="stack section-nav-frame">
  <SectionNav.Root class="section-nav" aria-label="Repository" {...play('Root')}>
    <SectionNav.List class="section-nav-list" {...play('List')}>
      {#each sections as section (section.id)}
        <SectionNav.Item class="section-nav-item" {...play('Item')}>
          <SectionNav.Link
            class="section-nav-link"
            href={`#${section.id}`}
            active={section.id === active}
            onclick={(event) => choose(event, section.id)}
            {...play('Link')}
          >
            {section.label}
            {#if section.count > 0}
              <span class="section-nav-count">{section.count}<span class="section-nav-sr"> open</span></span>
            {/if}
          </SectionNav.Link>
        </SectionNav.Item>
      {/each}
      <SectionNav.Indicator class="section-nav-indicator" renderBeforeHydration {...play('Indicator')} />
    </SectionNav.List>
  </SectionNav.Root>
  <p class="muted">Showing: {label(active)}</p>
</div>
