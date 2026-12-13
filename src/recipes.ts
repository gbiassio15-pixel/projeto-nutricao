import type { MealId } from './diary'

// Biblioteca de receitas low carb. Todo ingrediente aponta para um alimento da TACO,
// com o peso do alimento PRONTO (como é comido), porque é assim que a tabela mede.
// scale = true: o ingrediente cresce ou diminui para a porção de cada pessoa bater a meta
// de calorias da refeição (proteína e gorduras). Acompanhamentos (scale = false) ficam iguais.
// Temperos sem calorias relevantes (sal, ervas, pimenta, limão em gotas) são livres.

export type SlotKind = 'cafe' | 'principal' | 'lanche'
export type MainKind = 'frango' | 'bovina' | 'suina' | 'peixe' | 'marisco' | 'ovo' | 'laticinio'

export interface Ingredient { foodId: string; grams: number; scale: boolean }

export interface Recipe {
  id: string
  name: string
  kinds: SlotKind[]
  main: MainKind
  minutes: number
  fridgeDays: number // quantos dias dura na geladeira, para o modo marmita
  ingredients: Ingredient[]
  steps: string[]
}

const I = (id: number, grams: number, scale = false): Ingredient => ({ foodId: 't' + id, grams, scale })

export const slotKind = (m: MealId): SlotKind =>
  m === 'cafe' ? 'cafe' : m === 'almoco' || m === 'jantar' ? 'principal' : 'lanche'

