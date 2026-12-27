/** The four experiments: what is on the bench, what counts as success, and how the finished work is scored. Pure data and rules. */
import type { MissionId } from '../../../shared/jeeverse'
import {
  acidExcess, concentration, equationFor, KA_ACETIC, look, pHOf, precipitates, REAGENTS, ROOM, SOLIDS, type IndicatorId, type Mix, type ReagentId, type SolidId,
} from '../sim/chemistry'
import { band } from '../sim/math'
import { f1, f2, thin, total, type Graph, type Part, type Result } from '../sim/types'

export type VesselKind = 'beaker' | 'flask' | 'cylinder' | 'tube'
export interface Trace { t: number; volume: number; pH: number; T: number; cu: number }
/** The engine's view of one vessel, handed to the rules. */
export interface Vessel { name: string; kind: VesselKind; mix: Mix; history: Trace[]; metered: boolean; warmed: boolean }
export interface Goal { text: string; done: boolean }
export interface Experiment {
  id: MissionId; title: string
  bottles: { id: ReagentId; M: number }[]; solids: SolidId[]; indicators: IndicatorId[]
  vessels: { kind: VesselKind; name: string; capacity: number }[]
  brief: string
  goals: (v: Vessel[], setup: number[]) => Goal[]
  score: (v: Vessel[], setup: number[], time: number) => Result
}

const ml = (mix: Mix, ...ids: ReagentId[]) => ids.reduce((s, id) => s + (mix.added[id] ?? 0), 0)
const grams = (mix: Mix, id: SolidId) => mix.weighed[id] ?? 0
const ACIDS: ReagentId[] = ['HCl', 'H2SO4', 'CH3COOH'], BASES: ReagentId[] = ['NaOH', 'NH3']
const pick = <T,>(xs: T[], value: (x: T) => number) => xs.reduce<T | null>((best, x) => (best === null || value(x) > value(best) ? x : best), null)

// ---- 1. Neutralisation -----------------------------------------------------------------------------------------
export const LAB1 = { acid: { id: 'H2SO4' as ReagentId, M: 0.25, mL: 40 }, base: { id: 'NaOH' as ReagentId, M: 0.8 }, answer: 25 }
const STRENGTH: Partial<Record<ReagentId, number>> = { HCl: 0.5, H2SO4: 0.25, CH3COOH: 0.5, NaOH: 0.8, NH3: 0.8 }
const equivalents = (mix: Mix, ids: ReagentId[]) => ids.reduce((s, id) => s + (ml(mix, id) / 1000) * STRENGTH[id]! * REAGENTS[id].equivalents!, 0)
const mixed = (v: Vessel[]) => pick(v.filter((x) => ml(x.mix, ...ACIDS) >= 5 && ml(x.mix, ...BASES) >= 1), (x) => x.mix.volume)
const mismatch = (mix: Mix) => (Math.abs(acidExcess(mix.n)) / Math.max(1e-9, equivalents(mix, ACIDS))) * 100

