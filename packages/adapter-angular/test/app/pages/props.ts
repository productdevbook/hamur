import { Component, input } from "@angular/core"

@Component({ template: `<p>Slug: {{ slug() }}</p>` })
export default class Props {
  readonly slug = input("")
}
