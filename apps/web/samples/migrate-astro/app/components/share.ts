export default function () {
  const onClick = async (event: MouseEvent) => {
    const button = (event.target as Element).closest<HTMLElement>("[data-share]")
    if (button) await navigator.share({ url: button.dataset.share })
  }
  document.addEventListener("click", onClick)
  return () => document.removeEventListener("click", onClick)
}
