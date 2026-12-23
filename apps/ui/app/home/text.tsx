/** A title of the copy: `\n` is a line break. */
export function Lines({ text }: { text: string }) {
  return text.split('\n').map((line, i) => (
    <span key={i}>
      {i > 0 && <br />}
      {line}
    </span>
  ))
}

/** A text of the copy: `**` makes its inside strong. */
export function Rich({ text }: { text: string }) {
  return text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))
}
