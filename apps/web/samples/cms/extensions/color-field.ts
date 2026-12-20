import type { CmsFieldElement, CmsFieldInfo } from "@hamur/cms/client"

export default class ColorField extends HTMLElement implements CmsFieldElement<string> {
  field?: CmsFieldInfo
  #input = document.createElement("input")

  get value(): string | undefined {
    return this.#input.value
  }
  set value(color: string | undefined) {
    this.#input.type = "color"
    if (color !== undefined) this.#input.value = color
  }

  connectedCallback() {
    this.#input.setAttribute("aria-label", this.field?.label ?? "Color")
    this.append(this.#input)
  }
}
