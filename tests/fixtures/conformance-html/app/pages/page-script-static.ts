import CopyButton from "../components/CopyButton.ts"

export default function PageScriptStatic(): string {
  return `<main><h1>Page script static</h1>${CopyButton()}${CopyButton()}</main>`
}
