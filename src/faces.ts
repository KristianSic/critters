import table from './animals.txt?raw'

const OPTIONS = {
  head: ['mammal', 'bird', 'fish', 'reptile', 'amphibian', 'bug', 'smallbug', 'crab', 'ray', 'eel', 'blob', 'star', 'puffer', 'angler', 'mollusk', 'horse', 'turtle', 'squid', 'croc', 'platypus', 'seahorse'],
  ears: ['-', 'pointy', 'round', 'floppy', 'long', 'tufted', 'small', 'side', 'drop', 'upright', 'rose', 'tufts', 'dark', 'bat'],
  snout: ['flat', 'short', 'long', 'trunk', 'tapir', 'beak', 'hooked', 'spoon', 'pouch', 'flamingo', 'puffin', 'longbeak', 'cone', 'thin', 'stout', 'probe', 'curved', 'bill', 'mouth', 'mole', 'ape', 'toucan', 'sucker', 'proboscis', 'pig', 'muzzle', 'dog', 'horse', 'sheep', 'turtle', 'walrus', 'owl', 'platypus', 'puffer', 'angler', 'reptile', 'snake', 'jaw', 'rostrum', 'needle', 'lips', 'pout', 'sword', 'saw', 'tube', 'gull', 'swan'],
  teeth: ['-', 'fangs', 'buck', 'pincers', 'chelicerae'],
  extra: ['-', 'horns', 'goathorns', 'ramhorns', 'beard', 'snailshell', 'lyre', 'ossicones', 'antlers', 'lure', 'headspikes', 'plates', 'prickles', 'wool', 'palmate', 'antennae', 'horn', 'tusk', 'crest', 'comb', 'bigcomb', 'brows', 'topknot', 'plumes', 'neck', 'mane', 'spikes', 'shell', 'armor', 'fins', 'tentacles', 'claws', 'wings', 'bigwings', 'forelock', 'fan', 'batwings', 'arms', 'eightlegs', 'spidereyes', 'tinyeyes', 'knobeyes', 'stalkeyes', 'feelers', 'whips', 'elbowed', 'feathery', 'bugeyes', 'ocelli', 'hairy', 'narrowwings', 'stinger', 'coronet', 'dorsal', 'flippers', 'gills', 'gillslits', 'blowhole', 'flateyes', 'smalleyes', 'bigeyes', 'higheyes', 'sliteyes', 'bareyes', 'goldeyes', 'crosseyes', 'lashes', 'darkbeak', 'yellowbeak', 'redbeak', 'palebeak'],
  pattern: ['-', 'stripes', 'spots', 'mask', 'patches', 'belly', 'cheeks', 'face', 'orca', 'splotches', 'blotches', 'eyepatch', 'blaze', 'facedisc', 'cap', 'bib', 'capbib', 'eyestripe', 'moustache', 'warts', 'redeyes', 'eardrums', 'bands', 'toucan'],
} as const

type Option<K extends keyof typeof OPTIONS> = (typeof OPTIONS)[K][number]

export type Face = {
  head: Option<'head'>
  group: Option<'head'>
  ears: Option<'ears'>
  snout: Option<'snout'>
  whiskers: boolean
  teeth: Option<'teeth'>
  extras: Option<'extra'>[]
  pattern: Option<'pattern'>
  base: string
  accent: string
  kind: string
}

function option<K extends keyof typeof OPTIONS>(key: K, value: string, animal: string) {
  if (!(OPTIONS[key] as readonly string[]).includes(value)) throw new Error(`${animal}: unknown ${key} "${value}"`)
  return value as Option<K>
}

const GROUPS: Partial<Record<Option<'head'>, Option<'head'>>> = { puffer: 'fish', angler: 'fish', mollusk: 'blob', horse: 'mammal', turtle: 'reptile', squid: 'blob', croc: 'reptile', platypus: 'mammal', crab: 'bug', smallbug: 'bug', ray: 'fish', eel: 'fish', seahorse: 'fish' }

export const faces = new Map<string, Face>(
  table
    .split('\n')
    .filter((line) => line.trim() && !line.startsWith('#'))
    .map((line) => {
      const [animal, head, ears, snout, whiskers, teeth, extra, pattern, base, accent, kind] = line.trim().split(/\s+/)
      if (!kind) throw new Error(`${animal}: no kind`)
      return [
        animal,
        {
          head: option('head', head, animal),
          group: GROUPS[head as Option<'head'>] ?? (head as Option<'head'>),
          ears: option('ears', ears, animal),
          snout: option('snout', snout, animal),
          whiskers: whiskers === 'y',
          teeth: option('teeth', teeth, animal),
          extras: extra === '-' ? [] : extra.split('+').map((e) => option('extra', e, animal)),
          pattern: option('pattern', pattern, animal),
          base: `#${base}`,
          accent: `#${accent}`,
          kind,
        },
      ]
    }),
)
