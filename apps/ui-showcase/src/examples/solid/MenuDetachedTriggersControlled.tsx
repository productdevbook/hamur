import { createSignal } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'

const itemGroups = {
  library: ['Add to library', 'Add to favorites'],
  playback: ['Play', 'Add to queue'],
  share: ['Share', 'Copy link'],
}
type MenuKey = keyof typeof itemGroups

const mediaMenu = Menu.createHandle<string>()

export default function MenuDetachedTriggersControlledExample() {
  const [open, setOpen] = createSignal(false)
  const [activeTrigger, setActiveTrigger] = createSignal<string | null>(null)

  const handleOpenChange = (isOpen: boolean, details: { trigger?: Element | undefined }) => {
    setOpen(isOpen)
    if (isOpen) setActiveTrigger(details.trigger?.id ?? null)
  }

  return (
    <>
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
          onClick={() => {
            setActiveTrigger('menu-trigger-2')
            setOpen(true)
          }}
        >
          Open playback (controlled)
        </button>
      </div>
      <Menu.Root
        handle={mediaMenu}
        open={open()}
        triggerId={activeTrigger()}
        onOpenChange={handleOpenChange}
      >
        {(arg: { payload: string | undefined }) => (
          <Menu.Portal>
            <Menu.Positioner sideOffset={8} align="start">
              <Menu.Popup class="menu">
                {arg.payload &&
                  itemGroups[arg.payload as MenuKey].map((label) => (
                    <Menu.Item class="menu-item">{label}</Menu.Item>
                  ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        )}
      </Menu.Root>
    </>
  )
}
