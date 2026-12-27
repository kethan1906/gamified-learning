/**
 * Chemistry engine for a closed list of aqueous reactions. It is a model for teaching, not a general simulator:
 *  - activities are taken as concentrations, all constants are for 25 °C;
 *  - volumes add, every solution has the density and specific heat of water (4.18 J/g·K), and no heat is lost;
 *  - only the substances below exist. Anything else is refused rather than guessed.
 *
 * A vessel stores moles, not a recipe. pH comes from charge balance, precipitates from Ksp, and temperature from the
 * moles that actually reacted.
 */

export const KW = 1e-14
export const KA_ACETIC = 1.8e-5
export const KA_AMMONIUM = 5.6e-10
export const KA2_SULFURIC = 1.2e-2
const KA1_CARBONIC = 4.3e-7
const KA2_CARBONIC = 4.8e-11
const SPECIFIC_HEAT = 4.18

/** Totals by element group. S(VI), acetate, ammonia and carbonate are split into their forms by pH. */
export type Species = 'Na' | 'K' | 'Ag' | 'Ba' | 'Pb' | 'Cu' | 'Ca' | 'Mg' | 'Cl' | 'NO3' | 'I' | 'SO4' | 'Ac' | 'Am' | 'C'
const CHARGE: Record<Species, number> = { Na: 1, K: 1, Ag: 1, Ba: 2, Pb: 2, Cu: 2, Ca: 2, Mg: 2, Cl: -1, NO3: -1, I: -1, SO4: -2, Ac: 0, Am: 0, C: 0 }
export type Amounts = Partial<Record<Species, number>>

export type ReagentId = 'HCl' | 'H2SO4' | 'CH3COOH' | 'NaOH' | 'NH3' | 'NaCl' | 'AgNO3' | 'BaCl2' | 'Na2SO4' | 'PbNO32' | 'KI' | 'CuSO4' | 'KNO3' | 'water'
export interface Reagent { id: ReagentId; name: string; formula: string; per: Amounts; kind: 'acid' | 'base' | 'salt' | 'water'; equivalents?: number }
export const REAGENTS: Record<ReagentId, Reagent> = {
  HCl: { id: 'HCl', name: 'Hydrochloric acid', formula: 'HCl', per: { Cl: 1 }, kind: 'acid', equivalents: 1 },
  H2SO4: { id: 'H2SO4', name: 'Sulfuric acid', formula: 'H₂SO₄', per: { SO4: 1 }, kind: 'acid', equivalents: 2 },
  CH3COOH: { id: 'CH3COOH', name: 'Acetic acid', formula: 'CH₃COOH', per: { Ac: 1 }, kind: 'acid', equivalents: 1 },
  NaOH: { id: 'NaOH', name: 'Sodium hydroxide', formula: 'NaOH', per: { Na: 1 }, kind: 'base', equivalents: 1 },
  NH3: { id: 'NH3', name: 'Ammonia solution', formula: 'NH₃', per: { Am: 1 }, kind: 'base', equivalents: 1 },
  NaCl: { id: 'NaCl', name: 'Sodium chloride', formula: 'NaCl', per: { Na: 1, Cl: 1 }, kind: 'salt' },
  AgNO3: { id: 'AgNO3', name: 'Silver nitrate', formula: 'AgNO₃', per: { Ag: 1, NO3: 1 }, kind: 'salt' },
  BaCl2: { id: 'BaCl2', name: 'Barium chloride', formula: 'BaCl₂', per: { Ba: 1, Cl: 2 }, kind: 'salt' },
  Na2SO4: { id: 'Na2SO4', name: 'Sodium sulfate', formula: 'Na₂SO₄', per: { Na: 2, SO4: 1 }, kind: 'salt' },
  PbNO32: { id: 'PbNO32', name: 'Lead(II) nitrate', formula: 'Pb(NO₃)₂', per: { Pb: 1, NO3: 2 }, kind: 'salt' },
  KI: { id: 'KI', name: 'Potassium iodide', formula: 'KI', per: { K: 1, I: 1 }, kind: 'salt' },
  CuSO4: { id: 'CuSO4', name: 'Copper(II) sulfate', formula: 'CuSO₄', per: { Cu: 1, SO4: 1 }, kind: 'salt' },
  KNO3: { id: 'KNO3', name: 'Potassium nitrate', formula: 'KNO₃', per: { K: 1, NO3: 1 }, kind: 'salt' },
  water: { id: 'water', name: 'Distilled water', formula: 'H₂O', per: {}, kind: 'water' },
}

