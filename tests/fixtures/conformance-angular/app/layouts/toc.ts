import { Component, computed } from "@angular/core"
import { Outlet, injectMarkdownPage } from "@hamur/adapter-angular"

@Component({
  imports: [Outlet],
  template: `<div>
    <header>Toc layout</header>
    <p>Frontmatter title: {{ title() }}</p>
    <p>Toc: {{ toc() }}</p>
    <hamur-outlet />
  </div>`,
})
export default class TocLayout {
  private readonly page = injectMarkdownPage()
  readonly title = computed(() => this.page()?.frontmatter["title"])
  readonly toc = computed(() =>
    this.page()
      ?.toc.map((link) => link.text)
      .join("|"),
  )
}
