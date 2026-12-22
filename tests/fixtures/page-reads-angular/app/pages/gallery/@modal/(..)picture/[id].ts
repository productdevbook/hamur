import { Component } from "@angular/core"
import { injectData, param, read } from "@hamur/adapter-angular"
import { getSection } from "#server"

export const reads = { section: read(getSection, { id: param("id") }) }

@Component({
  template: `<p>Over the gallery: {{ data().section.name }}</p>`,
})
export default class PictureModal {
  readonly data = injectData(reads)
}
