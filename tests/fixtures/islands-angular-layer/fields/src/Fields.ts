import { Component, InjectionToken } from "@angular/core"
import { Base } from "./Base"

export const FIELDS = new InjectionToken<unknown>("fields")

@Component({
  selector: "fields-label",
  template: `<p id="fields-label">{{ label() }}</p>`,
  providers: [{ provide: FIELDS, useValue: Fields }],
})
export class Fields extends Base {
  private text: string | undefined

  protected create(): void {
    this.text = "Set from the base constructor"
  }

  label(): string {
    return this.text ?? "Lost after super()"
  }
}
