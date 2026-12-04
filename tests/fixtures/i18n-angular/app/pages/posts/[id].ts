import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"
import { TPipe } from "@hamur/i18n/angular"

@Component({
  imports: [TPipe],
  template: `<main>
    <h1>{{ "posts.title" | t }}</h1>
    <p>Post {{ data().id }}</p>
    <p>Loader: {{ data().greeting }}</p>
  </main>`,
})
export default class Post {
  protected readonly data = injectData<{ id: string; greeting: string }>()
}
