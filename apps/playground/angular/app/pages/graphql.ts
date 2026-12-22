import { Component, signal } from "@angular/core"
import { Link, injectData, read } from "@hamur/adapter-angular"
import { $graphql } from "hamur/app"
import { LikeNote } from "#hamur/graphql-operations"
import { loadGraphql } from "#server"

export const reads = { notes: read(loadGraphql) }

@Component({
  imports: [Link],
  template: `<main>
    <h1>GraphQL</h1>
    <ul>
      @for (note of notes(); track note.id) {
        <li>
          {{ note.text }} ({{ note.likes }} likes)
          <button type="button" (click)="like(note.id)">Like {{ note.id }}</button>
        </li>
      }
    </ul>
    @if (error()) {
      <p>{{ error() }}</p>
    }
    <nav>
      <a hamurLink="/">Home</a>
    </nav>
  </main>`,
})
export default class Graphql {
  readonly data = injectData(reads)
  readonly notes = signal(this.data().notes.map((note) => ({ ...note })))
  readonly error = signal("")

  async like(id: string): Promise<void> {
    this.error.set("")
    const { data, errors } = await $graphql(LikeNote, { id })
    if (errors) {
      this.error.set(errors[0]!.message)
      return
    }
    const updated = data!.likeNote
    this.notes.update((notes) => notes.map((note) => (note.id === updated.id ? updated : note)))
  }
}
