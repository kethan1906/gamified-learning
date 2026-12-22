import type { SubjectSource } from './types'

export const chemistry: SubjectSource = {
  id: 'chemistry', name: 'Chemistry', blurb: 'Atoms, bonds and reactions.',
  chapters: [
    {
      id: 'atomic-structure', title: 'Atomic structure',
      notes: [
        'The atomic number Z counts protons. The mass number A counts protons and neutrons.',
        'Four quantum numbers describe an electron: n (shell), l (subshell shape), m (orientation) and s (spin).',
        'Electrons fill orbitals from lowest energy upwards, at most two per orbital with opposite spins.',
        'Half-filled and completely filled subshells are extra stable, which explains the exceptions chromium and copper.',
      ],
      formulas: ['A = Z + N', 'Electrons in shell n: up to 2n²', 'Eₙ = −13.6/n² eV (hydrogen)'],
      questions: [
        ['easy', 'The atomic number of an element is its number of...', 'protons', ['neutrons', 'protons and neutrons', 'electron shells'], 'The number of protons fixes which element an atom is.'],
        ['easy', 'What is the maximum number of electrons in the shell n = 3?', '18', ['8', '2', '32'], 'A shell holds up to 2n² electrons: 2 × 3² = 18.'],
        ['medium', 'What is the shape of an orbital with l = 1?', 'Dumbbell', ['Spherical', 'Cloverleaf', 'Ring'], 'l = 1 is a p orbital, which is dumbbell shaped. l = 0 (s) is spherical.'],
        ['medium', 'How many neutrons does chlorine-35 have? (Z = 17)', '18', ['17', '35', '52'], 'N = A − Z = 35 − 17 = 18.'],
        ['hard', 'What is the ground-state configuration of chromium (Z = 24)?', '[Ar] 3d⁵ 4s¹', ['[Ar] 3d⁴ 4s²', '[Ar] 3d⁶', '[Ar] 3d³ 4s² 4p¹'], 'A half-filled 3d subshell is extra stable, so one 4s electron moves into 3d.'],
        ['hard', 'What is the energy of the electron in the n = 2 state of hydrogen?', '−3.4 eV', ['−13.6 eV', '−1.51 eV', '−6.8 eV'], 'E = −13.6/n² = −13.6/4 = −3.4 eV.'],
      ],
    },
    {
      id: 'chemical-bonding', title: 'Chemical bonding',
      notes: [
        'Ionic bonds form when electrons are transferred. Covalent bonds form when electrons are shared.',
        'VSEPR: electron pairs around an atom spread as far apart as possible, and lone pairs repel more than bond pairs.',
        'Hybridisation follows the count of sigma bonds and lone pairs: 4 gives sp³, 3 gives sp², 2 gives sp.',
        'A symmetrical molecule can have polar bonds and still have no net dipole moment.',
      ],
      formulas: ['Bond order = ½(bonding − antibonding electrons)'],
      questions: [
        ['easy', 'What type of bond holds sodium chloride together?', 'Ionic', ['Covalent', 'Metallic', 'Hydrogen'], 'Sodium transfers an electron to chlorine, and the oppositely charged ions attract.'],
        ['easy', 'How many electrons are shared in a double bond?', '4', ['2', '1', '6'], 'Each covalent bond is one shared pair, so a double bond shares two pairs.'],
        ['medium', 'What is the shape of a methane molecule?', 'Tetrahedral', ['Square planar', 'Trigonal planar', 'Pyramidal'], 'Four bond pairs and no lone pairs spread to the corners of a tetrahedron, 109.5° apart.'],
        ['medium', 'What is the hybridisation of carbon in ethyne (C₂H₂)?', 'sp', ['sp²', 'sp³', 'dsp²'], 'Each carbon forms two sigma bonds and has no lone pairs, so it is sp hybridised and linear.'],
        ['hard', 'Which of these molecules has zero dipole moment?', 'BF₃', ['NH₃', 'H₂O', 'HCl'], 'BF₃ is trigonal planar, so its three bond dipoles cancel. The others are not symmetrical.'],
        ['hard', 'What is the bond order of the superoxide ion O₂⁻?', '1.5', ['2', '2.5', '1'], 'O₂ has bond order 2. The extra electron goes into an antibonding orbital and lowers it by 0.5.'],
      ],
    },
    {
      id: 'acids-and-bases', title: 'Acids, bases and pH',
      notes: [
        'Brønsted-Lowry: an acid donates a proton and a base accepts one.',
        'A conjugate base is what remains after an acid gives up one proton.',
        'pH falls by 1 each time the hydrogen-ion concentration rises tenfold.',
        'A buffer is a weak acid with its salt (or a weak base with its salt). It resists changes in pH.',
      ],
      formulas: ['pH = −log[H⁺]', 'pH + pOH = 14 (at 25 °C)', 'pH = pKa + log([salt]/[acid])'],
      questions: [
        ['easy', 'What is the pH of pure water at 25 °C?', '7', ['0', '1', '14'], '[H⁺] = 10⁻⁷ M in pure water at 25 °C, so pH = 7.'],
        ['easy', 'What does an acid do to litmus paper?', 'Turns blue litmus red', ['Turns red litmus blue', 'Bleaches both colours', 'Turns both green'], 'Acids turn blue litmus red. Bases turn red litmus blue.'],
        ['medium', 'What is the pH of 0.01 M HCl?', '2', ['1', '12', '0.01'], 'HCl ionises completely, so [H⁺] = 10⁻² M and pH = 2.'],
        ['medium', 'What is the conjugate base of H₂SO₄?', 'HSO₄⁻', ['SO₄²⁻', 'H₃SO₄⁺', 'SO₃'], 'A conjugate base is the acid minus one proton. SO₄²⁻ is the conjugate base of HSO₄⁻.'],
        ['hard', 'What is the pH of 0.001 M NaOH at 25 °C?', '11', ['3', '14', '10'], '[OH⁻] = 10⁻³ M gives pOH = 3, so pH = 14 − 3 = 11.'],
        ['hard', 'A buffer has equal concentrations of acetic acid (pKa 4.74) and sodium acetate. What is its pH?', '4.74', ['7.00', '9.26', '2.37'], 'pH = pKa + log(1) = pKa = 4.74.'],
      ],
    },
    {
      id: 'organic-basics', title: 'Organic chemistry basics',
      notes: [
        'Carbon forms four bonds and links to itself, which is why it makes so many compounds.',
        'A functional group sets how a molecule reacts: −OH for alcohols, −CHO for aldehydes, −COOH for carboxylic acids.',
        'Structural isomers share a molecular formula but connect their atoms differently.',
        "Markovnikov's rule: when HX adds to an alkene, hydrogen goes to the carbon that already has more hydrogens.",
      ],
      formulas: ['Alkanes CₙH₂ₙ₊₂', 'Alkenes CₙH₂ₙ', 'Alkynes CₙH₂ₙ₋₂'],
      questions: [
        ['easy', 'What is the general formula of open-chain alkanes?', 'CₙH₂ₙ₊₂', ['CₙH₂ₙ', 'CₙH₂ₙ₋₂', 'CₙHₙ'], 'Alkanes are saturated, so each carbon carries as many hydrogens as possible. Methane is CH₄.'],
        ['easy', 'Which functional group do alcohols contain?', '−OH', ['−CHO', '−COOH', '−NH₂'], '−OH is the hydroxyl group. −CHO marks aldehydes and −COOH carboxylic acids.'],
        ['medium', 'What is the IUPAC name of CH₃CH₂CHO?', 'Propanal', ['Propanone', 'Propanol', 'Ethanal'], 'Three carbons ending in −CHO is an aldehyde: propanal.'],
        ['medium', 'How many structural isomers does pentane (C₅H₁₂) have?', '3', ['2', '4', '5'], 'They are n-pentane, 2-methylbutane and 2,2-dimethylpropane.'],
        ['hard', 'What is the main product when HBr adds to propene without peroxides?', '2-bromopropane', ['1-bromopropane', '1,2-dibromopropane', '3-bromopropene'], "By Markovnikov's rule H joins the end carbon, leaving the more stable secondary carbocation, which Br⁻ attacks."],
        ['hard', 'Which reagent distinguishes an aldehyde from a ketone?', "Tollens' reagent", ['Lucas reagent', 'Bromine water', "Baeyer's reagent"], "Aldehydes reduce Tollens' reagent to a silver mirror. Ordinary ketones do not react."],
      ],
    },
  ],
}
