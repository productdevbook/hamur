/**
 * What a limit counts a visitor by: the IPv4 address, or the first 64 bits of an IPv6 address, since one connection has all the addresses below
 * them. A port is left out, and a text that is no address is taken as it is.
 */
export function senderOf(address: string): string {
  const text = address
    .trim()
    .replace(/^\[([^\]]*)\](?::\d+)?$/, "$1")
    .replace(/%.*$/, "")
  const v4 = /^(\d+\.\d+\.\d+\.\d+)(?::\d+)?$/.exec(text)?.[1]
  if (v4 !== undefined) return v4
  const host = text.includes(":") ? URL.parse(`http://[${text}]/`)?.hostname : undefined
  if (host === undefined) return text
  const [head = "", tail] = host.slice(1, -1).split("::")
  const [first, last] = [head, tail ?? ""].map((part) => (part === "" ? [] : part.split(":"))) as [string[], string[]]
  const groups = [...first, ...Array<string>(8 - first.length - last.length).fill("0"), ...last]
  if (groups.slice(0, 6).join(":") === "0:0:0:0:0:ffff")
    return groups
      .slice(6)
      .flatMap((group) => [Number.parseInt(group, 16) >> 8, Number.parseInt(group, 16) & 255])
      .join(".")
  return `${groups.slice(0, 4).join(":")}::/64`
}
