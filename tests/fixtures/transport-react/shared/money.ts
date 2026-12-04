export class Money {
  constructor(
    readonly cents: number,
    readonly currency: string,
  ) {}

  format(): string {
    return `${(this.cents / 100).toFixed(2)} ${this.currency}`
  }
}

export class Tag {
  constructor(readonly label: string) {}
}
