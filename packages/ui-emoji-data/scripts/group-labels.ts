export const GROUP_IDS = [
  'smileys-emotion',
  'people-body',
  'animals-nature',
  'food-drink',
  'travel-places',
  'activities',
  'objects',
  'symbols',
  'flags',
] as const

export const GROUP_TYPES: Record<(typeof GROUP_IDS)[number], string> = {
  'smileys-emotion': 'smiley',
  'people-body': 'person',
  'animals-nature': 'animals_nature',
  'food-drink': 'food_drink',
  'travel-places': 'travel_places',
  activities: 'activities',
  objects: 'objects',
  symbols: 'symbols',
  flags: 'flags',
}
