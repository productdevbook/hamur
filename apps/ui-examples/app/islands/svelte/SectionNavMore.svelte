<script lang="ts">
  import type { Snippet } from 'svelte'
  import { OverflowList } from '@hamur/ui-svelte/overflow-list'
  import { Popover } from '@hamur/ui-svelte/popover'
  import { SectionNav } from '@hamur/ui-svelte/section-nav'
  import { play } from './_play'

  type PartSnippetProps = { children?: Snippet; [key: string]: unknown }

  const sections = [
    { id: 'source', label: 'Code' },
    { id: 'issues', label: 'Issues' },
    { id: 'pulls', label: 'Pull requests' },
    { id: 'runs', label: 'Actions' },
    { id: 'projects', label: 'Projects' },
    { id: 'wiki', label: 'Wiki' },
    { id: 'security', label: 'Security' },
    { id: 'settings', label: 'Settings' },
  ]
  let active = $state('source')
  let open = $state(false)

  const label = (id: string | undefined) => sections.find((section) => section.id === id)?.label

  function choose(event: MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    active = id
  }
</script>

{#snippet list({ children, ...props }: PartSnippetProps)}
  <SectionNav.List {...props}>{@render children?.()}</SectionNav.List>
{/snippet}

{#snippet item({ children, ...props }: PartSnippetProps)}
  <SectionNav.Item {...props}>{@render children?.()}</SectionNav.Item>
{/snippet}

{#snippet li({ children, ...props }: PartSnippetProps)}
  <li {...props}>{@render children?.()}</li>
{/snippet}

<div class="stack">
  <div class="section-nav-frame section-nav-frame-resize">
    <SectionNav.Root class="section-nav" aria-label="Repository" {...play('Root')}>
      <OverflowList.Root class="section-nav-list section-nav-list-more" render={list}>
        {#each sections as section (section.id)}
          <OverflowList.Item
            value={section.id}
            pinned={section.id === active}
            class="section-nav-item"
            render={item}
          >
            <SectionNav.Link
              class="section-nav-link"
              href={`#${section.id}`}
              active={section.id === active}
              onclick={(event) => choose(event, section.id)}
              {...play('Link')}
            >
              {section.label}
            </SectionNav.Link>
          </OverflowList.Item>
        {/each}
        <OverflowList.Indicator class="section-nav-more" render={li}>
          {#snippet children(state)}
            <Popover.Root {open} onOpenChange={(next) => (open = next)}>
              <Popover.Trigger class="section-nav-more-button" aria-label={state.label}>More</Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner sideOffset={6} align="end">
                  <Popover.Popup class="section-nav-popover" aria-label="More sections">
                    <ul class="section-nav-more-list">
                      <OverflowList.HiddenItems>
                        {#snippet children(entry)}
                          <li>
                            <a
                              class="section-nav-more-link"
                              href={`#${entry.value}`}
                              onclick={(event) => {
                                choose(event, entry.value ?? '')
                                open = false
                              }}
                            >
                              {label(entry.value)}
                            </a>
                          </li>
                        {/snippet}
                      </OverflowList.HiddenItems>
                    </ul>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          {/snippet}
        </OverflowList.Indicator>
        <SectionNav.Indicator class="section-nav-indicator" {...play('Indicator')} />
      </OverflowList.Root>
    </SectionNav.Root>
  </div>
  <p class="muted">Showing: {label(active)}</p>
</div>
