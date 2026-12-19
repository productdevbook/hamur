import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import type { SetupState } from "../src/server/admin/shell.ts"
import { mountSetup } from "./setup.ts"

const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

function mount(setup: SetupState["setup"], answers: Response[]) {
  const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
    url: "https://a.test/admin/setup",
  })
  const doc = window.document as unknown as Document
  const calls: unknown[] = []
  const gone: string[] = []
  mountSetup(
    doc,
    { base: "/admin", setup },
    async (to, init) => {
      calls.push([to, JSON.parse(String(init!.body))])
      return answers.shift()!
    },
    (to) => gone.push(to),
  )
  const field = (name: string) => doc.querySelector<HTMLInputElement>(`[name=${name}]`)
  const send = async () => {
    doc.querySelector("form")!.dispatchEvent(new window.Event("submit", { cancelable: true }) as unknown as Event)
    await settle()
  }
  return { doc, calls, gone, field, send }
}

test("the setup page sends the name, the code and the sample content, says a refusal and opens the admin once the site is made", async () => {
  const { doc, calls, gone, field, send } = mount({ code: true, sample: true }, [
    Response.json({ message: "The setup code is wrong." }, { status: 403 }),
    Response.json({ url: "/admin" }, { status: 201 }),
  ])
  field("name")!.value = "Ada"
  field("code")!.value = " 0f "
  await send()
  expect([doc.querySelector("[role=status]")!.textContent, gone]).toEqual(["The setup code is wrong.", []])
  expect(doc.querySelector("button")!.disabled).toBe(false)
  field("sample")!.checked = false
  await send()
  expect(calls).toEqual([
    ["/admin/api/setup", { name: "Ada", code: "0f", sample: true }],
    ["/admin/api/setup", { name: "Ada", code: "0f", sample: false }],
  ])
  expect(gone).toEqual(["/admin"])
})

test("a setup that is run again shows its name, and one that needs no code and takes no sample content asks for neither", async () => {
  const { calls, field, send } = mount({ name: "Ada's site", code: false, sample: false }, [
    Response.json({ url: "/admin" }, { status: 201 }),
  ])
  expect([field("name")!.value, field("code"), field("sample")]).toEqual(["Ada's site", null, null])
  await send()
  expect(calls).toEqual([["/admin/api/setup", { name: "Ada's site", sample: false }]])
})
