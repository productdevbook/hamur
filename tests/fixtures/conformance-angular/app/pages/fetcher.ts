import { Component, computed } from "@angular/core"
import { Form, injectData, injectForm } from "@hamur/adapter-angular"
import { likeFetcher } from "#server"

@Component({
  imports: [Form],
  template: `<main>
    <h1>Fetcher</h1>
    <p>Likes: {{ data().likes }}</p>
    <form [hamurForm]="likeFetcher" instance="like">
      <button>Like</button>
    </form>
    <p>Like state: {{ runs.for("like").pending() ? "submitting" : "idle" }}</p>
    <form [hamurForm]="likeFetcher" instance="first">
      <input type="hidden" name="wait" value="800" />
      <button>Slow first</button>
    </form>
    <form [hamurForm]="likeFetcher" instance="second">
      <input type="hidden" name="wait" value="800" />
      <button>Slow second</button>
    </form>
    <p>Fetchers: {{ running() }}</p>
  </main>`,
})
export default class Fetcher {
  readonly likeFetcher = likeFetcher
  readonly data = injectData<{ likes: number }>()
  readonly runs = injectForm(likeFetcher)
  readonly running = computed(
    () => ["like", "first", "second"].filter((instance) => this.runs.for(instance).pending()).length,
  )
}
