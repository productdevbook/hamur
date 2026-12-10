export abstract class Base {
  constructor() {
    this.create()
  }

  protected abstract create(): void
}