const neutral: Experiment = {
  id: 'lab1', title: 'Neutralisation',
  brief: 'Neutralise at least 30 mL of any acid with a base. Aim for equal moles of H⁺ and OH⁻.',
  bottles: [{ id: 'HCl', M: 0.5 }, { id: 'H2SO4', M: 0.25 }, { id: 'CH3COOH', M: 0.5 }, { id: 'NaOH', M: 0.8 }, { id: 'NH3', M: 0.8 }, { id: 'water', M: 0 }],
  solids: [], indicators: ['universal', 'phenolphthalein'],
  vessels: [{ kind: 'beaker', name: 'Beaker', capacity: 250 }, { kind: 'cylinder', name: 'Measuring cylinder', capacity: 100 }, { kind: 'flask', name: 'Conical flask', capacity: 250 }],
  goals: (v) => {
    const m = mixed(v), acid = pick(v, (x) => ml(x.mix, ...ACIDS))
    return [
      { text: 'At least 30 mL of acid in one vessel', done: !!acid && ml(acid.mix, ...ACIDS) >= 29.5 },
      { text: 'Indicator or pH probe in it', done: v.some((x) => ml(x.mix, ...ACIDS) >= 5 && (x.metered || !!x.mix.indicator)) },
      { text: 'Moles of acid and base within 3%', done: !!m && ml(m.mix, ...ACIDS) >= 29.5 && mismatch(m.mix) <= 3 },
    ]
  },
  score: (v, setup, time) => {
    const m = mixed(v)
    const parts: Part[] = [
      { label: 'Matched the moles', weight: 50, score: m && ml(m.mix, ...ACIDS) >= 29.5 ? band(mismatch(m.mix), 1, 22) : 0, detail: m ? `${f2(equivalents(m.mix, ACIDS) * 1000)} mmol H⁺ available against ${f2(equivalents(m.mix, BASES) * 1000)} mmol base` : 'No acid and base were mixed' },
      { label: 'Calculated the volume', weight: 30, score: band(setup[0] - LAB1.answer, 0.5, 20), detail: `You said ${f1(setup[0])} mL, stoichiometry gives ${LAB1.answer} mL` },
      { label: 'Followed the pH', weight: 20, score: m ? (m.metered ? 60 : 0) + (m.mix.indicator ? 40 : 0) : 0, detail: m ? `${m.metered ? 'pH probe used' : 'No pH probe'}, ${m.mix.indicator ? `${m.mix.indicator} added` : 'no indicator'}` : 'Nothing to measure' },
    ]
    const acid = m && ACIDS.find((id) => ml(m.mix, id) > 0.5), base = m && BASES.find((id) => ml(m.mix, id) > 0.5)
    const pH = m ? pHOf(m.mix) : 7
    const weak = acid === 'CH3COOH' || base === 'NH3'
    return {
      score: total(parts), accuracy: total(parts), time, parts,
      mistakes: [
        ...(!m ? ['Pour an acid and a base into the same vessel, then finish.'] : []),
        ...(m && mismatch(m.mix) > 3 ? [acidExcess(m.mix.n) > 0 ? `Acid was left over: ${f2(acidExcess(m.mix.n) * 1000)} mmol. Near the end, add base by drops.` : `You passed the end point by ${f2(-acidExcess(m.mix.n) * 1000)} mmol of base. Near the end, one millilitre changes pH by several units.`] : []),
        ...(Math.abs(setup[0] - 12.5) < 1 ? ['Each H₂SO₄ gives two H⁺, so it needs twice as many moles of NaOH.'] : []),
      ],
      stats: m && acid && base ? [{ label: REAGENTS[acid].formula, value: `${f1(ml(m.mix, acid))} mL` }, { label: REAGENTS[base].formula, value: `${f1(ml(m.mix, base))} mL` }, { label: 'Final pH', value: f2(pH) }, { label: 'Temperature', value: `${f1(m.mix.temperature)} °C` }] : [],
      graphs: m ? [
        { title: 'pH as you poured', x: 'volume in vessel (mL)', y: 'pH', series: [{ name: 'Neutral', points: [[m.history[0]?.volume ?? 0, 7], [m.mix.volume, 7]], ideal: true }, { name: 'Your mixture', points: thin(m.history.map((h) => [h.volume, h.pH])) }], note: 'Flat, then a sudden jump at the equivalence point.' },
        { title: 'Temperature as you poured', x: 'volume in vessel (mL)', y: '°C', series: [{ name: 'Your mixture', points: thin(m.history.map((h) => [h.volume, h.T])) }], note: 'Neutralisation is exothermic: it warms until one reactant runs out.' },
      ] : [],
      maths: [
        { title: `${LAB1.acid.mL} mL of ${LAB1.acid.M} M H₂SO₄ with ${LAB1.base.M} M NaOH`, lines: ['H₂SO₄ + 2NaOH → Na₂SO₄ + 2H₂O', 'n(H⁺) = 2 × 0.25 × 40 = 20 mmol', 'V(NaOH) = 20 / 0.8 = 25 mL'] },
        ...(m && acid && base ? [{ title: 'Your mixture', lines: [equationFor(m.mix)?.full ?? '', `Acid: ${f1(ml(m.mix, acid))} mL × ${STRENGTH[acid]} M × ${REAGENTS[acid].equivalents} = ${f2(equivalents(m.mix, [acid]) * 1000)} mmol H⁺`, `Base: ${f1(ml(m.mix, base))} mL × ${STRENGTH[base]} M = ${f2(equivalents(m.mix, [base]) * 1000)} mmol`, weak ? `Equivalence is not at pH 7 here, because the salt reacts with water (Kₐ of acetic acid = ${KA_ACETIC})` : 'Strong acid and strong base: equivalence at pH 7'] }] : []),
      ],
    }
  },
}

