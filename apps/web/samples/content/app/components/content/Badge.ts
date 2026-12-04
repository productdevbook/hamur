const COLORS = new Set(["gray", "green", "red"])

export default function Badge({ color = "gray", children = "" }: { color?: string; children?: string }): string {
  return `<span class="badge badge-${COLORS.has(color) ? color : "gray"}">${children}</span>`
}
