import { DiagnosticError } from "hamur/server/internal"
import { useTestContext } from "hamur/test"
import { useTestLoader } from "hamur/test/internal"
import type { PolarApi } from "./polar-api.ts"
import type { DisputeStatus } from "./events.ts"
import type { ControlAnswer } from "./fake/control.ts"
import type { BenefitName, MeterName, ProductName } from "./index.ts"
import { HAMUR_E7201 } from "./diagnostics/HAMUR_E7201.ts"
import { HAMUR_E7218 } from "./diagnostics/HAMUR_E7218.ts"
import { HAMUR_E7225 } from "./diagnostics/HAMUR_E7225.ts"

/** The hand of a test on the fake Polar of the app under test. A customer is named by the ID the app knows them by. */
export interface FakePolar {
  benefit(
    name: BenefitName,
    options:
      { license: { activations?: number; usage?: number } } | { files: readonly { name: string; text: string }[] },
  ): Promise<void>
  /** Supply a response for an operation the fake does not implement, until reset. */
  answer<M extends keyof PolarApi, P extends keyof PolarApi[M] & string>(
    method: M,
    path: P,
    body: PolarApi[M][P] extends { result: infer Data } ? Data : never,
  ): Promise<void>
  /** Buys `product`, as a paid checkout does, with `tax` cents on top of the price. With `grant: false`, a one-time order is paid but its benefits are still waiting. */
  pay(
    customer: string,
    product: ProductName,
    options?: { quantity?: number; tax?: number; grant?: false },
  ): Promise<void>
  /** Gives the customer an ended card-free trial of a subscription product, ready to pay with `renew`. */
  endTrial(customer: string, product: ProductName): Promise<void>
  /** Ends the period of the customer's subscriptions: the next one is paid, and one that was cancelled is over. A payment that had failed is paid instead. */
  renew(customer: string): Promise<void>
  /** Ends the period with a card that is refused, so Polar takes the benefits away until `renew`. */
  failPayment(customer: string): Promise<void>
  /** Cancels at the end of the period, or with `now` at once. */
  cancel(customer: string, options?: { now?: boolean }): Promise<void>
  /** Moves the last payment through a dispute. */
  dispute(customer: string, product: ProductName, status: DisputeStatus): Promise<void>
  /** Gives back the last payment for `product`, all of it or `amount` cents; with `revoke` a one-time product is taken away too. */
  refund(customer: string, product: ProductName, options?: { amount?: number; revoke?: boolean }): Promise<void>
  /** Sends the webhooks that wait, such as those the app answered with an error. */
  deliver(): Promise<void>
  /** Keeps webhooks back until `releaseWebhooks`. */
  holdWebhooks(): Promise<void>
  /** Sends the webhooks that were kept back: each twice, the last one first, or none at all. */
  releaseWebhooks(options?: { twice?: boolean; reversed?: boolean; drop?: boolean }): Promise<void>
  /** The units of `meter` that Polar has counted. */
  usage(customer: string, meter: MeterName): Promise<number>
  /** Every call of the app to Polar fails with `status`, until `fail(null)` or `reset`. */
  fail(status: number | null): Promise<void>
  /** Makes the fake as slow as Polar: a payment is `confirmed` for that many answers, and the state is the old one for that many after a subscription was changed. */
  lag(options: { payment?: number; state?: number }): Promise<void>
  /** Deletes every customer, and lets webhooks and calls through again. */
  reset(): Promise<void>
}

const CONTROL = "/_hamur/polar/fake/control"

/** Sends a request to the app of `setup`, or to the one of the preload. */
async function send(init: RequestInit): Promise<Response> {
  let context: ReturnType<typeof useTestContext> | undefined
  try {
    context = useTestContext()
  } catch {}
  if (context) return context.fetch(CONTROL, init)
  let loader: Awaited<ReturnType<typeof useTestLoader>>
  try {
    loader = await useTestLoader()
  } catch (error) {
    throw new DiagnosticError(HAMUR_E7225, {}, { cause: error })
  }
  const app = (await loader.load("#hamur/server-entry")) as { fetch(request: Request): Promise<Response> }
  const base = loader.hamur.options.app.baseURL.replace(/\/+$/, "")
  return app.fetch(new Request(`http://localhost${base}${CONTROL}`, init))
}

async function call(method: keyof FakePolar, ...args: unknown[]): Promise<unknown> {
  const response = await send({
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ method, args }),
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new DiagnosticError(HAMUR_E7218, {
      problem: `has no fake in the app under test, which answered ${response.status} to fakePolar.${method}`,
    })
  }
  const answer = (await response.json()) as ControlAnswer
  if ("problem" in answer) throw new DiagnosticError(HAMUR_E7201, { ...answer.problem })
  return answer.result
}

/** Plays the buyer, the bank and the time of the fake Polar. Each method resolves once the app has answered the webhooks of what it did. */
export const fakePolar: FakePolar = {
  async benefit(name, options) {
    await call("benefit", name, options)
  },
  async answer(method, path, body) {
    await call("answer", method, path, body)
  },
  async pay(customer, product, options) {
    await call("pay", customer, product, options)
  },
  async endTrial(customer, product) {
    await call("endTrial", customer, product)
  },
  async renew(customer) {
    await call("renew", customer)
  },
  async failPayment(customer) {
    await call("failPayment", customer)
  },
  async cancel(customer, options) {
    await call("cancel", customer, options)
  },
  async dispute(customer, product, status) {
    await call("dispute", customer, product, status)
  },
  async refund(customer, product, options) {
    await call("refund", customer, product, options)
  },
  async deliver() {
    await call("deliver")
  },
  async holdWebhooks() {
    await call("holdWebhooks")
  },
  async releaseWebhooks(options) {
    await call("releaseWebhooks", options)
  },
  async usage(customer, meter) {
    return (await call("usage", customer, meter)) as number
  },
  async fail(status) {
    await call("fail", status)
  },
  async lag(options) {
    await call("lag", options)
  },
  async reset() {
    await call("reset")
  },
}
