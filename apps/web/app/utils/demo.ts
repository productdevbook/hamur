export const one = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!
export const all = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
]
/** Writes a text into every element of the selector. */
export const say = (selector: string, text: string | number) =>
  all(selector).forEach((element) => (element.textContent = String(text)))
export const demo = (name: string) => one(`[data-demo=${name}]`)

export function setStatus(root: ParentNode, code: number): void {
  const status = one("[data-status]", root)
  status.textContent = String(code)
  status.className = `stat ${code < 400 ? "ok" : "bad"}`
}

/** Plays the short animation of an answer again. */
export function pop(element: HTMLElement): void {
  element.classList.remove("pop")
  void element.offsetWidth
  element.classList.add("pop")
}

export const onSubmit = (form: HTMLElement, run: () => void) =>
  form.addEventListener("submit", (event) => {
    event.preventDefault()
    run()
  })
