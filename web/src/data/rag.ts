// Traffic-light (RAG) revision checklists, built from the student's own
// "RAG All Subjects" spreadsheet. Every learning objective is one row the
// student can mark Red / Amber / Green in the app.
//
// Subject ids match the curriculum where possible: chemistry, biology, physics,
// history. History topics follow the Edexcel GCSE History (1HI0) papers; the
// sciences follow AQA GCSE (9-1) Paper 1.

import type { RagSubjectSeed } from './schema';
import { RAG_SUBJECTS_MORE } from './rag-more';
import { OPTION_CONTENT } from './optionSubjects';

const RAG_SUBJECTS_BASE: RagSubjectSeed[] = [
  {
    subjectId: 'chemistry',
    label: 'Chemistry',
    shortLabel: 'Chem',
    examBoard: 'AQA',
    spec: 'GCSE (9-1) 8462',
    papers: [
      {
        id: 'chemistry-p1',
        title: 'Paper 1',
        minutes: 105,
        topics: [
          {
            id: 'chem-4-1',
            title: 'Atomic Structure and the Periodic Table',
            subtopics: [
              { id: 'chem-4-1-01', title: 'Recall that everything is made of atoms and describe elements, compounds and mixtures' },
              { id: 'chem-4-1-02', title: 'Use chemical symbols and formulae to represent elements and compounds' },
              { id: 'chem-4-1-03', title: 'Write word equations and balanced symbol equations, including state symbols' },
              { id: 'chem-4-1-04', title: 'Write balanced half equations and ionic equations', tag: 'HT' },
              { id: 'chem-4-1-05', title: 'Describe separation techniques: filtration, crystallisation, distillation and chromatography' },
              { id: 'chem-4-1-06', title: 'Describe the history of the atom: plum pudding model, nuclear model and the Rutherford/Chadwick scattering experiments' },
              { id: 'chem-4-1-07', title: 'State the relative charges and masses of protons, neutrons and electrons' },
              { id: 'chem-4-1-08', title: 'Calculate the number of protons, neutrons and electrons using atomic number and mass number' },
              { id: 'chem-4-1-09', title: 'Define isotopes and calculate relative atomic mass from abundance' },
              { id: 'chem-4-1-10', title: 'Describe electronic structure (energy levels and shells)' },
              { id: 'chem-4-1-11', title: 'Explain how the Periodic Table is arranged by atomic number, groups and periods' },
              { id: 'chem-4-1-12', title: "Describe Mendeleev's contribution to the Periodic Table" },
              { id: 'chem-4-1-13', title: 'Compare the properties of metals and non-metals' },
              { id: 'chem-4-1-14', title: 'Describe Group 0 (noble gases) and their lack of reactivity' },
              { id: 'chem-4-1-15', title: 'Describe Group 1 (alkali metals) and their reactivity trends' },
              { id: 'chem-4-1-16', title: 'Describe Group 7 (halogens), their trends and displacement reactions' },
              { id: 'chem-4-1-17', title: 'Describe the properties of transition metals compared with Group 1', tag: 'Triple' },
            ],
          },
          {
            id: 'chem-4-2',
            title: 'Bonding, Structure and Properties of Matter',
            subtopics: [
              { id: 'chem-4-2-01', title: 'Describe ionic bonding: transfer of electrons and electrostatic forces of attraction' },
              { id: 'chem-4-2-02', title: 'Draw dot-and-cross diagrams for ionic compounds' },
              { id: 'chem-4-2-03', title: 'Describe covalent bonding (sharing electrons) and identify small molecules versus giant covalent structures' },
              { id: 'chem-4-2-04', title: 'Draw dot-and-cross diagrams for molecules such as H₂, Cl₂, O₂, N₂, HCl, H₂O, NH₃ and CH₄' },
              { id: 'chem-4-2-05', title: 'Describe metallic bonding (delocalised electrons)' },
              { id: 'chem-4-2-06', title: 'Explain states of matter and changes at melting and boiling points' },
              { id: 'chem-4-2-07', title: 'Explain the properties of ionic compounds, small molecules, polymers and giant covalent structures' },
              { id: 'chem-4-2-08', title: 'Explain why alloys are harder than pure metals' },
              { id: 'chem-4-2-09', title: 'Explain the properties of diamond, graphite, graphene and fullerenes' },
              { id: 'chem-4-2-10', title: 'Describe nanoparticles and their uses (surface area to volume ratio)', tag: 'Triple' },
            ],
          },
          {
            id: 'chem-4-3',
            title: 'Quantitative Chemistry',
            subtopics: [
              { id: 'chem-4-3-01', title: 'State that mass is conserved in chemical reactions' },
              { id: 'chem-4-3-02', title: 'Calculate relative formula mass (Mr)' },
              { id: 'chem-4-3-03', title: "Define moles and use Avogadro's constant", tag: 'HT' },
              { id: 'chem-4-3-04', title: 'Calculate masses of reactants and products and use moles to balance equations', tag: 'HT' },
              { id: 'chem-4-3-05', title: 'Explain the effect of a limiting reactant', tag: 'HT' },
              { id: 'chem-4-3-06', title: 'Calculate concentration in g/dm³' },
              { id: 'chem-4-3-07', title: 'Calculate percentage yield and atom economy', tag: 'Triple' },
              { id: 'chem-4-3-08', title: 'Perform titration calculations (concentration in mol/dm³)', tag: 'Triple HT' },
              { id: 'chem-4-3-09', title: 'Calculate the volume of gases (molar gas volume)', tag: 'Triple HT' },
            ],
          },
          {
            id: 'chem-4-4',
            title: 'Chemical Changes',
            subtopics: [
              { id: 'chem-4-4-01', title: 'Describe oxidation and reduction in terms of oxygen gain and loss' },
              { id: 'chem-4-4-02', title: 'Use the reactivity series to predict displacement reactions' },
              { id: 'chem-4-4-03', title: 'Explain the extraction of metals using reduction with carbon' },
              { id: 'chem-4-4-04', title: 'Define oxidation and reduction in terms of electrons (OIL RIG)', tag: 'HT' },
              { id: 'chem-4-4-05', title: 'Describe reactions of acids with metals, bases, alkalis and carbonates (neutralisation)' },
              { id: 'chem-4-4-06', title: 'Required Practical 1: preparation of a pure, dry salt', tag: 'RP' },
              { id: 'chem-4-4-07', title: 'Describe the pH scale and the use of indicators' },
              { id: 'chem-4-4-08', title: 'Distinguish between strong and weak acids, and dilute and concentrated acids', tag: 'HT' },
              { id: 'chem-4-4-09', title: 'Required Practical 2: determine reacting volumes by titration', tag: 'Triple RP' },
              { id: 'chem-4-4-10', title: 'Describe the electrolysis of molten and aqueous solutions' },
              { id: 'chem-4-4-11', title: 'Required Practical 3: electrolysis of aqueous solutions', tag: 'RP' },
              { id: 'chem-4-4-12', title: 'Predict the products at the anode and cathode and write half equations', tag: 'HT' },
            ],
          },
          {
            id: 'chem-4-5',
            title: 'Energy Changes',
            subtopics: [
              { id: 'chem-4-5-01', title: 'Describe exothermic and endothermic reactions' },
              { id: 'chem-4-5-02', title: 'Describe reaction profiles and activation energy' },
              { id: 'chem-4-5-03', title: 'Required Practical 10: temperature changes in reactions', tag: 'RP' },
              { id: 'chem-4-5-04', title: 'Bond energy calculations (breaking and making bonds)', tag: 'HT' },
              { id: 'chem-4-5-05', title: 'Describe electrochemical cells and batteries and what affects their voltage', tag: 'Triple' },
              { id: 'chem-4-5-06', title: 'Describe fuel cells and how they produce electrical energy', tag: 'Triple' },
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
        id: 'biology-p1',
        title: 'Paper 1',
        minutes: 105,
        topics: [
          {
            id: 'bio-cell-structure',
            title: 'Cell Structure',
            subtopics: [
              { id: 'bio-cs-01', title: 'Use the terms eukaryotic and prokaryotic to describe different types of cells' },
              { id: 'bio-cs-02', title: 'Describe the features of bacterial (prokaryotic) cells' },
              { id: 'bio-cs-03', title: 'Recall the structures in animal and plant (eukaryotic) cells' },
              { id: 'bio-cs-04', title: 'Describe the functions of the nucleus, mitochondria, ribosomes, cell membrane, cell wall, chloroplasts and vacuole' },
              { id: 'bio-cs-05', title: 'Explain what a specialised cell is and give plant and animal examples' },
              { id: 'bio-cs-06', title: 'Define differentiation and compare it in plants and animals' },
              { id: 'bio-cs-07', title: 'Define magnification and resolution' },
              { id: 'bio-cs-08', title: 'Compare light microscopes and electron microscopes' },
              { id: 'bio-cs-09', title: 'Calculate magnification: magnification = image size ÷ real size (including standard form)' },
              { id: 'bio-cs-10', title: 'Understand orders of magnitude when comparing cell sizes' },
            ],
          },
          {
            id: 'bio-cell-division',
            title: 'Cell Division',
            subtopics: [
              { id: 'bio-cd-01', title: 'Describe how genetic information is stored as genes on chromosomes in the nucleus' },
              { id: 'bio-cd-02', title: 'Describe the stages of the cell cycle' },
              { id: 'bio-cd-03', title: 'Explain the role of mitosis in growth and repair' },
              { id: 'bio-cd-04', title: 'Describe what stem cells are' },
              { id: 'bio-cd-05', title: 'Identify sources of stem cells in plants and animals' },
              { id: 'bio-cd-06', title: 'Explain the use of stem cells in therapeutic cloning' },
              { id: 'bio-cd-07', title: 'Evaluate the benefits, risks and ethical issues of stem cell use' },
            ],
          },
          {
            id: 'bio-transport',
            title: 'Transport in Cells',
            subtopics: [
              { id: 'bio-tc-01', title: 'Describe diffusion and give examples' },
              { id: 'bio-tc-02', title: 'Explain the factors affecting the rate of diffusion' },
              { id: 'bio-tc-03', title: 'Define surface area to volume ratio and explain its importance' },
              { id: 'bio-tc-04', title: 'Describe adaptations of exchange surfaces (lungs, gills, intestines, roots and leaves)' },
              { id: 'bio-tc-05', title: 'Describe osmosis as the movement of water through a partially permeable membrane' },
              { id: 'bio-tc-06', title: 'Calculate percentage change in mass in osmosis experiments' },
              { id: 'bio-tc-07', title: 'Describe active transport and explain why it requires energy' },
              { id: 'bio-tc-08', title: 'Compare diffusion, osmosis and active transport' },
            ],
          },
          {
            id: 'bio-organisation',
            title: 'Principles of Organisation and Animal Systems',
            subtopics: [
              { id: 'bio-org-01', title: 'Describe the levels of organisation: cells, tissues, organs and organ systems' },
              { id: 'bio-org-02', title: 'Describe the structure and function of the digestive system' },
              { id: 'bio-org-03', title: 'Describe enzymes as biological catalysts' },
              { id: 'bio-org-04', title: 'Explain the lock and key model of enzyme action' },
              { id: 'bio-org-05', title: 'Explain the effect of temperature and pH on enzymes' },
              { id: 'bio-org-06', title: 'Describe the role of bile' },
              { id: 'bio-org-07', title: 'Describe the structure of the heart and lungs' },
              { id: 'bio-org-08', title: 'Explain the pathway of blood through the heart, including the aorta, vena cava, pulmonary artery and pulmonary vein' },
              { id: 'bio-org-09', title: 'Describe the structure and function of arteries, veins and capillaries' },
              { id: 'bio-org-10', title: 'Identify the components of blood: red blood cells, white blood cells, platelets and plasma' },
              { id: 'bio-org-11', title: 'Explain coronary heart disease' },
              { id: 'bio-org-12', title: 'Describe risk factors for non-communicable diseases' },
              { id: 'bio-org-13', title: 'Explain the difference between benign and malignant tumours' },
            ],
          },
          {
            id: 'bio-plants',
            title: 'Plant Organisation',
            subtopics: [
              { id: 'bio-plant-01', title: 'Describe plant tissues: epidermal, palisade mesophyll, spongy mesophyll, xylem, phloem and meristem' },
              { id: 'bio-plant-02', title: 'Explain how plant tissues are adapted to their function' },
              { id: 'bio-plant-03', title: 'Describe the process of transpiration' },
              { id: 'bio-plant-04', title: 'Explain translocation in plants' },
              { id: 'bio-plant-05', title: 'Describe the role of stomata and guard cells' },
              { id: 'bio-plant-06', title: 'Explain the factors affecting the rate of transpiration' },
            ],
          },
          {
            id: 'bio-infection',
            title: 'Infection and Response',
            subtopics: [
              { id: 'bio-inf-01', title: 'Pathogens: identify viral (measles, HIV, tobacco mosaic virus), bacterial (Salmonella), fungal (rose black spot) and protist (malaria) diseases, with symptoms, transmission and prevention' },
              { id: 'bio-inf-02', title: 'Immunity: describe how white blood cells defend the body by phagocytosis, antibody production and antitoxins' },
              { id: 'bio-inf-03', title: 'Vaccination: explain how a dead or weak pathogen allows the body to produce memory cells' },
              { id: 'bio-inf-04', title: 'Drugs: compare painkillers with antibiotics and describe the stages of clinical trials' },
              { id: 'bio-inf-05', title: 'Explain how hybridomas make identical monoclonal antibodies for cancer treatment or pregnancy tests', tag: 'HT' },
              { id: 'bio-inf-06', title: 'Identify plant diseases from stunted growth or spots and recall that magnesium deficiency causes chlorosis', tag: 'HT' },
            ],
          },
          {
            id: 'bio-bioenergetics',
            title: 'Bioenergetics',
            subtopics: [
              { id: 'bio-bio-01', title: 'Recall the photosynthesis equation (6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂) and that it is endothermic' },
              { id: 'bio-bio-02', title: 'Explain how light intensity, temperature and carbon dioxide concentration limit photosynthesis' },
              { id: 'bio-bio-03', title: 'Compare aerobic and anaerobic respiration in animals and yeast' },
              { id: 'bio-bio-04', title: 'Describe why heart and breathing rates increase during exercise and how lactic acid creates an oxygen debt' },
              { id: 'bio-bio-05', title: 'Define metabolism as the sum of all reactions, including making lipids and breaking down proteins into urea' },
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
        id: 'physics-p1',
        title: 'Paper 1',
        minutes: 105,
        topics: [
          {
            id: 'phys-energy',
            title: 'Energy',
            subtopics: [
              { id: 'phys-energy-01', title: 'Name the 8 energy stores' },
              { id: 'phys-energy-02', title: 'Name the 4 energy transfer pathways' },
              { id: 'phys-energy-03', title: 'Conservation of energy: energy can be transferred usefully, stored or dissipated, but cannot be created or destroyed, so the total energy of a system does not change' },
              { id: 'phys-energy-04', title: 'Dissipation of energy: explain that only some energy is usefully transferred and the rest is dissipated' },
              { id: 'phys-energy-05', title: 'Explain ways of reducing unwanted energy transfers and the relationship between thermal conductivity and energy transferred' },
              { id: 'phys-energy-06', title: 'Calculate kinetic energy' },
              { id: 'phys-energy-07', title: 'Calculate gravitational potential energy' },
              { id: 'phys-energy-08', title: 'Calculate elastic potential energy' },
              { id: 'phys-energy-09', title: 'Define power as the rate of energy transfer or work done, and the watt as 1 joule per second' },
              { id: 'phys-energy-10', title: 'Calculate efficiency' },
              { id: 'phys-energy-11', title: 'List the main renewable and non-renewable energy resources and define a renewable energy resource' },
              { id: 'phys-energy-12', title: 'Evaluate the use of different energy resources, including ethical and environmental issues' },
              { id: 'phys-energy-13', title: 'Required Practical: investigate the effectiveness of different materials as thermal insulators and the factors that affect thermal insulation', tag: 'RP' },
            ],
          },
          {
            id: 'phys-electricity',
            title: 'Electricity',
            subtopics: [
              { id: 'phys-elec-01', title: 'Draw and interpret circuit diagrams, including all common circuit symbols' },
              { id: 'phys-elec-02', title: 'Define electric current as the rate of flow of electrical charge around a closed circuit' },
              { id: 'phys-elec-03', title: 'Define potential difference as energy transferred per unit charge' },
              { id: 'phys-elec-04', title: 'Define resistance and know what affects the resistance of a wire' },
              { id: 'phys-elec-05', title: 'Describe how the greater the resistance of a component, the smaller the current for a given potential difference across it' },
              { id: 'phys-elec-06', title: 'Explain the resistance of filament lamps, diodes and ohmic resistors, and sketch or interpret their I–V graphs' },
              { id: 'phys-elec-07', title: 'Explain the resistance of thermistors and LDRs, and sketch or interpret their characteristic graphs' },
              { id: 'phys-elec-08', title: 'Describe current, potential difference and resistance in series circuits' },
              { id: 'phys-elec-09', title: 'Describe current, potential difference and resistance in parallel circuits' },
              { id: 'phys-elec-10', title: 'Explain the difference between direct and alternating voltage and current, and state UK mains values' },
              { id: 'phys-elec-11', title: 'Identify and describe the function of each wire in a three-core cable connected to the mains' },
              { id: 'phys-elec-12', title: 'Explain the function of the live wire and the fuse' },
              { id: 'phys-elec-13', title: 'Explain how the power transfer in any circuit device is related to the potential difference across it and the current through it' },
              { id: 'phys-elec-14', title: 'Identify the National Grid and explain the use of transformers' },
              { id: 'phys-elec-15', title: 'Describe how static electricity is produced and the forces exerted by charged objects' },
              { id: 'phys-elec-16', title: 'Explain electric fields and draw electric field patterns' },
              { id: 'phys-elec-17', title: 'Explain the dangers of static electricity' },
              { id: 'phys-elec-18', title: 'Required Practical: investigate the factors affecting the resistance of electrical circuits, including the length of a wire at constant temperature', tag: 'RP' },
              { id: 'phys-elec-19', title: 'Required Practical: investigate the I–V characteristics of a filament lamp, a diode and a resistor at constant temperature', tag: 'RP' },
              { id: 'phys-elec-20', title: 'Required Practical: investigate the factors affecting resistance, including combinations of resistors in series and parallel', tag: 'RP' },
            ],
          },
          {
            id: 'phys-particles',
            title: 'Particle Model of Matter',
            subtopics: [
              { id: 'phys-particle-01', title: 'Recognise and draw simple diagrams to model the difference between solids, liquids and gases' },
              { id: 'phys-particle-02', title: 'Use the particle model to explain the properties of different states of matter' },
              { id: 'phys-particle-03', title: 'Calculate the density of a material and use the particle model to explain differences in density' },
              { id: 'phys-particle-04', title: 'Recall and describe the names of the processes by which substances change state' },
              { id: 'phys-particle-05', title: 'Explain that internal energy is the total kinetic energy and potential energy of all the particles in a system' },
              { id: 'phys-particle-06', title: "Define the term 'specific heat capacity'" },
              { id: 'phys-particle-07', title: 'Define specific latent heat of fusion and specific latent heat of vaporisation' },
              { id: 'phys-particle-08', title: 'Distinguish between specific heat capacity and specific latent heat' },
              { id: 'phys-particle-09', title: 'Interpret and draw heating and cooling graphs that include changes of state' },
              { id: 'phys-particle-10', title: 'Describe particle motion in gases' },
              { id: 'phys-particle-11', title: 'Explain the effects of changing the volume or temperature of a gas on its pressure' },
              { id: 'phys-particle-12', title: 'Calculate the pressure of a fixed mass of gas held at constant temperature' },
              { id: 'phys-particle-13', title: 'Explain how work done on an enclosed gas can increase the temperature of the gas' },
              { id: 'phys-particle-14', title: 'Required Practical: measure and record the density of regular and irregular solids and liquids, using dimensions or a displacement technique', tag: 'RP' },
              { id: 'phys-particle-15', title: 'Required Practical: determine the specific heat capacity of one or more materials', tag: 'RP' },
            ],
          },
          {
            id: 'phys-atomic',
            title: 'Atomic Structure',
            subtopics: [
              { id: 'phys-atomic-01', title: 'Describe the basic structure of an atom' },
              { id: 'phys-atomic-02', title: 'Describe how the distance of charged particles varies with the absorption or emission of electromagnetic radiation' },
              { id: 'phys-atomic-03', title: 'Define electrons, neutrons, protons, isotopes and ions' },
              { id: 'phys-atomic-04', title: 'Describe how the atomic model has changed over time due to new experimental evidence' },
              { id: 'phys-atomic-05', title: 'Describe activity as the rate at which unstable nuclei decay, measured in becquerels (Bq)' },
              { id: 'phys-atomic-06', title: 'Describe the penetration, range in air and ionising power of alpha particles, beta particles and gamma rays' },
              { id: 'phys-atomic-07', title: 'Evaluate the best source of radiation to use in a given situation' },
              { id: 'phys-atomic-08', title: 'Complete balanced nuclear decay equations by balancing atomic numbers and mass numbers' },
              { id: 'phys-atomic-09', title: 'Define the half-life of a radioactive isotope' },
              { id: 'phys-atomic-10', title: 'Determine the half-life of a radioactive isotope from given information' },
              { id: 'phys-atomic-11', title: 'Compare the hazards of contamination and irradiation and outline suitable precautions' },
              { id: 'phys-atomic-12', title: 'Discuss the importance of publishing findings on the effects of radiation and sharing them for peer review' },
              { id: 'phys-atomic-13', title: 'Explain the relationship between the instability and half-life of radioactive isotopes and the hazards of radioactive material' },
              { id: 'phys-atomic-14', title: 'State that background radiation comes from natural and man-made sources and can depend on occupation or location' },
              { id: 'phys-atomic-15', title: 'Describe and evaluate the uses of nuclear radiation in exploring internal organs and controlling or destroying unwanted tissue' },
              { id: 'phys-atomic-16', title: 'Describe nuclear fission and how a chain reaction may occur' },
              { id: 'phys-atomic-17', title: 'Describe nuclear fusion' },
            ],
          },
        ],
      },
    ],
  },
  {
    subjectId: 'history',
    label: 'History',
    shortLabel: 'Hist',
    examBoard: 'Edexcel',
    spec: 'GCSE History (9-1) 1HI0',
    papers: [
      {
        id: 'history-p1',
        title: 'Paper 1: Medicine in Britain + The British sector of the Western Front',
        minutes: 75,
        topics: [
          {
            id: 'hist-p1-medieval',
            title: 'Medieval Medicine, 1200–1500',
            subtopics: [
              { id: 'hist-med-01', title: 'Causes and diagnosis' },
              { id: 'hist-med-02', title: 'Treatments and prevention' },
              { id: 'hist-med-03', title: 'The Black Death, 1348–49' },
              { id: 'hist-med-04', title: 'Renaissance Medicine, 1500–1700 (overview)', tag: 'Overview' },
            ],
          },
          {
            id: 'hist-p1-renaissance',
            title: 'Renaissance Medicine, 1500–1700',
            subtopics: [
              { id: 'hist-ren-01', title: 'Causes and diagnosis' },
              { id: 'hist-ren-02', title: 'Treatments and prevention' },
              { id: 'hist-ren-03', title: 'Role of individuals: Harvey, Vesalius and others' },
              { id: 'hist-ren-04', title: 'The Great Plague, 1665' },
            ],
          },
          {
            id: 'hist-p1-industrial',
            title: 'Industrial Medicine, 1700–1900',
            subtopics: [
              { id: 'hist-ind-01', title: 'Causes and diagnosis' },
              { id: 'hist-ind-02', title: 'Treatments and prevention' },
              { id: 'hist-ind-03', title: 'Jenner and vaccinations' },
              { id: 'hist-ind-04', title: 'The Cholera Epidemic, 1854' },
            ],
          },
          {
            id: 'hist-p1-modern',
            title: 'Modern Medicine, 1900–present',
            subtopics: [
              { id: 'hist-mod-01', title: 'Causes and diagnosis' },
              { id: 'hist-mod-02', title: 'Treatments and prevention' },
              { id: 'hist-mod-03', title: 'Fleming and penicillin' },
              { id: 'hist-mod-04', title: 'Lung cancer' },
            ],
          },
          {
            id: 'hist-p1-western-front',
            title: 'The Western Front in WWI',
            subtopics: [
              { id: 'hist-wf-01', title: 'Context of WWI: trenches and battles' },
              { id: 'hist-wf-02', title: 'Difficulties of the Western Front' },
              { id: 'hist-wf-03', title: 'Care and treatments' },
            ],
          },
          {
            id: 'hist-p1-exam',
            title: 'Exam Questions: Medicine',
            subtopics: [
              { id: 'hist-p1-exam-01', title: 'Describe two features of…', tag: 'Exam skill' },
              { id: 'hist-p1-exam-02', title: 'How useful are Sources A and B for an enquiry into…?', tag: 'Exam skill' },
              { id: 'hist-p1-exam-03', title: 'Follow up an enquiry on…', tag: 'Exam skill' },
              { id: 'hist-p1-exam-04', title: 'Explain one way… is similar to / different from…', tag: 'Exam skill' },
              { id: 'hist-p1-exam-05', title: 'Explain why…', tag: 'Exam skill' },
              { id: 'hist-p1-exam-06', title: 'Statement — how far do you agree?', tag: 'Exam skill' },
            ],
          },
        ],
      },
      {
        id: 'history-p2',
        title: 'Paper 2: Superpower relations (Cold War) + Henry VIII and his ministers',
        minutes: 105,
        topics: [
          {
            id: 'hist-p2-origins',
            title: 'Origins of the Cold War, 1941–1956',
            subtopics: [
              { id: 'hist-cw-orig-01', title: 'Grand Alliance' },
              { id: 'hist-cw-orig-02', title: 'Increased tensions: Churchill and the telegrams' },
              { id: 'hist-cw-orig-03', title: 'Truman Doctrine and Marshall Plan' },
              { id: 'hist-cw-orig-04', title: 'Berlin Crisis' },
              { id: 'hist-cw-orig-05', title: 'Arms Race and military alliances' },
              { id: 'hist-cw-orig-06', title: 'Hungarian Uprising' },
            ],
          },
          {
            id: 'hist-p2-crises',
            title: 'Key Crises of the Cold War (1958–1991)',
            subtopics: [
              { id: 'hist-cw-crises-01', title: 'Berlin Refugee Crisis' },
              { id: 'hist-cw-crises-02', title: 'Cuban Revolution and Bay of Pigs' },
              { id: 'hist-cw-crises-03', title: 'Cuban Missiles Crisis' },
              { id: 'hist-cw-crises-04', title: 'Czechoslovakia' },
              { id: 'hist-cw-crises-05', title: 'Détente and SALT 1' },
              { id: 'hist-cw-crises-06', title: 'Soviet invasion of Afghanistan' },
              { id: 'hist-cw-crises-07', title: "Reagan's policies" },
              { id: 'hist-cw-crises-08', title: "Gorbachev's New Thinking" },
              { id: 'hist-cw-crises-09', title: 'Collapse of USSR control of Europe' },
            ],
          },
          {
            id: 'hist-p2-cw-exam',
            title: 'Exam Questions: Cold War',
            subtopics: [
              { id: 'hist-p2-cw-exam-01', title: 'Explain two consequences of…', tag: 'Exam skill' },
              { id: 'hist-p2-cw-exam-02', title: 'Write a narrative account analysing…', tag: 'Exam skill' },
              { id: 'hist-p2-cw-exam-03', title: 'Explain the importance of… (×2)', tag: 'Exam skill' },
            ],
          },
          {
            id: 'hist-p2-wolsey',
            title: 'Henry VIII and Wolsey, 1509–1529',
            subtopics: [
              { id: 'hist-h8-wolsey-01', title: 'Henry VIII in 1509' },
              { id: 'hist-h8-wolsey-02', title: 'Rise of Wolsey' },
              { id: 'hist-h8-wolsey-03', title: "Wolsey's policies" },
              { id: 'hist-h8-wolsey-04', title: "Wolsey's foreign policy" },
              { id: 'hist-h8-wolsey-05', title: "The Annulment and Wolsey's downfall" },
            ],
          },
          {
            id: 'hist-p2-cromwell',
            title: 'Henry VIII and Cromwell, 1529–1540',
            subtopics: [
              { id: 'hist-h8-cromwell-01', title: "Cromwell's rise" },
              { id: 'hist-h8-cromwell-02', title: 'Fall of Anne Boleyn, 1536' },
              { id: 'hist-h8-cromwell-03', title: 'Jane Seymour' },
              { id: 'hist-h8-cromwell-04', title: 'Reforms to government' },
              { id: 'hist-h8-cromwell-05', title: "Cromwell's downfall, 1540" },
            ],
          },
          {
            id: 'hist-p2-reformation',
            title: 'The Reformation, 1534–1540',
            subtopics: [
              { id: 'hist-ref-01', title: 'Break with Rome' },
              { id: 'hist-ref-02', title: 'Opposition' },
              { id: 'hist-ref-03', title: 'Impact of reforms' },
              { id: 'hist-ref-04', title: 'Dissolution of the Monasteries, 1536–40' },
              { id: 'hist-ref-05', title: 'Pilgrimage of Grace, 1536' },
            ],
          },
          {
            id: 'hist-p2-h8-exam',
            title: 'Exam Questions: Henry VIII',
            subtopics: [
              { id: 'hist-p2-h8-exam-01', title: 'Describe two features of…', tag: 'Exam skill' },
              { id: 'hist-p2-h8-exam-02', title: 'Explain why…', tag: 'Exam skill' },
              { id: 'hist-p2-h8-exam-03', title: 'Statement — how far do you agree?', tag: 'Exam skill' },
            ],
          },
        ],
      },
      {
        id: 'history-p3',
        title: 'Paper 3: Weimar and Nazi Germany, 1918–1939',
        minutes: 80,
        topics: [
          {
            id: 'hist-p3-weimar',
            title: 'Weimar Republic, 1918–1928',
            subtopics: [
              { id: 'hist-weimar-01', title: 'Impact of WWI and Versailles' },
              { id: 'hist-weimar-02', title: 'Creation of the Republic, 1919' },
              { id: 'hist-weimar-03', title: 'Political challenges, 1919–20' },
              { id: 'hist-weimar-04', title: 'Economic challenges, 1923' },
              { id: 'hist-weimar-05', title: "Republic's recovery, 1924–28" },
              { id: 'hist-weimar-06', title: 'Changes in society, 1924–28' },
            ],
          },
          {
            id: 'hist-p3-rise',
            title: 'Rise of the Nazis, 1919–1933',
            subtopics: [
              { id: 'hist-rise-01', title: 'Early Nazi Party, 1919–1923' },
              { id: 'hist-rise-02', title: 'The Munich Putsch, 1923' },
              { id: 'hist-rise-03', title: 'The Lean Years, 1924–28' },
              { id: 'hist-rise-04', title: 'Growth in support, 1929' },
              { id: 'hist-rise-05', title: 'Rise to Chancellor, 1932–33' },
            ],
          },
          {
            id: 'hist-p3-control',
            title: 'Nazi Control and Dictatorship, 1933–1939',
            subtopics: [
              { id: 'hist-control-01', title: 'Creation of the dictatorship, 1933–34' },
              { id: 'hist-control-02', title: 'Police State' },
              { id: 'hist-control-03', title: 'Propaganda and censorship' },
              { id: 'hist-control-04', title: 'Opposition and resistance' },
            ],
          },
          {
            id: 'hist-p3-life',
            title: 'Life in Nazi Germany, 1933–1939',
            subtopics: [
              { id: 'hist-life-01', title: 'Women and the family' },
              { id: 'hist-life-02', title: 'Policies for children' },
              { id: 'hist-life-03', title: 'Employment and living standards' },
              { id: 'hist-life-04', title: 'Persecution of minorities' },
            ],
          },
          {
            id: 'hist-p3-exam',
            title: 'Exam Questions: Weimar and Nazi Germany',
            subtopics: [
              { id: 'hist-p3-exam-01', title: 'Give two inferences from Source A…', tag: 'Exam skill' },
              { id: 'hist-p3-exam-02', title: 'Explain why…', tag: 'Exam skill' },
              { id: 'hist-p3-exam-03', title: 'How useful are Sources B and C…?', tag: 'Exam skill' },
              { id: 'hist-p3-exam-04', title: 'Interpretations: what is the difference between them?', tag: 'Exam skill' },
              { id: 'hist-p3-exam-05', title: 'Interpretations: why do they differ?', tag: 'Exam skill' },
              { id: 'hist-p3-exam-06', title: 'Interpretations: how far do you agree?', tag: 'Exam skill' },
            ],
          },
        ],
      },
    ],
  },
];

/** Merge extra papers into a subject that already exists (e.g. Chemistry Paper 2), or add a new subject. */
function mergeRagSubjects(base: RagSubjectSeed[], more: RagSubjectSeed[]): RagSubjectSeed[] {
  const out = base.map((s) => ({ ...s, papers: [...s.papers] }));
  for (const extra of more) {
    const existing = out.find((s) => s.subjectId === extra.subjectId);
    if (existing) existing.papers.push(...extra.papers);
    else out.push(extra);
  }
  return out;
}

/** All RAG sheets: the core and timetable subjects first, then every option subject. */
export const RAG_SUBJECTS: RagSubjectSeed[] = mergeRagSubjects(
  mergeRagSubjects(RAG_SUBJECTS_BASE, RAG_SUBJECTS_MORE),
  OPTION_CONTENT.ragSubjects,
);

/** Find one RAG subject seed by its subject id. */
export function findRagSubject(subjectId: string): RagSubjectSeed | undefined {
  return RAG_SUBJECTS.find((s) => s.subjectId === subjectId);
}

/** Count the checkable rows in a subject seed. */
export function countRagRows(subject: RagSubjectSeed): number {
  return subject.papers.reduce((sum, paper) => sum + paper.topics.reduce((n, topic) => n + topic.subtopics.length, 0), 0);
}
