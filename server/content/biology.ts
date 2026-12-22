import type { SubjectSource } from './types'

export const biology: SubjectSource = {
  id: 'biology', name: 'Biology', blurb: 'Cells, genes and living systems.',
  chapters: [
    {
      id: 'cell-biology', title: 'The cell and cell division',
      notes: [
        'Prokaryotic cells have no membrane-bound nucleus. Eukaryotic cells do, along with other membrane-bound organelles.',
        'The fluid mosaic model describes the membrane as proteins floating in a phospholipid bilayer.',
        'Interphase has three stages: G₁ (growth), S (DNA replication) and G₂ (preparation for division).',
        'Mitosis keeps the chromosome number. Meiosis halves it and shuffles genes by crossing over.',
      ],
      formulas: ['Mitosis: 1 cell → 2 cells (2n)', 'Meiosis: 1 cell → 4 cells (n)'],
      questions: [
        ['easy', 'Which organelle produces most of the ATP in a eukaryotic cell?', 'Mitochondrion', ['Golgi apparatus', 'Lysosome', 'Nucleus'], 'Aerobic respiration in mitochondria makes most of the ATP.'],
        ['easy', 'Where in the cell are proteins assembled?', 'Ribosomes', ['Lysosomes', 'Vacuoles', 'Centrioles'], 'Ribosomes translate mRNA into chains of amino acids.'],
        ['medium', 'Which structure is found in plant cells but not in animal cells?', 'Cell wall', ['Mitochondrion', 'Golgi apparatus', 'Ribosome'], 'Plant cells have a cellulose cell wall. The other three occur in both.'],
        ['medium', 'Who proposed the fluid mosaic model of the cell membrane?', 'Singer and Nicolson', ['Watson and Crick', 'Schleiden and Schwann', 'Hershey and Chase'], 'S. J. Singer and G. L. Nicolson proposed it in 1972.'],
        ['hard', 'In which phase of the cell cycle is DNA replicated?', 'S phase', ['G₁ phase', 'G₂ phase', 'M phase'], 'S stands for synthesis: the DNA content doubles from 2C to 4C.'],
        ['hard', 'In which stage of prophase I does crossing over take place?', 'Pachytene', ['Leptotene', 'Diplotene', 'Diakinesis'], 'Recombination nodules appear and homologous chromosomes exchange segments in pachytene. Chiasmata become visible in diplotene.'],
      ],
    },
    {
      id: 'genetics', title: 'Genetics and inheritance',
      notes: [
        'An allele is one version of a gene. The genotype is the set of alleles and the phenotype is what you can observe.',
        "Mendel's law of segregation: the two alleles of a gene separate when gametes form.",
        'Law of independent assortment: genes on different chromosomes are inherited independently.',
        'A son gets his X chromosome from his mother, so X-linked recessive traits appear more often in males.',
      ],
      formulas: ['Monohybrid F₂: 3 : 1', 'Dihybrid F₂: 9 : 3 : 3 : 1'],
      questions: [
        ['easy', 'What is the observable appearance of an organism called?', 'Phenotype', ['Genotype', 'Allele', 'Genome'], 'The phenotype is what you can observe. It results from the genotype and the environment.'],
        ['easy', 'How many chromosomes are in a normal human body cell?', '46', ['23', '44', '48'], 'Body cells are diploid, with 23 pairs. Gametes have 23.'],
        ['medium', 'What is the F₂ phenotypic ratio of a monohybrid cross with complete dominance?', '3 : 1', ['1 : 2 : 1', '9 : 3 : 3 : 1', '1 : 1'], '1 : 2 : 1 is the genotypic ratio. Three of the four genotypes show the dominant trait.'],
        ['medium', 'In the cross AaBb × AaBb, what fraction of the offspring are aabb? Assume independent assortment.', '1/16', ['1/4', '3/16', '9/16'], 'P(aa) × P(bb) = 1/4 × 1/4 = 1/16.'],
        ['hard', 'A woman who carries colour blindness has children with a man with normal vision. What is the chance that a given son is colour blind?', '50%', ['25%', '100%', '0%'], 'A son receives one of his mother\'s two X chromosomes, and one of them carries the allele.'],
        ['hard', 'Which enzyme joins Okazaki fragments during DNA replication?', 'DNA ligase', ['Helicase', 'Primase', 'Topoisomerase'], 'Ligase seals the gaps between fragments on the lagging strand.'],
      ],
    },
    {
      id: 'human-physiology', title: 'Human physiology',
      notes: [
        'Humans have double circulation: the right side of the heart sends blood to the lungs and the left side to the body.',
        'The heartbeat starts at the sinoatrial node in the right atrium.',
        'A nephron filters blood in the glomerulus, then reabsorbs useful substances along its tubule.',
        'Hormones are chemical messengers in the blood. Many are controlled by negative feedback.',
      ],
      formulas: ['Cardiac output = stroke volume × heart rate'],
      questions: [
        ['easy', 'Which blood group is the universal donor for red cells?', 'O negative', ['AB positive', 'A positive', 'O positive'], 'O negative red cells carry no A, B or Rh(D) antigens for a recipient to react against.'],
        ['easy', 'What is the largest gland in the human body?', 'Liver', ['Pancreas', 'Thyroid', 'Pituitary'], 'The liver weighs about 1.2 to 1.5 kg in an adult and secretes bile.'],
        ['medium', 'Which chamber of the heart pumps blood into the aorta?', 'Left ventricle', ['Right ventricle', 'Left atrium', 'Right atrium'], 'The left ventricle has the thickest wall because it drives blood around the whole body.'],
        ['medium', 'What is the functional unit of the kidney?', 'Nephron', ['Neuron', 'Alveolus', 'Villus'], 'Each kidney has about a million nephrons, which filter blood and form urine.'],
        ['hard', 'What is the natural pacemaker of the heart?', 'Sinoatrial node', ['Atrioventricular node', 'Bundle of His', 'Purkinje fibres'], 'The SA node fires fastest, about 70 to 75 times a minute, and sets the pace for the rest.'],
        ['hard', 'Which hormone raises the level of calcium in the blood?', 'Parathyroid hormone', ['Calcitonin', 'Insulin', 'Aldosterone'], 'Parathyroid hormone releases calcium from bone and increases its reabsorption. Calcitonin does the opposite.'],
      ],
    },
    {
      id: 'plant-physiology', title: 'Plant physiology',
      notes: [
        'Light reactions happen in the thylakoids and make ATP and NADPH. The Calvin cycle runs in the stroma and fixes CO₂.',
        'The oxygen released in photosynthesis comes from splitting water.',
        'Xylem carries water and minerals upwards. Phloem carries sugars to wherever they are needed.',
        'Main plant hormones: auxins, gibberellins, cytokinins, abscisic acid and ethylene.',
      ],
      formulas: ['6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ (overall)'],
      questions: [
        ['easy', 'Which pigment gives leaves their green colour?', 'Chlorophyll', ['Carotene', 'Xanthophyll', 'Anthocyanin'], 'Chlorophyll absorbs mostly red and blue light and reflects green.'],
        ['easy', 'Which gas do plants release during photosynthesis?', 'Oxygen', ['Carbon dioxide', 'Nitrogen', 'Hydrogen'], 'Splitting water in the light reactions releases oxygen.'],
        ['medium', 'Where does the oxygen released in photosynthesis come from?', 'Water', ['Carbon dioxide', 'Glucose', 'Chlorophyll'], 'Isotope experiments with ¹⁸O showed that it comes from water, not CO₂.'],
        ['medium', 'Which tissue carries water from the roots to the leaves?', 'Xylem', ['Phloem', 'Cambium', 'Epidermis'], 'Transpiration from the leaves pulls water up through the xylem.'],
        ['hard', 'What is the first stable product of the C₃ (Calvin) cycle?', '3-phosphoglyceric acid', ['Oxaloacetic acid', 'Ribulose bisphosphate', 'Glucose'], 'RuBisCO joins CO₂ to RuBP and the product splits into two molecules of 3-PGA. Oxaloacetic acid is the first product in C₄ plants.'],
        ['hard', 'Which plant hormone causes bolting, the rapid stem growth of rosette plants?', 'Gibberellin', ['Abscisic acid', 'Ethylene', 'Cytokinin'], 'Gibberellins lengthen the internodes just before flowering in plants such as cabbage.'],
      ],
    },
  ],
}
