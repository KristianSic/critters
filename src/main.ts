import { adjectives, animals, uniqueNamesGenerator } from 'unique-names-generator'
import { ACCESSORIES, TONGUED, critter, lookOf, type Accessory, type Look } from './critter'
import { faces } from './faces'

const $ = (id: string) => document.getElementById(id)!
const input = $('id') as HTMLInputElement
const outline = $('outline') as HTMLInputElement
const randomId = () =>
  uniqueNamesGenerator({ dictionaries: [adjectives, adjectives, animals], separator: '-', style: 'lowerCase' })

let randomIds: string[] = []
const checked = (id: string) => ($(id) as HTMLInputElement).checked
let look: Look | null = null
let ownColor: string | null = null
let noBackground = false
let colors: string[] = []
const draw = (id: string, look?: Look, size?: number) => {
  return critter(id, {
    outline: outline.checked,
    background: !noBackground,
    round: checked('round'),
    wobble: checked('wobble'),
    bold: checked('bold'),
    backgroundColors: look ? (ownColor ? [ownColor] : undefined) : colors.length ? colors : undefined,
    look,
    size,
  })
}
const tile = (id: string) => `<figure>${draw(id)}<figcaption>${id}</figcaption></figure>`

const currentId = () => input.value || input.placeholder
const showPreview = () => ($('preview').innerHTML = draw(currentId(), look ?? undefined))
const SHUFFLE = `<button id="shuffle"><span><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5" /><path d="M4 20 21 3" /><path d="M21 16v5h-5" /><path d="m15 15 6 6" /><path d="M4 4l5 5" /></svg></span>shuffle</button>`
const showRandom = () => ($('random').innerHTML = SHUFFLE + randomIds.map(tile).join(''))
const categories = ['all', ...new Set([...faces.values()].map((f) => f.group))]
const setParam = (key: string, value: string | null) => {
  const url = new URL(location.href)
  if (value === null) url.searchParams.delete(key)
  else url.searchParams.set(key, value)
  history.replaceState(null, '', url)
}
const kindsOf = (c: string) => [
  'all',
  ...[...new Set([...faces.values()].filter((f) => f.group === c).map((f) => f.kind))].sort((a, b) => +(a === 'other') - +(b === 'other') || a.localeCompare(b)),
]
const params = new URLSearchParams(location.search)
const fromUrl = params.get('category')
let category = fromUrl && categories.includes(fromUrl) ? fromUrl : 'all'
const kindFromUrl = params.get('kind')
let kind = kindFromUrl && kindsOf(category).includes(kindFromUrl) ? kindFromUrl : 'all'
const buttons = (values: string[], on: string, key: string) =>
  values.map((v) => `<button data-${key}="${v}"${v === on ? ' class="on"' : ''}>${v}</button>`).join('')
const showFilters = () => {
  $('filters').innerHTML = buttons(categories, category, 'category')
  const kinds = category === 'all' ? [] : kindsOf(category)
  $('kinds').innerHTML = kinds.length > 2 ? buttons(kinds, kind, 'kind') : ''
}
const showAll = () =>
  ($('all').innerHTML = [...faces.keys()]
    .filter((a) => category === 'all' || faces.get(a)!.group === category)
    .filter((a) => kind === 'all' || faces.get(a)!.kind === kind)
    .map(tile)
    .join(''))
$('filters').addEventListener('click', (e) => {
  const button = (e.target as Element).closest('button')
  if (!button) return
  category = button.dataset.category!
  kind = 'all'
  setParam('category', category === 'all' ? null : category)
  setParam('kind', null)
  showFilters()
  showAll()
})
$('kinds').addEventListener('click', (e) => {
  const button = (e.target as Element).closest('button')
  if (!button) return
  kind = button.dataset.kind!
  setParam('kind', kind === 'all' ? null : kind)
  showFilters()
  showAll()
})
showFilters()

const idChanged = () => {
  if (look) (look = lookOfId()), (ownColor = null)
  showPreview()
  showLook()
}
input.addEventListener('input', idChanged)
const shuffleId = () => {
  input.value = randomId()
  idChanged()
}
$('shuffle-id').addEventListener('click', shuffleId)
const showEverything = () => (showPreview(), showRandom(), showAll(), showLook(), showSwatches())
$('settings').addEventListener('input', showEverything)

