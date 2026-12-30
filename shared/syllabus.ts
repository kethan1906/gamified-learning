/**
 * The syllabus index. This file is the only place that knows what is examined; everything else reads it.
 *
 * Units and topics follow the official documents:
 *   JEE:  NTA, JEE (Main) 2027 syllabus, Paper 1 (uploaded 24 October 2026).
 *   NEET: NMC, NEET (UG) syllabus of 22 December 2025. NMC had not published a separate 2027 syllabus by 28 December 2026.
 * JEE Advanced has its own syllabus and is not covered.
 *
 * A topic is written "Name > the experience designed for it". Whether that experience can be played yet is decided by
 * shared/games: a topic is live only when a game there names it.
 */
import { watch } from './content'

export type Exam = 'jee' | 'neet'
export type SubjectId = 'physics' | 'chemistry' | 'mathematics' | 'biology'
export interface Topic { id: string; name: string; plan: string }
export interface Unit { id: string; subject: SubjectId; branch?: string; number: number; name: string; exams: Exam[]; topics: Topic[] }

export const EXAMS: Record<Exam, { name: string; full: string; source: string; url: string; subjects: SubjectId[] }> = {
  jee: { name: 'JEE', full: 'JEE Main, Paper 1', source: 'NTA, JEE (Main) 2027 syllabus', url: 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024683680768.pdf', subjects: ['physics', 'chemistry', 'mathematics'] },
  neet: { name: 'NEET', full: 'NEET (UG)', source: 'NMC, NEET (UG) syllabus, December 2025', url: 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/01/202601081066816297.pdf', subjects: ['physics', 'chemistry', 'biology'] },
}
export const SUBJECT_NAMES: Record<SubjectId, string> = { physics: 'Physics', chemistry: 'Chemistry', mathematics: 'Mathematics', biology: 'Biology' }

const BOTH: Exam[] = ['jee', 'neet']
type Row = [id: string, name: string, topics: string[]]

const PHYSICS: Row[] = [
  ['measurement', 'Physics and measurement', ['Units and dimensions > Balance a dimensional scale to build a formula', 'Errors and significant figures > Machine a part within tolerance and combine the errors']],
  ['kinematics', 'Kinematics', ['Motion in a straight line > Drive at a constant velocity and read your own graphs', 'Uniform acceleration > Set an acceleration, launch through gates and brake to a line', 'Relative velocity > Steer a boat across a current', 'Projectile motion > Clear walls and hit targets with a launcher', 'Uniform circular motion > Keep a drone on a ring by setting its centripetal acceleration']],
  ['laws', 'Laws of motion', ["Newton's laws and momentum > Dock a cargo pod with timed impulses", 'Friction > Get crates down a warehouse ramp without spilling', 'Circular dynamics and banking > Bank a track so cars hold it without friction']],
  ['energy', 'Work, energy and power', ['Work-energy theorem > Stop a mine cart with a spring', 'Conservation of energy and vertical circles > Shape a roller coaster that just clears the loop', 'Collisions > Plan elastic and inelastic shunts in a rail yard']],
  ['rotation', 'Rotational motion', ['Centre of mass > Balance a crane by placing its counterweight', 'Torque and equilibrium > Level a bridge with hanging loads', 'Moment of inertia > Race rings, discs and spheres down a slope', 'Angular momentum > Control a spinning skater and a turntable']],
  ['gravitation', 'Gravitation', ['Variation of g > Weigh cargo down a mine and up a tower', "Kepler's laws > Match a planet's period to its orbit", 'Satellites and escape velocity > Launch a satellite into the orbit you calculated']],
  ['matter', 'Properties of solids and liquids', ['Elasticity > Choose wires for a suspended platform', "Pressure and Bernoulli's principle > Tune a Venturi pipe", 'Viscosity and surface tension > Drop beads to terminal velocity', 'Heat and calorimetry > Mix water and ice to a target temperature', 'Heat transfer > Insulate a cabin wall layer by layer']],
  ['thermo', 'Thermodynamics', ['First law of thermodynamics > Drive a piston along a P-V path', 'Isothermal and adiabatic processes > Choose the process that ends at a target state', 'Second law and reversibility > Run a heat engine near its limit']],
  ['kinetic-theory', 'Kinetic theory of gases', ['Gas pressure and rms speed > Heat a box of molecules to a pressure', 'Degrees of freedom and equipartition > Share energy among moving, turning molecules']],
  ['oscillations', 'Oscillations and waves', ['Simple harmonic motion > Tune springs to land on a moving platform', 'Simple pendulum > Set a clock tower to the right period', 'Standing waves > Tune strings and pipes to a harmonic', 'Superposition and beats > Match two forks by their beats']],
  ['electrostatics', 'Electrostatics', ["Coulomb's law > Balance charged beads", 'Electric field and force on a charge > Steer a charged bead between plates and through a ring', "Gauss's law > Wrap surfaces around charges and count flux", 'Potential and potential energy > Climb and slide on a potential landscape', 'Capacitors and dielectrics > Build a capacitor bank']],
  ['current', 'Current electricity', ["Ohm's law and resistance > Pull wires to a target resistance", "Resistor networks and Kirchhoff's laws > Build a circuit that delivers a target current", 'Cells and internal resistance > Match a load to a battery', 'Wheatstone and metre bridge > Slide a jockey to the balance point']],
  ['magnetism', 'Magnetic effects of current and magnetism', ['Biot-Savart and Ampere laws > Shape currents to build a field', 'Force on moving charges > Bend a beam with a magnetic field', 'Galvanometer, ammeter and voltmeter > Convert a meter with the right shunt', 'Magnetic materials > Sort samples by how they respond to a field']],
  ['emi', 'Electromagnetic induction and alternating currents', ["Faraday's and Lenz's laws > Drop a magnet through coils and predict the current", 'AC circuits and resonance > Tune an LCR radio', 'Generators and transformers > Step power across a town']],
  ['em-waves', 'Electromagnetic waves', ['Electromagnetic spectrum > Pick the right wave for each rescue job']],
  ['optics', 'Optics', ['Reflection and mirrors > Aim light with curved mirrors', 'Lenses and image formation > Place a lens and a screen on an optical bench', 'Refraction, prisms and total internal reflection > Guide light through a fibre', 'Optical instruments > Assemble a telescope and a microscope', 'Interference and diffraction > Set slits to place bright fringes', 'Polarisation > Turn polaroids to pass a target intensity']],
  ['dual', 'Dual nature of matter and radiation', ['Photoelectric effect > Choose light and metal to stop a photocurrent', 'Matter waves > Tune an electron to a crystal']],
  ['atoms', 'Atoms and nuclei', ['Rutherford and Bohr models > Fire alpha particles at a hidden nucleus', 'Nuclear binding energy, fission and fusion > Climb the binding energy curve']],
  ['devices', 'Electronic devices', ['Diodes and rectifiers > Build a rectifier that keeps a lamp lit', 'Zener, LED, photodiode and solar cell > Regulate a supply', 'Logic gates > Wire gates to open a vault']],
  ['experiments', 'Experimental skills', ['Vernier calipers and screw gauge > Measure parts on a virtual bench', 'Bench experiments > Run the listed practicals step by step']],
]

const PHYSICAL: Row[] = [
  ['mole', 'Some basic concepts in chemistry', ['Mole concept > Weigh out particles by mass', 'Stoichiometry and limiting reagent > Run a reaction with nothing left over', 'Empirical and molecular formula > Rebuild a compound from its percentages']],
  ['atom', 'Atomic structure', ['Bohr model and hydrogen spectrum > Tune photons to move an electron between levels', 'Quantum numbers and orbitals > Fly through orbital shapes', 'Electronic configuration > Fill the building of an atom']],
  ['bonding', 'Chemical bonding and molecular structure', ['Ionic bonding and lattice enthalpy > Stack ions into a crystal', 'VSEPR, hybridisation and molecular shape > Build molecules and watch electron pairs repel', 'Molecular orbital theory > Fill bonding and antibonding levels', 'Hydrogen bonding and polarity > Turn dipoles and predict boiling points']],
  ['chem-thermo', 'Chemical thermodynamics', ['Enthalpy and calorimetry > Build hot and cold packs that work', "Hess's law > Find a route between two enthalpy levels", 'Entropy and Gibbs energy > Set the temperature at which a reaction runs']],
  ['solutions', 'Solutions', ['Concentration and dilution > Dilute a stock solution to a target molarity', "Raoult's law > Mix liquids to a vapour pressure", 'Colligative properties > Salt a road to stop it freezing']],
  ['equilibrium', 'Equilibrium', ["Chemical equilibrium and Le Chatelier's principle > Push a sealed reactor both ways", 'Acids, bases and neutralisation > Neutralise a beaker mole for mole', 'Buffers and pH > Hold a pH against added acid', 'Solubility product > Precipitate one ion and leave the other']],
  ['redox', 'Redox reactions and electrochemistry', ['Oxidation numbers and balancing > Hand electrons across a reaction', 'Galvanic cells and the Nernst equation > Build a battery to a target voltage', "Conductance and Kohlrausch's law > Send ions down a race track"]],
  ['kinetics', 'Chemical kinetics', ['Rate laws and order > Find an order from your own trials', 'Half-life and first-order decay > Time a dose', 'Arrhenius equation > Lower the barrier with a catalyst']],
]
const INORGANIC: Row[] = [
  ['periodic', 'Classification of elements and periodicity', ['Periodic trends > Sort elements on a landscape of radius and energy']],
  ['p-block', 'p-Block elements', ['Trends in groups 13 to 18 > Send elements to the group they belong to']],
  ['d-f-block', 'd- and f-Block elements', ['Transition metals > Match ions to colour and magnetism', 'Lanthanoids and actinoids > Follow the lanthanoid contraction']],
  ['coordination', 'Coordination compounds', ['Isomerism and naming > Place ligands around a metal', 'Crystal field theory > Split the d orbitals to a colour']],
]
const ORGANIC: Row[] = [
  ['purification', 'Purification and characterisation of organic compounds', ['Purification methods > Choose and run the right separation', 'Elemental analysis > Work back from combustion data']],
  ['goc', 'Some basic principles of organic chemistry', ['Naming and isomerism > Build every isomer of a formula', 'Electronic effects and intermediates > Stabilise a carbocation']],
  ['hydrocarbons', 'Hydrocarbons', ['Alkanes and conformations > Turn a molecule to its most stable form', 'Alkenes and alkynes > Direct an addition reaction', 'Aromatic substitution > Steer a new group round the ring']],
  ['halides', 'Organic compounds containing halogens', ['SN1 and SN2 reactions > Choose conditions that flip a molecule']],
  ['oxygen', 'Organic compounds containing oxygen', ['Alcohols, phenols and ethers > Rank acidity by building the ions', 'Aldehydes, ketones and acids > Find a route on a reaction map']],
  ['nitrogen', 'Organic compounds containing nitrogen', ['Amines and diazonium salts > Order the bases, then make a dye']],
  ['biomolecules', 'Biomolecules', ['Carbohydrates, proteins and nucleic acids > Fold a chain and pair its bases']],
  ['practical', 'Principles of practical chemistry', ['Titration > Titrate to the end point', 'Salt analysis > Identify an unknown salt']],
]

const MATHS: Row[] = [
  ['sets', 'Sets, relations and functions', ['Sets and relations > Sort objects in overlapping regions', 'Functions and composition > Chain machines to reach an output']],
  ['complex', 'Complex numbers and quadratic equations', ['Argand plane and modulus > Rotate and scale on the plane', 'Quadratic equations and roots > Bend a parabola through its roots']],
  ['matrices', 'Matrices and determinants', ['Matrices as transformations > Fold space onto a target', 'Determinants and linear systems > Meet three planes at one point']],
  ['counting', 'Permutations and combinations', ['Permutations and combinations > Seat, choose and arrange a crew']],
  ['binomial', 'Binomial theorem', ['General and middle term > Drop beads through a Galton board']],
  ['sequences', 'Sequences and series', ['Arithmetic and geometric progressions > Build staircases that sum to a target']],
  ['limits', 'Limits, continuity and differentiability', ['Limits and continuity > Close the gap in a bridge', 'Derivatives and tangents > Lay a board tangent to a hill', 'Maxima and minima > Cut a sheet into the largest box']],
  ['integrals', 'Integral calculus', ['Definite integrals and area > Fill the land under a curve', 'Methods of integration > Choose the substitution that opens a lock']],
  ['diff-eq', 'Differential equations', ['First-order equations > Sail along a slope field']],
  ['coordinate', 'Coordinate geometry', ['Straight lines > Aim beams that meet at a point', 'Circles > Fit a dome to its foundations', 'Parabola, ellipse and hyperbola > Slice a cone to the curve you need']],
  ['space', 'Three-dimensional geometry', ['Lines, planes and shortest distance > Join two skew tunnels']],
  ['vectors', 'Vector algebra', ['Vector addition, dot and cross products > Fly a drone by combining thrust vectors']],
  ['chance', 'Statistics and probability', ['Mean, variance and deviation > Balance a data set', "Probability and Bayes' theorem > Test your odds over a thousand trials"]],
  ['trig', 'Trigonometry', ['Trigonometric functions and identities > Ride a point round the unit circle']],
]

const BIOLOGY: Row[] = [
  ['diversity', 'Diversity in the living world', ['Classification and nomenclature > File specimens into the right taxon', 'Five kingdoms, viruses and lichens > Scan microbes and sort them', 'Plant groups > Walk from algae to gymnosperms', 'Animal groups > Meet the phyla on a reef']],
  ['structure', 'Structural organisation in animals and plants', ['Morphology of flowering plants > Take a flower apart', 'Plant and animal tissues > Section a stem and a frog']],
  ['cell', 'Cell structure and function', ['Cell organelles > Explore a cell and send each job to its organelle', 'Biomolecules and enzymes > Fit substrates into active sites', 'Cell cycle and division > Move chromosomes through mitosis and meiosis']],
  ['plant', 'Plant physiology', ['Photosynthesis > Run the light and dark reactions', 'Respiration > Follow glucose to ATP', 'Growth and plant hormones > Grow a plant with five hormones']],
  ['human', 'Human physiology', ['Breathing and gas exchange > Move oxygen across an alveolus', 'Circulation and the heart > Travel through the heart as a red blood cell', 'Excretion and the nephron > Filter, reabsorb and concentrate', 'Locomotion and muscle > Slide filaments to lift a load', 'Neural control > Carry an impulse along an axon and over a synapse', 'Hormones and coordination > Keep blood sugar steady']],
  ['reproduction', 'Reproduction', ['Reproduction in flowering plants > Follow a pollen tube to the ovule', 'Human reproduction > Track the cycle and the early embryo', 'Reproductive health > Match methods to how they work']],
  ['genetics', 'Genetics and evolution', ['Inheritance > Cross parents to grow a target garden', 'Molecular basis of inheritance > Transcribe and translate a gene', 'Evolution and Hardy-Weinberg > Guide a population through selection']],
  ['welfare', 'Biology and human welfare', ['Health, disease and immunity > Defend a body from pathogens', 'Microbes in human welfare > Run a treatment plant']],
  ['biotech', 'Biotechnology and its applications', ['Recombinant DNA > Cut, join and insert a gene', 'Applications of biotechnology > Trace insulin and Bt crops from gene to use']],
  ['ecology', 'Ecology and environment', ['Populations and interactions > Balance predators and prey', 'Ecosystems and energy flow > Build a food web that lasts', 'Biodiversity and conservation > Plan reserves for a hotspot']],
]

export const slug = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const units = (subject: SubjectId, exams: Exam[], rows: Row[], branch?: string, from = 0): Unit[] => rows.map(([id, name, topics], i) => ({
  id, subject, branch, number: from + i + 1, name, exams,
  topics: topics.map((t) => { const [title, plan] = t.split(' > '); return { id: `${id}.${slug(title)}`, name: title, plan } }),
}))

export const UNITS: Unit[] = [
  ...units('physics', BOTH, PHYSICS),
  ...units('chemistry', BOTH, PHYSICAL, 'Physical chemistry'), ...units('chemistry', BOTH, INORGANIC, 'Inorganic chemistry', 8), ...units('chemistry', BOTH, ORGANIC, 'Organic chemistry', 12),
  ...units('mathematics', ['jee'], MATHS), ...units('biology', ['neet'], BIOLOGY),
]
export const unitById = new Map(UNITS.map((u) => [u.id, u]))
export const topicById = new Map(UNITS.flatMap((unit) => unit.topics.map((topic) => [topic.id, { unit, topic }] as const)))
export const unitsFor = (exam: Exam, subject?: SubjectId) => UNITS.filter((u) => u.exams.includes(exam) && (!subject || u.subject === subject))

export type ClassLevel = 11 | 12
const CLASS_12 = new Set(['electrostatics', 'current', 'magnetism', 'emi', 'em-waves', 'optics', 'dual', 'atoms', 'devices', 'solutions', 'redox', 'kinetics', 'p-block', 'd-f-block', 'coordination', 'halides', 'oxygen', 'nitrogen', 'biomolecules', 'practical', 'matrices', 'limits', 'integrals', 'diff-eq', 'space', 'vectors', 'chance', 'reproduction', 'genetics', 'welfare', 'biotech', 'ecology'])
/** Topics that sit in the other class than the rest of their unit. */
const EXCEPT: Record<string, ClassLevel> = { 'redox.oxidation-numbers-and-balancing': 11, 'limits.limits-and-continuity': 11, 'chance.mean-variance-and-deviation': 11 }
const added = new Map<string, ClassLevel>()
/** The school class in which NCERT books teach a topic. */
export const classOf = (topic: string): ClassLevel => added.get(topic) ?? EXCEPT[topic] ?? (CLASS_12.has(topic.split('.')[0]) ? 12 : 11)

/** Which unit each of the original 16 quiz chapters belongs to. */
export const CHAPTER_UNIT: Record<string, string> = {
  motion: 'kinematics', 'laws-of-motion': 'laws', 'current-electricity': 'current', 'ray-optics': 'optics',
  'atomic-structure': 'atom', 'chemical-bonding': 'bonding', 'acids-and-bases': 'equilibrium', 'organic-basics': 'goc',
  'cell-biology': 'cell', genetics: 'genetics', 'human-physiology': 'human', 'plant-physiology': 'plant',
  quadratics: 'complex', trigonometry: 'trig', calculus: 'limits', probability: 'chance',
}

/* What admins changed. Hidden chapters and topics leave the lists, but can still be looked up, because old results name them. */
const BUILT_IN = UNITS.map((u) => ({ ...u, topics: [...u.topics] })), BUILT_IN_NAMES = { ...SUBJECT_NAMES }
let changed = false
watch((c) => {
  Object.assign(SUBJECT_NAMES, BUILT_IN_NAMES, Object.fromEntries(c.subjects.map((s) => [s.id, s.name])))
  if (!changed && !c.units.length && !c.topics.length) return
  changed = true; added.clear(); unitById.clear(); topicById.clear(); UNITS.length = 0
  const units = new Map(c.units.map((u) => [u.id, u])), topics = new Map(c.topics.map((t) => [t.id, t]))
  for (const t of c.topics) if (t.added && t.classLevel) added.set(t.id, t.classLevel)
  for (const subject of Object.keys(BUILT_IN_NAMES) as SubjectId[]) {
    const own = BUILT_IN.filter((u) => u.subject === subject), last = Math.max(...own.map((u) => u.number))
    const all: Unit[] = [...own, ...c.units.filter((u) => u.added && u.subject === subject).map((u, i): Unit => ({ id: u.id, subject, number: last + i + 1, name: u.name, exams: u.exams, topics: [] }))]
    for (const base of all) {
      const edit = units.get(base.id), every = [...base.topics, ...c.topics.filter((t) => t.added && t.unit === base.id).map((t): Topic => ({ id: t.id, name: t.name, plan: '' }))].map((t) => ({ ...t, name: topics.get(t.id)?.name ?? t.name }))
      const unit: Unit = { ...base, name: edit?.name ?? base.name, exams: edit?.exams ?? base.exams, topics: every.filter((t) => !topics.get(t.id)?.hidden) }
      unitById.set(unit.id, unit)
      for (const topic of every) topicById.set(topic.id, { unit, topic })
      if (!edit?.hidden) UNITS.push(unit)
    }
  }
})
/** Whether students may open it. */
export const unitOpen = (id: string) => UNITS.some((u) => u.id === id)
export const topicOpen = (id: string) => { const at = topicById.get(id); return Boolean(at && unitOpen(at.unit.id) && at.unit.topics.includes(at.topic)) }
