// More RAG (Red / Amber / Green) sheets: Paper 2 for AQA Triple Science and the
// other examined subjects on a typical GCSE timetable.
//
// Sources checked December 2026:
// - AQA GCSE Biology 8461, Chemistry 8462, Physics 8463 (Paper 2, topics 5–10)
// - Pearson Edexcel GCSE Mathematics (9-1) 1MA1
// - AQA GCSE English Language 8700 and English Literature 8702
// - Pearson Edexcel GCSE Spanish (2024) 1SP1
// - OCR Cambridge National in IT Level 1/2 J836
// - Eduqas GCSE Art and Design: Graphic Communication C654QS
// - AQA GCSE Religious Studies A 8062 (Christianity, Islam, themes A, B, D and E)

import type { RagSubjectSeed } from './schema';

export const RAG_SUBJECTS_MORE: RagSubjectSeed[] = [
  {
    subjectId: 'chemistry',
    label: 'Chemistry',
    shortLabel: 'Chem',
    examBoard: 'AQA',
    spec: 'GCSE (9-1) 8462',
    papers: [
      {
        id: 'chemistry-p2',
        title: 'Paper 2',
        minutes: 105,
        topics: [
          {
            id: 'chem-6',
            title: 'Rate and Extent of Chemical Change',
            subtopics: [
              { id: 'chem-6-01', title: 'Calculate rates of reaction from the amount of reactant used or product formed ÷ time' },
              { id: 'chem-6-02', title: 'Calculate the rate of reaction from the gradient of a graph (including drawing a tangent)' },
              { id: 'chem-6-03', title: 'Describe how concentration, pressure, surface area and temperature affect the rate of reaction' },
              { id: 'chem-6-04', title: 'Explain rates using collision theory: more frequent collisions increase the rate' },
              { id: 'chem-6-05', title: 'Explain activation energy and how a catalyst increases the rate by lowering it' },
              { id: 'chem-6-06', title: 'Required Practical 5: investigate how concentration affects rate by measuring gas volume or colour change', tag: 'RP' },
              { id: 'chem-6-07', title: 'Describe reversible reactions, the ⇌ symbol, and energy changes in the forward and reverse reactions' },
              { id: 'chem-6-08', title: 'Describe dynamic equilibrium in a closed system' },
              { id: 'chem-6-09', title: 'Use Le Chatelier\'s principle to predict how changing concentration, temperature and pressure affects equilibrium', tag: 'HT' },
            ],
          },
          {
            id: 'chem-7',
            title: 'Organic Chemistry',
            subtopics: [
              { id: 'chem-7-01', title: 'Describe crude oil as a finite resource and a mixture of hydrocarbons' },
              { id: 'chem-7-02', title: 'Describe fractional distillation and name the fractions with their uses' },
              { id: 'chem-7-03', title: 'Describe alkanes: general formula CnH2n+2, saturated, single covalent bonds' },
              { id: 'chem-7-04', title: 'Explain trends in the properties of hydrocarbons: boiling point, viscosity and flammability' },
              { id: 'chem-7-05', title: 'Describe cracking as thermal decomposition and name the products (alkanes and alkenes)' },
              { id: 'chem-7-06', title: 'Describe alkenes: general formula CnH2n, C=C double bond, and the bromine water test', tag: 'Triple' },
              { id: 'chem-7-07', title: 'Describe reactions of alkenes: combustion, hydrogenation, halogenation and hydration with steam', tag: 'Triple' },
              { id: 'chem-7-08', title: 'Describe alcohols made by fermentation or hydration of ethene and their uses', tag: 'Triple' },
              { id: 'chem-7-09', title: 'Describe carboxylic acids: weak acids which react with carbonates and alcohols (esters)', tag: 'Triple' },
              { id: 'chem-7-10', title: 'Describe addition polymerisation, draw repeat units and explain issues with polymers', tag: 'Triple' },
              { id: 'chem-7-11', title: 'Describe condensation polymerisation: polyesters, polyamides and amino acids', tag: 'Triple HT' },
            ],
          },
          {
            id: 'chem-8',
            title: 'Chemical Analysis',
            subtopics: [
              { id: 'chem-8-01', title: 'Describe pure substances and how melting/boiling points and chromatography show purity' },
              { id: 'chem-8-02', title: 'Describe formulations as mixtures designed for a purpose' },
              { id: 'chem-8-03', title: 'Required Practical 6: carry out paper chromatography and calculate Rf values', tag: 'RP' },
              { id: 'chem-8-04', title: 'Describe the chemical tests for hydrogen, oxygen, carbon dioxide and chlorine' },
              { id: 'chem-8-05', title: 'Describe flame tests for lithium, sodium, potassium, calcium and copper ions', tag: 'Triple RP' },
              { id: 'chem-8-06', title: 'Describe tests for metal hydroxides, carbonates, halides and sulfates', tag: 'Triple RP' },
              { id: 'chem-8-07', title: 'Describe flame emission spectroscopy and instrumental methods of analysis', tag: 'Triple' },
            ],
          },
          {
            id: 'chem-9',
            title: 'Chemistry of the Atmosphere',
            subtopics: [
              { id: 'chem-9-01', title: 'Recall the proportions of gases in the atmosphere today (about 80% nitrogen, 20% oxygen, small amounts of CO₂, water vapour and noble gases)' },
              { id: 'chem-9-02', title: 'Describe the Earth\'s early atmosphere and explain why evidence about it is limited' },
              { id: 'chem-9-03', title: 'Explain how oxygen increased (photosynthesis) and carbon dioxide decreased (oceans, sedimentary rocks and fossil fuels)' },
              { id: 'chem-9-04', title: 'Describe the greenhouse effect and how human activities increase greenhouse gases' },
              { id: 'chem-9-05', title: 'Describe potential effects of global climate change and evaluate the evidence for it' },
              { id: 'chem-9-06', title: 'Define the carbon footprint and describe ways to reduce it' },
              { id: 'chem-9-07', title: 'Describe atmospheric pollutants (CO, soot, sulfur dioxide and nitrogen oxides), their sources and effects' },
            ],
          },
          {
            id: 'chem-10',
            title: 'Using Resources',
            subtopics: [
              { id: 'chem-10-01', title: 'Describe finite and renewable resources and define sustainable development' },
              { id: 'chem-10-02', title: 'Describe how potable water is obtained in the UK and how it differs from pure water' },
              { id: 'chem-10-03', title: 'Required Practical 8: analyse and purify water samples by measuring pH, dissolved solids and distillation', tag: 'RP' },
              { id: 'chem-10-04', title: 'Describe waste water treatment: screening, sedimentation, anaerobic digestion and aerobic treatment' },
              { id: 'chem-10-05', title: 'Describe desalination by distillation or reverse osmosis, including its energy cost' },
              { id: 'chem-10-06', title: 'Describe phytomining and bioleaching of metals', tag: 'HT' },
              { id: 'chem-10-07', title: 'Describe life cycle assessments (LCAs) for products and evaluate their limitations' },
              { id: 'chem-10-08', title: 'Describe ways of reducing the use of resources: reduce, reuse and recycle' },
              { id: 'chem-10-09', title: 'Describe corrosion of metals and methods of prevention, including sacrificial protection', tag: 'Triple' },
              { id: 'chem-10-10', title: 'Describe alloys, ceramics, polymers and composites and how their properties suit their uses', tag: 'Triple' },
              { id: 'chem-10-11', title: 'Describe the Haber process and its conditions, and the production and uses of NPK fertilisers', tag: 'Triple' },
            ],
          },
        ],
      },
    ],
  },
  {
    subjectId: 'biology',
    label: 'Biology',
    shortLabel: 'Bio',
    examBoard: 'AQA',
    spec: 'GCSE (9-1) 8461',
    papers: [
      {
        id: 'biology-p2',
        title: 'Paper 2',
        minutes: 105,
        topics: [
          {
            id: 'bio-homeo',
            title: 'Homeostasis and Response',
            subtopics: [
              { id: 'bio-homeo-01', title: 'Define homeostasis and explain why it is important' },
              { id: 'bio-homeo-02', title: 'Describe the nervous system: the central nervous system, sensory, relay and motor neurones' },
              { id: 'bio-homeo-03', title: 'Describe a reflex arc and explain how a synapse works' },
              { id: 'bio-homeo-04', title: 'Explain how the brain is studied and the difficulties of treating brain damage and disease', tag: 'Triple' },
              { id: 'bio-homeo-05', title: 'Describe the structure of the eye and how accommodation and the pupil reflex work', tag: 'Triple' },
              { id: 'bio-homeo-06', title: 'Explain how the body controls temperature: thermoregulatory centre, vasodilation, vasoconstriction, shivering and sweating', tag: 'Triple' },
              { id: 'bio-homeo-07', title: 'Describe the endocrine system and the role of the pituitary gland and hormones' },
              { id: 'bio-homeo-08', title: 'Explain how insulin and glucagon control blood glucose concentration by negative feedback', tag: 'HT' },
              { id: 'bio-homeo-09', title: 'Describe the roles of FSH, LH, oestrogen and progesterone in the menstrual cycle and hormonal treatments for infertility', tag: 'HT' },
              { id: 'bio-homeo-10', title: 'Describe hormonal and barrier methods of contraception' },
              { id: 'bio-homeo-11', title: 'Explain how ADH controls water balance and how the kidneys remove urea (deamination)', tag: 'Triple HT' },
              { id: 'bio-homeo-12', title: 'Describe plant hormones: auxins, phototropism, gravitropism, gibberellins and ethene', tag: 'Triple' },
              { id: 'bio-homeo-13', title: 'Required Practical 7: investigate the effect of a factor on human reaction time', tag: 'RP' },
              { id: 'bio-homeo-14', title: 'Required Practical 8: investigate the effect of light or gravity on the growth of seedlings', tag: 'Triple RP' },
            ],
          },
          {
            id: 'bio-inherit',
            title: 'Inheritance, Variation and Evolution',
            subtopics: [
              { id: 'bio-inherit-01', title: 'Compare sexual and asexual reproduction and give advantages and disadvantages of each' },
              { id: 'bio-inherit-02', title: 'Describe meiosis and explain how it produces gametes with half the chromosomes' },
              { id: 'bio-inherit-03', title: 'Describe genes, chromosomes and the human genome' },
              { id: 'bio-inherit-04', title: 'Describe the structure of DNA and protein synthesis', tag: 'Triple HT' },
              { id: 'bio-inherit-05', title: 'Use Punnett squares and probability to predict genetic crosses' },
              { id: 'bio-inherit-06', title: 'Explain inherited disorders such as polydactyly, cystic fibrosis and sickle cell disease' },
              { id: 'bio-inherit-07', title: 'Explain sex determination in humans' },
              { id: 'bio-inherit-08', title: 'Describe variation: genetic, environmental and a combination of both, including mutations' },
              { id: 'bio-inherit-09', title: 'Describe evolution by natural selection and evidence for it (fossils, antibiotic resistance)' },
              { id: 'bio-inherit-10', title: 'Explain selective breeding and genetic engineering, including their benefits and risks' },
              { id: 'bio-inherit-11', title: 'Describe cloning: adult cell cloning and plant tissue culture', tag: 'Triple' },
              { id: 'bio-inherit-12', title: 'Explain the theory of evolution, Darwin and Wallace, and speciation', tag: 'Triple' },
              { id: 'bio-inherit-13', title: 'Explain how resistant bacteria develop and how antibiotic resistance can be reduced' },
              { id: 'bio-inherit-14', title: 'Describe classification: Linnaeus, binomial names and the three-domain system' },
            ],
          },
          {
            id: 'bio-eco',
            title: 'Ecology',
            subtopics: [
              { id: 'bio-eco-01', title: 'Define ecosystem, community, population and habitat' },
              { id: 'bio-eco-02', title: 'Describe biotic and abiotic factors that affect a community' },
              { id: 'bio-eco-03', title: 'Describe structural, behavioural and functional adaptations of organisms' },
              { id: 'bio-eco-04', title: 'Explain interdependence: predators, prey, competitors and pollinators' },
              { id: 'bio-eco-05', title: 'Describe trophic levels, food chains and webs and explain energy loss in pyramids of biomass', tag: 'Triple' },
              { id: 'bio-eco-06', title: 'Required Practical 9: measure population size with quadrats and transects', tag: 'RP' },
              { id: 'bio-eco-07', title: 'Describe the carbon cycle and the water cycle' },
              { id: 'bio-eco-08', title: 'Required Practical 10: investigate the effect of temperature on the rate of decay of fresh milk', tag: 'Triple RP' },
              { id: 'bio-eco-09', title: 'Explain the impact of environmental change on ecosystems and how to monitor it', tag: 'Triple HT' },
              { id: 'bio-eco-10', title: 'Describe biodiversity and ways to maintain it: breeding programmes, protected areas, seed banks and replanting' },
              { id: 'bio-eco-11', title: 'Describe human impacts: waste management, land use, deforestation and global warming' },
              { id: 'bio-eco-12', title: 'Describe food security, intensive farming, sustainable fishing and biotechnology', tag: 'Triple' },
              { id: 'bio-eco-13', title: 'Explain decomposition and the factors that affect the rate of decay', tag: 'Triple' },
            ],
          },
        ],
      },
    ],
  },
  {
    subjectId: 'physics',
    label: 'Physics',
    shortLabel: 'Phys',
    examBoard: 'AQA',
    spec: 'GCSE (9-1) 8463',
    papers: [
      {
        id: 'physics-p2',
        title: 'Paper 2',
        minutes: 105,
        topics: [
          {
            id: 'phys-forces',
            title: 'Forces',
            subtopics: [
              { id: 'phys-forces-01', title: 'Define scalar and vector quantities and give examples of each' },
              { id: 'phys-forces-02', title: 'Identify contact and non-contact forces and draw free-body diagrams' },
              { id: 'phys-forces-03', title: 'Describe gravity, weight and gravitational field strength and use W = mg' },
              { id: 'phys-forces-04', title: 'Resolve forces into components and use scale drawings to find the resultant force', tag: 'HT' },
              { id: 'phys-forces-05', title: 'Define work done and calculate W = Fs; explain energy transfer when work is done' },
              { id: 'phys-forces-06', title: 'Describe Hooke\'s law, the elastic limit and calculate force, spring constant and extension (F = ke)' },
              { id: 'phys-forces-07', title: 'Required Practical 6: investigate the relationship between force and extension for a spring', tag: 'RP' },
              { id: 'phys-forces-08', title: 'Describe moments, levers and gears and calculate moments (M = Fd)', tag: 'Triple' },
              { id: 'phys-forces-09', title: 'Describe pressure in fluids and atmospheric pressure and calculate p = F/A and p = hρg', tag: 'Triple' },
              { id: 'phys-forces-10', title: 'Describe distance, displacement, speed, velocity and acceleration; interpret distance–time and velocity–time graphs' },
              { id: 'phys-forces-11', title: 'Explain terminal velocity and Newton\'s First Law' },
              { id: 'phys-forces-12', title: 'Apply Newton\'s Second Law (F = ma), describe inertia and explain Newton\'s Third Law' },
              { id: 'phys-forces-13', title: 'Required Practical 7: investigate the effect of force and mass on acceleration', tag: 'RP' },
              { id: 'phys-forces-14', title: 'Describe stopping distances, reaction times and factors that affect braking distance' },
              { id: 'phys-forces-15', title: 'Calculate momentum (p = mv) and explain conservation of momentum', tag: 'HT' },
              { id: 'phys-forces-16', title: 'Explain force as the rate of change of momentum (F = mΔv/Δt)', tag: 'Triple HT' },
            ],
          },
          {
            id: 'phys-waves',
            title: 'Waves',
            subtopics: [
              { id: 'phys-waves-01', title: 'Describe transverse and longitudinal waves and give examples' },
              { id: 'phys-waves-02', title: 'Describe amplitude, wavelength, frequency and period and use v = fλ and T = 1/f' },
              { id: 'phys-waves-03', title: 'Required Practical 8: measure the frequency, wavelength and speed of waves in a ripple tank and in a solid', tag: 'RP' },
              { id: 'phys-waves-04', title: 'Describe reflection of waves and investigate reflection and refraction with light', tag: 'Triple RP' },
              { id: 'phys-waves-05', title: 'Describe sound waves, ultrasound and seismic waves (P waves and S waves)', tag: 'Triple HT' },
              { id: 'phys-waves-06', title: 'List the electromagnetic spectrum in order and compare wavelength, frequency and energy' },
              { id: 'phys-waves-07', title: 'Describe the properties of electromagnetic waves: transverse, travel at the speed of light, can be reflected, refracted and absorbed' },
              { id: 'phys-waves-08', title: 'Describe the uses, applications and risks of radio, microwave, infrared, visible, ultraviolet, X-ray and gamma radiation' },
              { id: 'phys-waves-09', title: 'Required Practical 10: investigate how much infrared radiation is absorbed or radiated by different surfaces', tag: 'RP' },
              { id: 'phys-waves-10', title: 'Describe convex and concave lenses, ray diagrams, real and virtual images and magnification', tag: 'Triple' },
              { id: 'phys-waves-11', title: 'Describe visible light: colour, specular and diffuse reflection, colour filters and the colour of objects', tag: 'Triple' },
              { id: 'phys-waves-12', title: 'Describe black body radiation and how emission and absorption of infrared depend on temperature', tag: 'Triple HT' },
            ],
          },
          {
            id: 'phys-mag',
            title: 'Magnetism and Electromagnetism',
            subtopics: [
              { id: 'phys-mag-01', title: 'Describe the poles of a magnet and the magnetic field pattern of a bar magnet and of the Earth' },
              { id: 'phys-mag-02', title: 'Distinguish permanent and induced magnets and describe how to test for magnetism' },
              { id: 'phys-mag-03', title: 'Describe the magnetic effect of a current and the field patterns around a wire, solenoid and electromagnet' },
              { id: 'phys-mag-04', title: 'Describe the motor effect, Fleming\'s left-hand rule and calculate F = BIl', tag: 'HT' },
              { id: 'phys-mag-05', title: 'Explain how a d.c. electric motor works and how to change its speed', tag: 'HT' },
              { id: 'phys-mag-06', title: 'Describe how loudspeakers and headphones use the motor effect', tag: 'Triple HT' },
              { id: 'phys-mag-07', title: 'Describe the generator effect, induced potential, a.c. generators and microphones', tag: 'Triple HT' },
              { id: 'phys-mag-08', title: 'Describe transformers, use Vp/Vs = np/ns and explain why the National Grid uses high voltage', tag: 'Triple HT' },
            ],
          },
          {
            id: 'phys-space',
            title: 'Space Physics',
            subtopics: [
              { id: 'phys-space-01', title: 'Describe the solar system: the Sun, the planets, moons, asteroids and artificial satellites' },
              { id: 'phys-space-02', title: 'Describe the life cycle of a star like the Sun and of a star much larger than the Sun' },
              { id: 'phys-space-03', title: 'Explain orbital motion: gravity changes velocity (direction), not speed, and satellites need a changing direction of motion', tag: 'HT' },
              { id: 'phys-space-04', title: 'Describe red-shift, the expanding universe and the Big Bang theory, including evidence from supernovae' },
              { id: 'phys-space-05', title: 'Explain why the discovery of red-shift supports the Big Bang theory and what dark mass and dark energy are' },
            ],
          },
        ],
      },
    ],
  },
  {
    subjectId: 'mathematics',
    label: 'Maths',
    shortLabel: 'Maths',
    examBoard: 'Edexcel',
    spec: 'GCSE (9–1) 1MA1',
    papers: [
      {
        id: 'mathematics-p1',
        title: 'Edexcel GCSE 9–1 (Paper 1, 2 or 3 content)',
        minutes: 90,
        topics: [
          {
            id: 'math-number',
            title: 'Number',
            subtopics: [
              { id: 'math-num-01', title: 'Order and compare numbers, round to a given accuracy and estimate calculations' },
              { id: 'math-num-02', title: 'Use the four operations with fractions, decimals and percentages and convert between them' },
              { id: 'math-num-03', title: 'Calculate fractions and percentages of amounts, percentage change, compound interest and reverse percentages' },
              { id: 'math-num-04', title: 'Use standard form, powers, roots and the index laws' },
              { id: 'math-num-05', title: 'Calculate upper and lower bounds of rounded values', tag: 'HT' },
              { id: 'math-num-06', title: 'Use fractional indices, surds and convert recurring decimals to fractions', tag: 'HT' },
              { id: 'math-num-07', title: 'Use the product rule for counting', tag: 'HT' },
            ],
          },
          {
            id: 'math-algebra',
            title: 'Algebra',
            subtopics: [
              { id: 'math-alg-01', title: 'Use algebraic notation, simplify expressions, expand brackets and factorise (including quadratics)' },
              { id: 'math-alg-02', title: 'Solve linear equations, linear inequalities and simultaneous equations' },
              { id: 'math-alg-03', title: 'Rearrange formulae and substitute values, including kinematics formulae' },
              { id: 'math-alg-04', title: 'Plot and interpret straight-line graphs; find gradients and equations of lines (y = mx + c)' },
              { id: 'math-alg-05', title: 'Sketch quadratic, cubic, reciprocal, exponential and trigonometric graphs and identify key features', tag: 'HT' },
              { id: 'math-alg-06', title: 'Find the nth term of linear sequences and use sequences' },
              { id: 'math-alg-07', title: 'Find the nth term of quadratic sequences and use iterative methods to solve equations', tag: 'HT' },
              { id: 'math-alg-08', title: 'Solve quadratic equations by factorising, completing the square and the quadratic formula' },
              { id: 'math-alg-09', title: 'Use function notation, composite and inverse functions and algebraic proof', tag: 'HT' },
              { id: 'math-alg-10', title: 'Solve linear and quadratic inequalities and represent solution sets on a graph', tag: 'HT' },
            ],
          },
          {
            id: 'math-ratio',
            title: 'Ratio, Proportion and Rates of Change',
            subtopics: [
              { id: 'math-ratio-01', title: 'Use ratio notation, simplify ratios, share an amount in a ratio and use direct proportion' },
              { id: 'math-ratio-02', title: 'Use scale factors, scale diagrams and map scales' },
              { id: 'math-ratio-03', title: 'Solve growth and decay problems, including repeated percentage change' },
              { id: 'math-ratio-04', title: 'Use compound measures: speed, density, pressure and rates of change' },
              { id: 'math-ratio-05', title: 'Construct and interpret equations for direct and inverse proportion', tag: 'HT' },
              { id: 'math-ratio-06', title: 'Interpret the gradient at a point on a curve as an instantaneous rate of change', tag: 'HT' },
            ],
          },
          {
            id: 'math-geometry',
            title: 'Geometry and Measures',
            subtopics: [
              { id: 'math-geo-01', title: 'Use angle facts, parallel lines and properties of triangles and quadrilaterals to solve angle problems' },
              { id: 'math-geo-02', title: 'Calculate perimeter, area and volume of shapes including circles, sectors, prisms, cylinders, cones and spheres' },
              { id: 'math-geo-03', title: 'Use Pythagoras\' theorem, trigonometry (SOHCAHTOA) and exact trigonometric values' },
              { id: 'math-geo-04', title: 'Use the sine rule, cosine rule and area = ½ab sin C, including in 3D problems', tag: 'HT' },
              { id: 'math-geo-05', title: 'Use circle theorems, parts of a circle and tangents' , tag: 'HT' },
              { id: 'math-geo-06', title: 'Describe and perform transformations: translations, rotations, reflections and enlargements' },
              { id: 'math-geo-07', title: 'Use negative scale factors and describe combinations of transformations', tag: 'HT' },
              { id: 'math-geo-08', title: 'Construct loci, perpendicular bisectors and angle bisectors and solve bearing problems' },
              { id: 'math-geo-09', title: 'Use vectors and vector notation, including geometric arguments and proofs', tag: 'HT' },
              { id: 'math-geo-10', title: 'Use congruence and similarity, including area and volume ratios of similar shapes', tag: 'HT' },
            ],
          },
          {
            id: 'math-prob',
            title: 'Probability',
            subtopics: [
              { id: 'math-prob-01', title: 'Use the probability scale, relative frequency and equally likely outcomes' },
              { id: 'math-prob-02', title: 'Use the addition and multiplication rules, Venn diagrams, tree diagrams and two-way tables' },
              { id: 'math-prob-03', title: 'Use conditional probability and expected frequencies', tag: 'HT' },
            ],
          },
          {
            id: 'math-stats',
            title: 'Statistics',
            subtopics: [
              { id: 'math-stats-01', title: 'Design data collection sheets and questionnaires, and identify sources of bias' },
              { id: 'math-stats-02', title: 'Draw and interpret bar charts, pictograms, scatter graphs, line graphs and pie charts' },
              { id: 'math-stats-03', title: 'Calculate and interpret the mean, median, mode and range, including from grouped data' },
              { id: 'math-stats-04', title: 'Compare distributions using box plots, cumulative frequency graphs and histograms', tag: 'HT' },
              { id: 'math-stats-05', title: 'Describe correlation, draw a line of best fit and make predictions' },
            ],
          },
        ],
      },
    ],
  },
  {
    subjectId: 'english-language',
    label: 'English Language',
    shortLabel: 'Eng Lang',
    examBoard: 'AQA',
    spec: 'GCSE 8700',
    papers: [
      {
        id: 'english-language-p1',
        title: 'Paper 1',
        minutes: 105,
        topics: [
          {
            id: 'eng-lang-p1-t',
            title: 'Paper 1: Explorations in Creative Reading and Writing',
            subtopics: [
              { id: 'eng-lang-p1-01', title: 'Q1: find explicit and implicit information from the source (4 marks)' },
              { id: 'eng-lang-p1-02', title: 'Q2: analyse how the writer uses language for effect (8 marks)' },
              { id: 'eng-lang-p1-03', title: 'Q3: analyse structure: openings, shifts in focus, endings and whole-text structure (8 marks)' },
              { id: 'eng-lang-p1-04', title: 'Q4: evaluate a statement about the source, agreeing and disagreeing with evidence (20 marks)' },
              { id: 'eng-lang-p1-05', title: 'Q5: write a creative description or narrative with a clear structure (40 marks)' },
              { id: 'eng-lang-p1-06', title: 'Use ambitious vocabulary, varied sentence structures and accurate spelling and punctuation' },
              { id: 'eng-lang-p1-07', title: 'Plan timings: 1 h 45, 80 marks, Section A reading (40) and Section B writing (40)' },
            ],
          },
        ],
      },
      {
        id: 'english-language-p2',
        title: 'Paper 2',
        minutes: 105,
        topics: [
          {
            id: 'eng-lang-p2-t',
            title: 'Paper 2: Writers\' Viewpoints and Perspectives',
            subtopics: [
              { id: 'eng-lang-p2-01', title: 'Q1: select true statements from the source (4 marks)' },
              { id: 'eng-lang-p2-02', title: 'Q2: summarise and synthesise differences or similarities across both sources (8 marks)' },
              { id: 'eng-lang-p2-03', title: 'Q3: analyse how the writer uses language in a non-fiction text (12 marks)' },
              { id: 'eng-lang-p2-04', title: 'Q4: compare writers\' viewpoints and methods across both sources (16 marks)' },
              { id: 'eng-lang-p2-05', title: 'Q5: write to present a viewpoint with a clear audience, purpose and form (40 marks)' },
              { id: 'eng-lang-p2-06', title: 'Use rhetorical devices, discourse markers and a clear argument structure' },
              { id: 'eng-lang-p2-07', title: 'Compare a 19th-century text with a 20th- or 21st-century text (AO3)' },
            ],
          },
        ],
      },
    ],
  },
  {
    subjectId: 'english-literature',
    label: 'English Literature',
    shortLabel: 'Eng Lit',
    examBoard: 'AQA',
    spec: 'GCSE 8702',
    papers: [
      {
        id: 'english-literature-p1',
        title: 'Paper 1',
        minutes: 105,
        topics: [
          {
            id: 'eng-lit-macbeth',
            title: 'Macbeth',
            subtopics: [
              { id: 'eng-lit-mac-01', title: 'Ambition and its corrupting power' },
              { id: 'eng-lit-mac-02', title: 'Kingship, tyranny and the natural order' },
              { id: 'eng-lit-mac-03', title: 'Fate, prophecy and the supernatural' },
              { id: 'eng-lit-mac-04', title: 'Guilt, conscience and madness' },
              { id: 'eng-lit-mac-05', title: 'Shakespeare\'s methods: form, structure, imagery and language' },
              { id: 'eng-lit-mac-06', title: 'Jacobean context: divine right of kings, witchcraft and regicide' },
            ],
          },
          {
            id: 'eng-lit-carol',
            title: 'A Christmas Carol',
            subtopics: [
              { id: 'eng-lit-cc-01', title: 'Redemption and transformation' },
              { id: 'eng-lit-cc-02', title: 'Social responsibility, charity and the poor' },
              { id: 'eng-lit-cc-03', title: 'Poverty, the Poor Law and workhouses' },
              { id: 'eng-lit-cc-04', title: 'Family, isolation and love' },
              { id: 'eng-lit-cc-05', title: 'Dickens\'s methods: staves, allegory and the ghosts as teachers' },
              { id: 'eng-lit-cc-06', title: 'Victorian context: Malthus, industrial London and Christmas' },
            ],
          },
          {
            id: 'eng-lit-jekyll',
            title: 'The Strange Case of Dr Jekyll and Mr Hyde',
            subtopics: [
              { id: 'eng-lit-jh-01', title: 'Duality and the divided self' },
              { id: 'eng-lit-jh-02', title: 'Reputation and Victorian respectability' },
              { id: 'eng-lit-jh-03', title: 'Science, experimentation and the limits of knowledge' },
              { id: 'eng-lit-jh-04', title: 'Good versus evil: Hyde as Jekyll\'s hidden side' },
              { id: 'eng-lit-jh-05', title: 'Stevenson\'s methods: narration, mystery and setting' },
              { id: 'eng-lit-jh-06', title: 'Victorian context: Darwin, reputation and the double life' },
            ],
          },
          {
            id: 'eng-lit-romeo',
            title: 'Romeo and Juliet',
            subtopics: [
              { id: 'eng-lit-rj-01', title: 'Love and desire: the lovers against the feud' },
              { id: 'eng-lit-rj-02', title: 'Conflict, family honour and violence' },
              { id: 'eng-lit-rj-03', title: 'Fate, fortune and the stars' },
              { id: 'eng-lit-rj-04', title: 'Youth, patriarchy and arranged marriage' },
              { id: 'eng-lit-rj-05', title: 'Shakespeare\'s methods: sonnet form, imagery, dramatic irony and structure' },
              { id: 'eng-lit-rj-06', title: 'Elizabethan context: honour, marriage and fate' },
            ],
          },
        ],
      },
      {
        id: 'english-literature-p2',
        title: 'Paper 2',
        minutes: 135,
        topics: [
          {
            id: 'eng-lit-inspector',
            title: 'An Inspector Calls',
            subtopics: [
              { id: 'eng-lit-aic-01', title: 'Social responsibility and collective guilt' },
              { id: 'eng-lit-aic-02', title: 'Class, privilege and capitalism versus socialism' },
              { id: 'eng-lit-aic-03', title: 'Gender and the position of women' },
              { id: 'eng-lit-aic-04', title: 'The generation gap and hope for change' },
              { id: 'eng-lit-aic-05', title: 'Priestley\'s dramatic methods: dramatic irony, timing and the Inspector' },
              { id: 'eng-lit-aic-06', title: 'Context: set in 1912, written in 1945' },
            ],
          },
          {
            id: 'eng-lit-power',
            title: 'Power and Conflict',
            subtopics: [
              { id: 'eng-lit-pc-01', title: 'Power of nature versus human power' },
              { id: 'eng-lit-pc-02', title: 'Effects of conflict on individuals' },
              { id: 'eng-lit-pc-03', title: 'Patriotism, duty and the reality of war' },
              { id: 'eng-lit-pc-04', title: 'Identity, heritage and resistance' },
              { id: 'eng-lit-pc-05', title: 'Compare poems: voice, form, structure, language and context' },
              { id: 'eng-lit-pc-06', title: 'Know all 15 poems, from Ozymandias to Kamikaze' },
              { id: 'eng-lit-pc-07', title: 'Revise key quotations and context hooks for each poem' },
            ],
          },
          {
            id: 'eng-lit-unseen',
            title: 'Unseen Poetry',
            subtopics: [
              { id: 'eng-lit-un-01', title: 'Unseen part a: analyse language, form and structure of one poem (24 marks)' },
              { id: 'eng-lit-un-02', title: 'Unseen part b: compare methods and ideas with a second poem (8 marks)' },
              { id: 'eng-lit-un-03', title: 'Annotate on the first read: meaning, methods and effects' },
              { id: 'eng-lit-un-04', title: 'Build an argument with quotations and subject terminology' },
            ],
          },
        ],
      },
    ],
  },
  {
    subjectId: 'spanish',
    label: 'Spanish',
    shortLabel: 'Spanish',
    examBoard: 'Edexcel',
    spec: 'GCSE (2024) 1SP1',
    papers: [
      {
        id: 'spanish-p1',
        title: 'Themes, grammar and exam skills',
        minutes: 60,
        topics: [
          {
            id: 'spanish-my-world',
            title: 'My Personal World',
            subtopics: [
              { id: 'spanish-mw-01', title: 'Describe family members, friends and relationships' },
              { id: 'spanish-mw-02', title: 'Discuss equality, diversity and values' },
              { id: 'spanish-mw-03', title: 'Use the present tense and make adjectives agree' },
            ],
          },
          {
            id: 'spanish-lifestyle',
            title: 'Lifestyle and Wellbeing',
            subtopics: [
              { id: 'spanish-lw-01', title: 'Talk about physical and mental wellbeing' },
              { id: 'spanish-lw-02', title: 'Describe food, drink and healthy habits' },
              { id: 'spanish-lw-03', title: 'Talk about sport and active lifestyles' },
              { id: 'spanish-lw-04', title: 'Use opinions with infinitives and the near future' },
            ],
          },
          {
            id: 'spanish-neighbourhood',
            title: 'My Neighbourhood',
            subtopics: [
              { id: 'spanish-nb-01', title: 'Describe places in town, shopping and transport' },
              { id: 'spanish-nb-02', title: 'Describe the natural world and local environmental issues' },
              { id: 'spanish-nb-03', title: 'Use comparatives, superlatives and conditional plans' },
            ],
          },
          {
            id: 'spanish-media',
            title: 'Media and Technology',
            subtopics: [
              { id: 'spanish-mt-01', title: 'Talk about social media, gaming, TV, film and music' },
              { id: 'spanish-mt-02', title: 'Weigh up the advantages and disadvantages of technology' },
              { id: 'spanish-mt-03', title: 'Use the preterite and imperfect tenses to describe past experiences' },
            ],
          },
          {
            id: 'spanish-study',
            title: 'Studying and My Future',
            subtopics: [
              { id: 'spanish-sf-01', title: 'Describe school life, subjects and school rules' },
              { id: 'spanish-sf-02', title: 'Discuss future opportunities: work, study and travel' },
              { id: 'spanish-sf-03', title: 'Use the future and conditional tenses' },
            ],
          },
          {
            id: 'spanish-travel',
            title: 'Travel and Tourism',
            subtopics: [
              { id: 'spanish-tt-01', title: 'Describe holidays, accommodation and tourist attractions' },
              { id: 'spanish-tt-02', title: 'Describe a past holiday using the preterite' },
              { id: 'spanish-tt-03', title: 'Handle problems while travelling and use polite requests' },
            ],
          },
          {
            id: 'spanish-grammar',
            title: 'Grammar Essentials',
            subtopics: [
              { id: 'spanish-gr-01', title: 'Use the present, preterite, imperfect, future and conditional tenses' },
              { id: 'spanish-gr-02', title: 'Use nouns, articles, gender and adjectival agreement correctly' },
              { id: 'spanish-gr-03', title: 'Use opinions, connectives and time expressions to extend answers' },
              { id: 'spanish-gr-04', title: 'Form questions, negatives and use direct and indirect object pronouns' },
              { id: 'spanish-gr-05', title: 'Know the four papers: Speaking 25%, Listening 25%, Reading 25%, Writing 25%' },
            ],
          },
        ],
      },
    ],
  },
  {
    subjectId: 'cambridge-national-it',
    label: 'IT (Cambridge National)',
    shortLabel: 'IT',
    examBoard: 'OCR',
    spec: 'Cambridge National in IT J836',
    papers: [
      {
        id: 'cambridge-national-it-p1',
        title: 'R050 Exam (40%)',
        minutes: 90,
        topics: [
          {
            id: 'it-design',
            title: 'Design Tools and Human–Computer Interfaces',
            subtopics: [
              { id: 'it-design-01', title: 'Describe design tools: flow charts, mind maps, wireframes and visualisation diagrams' },
              { id: 'it-design-02', title: 'Choose suitable design tools and software for a brief and audience' },
              { id: 'it-design-03', title: 'Explain HCI principles and interaction methods in everyday life' },
              { id: 'it-design-04', title: 'Describe hardware and software considerations for a user interface' },
            ],
          },
          {
            id: 'it-data',
            title: 'Data and Testing',
            subtopics: [
              { id: 'it-data-01', title: 'Distinguish data and information and identify data types' },
              { id: 'it-data-02', title: 'Explain validation and verification and select suitable validation tools' },
              { id: 'it-data-03', title: 'Describe valid, invalid and extreme test data and types of testing' },
              { id: 'it-data-04', title: 'Explain why testing happens throughout development and how results are recorded' },
            ],
          },
          {
            id: 'it-cyber',
            title: 'Cyber-security and Legislation',
            subtopics: [
              { id: 'it-cyber-01', title: 'Explain threats to IT systems: malware, phishing, hacking, social engineering and DDoS' },
              { id: 'it-cyber-02', title: 'Evaluate the impact of cyber-security threats on individuals and organisations' },
              { id: 'it-cyber-03', title: 'Describe prevention and mitigation measures: firewalls, encryption, access levels, backups and training' },
              { id: 'it-cyber-04', title: 'Describe key legislation: Computer Misuse Act, Copyright Designs and Patents Act, Data Protection Act, Freedom of Information Act and Health & Safety at Work Act' },
            ],
          },
          {
            id: 'it-comms',
            title: 'Digital Communications and the Internet of Everything',
            subtopics: [
              { id: 'it-comms-01', title: 'Compare digital communication software, devices and distribution channels' },
              { id: 'it-comms-02', title: 'Describe the Internet of Everything (IoE) and its four pillars' },
              { id: 'it-comms-03', title: 'Explain digital interactivity and how devices are tailored to user needs' },
            ],
          },
        ],
      },
      {
        id: 'cambridge-national-it-p2',
        title: 'R060 Spreadsheets (30%)',
        topics: [
          {
            id: 'it-spreadsheets',
            title: 'Data Manipulation Using Spreadsheets',
            subtopics: [
              { id: 'it-ss-01', title: 'Plan and design a spreadsheet solution using design tools and HCI principles' },
              { id: 'it-ss-02', title: 'Use formulae, cell references and functions such as SUM, IF, COUNTIF and VLOOKUP' },
              { id: 'it-ss-03', title: 'Use data validation, conditional formatting, sorting, filters, pivot tables and modelling tools' },
              { id: 'it-ss-04', title: 'Import and handle different file types and data types, and keep data secure' },
              { id: 'it-ss-05', title: 'Test the interface and technical aspects with valid, invalid and extreme data, then retest' },
              { id: 'it-ss-06', title: 'Evaluate the solution against client requirements and HCI principles' },
            ],
          },
        ],
      },
      {
        id: 'cambridge-national-it-p3',
        title: 'R070 AR (30%)',
        topics: [
          {
            id: 'it-ar',
            title: 'Using Augmented Reality to Present Information',
            subtopics: [
              { id: 'it-ar-01', title: 'Describe AR types (object recognition, location-based, superimposed) and their purposes across sectors' },
              { id: 'it-ar-02', title: 'Design an AR prototype using mood boards, storyboards, flow charts and wireframes' },
              { id: 'it-ar-03', title: 'Create an AR prototype with assets, triggers and user interaction' },
              { id: 'it-ar-04', title: 'Test, record results and review the AR prototype against user requirements' },
            ],
          },
        ],
      },
    ],
  },
  {
    subjectId: 'art-graphic-communication',
    label: 'Graphics GCSE',
    shortLabel: 'Graphics',
    examBoard: 'Eduqas',
    spec: 'GCSE Art and Design: Graphic Communication C654QS',
    papers: [
      {
        id: 'art-graphic-communication-p1',
        title: 'Component 1: Portfolio (60%)',
        topics: [
          {
            id: 'graphics-c1',
            title: 'Component 1: Portfolio',
            subtopics: [
              { id: 'graphics-c1-01', title: 'AO1: develop ideas through investigations of artists, designers, cultures and other sources' },
              { id: 'graphics-c1-02', title: 'AO2: refine work by experimenting with appropriate media, materials, techniques and processes' },
              { id: 'graphics-c1-03', title: 'AO3: record observations, ideas and insights with annotations as work develops' },
              { id: 'graphics-c1-04', title: 'AO4: present a personal and meaningful outcome that realises your intentions' },
              { id: 'graphics-c1-05', title: 'Show a clear journey from starting point to research, experiments and final outcome' },
              { id: 'graphics-c1-06', title: 'Use graphic communication areas: advertising, illustration, typography, package design, interactive design and print' },
            ],
          },
        ],
      },
      {
        id: 'art-graphic-communication-p2',
        title: 'Component 2: ESA (40%)',
        topics: [
          {
            id: 'graphics-c2',
            title: 'Component 2: Externally Set Assignment',
            subtopics: [
              { id: 'graphics-c2-01', title: 'Respond to the exam paper starting point with initial ideas and research (AO1)' },
              { id: 'graphics-c2-02', title: 'Record observations and insights relevant to your intentions (AO3)' },
              { id: 'graphics-c2-03', title: 'Experiment with and refine processes as your work develops (AO2)' },
              { id: 'graphics-c2-04', title: 'Plan for the 10-hour supervised outcome under exam conditions' },
              { id: 'graphics-c2-05', title: 'Produce a personal, meaningful final response in the 10 hours (AO4)' },
            ],
          },
        ],
      },
    ],
  },
  {
    subjectId: 'religious-studies',
    label: 'Religious Studies',
    shortLabel: 'RS',
    examBoard: 'AQA',
    spec: 'GCSE Religious Studies A 8062',
    papers: [
      {
        id: 'religious-studies-p1',
        title: 'Component 1: Study of Religions',
        minutes: 105,
        topics: [
          {
            id: 'rs-christianity',
            title: 'Christianity',
            subtopics: [
              { id: 'rs-chr-01', title: 'Nature of God: omnipotent, benevolent, just and loving' },
              { id: 'rs-chr-02', title: 'The Trinity and Christian beliefs about creation' },
              { id: 'rs-chr-03', title: 'Jesus Christ: incarnation, crucifixion, resurrection, ascension and salvation' },
              { id: 'rs-chr-04', title: 'The afterlife, judgement, heaven, hell and purgatory' },
              { id: 'rs-chr-05', title: 'Christian worship and sacraments: baptism and the Eucharist' },
              { id: 'rs-chr-06', title: 'Christian practices: prayer, pilgrimage, charity and mission' },
              { id: 'rs-chr-07', title: 'Christianity in Britain and the worldwide Church' },
            ],
          },
          {
            id: 'rs-islam',
            title: 'Islam',
            subtopics: [
              { id: 'rs-isl-01', title: 'Nature of God: Tawhid, omnipotence, mercy and justice' },
              { id: 'rs-isl-02', title: 'Angels, predestination and the Day of Judgement' },
              { id: 'rs-isl-03', title: 'Prophethood, Muhammad and the Qur\'an' },
              { id: 'rs-isl-04', title: 'Sunni and Shi\'a Islam: the six articles and the five roots' },
              { id: 'rs-isl-05', title: 'The Five Pillars: Shahadah, Salah, Sawm, Zakah and Hajj' },
              { id: 'rs-isl-06', title: 'The Ten Obligatory Acts for Shi\'a Muslims' },
              { id: 'rs-isl-07', title: 'Festivals and holy days: Id-ul-Fitr, Id-ul-Adha and Ashura' },
            ],
          },
        ],
      },
      {
        id: 'religious-studies-p2',
        title: 'Component 2: Thematic Studies',
        minutes: 105,
        topics: [
          {
            id: 'rs-theme-a',
            title: 'Relationships and Families',
            subtopics: [
              { id: 'rs-rel-01', title: 'Religious views on human sexuality and sexual relationships' },
              { id: 'rs-rel-02', title: 'Marriage, divorce and annulment' },
              { id: 'rs-rel-03', title: 'Contraception and family planning' },
              { id: 'rs-rel-04', title: 'Gender equality and roles in the family' },
              { id: 'rs-rel-05', title: 'Key religious teachings and quotes on relationships' },
            ],
          },
          {
            id: 'rs-theme-b',
            title: 'Religion and Life',
            subtopics: [
              { id: 'rs-life-01', title: 'The value of the world and religious stewardship' },
              { id: 'rs-life-02', title: 'Use and abuse of the environment and animal experimentation' },
              { id: 'rs-life-03', title: 'Abortion and euthanasia' },
              { id: 'rs-life-04', title: 'The origins of the universe and of human life' },
              { id: 'rs-life-05', title: 'Death and the afterlife' },
            ],
          },
          {
            id: 'rs-theme-d',
            title: 'Religion, Peace and Conflict',
            subtopics: [
              { id: 'rs-peace-01', title: 'Reasons for war and the just war theory' },
              { id: 'rs-peace-02', title: 'Holy war, lesser jihad and pacifism' },
              { id: 'rs-peace-03', title: 'Religion and peacemaking, including nuclear weapons' },
              { id: 'rs-peace-04', title: 'Terrorism and extremism' },
              { id: 'rs-peace-05', title: 'Forgiveness and reconciliation' },
            ],
          },
          {
            id: 'rs-theme-e',
            title: 'Religion, Crime and Punishment',
            subtopics: [
              { id: 'rs-crime-01', title: 'Reasons for crime' },
              { id: 'rs-crime-02', title: 'Religious views on lawbreakers and the aims of punishment' },
              { id: 'rs-crime-03', title: 'The death penalty' },
              { id: 'rs-crime-04', title: 'Forgiveness, treatment of criminals and prison reform' },
              { id: 'rs-crime-05', title: 'Key religious teachings and quotes on crime and punishment' },
            ],
          },
        ],
      },
    ],
  },
];
