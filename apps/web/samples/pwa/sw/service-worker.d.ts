declare module "#hamur/service-worker" {
  export interface ServiceWorkerFile {
    url: string
    revision: string
    size: number
  }
  export const buildId: string
  export const baseURL: string
  export const revision: string
  export const immutable: readonly ServiceWorkerFile[]
  export const publicFiles: readonly ServiceWorkerFile[]
  export const prerendered: readonly ServiceWorkerFile[]
  export function precache(options?: { maxFileSize?: number; maxAnswers?: number }): void
}
