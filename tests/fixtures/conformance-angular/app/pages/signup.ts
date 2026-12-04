import { Component, computed } from "@angular/core"
import { Form, injectForm } from "@hamur/adapter-angular"
import { actionSignup } from "#server"

@Component({
  imports: [Form],
  template: `<main>
    <h1>Signup</h1>
    <form [hamurForm]="actionSignup">
      <input
        [attr.name]="email().name"
        [attr.type]="email().type"
        [attr.value]="email().value"
        [attr.aria-invalid]="email()['aria-invalid']"
      />
      <input name="note" />
      @for (issue of issues(); track $index) {
        <p>Email: {{ issue.message }}</p>
      }
      <button>Join</button>
    </form>
    <p>Pending: {{ form.pending() }}</p>
    <p>Joined: {{ joined() }}</p>
  </main>`,
})
export default class Signup {
  readonly actionSignup = actionSignup
  readonly form = injectForm(actionSignup)
  readonly email = computed(() => this.form.fields.email.as("email"))
  readonly issues = computed(() => this.form.fields.email.issues())
  readonly joined = computed(() => ((this.form.result() as { ok?: boolean } | undefined)?.ok ? "yes" : "no"))
}
