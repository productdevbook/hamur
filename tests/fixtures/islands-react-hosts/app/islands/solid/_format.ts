export default function format(label: string, count: number) {
  return count < 0 ? "solid-format: a count below zero" : `${label} ${count}`
}