// ---- 2. Precipitation ------------------------------------------------------------------------------------------
const SALT_BOTTLES: ReagentId[] = ['AgNO3', 'NaCl', 'BaCl2', 'Na2SO4', 'PbNO32', 'KI', 'CuSO4', 'NaOH', 'KNO3']
export const LAB2 = { answer: 40 }
const reagents = (m: Mix) => SALT_BOTTLES.filter((id) => ml(m, id) >= 1)
const WHITE = ['AgCl', 'BaSO4', 'PbSO4', 'PbCl2']
const finds = (v: Vessel[]) => {
  const pairs = v.filter((x) => reagents(x.mix).length >= 2)
  const formed = (ids: string[]) => pairs.find((x) => precipitates(x.mix).some((s) => ids.includes(s.id)))
  return { yellow: formed(['PbI2']), white: formed(WHITE), blue: formed(['CuOH2']), clear: pairs.find((x) => precipitates(x.mix).length === 0) }
}
const ratioError = (x?: Vessel) => { if (!x) return 100; const pb = ml(x.mix, 'PbNO32'), i = ml(x.mix, 'KI'); return pb > 0 ? Math.abs(i / (2 * pb) - 1) * 100 : 100 }

const precipitation: Experiment = {
  id: 'lab2', title: 'Precipitation',
  brief: 'All bottles are 0.10 M. Make a golden, a white and a blue precipitate in separate vessels, and find one pair that stays clear.',
  bottles: SALT_BOTTLES.map((id) => ({ id, M: 0.1 })), solids: [], indicators: [],
  vessels: [1, 2, 3, 4].map((n) => ({ kind: n <= 2 ? 'beaker' as const : 'tube' as const, name: n <= 2 ? `Beaker ${n}` : `Boiling tube ${n - 2}`, capacity: n <= 2 ? 150 : 60 })),
  goals: (v) => { const f = finds(v); return [{ text: 'Golden precipitate, PbI₂', done: !!f.yellow }, { text: 'White precipitate', done: !!f.white }, { text: 'Blue precipitate, Cu(OH)₂', done: !!f.blue }, { text: 'Two solutions that stay clear', done: !!f.clear }] },
  score: (v, setup, time) => {
    const f = finds(v)
    const found = [f.yellow, f.white, f.blue, f.clear]
    const parts: Part[] = [
      { label: 'Found the products', weight: 60, score: found.filter(Boolean).length * 25, detail: `${found.filter(Boolean).length} of 4 outcomes made` },
      { label: 'Exact amounts for PbI₂', weight: 15, score: band(ratioError(f.yellow), 6, 70), detail: f.yellow ? `${f1(ml(f.yellow.mix, 'PbNO32'))} mL Pb(NO₃)₂ with ${f1(ml(f.yellow.mix, 'KI'))} mL KI. The ratio should be 1 : 2` : 'PbI₂ was not made' },
      { label: 'Calculated the volume', weight: 25, score: band(setup[0] - LAB2.answer, 1, 30), detail: `You said ${f1(setup[0])} mL, stoichiometry gives ${LAB2.answer} mL` },
    ]
    const lines = v.filter((x) => reagents(x.mix).length >= 2).map((x) => { const e = equationFor(x.mix); return e ? `${x.name}: ${e.ionic}` : `${x.name}: ${reagents(x.mix).map((r) => REAGENTS[r].formula).join(' + ')} → no reaction` })
    const y = f.yellow
    return {
      score: total(parts), accuracy: total(parts), time, parts,
      mistakes: [
        ...(!f.yellow ? ['PbI₂ needs Pb²⁺ and I⁻: lead nitrate with potassium iodide.'] : []), ...(!f.blue ? ['Cu(OH)₂ needs Cu²⁺ and OH⁻: copper sulfate with sodium hydroxide.'] : []),
        ...(!f.white ? ['White: Ag⁺ with Cl⁻, or Ba²⁺ with SO₄²⁻.'] : []), ...(!f.clear ? ['All nitrates and all Na⁺ and K⁺ salts dissolve, so NaCl with KNO₃ stays clear.'] : []),
        ...(Math.abs(setup[0] - 20) < 1 ? ['PbI₂ holds two iodides for each lead, so KI must be double.'] : []),
      ],
      stats: v.filter((x) => precipitates(x.mix).length).slice(0, 4).map((x) => { const s = precipitates(x.mix)[0]; return { label: s.formula, value: `${f2((x.mix.salts[s.id] ?? 0) * 1000)} mmol` } }),
      graphs: y ? [pbGraph(y)] : [],
      maths: [
        { title: '20 mL of 0.10 M Pb(NO₃)₂', lines: ['Pb(NO₃)₂ + 2KI → PbI₂↓ + 2KNO₃', 'n(Pb²⁺) = 2 mmol → n(I⁻) = 4 mmol', 'V(KI) = 4 / 0.10 = 40 mL'] },
        { title: 'Net ionic equations of your mixtures', lines: lines.length ? lines : ['No mixtures yet'] },
        { title: 'When does a precipitate form?', lines: ['When the ionic product exceeds Ksp', 'PbI₂: [Pb²⁺][I⁻]² > 9.8 × 10⁻⁹'] },
      ],
    }
  },
}
/** How much PbI₂ any volume of KI would give for the lead you actually poured: the limiting reagent as a picture. */
const pbGraph = (v: Vessel): Graph => {
  const pb = ml(v.mix, 'PbNO32') * 0.1, ki = ml(v.mix, 'KI')
  const end = Math.max(ki * 1.3, pb * 30)
  return { title: 'Limiting reagent', x: 'KI added (mL)', y: 'PbI₂ (mmol)', series: [{ name: 'Possible with your lead', points: [[0, 0], [pb * 20, pb], [end, pb]], ideal: true }, { name: 'You', points: [[ki, 0], [ki, (v.mix.salts.PbI2 ?? 0) * 1000]] }], note: 'PbI₂ rises until the lead runs out. The corner is the exact 1 : 2 ratio.' }
}

