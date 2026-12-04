export function countRender(): void {
  if (typeof window === "undefined") return
  const target = window as { __k54Renders?: number }
  target.__k54Renders = (target.__k54Renders ?? 0) + 1
}
