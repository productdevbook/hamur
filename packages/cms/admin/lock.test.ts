import { expect, test } from "bun:test"
import { JSDOM } from "jsdom"
import { lockControl } from "./lock.ts"

const HTML = `<div id="field"><input id="text" aria-describedby="hint"><textarea readonly=""></textarea><input id="check" type="checkbox"><select><option>1</option></select><button>Bold</button><div id="host" contenteditable="true">Text</div></div>`

function locked() {
  const { window } = new JSDOM(`<!doctype html><body>${HTML}</body>`)
  const doc = window.document as unknown as Document
  const at = (id: string) => doc.getElementById(id)!
  const seen: string[] = []
  for (const name of ["click", "keydown", "paste", "beforeinput"])
    for (const element of at("field").children)
      element.addEventListener(name, () => void seen.push(`${name} ${element.id || element.localName}`))
  const fire = (id: string, event: Event) => [at(id).dispatchEvent(event), ...seen.splice(0)]
  const key = (name: string, more: object = {}) =>
    new window.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...more }) as unknown as Event
  const event = (name: string) => new window.Event(name, { bubbles: true, cancelable: true }) as unknown as Event
  return { doc, at, fire, key, event, unlock: lockControl(at("field"), "sign") }
}

test("a locked control is read-only with its description, and is as it was once it is unlocked", () => {
  const { doc, at, unlock } = locked()
  expect([at("text").hasAttribute("readonly"), at("text").getAttribute("aria-describedby")]).toEqual([
    true,
    "hint sign",
  ])
  expect(["contenteditable", "aria-readonly", "tabindex"].map((name) => at("host").getAttribute(name))).toEqual([
    "false",
    "true",
    "0",
  ])
  expect([...doc.querySelectorAll("[aria-disabled=true]")].map(({ localName }) => localName)).toEqual([
    "input",
    "select",
    "button",
  ])
  unlock()
  expect(doc.body.innerHTML).toBe(HTML)
})

test("what is in it does nothing, and a key that moves on or copies passes", () => {
  const { doc, fire, key, event, unlock } = locked()
  doc.querySelector("button")!.id = "bold"
  expect(fire("bold", event("click"))).toEqual([false])
  expect(fire("check", event("click"))).toEqual([false])
  expect(fire("check", key(" "))).toEqual([false])
  expect(fire("host", event("paste"))).toEqual([false])
  expect(fire("host", event("beforeinput"))).toEqual([false])
  expect(fire("host", key("Backspace"))).toEqual([true])
  expect(fire("text", event("click"))).toEqual([true, "click text"])
  expect(fire("text", key("Tab"))).toEqual([true, "keydown text"])
  expect(fire("text", key("c", { ctrlKey: true }))).toEqual([true, "keydown text"])
  expect(fire("host", key("b", { ctrlKey: true }))).toEqual([true])
  unlock()
  expect(fire("bold", event("click"))).toEqual([true, "click bold"])
})