// ---- 3. Dilution -----------------------------------------------------------------------------------------------
export const LAB3 = { stock: 1, M: 0.2, V: 100, answer: 20 }
const diluted = (v: Vessel[]) => pick(v.filter((x) => ml(x.mix, 'CuSO4') > 0.5 && ml(x.mix, 'water') > 0.5), (x) => x.mix.volume)

const dilution: Experiment = {
  id: 'lab3', title: 'Dilution',
  brief: 'From 1.00 M copper sulfate and water, make 100 mL of 0.20 M solution.',
  bottles: [{ id: 'CuSO4', M: 1 }, { id: 'water', M: 0 }], solids: [], indicators: [],
  vessels: [{ kind: 'cylinder', name: 'Measuring cylinder', capacity: 100 }, { kind: 'flask', name: 'Conical flask', capacity: 250 }, { kind: 'beaker', name: 'Beaker', capacity: 250 }],
  goals: (v) => {
    const d = diluted(v), c = d ? concentration(d.mix, 'Cu') : 0
    return [{ text: 'Copper sulfate and water together', done: !!d }, { text: 'Volume 100 ± 3 mL', done: !!d && Math.abs(d.mix.volume - 100) <= 3 }, { text: 'Concentration 0.20 ± 0.01 M', done: Math.abs(c - 0.2) <= 0.01 }]
  },
  score: (v, setup, time) => {
    const d = diluted(v), c = d ? concentration(d.mix, 'Cu') : 0, V = d?.mix.volume ?? 0, v1 = d ? ml(d.mix, 'CuSO4') : 0
    const parts: Part[] = [
      { label: 'Concentration', weight: 45, score: d ? band(((c - LAB3.M) / LAB3.M) * 100, 2, 40) : 0, detail: d ? `${c.toFixed(3)} M, target 0.200 M` : 'Nothing was diluted' },
      { label: 'Final volume', weight: 25, score: d ? band(V - LAB3.V, 1.5, 35) : 0, detail: `${f1(V)} mL, target 100 mL` },
      { label: 'Calculated V₁', weight: 30, score: band(setup[0] - LAB3.answer, 0.5, 18), detail: `You said ${f1(setup[0])} mL, M₂V₂/M₁ gives ${LAB3.answer} mL` },
    ]
    const h = d?.history ?? []
    return {
      score: total(parts), accuracy: total(parts), time, parts,
      mistakes: [
        ...(d && c > 0.21 ? ['Too concentrated: add water. The moles of copper stay the same while the volume grows.'] : []), ...(d && c < 0.19 ? ['Too dilute. Water cannot be taken back out, so measure the stock first.'] : []),
        ...(Math.abs(setup[0] - 80) < 1 ? ['80 mL is the water, not the stock: V₁ + water = V₂.'] : []),
      ],
      stats: d ? [{ label: 'Initial', value: `1.00 M, ${f1(v1)} mL` }, { label: 'Final', value: `${c.toFixed(3)} M, ${f1(V)} mL` }, { label: 'Moles of Cu²⁺', value: `${f2(v1)} mmol` }, { label: 'Dilution factor', value: `×${f2(1 / Math.max(c, 1e-6))}` }] : [],
      graphs: d ? [{ title: 'Concentration as you poured', x: 'volume (mL)', y: '[Cu²⁺] (M)', series: [{ name: 'M₁V₁ / V', points: Array.from({ length: 40 }, (_, i) => { const x = v1 + ((Math.max(V, 100) - v1) * i) / 39; return [x, v1 / x] as [number, number] }), ideal: true }, { name: 'You', points: thin(h.map((p) => [p.volume, p.cu])) }], note: 'With fixed moles, concentration falls as 1/V.' }] : [],
      maths: [
        { title: 'Plan', lines: ['M₁V₁ = M₂V₂', '1.00 × V₁ = 0.20 × 100', 'V₁ = 20 mL, then water up to 100 mL'] },
        ...(d ? [{ title: 'Your solution', lines: [`Moles: 1.00 M × ${f1(v1)} mL = ${f2(v1)} mmol, unchanged by water`, `M₂ = ${f2(v1)} / ${f1(V)} = ${c.toFixed(3)} M`] }] : []),
      ],
    }
  },
}

