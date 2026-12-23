declare module "hamur" {
  interface HamurDevEvents {
    "notes:update": { file: string }
    "content:ping": { at: number }
    "content:pong": { at: number }
  }
}

export {}
