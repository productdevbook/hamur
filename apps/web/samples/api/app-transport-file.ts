import type { Transport } from "hamur/app"

export class Money {
  constructor(
    readonly cents: number,
    readonly currency: string,
  ) {}
}

export const transport = {
  Money: {
    encode: (value) => value instanceof Money && [value.cents, value.currency],
    decode: ([cents, currency]) => new Money(cents, currency),
  },
} satisfies Transport
