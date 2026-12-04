import {
  ApplicationRef,
  Component,
  ElementRef,
  PLATFORM_ID,
  PendingTasks,
  inject,
  signal,
  viewChild,
} from "@angular/core"
import type { Handler } from "hamur/adapter"
import { enhancedOptions } from "../../../../hamur/src/app/forms.ts"
import { Form } from "../../../src/index.ts"

const handler = (id: string) =>
  Object.assign(
    async () => {
      probe.calls.push(id)
      return id
    },
    { id, method: "POST" },
  ) as unknown as Handler<unknown, string>

export const create = handler("create")
export const update = handler("update")

export const probe: { calls: string[]; steps: Array<{ action: string | null; call: boolean }> } = {
  calls: [],
  steps: [],
}

@Component({
  imports: [Form],
  providers: [{ provide: PLATFORM_ID, useValue: "browser" }],
  template: `<form [hamurForm]="current()" #form><button>Save</button></form>`,
})
export default class FormSwap {
  readonly current = signal<Handler<unknown, string> | string>("/search")
  private readonly form = viewChild.required<string, ElementRef<HTMLFormElement>>("form", { read: ElementRef })

  constructor() {
    const done = inject(PendingTasks).add()
    const appRef = inject(ApplicationRef)
    const step = () => {
      const element = this.form().nativeElement
      const options = enhancedOptions(element)
      probe.steps.push({ action: element.getAttribute("action"), call: typeof options?.call === "function" })
      return options
    }
    void (async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
      step()
      this.current.set(create)
      appRef.tick()
      step()
      this.current.set(update)
      appRef.tick()
      await step()?.call?.({}, new FormData())
    })().finally(done)
  }
}
