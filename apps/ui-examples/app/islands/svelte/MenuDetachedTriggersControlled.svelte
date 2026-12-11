<script lang="ts">
  import { Menu } from '@hamur/ui-svelte/menu'

  const itemGroups = {
    library: ['Add to library', 'Add to favorites'],
    playback: ['Play', 'Add to queue'],
    share: ['Share', 'Copy link'],
  }
  type MenuKey = keyof typeof itemGroups

  const mediaMenu = Menu.createHandle<MenuKey>()
  let open = $state(false)
  let activeTrigger = $state<string | null>(null)

  function handleOpenChange(isOpen: boolean, details: { trigger?: Element | undefined }) {
    open = isOpen
    if (isOpen) activeTrigger = details.trigger?.id ?? null
  }
</script>

<div class="menu-row">
  <Menu.Trigger class="button" handle={mediaMenu} id="menu-trigger-1" payload="library">
    Library
  </Menu.Trigger>
  <Menu.Trigger class="button" handle={mediaMenu} id="menu-trigger-2" payload="playback">
    Playback
  </Menu.Trigger>
  <Menu.Trigger class="button" handle={mediaMenu} id="menu-trigger-3" payload="share">
    Share
  </Menu.Trigger>
  <button
    type="button"
    class="button"
    onclick={() => {
      activeTrigger = 'menu-trigger-2'
      open = true
    }}
  >
    Open playback (controlled)
  </button>
</div>
<Menu.Root handle={mediaMenu} {open} triggerId={activeTrigger} onOpenChange={handleOpenChange}>
  {#snippet children({ payload })}
    <Menu.Portal>
      <Menu.Positioner sideOffset={8} align="start">
        <Menu.Popup class="menu">
          {#if payload}
            {#each itemGroups[payload as MenuKey] as label (label)}
              <Menu.Item class="menu-item">{label}</Menu.Item>
            {/each}
          {/if}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  {/snippet}
</Menu.Root>
