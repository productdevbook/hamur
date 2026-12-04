export interface TrustedHTML {
  readonly __brand: "TrustedHTML"
}
export interface TrustedScript {
  readonly __brand: "TrustedScript"
}
export interface TrustedScriptURL {
  readonly __brand: "TrustedScriptURL"
}

interface HamurPolicy {
  createHTML(value: string): TrustedHTML
  createScript(value: string): TrustedScript
  createScriptURL(value: string): TrustedScriptURL
}

interface TrustedTypePolicyFactory {
  createPolicy(
    name: string,
    rules: {
      createHTML(value: string): string
      createScript(value: string): string
      createScriptURL(value: string): string
    },
  ): HamurPolicy
}

let policy: HamurPolicy | null | undefined

/** The policy `hamur`, created on first use; `null` where the browser has no Trusted Types. Only a build with the define holds it. */
const hamurPolicy: () => HamurPolicy | null =
  (import.meta as { trustedTypes?: boolean }).trustedTypes === true
    ? () => {
        if (policy !== undefined) return policy
        const factory = (globalThis as { trustedTypes?: TrustedTypePolicyFactory }).trustedTypes
        const pass = (value: string) => value
        policy = factory
          ? factory.createPolicy("hamur", { createHTML: pass, createScript: pass, createScriptURL: pass })
          : null
        return policy
      }
    : () => null

export function trustedHTML(value: string): string | TrustedHTML {
  if ((import.meta as { trustedTypes?: boolean }).trustedTypes !== true) return value
  return hamurPolicy()?.createHTML(value) ?? value
}

export function trustedScript(value: string): string | TrustedScript {
  if ((import.meta as { trustedTypes?: boolean }).trustedTypes !== true) return value
  return hamurPolicy()?.createScript(value) ?? value
}

export function trustedScriptURL(value: string): string | TrustedScriptURL {
  if ((import.meta as { trustedTypes?: boolean }).trustedTypes !== true) return value
  return hamurPolicy()?.createScriptURL(value) ?? value
}

const elements = new Map<string, object>()

/** An event handler content attribute of `tag`: `on` and a letter, and an event handler property of such an element where a document exists. */
function isEventHandler(tag: string, attribute: string): boolean {
  if (!/^on[a-z]/.test(attribute)) return false
  const document = (globalThis as { document?: { createElement(tag: string): object } }).document
  if (!document) return true
  let element = elements.get(tag)
  if (element === undefined) elements.set(tag, (element = document.createElement(tag)))
  return attribute in element
}

/** The kind the browser asks for on `tag`'s attribute `name` (Trusted Types, "Get Trusted Types-compliant attribute value"). */
export function trustedAttribute(
  tag: string,
  name: string,
  value: string,
): string | TrustedHTML | TrustedScript | TrustedScriptURL {
  if ((import.meta as { trustedTypes?: boolean }).trustedTypes !== true) return value
  const element = tag.toLowerCase()
  const attribute = name.toLowerCase()
  if (isEventHandler(element, attribute)) return trustedScript(value)
  if (element === "script" && attribute === "src") return trustedScriptURL(value)
  if (element === "iframe" && attribute === "srcdoc") return trustedHTML(value)
  return value
}

/** `hamur dev`, whose policy is Report-Only: the warning for a Trusted Types violation a build would throw on; `undefined` for another directive. */
export function trustedTypesWarning({
  violatedDirective,
  sample,
}: {
  violatedDirective: string
  sample: string
}): string | undefined {
  if (violatedDirective === "trusted-types")
    return `Trusted Types: the policy "${sample}" is not in the trusted-types list, so a build refuses it; add it to server.csp.trustedTypes: { policies: [...] }`
  if (violatedDirective !== "require-trusted-types-for") return undefined
  const script = /script/i.test(sample)
    ? " React and Preact write a <script> element rendered on the client as strings, which Trusted Types blocks; add the script with useHead({ script })."
    : ""
  return `Trusted Types: a string reached a sink (${sample}); a build with server.csp.trustedTypes throws here.${script}`
}
