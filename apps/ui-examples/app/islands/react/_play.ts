import { propsOf, type PartProps } from '#examples/play.ts'

export const play = (part: string, own?: PartProps): PartProps => propsOf('react', part, own)
