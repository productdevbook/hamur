import type { Transport } from "hamur/app"
import { Money } from "../shared/money.ts"

export const transport = {
  Money: {
    encode: (value) => value instanceof Money && { c: value.cents, a: value.currency },
    decode: (data: { c: number; a: string }) => new Money(data.c, data.a),
  },
} satisfies Transport
