export const SUPPORTED_LANGUAGES = [
  'english',
  'hindi',
  'spanish',
  'french',
  'german',
] as const

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number]

export const DEFAULT_LANGUAGE: SupportedLanguage = 'english'

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return (
    typeof value === 'string' &&
    (SUPPORTED_LANGUAGES as readonly string[]).includes(value)
  )
}

export const LANGUAGE_LOCALES: Record<SupportedLanguage, string> = {
  english: 'en',
  hindi: 'hi',
  spanish: 'es',
  french: 'fr',
  german: 'de',
}

export const NON_ENGLISH_WORD_BANKS: Record<
  Exclude<SupportedLanguage, 'english'>,
  readonly string[]
> = {
  hindi: [
    'बिल्ली', 'कुत्ता', 'हाथी', 'जिराफ', 'शेर', 'बंदर', 'खरगोश', 'मछली', 'तोता', 'मोर',
    'कछुआ', 'मेंढक', 'तितली', 'घोड़ा', 'गाय', 'ऊंट', 'भालू', 'सांप', 'उल्लू', 'बतख',
    'सेब', 'केला', 'आम', 'अंगूर', 'तरबूज', 'संतरा', 'समोसा', 'रोटी', 'पिज्जा', 'चाय',
    'आइसक्रीम', 'केक', 'गाजर', 'टमाटर', 'आलू', 'प्याज', 'नारियल', 'अनानास', 'लड्डू', 'जलेबी',
    'छाता', 'किताब', 'कलम', 'घड़ी', 'चश्मा', 'कुर्सी', 'मेज', 'ताला', 'चाबी', 'मोबाइल',
    'कैंची', 'गेंद', 'पतंग', 'गुब्बारा', 'दीपक', 'मोमबत्ती', 'बोतल', 'चम्मच', 'जूता', 'टोपी',
    'सूरज', 'चांद', 'तारा', 'बादल', 'बारिश', 'इंद्रधनुष', 'पहाड़', 'नदी', 'पेड़', 'फूल',
    'पत्ता', 'आग', 'बर्फ', 'झरना', 'समुद्र', 'द्वीप', 'कार', 'बस', 'ट्रेन', 'हवाई जहाज',
    'साइकिल', 'नाव', 'रॉकेट', 'घर', 'महल', 'पुल', 'स्कूल', 'अस्पताल', 'गिटार', 'ढोल',
  ],
  spanish: [
    'gato', 'perro', 'elefante', 'jirafa', 'pingüino', 'delfín', 'canguro', 'pulpo', 'mariposa', 'cocodrilo',
    'flamenco', 'erizo', 'medusa', 'koala', 'langosta', 'loro', 'pavo real', 'ardilla', 'tortuga', 'caballo',
    'pizza', 'hamburguesa', 'sushi', 'taco', 'panqueque', 'manzana', 'plátano', 'sandía', 'piña', 'fresa',
    'aguacate', 'helado', 'galleta', 'palomitas', 'queso', 'zanahoria', 'limón', 'pastel', 'café', 'chocolate',
    'paraguas', 'bicicleta', 'guitarra', 'telescopio', 'brújula', 'linterna', 'mochila', 'auriculares', 'teclado', 'tijeras',
    'reloj', 'cepillo', 'micrófono', 'gafas', 'libro', 'silla', 'mesa', 'llave', 'candado', 'vela',
    'montaña', 'volcán', 'arcoíris', 'cascada', 'cactus', 'hongo', 'nieve', 'relámpago', 'tornado', 'girasol',
    'palmera', 'fogata', 'isla', 'desierto', 'bosque', 'avión', 'submarino', 'helicóptero', 'barco', 'cohete',
    'tractor', 'ambulancia', 'tren', 'faro', 'castillo', 'pirámide', 'molino', 'iglú', 'puente', 'globo',
  ],
  french: [
    'chat', 'chien', 'éléphant', 'girafe', 'pingouin', 'dauphin', 'kangourou', 'pieuvre', 'papillon', 'crocodile',
    'flamant', 'hérisson', 'méduse', 'koala', 'homard', 'perroquet', 'paon', 'écureuil', 'tortue', 'cheval',
    'pizza', 'burger', 'sushi', 'crêpe', 'croissant', 'spaghetti', 'pastèque', 'ananas', 'fraise', 'avocat',
    'gâteau', 'beignet', 'pomme', 'banane', 'fromage', 'carotte', 'citron', 'glace', 'café', 'chocolat',
    'parapluie', 'vélo', 'guitare', 'télescope', 'boussole', 'lanterne', 'sac', 'casque', 'clavier', 'ciseaux',
    'horloge', 'brosse', 'micro', 'lunettes', 'livre', 'chaise', 'table', 'clé', 'cadenas', 'bougie',
    'montagne', 'volcan', 'arc-en-ciel', 'cascade', 'cactus', 'champignon', 'flocon', 'éclair', 'tornade', 'tournesol',
    'palmier', 'feu', 'île', 'désert', 'forêt', 'avion', 'sous-marin', 'hélicoptère', 'bateau', 'fusée',
    'tracteur', 'ambulance', 'train', 'phare', 'château', 'pyramide', 'moulin', 'igloo', 'pont', 'ballon',
  ],
  german: [
    'katze', 'hund', 'elefant', 'giraffe', 'pinguin', 'delfin', 'känguru', 'krake', 'schmetterling', 'krokodil',
    'flamingo', 'igel', 'qualle', 'koala', 'hummer', 'papagei', 'pfau', 'eichhörnchen', 'schildkröte', 'pferd',
    'pizza', 'burger', 'sushi', 'pfannkuchen', 'croissant', 'apfel', 'banane', 'wassermelone', 'ananas', 'erdbeere',
    'avocado', 'kuchen', 'donut', 'popcorn', 'brezel', 'käse', 'karotte', 'zitrone', 'eis', 'schokolade',
    'regenschirm', 'fahrrad', 'gitarre', 'teleskop', 'kompass', 'laterne', 'rucksack', 'kopfhörer', 'tastatur', 'schere',
    'uhr', 'zahnbürste', 'mikrofon', 'brille', 'buch', 'stuhl', 'tisch', 'schlüssel', 'schloss', 'kerze',
    'berg', 'vulkan', 'regenbogen', 'wasserfall', 'kaktus', 'pilz', 'schneeflocke', 'blitz', 'tornado', 'sonnenblume',
    'palme', 'lagerfeuer', 'insel', 'wüste', 'wald', 'flugzeug', 'u-boot', 'hubschrauber', 'schiff', 'rakete',
    'traktor', 'krankenwagen', 'zug', 'leuchtturm', 'burg', 'pyramide', 'windmühle', 'iglu', 'brücke', 'ballon',
  ],
} as const