// ---- 4. Heat of reaction ---------------------------------------------------------------------------------------
export const LAB4 = { water: 100, cold: 15, warm: 45, answers: [15, 12.9] }
const lowest = (x: Vessel | null) => (x ? Math.min(ROOM, x.mix.temperature, ...x.history.map((h) => h.T)) : ROOM)
const highest = (x: Vessel | null) => (x ? Math.max(ROOM, x.mix.temperature, ...x.history.map((h) => h.T)) : ROOM)
const packs = (v: Vessel[]) => ({
  cold: pick(v.filter((x) => grams(x.mix, 'NH4NO3') > 0.2 && ml(x.mix, 'water') > 20), (x) => grams(x.mix, 'NH4NO3')),
  hot: pick(v.filter((x) => grams(x.mix, 'CaCl2') > 0.2 && ml(x.mix, 'water') > 20), (x) => grams(x.mix, 'CaCl2')),
  gas: v.find((x) => x.mix.gas.CO2 > 1e-5 || x.mix.gas.H2 > 1e-5),
})

const heat: Experiment = {
  id: 'lab4', title: 'Hot pack, cold pack',
  brief: 'Use about 100 mL of water each time. Cool one vessel to 15 °C with ammonium nitrate and warm another to 45 °C with calcium chloride. Then release a gas.',
  bottles: [{ id: 'water', M: 0 }, { id: 'HCl', M: 1 }], solids: ['NH4NO3', 'CaCl2', 'NaHCO3', 'Mg'], indicators: [],
  vessels: [{ kind: 'beaker', name: 'Beaker 1', capacity: 250 }, { kind: 'beaker', name: 'Beaker 2', capacity: 250 }, { kind: 'flask', name: 'Conical flask', capacity: 250 }],
  goals: (v) => { const p = packs(v); return [{ text: 'Cold pack: 15 ± 1.5 °C', done: Math.abs(lowest(p.cold) - 15) <= 1.5 }, { text: 'Hot pack: 45 ± 2 °C', done: Math.abs(highest(p.hot) - 45) <= 2 }, { text: 'A reaction that releases gas', done: !!p.gas }] },
  score: (v, setup, time) => {
    const p = packs(v), lo = lowest(p.cold), hi = highest(p.hot)
    const parts: Part[] = [
      { label: 'Cold pack', weight: 30, score: p.cold ? band(lo - LAB4.cold, 0.8, 9) : 0, detail: p.cold ? `Reached ${f1(lo)} °C with ${f1(grams(p.cold.mix, 'NH4NO3'))} g` : 'Not made' },
      { label: 'Hot pack', weight: 30, score: p.hot ? band(hi - LAB4.warm, 1.2, 18) : 0, detail: p.hot ? `Reached ${f1(hi)} °C with ${f1(grams(p.hot.mix, 'CaCl2'))} g` : 'Not made' },
      { label: 'Calculated the masses', weight: 28, score: (band(setup[0] - LAB4.answers[0], 0.8, 14) + band(setup[1] - LAB4.answers[1], 0.8, 12)) / 2, detail: `You said ${f1(setup[0])} g and ${f1(setup[1])} g, q = mcΔT gives 15.0 g and 12.9 g` },
      { label: 'Released a gas', weight: 12, score: p.gas ? 100 : 0, detail: p.gas ? equationFor(p.gas.mix)?.full ?? 'Gas released' : 'Try sodium hydrogencarbonate or magnesium with acid' },
    ]
    const temp = (x: Vessel, title: string, goal: number, note: string): Graph => ({ title, x: 't (s)', y: '°C', series: [{ name: 'Target', points: [[0, goal], [(x.history.at(-1)?.t ?? 1) - x.history[0].t, goal]], ideal: true }, { name: x.name, points: thin(x.history.map((h) => [h.t - x.history[0].t, h.T])) }], note })
    const own = (x: Vessel | null, id: SolidId, T: number) => (x ? [{ title: `Your ${SOLIDS[id].name.toLowerCase()} mixture`, lines: [SOLIDS[id].note, `n = ${f1(grams(x.mix, id))} / ${f1(SOLIDS[id].molar)} = ${f2(grams(x.mix, id) / SOLIDS[id].molar)} mol`, `q ${T > ROOM ? 'released' : 'absorbed'} = ${f2(Math.abs((grams(x.mix, id) / SOLIDS[id].molar) * SOLIDS[id].heat))} kJ`, `${ROOM} °C → ${f1(T)} °C`] }] : [])
    return {
      score: total(parts), accuracy: total(parts), time, parts,
      mistakes: [
        ...(p.cold && lo > 16.5 ? ['Cold pack too warm: more moles of salt absorb more heat.'] : []), ...(p.cold && lo < 13.5 ? ['Cold pack too cold: less salt was needed.'] : []),
        ...(p.hot && hi > 47 ? ['Hot pack too hot: heat released grows with the moles dissolved.'] : []), ...(p.hot && hi < 43 ? ['Hot pack too cool: add more calcium chloride, or use less water.'] : []),
      ],
      stats: [{ label: 'Before', value: '25.0 °C' }, { label: 'Endothermic', value: `${f1(lo)} °C` }, { label: 'Exothermic', value: `${f1(hi)} °C` }, { label: 'Gas', value: p.gas ? `${f2((p.gas.mix.gas.CO2 + p.gas.mix.gas.H2) * 1000)} mmol` : 'none' }],
      graphs: [...(p.cold?.history.length ? [temp(p.cold, 'Cold pack', 15, 'Heat flows from the water into the dissolving salt: endothermic, ΔH > 0.')] : []), ...(p.hot?.history.length ? [temp(p.hot, 'Hot pack', 45, 'Hydration of Ca²⁺ releases more energy than the lattice needs: exothermic, ΔH < 0.')] : [])],
      maths: [
        { title: 'Mass of NH₄NO₃ for 25 → 15 °C', lines: ['n ΔH = m c ΔT', '(x / 80.04) × 25 700 = (100 + x) × 4.18 × 10', 'x ≈ 15.0 g'] },
        { title: 'Mass of CaCl₂ for 25 → 45 °C', lines: ['(x / 110.98) × 81 300 = (100 + x) × 4.18 × 20', 'x ≈ 12.9 g'] },
        ...own(p.cold, 'NH4NO3', lo), ...own(p.hot, 'CaCl2', hi),
      ],
    }
  },
}