export type SolidId = 'NH4NO3' | 'CaCl2' | 'NaHCO3' | 'Mg'
export interface Solid { id: SolidId; name: string; formula: string; molar: number; per: Amounts; heat: number; color: string; note: string }
/** `heat` is the enthalpy of solution in kJ/mol. Magnesium does not dissolve in water: it only reacts with acid. */
export const SOLIDS: Record<SolidId, Solid> = {
  NH4NO3: { id: 'NH4NO3', name: 'Ammonium nitrate', formula: 'NH₄NO₃', molar: 80.04, per: { Am: 1, NO3: 1 }, heat: 25.7, color: '#f4f4f0', note: 'NH₄NO₃(s) → NH₄⁺(aq) + NO₃⁻(aq)   ΔH = +25.7 kJ/mol' },
  CaCl2: { id: 'CaCl2', name: 'Calcium chloride, anhydrous', formula: 'CaCl₂', molar: 110.98, per: { Ca: 1, Cl: 2 }, heat: -81.3, color: '#eef0f2', note: 'CaCl₂(s) → Ca²⁺(aq) + 2Cl⁻(aq)   ΔH = −81.3 kJ/mol' },
  NaHCO3: { id: 'NaHCO3', name: 'Sodium hydrogencarbonate', formula: 'NaHCO₃', molar: 84.01, per: { Na: 1, C: 1 }, heat: 18.7, color: '#ffffff', note: 'NaHCO₃(s) → Na⁺(aq) + HCO₃⁻(aq)   ΔH = +18.7 kJ/mol' },
  Mg: { id: 'Mg', name: 'Magnesium ribbon', formula: 'Mg', molar: 24.31, per: { Mg: 1 }, heat: 0, color: '#9a9da3', note: 'Mg(s) + 2H⁺(aq) → Mg²⁺(aq) + H₂(g)   ΔH = −466.9 kJ/mol' },
}
const HEAT = { strong: -57.1, acetic: -55.2, ammonia: -52.2, carbonate: 12.7, magnesium: -466.9 }

export type SaltId = 'AgCl' | 'AgI' | 'BaSO4' | 'PbI2' | 'PbSO4' | 'PbCl2' | 'CuOH2'
export interface Salt { id: SaltId; formula: string; name: string; cation: Species; anion: Species | 'OH'; a: number; b: number; ksp: number; color: string; colorName: string; net: string }
export const SALTS: Salt[] = [
  { id: 'AgI', formula: 'AgI', name: 'silver iodide', cation: 'Ag', anion: 'I', a: 1, b: 1, ksp: 8.5e-17, color: '#ecdf9a', colorName: 'pale yellow', net: 'Ag⁺(aq) + I⁻(aq) → AgI(s)' },
  { id: 'AgCl', formula: 'AgCl', name: 'silver chloride', cation: 'Ag', anion: 'Cl', a: 1, b: 1, ksp: 1.8e-10, color: '#f7f7f5', colorName: 'curdy white', net: 'Ag⁺(aq) + Cl⁻(aq) → AgCl(s)' },
  { id: 'BaSO4', formula: 'BaSO₄', name: 'barium sulfate', cation: 'Ba', anion: 'SO4', a: 1, b: 1, ksp: 1.1e-10, color: '#ffffff', colorName: 'white', net: 'Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)' },
  { id: 'PbI2', formula: 'PbI₂', name: 'lead(II) iodide', cation: 'Pb', anion: 'I', a: 1, b: 2, ksp: 9.8e-9, color: '#f5c400', colorName: 'golden yellow', net: 'Pb²⁺(aq) + 2I⁻(aq) → PbI₂(s)' },
  { id: 'PbSO4', formula: 'PbSO₄', name: 'lead(II) sulfate', cation: 'Pb', anion: 'SO4', a: 1, b: 1, ksp: 2.5e-8, color: '#fafafa', colorName: 'white', net: 'Pb²⁺(aq) + SO₄²⁻(aq) → PbSO₄(s)' },
  { id: 'PbCl2', formula: 'PbCl₂', name: 'lead(II) chloride', cation: 'Pb', anion: 'Cl', a: 1, b: 2, ksp: 1.7e-5, color: '#f4f6f8', colorName: 'white', net: 'Pb²⁺(aq) + 2Cl⁻(aq) → PbCl₂(s)' },
  { id: 'CuOH2', formula: 'Cu(OH)₂', name: 'copper(II) hydroxide', cation: 'Cu', anion: 'OH', a: 1, b: 2, ksp: 2.2e-20, color: '#4aa8d8', colorName: 'gelatinous blue', net: 'Cu²⁺(aq) + 2OH⁻(aq) → Cu(OH)₂(s)' },
]

