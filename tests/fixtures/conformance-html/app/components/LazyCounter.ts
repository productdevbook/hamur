export default function LazyCounter({ start }: { start: number }): string {
  return `<button type="button">lazy-count: ${start}</button>`
}
