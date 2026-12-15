export default function copyButtons() {
  const onClick = async (event: MouseEvent) => {
    const button = (event.target as Element).closest<HTMLElement>("[data-copy]")
    if (!button) return
    await navigator.clipboard.writeText(button.dataset.copy ?? "")
    button.dataset.copied = ""
  }
  document.addEventListener("click", onClick)
  return () => document.removeEventListener("click", onClick)
}
