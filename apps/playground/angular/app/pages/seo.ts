import { Component } from "@angular/core"
import { injectSeoMeta } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>SEO</h1>
    <p>View the page source for the description and the canonical link.</p>
    <p><a href="/robots.txt">robots.txt</a> <a href="/sitemap.xml">sitemap.xml</a></p>
  </main>`,
})
export default class Seo {
  constructor() {
    injectSeoMeta({
      title: "SEO",
      description: "Search tags and a canonical link.",
      ogTitle: "SEO in Hamur",
    })
  }
}
