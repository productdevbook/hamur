import { Component, signal } from '@angular/core'
import { LinkCard } from '@hamur/ui-angular/link-card'

@Component({
  selector: 'link-card-router-example',
  imports: [LinkCard],
  template: `
    <div class="stack">
      <p class="muted">Route {{ path() }}</p>
      @for (post of posts; track post.path) {
        <article hamurLinkCardRoot class="link-card">
          <h3 class="link-card-title">
            <a
              hamurLinkCardLink
              class="link-card-link"
              [href]="post.path"
              (click)="navigate($event, post.path)"
              >{{ post.title }}</a
            >
          </h3>
          <p class="link-card-text">{{ post.text }}</p>
        </article>
      }
    </div>
  `,
})
export default class Example {
  posts = [
    {
      path: '/posts/tides',
      title: 'Reading a tide table',
      text: 'Heights are measured from chart datum.',
    },
    {
      path: '/posts/knots',
      title: 'Three knots worth knowing',
      text: 'A bowline, a clove hitch and a figure of eight.',
    },
  ]
  path = signal('/posts')
  navigate(event: MouseEvent, to: string) {
    if (event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    this.path.set(to)
  }
}