export type IndicatorId = 'universal' | 'phenolphthalein'
export interface Mix {
  volume: number                                  // mL
  temperature: number                             // °C
  n: Amounts                                      // mol in solution
  salts: Partial<Record<SaltId, number>>          // mol precipitated
  solids: Partial<Record<SolidId, number>>        // g not yet dissolved or reacted
  added: Partial<Record<ReagentId, number>>       // mL of each solution, for the notebook
  weighed: Partial<Record<SolidId, number>>       // g of each solid, for the notebook
  heat: number                                    // kJ released (+) or absorbed (−) so far
  gas: { CO2: number; H2: number }                // mol evolved
  indicator: IndicatorId | null
}
export const ROOM = 25
export const emptyMix = (): Mix => ({ volume: 0, temperature: ROOM, n: {}, salts: {}, solids: {}, added: {}, weighed: {}, heat: 0, gas: { CO2: 0, H2: 0 }, indicator: null })

const get = (n: Amounts, s: Species) => n[s] ?? 0
/** Net fixed charge in mol: positive means that much OH⁻ must balance it, negative means H⁺. */
const fixedCharge = (n: Amounts) => (Object.keys(n) as Species[]).reduce((q, s) => q + CHARGE[s] * get(n, s), 0)
/** Acid left after every acid–base pair has reacted, in mol of H⁺. Negative is base left. */
export const acidExcess = (n: Amounts) => -fixedCharge(n) + get(n, 'Ac') - get(n, 'Am') + get(n, 'C')

/** Solve the charge balance for [H⁺] by bisection on pH. It falls steadily with pH, so there is exactly one root. */
export const pHOf = (mix: Mix) => {
  if (mix.volume <= 0) return 7
  const L = mix.volume / 1000
  const q = fixedCharge(mix.n) / L, ac = get(mix.n, 'Ac') / L, am = get(mix.n, 'Am') / L, s = get(mix.n, 'SO4') / L, c = get(mix.n, 'C') / L
  const balance = (pH: number) => {
    const h = 10 ** -pH
    const d = h * h + KA1_CARBONIC * h + KA1_CARBONIC * KA2_CARBONIC
    return q + h - KW / h + (am * h) / (h + KA_AMMONIUM) - (ac * KA_ACETIC) / (h + KA_ACETIC) + (s * h) / (h + KA2_SULFURIC)
      - (c * (KA1_CARBONIC * h + 2 * KA1_CARBONIC * KA2_CARBONIC)) / d
  }
  let lo = -1.5, hi = 15.5
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (balance(mid) > 0) lo = mid; else hi = mid }
  return (lo + hi) / 2
}

