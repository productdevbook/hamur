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

const ENGLISH = ['Smileys & Emotion', 'People & Body', 'Animals & Nature', 'Food & Drink', 'Travel & Places', 'Activities', 'Objects', 'Symbols', 'Flags']

// CLDR has no names for Unicode's nine groups (its character labels merge smileys and people), so the labels live here.
export const GROUP_LABELS: Record<string, readonly string[]> = {
  en: ENGLISH,
  de: ['Smileys & Emotionen', 'Menschen & Körper', 'Tiere & Natur', 'Essen & Trinken', 'Reisen & Orte', 'Aktivitäten', 'Objekte', 'Symbole', 'Flaggen'],
  es: ['Caras y emociones', 'Personas y cuerpo', 'Animales y naturaleza', 'Comida y bebida', 'Viajes y lugares', 'Actividades', 'Objetos', 'Símbolos', 'Banderas'],
  fr: ['Smileys et émotions', 'Personnes et corps', 'Animaux et nature', 'Nourriture et boissons', 'Voyages et lieux', 'Activités', 'Objets', 'Symboles', 'Drapeaux'],
  ja: ['スマイリーと感情', '人と体', '動物と自然', '食べ物と飲み物', '旅行と場所', 'アクティビティ', '物', '記号', '旗'],
  pt: ['Rostos e emoções', 'Pessoas e corpo', 'Animais e natureza', 'Comidas e bebidas', 'Viagens e lugares', 'Atividades', 'Objetos', 'Símbolos', 'Bandeiras'],
  tr: ['Yüzler ve duygular', 'İnsanlar ve vücut', 'Hayvanlar ve doğa', 'Yiyecek ve içecek', 'Seyahat ve yerler', 'Etkinlikler', 'Nesneler', 'Simgeler', 'Bayraklar'],
  zh: ['表情与情感', '人物与身体', '动物与自然', '食物与饮料', '旅行与地点', '活动', '物体', '符号', '旗帜'],
  'zh-Hant': ['表情與情感', '人物與身體', '動物與自然', '食物與飲料', '旅行與地點', '活動', '物體', '符號', '旗幟'],
}

export function groupLabels(id: string, parent?: string): { labels: readonly string[]; translated: boolean } {
  const own = GROUP_LABELS[id] ?? (parent ? GROUP_LABELS[parent] : undefined)
  return { labels: own ?? ENGLISH, translated: own !== undefined }
}