const SWATCHES = ['#fcf7d1', '#fde2c4', '#f9cfd3', '#f3d1ea', '#dcd3f3', '#cfdcf5', '#c9e7f2', '#c4ddd6', '#d3ebc9', '#e9edc0', '#e6dccb', '#dcdcdc']
const noneSwatch = () => `<button data-color="none" class="none${noBackground ? ' on' : ''}" aria-label="No background"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></svg></button>`
const swatches = (picked: (c: string) => boolean) =>
  noneSwatch() + SWATCHES.map((c) => `<button data-color="${c}"${on(!noBackground && picked(c))} style="background:${c}" aria-label="${c}"></button>`).join('')
const showSwatches = () => ($('swatches').innerHTML = swatches((c) => colors.includes(c)))
$('swatches').addEventListener('click', (e) => {
  const color = (e.target as Element).closest('button')?.dataset.color
  if (!color) return
  noBackground = color === 'none' && !noBackground
  colors = color === 'none' ? [] : colors.includes(color) ? colors.filter((c) => c !== color) : [...colors, color]
  showEverything()
})

const on = (yes: boolean) => (yes ? ' class="on"' : '')
const FACE_PARTS: Record<string, Accessory[]> = {
  eyes: ['closed', 'wink', 'hearteyes', 'sleepy'],
  brows: ['surprised', 'angry', 'sad', 'skeptical'],
  mouth: ['tongue', 'open', 'smirk', 'grin'],
}
const showLook = () => {
  if (!look) return
  const { accessories } = look
  $('hues').innerHTML = swatches((c) => c === ownColor)
  const all = [...new Set(ACCESSORIES)].filter((a): a is Accessory => a !== '-')
  const face = Object.values(FACE_PARTS).flat()
  const parts = { ...FACE_PARTS, accessories: all.filter((a) => !face.includes(a)) }
  for (const [id, list] of Object.entries(parts))
    $(id).innerHTML = list
      .map((a) => `<button data-accessory="${a}"${on(accessories.includes(a))}>${draw(currentId(), { ...look!, accessories: [a] })}<span>${a}</span></button>`)
      .join('')
  const mouthless = !TONGUED.includes(faces.get(look.animal)!.snout)
  $('mouth').hidden = mouthless
  ;($('mouth').previousElementSibling as HTMLElement).hidden = mouthless
}
const lookOfId = (): Look => lookOf(currentId())
$('mode').addEventListener('click', (e) => {
  const button = (e.target as Element).closest('button')
  if (!button) return
  const own = button.dataset.mode === 'own'
  $('backgrounds').hidden = own
  $('mode').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === button))
  $('own').hidden = !own
  look = own ? lookOfId() : null
  ownColor = null
  showPreview()
  showLook()
  if (!own) $('own').querySelectorAll('.tiles').forEach((tiles) => (tiles.innerHTML = ''))
})
$('own').addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLElement>('[data-color], [data-accessory]')
  if (!button || !look) return
  const { color, accessory } = button.dataset
  if (color) {
    noBackground = color === 'none' && !noBackground
    ownColor = color === 'none' || ownColor === color ? null : color
    showRandom()
    showAll()
    showSwatches()
  }
  if (accessory) {
    const a = accessory as Accessory
    const part = Object.values(FACE_PARTS).find((list) => list.includes(a)) ?? [a]
    look.accessories = look.accessories.includes(a) ? look.accessories.filter((x) => x !== a) : [...look.accessories.filter((x) => !part.includes(x)), a]
  }
  showPreview()
  showLook()
})
$('random').addEventListener('click', (e) => {
  if (!(e.target as Element).closest('#shuffle')) return
  randomIds = Array.from({ length: 49 }, randomId)
  showRandom()
})

const PNG_SIZE = 512
const exported = () => draw(currentId(), look ?? undefined, PNG_SIZE)
const png = () =>
  new Promise<Blob>((resolve) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = PNG_SIZE
      canvas.getContext('2d')!.drawImage(image, 0, 0)
      canvas.toBlob((blob) => resolve(blob!))
    }
    image.src = `data:image/svg+xml,${encodeURIComponent(exported())}`
  })
