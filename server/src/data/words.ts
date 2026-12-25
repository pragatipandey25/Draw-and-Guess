import crypto from 'crypto'
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_LOCALES,
  NON_ENGLISH_WORD_BANKS,
  type SupportedLanguage,
} from './wordBanks'

export interface WordCategory {
  name: string
  words: readonly string[]
}

export const WORD_CATEGORIES: readonly WordCategory[] = [
  {
    name: 'Animals',
    words: [
      'cat',
      'dog',
      'elephant',
      'giraffe',
      'penguin',
      'dolphin',
      'kangaroo',
      'octopus',
      'butterfly',
      'crocodile',
      'flamingo',
      'hedgehog',
      'jellyfish',
      'koala',
      'lobster',
      'parrot',
      'peacock',
      'raccoon',
      'seahorse',
      'squirrel',
    ],
  },
  {
    name: 'Food & Drink',
    words: [
      'pizza',
      'hamburger',
      'sushi',
      'taco',
      'pancake',
      'croissant',
      'spaghetti',
      'watermelon',
      'pineapple',
      'strawberry',
      'avocado',
      'cupcake',
      'donut',
      'popcorn',
      'pretzel',
      'sandwich',
      'ice cream',
      'milkshake',
      'lemonade',
      'broccoli',
    ],
  },
  {
    name: 'Objects',
    words: [
      'umbrella',
      'bicycle',
      'guitar',
      'telescope',
      'compass',
      'lantern',
      'backpack',
      'headphones',
      'keyboard',
      'scissors',
      'hourglass',
      'toothbrush',
      'microphone',
      'flashlight',
      'magnifying glass',
      'alarm clock',
      'watering can',
      'sunglasses',
      'calculator',
      'calendar',
    ],
  },
  {
    name: 'Nature',
    words: [
      'mountain',
      'volcano',
      'rainbow',
      'waterfall',
      'cactus',
      'mushroom',
      'snowflake',
      'lightning',
      'tornado',
      'sunflower',
      'palm tree',
      'campfire',
      'island',
      'desert',
      'forest',
      'glacier',
      'meteor',
      'eclipse',
      'seashell',
      'coral',
    ],
  },
  {
    name: 'Sports & Hobbies',
    words: [
      'basketball',
      'football',
      'tennis',
      'bowling',
      'archery',
      'skateboard',
      'surfboard',
      'chess',
      'fishing',
      'kayak',
      'trampoline',
      'boomerang',
      'snowboard',
      'boxing glove',
      'trophy',
      'whistle',
      'binoculars',
      'paint brush',
      'origami',
      'juggling',
    ],
  },
  {
    name: 'Vehicles & Places',
    words: [
      'airplane',
      'submarine',
      'helicopter',
      'sailboat',
      'rocket',
      'tractor',
      'ambulance',
      'fire truck',
      'hot air balloon',
      'train',
      'lighthouse',
      'castle',
      'pyramid',
      'windmill',
      'igloo',
      'treehouse',
      'bridge',
      'ferris wheel',
      'skyscraper',
      'library',
    ],
  },
] as const

const ALL_ENGLISH_WORDS: readonly string[] = Array.from(
  new Set(WORD_CATEGORIES.flatMap((category) => category.words)),
)

const WORD_BANKS: Record<SupportedLanguage, readonly string[]> = {
  english: ALL_ENGLISH_WORDS,
  hindi: Array.from(new Set(NON_ENGLISH_WORD_BANKS.hindi)),
  spanish: Array.from(new Set(NON_ENGLISH_WORD_BANKS.spanish)),
  french: Array.from(new Set(NON_ENGLISH_WORD_BANKS.french)),
  german: Array.from(new Set(NON_ENGLISH_WORD_BANKS.german)),
}

const segmenters = new Map<SupportedLanguage, Intl.Segmenter>()

function getSegmenter(language: SupportedLanguage): Intl.Segmenter {
  let segmenter = segmenters.get(language)
  if (!segmenter) {
    segmenter = new Intl.Segmenter(LANGUAGE_LOCALES[language], {
      granularity: 'grapheme',
    })
    segmenters.set(language, segmenter)
  }
  return segmenter
}

export function segmentWord(
  word: string,
  language: SupportedLanguage = DEFAULT_LANGUAGE,
): string[] {
  const segmenter = getSegmenter(language)
  const segments: string[] = []
  for (const part of segmenter.segment(word)) {
    segments.push(part.segment)
  }
  return segments
}

export function getWordDisplayLength(
  word: string,
  language: SupportedLanguage = DEFAULT_LANGUAGE,
): number {
  return segmentWord(word, language).length
}

export function getWordCountInBank(
  language: SupportedLanguage = DEFAULT_LANGUAGE,
): number {
  return WORD_BANKS[language].length
}

export function pickWordOptions(
  count: number,
  excludeWords: ReadonlySet<string>,
  language: SupportedLanguage = DEFAULT_LANGUAGE,
): string[] {
  const safeCount = Math.max(1, Math.min(5, Math.floor(count)))
  const bank = WORD_BANKS[language] ?? WORD_BANKS.english
  const available = bank.filter((word) => !excludeWords.has(word))
  const pool = available.length >= safeCount ? [...available] : [...bank]

  const chosen: string[] = []
  while (chosen.length < safeCount && pool.length > 0) {
    const idx = crypto.randomInt(0, pool.length)
    const [word] = pool.splice(idx, 1)
    if (word) {
      chosen.push(word)
    }
  }

  return chosen
}

export function getRevealableIndices(
  word: string,
  language: SupportedLanguage = DEFAULT_LANGUAGE,
): number[] {
  const graphemes = segmentWord(word, language)
  const indices: number[] = []
  for (let i = 0; i < graphemes.length; i += 1) {
    if (graphemes[i] !== ' ' && graphemes[i] !== '-') {
      indices.push(i)
    }
  }
  return indices
}

export function buildHintSchedule(
  word: string,
  drawTimeSeconds: number,
  language: SupportedLanguage = DEFAULT_LANGUAGE,
): number[] {
  const letterCount = getRevealableIndices(word, language).length
  if (letterCount <= 2 || drawTimeSeconds < 10) {
    return []
  }

  // Never reveal the entire word — always leave more than half the letters hidden.
  const maxByLength = Math.floor((letterCount - 1) / 2)
  const maxByTime = Math.max(0, Math.floor(drawTimeSeconds / 5) - 1)
  const hintCount = Math.min(maxByLength, maxByTime, 5)
  if (hintCount <= 0) {
    return []
  }

  const schedule: number[] = []
  for (let k = 1; k <= hintCount; k += 1) {
    const elapsed = Math.round((k * drawTimeSeconds) / (hintCount + 1))
    if (elapsed > 0 && elapsed < drawTimeSeconds && !schedule.includes(elapsed)) {
      schedule.push(elapsed)
    }
  }

  return schedule
}

export function maskWord(
  word: string,
  revealedIndices?: ReadonlySet<number>,
  language: SupportedLanguage = DEFAULT_LANGUAGE,
): string {
  return segmentWord(word, language)
    .map((grapheme, index) => {
      if (grapheme === ' ' || grapheme === '-') {
        return grapheme
      }
      if (revealedIndices?.has(index)) {
        return grapheme
      }
      return '_'
    })
    .join(' ')
}
