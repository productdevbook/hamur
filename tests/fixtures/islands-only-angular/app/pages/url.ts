import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import type { PageMeta } from "hamur/app"
import Url from "#app/islands/vue/Url"

export const meta = { hydrate: "islands" } satisfies PageMeta

@Component({
  imports: [Island],
  templateUrl: "../templates/url.html",
})
export default class UrlPage {
  protected readonly url = Url
}
