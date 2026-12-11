import { Menu } from '@hamur/ui-solid/menu'

const menus = {
  library: {
    heading: 'Library',
    groups: [
      ['Add to library', 'Add to favorites'],
      ['Create playlist', 'Create station'],
    ],
  },
  playback: {
    heading: 'Playback',
    groups: [
      ['Play now', 'Add to queue'],
      ['Play next', 'Play last', 'Sleep timer'],
    ],
  },
  share: {
    heading: 'Share',
    groups: [
      ['Copy link', 'Copy embed code'],
      ['Share to contacts', 'Share to social'],
    ],
  },
}
type MenuKey = keyof typeof menus

const mediaMenu = Menu.createHandle<string>()

export default function MenuDetachedTriggersFullExample() {
  return (
    <div class="menu-row">
      <Menu.Trigger class="button" handle={mediaMenu} payload="library">
        Library
      </Menu.Trigger>
      <Menu.Trigger class="button" handle={mediaMenu} payload="playback">
        Playback
      </Menu.Trigger>
      <Menu.Trigger class="button" handle={mediaMenu} payload="share">
        Share
      </Menu.Trigger>
      <Menu.Root handle={mediaMenu} modal={false}>
        {(arg: { payload: string | undefined }) => (
          <Menu.Portal>
            <Menu.Positioner class="menu-morph-positioner" sideOffset={8} align="start">
              <Menu.Popup class="menu menu-morph">
                <Menu.Viewport class="menu-viewport">
                  {arg.payload &&
                    menus[arg.payload as MenuKey].groups.map((group, index, groups) => (
                      <>
                        <Menu.Group>
                          {index === 0 && (
                            <Menu.GroupLabel class="menu-label">
                              {menus[arg.payload as MenuKey].heading}
                            </Menu.GroupLabel>
                          )}
                          {group.map((item) => (
                            <Menu.Item class="menu-item">{item}</Menu.Item>
                          ))}
                        </Menu.Group>
                        {index < groups.length - 1 && <Menu.Separator class="menu-separator" />}
                      </>
                    ))}
                </Menu.Viewport>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        )}
      </Menu.Root>
    </div>
  )
}
