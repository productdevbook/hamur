import { Match, Switch } from 'solid-js'
import { Popover } from '@hamur/ui-solid/popover'

const demoPopover = Popover.createHandle<string>()

// An inline image keeps the example off the network; use your own URL in an app.
const avatar =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' fill='%232457d6'/%3E%3Ccircle cx='24' cy='19' r='8' fill='white'/%3E%3Cpath d='M8 48a16 16 0 0 1 32 0' fill='white'/%3E%3C/svg%3E"

export default function PopoverDetachedTriggersFullExample() {
  return (
    <div class="row">
      <Popover.Trigger class="button" handle={demoPopover} payload="notifications">
        Notifications
      </Popover.Trigger>

      <Popover.Trigger class="button" handle={demoPopover} payload="activity">
        Activity
      </Popover.Trigger>

      <Popover.Trigger class="button" handle={demoPopover} payload="profile">
        Profile
      </Popover.Trigger>

      <Popover.Root handle={demoPopover}>
        {(state) => (
          <Popover.Portal>
            <Popover.Positioner sideOffset={8} class="popup-morph-positioner">
              <Popover.Popup class="popover popup-morph">
                <Popover.Arrow class="arrow" />

                <Popover.Viewport class="popup-morph-viewport">
                  <Switch>
                    <Match when={state.payload === 'notifications'}>
                      <NotificationsPanel />
                    </Match>
                    <Match when={state.payload === 'activity'}>
                      <ActivityPanel />
                    </Match>
                    <Match when={state.payload === 'profile'}>
                      <ProfilePanel />
                    </Match>
                  </Switch>
                </Popover.Viewport>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        )}
      </Popover.Root>
    </div>
  )
}

function NotificationsPanel() {
  return (
    <div class="popover-panel">
      <Popover.Title class="popover-title">Notifications</Popover.Title>
      <Popover.Description class="muted">You are all caught up. Good job!</Popover.Description>
    </div>
  )
}

function ProfilePanel() {
  return (
    <div class="popover-profile">
      <Popover.Title class="popover-title">Jason Eventon</Popover.Title>
      <img src={avatar} width="48" height="48" alt="" class="popover-profile-avatar" />
      <span class="muted">Pro plan</span>
      <div class="popover-profile-actions">
        <a href="#top">Profile settings</a>
        <a href="#top">Log out</a>
      </div>
    </div>
  )
}

function ActivityPanel() {
  return (
    <div class="popover-panel">
      <Popover.Title class="popover-title">Activity</Popover.Title>
      <Popover.Description class="muted">
        Nothing interesting happened recently.
      </Popover.Description>
    </div>
  )
}
