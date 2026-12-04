import { useI18n } from "@hamur/i18n/react"

export default function Alternates() {
  const { absoluteLocalePath, allLocalePaths } = useI18n()
  return (
    <ul data-canonical={absoluteLocalePath("/about")}>
      {allLocalePaths("/about").map(({ code, language, url }) => (
        <li key={code} lang={language}>
          {url}
        </li>
      ))}
    </ul>
  )
}
