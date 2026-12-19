import { Component, signal } from '@angular/core'
import { BottomNavigation } from '@hamur/ui-angular/bottom-navigation'

@Component({
  selector: 'bottom-navigation-chat-example',
  imports: [BottomNavigation],
  template: `
    <div class="bottom-navigation-phone bottom-navigation-chat">
      <div #page class="bottom-navigation-messages" role="log" aria-label="Messages" tabindex="0">
        <div class="bottom-navigation-thread">
          @for (message of messages(); track $index) {
            <p
              class="bottom-navigation-message"
              [class.bottom-navigation-message-own]="message.own"
            >
              {{ message.text }}
            </p>
          }
        </div>
      </div>
      <form class="bottom-navigation-composer" (submit)="send($event)">
        <input
          class="input"
          name="message"
          aria-label="Message"
          placeholder="Message"
          autocomplete="off"
        />
        <button type="submit" class="button">Send</button>
      </form>
      <nav
        hamurBottomNavigationRoot
        class="bottom-navigation"
        aria-label="Main"
        collapseOnScroll="up"
        [scrollContainer]="page"
      >
        <ul hamurBottomNavigationList class="bottom-navigation-list">
          @for (entry of destinations; track entry.href) {
            <li hamurBottomNavigationItem class="bottom-navigation-item">
              <a
                hamurBottomNavigationLink
                class="bottom-navigation-link"
                [href]="entry.href"
                [active]="entry.active"
              >
                <span hamurBottomNavigationIcon class="bottom-navigation-icon">
                  <svg class="bottom-navigation-svg" viewBox="0 0 16 16" aria-hidden="true">
                    <path [attr.d]="entry.icon" />
                  </svg>
                </span>
                <span hamurBottomNavigationLabel class="bottom-navigation-label">{{
                  entry.label
                }}</span>
              </a>
            </li>
          }
        </ul>
      </nav>
    </div>
  `,
})
export default class Example {
  destinations = [
    { href: '#home', label: 'Home', icon: 'M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z', active: false },
    {
      href: '#search',
      label: 'Search',
      icon: 'M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.8 10.8 14 14',
      active: false,
    },
    {
      href: '#inbox',
      label: 'Inbox',
      icon: 'M2 9.5h3.5l1 2h3l1-2H14M2 9.5 4 3h8l2 6.5V13H2z',
      active: true,
    },
    {
      href: '#profile',
      label: 'Profile',
      icon: 'M8 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 13.5c.5-2.5 2.5-4 5.5-4s5 1.5 5.5 4',
      active: false,
    },
  ]
  messages = signal([
    { text: 'Morning! Did you see the new timetable?', own: false },
    { text: 'Not yet. Is the 6:40 train gone?', own: true },
    { text: 'Yes, they moved it to 6:55.', own: false },
    { text: 'Fine, that gives us more time.', own: true },
    { text: 'Are we still meeting at the station?', own: false },
    { text: 'Yes, 6:30 at the main entrance.', own: true },
    { text: 'Good. I will bring the tickets.', own: false },
    { text: 'Perfect. Is the café there open?', own: true },
    { text: 'It closes at seven, so we have time.', own: false },
    { text: 'Then coffee first.', own: true },
    { text: 'Deal. The train is on platform 4.', own: false },
    { text: 'Got it. See you soon.', own: true },
    { text: 'Running two minutes late.', own: false },
    { text: 'No problem, I am already here.', own: true },
  ])

  send(event: Event) {
    event.preventDefault()
    const form = event.currentTarget as HTMLFormElement
    const text = String(new FormData(form).get('message') ?? '').trim()
    if (text) this.messages.update((list) => [...list, { text, own: true }])
    form.reset()
  }
}
