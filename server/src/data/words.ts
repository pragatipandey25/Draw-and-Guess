import crypto from 'crypto'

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

const ALL_WORDS: readonly string[] = Array.from(
  new Set(WORD_CATEGORIES.flatMap((category) => category.words)),
)

export function getWordCountInBank(): number {
  return ALL_WORDS.length
}

export function pickWordOptions(
  count: number,
  excludeWords: ReadonlySet<string>,
): string[] {
  const safeCount = Math.max(1, Math.min(5, Math.floor(count)))
  const available = ALL_WORDS.filter((word) => !excludeWords.has(word))
  const pool =
    available.length >= safeCount ? [...available] : [...ALL_WORDS]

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

export function maskWord(word: string): string {
  return word
    .split('')
    .map((char) => (char === ' ' || char === '-' ? char : '_'))
    .join(' ')
}
