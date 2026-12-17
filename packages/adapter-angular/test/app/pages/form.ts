import { Component, computed } from "@angular/core"
import type { Handler } from "hamur/adapter"
import {
  Form,
  injectAction,
  injectForm,
  injectFormStatus,
  injectOptimistic,
  injectSyncedState,
} from "../../../src/index.ts"

export const save = Object.assign(async (input: { title?: string }) => `saved ${input.title}`, {
  id: "f0rm",
  method: "POST",
}) as unknown as Handler<{ title?: string }, string>

@Component({
  selector: "form-status",
  template: `<p>Form pending: {{ status().pending }}</p>
    <p>Form action: {{ status().action ?? "none" }}</p>`,
})
class FormStatusProbe {
  readonly status = injectFormStatus()
}

@Component({
  imports: [Form, FormStatusProbe],
  template: `<main>
    <p>Pending: {{ action.pending() }}</p>
    <p>Last: {{ action.state() ?? "none" }}</p>
    <p>Failure: {{ failure() }}</p>
    <p>Result: {{ form.result() ?? "none" }}</p>
    <p>Form runs: {{ form.pending() }} {{ form.for("row").pending() }}</p>
    <p>Optimistic: {{ optimistic() }}</p>
    <p>Outside: {{ outside().pending }}</p>
    <p>Synced: {{ synced() }}</p>
    <form [hamurForm]="save" id="fn"><input name="title" /><form-status /></form>
    <form [hamurForm]="save" instance="row 1" id="instance"></form>
    <form
      hamurForm
      id="page"
      replace
      reset
      reloadDocument
      restore="false"
      refresh="false"
      scroll="false"
      keepFocus
      [viewTransition]="{ types: ['slide'] }"
      encType="multipart/form-data"
    ></form>
    <form hamurForm="/search" id="search"></form>
  </main>`,
})
export default class FormPage {
  readonly save = save
  readonly action = injectAction(save)
  readonly form = injectForm(save)
  readonly optimistic = injectOptimistic(
    () => 1,
    (current, pending: unknown[]) => current + pending.length,
  )
  readonly outside = injectFormStatus()
  readonly synced = injectSyncedState("form:count", 3)
  readonly failure = computed(() => {
    const failure = this.action.failure()
    return failure ? `${failure.status} ${(failure.data as { error: string }).error}` : "none"
  })
}
