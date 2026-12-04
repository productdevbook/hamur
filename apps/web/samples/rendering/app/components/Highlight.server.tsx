export default function Highlight({ code, lang }: { code: string; lang: string }) {
  return (
    <pre data-lang={lang}>
      <code>{code}</code>
    </pre>
  )
}
