import { highlight } from "../../lib/code.ts"
import { addCommand, answer, configCode } from "../../lib/module-setup.ts"
import { all, one, pickOne } from "../utils/dom.ts"

/** The modules that are pressed as one command and one config, and which modules run with a library. */
export default () => {
  const box = one("[data-modules]")
  const command = one("[data-module-command]", box)
  const said = one("[data-module-said]", box)
  const config = one("[data-module-config] code", box)
  const pages = one("[data-module-pages]", box)
  box.addEventListener("click", ({ target }) => {
    const key = target instanceof Element ? target.closest<HTMLElement>("[data-module]") : null
    if (!key) return
    key.setAttribute("aria-pressed", String(key.getAttribute("aria-pressed") !== "true"))
    const pressed = all("[data-module][aria-pressed=true]", box)
    const picked = pressed.map(({ dataset }) => ({
      name: dataset.module!,
      kind: dataset.kind!,
      options: dataset.options,
      needs: dataset.needs!.split(" ").filter(Boolean),
      only: dataset.only,
    }))
    command.textContent = addCommand(picked)
    said.textContent = answer(picked)
    config.innerHTML = highlight(configCode(picked.some(({ only }) => only) ? [] : picked), "ts")
    const links = pressed.map(({ dataset }) => `<a href="${dataset.page}">${dataset.module}</a>`)
    pages.innerHTML = links.length
      ? `Read about ${[links.slice(0, -1).join(", "), links.at(-1)].filter(Boolean).join(" and ")}.`
      : ""
  })
  const modules = all("[data-libraries]")
  pickOne(one("[data-fit]"), (key) => {
    const fits = modules.filter((module) => {
      const does = module.dataset.libraries!.split(" ").includes(key.dataset.libraryKey!)
      module.toggleAttribute("data-no", !does)
      return does
    })
    one("[data-fit-say]").textContent =
      `${fits.length} of ${modules.length} modules run with ${key.textContent}.${fits.length < modules.length ? " The dashed ones do not." : ""}`
  })
}