const download = (blob: Blob, extension: string) => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${look ? look.animal : currentId()}.${extension}`
  link.click()
  URL.revokeObjectURL(link.href)
}
let format = 'png'
const svgPicked = () => format === 'svg'
$('toggle-format').addEventListener('click', () => {
  format = svgPicked() ? 'png' : 'svg'
  $('toggle-format').textContent = format.toUpperCase()
})
$('download').addEventListener('click', async () =>
  svgPicked() ? download(new Blob([exported()], { type: 'image/svg+xml' }), 'svg') : download(await png(), 'png'),
)
const copyIcon = $('copy').innerHTML
$('copy').addEventListener('click', async () => {
  if (svgPicked()) await navigator.clipboard.writeText(exported())
  else await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })])
  $('copy').innerHTML = copyIcon.replace(/<svg([^>]*)>.*<\/svg>/s, '<svg$1><path d="m4 11 4 4 9-9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>')
  setTimeout(() => ($('copy').innerHTML = copyIcon), 1500)
})

randomIds = Array.from({ length: 49 }, randomId)
const pick = (list: Accessory[]) => list[Math.floor(Math.random() * (list.length + 1))]
const logoFrog = (accessories: Accessory[]) => critter('frog', { bold: true, wobble: false, round: false, look: { animal: 'frog', hue: null, accessories } })
const PLACED = /<g transform="[^"]*">/
const logoPlace = logoFrog([]).match(PLACED)![0]
const drawLogo = () => {
  $('logo').innerHTML = logoFrog([pick(FACE_PARTS.eyes), pick(FACE_PARTS.brows)].filter(Boolean))
    .replace(PLACED, logoPlace)
    .replace(/<rect[^>]*\/>/, '')
    .replace('viewBox="0 0 100 100"', 'viewBox="16 25 68 50"')
}
drawLogo()
$('logo').style.cursor = 'pointer'
$('logo').addEventListener('click', drawLogo)
showSwatches()
shuffleId()
showRandom()
showAll()

const modal = $('modal') as HTMLDialogElement
let list: string[] = []
let index = 0
const chevron = (d: string) =>
  `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}" /></svg>`
const showModal = () => {
  const id = list[index]
  setParam('id', id)
  modal.innerHTML =
    `<div><p>${id}</p><button class="prev" aria-label="Previous">${chevron('m15 18-6-6 6-6')}</button>${draw(id)}` +
    `<button class="next" aria-label="Next">${chevron('m9 18 6-6-6-6')}</button><button class="customise">Customise</button></div>`
}
const step = (by: number) => {
  index = (index + by + list.length) % list.length
  showModal()
}

document.addEventListener('click', (e) => {
  const figure = (e.target as Element).closest('figure')
  if (!figure) return
  list = [...figure.closest('.grid')!.querySelectorAll('figcaption')].map((c) => c.textContent!)
  index = [...figure.parentElement!.querySelectorAll('figure')].indexOf(figure)
  showModal()
  modal.showModal()
})
modal.addEventListener('click', (e) => {
  const target = e.target as Element
  if (target.closest('.prev')) step(-1)
  if (target.closest('.next')) step(1)
  if (target.closest('.customise')) {
    input.value = list[index]
    modal.close()
    $('mode').querySelector<HTMLElement>('[data-mode="own"]')!.click()
    $('builder').scrollIntoView()
  }
})
document.addEventListener('keydown', (e) => {
  if (!modal.open) return
  if (e.key === 'ArrowLeft') step(-1)
  if (e.key === 'ArrowRight') step(1)
})
let pressedBackdrop = false
modal.addEventListener('mousedown', (e) => (pressedBackdrop = e.target === modal))
modal.addEventListener('click', (e) => pressedBackdrop && e.target === modal && modal.close())
modal.addEventListener('close', () => setParam('id', null))

const idFromUrl = new URLSearchParams(location.search).get('id')
if (idFromUrl) {
  const caption = [...document.querySelectorAll('figcaption')].find((c) => c.textContent === idFromUrl)
  list = caption ? [...caption.closest('.grid')!.querySelectorAll('figcaption')].map((c) => c.textContent!) : [idFromUrl]
  index = Math.max(0, list.indexOf(idFromUrl))
  showModal()
  modal.showModal()
}

$('to-top').addEventListener('click', () => window.scrollTo(0, 0))
addEventListener('scroll', () => ($('to-top').hidden = scrollY === 0))
