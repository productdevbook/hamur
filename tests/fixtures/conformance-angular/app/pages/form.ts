import { Component, computed } from "@angular/core"
import {
  Form,
  injectAction,
  injectData,
  injectForm,
  injectNavigation,
  injectRouter,
  read,
} from "@hamur/adapter-angular"
import { saveForm, loadForm } from "#server"

export const reads = { form: read(loadForm) }

interface Result {
  errors?: { title?: string }
  saved?: string
}

@Component({
  imports: [Form],
  template: `<main>
    <h1>Form</h1>
    <p>Loads: {{ data().loads }}</p>
    <form [hamurForm]="saveForm">
      <input name="title" />
      <button>Save</button>
    </form>
    @if (saving.pending()) {
      <p>Saving…</p>
    }
    @if (save.pending()) {
      <p>Action pending</p>
    }
    @if (shown()?.errors?.title; as title) {
      <p>Error: {{ title }}</p>
    }
    @if (shown()?.saved; as saved) {
      <p>Saved: {{ saved }}</p>
    }
    <p>Revalidation: {{ navigation().revalidation ?? "idle" }}</p>
    <button type="button" (click)="router.refresh()">Reload</button>
  </main>`,
})
export default class FormPage {
  readonly saveForm = saveForm
  private readonly loaded = injectData(reads)
  readonly data = computed(() => this.loaded().form)
  readonly save = injectAction(saveForm)
  readonly saving = injectForm(saveForm)
  readonly navigation = injectNavigation()
  readonly router = injectRouter()
  readonly shown = computed(() => (this.save.failure()?.data ?? this.save.state()) as Result | undefined)
}