export const RECIPES: Recipe[] = [
  // ——— Café da manhã e lanches ———
  {
    id: 'omelete-espinafre-queijo', name: 'Omelete de espinafre e queijo', kinds: ['cafe'], main: 'ovo', minutes: 10, fridgeDays: 2,
    ingredients: [I(489, 150, true), I(119, 60), I(463, 30, true), I(262, 5, true)],
    steps: ['Bata os ovos com sal e pimenta.', 'Refogue o espinafre rapidamente na manteiga.', 'Despeje os ovos, junte o queijo e dobre quando firmar.'],
  },
  {
    id: 'ovos-mexidos-tomate', name: 'Ovos mexidos com tomate e queijo minas', kinds: ['cafe'], main: 'ovo', minutes: 10, fridgeDays: 1,
    ingredients: [I(489, 150, true), I(157, 100), I(461, 40, true), I(260, 5, true)],
    steps: ['Refogue o tomate picado no azeite por 2 minutos.', 'Junte os ovos batidos e mexa em fogo baixo.', 'Finalize com o queijo em cubos e orégano.'],
  },
  {
    id: 'iogurte-coco-castanha', name: 'Iogurte natural com coco e castanha', kinds: ['cafe', 'lanche'], main: 'laticinio', minutes: 3, fridgeDays: 2,
    ingredients: [I(448, 170, true), I(590, 15, true), I(589, 15, true), I(594, 10)],
    steps: ['Coloque o iogurte natural (sem açúcar) numa tigela.', 'Pique a castanha e junte com o coco ralado e a linhaça.'],
  },
  {
    id: 'ovo-cozido-abacate', name: 'Ovos cozidos com abacate', kinds: ['cafe', 'lanche'], main: 'ovo', minutes: 12, fridgeDays: 3,
    ingredients: [I(488, 100, true), I(163, 100, true)],
    steps: ['Cozinhe os ovos por 10 minutos e descasque.', 'Sirva com o abacate amassado, sal e gotas de limão.'],
  },
  {
    id: 'omelete-forno-legumes', name: 'Omelete de forno com abobrinha e tomate', kinds: ['cafe', 'principal'], main: 'ovo', minutes: 25, fridgeDays: 3,
    ingredients: [I(489, 200, true), I(70, 100), I(157, 60), I(463, 40, true)],
    steps: ['Misture ovos batidos, abobrinha cozida picada e tomate em cubos.', 'Coloque numa forma untada e cubra com o queijo.', 'Asse a 200 °C por 20 minutos. Corte em porções.'],
  },
  {
    id: 'queijo-minas-tomate', name: 'Queijo minas com tomate e azeite', kinds: ['lanche'], main: 'laticinio', minutes: 5, fridgeDays: 2,
    ingredients: [I(461, 70, true), I(157, 100), I(260, 5, true)],
    steps: ['Corte o queijo e o tomate em fatias.', 'Tempere com azeite, sal e orégano.'],
  },
  {
    id: 'atum-abacate', name: 'Atum com abacate', kinds: ['lanche'], main: 'peixe', minutes: 5, fridgeDays: 1,
    ingredients: [I(277, 60, true), I(163, 80, true)],
    steps: ['Escorra o atum.', 'Amasse o abacate com limão e sal e misture com o atum.'],
  },
  {
    id: 'ovos-castanhas', name: 'Ovos cozidos e castanhas', kinds: ['lanche'], main: 'ovo', minutes: 10, fridgeDays: 3,
    ingredients: [I(488, 100, true), I(589, 10, true)],
    steps: ['Cozinhe os ovos por 10 minutos.', 'Sirva com a castanha-do-brasil.'],
  },

  // ——— Almoço e jantar ———
  {
    id: 'frango-brocolis-abacate', name: 'Frango grelhado com brócolis e abacate', kinds: ['principal'], main: 'frango', minutes: 25, fridgeDays: 3,
    ingredients: [I(410, 180, true), I(100, 200), I(163, 100, true), I(260, 8, true)],
    steps: ['Tempere o frango com sal, alho e limão e grelhe até dourar.', 'Cozinhe o brócolis no vapor por 5 minutos.', 'Sirva com o abacate e um fio de azeite.'],
  },
  {
    id: 'escondidinho-couve-flor', name: 'Escondidinho de carne moída com purê de couve-flor', kinds: ['principal'], main: 'bovina', minutes: 40, fridgeDays: 4,
    ingredients: [I(326, 150, true), I(118, 200), I(463, 40, true), I(447, 30, true), I(157, 80), I(107, 30), I(116, 80)],
    steps: ['Refogue a carne moída com cebola e tomate.', 'Cozinhe a couve-flor e amasse com o creme de leite e sal.', 'Monte em camadas: carne, purê e queijo. Gratine no forno por 10 minutos.', 'Sirva com a couve refogada no alho.'],
  },
  {
    id: 'salmao-abobrinha-espinafre', name: 'Salmão com abobrinha e espinafre', kinds: ['principal'], main: 'peixe', minutes: 25, fridgeDays: 2,
    ingredients: [I(317, 150, true), I(72, 150), I(120, 80), I(116, 80), I(260, 5, true)],
    steps: ['Grelhe o salmão com sal e limão.', 'Refogue a abobrinha em rodelas e o espinafre no azeite.', 'Sirva tudo junto.'],
  },
  {
    id: 'sardinha-salada', name: 'Sardinha assada com salada e abacate', kinds: ['principal'], main: 'peixe', minutes: 25, fridgeDays: 1,
    ingredients: [I(318, 150, true), I(79, 80), I(152, 40), I(157, 100), I(142, 60), I(163, 80, true), I(260, 10, true)],
    steps: ['Asse a sardinha temperada a 200 °C por 15 minutos.', 'Monte a salada de alface, tomate e pepino.', 'Sirva com o abacate e o azeite.'],
  },
  {
    id: 'camarao-alho-abobrinha', name: 'Camarão ao alho com abobrinha cremosa', kinds: ['principal'], main: 'marisco', minutes: 20, fridgeDays: 2,
    ingredients: [I(284, 200, true), I(72, 200), I(100, 100), I(262, 12, true), I(523, 50, true), I(82, 5)],
    steps: ['Doure o alho na manteiga e junte o camarão por 3 minutos.', 'Acrescente a abobrinha e o leite de coco.', 'Cozinhe por 5 minutos e finalize com salsinha.'],
  },
  {
    id: 'hamburguer-caseiro-salada', name: 'Hambúrguer caseiro sem pão, com salada', kinds: ['principal'], main: 'bovina', minutes: 25, fridgeDays: 3,
    ingredients: [I(326, 150, true), I(489, 50, true), I(463, 30, true), I(79, 60), I(157, 80), I(116, 80), I(260, 5, true)],
    steps: ['Misture a carne moída com o ovo, sal e pimenta e modele.', 'Grelhe dos dois lados e cubra com o queijo.', 'Sirva sobre as folhas com tomate e azeite.'],
  },
  {
    id: 'sobrecoxa-couve-flor', name: 'Sobrecoxa assada com couve-flor', kinds: ['principal'], main: 'frango', minutes: 45, fridgeDays: 4,
    ingredients: [I(413, 180, true), I(118, 200), I(116, 80), I(260, 5, true)],
    steps: ['Tempere a sobrecoxa e asse a 200 °C por 35 minutos.', 'Asse a couve-flor no mesmo tabuleiro com o azeite.'],
  },
  {
    id: 'file-mignon-brocolis', name: 'Filé mignon com brócolis na manteiga', kinds: ['principal'], main: 'bovina', minutes: 20, fridgeDays: 3,
    ingredients: [I(358, 150, true), I(100, 200), I(262, 10, true), I(157, 100)],
    steps: ['Grelhe o filé até o ponto desejado.', 'Cozinhe o brócolis e salteie na manteiga.', 'Sirva com tomate fatiado.'],
  },
  {
    id: 'merluza-legumes', name: 'Merluza assada com legumes e azeite', kinds: ['principal'], main: 'peixe', minutes: 30, fridgeDays: 2,
    ingredients: [I(301, 200, true), I(72, 150), I(95, 100), I(157, 100), I(260, 15, true)],
    steps: ['Disponha os legumes picados numa assadeira e regue com parte do azeite.', 'Coloque a merluza por cima, tempere e asse a 200 °C por 20 minutos.'],
  },
  {
    id: 'salada-atum-ovo', name: 'Salada de atum, ovo e abacate', kinds: ['principal'], main: 'peixe', minutes: 15, fridgeDays: 1,
    ingredients: [I(277, 100, true), I(488, 100, true), I(79, 100), I(157, 100), I(142, 60), I(163, 80, true), I(260, 10, true)],
    steps: ['Cozinhe os ovos e corte ao meio.', 'Monte as folhas com tomate e pepino.', 'Junte o atum, o ovo e o abacate e tempere com azeite e limão.'],
  },
  {
    id: 'pernil-repolho', name: 'Pernil assado com repolho na manteiga', kinds: ['principal'], main: 'suina', minutes: 50, fridgeDays: 4,
    ingredients: [I(435, 160, true), I(149, 200), I(116, 60), I(262, 8, true)],
    steps: ['Tempere o pernil e asse até ficar macio.', 'Refogue o repolho fatiado na manteiga até murchar.'],
  },
  {
    id: 'frango-creme-espinafre', name: 'Frango ao molho cremoso de espinafre', kinds: ['principal'], main: 'frango', minutes: 30, fridgeDays: 3,
    ingredients: [I(410, 170, true), I(120, 120), I(447, 50, true), I(118, 150)],
    steps: ['Grelhe o frango em cubos.', 'Junte o espinafre refogado e o creme de leite e deixe reduzir.', 'Sirva com a couve-flor cozida.'],
  },
  {
    id: 'berinjela-recheada', name: 'Berinjela recheada com carne moída e queijo', kinds: ['principal'], main: 'bovina', minutes: 40, fridgeDays: 3,
    ingredients: [I(95, 250), I(326, 120, true), I(463, 40, true), I(157, 80), I(116, 60)],
    steps: ['Cozinhe as berinjelas ao meio e retire parte da polpa.', 'Misture a polpa com a carne refogada e o tomate.', 'Recheie, cubra com o queijo e gratine por 10 minutos.'],
  },
]

