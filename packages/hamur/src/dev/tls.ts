import { ConfigError } from "../config/errors.ts"
import { join, resolve } from "node:path"
import type { DevServerHttps } from "../config/types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const pem = (value: unknown, rootDir: string, name: string): string | Bun.BunFile => {
  if (typeof value !== "string" || !value)
    throw new ConfigError(
      "HAMUR_E1315",
      diagnostic("HAMUR_E1315", { field: `.${name}`, what: "PEM text or a file path" }),
    )
  return value.includes("-----BEGIN") ? value : Bun.file(resolve(rootDir, value))
}

/** `devServer.https` as `Bun.serve` TLS options; `undefined` when HTTPS is off, the dev certificate in `certDir` for `true`. */
export function devTls(
  https: DevServerHttps | boolean | undefined,
  rootDir: string,
  certDir: string,
): Bun.TLSOptions | undefined {
  if (https === undefined || https === false) return undefined
  if (https === true) return { key: Bun.file(join(certDir, "key.pem")), cert: Bun.file(join(certDir, "cert.pem")) }
  if (https === null || typeof https !== "object")
    throw new ConfigError(
      "HAMUR_E1315",
      diagnostic("HAMUR_E1315", { field: "", what: "a boolean or { key, cert, ca?, passphrase? }" }),
    )
  return {
    key: pem(https.key, rootDir, "key"),
    cert: pem(https.cert, rootDir, "cert"),
    ...(https.ca === undefined ? {} : { ca: pem(https.ca, rootDir, "ca") }),
    ...(https.passphrase === undefined ? {} : { passphrase: https.passphrase }),
  }
}

/** Whether `hamur dev` serves the dev certificate: `--https` or `devServer.https: true`, unless the config gives `{ key, cert }`. */
export const usesDevCertificate = (https: DevServerHttps | boolean | undefined, flag: boolean | undefined): boolean =>
  https === true || (flag === true && (https === undefined || https === false))

/** `<buildDir>/dev/cert/`. */
export const devCertDir = (buildDir: string): string => join(buildDir, "dev", "cert")