/** Move ions between solution and precipitate until each salt sits at its Ksp, or is fully dissolved. */
const equilibrate = (mix: Mix) => {
  if (mix.volume <= 0) return
  const L = mix.volume / 1000
  for (let round = 0; round < 6; round++) for (const salt of SALTS) {
    const solid = mix.salts[salt.id] ?? 0
    const cation = get(mix.n, salt.cation) + salt.a * solid
    if (cation <= 0) continue
    // Hydroxide is not stored: it is whatever strong base is left over.
    const free = salt.anion === 'OH' ? Math.max(0, fixedCharge(mix.n)) : get(mix.n, salt.anion)
    const anion = free + salt.b * solid
    const most = Math.min(cation / salt.a, anion / salt.b)
    const Q = (x: number) => ((cation - salt.a * x) / L) ** salt.a * ((anion - salt.b * x) / L) ** salt.b
    let x = 0
    if (most > 0 && Q(0) > salt.ksp) {
      let lo = 0, hi = most
      for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (Q(mid) > salt.ksp) lo = mid; else hi = mid }
      x = lo
    }
    mix.salts[salt.id] = x
    mix.n[salt.cation] = cation - salt.a * x
    if (salt.anion !== 'OH') mix.n[salt.anion] = anion - salt.b * x
  }
}

const release = (mix: Mix, kJ: number) => {
  mix.heat += kJ
  const mass = mix.volume + (Object.values(mix.weighed) as number[]).reduce((s, g) => s + g, 0)
  if (mass > 0) mix.temperature += (kJ * 1000) / (mass * SPECIFIC_HEAT)
}

/** Heat per mole of water formed, by the weakest partner present. */
const neutralHeat = (a: Mix, b: Mix) => (get(a.n, 'Ac') + get(b.n, 'Ac') > 0 ? HEAT.acetic : get(a.n, 'Am') + get(b.n, 'Am') > 0 ? HEAT.ammonia : HEAT.strong)

export const solution = (id: ReagentId, molarity: number, mL: number): Mix => {
  const mix = emptyMix()
  mix.volume = mL
  mix.added = { [id]: mL }
  for (const [s, k] of Object.entries(REAGENTS[id].per) as [Species, number][]) mix.n[s] = (k * molarity * mL) / 1000
  return mix
}

/** Take `mL` out of a vessel, with its share of everything in it. */
export const draw = (from: Mix, mL: number): Mix => {
  const take = Math.min(mL, from.volume)
  const f = from.volume > 0 ? take / from.volume : 0
  const part = emptyMix()
  part.volume = take
  part.temperature = from.temperature
  part.indicator = from.indicator
  const share = <K extends string>(src: Partial<Record<K, number>>, out: Partial<Record<K, number>>) => {
    for (const k of Object.keys(src) as K[]) { const x = (src[k] ?? 0) * f; out[k] = x; src[k] = (src[k] ?? 0) - x }
  }
  share(from.n, part.n)
  share(from.salts, part.salts)
  share(from.solids, part.solids)
  share(from.added, part.added)
  share(from.weighed, part.weighed)
  from.volume -= take
  return part
}

export const pourInto = (into: Mix, part: Mix) => {
  if (part.volume <= 0) return
  const before = Math.max(0, acidExcess(into.n)) + Math.max(0, acidExcess(part.n))
  const dH = neutralHeat(into, part)
  const total = into.volume + part.volume
  into.temperature = (into.temperature * into.volume + part.temperature * part.volume) / total
  into.volume = total
  const gather = <K extends string>(src: Partial<Record<K, number>>, out: Partial<Record<K, number>>) => { for (const k of Object.keys(src) as K[]) out[k] = (out[k] ?? 0) + (src[k] ?? 0) }
  gather(part.n, into.n)
  gather(part.salts, into.salts)
  gather(part.solids, into.solids)
  gather(part.added, into.added)
  gather(part.weighed, into.weighed)
  into.indicator ??= part.indicator
  const formed = before - Math.max(0, acidExcess(into.n))
  if (formed > 0 && !get(into.n, 'C')) release(into, -dH * formed)
  equilibrate(into)
}

export const addSolid = (mix: Mix, id: SolidId, grams: number) => {
  mix.solids[id] = (mix.solids[id] ?? 0) + grams
  mix.weighed[id] = (mix.weighed[id] ?? 0) + grams
}

