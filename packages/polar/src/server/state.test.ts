import { describe, expect, test } from "bun:test"
import { customerState, PERSON, subscriptionRow } from "../../../../tests/utils/polar.ts"
import { checkAt, emptyState, following, stateOf } from "./state.ts"

const AT = new Date("2027-01-10T10:00:00.000Z")
const hours = (count: number) => new Date(AT.getTime() + count * 3_600_000)

const meter = { id: "m1", external_meter_id: "api-calls", consumed_units: 12.5, credited_units: 100, balance: 87.5 }

describe("a customer state of Polar", () => {
  test("is kept with every benefit, subscription and meter that has a name, and with nothing about the person", () => {
    const state = stateOf(
      customerState("u1", {
        benefits: ["pro", "of-another-app", null],
        subscriptions: [subscriptionRow(), subscriptionRow({ id: "sub-2", external_product_id: null })],
        meters: [meter, { ...meter, external_meter_id: null }],
      }),
    )
    const subscription = {
      id: "sub-1",
      product: "pro-monthly",
      status: "active",
      amount: 1000,
      currency: "usd",
      interval: "month",
      periodEnd: "2027-01-31T10:00:00.000Z",
      cancelled: false,
      endsAt: null,
      trialEnd: null,
    }
    expect(state as unknown).toEqual({
      benefits: [
        { benefitId: null, licenseKey: null, grant: "grant-1", benefit: "pro" },
        { benefitId: null, licenseKey: null, grant: "grant-2", benefit: "of-another-app" },
      ],
      subscriptions: [subscription, { ...subscription, id: "sub-2", product: null }],
      meters: [{ meter: "api-calls", used: 12.5, included: 100, balance: 87.5 }],
    })
    for (const value of Object.values(PERSON)) expect(JSON.stringify(state)).not.toContain(value)
  })

  test("file grants keep their member even without seats and mark a missing member as read", () => {
    const row = customerState("u1", { benefits: ["pro"] })
    const grant = { ...row.granted_benefits[0]!, benefit_type: "downloadables" }
    const read = (member_id: string | null) =>
      stateOf({ ...row, granted_benefits: [{ ...grant, member_id }] })?.benefits[0]
    expect(read(null)?.benefitId).toBeNull()
    expect(read("m")).toMatchObject({ benefitId: grant.benefit_id, member: "m" })
  })

  test("of a deleted customer is empty", () => {
    expect(stateOf(customerState("u1", { benefits: ["pro"], deleted_at: "2027-01-01T00:00:00Z" }))).toEqual(
      emptyState(),
    )
  })

  test("without a list, or with a grant that cannot be read, is no state and never an empty one", () => {
    const whole = customerState("u1", { benefits: ["pro"], subscriptions: [subscriptionRow()] })
    for (const field of ["granted_benefits", "active_subscriptions", "active_meters"])
      expect(stateOf({ ...whole, [field]: undefined }), field).toBeUndefined()
    const { external_benefit_id: _, ...unnamed } = whole.granted_benefits[0]!
    expect(stateOf({ ...whole, granted_benefits: [unnamed] })).toBeUndefined()
    expect(
      stateOf(customerState("u1", { subscriptions: [subscriptionRow({ current_period_end: "soon" })] })),
    ).toBeUndefined()
    for (const value of [undefined, null, "state", []]) expect(stateOf(value)).toBeUndefined()
  })
})

describe("the next look at Polar", () => {
  const holding = (fields: Record<string, unknown> = {}) =>
    stateOf(customerState("u1", { benefits: ["pro"], subscriptions: [subscriptionRow(fields)] }))!

  test("is a day later, or an hour after what ends first", () => {
    expect(checkAt(holding(), AT)).toEqual(hours(24))
    expect(checkAt(holding({ current_period_end: hours(3).toISOString() }), AT)).toEqual(hours(4))
    expect(checkAt(holding({ trial_end: hours(2).toISOString() }), AT)).toEqual(hours(3))
    expect(checkAt(holding({ ends_at: hours(1).toISOString() }), AT)).toEqual(hours(2))
    expect(checkAt(holding({ current_period_end: hours(-2).toISOString() }), AT)).toEqual(hours(24))
  })

  test("comes for 30 days after a customer lost everything, and never for one who had nothing", () => {
    expect(checkAt(following(undefined, emptyState(), AT), AT)).toBeNull()
    expect(checkAt(following(emptyState(), emptyState(), AT), AT)).toBeNull()
    const lost = following(holding(), emptyState(), AT)
    expect(checkAt(lost, AT)).toEqual(hours(24))
    const later = hours(29 * 24)
    expect(checkAt(following(lost, emptyState(), later), later)).toEqual(hours(30 * 24))
    const last = hours(30 * 24)
    expect(checkAt(following(lost, emptyState(), last), last)).toBeNull()
    expect(following(lost, holding(), last).emptySince).toBeUndefined()
  })
})
