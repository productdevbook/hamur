import { describe, expect, test } from "bun:test"
import { answerPreview, type PreviewDeps } from "./preview.ts"

function deps() {
  const calls: Array<{ template: string; props: Record<string, unknown> }> = []
  const value: PreviewDeps = {
    templates: ["Welcome"],
    async render(template, props) {
      calls.push({ template, props })
      return `<!doctype html><html><body><p>Hello ${String(props.name)}</p></body></html>`
    },
  }
  return { value, calls }
}

const post = (body: unknown) =>
  new Request("http://localhost/_hamur/devtools/api/mail/render", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  })

describe("answerPreview", () => {
  test("renders the template with the props and answers its html and text, sending nothing", async () => {
    const { value, calls } = deps()
    const response = await answerPreview(post({ template: "Welcome", props: { name: "Ada" } }), value)
    expect(response.status).toBe(200)
    const answer = (await response.json()) as { html: string; text: string }
    expect(answer.html).toContain("Hello Ada")
    expect(answer.text).toContain("Hello Ada")
    expect(calls).toEqual([{ template: "Welcome", props: { name: "Ada" } }])
  })

  test("an unknown template is 404", async () => {
    expect((await answerPreview(post({ template: "Nope" }), deps().value)).status).toBe(404)
  })

  test("a body that is not an object, and props that are not, are 400", async () => {
    expect((await answerPreview(post("{"), deps().value)).status).toBe(400)
    expect((await answerPreview(post([1]), deps().value)).status).toBe(400)
    expect((await answerPreview(post({ template: "Welcome", props: [] }), deps().value)).status).toBe(400)
  })

  test("another method is 405", async () => {
    expect((await answerPreview(new Request("http://localhost/x"), deps().value)).status).toBe(405)
  })

  test("a render error is 500 with its message", async () => {
    const response = await answerPreview(post({ template: "Welcome" }), {
      templates: ["Welcome"],
      render: () => Promise.reject(new Error("boom")),
    })
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: "boom" })
  })
})
