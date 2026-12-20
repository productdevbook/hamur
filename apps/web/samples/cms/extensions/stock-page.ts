import type { CmsAdminContext, CmsPageElement } from "@hamur/cms/client"

export default class StockPage extends HTMLElement implements CmsPageElement {
  admin?: CmsAdminContext

  async connectedCallback() {
    const answer = await fetch("/api/stock")
    this.textContent = answer.ok ? await answer.text() : "The stock could not be read."
  }
}
