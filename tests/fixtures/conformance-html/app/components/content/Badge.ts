export default function Badge({ color, children = "" }: { color: string; children?: string }): string {
  return `<span class="badge" data-color="${color}">${children}</span>`
}