/** Advance dissolving and gas evolution. Returns true while something is still happening. */
export const react = (mix: Mix, dt: number, stirred = false) => {
  if (mix.volume <= 0) return false
  let busy = false
  for (const id of Object.keys(mix.solids) as SolidId[]) {
    const left = mix.solids[id] ?? 0
    if (left <= 0) continue
    const solid = SOLIDS[id]
    let g = Math.min(left, (left * 0.5 + 0.15) * dt * (stirred ? 3 : 1))
    if (id === 'Mg') {
      const acid = acidExcess(mix.n)
      if (acid <= 1e-7) continue
      g = Math.min(g, (acid / 2) * solid.molar)
      const mol = g / solid.molar
      mix.n.Mg = get(mix.n, 'Mg') + mol             // two H⁺ leave as H₂; the charge balance follows from Mg²⁺
      mix.gas.H2 += mol
      release(mix, -HEAT.magnesium * mol)
    } else {
      const mol = g / solid.molar
      for (const [s, k] of Object.entries(solid.per) as [Species, number][]) mix.n[s] = get(mix.n, s) + k * mol
      release(mix, -solid.heat * mol)
    }
    mix.solids[id] = left - g
    busy = true
  }
  const carbonate = get(mix.n, 'C')
  if (carbonate > 1e-9) {
    const acid = acidExcess(mix.n)                  // counts each HCO₃⁻ as neutral, so this is acid free to attack it
    const mol = Math.min(carbonate, Math.max(0, acid), (carbonate * 1.6 + 2e-4) * dt)
    if (mol > 1e-10) {
      mix.n.C = carbonate - mol
      mix.gas.CO2 += mol
      release(mix, -HEAT.carbonate * mol)
      busy = true
    }
  }
  return busy
}

export const concentration = (mix: Mix, s: Species) => (mix.volume > 0 ? get(mix.n, s) / (mix.volume / 1000) : 0)
export const precipitates = (mix: Mix) => SALTS.filter((s) => (mix.salts[s.id] ?? 0) > 2e-7)

// ---- What the eye sees -----------------------------------------------------------------------------------------
const UNIVERSAL: [number, [number, number, number]][] = [[0, [200, 22, 30]], [2, [226, 48, 32]], [4, [240, 132, 28]], [5.5, [246, 200, 44]], [7, [74, 168, 72]], [8.5, [28, 146, 128]], [10, [36, 88, 178]], [12, [84, 46, 150]], [14, [92, 24, 122]]]
const ramp = (pH: number): [number, number, number] => {
  const i = UNIVERSAL.findIndex(([p]) => p >= pH)
  if (i <= 0) return UNIVERSAL[i === 0 ? 0 : UNIVERSAL.length - 1][1]
  const [p0, a] = UNIVERSAL[i - 1], [p1, b] = UNIVERSAL[i], t = (pH - p0) / (p1 - p0)
  return a.map((x, k) => x + (b[k] - x) * t) as [number, number, number]
}
/** Colour and opacity. Copper follows Beer–Lambert, so dilution really does make it paler. */
export const look = (mix: Mix): { color: [number, number, number]; opacity: number } => {
  const cu = concentration(mix, 'Cu')
  let color: [number, number, number] = [235 * Math.exp(-3.2 * cu), 246 * Math.exp(-0.85 * cu), 252 * Math.exp(-0.12 * cu)]
  let opacity = 0.28 + 0.55 * (1 - Math.exp(-2.4 * cu))
  if (mix.indicator) {
    const pH = pHOf(mix)
    if (mix.indicator === 'universal') { color = ramp(pH); opacity = 0.72 }
    else {
      const k = 1 / (1 + 10 ** (9.1 - pH))          // phenolphthalein: colourless below 8.2, pink above 10
      color = [color[0] * (1 - k) + 232 * k, color[1] * (1 - k) + 34 * k, color[2] * (1 - k) + 132 * k]
      opacity = Math.max(opacity, 0.28 + 0.5 * k)
    }
  }
  return { color, opacity }
}

