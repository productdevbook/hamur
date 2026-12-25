export { default } from "./module.ts"
export type {
  PolarAccessGranted,
  PolarAccessRevoked,
  DisputeStatus,
  PolarOrderDisputed,
  PolarOrderPaid,
  PolarOrderRefunded,
} from "./events.ts"
export type { PolarConfig, PolarInterval, PolarProduct, PolarServer } from "./types.ts"

/** Filled in by typegen from the options of `polar()`: the names of its products, their benefits and its meters. */
export interface HamurPolar {}

type NameOf<K extends string> = HamurPolar extends Record<K, infer Name extends string> ? Name : string

/** A key of `polar.products`; `string` while typegen has written none. */
export type ProductName = NameOf<"product">

/** A benefit of one of `polar.products`; `string` while typegen has written none. */
export type BenefitName = NameOf<"benefit">

/** An entry of `polar.meters`; `string` while typegen has written none. */
export type MeterName = NameOf<"meter">