export const RECIPE_INDEX = new Map(RECIPES.map(r => [r.id, r]))

// ——— Alergias, intolerâncias e preferências ———

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Palavras que o usuário pode escrever → tipo principal da receita que excluem. */
const MAIN_WORDS: Record<MainKind, string[]> = {
  frango: ['frango', 'galinha', 'ave', 'aves'],
  bovina: ['carne vermelha', 'bovina', 'boi', 'carne de vaca', 'carne bovina'],
  suina: ['porco', 'suino', 'suina', 'carne de porco', 'pernil'],
  peixe: ['peixe', 'peixes', 'salmao', 'sardinha', 'atum', 'merluza'],
  marisco: ['marisco', 'frutos do mar', 'camarao', 'crustaceo', 'crustaceos'],
  ovo: ['ovo', 'ovos'],
  laticinio: ['leite', 'laticinio', 'laticinios', 'queijo', 'iogurte', 'caseina'],
}
/** Alimentos que, por ingrediente, também contêm o item (independente do tipo principal). */
const INGREDIENT_WORDS: { words: string[]; foods: string[] }[] = [
  { words: ['ovo', 'ovos'], foods: ['t486', 't487', 't488', 't489', 't490'] },
  { words: ['leite', 'laticinio', 'laticinios', 'queijo', 'iogurte', 'manteiga', 'creme de leite', 'caseina'], foods: ['t461', 't462', 't463', 't447', 't448', 't262', 't261'] },
  { words: ['castanha', 'castanhas', 'amendoa', 'nozes', 'oleaginosa', 'oleaginosas'], foods: ['t587', 't588', 't589'] },
  { words: ['coco'], foods: ['t590', 't523'] },
  { words: ['peixe', 'peixes', 'salmao', 'sardinha', 'atum', 'merluza'], foods: ['t277', 't278', 't301', 't302', 't303', 't315', 't316', 't317', 't318', 't319', 't320', 't321'] },
  { words: ['marisco', 'frutos do mar', 'camarao', 'crustaceo', 'crustaceos'], foods: ['t284', 't285', 't286', 't531'] },
  { words: ['alho'], foods: ['t82'] },
  { words: ['cebola'], foods: ['t107'] },
  { words: ['abacate'], foods: ['t163'] },
  { words: ['tomate'], foods: ['t157'] },
  { words: ['brocolis'], foods: ['t100'] },
  { words: ['espinafre'], foods: ['t119', 't120'] },
  { words: ['berinjela'], foods: ['t95'] },
  { words: ['abobrinha'], foods: ['t70', 't72'] },
  { words: ['couve-flor', 'couve flor'], foods: ['t118'] },
  { words: ['repolho'], foods: ['t149'] },
]
/** Termos que sabemos que NÃO aparecem em nenhuma receita (não bloqueiam nada). */
/** Intolerância à lactose não remove receitas: a pessoa usa a versão sem lactose (opção no Perfil). */
const LACTOSE_WORDS = ['lactose']
const SAFE_WORDS = ['gluten', 'trigo', 'celiaca', 'soja', 'milho', 'amendoim', 'sesamo', 'mostarda', 'cevada', 'centeio']

