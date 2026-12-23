<script lang="ts">
  import { Drawer } from '@hamur/ui-svelte/drawer'
  import { DrillDownMenu } from '@hamur/ui-svelte/drill-down-menu'
  import { NavigationMenu } from '@hamur/ui-svelte/navigation-menu'
  import { play } from './_play'

  interface Level {
    value?: string
    title?: string
    back?: string
    links: [string, string][]
    opens: [string, string][]
  }

  const LEVELS: Level[] = [
    {
      links: [
        ['#new', 'New in'],
        ['#sale', 'Sale'],
      ],
      opens: [
        ['men', 'Men'],
        ['women', 'Women'],
      ],
    },
    {
      value: 'men',
      title: 'Men',
      back: 'All departments',
      links: [
        ['#men', 'All Men'],
        ['#shirts', 'Shirts'],
      ],
      opens: [['shoes', 'Shoes']],
    },
    {
      value: 'shoes',
      title: 'Shoes',
      back: 'Men',
      links: [
        ['#shoes', 'All Shoes'],
        ['#boots', 'Boots'],
        ['#sneakers', 'Sneakers'],
      ],
      opens: [],
    },
    {
      value: 'women',
      title: 'Women',
      back: 'All departments',
      links: [
        ['#women', 'All Women'],
        ['#dresses', 'Dresses'],
        ['#bags', 'Bags'],
      ],
      opens: [],
    },
  ]

  // The app knows where each page sits: the menu opens there.
  const PATHS: Record<string, string[]> = {
    '#men': ['men'],
    '#shirts': ['men'],
    '#shoes': ['men', 'shoes'],
    '#boots': ['men', 'shoes'],
    '#sneakers': ['men', 'shoes'],
    '#women': ['women'],
    '#dresses': ['women'],
    '#bags': ['women'],
  }

  const LABELS = Object.fromEntries(LEVELS.flatMap((level) => level.links))
  const SECTIONS = LEVELS.filter((level) => level.value === 'men' || level.value === 'women')

  let route = $state('#boots')
  let open = $state(false)

  function setOpen(next: boolean) {
    open = next
  }

  function go(href: string) {
    route = href
    open = false
  }
</script>

<div class="drill-down-page drill-down-page-resize">
  <div class="drill-down-bar">
    <Drawer.Root swipeDirection="left" {open} onOpenChange={setOpen}>
      <Drawer.Trigger class="drill-down-bar-button drill-down-narrow">Menu</Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Backdrop class="drill-down-backdrop" />
        <Drawer.Viewport class="drill-down-drawer-viewport">
          <Drawer.Popup class="drill-down-drawer">
            <Drawer.Content>
              <div class="drill-down-drawer-head">
                <Drawer.Title class="drill-down-drawer-title">Shop</Drawer.Title>
                <Drawer.Close class="drill-down-bar-button">Close</Drawer.Close>
              </div>
              <DrillDownMenu.Root
                class="drill-down"
                aria-label="Departments"
                defaultPath={PATHS[route]}
                {...play('Root')}
              >
                <DrillDownMenu.Viewport class="drill-down-viewport" {...play('Viewport')}>
                  {#each LEVELS as level (level.value ?? '')}
                    <DrillDownMenu.Level value={level.value} class="drill-down-level" {...play('Level')}>
                      {#if level.back}
                        <DrillDownMenu.Back class="drill-down-back" {...play('Back')}>
                          {level.back}
                        </DrillDownMenu.Back>
                        <DrillDownMenu.Title class="drill-down-heading" {...play('Title')}>
                          {level.title}
                        </DrillDownMenu.Title>
                      {/if}
                      <DrillDownMenu.List class="drill-down-list" {...play('List')}>
                        {#each level.links as [href, label] (href)}
                          <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                            <DrillDownMenu.Link
                              class="drill-down-link"
                              {href}
                              active={route === href}
                              onclick={(event: MouseEvent) => {
                                event.preventDefault()
                                go(href)
                              }}
                              {...play('Link')}
                            >
                              {label}
                            </DrillDownMenu.Link>
                          </DrillDownMenu.Item>
                        {/each}
                        {#each level.opens as [value, label] (value)}
                          <DrillDownMenu.Item class="drill-down-entry" {...play('Item')}>
                            <DrillDownMenu.Trigger class="drill-down-trigger" {value} {...play('Trigger')}>
                              {label}
                            </DrillDownMenu.Trigger>
                          </DrillDownMenu.Item>
                        {/each}
                      </DrillDownMenu.List>
                    </DrillDownMenu.Level>
                  {/each}
                </DrillDownMenu.Viewport>
              </DrillDownMenu.Root>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
    <strong>Outfitters</strong>
    <NavigationMenu.Root class="drill-down-wide" aria-label="Departments">
      <NavigationMenu.List class="drill-down-sections">
        {#each SECTIONS as section (section.value)}
          <NavigationMenu.Item value={section.value}>
            <NavigationMenu.Trigger class="drill-down-section">{section.title}</NavigationMenu.Trigger>
            <NavigationMenu.Content class="drill-down-pane">
              {#each section.links as [href, label] (href)}
                <NavigationMenu.Link
                  class="drill-down-link"
                  {href}
                  active={route === href}
                  closeOnClick
                  onclick={(event: MouseEvent) => {
                    event.preventDefault()
                    go(href)
                  }}
                >
                  {label}
                </NavigationMenu.Link>
              {/each}
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        {/each}
      </NavigationMenu.List>
      <NavigationMenu.Portal>
        <NavigationMenu.Positioner class="drill-down-positioner" sideOffset={8}>
          <NavigationMenu.Popup class="drill-down-popup">
            <NavigationMenu.Viewport class="drill-down-panes" />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  </div>
  <p class="drill-down-current">Current page: {LABELS[route]}</p>
</div>
