const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ENTITIES[char]!)
}

export function Card({ title, text }: { title: string; text: string }): string {
  return `<section class="acme-card"><h2>${escapeHtml(title)}</h2><p>${escapeHtml(text)}</p></section>`
}
