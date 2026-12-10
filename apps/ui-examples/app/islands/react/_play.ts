import { propsOf, type PartProps } from '#examples/play'

export const play = (part: string, own?: PartProps): PartProps => propsOf('react', part, own)
