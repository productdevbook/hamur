import { Component } from '@angular/core'
import { Dialog } from '@hamur/ui-angular/dialog'

const CONTENT_SECTIONS = [
  {
    title: 'What a dialog is for',
    body: 'Use a dialog when you need the user to complete a focused task or read something important without navigating away. It opens on top of the page and returns focus back where it started when closed.',
  },
  {
    title: 'Anatomy at a glance',
    body: 'Root, Trigger, Portal, Backdrop, Viewport, Popup, Title, Description, Close. Keep the title short and the first paragraph specific so screen readers announce something meaningful.',
  },
  {
    title: 'Opening and closing',
    body: 'Control it using external state via the `open` and `onOpenChange` props, or let it manage state for you internally.',
  },
  {
    title: 'Keyboard and focus behavior',
    body: 'Focus moves inside the dialog when it opens. Tab and Shift+Tab loop within, and Esc requests close.',
  },
  {
    title: 'Accessible labeling',
    body: 'Set an explicit title and description using the `Dialog.Title` and `Dialog.Description` components.',
  },
  {
    title: 'Backdrop and page scrolling',
    body: 'The backdrop visually separates layers while background content is inert. Don’t rely on dimness alone—keep copy clear and buttons obvious so actions are easy to choose.',
  },
  {
    title: 'Portals and stacking',
    body: 'Dialogs render in a portal so they sit above the `isolation: isolate` app content and avoid local z-index wars.',
  },
  {
    title: 'Viewport overflow',
    body: 'Let long content overflow the bottom edge and reveal as you scroll the page container. Keep generous padding at the top and bottom so the dialog doesn’t feel jammed against the edges.',
  },
  {
    title: 'Nested dialogs and confirmations',
    body: 'If closing a dialog needs confirmation, open a child alert dialog rather than mutating the current one. The parent stays visible behind it; only the topmost layer should feel interactive.',
  },
  {
    title: 'Transitions that respect motion settings',
    body: 'Use small, fast transitions (opacity plus a few pixels of Y translation or scale). Subtle motion helps people notice what changed without slowing them down.',
  },
  {
    title: 'Controlled vs. uncontrolled',
    body: 'Controlled state is best when other parts of the page need to react to open/close. Uncontrolled is fine for local cases where only the dialog matters.',
  },
  {
    title: 'Close affordances',
    body: 'Always offer a visible close button in the corner. Don’t rely only on Esc or the backdrop for pointer outside presses. Touch screen readers and accessibility users benefit from a clear, targetable control to click to close the dialog.',
  },
  {
    title: 'Forms inside dialogs',
    body: 'Keep forms short; longer flows usually deserve a full page. Validate inline, keep button text specific (“Create project”), and disable destructive actions until the input is valid.',
  },
  {
    title: 'Content guidelines',
    body: 'Lead with the outcome (“Rename project?”) and follow with one or two short, concrete sentences. Avoid long prose; link out for details instead.',
  },
  {
    title: 'SSR and hydration notes',
    body: 'Because dialogs render in a portal, make sure your portal container exists on the client.',
  },
  {
    title: 'Mobile ergonomics',
    body: 'Use larger touch targets and keep the close button reachable with the thumb. Avoid full-screen modals unless the task truly needs a whole screen.',
  },
  {
    title: 'Theming and density',
    body: 'Match spacing and corner radius to your system. Use a slightly denser layout than pages so the dialog feels purpose-built, not like a mini web page.',
  },
  {
    title: 'Internationalization',
    body: 'Plan for longer text. Buttons can grow to two lines; titles should wrap gracefully. Keep destructive terms consistent across locales.',
  },
  {
    title: 'Performance',
    body: 'Children are mounted lazily when the dialog opens. If the dialog can reopen often, consider the `keepMounted` prop sparingly to perform the work only once on mount to avoid re-initializing complex React trees on each open.',
  },
  {
    title: 'When a popover is better',
    body: 'If the content is a small hint or a few quick actions anchored to a control, use a popover or menu instead of a dialog. Dialogs interrupt on purpose—use that sparingly.',
  },
  {
    title: 'Follow-up and cleanup',
    body: 'After a successful action, close the dialog and show confirmation in context (toast, inline message, or updated UI) so people can see the result of what they just did.',
  },
]

const RELATED_LINKS = [
  { href: '/docs?component=scroll-area', label: 'Scroll Area' },
  { href: '/docs?component=drawer', label: 'Drawer' },
  { href: '/docs?component=popover', label: 'Popover' },
] as const

@Component({
  selector: 'dialog-outside-scroll-example',
  imports: [Dialog],
  template: `
    <ng-container hamurDialogRoot>
      <button hamurDialogTrigger class="button">Open dialog</button>
      <ng-template hamurDialogPortal>
        <div hamurDialogBackdrop class="backdrop"></div>
        <div hamurDialogViewport class="outside-scroll-viewport">
          <div class="outside-scroll-content">
            <div hamurDialogPopup #popup class="outside-scroll-popup" [initialFocus]="popup">
              <div class="outside-scroll-header">
                <h2 hamurDialogTitle class="dialog-title">Dialog</h2>
                <p hamurDialogDescription class="muted">
                  This layout keeps an outer container scrollable while the dialog can extend past
                  the bottom edge.
                </p>
                <button
                  hamurDialogClose
                  class="icon-button outside-scroll-close"
                  aria-label="Close"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    stroke-linecap="square"
                    stroke-linejoin="round"
                    class="icon"
                  >
                    <path d="m2.5 2.5 11 11m-11 0 11-11" />
                  </svg>
                </button>
              </div>

              <div class="outside-scroll-body">
                @for (item of sections; track item.title) {
                  <section class="scroll-section">
                    <h3 class="scroll-section-title">{{ item.title }}</h3>
                    <p class="scroll-section-body">{{ item.body }}</p>
                  </section>
                }
              </div>

              <p class="muted">
                Related docs:
                @for (item of links; track item.href; let index = $index) {
                  {{ index > 0 ? ', ' : ''
                  }}<a class="footer-link" [href]="item.href">{{ item.label }}</a>
                }
                .
              </p>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly sections = CONTENT_SECTIONS
  readonly links = RELATED_LINKS
}
