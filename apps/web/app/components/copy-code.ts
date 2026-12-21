const COPIED_FOR = 1500

export default function () {
  const onClick = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return
    const copy = event.target.closest<HTMLButtonElement>("[data-copy]")
    const code = copy?.closest(".ds-code")?.querySelector("pre")
    if (copy && code) {
      void navigator.clipboard.writeText(code.textContent ?? "").then(
        () => {
          copy.textContent = "Copied"
          setTimeout(() => (copy.textContent = "Copy"), COPIED_FOR)
        },
        () => (copy.textContent = "Could not copy"),
      )
    }
  }
  document.addEventListener("click", onClick)
  return () => document.removeEventListener("click", onClick)
}