export interface Restrictions {
  excludedMains: Set<MainKind>
  excludedFoods: Set<string>
  unrecognized: string[]
}

export function parseRestrictions(entries: string[]): Restrictions {
  const r: Restrictions = { excludedMains: new Set(), excludedFoods: new Set(), unrecognized: [] }
  for (const raw of entries) {
    const e = norm(raw)
    if (!e) continue
    let known = false
    for (const [main, words] of Object.entries(MAIN_WORDS) as [MainKind, string[]][])
      if (words.some(w => e.includes(w))) { r.excludedMains.add(main); known = true }
    for (const g of INGREDIENT_WORDS)
      if (g.words.some(w => e.includes(w))) { g.foods.forEach(f => r.excludedFoods.add(f)); known = true }
    if (!known && (SAFE_WORDS.some(w => e.includes(w)) || LACTOSE_WORDS.some(w => e.includes(w)))) known = true
    if (!known) r.unrecognized.push(raw.trim())
  }
  return r
}

export function mergeRestrictions(list: Restrictions[]): Restrictions {
  return {
    excludedMains: new Set(list.flatMap(r => [...r.excludedMains])),
    excludedFoods: new Set(list.flatMap(r => [...r.excludedFoods])),
    unrecognized: [...new Set(list.flatMap(r => r.unrecognized))],
  }
}

export const allowedBy = (rec: Recipe, r: Restrictions) =>
  !r.excludedMains.has(rec.main) && !rec.ingredients.some(i => r.excludedFoods.has(i.foodId))

/** Grupos de "não gosto": viram termos de restrição (valem para a casa toda, pois as receitas são únicas). */
export const DISLIKE_GROUPS: { id: string; label: string; words: string[] }[] = [
  { id: 'peixes', label: 'Peixes (atum, salmão, sardinha)', words: ['peixe'] },
  { id: 'frutos_mar', label: 'Camarão e frutos do mar', words: ['marisco'] },
  { id: 'ovos', label: 'Ovos', words: ['ovo'] },
  { id: 'frango', label: 'Frango', words: ['frango'] },
  { id: 'bovina', label: 'Carne bovina', words: ['bovina'] },
  { id: 'suina', label: 'Carne de porco', words: ['porco'] },
  { id: 'laticinios', label: 'Queijo e laticínios', words: ['laticinio'] },
  { id: 'castanhas', label: 'Castanhas e nozes', words: ['castanha'] },
  { id: 'coco', label: 'Coco', words: ['coco'] },
  { id: 'cebola_alho', label: 'Cebola e alho', words: ['cebola', 'alho'] },
  { id: 'tomate', label: 'Tomate', words: ['tomate'] },
  { id: 'cruciferas', label: 'Brócolis, couve-flor e repolho', words: ['brocolis', 'couve-flor', 'repolho'] },
  { id: 'espinafre', label: 'Espinafre', words: ['espinafre'] },
  { id: 'berinjela', label: 'Berinjela e abobrinha', words: ['berinjela', 'abobrinha'] },
  { id: 'abacate', label: 'Abacate', words: ['abacate'] },
]

/** Termos de restrição de uma pessoa: alergias digitadas + grupos de "não gosto". */
export function restrictionTerms(p: { allergies: string[]; dislikes?: string[] }): string[] {
  const ids = new Set(p.dislikes ?? [])
  return [...p.allergies, ...DISLIKE_GROUPS.filter(g => ids.has(g.id)).flatMap(g => g.words)]
}
