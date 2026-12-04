declare module "@cloudflare/puppeteer" {
  interface Page {
    goto(url: string, options?: { waitUntil?: "load" | "domcontentloaded" | "networkidle0" }): Promise<unknown>
    screenshot(options?: { type?: "png" | "jpeg" }): Promise<ArrayBuffer>
  }
  interface Browser {
    newPage(): Promise<Page>
    close(): Promise<void>
  }
  const puppeteer: { launch(binding: unknown): Promise<Browser> }
  export default puppeteer
}
