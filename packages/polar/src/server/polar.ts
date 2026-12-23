/// <reference path="../env.d.ts" />
import { accessToken, server, webhookSecret as secret } from "#hamur/polar/config"
import { DiagnosticError } from "hamur/server/internal"
import type { PolarAccess } from "./request.ts"
import { secretValue } from "./secrets.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

/** Polar itself: what a run without the fake asks. */
export const polar = { server, accessToken } as PolarAccess

export function webhookSecret(): string {
  if (!secret)
    throw new DiagnosticError(HAMUR_E7201, {
      subject: "polar.webhookSecret",
      expected: 'env("NAME")',
      shown: "undefined",
    })
  return String(secretValue("webhookSecret", secret))
}