/** The balanced equation for what is in the vessel, or null when nothing in it reacts. */
export const equationFor = (mix: Mix): { full: string; ionic: string } | null => {
  const has = (id: ReagentId) => (mix.added[id] ?? 0) > 0.01
  const NEUTRAL: [ReagentId, ReagentId, string, string][] = [
    ['HCl', 'NaOH', 'HCl + NaOH → NaCl + H₂O', 'H⁺ + OH⁻ → H₂O'],
    ['H2SO4', 'NaOH', 'H₂SO₄ + 2NaOH → Na₂SO₄ + 2H₂O', 'H⁺ + OH⁻ → H₂O'],
    ['CH3COOH', 'NaOH', 'CH₃COOH + NaOH → CH₃COONa + H₂O', 'CH₃COOH + OH⁻ → CH₃COO⁻ + H₂O'],
    ['HCl', 'NH3', 'HCl + NH₃ → NH₄Cl', 'H⁺ + NH₃ → NH₄⁺'],
    ['H2SO4', 'NH3', 'H₂SO₄ + 2NH₃ → (NH₄)₂SO₄', 'H⁺ + NH₃ → NH₄⁺'],
    ['CH3COOH', 'NH3', 'CH₃COOH + NH₃ → CH₃COONH₄', 'CH₃COOH + NH₃ → CH₃COO⁻ + NH₄⁺'],
  ]
  for (const [a, b, full, ionic] of NEUTRAL) if (has(a) && has(b)) return { full, ionic }
  const PPT: [ReagentId, ReagentId, SaltId, string][] = [
    ['AgNO3', 'NaCl', 'AgCl', 'AgNO₃ + NaCl → AgCl↓ + NaNO₃'], ['AgNO3', 'KI', 'AgI', 'AgNO₃ + KI → AgI↓ + KNO₃'], ['AgNO3', 'BaCl2', 'AgCl', '2AgNO₃ + BaCl₂ → 2AgCl↓ + Ba(NO₃)₂'],
    ['BaCl2', 'Na2SO4', 'BaSO4', 'BaCl₂ + Na₂SO₄ → BaSO₄↓ + 2NaCl'], ['BaCl2', 'CuSO4', 'BaSO4', 'BaCl₂ + CuSO₄ → BaSO₄↓ + CuCl₂'],
    ['PbNO32', 'KI', 'PbI2', 'Pb(NO₃)₂ + 2KI → PbI₂↓ + 2KNO₃'], ['PbNO32', 'Na2SO4', 'PbSO4', 'Pb(NO₃)₂ + Na₂SO₄ → PbSO₄↓ + 2NaNO₃'],
    ['PbNO32', 'CuSO4', 'PbSO4', 'Pb(NO₃)₂ + CuSO₄ → PbSO₄↓ + Cu(NO₃)₂'], ['PbNO32', 'NaCl', 'PbCl2', 'Pb(NO₃)₂ + 2NaCl → PbCl₂↓ + 2NaNO₃'],
    ['PbNO32', 'BaCl2', 'PbCl2', 'Pb(NO₃)₂ + BaCl₂ → PbCl₂↓ + Ba(NO₃)₂'], ['CuSO4', 'NaOH', 'CuOH2', 'CuSO₄ + 2NaOH → Cu(OH)₂↓ + Na₂SO₄'],
  ]
  const formed = precipitates(mix)
  for (const [a, b, salt, full] of PPT) if (has(a) && has(b)) { const s = formed.find((f) => f.id === salt); if (s) return { full, ionic: s.net } }
  if (mix.gas.CO2 > 1e-6) return { full: has('HCl') ? 'NaHCO₃ + HCl → NaCl + H₂O + CO₂↑' : 'NaHCO₃ + H⁺ → Na⁺ + H₂O + CO₂↑', ionic: 'HCO₃⁻ + H⁺ → H₂O + CO₂↑' }
  if (mix.gas.H2 > 1e-6) return { full: 'Mg + 2HCl → MgCl₂ + H₂↑', ionic: 'Mg + 2H⁺ → Mg²⁺ + H₂↑' }
  const solid = (Object.keys(mix.weighed) as SolidId[]).find((id) => id !== 'Mg' && (mix.weighed[id] ?? 0) > 0 && mix.volume > 0)
  return solid ? { full: SOLIDS[solid].note.split('   ')[0], ionic: SOLIDS[solid].note.split('   ')[1] } : null
}
