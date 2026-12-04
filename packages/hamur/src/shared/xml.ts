const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&apos;", '"': "&quot;" }

const ILLEGAL =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g

/** Text for an XML 1.0 element or attribute, with the characters XML forbids removed. */
export const escapeXml = (text: string): string =>
  text.replace(ILLEGAL, "").replace(/[&<>'"]/g, (char) => ESCAPES[char]!)

/** A CDATA section holding `text`; every `]]>` in it is written `]]]]><![CDATA[>`. */
export const cdata = (text: string): string =>
  `<![CDATA[${text.replace(ILLEGAL, "").replaceAll("]]>", "]]]]><![CDATA[>")}]]>`

export function absoluteUrl(origin: string, baseURL: string, path: string): string {
  return new URL(`${baseURL.replace(/\/+$/, "")}${path}`, origin).href
}

/** `new URL(value, <origin><baseURL>).href`, or `undefined` when `value` is not a URL. */
export function resolveUrl(origin: string, baseURL: string, value: string): string | undefined {
  try {
    return new URL(value, new URL(baseURL.endsWith("/") ? baseURL : `${baseURL}/`, origin)).href
  } catch {
    return undefined
  }
}