export const EXPERIMENTS: Partial<Record<MissionId, Experiment>> = { lab1: neutral, lab2: precipitation, lab3: dilution, lab4: heat }

// ---- Notebook --------------------------------------------------------------------------------------------------
export interface Entry { title: string; chemicals: string[]; equation: string; ionic: string; observations: string[]; result: string; why: string; concepts: string }

/** A notebook page for one vessel, written from its state. */
export const entryFor = (experiment: Experiment, v: Vessel): Entry | null => {
  const { mix } = v
  const liquids = (Object.keys(mix.added) as ReagentId[]).filter((id) => ml(mix, id) > 0.05), solids = (Object.keys(mix.weighed) as SolidId[]).filter((id) => grams(mix, id) > 0.05)
  if (liquids.length + solids.length < 2) return null
  const M = (id: ReagentId) => experiment.bottles.find((b) => b.id === id)?.M ?? 0
  const e = equationFor(mix), formed = precipitates(mix), [r, g, b] = look(mix).color
  const T = mix.temperature, warm = T - ROOM
  const observations = [
    ...formed.map((s) => `A ${s.colorName} precipitate of ${s.name} formed`),
    ...(mix.gas.CO2 > 1e-6 ? [`Brisk bubbles of CO₂, ${f2(mix.gas.CO2 * 1000)} mmol`] : []), ...(mix.gas.H2 > 1e-6 ? [`Bubbles of H₂ from the metal surface, ${f2(mix.gas.H2 * 1000)} mmol`] : []),
    ...(Math.abs(warm) > 0.3 ? [`Temperature ${warm > 0 ? 'rose' : 'fell'} from 25.0 to ${f1(T)} °C`] : []),
    ...(mix.indicator ? [`${mix.indicator === 'universal' ? 'Universal indicator' : 'Phenolphthalein'} shows pH ${f1(pHOf(mix))}`] : v.metered ? [`pH probe reads ${f2(pHOf(mix))}`] : []),
    ...(r < 190 && b > g ? ['The solution is blue from Cu²⁺ ions'] : []),
  ]
  const acidBase = ml(mix, ...ACIDS) > 0.5 && ml(mix, ...BASES) > 0.5 && !formed.length
  const only = liquids.length === 2 && liquids.includes('water') && !solids.length
  return {
    title: v.name,
    chemicals: [...liquids.map((id) => `${f1(ml(mix, id))} mL ${REAGENTS[id].formula}${M(id) ? ` (${M(id)} M)` : ''}`), ...solids.map((id) => `${f1(grams(mix, id))} g ${SOLIDS[id].formula}`)],
    equation: e?.full ?? (only ? 'No reaction: dilution' : 'No reaction'), ionic: e?.ionic ?? '',
    observations: observations.length ? observations : ['No visible change'],
    result: acidBase ? (Math.abs(acidExcess(mix.n)) < 2e-4 ? `Neutralised, pH ${f1(pHOf(mix))}` : `${acidExcess(mix.n) > 0 ? 'Acid' : 'Base'} in excess by ${f2(Math.abs(acidExcess(mix.n)) * 1000)} mmol`)
      : formed.length ? `${f2((mix.salts[formed[0].id] ?? 0) * 1000)} mmol of ${formed[0].formula}` : only && ml(mix, 'CuSO4') ? `${concentration(mix, 'Cu').toFixed(3)} M CuSO₄` : `${f1(mix.volume)} mL at ${f1(T)} °C`,
    why: acidBase ? 'H⁺ and OH⁻ combine to water. The other ions are spectators and form the salt.' : formed.length ? 'The ionic product passed Ksp, so the excess ions left the solution as a solid.' : mix.gas.CO2 > 1e-6 ? 'Hydrogencarbonate takes H⁺ and breaks down into water and carbon dioxide.' : mix.gas.H2 > 1e-6 ? 'Magnesium is oxidised and H⁺ is reduced to hydrogen.' : solids.length ? (warm < 0 ? 'Breaking the lattice needs more energy than hydration returns.' : 'Hydration returns more energy than breaking the lattice needs.') : only ? 'Water adds volume but no solute, so moles stay fixed.' : 'Every possible product is soluble, so all ions stay in solution.',
    concepts: acidBase ? 'Neutralisation, stoichiometry, salt hydrolysis' : formed.length ? 'Solubility product, ionic equations, limiting reagent' : mix.gas.CO2 + mix.gas.H2 > 1e-6 ? 'Gas evolution, limiting reagent' : solids.length ? 'Enthalpy of solution, calorimetry' : only ? 'Molarity, M₁V₁ = M₂V₂' : 'Solubility rules, spectator ions',
  }
}
