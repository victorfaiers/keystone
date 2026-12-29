// Full-page sheet designs for the 28 AQA GCSE science knowledge organisers
// (Chemistry 8462, Biology 8461 and Physics 8463). Each sheet re-organises the
// facts already in the organiser into titled panels, a glossary, a diagram,
// examiner phrases and common mistakes. Checked against the AQA specifications
// and BBC Bitesize (December 2026).

import type { KoSheet } from './schema';

const CHEM = [
  { label: 'AQA GCSE Chemistry 8462 specification', url: 'https://www.aqa.org.uk/subjects/chemistry/gcse/chemistry-8462/specification', note: 'Official content, required practicals and equations.' },
  { label: 'BBC Bitesize: AQA GCSE Chemistry', url: 'https://www.bbc.co.uk/bitesize/examspecs/z8xtmnb', note: 'Topic guides, quizzes and practical videos.' },
];

const BIO = [
  { label: 'AQA GCSE Biology 8461 specification', url: 'https://www.aqa.org.uk/subjects/biology/gcse/biology-8461/specification', note: 'Official content, required practicals and key ideas.' },
  { label: 'BBC Bitesize: AQA GCSE Biology', url: 'https://www.bbc.co.uk/bitesize/examspecs/zpgcbk7', note: 'Topic guides, quizzes and required practical videos.' },
];

const PHYS = [
  { label: 'AQA GCSE Physics 8463 specification', url: 'https://www.aqa.org.uk/subjects/science/gcse/physics-8463/specification', note: 'Official content, required practicals and equation sheet.' },
  { label: 'BBC Bitesize: AQA GCSE Physics', url: 'https://www.bbc.co.uk/bitesize/examspecs/zsc9rdm', note: 'Topic guides, quizzes and practical videos.' },
];

const BBC_COMBINED = { label: 'BBC Bitesize: AQA Combined Science (Trilogy)', url: 'https://www.bbc.co.uk/bitesize/examspecs/z8r997h', note: 'Shared topics, practical skills and exam technique videos.' };

export const KO_SHEETS_SCIENCE: Record<string, KoSheet> = {
  // =====================================================================
  // Chemistry Paper 1 (AQA 8462)
  // =====================================================================
  'ko-chem-4-1': {
    overview: 'Everything is made of atoms. Their electron shells explain how elements are arranged in the Periodic Table and why groups react in patterns.',
    bigQuestion: 'How does the structure of an atom explain the layout of the Periodic Table and the trends in Groups 1, 7 and 0?',
    sections: [
      {
        heading: 'Inside the atom',
        icon: 'atom',
        bullets: [
          'Atoms are the smallest part of an element that can exist. Elements contain one type of atom, compounds contain atoms of different elements chemically joined and mixtures contain substances that are not chemically joined.',
          'Protons have charge +1 and mass 1; neutrons have charge 0 and mass 1; electrons have charge −1 and negligible mass (about 1/1836).',
          'Atomic number = number of protons. Mass number = protons + neutrons, so neutrons = mass number − atomic number. In a neutral atom, electrons = protons.',
          'Isotopes are atoms of the same element with the same number of protons but different numbers of neutrons. Relative atomic mass (Ar) is the weighted mean mass of an atom compared with 1/12 of the mass of a carbon-12 atom.',
          'Electrons fill shells (energy levels): the first 20 elements fill as 2, 8, 8, 2. The group number equals the number of outer-shell electrons; the period number equals the number of shells.',
        ],
      },
      {
        heading: 'Writing and separating substances',
        icon: 'layers',
        bullets: [
          'Chemical equations must be balanced because atoms are conserved. State symbols are (s) solid, (l) liquid, (g) gas and (aq) dissolved in water.',
          'Filtration removes an insoluble solid; crystallisation or evaporation removes a soluble solid from a solution.',
          'Simple distillation separates a liquid from a solution (for example pure water from salty water); fractional distillation separates liquids with different boiling points.',
          'Chromatography separates soluble substances such as inks and dyes by how far they travel up the paper.',
        ],
      },
      {
        heading: 'Groups and trends',
        icon: 'chart-column',
        bullets: [
          'The Periodic Table is arranged in order of atomic (proton) number. Metals are on the left and centre; non-metals are on the right.',
          'Group 1 (alkali metals) are soft, have low density and react vigorously with water to form a metal hydroxide + hydrogen. Reactivity increases down the group because the outer electron is further from the nucleus and is lost more easily.',
          'Group 7 (halogens) reactivity decreases down the group. A more reactive halogen displaces a less reactive one from a solution of its salt, for example chlorine + potassium bromide → potassium chloride + bromine.',
          'Group 0 (noble gases) have full outer shells, so they are very unreactive. Their boiling points increase down the group as the atoms get larger.',
          'Transition metals (Triple) are harder, denser and have higher melting points than Group 1 metals. They are less reactive, often form coloured compounds, act as catalysts and can form ions with different charges.',
        ],
      },
      {
        heading: 'How the atomic model and the table developed',
        icon: 'clock',
        bullets: [
          'Dalton described atoms as solid spheres. Thomson proposed the plum pudding model.',
          'Rutherford\'s alpha-particle scattering experiment (1911) showed that most alpha particles passed straight through but a few were deflected back: the atom has a small, dense, positive nucleus and is mostly empty space.',
          'Bohr placed electrons in shells (energy levels). Chadwick discovered the neutron in 1932.',
          'Mendeleev left gaps for undiscovered elements and predicted their properties. The modern table orders elements by atomic number, not by atomic mass.',
        ],
      },
    ],
    terms: [
      { term: 'Atom', meaning: 'The smallest part of an element that can exist.' },
      { term: 'Element', meaning: 'A substance made of one type of atom only.' },
      { term: 'Compound', meaning: 'Atoms of two or more elements chemically combined in fixed proportions.' },
      { term: 'Mixture', meaning: 'Substances that are not chemically combined and can be separated by physical methods.' },
      { term: 'Isotope', meaning: 'Atoms of the same element with the same number of protons but different numbers of neutrons.' },
      { term: 'Relative atomic mass (Ar)', meaning: 'The weighted mean mass of an atom relative to 1/12 of the mass of a carbon-12 atom.' },
      { term: 'Electronic structure', meaning: 'The arrangement of electrons in shells around the nucleus.' },
      { term: 'Displacement', meaning: 'A reaction in which a more reactive element takes the place of a less reactive element in a compound.' },
    ],
    diagram: {
      kind: 'layers',
      title: 'Electrons fill the shells in order',
      note: 'For the first 20 elements the pattern is 2, 8, 8, 2. Calcium (20 electrons) is written 2,8,8,2.',
      layers: [
        { label: '1st shell', note: 'Holds up to 2 electrons' },
        { label: '2nd shell', note: 'Holds up to 8 electrons' },
        { label: '3rd shell', note: 'Holds up to 8 electrons before the 4th shell fills' },
        { label: '4th shell', note: 'Holds up to 2 electrons for the first 20 elements' },
      ],
    },
    phrases: [
      'Reactivity increases down Group 1 because the outer electron is further from the nucleus, so there is less attraction and it is lost more easily.',
      'Group 7 reactivity decreases down the group because the outer shell is further from the nucleus and a shared electron is attracted less strongly.',
      'The modern Periodic Table is arranged in order of atomic (proton) number, which explains why tellurium and iodine appear in that order.',
      'Chromatography separates soluble substances because they are carried different distances by the solvent.',
    ],
    mistakes: [
      'Saying Group 7 reactivity increases down the group — it decreases.',
      'Mixing up mass number and atomic number: neutrons = mass number − atomic number.',
      'Describing a mixture as a compound. Mixtures are not chemically joined.',
      'Giving the number of electrons in a neutral atom as the mass number instead of the atomic number.',
    ],
    sources: CHEM,
  },

  'ko-chem-4-2': {
    overview: 'Bonds hold particles together in three main ways. The structure that forms explains melting points, conductivity, hardness and why alloys are stronger than pure metals.',
    bigQuestion: 'How does the type of bonding and the structure of a substance explain its properties?',
    sections: [
      {
        heading: 'Ionic bonding',
        icon: 'link-2',
        bullets: [
          'Metal atoms lose electrons to form positive ions and non-metal atoms gain electrons to form negative ions.',
          'Strong electrostatic forces of attraction hold oppositely charged ions in a giant ionic lattice.',
          'Dot-and-cross diagrams show outer-shell electrons. Each ion has a full outer shell and a charge in square brackets, for example [Na]⁺ [Cl]⁻.',
          'Ionic compounds have high melting points, dissolve in water and conduct electricity only when molten or dissolved, because the ions are free to move.',
        ],
      },
      {
        heading: 'Covalent bonding and giant structures',
        icon: 'box',
        bullets: [
          'Covalent bonds form when non-metal atoms share pairs of electrons. Small molecules (H₂, Cl₂, O₂, N₂, HCl, H₂O, NH₃, CH₄) have weak intermolecular forces.',
          'Small molecules have low melting and boiling points because only the weak intermolecular forces are overcome when they melt or boil, not the covalent bonds.',
          'Diamond: each carbon atom is covalently bonded to four others in a rigid tetrahedral lattice → very hard, high melting point and does not conduct electricity.',
          'Graphite: each carbon atom is bonded to three others in hexagonal layers. Weak forces between layers let them slide (soft and slippery); delocalised electrons between the layers conduct electricity.',
          'Graphene is a single layer of graphite: strong, light and conducts electricity. Fullerenes are hollow carbon molecules such as C60 and nanotubes, with a very large surface area to volume ratio.',
        ],
      },
      {
        heading: 'Metallic bonding and alloys',
        icon: 'layers',
        bullets: [
          'Metals are positive ions in a regular close-packed lattice surrounded by delocalised electrons that are free to move.',
          'Delocalised electrons carry charge and energy, so metals conduct electricity and heat well.',
          'Alloys are mixtures of a metal with other elements. Different-sized atoms disrupt the regular layers, so the layers cannot slide as easily, making alloys harder than pure metals.',
          'Polymers are solids with weak intermolecular forces between the long chains.',
        ],
      },
      {
        heading: 'States, changes of state and nanoparticles',
        icon: 'workflow',
        bullets: [
          'Solids have a regular lattice with particles vibrating in fixed positions. Liquids have randomly arranged particles that can slide. Gases have particles far apart moving quickly in all directions.',
          'When a substance melts or boils, name the force that is overcome: weak intermolecular forces for small molecules, strong electrostatic attractions for ionic compounds, or (in giant covalent structures) many strong covalent bonds.',
          'Nanoparticles (Triple) are 1–100 nm across and have a very high surface area to volume ratio, so a small amount is very effective. Uses include catalysts, sunscreens, cosmetics, deodorants and wound dressings. Risks depend on the substance and need evaluation.',
        ],
      },
    ],
    terms: [
      { term: 'Ionic bond', meaning: 'The strong electrostatic attraction between oppositely charged ions.' },
      { term: 'Covalent bond', meaning: 'A shared pair of electrons between two non-metal atoms.' },
      { term: 'Metallic bond', meaning: 'The attraction between positive metal ions and delocalised electrons in a regular lattice.' },
      { term: 'Delocalised electrons', meaning: 'Outer electrons in a metal that are free to move through the structure.' },
      { term: 'Intermolecular forces', meaning: 'Weak forces of attraction between separate molecules.' },
      { term: 'Giant covalent structure', meaning: 'A structure in which millions of atoms are joined by strong covalent bonds, such as diamond or silicon dioxide.' },
      { term: 'Alloy', meaning: 'A mixture of a metal with other elements that is harder than the pure metal.' },
      { term: 'Nanoparticle', meaning: 'A particle 1–100 nm across with a very high surface area to volume ratio.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Ionic compounds vs small molecules',
      note: 'Link the structure to the property every time.',
      leftLabel: 'Ionic compounds',
      left: ['Giant ionic lattice of oppositely charged ions', 'Strong electrostatic attractions → high melting point', 'Conduct only when molten or dissolved: ions are free to move', 'Many dissolve in water'],
      rightLabel: 'Small covalent molecules',
      right: ['Separate small molecules, for example H₂O and CO₂', 'Weak intermolecular forces → low melting and boiling points', 'Do not conduct electricity: no free charge carriers', 'Covalent bonds inside each molecule stay intact when it boils'],
    },
    phrases: [
      'Diamond is very hard because each carbon atom forms four strong covalent bonds in a rigid giant covalent lattice.',
      'Graphite conducts electricity because it has delocalised electrons between the layers of hexagonal rings.',
      'An alloy is harder than a pure metal because atoms of different sizes disrupt the regular layers, so the layers cannot slide over each other.',
      'The melting point is low because only the weak intermolecular forces between the molecules are overcome, not the strong covalent bonds.',
      'Ionic compounds conduct electricity when molten because the ions are free to move and carry charge.',
    ],
    mistakes: [
      'Saying ionic compounds conduct when solid — they only conduct when molten or dissolved.',
      'Saying covalent bonds break when a small molecular substance melts. Only the weak intermolecular forces are overcome.',
      'Forgetting that graphite has delocalised electrons between its layers.',
      'Saying alloys contain different-sized ions in a lattice — the layers of the metals are disrupted by different-sized atoms.',
    ],
    sources: CHEM,
  },

  'ko-chem-4-3': {
    overview: 'Quantitative chemistry turns balanced equations into numbers: masses, moles, concentrations, yields and gas volumes.',
    bigQuestion: 'How do you calculate the mass, yield or concentration of a substance from a balanced equation?',
    sections: [
      {
        heading: 'Mass, Mr and balanced equations',
        icon: 'scale',
        bullets: [
          'Mass is conserved in a chemical reaction in a closed system: the total mass of products equals the total mass of reactants.',
          'Balanced equations show the same number of atoms of each element on both sides.',
          'Relative formula mass (Mr) is the sum of the relative atomic masses of all the atoms in the formula. Mr of H₂O = (2 × 1) + 16 = 18.',
        ],
      },
      {
        heading: 'Moles and reacting masses (Higher)',
        icon: 'target',
        bullets: [
          'One mole of any substance contains 6.02 × 10²³ particles (Avogadro\'s constant). Moles = mass ÷ Mr.',
          'Use the balanced equation\'s ratio to calculate the mass of a reactant or product. Always show each step with units.',
          'The limiting reactant is the reactant that is used up first and so limits the amount of product. To find it, calculate the moles of each reactant and compare them with the ratio in the equation.',
        ],
      },
      {
        heading: 'Concentration, yield and atom economy',
        icon: 'chart-column',
        bullets: [
          'Concentration in g/dm³ = mass of solute (g) ÷ volume of solution (dm³). 1 dm³ = 1000 cm³, so divide cm³ by 1000 first.',
          'Triple: percentage yield = (mass of product actually made ÷ maximum theoretical mass of product) × 100. Yields are below 100% because reactions may be incomplete, side reactions may happen, or product is lost during separation.',
          'Triple: atom economy = (relative formula mass of desired product ÷ total relative formula mass of all reactants) × 100. A reaction that makes only the desired product has 100% atom economy.',
          'Triple & Higher: concentration in mol/dm³ = moles ÷ volume (dm³), and moles = concentration × volume. Use the mole ratio from the balanced equation to find the unknown value.',
          'Triple & Higher: one mole of any gas occupies 24 dm³ (24,000 cm³) at room temperature and pressure. Volume of gas = moles × 24 dm³.',
        ],
      },
      {
        heading: 'Titration (Triple required practical 2)',
        icon: 'flask-conical',
        bullets: [
          'Titrate an alkali with an acid using a pipette (accurate volume of alkali), a burette (acid) and phenolphthalein indicator.',
          'Repeat until you get concordant titres (within 0.10 cm³) and use the mean of the concordant results.',
          'Use the mean titre to find the moles of acid, then use the equation ratio to find the moles of alkali, then its concentration.',
          'Other required practicals: make a pure dry salt from an insoluble base (RP1) and electrolysis of aqueous solutions (RP3). RP2 is the titration above.',
        ],
      },
    ],
    terms: [
      { term: 'Relative formula mass (Mr)', meaning: 'The sum of the relative atomic masses of all the atoms in a formula.' },
      { term: 'Mole', meaning: 'The amount of substance that contains 6.02 × 10²³ particles.' },
      { term: 'Avogadro constant', meaning: '6.02 × 10²³, the number of particles in one mole.' },
      { term: 'Limiting reactant', meaning: 'The reactant that is used up first and limits the amount of product formed.' },
      { term: 'Concentration', meaning: 'The amount of solute in a given volume of solution, in g/dm³ or mol/dm³.' },
      { term: 'Percentage yield', meaning: 'Actual mass of product ÷ maximum theoretical mass × 100.' },
      { term: 'Atom economy', meaning: 'Mr of desired product ÷ total Mr of all reactants × 100.' },
      { term: 'Molar gas volume', meaning: '24 dm³ per mole of any gas at room temperature and pressure.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'The calculation journey',
      note: 'Write every step down: method marks are easier to earn than the final answer.',
      steps: [
        { label: 'Balance the equation', note: 'Work out the mole ratio' },
        { label: 'Find Mr', note: 'Add relative atomic masses' },
        { label: 'Moles = mass ÷ Mr', note: 'For the substance you know' },
        { label: 'Use the ratio', note: 'Moles of the substance you need' },
        { label: 'Mass = moles × Mr', note: 'Give the answer with units and sensible significant figures' },
      ],
    },
    phrases: [
      'The actual yield is less than the theoretical yield because the reaction may be incomplete or some product is lost during separation.',
      'The atom economy is 100% because there is only one product, so all the reactant atoms end up in the desired product.',
      'The limiting reactant is the one that is used up first; the other reactant is in excess.',
      'Moles of gas = volume ÷ 24 dm³ at room temperature and pressure.',
    ],
    mistakes: [
      'Forgetting to convert cm³ to dm³ (divide by 1000) before calculating concentration.',
      'Using the ratio the wrong way round in the balanced equation.',
      'Writing final answers without units or leaving too many decimal places.',
      'Confusing percentage yield with atom economy: yield is about mass made; atom economy is about how much of the reactants end up in the desired product.',
    ],
    sources: CHEM,
  },

  'ko-chem-4-4': {
    overview: 'Reactions of acids, metals and ions follow clear patterns. Electrolysis uses electricity to split ionic compounds and is the only way to extract very reactive metals.',
    bigQuestion: 'How do we predict the products of reactions of acids and metals, and of electrolysis?',
    sections: [
      {
        heading: 'Oxidation, reduction and the reactivity series',
        icon: 'repeat',
        bullets: [
          'Oxidation is the loss of oxygen; reduction is the gain of oxygen. Higher: OIL RIG — Oxidation Is Loss of electrons, Reduction Is Gain of electrons.',
          'Reactivity series (most reactive first): potassium, sodium, calcium, magnesium, aluminium, carbon, zinc, iron, hydrogen, copper, silver, gold.',
          'A more reactive metal displaces a less reactive metal from a solution of its salt.',
          'Metals below carbon in the series (for example iron, zinc and copper) are extracted from their oxides by reduction with carbon. Metals above carbon (for example aluminium) must be extracted by electrolysis.',
        ],
      },
      {
        heading: 'Acids, bases and salts',
        icon: 'flask-conical',
        bullets: [
          'Acids react with metals to give a metal salt + hydrogen; with metal oxides and hydroxides (bases and alkalis) to give a salt + water (neutralisation); and with metal carbonates to give a salt + water + carbon dioxide.',
          'Acids produce H⁺ ions in water; alkalis produce OH⁻ ions. Salt names come from the metal and the acid: hydrochloric acid → chloride, sulfuric acid → sulfate, nitric acid → nitrate.',
          'The pH scale runs from 0 to 14: below 7 is acidic, 7 is neutral, above 7 is alkaline. Universal indicator and litmus show the pH; phenolphthalein and methyl orange are used in titrations.',
          'Higher: strong acids (hydrochloric, sulfuric and nitric acids) ionise completely in water; weak acids (ethanoic acid) ionise only partly. "Dilute" means little acid per volume of water; "concentrated" means a lot. Strong is not the same as concentrated.',
          'Required Practical 1 (making a pure, dry salt): warm the acid, add excess insoluble base (for example copper oxide) until it stops reacting, filter off the excess, heat the filtrate to concentrate it, leave to crystallise, then pat dry between filter papers.',
        ],
      },
      {
        heading: 'Electrolysis',
        icon: 'zap',
        bullets: [
          'Electrolysis splits an ionic compound using electricity. In molten compounds, the metal forms at the cathode (negative electrode) and the non-metal at the anode (positive electrode).',
          'In aqueous solutions: hydrogen forms at the cathode if the metal is more reactive than hydrogen; oxygen forms at the anode unless a halogen is present, in which case the halogen forms.',
          'Oxidation happens at the anode (anions lose electrons) and reduction happens at the cathode (cations gain electrons). Higher: half equations, for example cathode 2H⁺ + 2e⁻ → H₂ and anode 2Cl⁻ → Cl₂ + 2e⁻.',
          'Required Practical 3: electrolysis of aqueous solutions. Sodium chloride solution gives chlorine at the anode and hydrogen at the cathode; copper sulfate with copper electrodes changes the electrodes, not the solution.',
        ],
      },
    ],
    terms: [
      { term: 'Oxidation', meaning: 'The loss of oxygen, or the loss of electrons (OIL RIG).' },
      { term: 'Reduction', meaning: 'The gain of oxygen, or the gain of electrons (OIL RIG).' },
      { term: 'Reactivity series', meaning: 'A list of metals in order of how readily they react, used to predict displacement and extraction.' },
      { term: 'Neutralisation', meaning: 'The reaction of an acid with a base or alkali to form a salt and water.' },
      { term: 'Strong acid', meaning: 'An acid that ionises completely in water, such as hydrochloric acid.' },
      { term: 'Weak acid', meaning: 'An acid that ionises only partly in water, such as ethanoic acid.' },
      { term: 'Electrolysis', meaning: 'The decomposition of an ionic compound using electricity, when molten or in aqueous solution.' },
      { term: 'Half equation', meaning: 'An equation that shows the electrons lost or gained at one electrode.' },
    ],
    diagram: {
      kind: 'layers',
      title: 'The reactivity series decides how a metal is extracted',
      note: 'Most reactive at the top. Metals above carbon must be extracted by electrolysis; metals below carbon can be reduced with carbon.',
      layers: [
        { label: 'Potassium, sodium, calcium', note: 'Most reactive — extracted by electrolysis' },
        { label: 'Magnesium, aluminium', note: 'Extracted by electrolysis' },
        { label: 'Carbon', note: 'A non-metal used as the reducing agent' },
        { label: 'Zinc, iron, copper', note: 'Extracted by reduction with carbon' },
        { label: 'Hydrogen, silver, gold', note: 'Least reactive — silver and gold are found native' },
      ],
    },
    phrases: [
      'Magnesium displaces copper from copper sulfate solution because magnesium is more reactive than copper.',
      'Hydrogen forms at the cathode because the metal in the solution is more reactive than hydrogen.',
      'Oxygen forms at the anode because no halogen is present, and hydroxide ions are discharged.',
      'The solution turns cloudy or a solid appears because an insoluble salt has formed in a precipitation reaction.',
    ],
    mistakes: [
      'Saying a strong acid is the same as a concentrated acid. Strength is how fully it ionises; concentration is how much acid is in a given volume.',
      'Swapping the electrodes: oxidation always happens at the anode and reduction at the cathode.',
      'Forgetting state symbols or charges in half equations.',
      'Saying oxygen forms at the anode when a halogen is present in an aqueous solution.',
    ],
    sources: CHEM,
  },

  'ko-chem-4-5': {
    overview: 'Every reaction either releases energy to the surroundings (exothermic) or takes energy in (endothermic). Bond energies let you calculate the exact energy change.',
    bigQuestion: 'How can we explain and calculate the energy changes in chemical reactions?',
    sections: [
      {
        heading: 'Exothermic and endothermic reactions',
        icon: 'zap',
        bullets: [
          'Exothermic reactions release energy to the surroundings, so the temperature rises. Examples: combustion, neutralisation, oxidation and respiration. The temperature change is negative.',
          'Endothermic reactions absorb energy from the surroundings, so the temperature falls. Examples: thermal decomposition (heating calcium carbonate) and citric acid + sodium hydrogencarbonate.',
          'Reaction profiles show the energy of reactants and products. The activation energy is the minimum energy particles need to react: the height from the reactants to the peak.',
          'In exothermic profiles the products are lower in energy than the reactants; in endothermic profiles they are higher.',
        ],
      },
      {
        heading: 'Bond energies (Higher)',
        icon: 'brackets',
        bullets: [
          'Energy is absorbed to break bonds and released when new bonds form.',
          'ΔH = energy needed to break bonds − energy released in making bonds.',
          'A negative ΔH means exothermic; a positive ΔH means endothermic.',
          'Always show the calculation: bonds broken − bonds made, then state whether the reaction is exothermic or endothermic and why.',
        ],
      },
      {
        heading: 'Required Practical 10: temperature changes',
        icon: 'clipboard-check',
        bullets: [
          'Use a polystyrene cup to reduce heat loss, stir, measure the initial temperature, add the reactant, then measure the final temperature.',
          'Repeat and calculate a mean; keep the volume and concentration of reactants and the starting temperature the same.',
          'Plot a graph and identify anomalies. The biggest temperature change is not always the most exothermic reaction if different amounts were used.',
        ],
      },
      {
        heading: 'Cells, batteries and fuel cells (Triple)',
        icon: 'zap',
        bullets: [
          'Electrochemical cells contain two different metal electrodes in an electrolyte and produce a voltage. The greater the difference in reactivity of the electrodes, the higher the voltage. Electrolyte choice also affects the voltage.',
          'Batteries are two or more cells joined in series. Non-rechargeable cells are irreversible; rechargeable cells are reversible and can be recharged by passing current the other way.',
          'Fuel cells produce electricity from a fuel (for example hydrogen) and oxygen. A hydrogen fuel cell produces only water and heat, so it has no harmful emissions; hydrogen is explosive and difficult to store and transport, and making hydrogen may use fossil fuels.',
        ],
      },
    ],
    terms: [
      { term: 'Exothermic', meaning: 'A reaction that releases energy to the surroundings, so the temperature rises.' },
      { term: 'Endothermic', meaning: 'A reaction that absorbs energy from the surroundings, so the temperature falls.' },
      { term: 'Activation energy', meaning: 'The minimum energy particles need to react.' },
      { term: 'Reaction profile', meaning: 'A graph of energy against progress of reaction.' },
      { term: 'Bond energy', meaning: 'The energy needed to break a bond, or released when it forms.' },
      { term: 'Electrochemical cell', meaning: 'Two different electrodes in an electrolyte that produce a voltage.' },
      { term: 'Fuel cell', meaning: 'A cell that produces electricity from a fuel and oxygen, for example hydrogen and oxygen.' },
    ],
    diagram: {
      kind: 'bars',
      title: 'Bond energy calculation: H₂ + Cl₂ → 2HCl',
      note: 'Bonds broken: H–H (436) + Cl–Cl (243) = 679 kJ/mol. Bonds made: 2 × H–Cl (431) = 862 kJ/mol. ΔH = 679 − 862 = −183 kJ/mol, so the reaction is exothermic.',
      bars: [
        { label: 'Energy to break bonds', value: 679, hint: 'kJ per mole of reaction' },
        { label: 'Energy released making bonds', value: 862, hint: 'kJ per mole of reaction' },
      ],
    },
    phrases: [
      'The reaction is exothermic because more energy is released when new bonds form than is absorbed when old bonds break.',
      'The activation energy is the minimum energy particles need to collide with for a reaction to start.',
      'The temperature of the surroundings falls because the reaction absorbs energy from them.',
      'Electrodes made from metals further apart in the reactivity series give a higher voltage.',
    ],
    mistakes: [
      'Giving ΔH for an exothermic reaction as positive, or for an endothermic reaction as negative.',
      'Saying bonds are "made" when they break, or "broken" when they form.',
      'Forgetting to double bond energies when an equation has a coefficient of 2.',
      'Saying fuel cells produce no waste at all — they produce water and heat.',
    ],
    sources: [...CHEM, BBC_COMBINED],
  },

  // =====================================================================
  // Chemistry Paper 2 (AQA 8462)
  // =====================================================================
  'ko-chem-6': {
    overview: 'Reaction rates depend on how often particles collide with enough energy. Reversible reactions can settle at an equilibrium that shifts when conditions change.',
    bigQuestion: 'What controls the rate of a chemical reaction, and how does a system at equilibrium respond to change?',
    sections: [
      {
        heading: 'Rate and collision theory',
        icon: 'timer',
        bullets: [
          'Rate of reaction = amount of reactant used (or product formed) ÷ time. Units are usually g/s or cm³/s. On a graph, the rate at a given time is the gradient of the tangent to the curve.',
          'Reactions happen when particles collide with at least the activation energy.',
          'A catalyst increases the rate by providing an alternative pathway with a lower activation energy. It is not used up, so it can be reused.',
          'The rate is fastest at the start when the concentration is highest. On a rate graph the curve levels off when the reaction stops, often because a reactant is used up.',
        ],
      },
      {
        heading: 'What changes the rate?',
        icon: 'chart-column',
        bullets: [
          'Higher concentration (or higher pressure for gases): more particles in a given volume, so collisions are more frequent.',
          'Higher temperature: particles move faster, so they collide more often and with more energy.',
          'Larger surface area (smaller particles): more particles are exposed, so collisions are more frequent.',
          'Adding a catalyst: lowers the activation energy, so more collisions are successful.',
          'Required Practical 5: measure the rate by collecting gas in a gas syringe (volume against time) or by timing how long a cross takes to disappear as the solution turns cloudy (sodium thiosulfate + acid).',
        ],
      },
      {
        heading: 'Reversible reactions and equilibrium',
        icon: 'repeat',
        bullets: [
          'In a reversible reaction the products can react to reform the reactants, shown by ⇌. If the forward reaction is exothermic, the reverse reaction is endothermic by the same amount.',
          'At dynamic equilibrium in a closed system, the forward and reverse reactions happen at the same rate, so the concentrations of reactants and products stay constant.',
          'Higher: Le Chatelier\'s principle — if a system at equilibrium is disturbed, the position of equilibrium shifts to oppose the change.',
          'Lower temperature shifts equilibrium towards the exothermic direction; higher pressure shifts it towards the side with fewer gas molecules; adding a reactant shifts it away from that side.',
          'The Haber process uses a compromise: about 450 °C and 200 atm with an iron catalyst, balancing yield, rate and cost.',
        ],
      },
    ],
    terms: [
      { term: 'Rate of reaction', meaning: 'The amount of reactant used or product formed per unit time.' },
      { term: 'Collision theory', meaning: 'Reactions happen when particles collide with at least the activation energy.' },
      { term: 'Activation energy', meaning: 'The minimum energy particles need to react.' },
      { term: 'Catalyst', meaning: 'A substance that speeds up a reaction by lowering the activation energy without being used up.' },
      { term: 'Reversible reaction', meaning: 'A reaction in which the products can react to reform the reactants.' },
      { term: 'Dynamic equilibrium', meaning: 'A state in a closed system where forward and reverse reactions occur at equal rates and concentrations stay constant.' },
      { term: 'Le Chatelier\'s principle', meaning: 'When a system at equilibrium is disturbed, it shifts to oppose the change.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Two ways to measure rate',
      note: 'Both methods give a rate in unit amount per second. Choose the one that matches the product or reactant you can measure.',
      leftLabel: 'Measuring product formed',
      left: ['Gas syringe: record the volume of gas every 10 s', 'Rate = gradient of the volume–time graph', 'The curve is steepest at the start and levels off at the end', 'Useful for metal + acid reactions that give hydrogen'],
      rightLabel: 'Measuring reactant used up',
      right: ['Put the flask on a balance and record the loss in mass', 'Or time how long a cross under the flask disappears (turbidity)', 'Disappearing cross: divide 1 by time taken for an initial rate', 'Useful for sodium thiosulfate + acid'],
    },
    phrases: [
      'The initial rate is highest because the concentration of reactants is greatest, so collisions are most frequent.',
      'The gradient of the tangent at 20 s shows the rate at that moment.',
      'Increasing the temperature increases the rate because particles collide more frequently and with more energy.',
      'Lowering the temperature shifts the equilibrium to the right because the forward reaction is exothermic.',
    ],
    mistakes: [
      'Saying particles "collide more" without saying they collide more frequently or with more energy.',
      'Saying a catalyst increases the yield — it changes the rate only, not the position of equilibrium.',
      'Forgetting that at dynamic equilibrium both reactions still happen.',
      'Giving a rate in the wrong units, for example cm³ without the per second.',
    ],
    sources: CHEM,
  },

  'ko-chem-7': {
    overview: 'Crude oil is a mixture of hydrocarbons. Distillation sorts it into useful fractions, cracking makes smaller more useful molecules, and alkenes build polymers.',
    bigQuestion: 'How do we turn crude oil into useful fuels and materials, and what are the products?',
    sections: [
      {
        heading: 'Crude oil and fractional distillation',
        icon: 'layers',
        bullets: [
          'Crude oil is a finite resource found in rocks. It is a mixture of hydrocarbons: compounds made of hydrogen and carbon only.',
          'Fractional distillation separates crude oil into fractions with different boiling points. The column is hotter at the bottom.',
          'Long-chain fractions (bitumen, fuel oil) have high boiling points and are collected at the bottom. Short-chain fractions (petrol, gases) have low boiling points and leave at the top.',
          'As chains get longer: boiling point increases (stronger intermolecular forces), viscosity increases (thicker, flows less easily) and flammability decreases.',
        ],
      },
      {
        heading: 'Alkanes and cracking',
        icon: 'atom',
        bullets: [
          'Alkanes are saturated hydrocarbons with the general formula CnH2n+2: methane CH₄, ethane C₂H₆, propane C₃H₈, butane C₄H₁₀.',
          'Alkanes burn in plenty of oxygen to give carbon dioxide and water.',
          'Cracking is thermal decomposition: long-chain alkanes are heated to vaporise them and passed over a hot catalyst, or mixed with steam at high temperature.',
          'The products are shorter alkanes (useful fuels) and alkenes (used to make polymers). Always give one shorter alkane and at least one alkene.',
        ],
      },
      {
        heading: 'Alkenes and their reactions (Triple)',
        icon: 'link-2',
        bullets: [
          'Alkenes have the general formula CnH2n and a C=C double bond (ethene C₂H₄, propene C₃H₆). They are unsaturated.',
          'Bromine water turns from orange to colourless with an alkene, but stays orange with an alkane.',
          'Alkenes react by addition: hydrogenation with hydrogen and a catalyst makes an alkane; halogenation adds chlorine or bromine; hydration with steam and a catalyst makes an alcohol.',
          'Alcohols contain the –OH group. Ethanol is made by fermentation of sugars with yeast (30–40 °C, anaerobic) or by hydration of ethene with steam (300 °C, 60 atm, phosphoric acid catalyst).',
          'Carboxylic acids contain –COOH. They are weak acids: they react with carbonates to make a salt, water and carbon dioxide, and with alcohols to make esters.',
        ],
      },
      {
        heading: 'Polymers (Triple & Higher)',
        icon: 'box',
        bullets: [
          'Addition polymerisation: many alkene monomers join to form one long polymer chain with no other product. Poly(ethene) comes from ethene; poly(propene) comes from propene.',
          'Draw the repeat unit with a C–C backbone, other atoms on each carbon, bonds extending past both brackets and no C=C inside the chain.',
          'Condensation polymerisation: monomers with two functional groups join and release a small molecule (water for polyesters and polyamides).',
          'Amino acids have an amine group and a carboxylic acid group; they join to form polypeptides (proteins). DNA is a polymer of nucleotides.',
        ],
      },
    ],
    terms: [
      { term: 'Hydrocarbon', meaning: 'A compound made of hydrogen and carbon only.' },
      { term: 'Alkane', meaning: 'A saturated hydrocarbon with only single C–C bonds, general formula CnH2n+2.' },
      { term: 'Alkene', meaning: 'An unsaturated hydrocarbon with a C=C double bond, general formula CnH2n.' },
      { term: 'Cracking', meaning: 'Thermal decomposition of long-chain alkanes into shorter alkanes and alkenes.' },
      { term: 'Fractional distillation', meaning: 'Separating liquids with different boiling points using a fractionating column.' },
      { term: 'Unsaturated', meaning: 'A molecule containing a C=C double bond, which decolourises bromine water.' },
      { term: 'Addition polymerisation', meaning: 'Many alkene monomers joining to form one long polymer chain with no other product.' },
      { term: 'Repeat unit', meaning: 'The smallest section of a polymer that repeats along the chain.' },
    ],
    diagram: {
      kind: 'layers',
      title: 'Inside a fractional distillation column',
      note: 'The column is cool at the top and hot at the bottom. Small molecules rise to the top; large molecules condense low down.',
      layers: [
        { label: 'Refinery gases', note: 'Bottled gas · lowest boiling point · most flammable' },
        { label: 'Petrol', note: 'Fuel for cars' },
        { label: 'Naphtha', note: 'Used to make chemicals and plastics' },
        { label: 'Kerosene', note: 'Aircraft fuel' },
        { label: 'Diesel oil', note: 'Fuel for cars, buses and lorries' },
        { label: 'Fuel oil', note: 'Fuel for ships and power stations' },
        { label: 'Bitumen', note: 'Highest boiling point · used for roads and roofs' },
      ],
    },
    phrases: [
      'Long-chain hydrocarbons have higher boiling points because there are stronger intermolecular forces between the molecules.',
      'Cracking produces shorter alkane molecules that are in higher demand as fuels and alkenes that are used to make polymers.',
      'Bromine water turns colourless because the alkene is unsaturated and reacts by addition.',
      'In the repeat unit the double bond opens to form single bonds that continue past the brackets.',
    ],
    mistakes: [
      'Drawing the C=C double bond inside a polymer repeat unit.',
      'Saying cracking breaks a long alkane into two shorter alkanes — one product must be an alkene.',
      'Mixing up the top and bottom of the fractionating column.',
      'Saying alkenes decolourise bromine water because they are more reactive than alkanes, without saying they are unsaturated.',
    ],
    sources: CHEM,
  },

  'ko-chem-8': {
    overview: 'Chemists decide whether a substance is pure and identify ions with a small set of reliable tests. Chromatography separates and identifies soluble substances.',
    bigQuestion: 'How can we tell whether a substance is pure and identify the ions and gases it contains?',
    sections: [
      {
        heading: 'Pure substances and formulations',
        icon: 'target',
        bullets: [
          'A pure substance has a sharp, fixed melting point and boiling point. A mixture melts and boils over a range of temperatures and can be separated by physical methods.',
          'Formulations are mixtures designed for a purpose, such as paint, medicines, fuels, alloys and fertilisers. Their components are measured to give the right properties.',
        ],
      },
      {
        heading: 'Paper chromatography (Required Practical 6)',
        icon: 'layers',
        bullets: [
          'A pencil line is drawn near the bottom of the paper, spots are added and the paper hangs in a solvent.',
          'The solvent rises and carries the substances with it. The more soluble a substance and the less strongly it sticks to the paper, the further it travels.',
          'Rf = distance moved by the substance ÷ distance moved by the solvent. A pure substance gives one spot; a mixture gives several.',
          'Locate spots with a locating agent if they are colourless.',
        ],
      },
      {
        heading: 'Gas tests',
        icon: 'flask-conical',
        bullets: [
          'Hydrogen: a squeaky pop with a lighted splint.',
          'Oxygen: relights a glowing splint.',
          'Carbon dioxide: turns limewater milky.',
          'Chlorine: bleaches damp litmus paper white.',
        ],
      },
      {
        heading: 'Identifying ions (Triple)',
        icon: 'eye',
        bullets: [
          'Flame tests: lithium → crimson, sodium → yellow, potassium → lilac, calcium → orange-red, copper → green-blue.',
          'Sodium hydroxide gives coloured precipitates with metal ions: aluminium, calcium and magnesium form white precipitates; copper(II) forms a blue precipitate, iron(II) a green precipitate and iron(III) a brown precipitate.',
          'Carbonates: add dilute acid and bubble the gas through limewater. Halides: add silver nitrate solution — chloride gives a white precipitate, bromide a cream precipitate, iodide a yellow precipitate. Sulfates: add barium chloride solution — a white precipitate forms.',
          'Flame emission spectroscopy identifies ions by the light they emit when heated. Different ions give lines at characteristic wavelengths. Instrumental methods are fast, sensitive and accurate.',
        ],
      },
    ],
    terms: [
      { term: 'Pure substance', meaning: 'A substance with a sharp, fixed melting and boiling point, made of one element or compound.' },
      { term: 'Formulation', meaning: 'A mixture designed for a purpose, with components measured to give the right properties.' },
      { term: 'Rf value', meaning: 'Distance moved by a substance ÷ distance moved by the solvent in chromatography.' },
      { term: 'Mobile phase', meaning: 'The solvent that moves up the chromatography paper.' },
      { term: 'Stationary phase', meaning: 'The paper that stays still in chromatography.' },
      { term: 'Precipitate', meaning: 'An insoluble solid that forms when two solutions react.' },
      { term: 'Flame test', meaning: 'A test that identifies metal ions by the colour they give in a flame.' },
      { term: 'Flame emission spectroscopy', meaning: 'An instrumental method that identifies ions by the wavelengths of light they emit when heated.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Triple: identifying metal ions',
      note: 'Always give the reagent, the observation and the ion.',
      leftLabel: 'Flame test colours',
      left: ['Lithium → crimson', 'Sodium → yellow', 'Potassium → lilac', 'Calcium → orange-red', 'Copper → green-blue'],
      rightLabel: 'Precipitates with sodium hydroxide',
      right: ['Aluminium, calcium, magnesium → white', 'Copper(II) → blue', 'Iron(II) → green', 'Iron(III) → brown'],
    },
    phrases: [
      'The substance is pure because it melts sharply at 108 °C, which is the melting point of pure benzoic acid.',
      'The student should use a pencil, not a pen, because the line must not dissolve and run up the paper.',
      'The sample contains chloride ions because adding silver nitrate solution gives a white precipitate.',
      'The unknown sample contains carbonate ions because bubbles of a gas turn limewater milky when dilute acid is added.',
    ],
    mistakes: [
      'Saying a boiling point of 100 °C always proves a substance is pure — water boils at 100 °C, but so do some mixtures over a narrow range. Quote the sharp melting point.',
      'Drawing the solvent line instead of the pencil baseline, or measuring Rf from the bottom of the paper.',
      'Mixing up the colours: sodium is yellow, potassium is lilac.',
      'Forgetting to name the reagent (for example silver nitrate) in ion test answers.',
    ],
    sources: CHEM,
  },

  'ko-chem-9': {
    overview: 'The Earth\'s atmosphere has changed hugely over 4.6 billion years. Today human activity is changing it again through the greenhouse effect and pollution.',
    bigQuestion: 'How and why has the Earth\'s atmosphere changed, and how does human activity affect it today?',
    sections: [
      {
        heading: 'The atmosphere today',
        icon: 'chart-column',
        bullets: [
          'Air today is about 80% nitrogen, 20% oxygen, and small amounts of carbon dioxide, water vapour and noble gases (mainly argon).',
          'Carbon dioxide makes up roughly 0.04% of the atmosphere, but it is a powerful greenhouse gas.',
        ],
      },
      {
        heading: 'How the atmosphere changed',
        icon: 'clock',
        bullets: [
          'The Earth\'s early atmosphere was formed by volcanic activity and was mainly carbon dioxide, with water vapour and small amounts of nitrogen. Evidence is limited because the Earth is about 4.6 billion years old.',
          'As the Earth cooled, water vapour condensed to form the oceans. Carbon dioxide dissolved in the oceans and formed sedimentary rocks such as limestone and fossil fuels, so atmospheric CO₂ decreased.',
          'Algae and then plants evolved and carried out photosynthesis, releasing oxygen.',
        ],
      },
      {
        heading: 'The greenhouse effect and climate change',
        icon: 'repeat',
        bullets: [
          'Greenhouse gases (carbon dioxide, methane and water vapour) absorb infrared radiation and re-radiate it, warming the atmosphere and surface.',
          'Human activities that increase carbon dioxide: burning fossil fuels and deforestation. Human activities that increase methane: farming cattle and rice, and landfill.',
          'The evidence for global climate change comes from many independent research groups and is peer-reviewed.',
          'Potential effects: melting ice and rising sea levels; more frequent extreme weather; changing rainfall and crop yields; changes in wildlife ranges.',
          'Carbon footprint is the total greenhouse gases emitted over the full life cycle of a product, service or event. Reduce it by using less electricity, using renewable energy, walking or cycling, recycling and buying local produce.',
        ],
      },
      {
        heading: 'Atmospheric pollutants',
        icon: 'triangle-alert',
        bullets: [
          'Carbon monoxide (incomplete combustion) is toxic.',
          'Soot particles (incomplete combustion) cause global dimming and breathing problems.',
          'Sulfur dioxide (burning fossil fuels that contain sulfur) causes acid rain.',
          'Nitrogen oxides (formed at high engine temperatures) cause acid rain and photochemical smog.',
        ],
      },
    ],
    terms: [
      { term: 'Greenhouse effect', meaning: 'Greenhouse gases absorb and re-radiate infrared radiation, warming the Earth.' },
      { term: 'Greenhouse gas', meaning: 'A gas such as carbon dioxide, methane or water vapour that absorbs infrared radiation.' },
      { term: 'Climate change', meaning: 'Long-term changes in the Earth\'s climate, driven by increased greenhouse gases.' },
      { term: 'Carbon footprint', meaning: 'The total greenhouse gases emitted over the full life cycle of a product, service or event.' },
      { term: 'Carbon monoxide', meaning: 'A toxic gas formed by incomplete combustion.' },
      { term: 'Sulfur dioxide', meaning: 'A gas that causes acid rain, formed when fuels containing sulfur burn.' },
      { term: 'Nitrogen oxides', meaning: 'Pollutants formed at high temperatures in engines that cause acid rain and smog.' },
      { term: 'Peer review', meaning: 'Other scientists checking published findings before they are accepted.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'How the atmosphere changed',
      note: 'Each step lowered carbon dioxide or raised oxygen.',
      events: [
        { when: 'Early Earth', what: 'Volcanoes release mainly carbon dioxide and water vapour, plus some nitrogen.' },
        { when: 'Oceans form', what: 'Water vapour condenses. CO₂ dissolves in the oceans and forms carbonate rocks, so CO₂ falls.' },
        { when: 'Photosynthesis', what: 'Algae and then plants evolve, taking in CO₂ and releasing oxygen.' },
        { when: 'Today', what: 'About 80% nitrogen, 20% oxygen and small amounts of CO₂, water vapour and noble gases.' },
      ],
    },
    phrases: [
      'Carbon dioxide levels fell because carbon dioxide dissolved in the oceans and formed sedimentary rocks such as limestone.',
      'The carbon footprint can be reduced by using renewable energy and buying food produced locally.',
      'The evidence is reliable because it comes from many independent studies that have been peer-reviewed.',
      'Sulfur dioxide causes acid rain because it dissolves in water in the atmosphere and forms acidic solutions.',
    ],
    mistakes: [
      'Saying there is no carbon dioxide in the atmosphere — it is present at about 0.04%, which is enough to matter as a greenhouse gas.',
      'Saying the early atmosphere was mainly oxygen. It was mainly carbon dioxide.',
      'Saying greenhouse gases "destroy" the ozone layer when describing the greenhouse effect — the two are different issues.',
      'Ignoring uncertainty in climate models when an evaluation question asks about evidence.',
    ],
    sources: [...CHEM, BBC_COMBINED],
  },

  'ko-chem-10': {
    overview: 'Resources must be used sustainably. Chemistry gives us ways to make water safe, extract metals from low-grade ores and compare products with life cycle assessments.',
    bigQuestion: 'How can we use the Earth\'s resources sustainably, and how do we compare the environmental cost of products?',
    sections: [
      {
        heading: 'Finite and renewable resources',
        icon: 'layers',
        bullets: [
          'Finite resources are used up faster than they are replaced, such as fossil fuels and metal ores. Renewable resources are replaced naturally, such as timber and solar energy.',
          'Sustainable development meets present needs without preventing future generations from meeting theirs.',
          'Reduce, reuse and recycle: glass can be reused and recycled (melted and remoulded); metals can be recycled by melting and recasting, using less energy than extracting new ore.',
        ],
      },
      {
        heading: 'Potable water and waste water (Required Practical 8)',
        icon: 'flask-conical',
        bullets: [
          'Potable water is water that is safe to drink. It is not pure water because it contains dissolved substances.',
          'In the UK, potable water is made by choosing a source (rainwater, groundwater or river water), passing it through filter beds to remove solids and sterilising it with chlorine, ozone or ultraviolet light.',
          'Analyse a water sample by measuring pH (pH meter or indicator) and dissolved solids (evaporate to dryness and weigh the residue). Purify it by distillation: heat the water to boil it and condense the vapour.',
          'Salt water cannot be made potable by simple treatment. Desalination by distillation or reverse osmosis removes dissolved salts, but both need large amounts of energy, so they are expensive.',
          'Waste water treatment: screening removes large solids; sedimentation lets heavier solids settle to form sludge; anaerobic digestion of sludge produces biogas; aerobic treatment of the effluent adds helpful bacteria and oxygen to break down organic matter; then the water is disinfected and released.',
        ],
      },
      {
        heading: 'Alternative extraction and life cycle assessment',
        icon: 'search',
        bullets: [
          'Higher: phytomining grows plants that absorb metal compounds from low-grade ore; the plants are burned and the ash contains the metal.',
          'Higher: bioleaching uses bacteria to dissolve metals from ores. Both produce metal ions in solution and use less energy than traditional mining.',
          'Life cycle assessment (LCA) has four stages: extracting raw materials; manufacturing and packaging; use and operation; and disposal, including transport at each stage.',
          'LCAs are not fully objective because they involve value judgements, and a selective LCA can be used to promote a product.',
        ],
      },
      {
        heading: 'Materials, corrosion and the Haber process (Triple)',
        icon: 'repeat',
        bullets: [
          'Corrosion: iron rusts when both oxygen (air) and water are present. Prevent rusting with a barrier (paint, grease, plastic or electroplating), by galvanising (zinc coating) or with sacrificial protection (a more reactive metal corrodes instead). Aluminium protects itself with a thin, hard oxide layer.',
          'Alloys (bronze = copper + tin, brass = copper + zinc, steel = iron + carbon, stainless steel = iron + chromium + nickel) are harder than pure metals. Ceramics are brittle non-metals (clay, glass). Composites are made of a matrix reinforced with fibres or other materials.',
          'The Haber process makes ammonia for fertilisers: N₂ from air and H₂ from methane react at about 450 °C and 200 atm with an iron catalyst. The reaction is reversible and the ammonia is condensed and removed.',
          'NPK fertilisers are formulations containing compounds of nitrogen, phosphorus and potassium, made in industry by neutralising acids with ammonia or phosphate rock.',
        ],
      },
    ],
    terms: [
      { term: 'Finite resource', meaning: 'A resource that is used up faster than it is replaced, such as fossil fuels and metal ores.' },
      { term: 'Sustainable development', meaning: 'Meeting present needs without preventing future generations from meeting theirs.' },
      { term: 'Potable water', meaning: 'Water that is safe to drink. It still contains dissolved substances.' },
      { term: 'Desalination', meaning: 'Removing dissolved salts from sea water by distillation or reverse osmosis.' },
      { term: 'Bioleaching', meaning: 'Using bacteria to dissolve metals from low-grade ores.' },
      { term: 'Life cycle assessment', meaning: 'An assessment of the environmental impact of a product at every stage of its life.' },
      { term: 'Corrosion', meaning: 'The destruction of a metal by reaction with substances in its surroundings, such as rusting.' },
      { term: 'Haber process', meaning: 'The industrial reaction of nitrogen with hydrogen to make ammonia for fertilisers.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Making potable water from a river',
      note: 'Distillation also makes water potable (and pure), but it needs a lot of energy, so it is only used when fresh water is scarce.',
      steps: [
        { label: 'Choose a water source', note: 'Rainwater, groundwater or river water' },
        { label: 'Filter beds', note: 'Remove solids such as grit and leaves' },
        { label: 'Sterilise', note: 'Chlorine, ozone or ultraviolet light kills microbes' },
        { label: 'Potable water', note: 'Safe to drink; test pH and dissolved solids' },
      ],
    },
    phrases: [
      'Potable water is not pure water because it contains dissolved substances, but it is safe to drink.',
      'Desalination is expensive because it needs large amounts of energy to distill or force water through membranes.',
      'Gold is recycled by melting and recasting because this uses less energy than extracting gold from its ore.',
      'Phytomining is useful for low-grade ores because plants absorb metal ions that would be uneconomical to mine.',
      'Iron is protected from rusting by galvanising, which forms a barrier and also acts as sacrificial protection.',
    ],
    mistakes: [
      'Saying potable water is pure water — potable water contains dissolved substances.',
      'Saying rusting needs only air or only water — both oxygen and water are needed.',
      'Saying a life cycle assessment is completely objective. It involves value judgements.',
      'Forgetting to name the catalyst (iron) and the sources of the gases (nitrogen from air, hydrogen from methane) in the Haber process.',
    ],
    sources: [...CHEM, BBC_COMBINED],
  },

  // =====================================================================
  // Biology Paper 1 (AQA 8461)
  // =====================================================================
  'ko-bio-cell-structure': {
    overview: 'Cells are the building blocks of every living thing. Their structures, from the nucleus to the chloroplast, are adapted to do specific jobs.',
    bigQuestion: 'How are plant, animal and bacterial cells built, and how do we study them?',
    sections: [
      {
        heading: 'Eukaryotic vs prokaryotic cells',
        icon: 'dna',
        bullets: [
          'Eukaryotic cells (animal, plant and fungal cells) have a nucleus, cytoplasm, cell membrane, mitochondria and ribosomes. Plant cells also have a cellulose cell wall, a permanent vacuole and chloroplasts.',
          'Prokaryotic cells (bacteria) are much smaller and have no nucleus. Their genetic material is a single loop of DNA, and many have small rings of DNA called plasmids.',
          'Bacteria have cytoplasm, a cell membrane, a cell wall and ribosomes. Their cell wall is not made of cellulose.',
        ],
      },
      {
        heading: 'Organelles and their jobs',
        icon: 'target',
        bullets: [
          'Nucleus: contains DNA and controls the cell\'s activities. Mitochondria: site of aerobic respiration, releasing energy.',
          'Ribosomes: site of protein synthesis. Cell membrane: controls what enters and leaves the cell.',
          'Cell wall (made of cellulose): supports and protects the cell. Chloroplasts: contain chlorophyll and carry out photosynthesis. Vacuole: contains cell sap and helps keep the cell rigid.',
        ],
      },
      {
        heading: 'Specialised cells and differentiation',
        icon: 'layers',
        bullets: [
          'Sperm cell: tail for swimming, many mitochondria, enzymes to digest the egg. Nerve cell: long axon, dendrites.',
          'Root hair cell: long projection for a large surface area. Xylem vessel: hollow tube strengthened with lignin. Phloem cell: sieve plates and mitochondria for translocation.',
          'Red blood cell: biconcave, no nucleus, packed with haemoglobin to carry oxygen.',
          'Differentiation is the process by which a cell becomes specialised. Most animal cells differentiate in early development; many plant cells keep the ability to differentiate throughout life, for example in meristems.',
        ],
      },
      {
        heading: 'Microscopes, magnification and resolution',
        icon: 'search',
        bullets: [
          'Magnification = image size ÷ real size. Rearrange it to find image size or real size.',
          'Resolution is the ability to distinguish two points as separate. A higher resolution gives a sharper image with more detail.',
          'Light microscopes have lower magnification and resolution but can view living cells and are cheap and portable. Electron microscopes have much higher magnification and resolution but are expensive and cannot view living specimens.',
          'Unit conversions: 1 mm = 1000 µm; 1 µm = 1000 nm. Typical sizes: plant or animal cell about 10–100 µm; bacterium about 1 µm; virus about 0.1 µm. In standard form, 100 µm = 1 × 10⁻⁴ m.',
        ],
      },
    ],
    terms: [
      { term: 'Eukaryotic cell', meaning: 'A cell with a nucleus and organelles, such as an animal, plant or fungal cell.' },
      { term: 'Prokaryotic cell', meaning: 'A smaller cell with no nucleus, such as a bacterium.' },
      { term: 'Nucleus', meaning: 'The organelle that contains DNA and controls the cell\'s activities.' },
      { term: 'Mitochondria', meaning: 'The site of aerobic respiration.' },
      { term: 'Plasmid', meaning: 'A small ring of DNA found in some bacteria.' },
      { term: 'Differentiation', meaning: 'The process by which a cell becomes specialised for a job.' },
      { term: 'Magnification', meaning: 'How many times larger an image is than the real object.' },
      { term: 'Resolution', meaning: 'The ability to distinguish two separate points.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Animal cell vs plant cell',
      note: 'Both are eukaryotic cells. Plant cells have three extra structures.',
      leftLabel: 'Animal cell',
      left: ['Nucleus', 'Cytoplasm', 'Cell membrane', 'Mitochondria', 'Ribosomes'],
      rightLabel: 'Plant cell',
      right: ['All the animal cell parts, plus:', 'Cellulose cell wall for support', 'Permanent vacuole with cell sap', 'Chloroplasts for photosynthesis'],
    },
    phrases: [
      'The cell is eukaryotic because it has a nucleus and mitochondria.',
      'A bacterium is prokaryotic because it has no nucleus; its DNA is a single loop.',
      'An electron microscope gives a sharper image because it has a higher resolution, not just a higher magnification.',
      'The cell is specialised: its long projection gives a large surface area for absorbing water.',
    ],
    mistakes: [
      'Giving the magnification a unit (such as µm) — magnification is a ratio with no units, for example ×400.',
      'Forgetting to convert both lengths to the same unit before dividing.',
      'Saying bacteria have no cell wall — they do, but it is not made of cellulose.',
      'Confusing resolution with magnification: magnification makes the image bigger; resolution makes it clearer.',
    ],
    sources: [...BIO, { label: 'BBC Bitesize: Cell structure (AQA)', url: 'https://www.bbc.co.uk/bitesize/guides/z84jtv4/revision/1', note: 'Cell structures, microscopes and magnification practice.' }],
  },

  'ko-bio-cell-division': {
    overview: 'Body cells divide by mitosis to make identical copies. Stem cells are unspecialised cells that can become many different cell types.',
    bigQuestion: 'How does the cell cycle produce identical cells, and what can stem cells do?',
    sections: [
      {
        heading: 'DNA, genes and chromosomes',
        icon: 'dna',
        bullets: [
          'DNA is stored as a double helix in the nucleus. A gene is a short section of DNA that codes for a protein.',
          'Human body cells have 46 chromosomes (23 pairs). Chromosomes carry the genetic information from both parents.',
        ],
      },
      {
        heading: 'The cell cycle and mitosis',
        icon: 'repeat',
        bullets: [
          'Interphase: the cell grows, DNA replicates, organelles are made and proteins are synthesised.',
          'Mitosis: the chromosomes line up, are pulled apart and two identical nuclei form.',
          'Cytokinesis: the cytoplasm and cell membrane divide to give two identical daughter cells.',
          'Mitosis is used for growth, repair and asexual reproduction. It produces two genetically identical diploid cells (46 chromosomes in humans).',
        ],
      },
      {
        heading: 'Stem cells',
        icon: 'target',
        bullets: [
          'Stem cells are unspecialised cells that can divide to produce many more stem cells and can differentiate into different types of cell.',
          'Sources: embryos, adult bone marrow (for example blood stem cells), and plant meristems.',
          'Therapeutic cloning: an embryo is cloned from the patient\'s own DNA, and stem cells from it could be used to grow tissues that are genetically identical to the patient, reducing the risk of rejection.',
        ],
      },
      {
        heading: 'Stem cell benefits and issues',
        icon: 'scale',
        bullets: [
          'Benefits: treatments for conditions such as leukaemia (bone marrow transplants), paralysis, diabetes and damaged corneas; replacing damaged tissues.',
          'Risks and ethical issues: embryos are destroyed; stem cells may grow uncontrollably like a tumour; some people object on religious or ethical grounds; consent and strict regulation are needed.',
          'In evaluation questions, give both benefits and risks and finish with a clear judgement.',
        ],
      },
    ],
    terms: [
      { term: 'Gene', meaning: 'A short section of DNA that codes for a protein.' },
      { term: 'Chromosome', meaning: 'A long coiled molecule of DNA that carries genetic information.' },
      { term: 'Interphase', meaning: 'The stage of the cell cycle when the cell grows, DNA replicates and proteins are made.' },
      { term: 'Mitosis', meaning: 'Cell division that produces two genetically identical diploid cells.' },
      { term: 'Cytokinesis', meaning: 'The division of the cytoplasm and cell membrane after mitosis.' },
      { term: 'Stem cell', meaning: 'An unspecialised cell that can divide and differentiate into different cell types.' },
      { term: 'Differentiation', meaning: 'The process by which a cell becomes specialised.' },
      { term: 'Therapeutic cloning', meaning: 'Cloning an embryo from a patient to produce stem cells that match the patient.' },
    ],
    diagram: {
      kind: 'cycle',
      title: 'The cell cycle',
      note: 'Mitosis is the short part of the cycle. Most of the time the cell is in interphase.',
      steps: [
        { label: 'Interphase', note: 'Cell grows; DNA replicates; organelles and proteins are made' },
        { label: 'Mitosis', note: 'Chromosomes line up, are pulled apart and two identical nuclei form' },
        { label: 'Cytokinesis', note: 'Cytoplasm and cell membrane divide' },
        { label: 'Two daughter cells', note: 'Genetically identical, each with 46 chromosomes' },
      ],
    },
    phrases: [
      'Mitosis produces two genetically identical daughter cells for growth and repair.',
      'In interphase the DNA replicates so each daughter cell receives a complete copy of the genome.',
      'Stem cells from a patient\'s own embryo would not be rejected because they have the same DNA as the patient.',
      'Some people object to embryonic stem cell research because the embryo is destroyed.',
    ],
    mistakes: [
      'Saying mitosis produces gametes — meiosis does that; mitosis produces identical body cells.',
      'Saying DNA replicates during mitosis. It replicates during interphase.',
      'Listing only benefits or only risks in an evaluation question.',
      'Saying all stem cells come from embryos — adult bone marrow and plant meristems are also sources.',
    ],
    sources: [...BIO, { label: 'BBC Bitesize: Cell division (AQA)', url: 'https://www.bbc.co.uk/bitesize/guides/zs8y4qt/revision/1', note: 'The cell cycle, mitosis and stem cells.' }],
  },

  'ko-bio-transport': {
    overview: 'Particles move into, out of and around cells by diffusion, osmosis and active transport. Exchange surfaces are adapted to make these processes fast.',
    bigQuestion: 'How do substances move into and out of cells, and how are exchange surfaces adapted for the job?',
    sections: [
      {
        heading: 'Diffusion',
        icon: 'workflow',
        bullets: [
          'Diffusion is the net movement of particles from an area of higher concentration to an area of lower concentration, down a concentration gradient. It is passive (needs no energy).',
          'Examples: oxygen and carbon dioxide in gas exchange in the lungs; glucose diffusing into cells.',
          'The rate of diffusion is increased by a steeper concentration gradient, a higher temperature, a larger surface area and a shorter diffusion distance (thinner membrane).',
          'Surface area to volume ratio (SA:V): as an object gets larger, its SA:V ratio decreases. Exchange surfaces need a large SA:V ratio, a thin membrane, a good blood supply and good ventilation.',
        ],
      },
      {
        heading: 'Exchange surfaces',
        icon: 'heart',
        bullets: [
          'Alveoli: millions of tiny air sacs, thin walls, moist lining and a rich blood supply.',
          'Villi in the small intestine: finger-like projections, thin walls and capillaries.',
          'Gills: filaments with lamellae and counter-current flow. Root hair cells: long projections. Leaves: thin, flat, large surface area, stomata and air spaces.',
        ],
      },
      {
        heading: 'Osmosis and required practical',
        icon: 'layers',
        bullets: [
          'Osmosis is the net movement of water through a partially permeable membrane from a higher water concentration (dilute solution) to a lower water concentration (concentrated solution). It is passive.',
          'Animal cells in pure water swell and may burst (lysis); in concentrated salt or sugar solution they lose water and shrink.',
          'Plant cells in pure water become turgid; in concentrated solution they lose water and become flaccid or plasmolysed.',
          'Percentage change in mass = (final mass − initial mass) ÷ initial mass × 100. If the solution is isotonic, there is no change in mass.',
        ],
      },
      {
        heading: 'Active transport',
        icon: 'zap',
        bullets: [
          'Active transport moves particles against a concentration gradient (from low to high concentration) using energy from respiration, through carrier proteins.',
          'Examples: mineral ions from dilute soil into root hair cells; glucose from the gut into the blood.',
          'Comparison: diffusion moves any particles down a gradient; osmosis moves only water through a partially permeable membrane; diffusion and osmosis are passive, while active transport needs energy.',
        ],
      },
    ],
    terms: [
      { term: 'Diffusion', meaning: 'The net movement of particles from high to low concentration.' },
      { term: 'Concentration gradient', meaning: 'The difference in concentration between two areas.' },
      { term: 'Osmosis', meaning: 'The net movement of water through a partially permeable membrane from high to low water concentration.' },
      { term: 'Partially permeable membrane', meaning: 'A membrane that lets some particles (such as water) through but not others.' },
      { term: 'Turgid', meaning: 'A plant cell that is firm because water has entered by osmosis.' },
      { term: 'Flaccid', meaning: 'A plant cell that has lost water and is limp.' },
      { term: 'Plasmolysed', meaning: 'A plant cell whose cytoplasm has pulled away from the cell wall after losing water.' },
      { term: 'Active transport', meaning: 'Movement of particles against a concentration gradient using energy from respiration.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Osmosis in animal and plant cells',
      note: 'Water always moves from a dilute solution (high water concentration) to a concentrated solution (low water concentration).',
      leftLabel: 'Animal cells',
      left: ['In pure water: swell and may burst (lysis)', 'In concentrated salt or sugar solution: lose water and shrink', 'No cell wall to stop them swelling'],
      rightLabel: 'Plant cells',
      right: ['In pure water: become turgid (firm)', 'In concentrated solution: become flaccid, then plasmolysed', 'The cell wall prevents bursting'],
    },
    phrases: [
      'Oxygen diffuses into the blood because there is a higher concentration of oxygen in the alveolus than in the blood.',
      'The villi increase the rate of absorption because they give a large surface area and have thin walls, so there is a short diffusion path.',
      'The potato cylinder gained mass because water moved into the cells by osmosis through the partially permeable membrane.',
      'Root hair cells use active transport because mineral ions are absorbed against a concentration gradient and energy from respiration is needed.',
    ],
    mistakes: [
      'Saying osmosis moves water from high to low concentration of solution. Water moves from high to low water concentration (from dilute to concentrated solution).',
      'Saying active transport is passive — it needs energy from respiration.',
      'Forgetting to divide by the initial mass when calculating percentage change in mass.',
      'Saying a plant cell bursts in pure water — the cell wall prevents it; the cell becomes turgid.',
    ],
    sources: [...BIO, BBC_COMBINED],
  },

  'ko-bio-organisation': {
    overview: 'Cells build tissues, organs and organ systems. Enzymes digest food, the heart and lungs exchange materials and the blood carries them around the body.',
    bigQuestion: 'How is the human body organised to digest food, exchange gases and transport substances?',
    sections: [
      {
        heading: 'Levels of organisation and digestion',
        icon: 'layers',
        bullets: [
          'Levels of organisation: cells → tissues → organs → organ systems → organism. Example: muscle cells → muscle tissue → stomach → digestive system → human.',
          'Digestive system: teeth and mouth (mechanical digestion), salivary glands (amylase), oesophagus, stomach (protease and hydrochloric acid), liver (makes bile), pancreas (amylase, protease and lipase), small intestine (digestion and absorption), large intestine (absorbs water), rectum and anus.',
          'Bile is made in the liver, stored in the gall bladder and released into the small intestine. It neutralises hydrochloric acid from the stomach and emulsifies fats into small droplets, increasing the surface area for lipase.',
        ],
      },
      {
        heading: 'Enzymes',
        icon: 'puzzle',
        bullets: [
          'Enzymes are biological catalysts that speed up reactions without being used up. Carbohydrases (for example amylase) break down carbohydrates; proteases break down proteins into amino acids; lipases break down lipids into fatty acids and glycerol.',
          'Lock and key model: the substrate binds to the active site of the enzyme to form an enzyme–substrate complex; the reaction happens and the products are released.',
          'Temperature: the rate increases with temperature up to the optimum, then the enzyme denatures — the active site changes shape so the substrate no longer fits.',
          'Each enzyme has an optimum pH (for example pepsin works best at about pH 2 in the stomach).',
        ],
      },
      {
        heading: 'The heart, lungs and blood vessels',
        icon: 'heart',
        bullets: [
          'Heart: blood flows right atrium → right ventricle → pulmonary artery → lungs → pulmonary vein → left atrium → left ventricle → aorta → body.',
          'The left ventricle wall is thicker because it pumps blood around the whole body. Valves prevent backflow; coronary arteries supply the heart muscle with oxygen.',
          'Lungs: trachea → bronchi → bronchioles → alveoli. Alveoli are adapted for gas exchange: large surface area, thin walls, rich blood supply, moist lining and good ventilation.',
          'Arteries carry blood away from the heart at high pressure (thick muscular and elastic walls, narrow lumen); veins carry blood back to the heart at low pressure (thin walls, wide lumen, valves); capillaries are one cell thick for exchange.',
        ],
      },
      {
        heading: 'Blood, health and non-communicable disease',
        icon: 'chart-column',
        bullets: [
          'Blood components: red blood cells (biconcave, no nucleus, haemoglobin carries oxygen as oxyhaemoglobin); white blood cells (lymphocytes produce antibodies and antitoxins; phagocytes engulf pathogens); platelets (help blood clot); plasma (transports glucose, amino acids, carbon dioxide, urea, antibodies, hormones and heat).',
          'Coronary heart disease: fatty deposits (cholesterol) narrow the coronary arteries, reducing blood flow and oxygen supply to the heart muscle → heart attack. Treatments include statins, stents, bypass surgery and a healthy lifestyle.',
          'Risk factors: smoking, a diet high in saturated fat, high blood pressure, lack of exercise, obesity, stress and genetics.',
          'Benign tumours are growths of abnormal cells confined to one place and are usually not dangerous. Malignant tumours are cancerous: they invade neighbouring tissues and can spread through the blood to other organs (metastasis). Cancer risk factors include smoking, obesity, UV light, genetics and some viruses.',
        ],
      },
    ],
    terms: [
      { term: 'Enzyme', meaning: 'A biological catalyst that speeds up a reaction without being used up.' },
      { term: 'Active site', meaning: 'The region of an enzyme that binds to its substrate.' },
      { term: 'Denaturation', meaning: 'A permanent change in an enzyme\'s active site shape at high temperature or wrong pH, so it stops working.' },
      { term: 'Bile', meaning: 'A liquid made in the liver that neutralises stomach acid and emulsifies fats.' },
      { term: 'Artery', meaning: 'A thick-walled blood vessel carrying blood away from the heart at high pressure.' },
      { term: 'Vein', meaning: 'A blood vessel with valves carrying blood back to the heart at low pressure.' },
      { term: 'Capillary', meaning: 'A tiny, one-cell-thick blood vessel where exchange happens.' },
      { term: 'Haemoglobin', meaning: 'The red pigment in red blood cells that carries oxygen.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Blood through the heart and body',
      note: 'Right side = deoxygenated blood to the lungs. Left side = oxygenated blood to the body.',
      steps: [
        { label: 'Right atrium', note: 'Receives deoxygenated blood from the body' },
        { label: 'Right ventricle', note: 'Pumps blood to the lungs' },
        { label: 'Lungs', note: 'Gas exchange: oxygen enters the blood' },
        { label: 'Left atrium', note: 'Receives oxygenated blood from the lungs' },
        { label: 'Left ventricle', note: 'Thick muscular wall pumps blood to the body' },
        { label: 'Aorta → body', note: 'Oxygen leaves the blood in respiring cells' },
      ],
    },
    phrases: [
      'The left ventricle wall is thicker because it pumps blood at high pressure around the whole body.',
      'The enzyme is denatured because the active site changed shape, so the substrate no longer fits.',
      'Bile increases the rate of fat digestion because it emulsifies fats into small droplets, giving a larger surface area for lipase.',
      'Arteries have thick muscular and elastic walls to withstand the high pressure of blood from the heart.',
    ],
    mistakes: [
      'Saying enzymes are used up in the reaction — they are catalysts and are not used up.',
      'Saying the stomach digests fats — it digests proteins; fats are digested in the small intestine.',
      'Forgetting the valves in veins and in the heart.',
      'Saying benign tumours spread to other organs — that is what malignant tumours do.',
    ],
    sources: [...BIO, BBC_COMBINED],
  },

  'ko-bio-plants': {
    overview: 'Plants are organised into tissues that transport water, sugars and gases. Xylem, phloem, stomata and leaf adaptations make photosynthesis and growth possible.',
    bigQuestion: 'How do plant tissues and organs transport water, minerals and sugars, and how does transpiration work?',
    sections: [
      {
        heading: 'Plant tissues and organs',
        icon: 'layers',
        bullets: [
          'Epidermal tissue covers the plant. Palisade mesophyll (top of the leaf, packed with chloroplasts) carries out most photosynthesis.',
          'Spongy mesophyll has loose cells with air spaces for gas diffusion. Meristem tissue contains unspecialised cells that divide for growth.',
          'Leaf adaptations: thin and flat with a large surface area; palisade cells near the top with many chloroplasts; stomata and air spaces allow gases to diffuse in and out.',
        ],
      },
      {
        heading: 'Xylem and phloem',
        icon: 'workflow',
        bullets: [
          'Xylem vessels carry water and mineral ions up from the roots. They are dead, hollow tubes strengthened with lignin, so water moves through them quickly.',
          'Phloem carries dissolved sugars (sucrose) and amino acids up and down the plant for translocation. Phloem cells have sieve plates and companion cells.',
          'Translocation is the movement of dissolved sugars and amino acids in the phloem from sources (leaves) to sinks (roots, growing shoots, storage organs). It uses energy.',
        ],
      },
      {
        heading: 'Transpiration and stomata',
        icon: 'chart-column',
        bullets: [
          'Transpiration is the loss of water vapour from the leaves through stomata, mostly by evaporation and diffusion. It pulls a continuous column of water up the xylem from the roots (the transpiration stream).',
          'Stomata are pores, mostly on the lower surface of the leaf, that let carbon dioxide in and oxygen and water vapour out.',
          'Guard cells open the stomata when turgid (in light) and close them when flaccid (in the dark or when water is short) to reduce water loss.',
          'Factors that increase the rate of transpiration: higher temperature, drier (less humid) air, more wind and brighter light. A potometer measures water uptake as an estimate of transpiration.',
        ],
      },
      {
        heading: 'Root hair cells and exam links',
        icon: 'target',
        bullets: [
          'Root hair cells have a long extension giving a large surface area for absorbing water by osmosis and mineral ions by active transport.',
          'In transpiration questions, explain each factor as "more evaporation and diffusion of water vapour → faster transpiration".',
          'Describe both what the guard cells do and why that helps the plant: closing stomata reduces water loss when water is scarce.',
        ],
      },
    ],
    terms: [
      { term: 'Palisade mesophyll', meaning: 'The layer near the top of the leaf packed with chloroplasts for photosynthesis.' },
      { term: 'Xylem', meaning: 'Dead, hollow tubes that carry water and mineral ions up the plant.' },
      { term: 'Phloem', meaning: 'Living tissue that carries dissolved sugars and amino acids up and down the plant.' },
      { term: 'Transpiration', meaning: 'The loss of water vapour from leaves through stomata.' },
      { term: 'Translocation', meaning: 'The movement of dissolved sugars and amino acids in the phloem.' },
      { term: 'Stomata', meaning: 'Pores in the leaf surface that let gases and water vapour move in and out.' },
      { term: 'Guard cells', meaning: 'Cells that open and close stomata as they become turgid or flaccid.' },
      { term: 'Potometer', meaning: 'Apparatus that measures water uptake by a plant as an estimate of transpiration rate.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Xylem vs phloem',
      note: 'Both are transport tissues, but they carry different substances in different directions.',
      leftLabel: 'Xylem',
      left: ['Carries water and mineral ions', 'One direction only: roots → stem → leaves', 'Dead, hollow cells strengthened with lignin', 'Transpiration stream pulls water up'],
      rightLabel: 'Phloem',
      right: ['Carries dissolved sugars (sucrose) and amino acids', 'Two directions: from sources to sinks', 'Living cells with sieve plates and companion cells', 'Translocation uses energy'],
    },
    phrases: [
      'Water is pulled up the xylem because water evaporates from the leaves and diffuses out through the stomata, creating a continuous transpiration stream.',
      'The rate of transpiration increases when it is windier because water vapour is blown away from the leaf, keeping a steep concentration gradient.',
      'Guard cells close the stomata when they become flaccid, which reduces water loss when the plant is short of water.',
      'Phloem transports sucrose from the leaves (the source) to the roots (the sink) for storage.',
    ],
    mistakes: [
      'Saying xylem carries sugars — xylem carries water and mineral ions; phloem carries sugars.',
      'Saying transpiration is an active process. It is driven by evaporation and diffusion; translocation uses energy.',
      'Saying transpiration decreases when temperature rises — it increases.',
      'Saying the palisade layer is at the bottom of the leaf — it is near the top, close to the light.',
    ],
    sources: [...BIO, BBC_COMBINED],
  },

  'ko-bio-infection': {
    overview: 'Pathogens cause infectious diseases, but the immune system and vaccines protect us. Medicines treat infection, and new drugs are tested in strict stages.',
    bigQuestion: 'How do pathogens cause disease, how does the body defend itself, and how are medicines developed?',
    sections: [
      {
        heading: 'Pathogens and communicable diseases',
        icon: 'triangle-alert',
        bullets: [
          'Measles (virus): spread by droplets from coughs and sneezes; causes fever and a red rash; prevented by the MMR vaccination.',
          'HIV (virus): spread by sexual contact or exchange of body fluids; leads to AIDS where the immune system fails; antiretroviral drugs and barrier contraception reduce transmission.',
          'Tobacco mosaic virus (virus): affects plants; causes a mosaic pattern on leaves that reduces photosynthesis; limit contact between plants and use resistant varieties.',
          'Salmonella (bacteria): food poisoning from contaminated food such as raw poultry or eggs; causes fever, cramps, vomiting and diarrhoea; prevent it by vaccinating poultry and cooking food properly.',
          'Rose black spot (fungus): purple-black spots on roses; leaves turn yellow and drop off; spreads by spores in wind and water; remove affected leaves and use fungicides.',
          'Malaria (protist): spread by mosquitoes; causes fever and can be fatal; prevent it with mosquito nets, insecticides and draining standing water; drugs treat it.',
        ],
      },
      {
        heading: 'White blood cells, vaccination and medicines',
        icon: 'heart',
        bullets: [
          'White blood cells defend the body by phagocytosis (engulfing and destroying pathogens), by producing antibodies specific to the pathogen\'s antigen, and by producing antitoxins that neutralise toxins. Memory lymphocytes remain after an infection.',
          'Vaccination injects a dead, weakened or inactivated pathogen (or its antigens) so white blood cells make antibodies and memory cells without making the person ill. A later infection triggers a faster, stronger response. Herd immunity protects people who cannot be vaccinated.',
          'Painkillers relieve symptoms but do not kill pathogens. Antibiotics kill bacteria (not viruses) and must be taken exactly as prescribed to slow antibiotic resistance.',
        ],
      },
      {
        heading: 'Drug development',
        icon: 'flask-conical',
        bullets: [
          'Computer modelling and laboratory tests → preclinical tests on cells and animals → clinical trials on healthy volunteers (safety and dose) → trials on patients (effectiveness) → peer review and regulatory approval.',
          'Placebos, randomisation and double-blind trials reduce bias.',
          'In clinical trials, the control group receives a placebo so the effect of the drug can be compared fairly.',
        ],
      },
      {
        heading: 'Monoclonal antibodies and plant disease (Higher)',
        icon: 'target',
        bullets: [
          'Monoclonal antibodies: a mouse lymphocyte is fused with a tumour cell to make a hybridoma; clones of the hybridoma produce identical antibodies that bind to only one specific antigen.',
          'Uses: cancer treatment (delivering drugs to tumour cells), pregnancy tests (detecting HCG) and diagnosing diseases. Drawbacks: side effects and cost.',
          'Plant diseases show stunted growth, spots, decay, malformations or pests. Magnesium deficiency causes chlorosis (yellowing of leaves); nitrates are needed to make proteins for growth.',
          'Plant defences are physical (cellulose walls, waxy cuticle, bark), chemical (antimicrobial substances) and mechanical (thorns, hairs).',
        ],
      },
    ],
    terms: [
      { term: 'Pathogen', meaning: 'A microorganism that causes disease, such as a virus, bacterium, fungus or protist.' },
      { term: 'Phagocytosis', meaning: 'A white blood cell engulfing and destroying a pathogen.' },
      { term: 'Antibody', meaning: 'A protein made by white blood cells that binds to a specific antigen.' },
      { term: 'Memory cells', meaning: 'White blood cells that remain after an infection and give a faster, stronger response next time.' },
      { term: 'Vaccination', meaning: 'Giving a dead or weakened pathogen (or its antigens) to make memory cells without causing illness.' },
      { term: 'Herd immunity', meaning: 'When enough people are immune to reduce the spread of a disease, protecting those who cannot be vaccinated.' },
      { term: 'Antibiotic', meaning: 'A medicine that kills bacteria (not viruses).' },
      { term: 'Monoclonal antibody', meaning: 'Identical antibodies produced from a single hybridoma clone that bind to one specific antigen.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Drug development',
      note: 'Each stage must pass before the next begins.',
      steps: [
        { label: 'Computer models and lab tests', note: 'How does the drug interact with cells?' },
        { label: 'Preclinical tests', note: 'Cells, then animals: toxicity and effective dose' },
        { label: 'Clinical trial: healthy volunteers', note: 'Safety and dosage' },
        { label: 'Clinical trial: patients', note: 'Effectiveness; placebo, randomised, double-blind' },
        { label: 'Peer review and approval', note: 'Results checked by other scientists' },
      ],
    },
    phrases: [
      'Antibodies are specific to the antigen on the pathogen, so the antibody for measles will not work on influenza.',
      'Vaccination makes memory cells, so a later infection is fought faster and the person may not become ill.',
      'Antibiotics do not work on viruses because viruses are not living cells and do not have the targets antibiotics act on.',
      'A double-blind trial is fair because neither the patient nor the doctor knows who received the drug or the placebo.',
      'Antibiotic resistance spreads because bacteria that survive the antibiotic reproduce and pass on the resistance allele.',
    ],
    mistakes: [
      'Saying antibiotics treat viruses such as flu or HIV — they only kill bacteria.',
      'Saying vaccines contain antibodies — they contain antigens that make the body produce antibodies.',
      'Forgetting to mention memory cells when explaining immunity.',
      'Saying all painkillers kill pathogens — painkillers only relieve symptoms.',
    ],
    sources: [...BIO, BBC_COMBINED],
  },

  'ko-bio-bioenergetics': {
    overview: 'Plants trap light energy by photosynthesis. All living cells release energy by respiration, and the two processes link the carbon cycle to life.',
    bigQuestion: 'How do living things build and break down energy stores by photosynthesis and respiration?',
    sections: [
      {
        heading: 'Photosynthesis',
        icon: 'target',
        bullets: [
          'Photosynthesis is an endothermic reaction that uses light energy to convert carbon dioxide and water into glucose and oxygen: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂.',
          'The energy comes from sunlight and is absorbed by chlorophyll in the chloroplasts.',
          'Glucose made in photosynthesis is used for respiration, converted to starch or cellulose, stored as oils, or used with nitrate ions to make amino acids and proteins.',
        ],
      },
      {
        heading: 'Limiting factors',
        icon: 'chart-column',
        bullets: [
          'Limiting factors of photosynthesis: light intensity, carbon dioxide concentration and temperature.',
          'The rate increases as each factor rises until another factor becomes limiting, and the graph levels off.',
          'At the plateau, increasing the factor on the x-axis no longer increases the rate because another factor is limiting it.',
          'Experiments often use pondweed (Elodea): count oxygen bubbles or measure the volume of oxygen produced, or measure the biomass gained.',
        ],
      },
      {
        heading: 'Respiration',
        icon: 'zap',
        bullets: [
          'Aerobic respiration (with oxygen): glucose + oxygen → carbon dioxide + water (+ energy). It occurs mainly in the mitochondria and releases a lot of energy.',
          'Anaerobic respiration in animals: glucose → lactic acid (+ some energy). In yeast and plants: glucose → ethanol + carbon dioxide (+ some energy).',
          'Anaerobic respiration releases much less energy than aerobic respiration because glucose is not fully broken down.',
        ],
      },
      {
        heading: 'Exercise, oxygen debt and metabolism',
        icon: 'heart',
        bullets: [
          'Exercise: heart rate, breathing rate and breath depth increase so more oxygen and glucose reach muscle cells and carbon dioxide is removed.',
          'If oxygen supply is too low, muscles respire anaerobically and lactic acid builds up, creating an oxygen debt. Lactic acid causes muscle fatigue and cramps.',
          'Recovery: after exercise, panting and a faster heartbeat deliver extra oxygen to oxidise lactic acid in the liver into carbon dioxide and water.',
          'Metabolism is the sum of all the chemical reactions in a cell or organism. Examples: making lipids from glycerol and fatty acids; making amino acids and proteins from glucose and nitrate ions; breaking down excess proteins into urea in the liver (excreted in urine); converting glucose to starch or glycogen. All are controlled by enzymes.',
        ],
      },
    ],
    terms: [
      { term: 'Photosynthesis', meaning: 'The endothermic reaction in plants that uses light energy to make glucose and oxygen from carbon dioxide and water.' },
      { term: 'Limiting factor', meaning: 'The factor in shortest supply that stops a process increasing any further.' },
      { term: 'Aerobic respiration', meaning: 'Respiration with oxygen that releases a lot of energy: glucose + oxygen → carbon dioxide + water.' },
      { term: 'Anaerobic respiration', meaning: 'Respiration without oxygen that releases less energy; products are lactic acid (animals) or ethanol + CO₂ (yeast).' },
      { term: 'Oxygen debt', meaning: 'The extra oxygen needed after exercise to break down lactic acid.' },
      { term: 'Lactic acid', meaning: 'The product of anaerobic respiration in animals that causes muscle fatigue and cramps.' },
      { term: 'Metabolism', meaning: 'The sum of all the chemical reactions in a cell or organism.' },
      { term: 'Glycogen', meaning: 'The storage carbohydrate for glucose in animals and some plants.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Aerobic vs anaerobic respiration',
      note: 'Both release energy, but aerobic respiration releases much more energy per glucose molecule.',
      leftLabel: 'Aerobic (with oxygen)',
      left: ['glucose + oxygen → carbon dioxide + water', 'Releases a lot of energy', 'Happens mainly in the mitochondria', 'Used for most everyday activities and long exercise'],
      rightLabel: 'Anaerobic (without oxygen)',
      right: ['Animals: glucose → lactic acid', 'Yeast and plants: glucose → ethanol + carbon dioxide', 'Releases only a little energy', 'Causes oxygen debt in animals; used in bread and beer making'],
    },
    phrases: [
      'Photosynthesis is endothermic because it takes in energy from light to convert carbon dioxide and water into glucose and oxygen.',
      'The graph levels off because another factor, such as temperature or carbon dioxide concentration, has become limiting.',
      'Anaerobic respiration releases less energy because glucose is not completely broken down.',
      'An oxygen debt builds up because lactic acid must be oxidised to carbon dioxide and water using extra oxygen.',
      'Metabolism includes all the chemical reactions in a cell, such as building proteins from amino acids.',
    ],
    mistakes: [
      'Writing the wrong products for photosynthesis (it is glucose and oxygen, not carbon dioxide and water).',
      'Saying anaerobic respiration releases no energy — it releases a small amount.',
      'Saying plants photosynthesise at night — they respire all the time but only photosynthesise in light.',
      'Saying the flat part of a limiting-factor graph means photosynthesis has stopped — it means another factor is limiting.',
    ],
    sources: [...BIO, BBC_COMBINED],
  },

  // =====================================================================
  // Biology Paper 2 (AQA 8461)
  // =====================================================================
  'ko-bio-homeo': {
    overview: 'The nervous and endocrine systems keep conditions inside the body steady. They control reflexes, blood glucose, water balance, temperature and reproduction.',
    bigQuestion: 'How does the body detect and respond to changes inside and outside it?',
    sections: [
      {
        heading: 'The nervous system',
        icon: 'zap',
        bullets: [
          'Homeostasis is the regulation of the internal conditions of a cell or organism to keep conditions optimal for enzymes, despite changes inside and outside the body. It controls blood glucose, body temperature and water and ion levels.',
          'Receptors detect stimuli. Electrical impulses travel along sensory neurones to the central nervous system (brain and spinal cord); relay neurones pass impulses inside the CNS; motor neurones carry impulses to effectors (muscles or glands).',
          'Neurones are covered by a myelin sheath for insulation and faster transmission.',
          'A synapse is a gap between two neurones. A nerve impulse triggers the release of a chemical (neurotransmitter) that diffuses across the gap and triggers a new impulse in the next neurone.',
        ],
      },
      {
        heading: 'Reflexes, the brain and the eye (Triple)',
        icon: 'eye',
        bullets: [
          'A reflex arc is an automatic, rapid response that protects the body: stimulus → receptor → sensory neurone → relay neurone in the spinal cord → motor neurone → effector → response. It does not pass through the conscious brain, so it is fast.',
          'Triple: the brain has three regions — the cerebral cortex (conscious thought, memory and language), the cerebellum (balance and coordination) and the brain stem (breathing, heart rate and swallowing). Brain function is studied using MRI scans, electrical stimulation and patients with brain damage.',
          'Triple: light passes through the cornea, lens and vitreous humour to focus on the retina, where rods and cones detect light. The iris controls the pupil diameter.',
          'To focus on a near object, the ciliary muscles contract and the suspensory ligaments go slack, so the lens becomes fatter (more curved). Long-sightedness is corrected with convex lenses.',
        ],
      },
      {
        heading: 'The endocrine system, blood glucose and temperature',
        icon: 'chart-column',
        bullets: [
          'The endocrine system uses hormones carried in the blood to target organs. The pituitary gland is a "master gland" that releases hormones which control other glands, for example ADH and FSH/LH.',
          'Blood glucose control: after a meal, the pancreas releases insulin, which causes liver and muscle cells to take up glucose and store it as glycogen, lowering blood glucose. Higher: when blood glucose is low, the pancreas releases glucagon, which makes the liver break down glycogen into glucose.',
          'Triple: body temperature is controlled by the thermoregulatory centre in the brain, which monitors blood temperature and receives signals from receptors in the skin. Human body temperature is kept near 37 °C.',
          'Too hot: vasodilation (blood vessels near the skin widen) and more sweating (evaporation cools the body). Too cold: vasoconstriction, shivering (muscles contract and release energy from respiration) and less sweat.',
        ],
      },
      {
        heading: 'Reproduction hormones and fertility (Triple & Higher)',
        icon: 'heart',
        bullets: [
          'FSH causes eggs to mature in the ovaries and stimulates oestrogen release; oestrogen thickens the uterus lining; LH triggers ovulation; progesterone maintains the uterus lining. Higher: oestrogen and progesterone inhibit FSH and LH in negative feedback.',
          'Contraception: hormonal methods (oral contraceptive pill containing oestrogen and/or progesterone, injection, implant, patch) stop FSH or LH so eggs are not released. Barrier methods (condoms, diaphragm) stop sperm reaching the egg; sterilisation is permanent and abstinence avoids sex. The pill does not protect against sexually transmitted infections.',
          'Higher: fertility treatments — clomifene makes more FSH and LH to stimulate ovulation; IVF collects eggs, fertilises them in a lab, incubates embryos and inserts them into the uterus. Fertility treatments raise the chance of multiple births.',
        ],
      },
      {
        heading: 'Water balance, plant hormones and required practicals (Triple)',
        icon: 'target',
        bullets: [
          'ADH from the pituitary gland increases water reabsorption in the kidney tubules when the body is dehydrated, producing a small volume of concentrated urine.',
          'Excess amino acids are broken down in the liver (deamination) to form ammonia, which is converted to urea and excreted in urine.',
          'Auxins control growth responses: they accumulate on the shaded side of shoots (phototropism, shoots grow towards light) and on the lower side of roots (gravitropism, roots grow downwards). Gibberellins stimulate seed germination and stem growth; ethene stimulates fruit ripening and cell division.',
          'Required Practical 7: measure reaction time using a ruler-drop test with a partner; repeat, calculate the mean and consider factors that affect reaction time. Required Practical 8 (Triple): investigate the effect of light or gravity on newly germinated seedlings.',
        ],
      },
    ],
    terms: [
      { term: 'Homeostasis', meaning: 'The regulation of internal conditions to keep conditions optimal for enzymes.' },
      { term: 'Reflex arc', meaning: 'The automatic pathway from stimulus to response that does not involve conscious thought.' },
      { term: 'Synapse', meaning: 'The gap between two neurones across which a chemical neurotransmitter diffuses.' },
      { term: 'Accommodation', meaning: 'The eye adjusting its lens shape to focus on near or far objects.' },
      { term: 'Insulin', meaning: 'A hormone that lowers blood glucose by making liver and muscle cells store glucose as glycogen.' },
      { term: 'Glucagon', meaning: 'A hormone that raises blood glucose by making the liver break down glycogen.' },
      { term: 'Progesterone', meaning: 'A hormone that maintains the lining of the uterus.' },
      { term: 'ADH', meaning: 'Anti-diuretic hormone: increases water reabsorption in the kidneys.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'A reflex arc',
      note: 'The pathway is rapid and automatic because it passes through the spinal cord, not the conscious brain.',
      steps: [
        { label: 'Stimulus', note: 'For example, touching something hot' },
        { label: 'Receptor', note: 'Detects the stimulus in the skin' },
        { label: 'Sensory neurone', note: 'Carries the impulse to the spinal cord' },
        { label: 'Relay neurone', note: 'Passes the impulse through the CNS' },
        { label: 'Motor neurone', note: 'Carries the impulse to the effector' },
        { label: 'Effector → response', note: 'Muscle contracts and the hand pulls away' },
      ],
    },
    phrases: [
      'The reflex arc is fast because the impulse passes through the spinal cord and does not need to go to the conscious brain.',
      'When blood glucose is too high, the pancreas releases insulin, which makes the liver convert glucose into glycogen.',
      'In negative feedback, a rise in oestrogen inhibits FSH, which stops more eggs from maturing.',
      'More ADH is released when the blood is too concentrated, so more water is reabsorbed and a smaller volume of concentrated urine is produced.',
      'Shivering warms the body because muscle contractions release energy from respiration.',
    ],
    mistakes: [
      'Putting the relay neurone before the sensory neurone in a reflex arc.',
      'Confusing insulin with glucagon: insulin lowers blood glucose; glucagon raises it.',
      'Saying hormones travel along neurones — hormones travel in the blood.',
      'Saying vasodilation cools the body — sweating cools the body; vasodilation brings blood closer to the surface to transfer energy to the surroundings.',
    ],
    sources: [...BIO, BBC_COMBINED],
  },

  'ko-bio-inherit': {
    overview: 'Genes pass from parents to offspring through gametes. Variation, natural selection and human selection shape the characteristics of living things.',
    bigQuestion: 'How is genetic information inherited, how does variation arise, and how does evolution happen?',
    sections: [
      {
        heading: 'Reproduction and meiosis',
        icon: 'repeat',
        bullets: [
          'Sexual reproduction involves gametes joining in fertilisation, so the offspring get a mixture of both parents\' genes and are genetically different (variation).',
          'Asexual reproduction makes clones from one parent with no fusion of gametes — it is fast and needs only one parent, but all offspring are identical and may share weaknesses.',
          'Meiosis produces gametes (sperm, egg, pollen) with half the normal number of chromosomes. The parent cell has 46 chromosomes; meiosis makes four cells, each with 23 chromosomes (one from each pair).',
        ],
      },
      {
        heading: 'DNA, genes and inheritance',
        icon: 'dna',
        bullets: [
          'Genes are lengths of DNA that code for proteins. Chromosomes are long coils of DNA in the nucleus. The human genome is the complete set of genetic material of a human. Humans have 46 chromosomes in 23 pairs.',
          'Triple & Higher: DNA is a double helix with two strands held together by hydrogen bonds between complementary bases: A pairs with T, and C pairs with G.',
          'A gene codes for a protein: the DNA base sequence gives the amino acid sequence in protein synthesis (transcription and translation). Mutations change the base sequence and can alter the protein, sometimes changing the phenotype.',
          'Sex determination: human sex chromosomes are XX (female) or XY (male). A Punnett square shows a 50% chance of a boy or a girl.',
        ],
      },
      {
        heading: 'Punnett squares and inherited disorders',
        icon: 'chart-column',
        bullets: [
          'Genetic inheritance: each parent gives one allele of each gene. Use a Punnett square to predict the probability of each phenotype, for example a cross between two heterozygous (Bb) parents gives a 25% chance of a recessive homozygous (bb) offspring.',
          'Inherited disorders: polydactyly (extra fingers or toes) is caused by a dominant allele; cystic fibrosis (thick mucus in the lungs and pancreas) is caused by a recessive allele.',
          'Both can affect the lives of patients and their families. Genetic testing and embryo screening raise ethical questions.',
        ],
      },
      {
        heading: 'Variation, evolution and selective breeding',
        icon: 'target',
        bullets: [
          'Variation can be genetic (caused by alleles, mutation or meiosis), environmental (diet, exercise, temperature) or a combination of both. Mutations are random changes in DNA.',
          'Evolution by natural selection: variation exists in a population; some variants are better adapted; these individuals survive and reproduce; they pass on the advantageous alleles; over many generations the population changes.',
          'Evidence includes fossils, antibiotic resistance in bacteria and the similarity of species.',
          'Selective breeding: humans choose parents with desirable characteristics, breed them and repeat over generations. Examples: dogs, cattle, crops. Risks include inbreeding and reduced genetic variation.',
          'Genetic engineering: genes from one organism are cut out with enzymes and inserted into another, for example insulin-producing bacteria and insect-resistant crops. Risks include engineered genes spreading into wild populations.',
        ],
      },
      {
        heading: 'Cloning, Darwin and classification (Triple)',
        icon: 'layers',
        bullets: [
          'Adult cell cloning: a body cell nucleus is put into an empty egg cell, which is stimulated to divide and implanted into a surrogate. Plant cloning uses cuttings or tissue culture (cells grown on agar with nutrients and hormones).',
          'Cloning is fast and preserves good traits, but may reduce genetic variation.',
          'Darwin\'s theory of evolution by natural selection was supported by Wallace, who studied warning colouration. Lamarck thought characteristics acquired during an organism\'s life could be inherited (now shown to be wrong).',
          'Speciation happens when populations become reproductively isolated and evolve differently until they can no longer interbreed.',
          'Antibiotic resistance: bacteria that resist an antibiotic survive and reproduce, passing on resistance alleles. Classification: Linnaeus used binomial names (genus + species); the three-domain system is Bacteria, Archaea and Eukaryota.',
        ],
      },
    ],
    terms: [
      { term: 'Meiosis', meaning: 'Cell division that produces four gametes, each with half the normal number of chromosomes.' },
      { term: 'Gene', meaning: 'A length of DNA that codes for a protein.' },
      { term: 'Allele', meaning: 'A different version of a gene.' },
      { term: 'Dominant', meaning: 'An allele that controls the phenotype even when only one copy is present.' },
      { term: 'Recessive', meaning: 'An allele that controls the phenotype only when two copies are present.' },
      { term: 'Punnett square', meaning: 'A grid used to predict the possible genotypes of offspring.' },
      { term: 'Natural selection', meaning: 'Organisms better adapted to their environment survive and reproduce, passing on advantageous alleles.' },
      { term: 'Genetic engineering', meaning: 'Transferring a gene from one organism to another.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Dominant vs recessive alleles',
      note: 'Use capital letters for dominant alleles and lower-case letters for recessive alleles.',
      leftLabel: 'Dominant allele',
      left: ['Shows in the phenotype with one or two copies', 'Example: polydactyly (B = extra digits)', 'BB and Bb both show the characteristic', 'Two heterozygous parents: 75% show the dominant trait'],
      rightLabel: 'Recessive allele',
      right: ['Shows only when both copies are recessive (bb)', 'Example: cystic fibrosis', 'Bb carriers do not show the disorder', 'Two heterozygous parents: 25% chance of bb offspring'],
    },
    phrases: [
      'The offspring has a 25% chance of cystic fibrosis because both parents are heterozygous and there is one bb combination in the Punnett square.',
      'Bacteria with the resistance allele survive the antibiotic and reproduce, so the frequency of resistance increases in the population.',
      'Selective breeding reduces genetic variation because closely related organisms are bred together.',
      'Human insulin can be made by genetic engineering: the human insulin gene is cut out and inserted into a bacterium.',
      'Meiosis produces gametes with 23 chromosomes so that fertilisation restores the diploid number of 46.',
    ],
    mistakes: [
      'Saying mitosis produces gametes — meiosis does.',
      'Confusing dominant with "most common" — dominant describes which allele is expressed.',
      'Writing genotypes without both alleles (for example B instead of Bb).',
      'Saying natural selection is "the strongest survive" — it is those best adapted to the environment who survive and reproduce.',
    ],
    sources: [...BIO, BBC_COMBINED],
  },

  'ko-bio-eco': {
    overview: 'Ecosystems are built from communities of organisms that depend on each other and on their environment. Energy flows through food chains and nutrients cycle back to the soil.',
    bigQuestion: 'How do organisms depend on each other and their environment, and how can we measure and protect ecosystems?',
    sections: [
      {
        heading: 'Ecosystems and interdependence',
        icon: 'layers',
        bullets: [
          'An ecosystem is the living organisms and the non-living parts of their environment. A community is all the organisms of different species that live in a habitat. A population is all the organisms of one species in a habitat.',
          'Abiotic (non-living) factors: light intensity, temperature, moisture, soil pH and the wind. Biotic (living) factors: food and predators, competition, disease and decomposers.',
          'Interdependence: each species depends on others for food, shelter and pollination. A predator-prey graph shows peaks in the prey followed by peaks in the predator.',
          'Required Practical 9: measure population size using a quadrat placed at random (use a random number generator); count and repeat, then estimate: mean count per quadrat × total area ÷ area of one quadrat. Use a transect line to investigate distribution across a habitat.',
        ],
      },
      {
        heading: 'Adaptations',
        icon: 'target',
        bullets: [
          'Structural adaptations (body shape, teeth, fur, claws), behavioural adaptations (migration, courtship displays, defensive behaviour) and functional adaptations (metabolism, venom, temperature control) help organisms survive.',
          'Extremophiles live in extreme environments such as hot springs and deep oceans.',
          'Explain adaptations by linking the feature to the benefit: for example, "large ears give a large surface area for heat loss, which cools the animal".',
        ],
      },
      {
        heading: 'Feeding relationships and cycles',
        icon: 'repeat',
        bullets: [
          'Triple: trophic levels begin with producers (1st level), then primary consumers, secondary consumers and tertiary consumers.',
          'Only about 10% of biomass is passed to the next level; the rest is lost in respiration, movement and waste. This is why food chains are short and biomass pyramids get smaller upwards.',
          'The water cycle: evaporation from seas and lakes, transpiration from plants, condensation to form clouds, then precipitation.',
          'The carbon cycle: CO₂ is taken in by photosynthesis; carbon passes along food chains; respiration releases CO₂; decomposers break down dead material and return CO₂; combustion of fossil fuels releases CO₂; fossilisation locks carbon away.',
        ],
      },
      {
        heading: 'Decomposition and required practical 10 (Triple)',
        icon: 'flask-conical',
        bullets: [
          'Decomposers (bacteria and fungi) break down dead organisms and waste, leaving minerals in the soil.',
          'They work faster when the temperature is higher and there is more moisture and oxygen.',
          'Required Practical 10: milk + lipase changes pH as fat is broken into fatty acids; measure pH with a pH meter or indicator and record the time for the colour change.',
          'Decay in the required practical is faster when the temperature is higher and the pH is at the optimum for lipase.',
        ],
      },
      {
        heading: 'Biodiversity, human impact and food security',
        icon: 'chart-column',
        bullets: [
          'Biodiversity is the variety of all species and the range of alleles in a population. It is maintained by breeding programmes in zoos, protected areas, seed banks, replanting hedgerows and field margins, and sustainable fishing quotas.',
          'Human impacts: global warming (rising CO₂ and methane, rising sea levels, changing distribution); waste management (landfill and pollution); land use (building, quarrying, farming); deforestation (habitat loss, CO₂ increase, soil erosion).',
          'Biogas from anaerobic digestion of waste is a renewable energy source.',
          'Triple: food security is having enough food for everyone. Farming techniques to increase yield include intensive farming, hydroponics and selective breeding. Sustainable fishing uses fishing quotas and mesh sizes. Biotechnology uses bacteria to make food (for example mycoprotein).',
          'Triple: environmental change can affect the distribution of species. Monitor it using quadrats, transects and satellite data, and use indicator species such as lichens for air pollution and mayfly larvae for clean water.',
        ],
      },
    ],
    terms: [
      { term: 'Ecosystem', meaning: 'The living organisms and the non-living parts of their environment.' },
      { term: 'Community', meaning: 'All the organisms of different species that live in a habitat.' },
      { term: 'Population', meaning: 'All the organisms of one species in a habitat.' },
      { term: 'Abiotic factor', meaning: 'A non-living factor that affects a community, such as light intensity or temperature.' },
      { term: 'Biotic factor', meaning: 'A living factor that affects a community, such as predators or competition.' },
      { term: 'Trophic level', meaning: 'A feeding level in a food chain, starting with producers.' },
      { term: 'Quadrat', meaning: 'A square frame placed at random to sample the organisms in an area.' },
      { term: 'Biodiversity', meaning: 'The variety of all species and the range of alleles in a population.' },
    ],
    diagram: {
      kind: 'cycle',
      title: 'The carbon cycle',
      note: 'Carbon moves between the atmosphere, living things, the soil and fossil fuels.',
      steps: [
        { label: 'Carbon dioxide in the air', note: 'About 0.04% of the atmosphere' },
        { label: 'Photosynthesis', note: 'Producers take in CO₂ to make glucose' },
        { label: 'Feeding along food chains', note: 'Carbon passes from one organism to the next' },
        { label: 'Respiration', note: 'Plants and animals release CO₂' },
        { label: 'Decomposers', note: 'Break down dead material and return CO₂ and minerals' },
        { label: 'Combustion', note: 'Burning fossil fuels releases stored carbon as CO₂' },
      ],
    },
    phrases: [
      'The quadrat must be placed at random because this makes the sample representative and avoids bias.',
      'Only about 10% of the biomass passes to the next trophic level because energy is lost in respiration, movement and waste.',
      'Decomposers work faster at higher temperatures because their enzymes work faster, so they break down waste more quickly.',
      'Deforestation reduces biodiversity because it destroys habitats and reduces the variety of species.',
      'Predator numbers rise after prey numbers rise because there is more food available.',
    ],
    mistakes: [
      'Saying energy is lost as "waste" only — energy is also lost in respiration and movement.',
      'Forgetting to multiply by the total area divided by the quadrat area when estimating a population.',
      'Saying food chains start with the Sun — they start with a producer; the Sun is the source of energy.',
      'Confusing abiotic and biotic factors.',
    ],
    sources: [...BIO, BBC_COMBINED],
  },

  // =====================================================================
  // Physics Paper 1 (AQA 8463)
  // =====================================================================
  'ko-phys-energy': {
    overview: 'Energy is stored in different ways and can be transferred, but never created or destroyed. Calculations let you track every joule.',
    bigQuestion: 'Where does energy come from, where does it go, and how can we calculate and compare energy transfers?',
    sections: [
      {
        heading: 'Energy stores and pathways',
        icon: 'zap',
        bullets: [
          'The 8 energy stores: kinetic, gravitational potential, elastic potential, chemical, thermal (internal), magnetic, electrostatic and nuclear.',
          'The 4 energy transfer pathways: by heating, by waves (radiation), by electrical work (current) and by mechanical work (forces).',
          'Describe a transfer as "energy is transferred from [store A] to [store B] by [pathway]".',
        ],
      },
      {
        heading: 'Conservation and dissipation',
        icon: 'repeat',
        bullets: [
          'Conservation of energy: energy cannot be created or destroyed, only transferred usefully, stored or dissipated. The total energy of a closed system does not change.',
          'Dissipation: some energy is always transferred to the surroundings by heating, where it spreads out and becomes less useful (wasted).',
          'Useful devices reduce unwanted transfers — lubricants reduce friction, insulation reduces conduction, and a lower thermal conductivity means a slower rate of energy transfer.',
        ],
      },
      {
        heading: 'Energy calculations',
        icon: 'chart-column',
        bullets: [
          'Kinetic energy: KE = ½ m v². Gravitational potential energy: GPE = m g h (g = 9.8 N/kg). Elastic potential energy: Ee = ½ k e².',
          'Power is the rate of energy transfer or work done: P = E ÷ t and P = W ÷ t. The watt (W) is an energy transfer of 1 joule per second.',
          'Efficiency = useful output energy transfer ÷ total input energy transfer (× 100%). It can also be useful power output ÷ total power input.',
          'Efficiency can never be more than 100%; the rest is wasted (often by heating). Give units with every value: J, N/kg, m/s, W.',
        ],
      },
      {
        heading: 'Energy resources',
        icon: 'layers',
        bullets: [
          'Non-renewable resources (coal, oil, gas, nuclear) will run out and damage the environment (carbon dioxide, acid rain, nuclear waste) but are reliable and produce large amounts of energy.',
          'Renewable resources (solar, wind, hydroelectric, tidal, wave, geothermal, biomass) are replenished and do not release carbon dioxide in use, but are often unreliable (weather dependent), need large areas or have visual and noise impacts.',
          'Evaluate them by reliability, cost, environmental impact and energy density.',
        ],
      },
      {
        heading: 'Required practical: thermal insulators',
        icon: 'clipboard-check',
        bullets: [
          'Wrap a container (for example a beaker or copper can) in different materials, fill with hot water, record the temperature every minute and plot cooling curves.',
          'The material with the slowest cooling is the best insulator (lowest thermal conductivity).',
          'Control the volume of water, starting temperature and thickness of material. Repeat and calculate a mean to reduce random error.',
        ],
      },
    ],
    terms: [
      { term: 'Kinetic energy', meaning: 'The energy store of a moving object: KE = ½ m v².' },
      { term: 'Gravitational potential energy', meaning: 'The energy store of an object raised above the ground: GPE = m g h.' },
      { term: 'Elastic potential energy', meaning: 'The energy stored in a stretched or squashed spring: Ee = ½ k e².' },
      { term: 'Dissipation', meaning: 'Energy spreading out to the surroundings by heating so it becomes less useful.' },
      { term: 'Power', meaning: 'The rate of energy transfer or work done, P = E ÷ t, measured in watts.' },
      { term: 'Efficiency', meaning: 'Useful output energy transfer ÷ total input energy transfer, often written as a percentage.' },
      { term: 'Renewable resource', meaning: 'An energy resource that is replenished naturally, such as wind or solar.' },
      { term: 'Thermal conductivity', meaning: 'A measure of how quickly energy is conducted through a material.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Energy transfer in a torch',
      note: 'Every transfer ends with some energy dissipated to the surroundings by heating.',
      steps: [
        { label: 'Chemical store', note: 'In the battery' },
        { label: 'Electrical pathway', note: 'Current flows through the circuit' },
        { label: 'Thermal and light stores', note: 'In the lamp and surroundings' },
        { label: 'Useful output', note: 'Light (radiation) — the rest is wasted heat' },
      ],
    },
    phrases: [
      'Energy is transferred from the kinetic store of the car to the thermal store of the brakes and surroundings by heating.',
      'The Sankey diagram shows that 30 J is usefully transferred and 70 J is dissipated to the surroundings, so the efficiency is 30%.',
      'Wind power is renewable, but it is unreliable because it depends on the weather.',
      'The insulation with the lowest thermal conductivity is best because it reduces the rate of energy transfer by conduction.',
    ],
    mistakes: [
      'Forgetting to square the velocity in KE = ½ m v².',
      'Using the wrong unit for mass (it must be in kg) or velocity (m/s).',
      'Writing efficiency as more than 100% — energy is always wasted.',
      'Saying energy is "lost" — energy is conserved; it is dissipated or transferred to the surroundings.',
    ],
    sources: [...PHYS, BBC_COMBINED],
  },

  'ko-phys-electricity': {
    overview: 'Charge, current and potential difference describe how circuits work. Rules for series and parallel circuits, mains safety and power calculations explain how electricity is used safely.',
    bigQuestion: 'How do current, potential difference and resistance behave in circuits, and how do we use mains electricity safely?',
    sections: [
      {
        heading: 'Charge, current and potential difference',
        icon: 'zap',
        bullets: [
          'Electric current is the rate of flow of electrical charge: I = Q ÷ t, so charge Q = I × t (charge in coulombs, C).',
          'Potential difference (p.d.) is the energy transferred per unit charge: V = E ÷ Q (1 volt = 1 joule per coulomb).',
          'Resistance R = V ÷ I (in ohms, Ω).',
          'Circuit symbols must be drawn correctly: cell, battery, switch, lamp, resistor, variable resistor, diode, LED, LDR, thermistor, voltmeter (in parallel), ammeter (in series), motor and fuse.',
        ],
      },
      {
        heading: 'Resistance and I–V characteristics',
        icon: 'chart-column',
        bullets: [
          'Resistance of a wire increases with length and temperature, and decreases as the cross-sectional area increases (a thicker wire has less resistance).',
          'Ohm\'s law: for an ohmic resistor at constant temperature, current is directly proportional to p.d., so the I–V graph is a straight line through the origin.',
          'I–V graphs: filament lamp — S-shaped curve because resistance increases as the filament gets hotter; diode — current flows one way only.',
          'Thermistors: resistance decreases as temperature increases. LDRs: resistance decreases as light intensity increases.',
          'Required Practicals 1 and 2: (1) resistance of a wire at constant temperature — ammeter in series, voltmeter in parallel, R = V ÷ I; resistance is directly proportional to length. (2) I–V characteristics — record current as p.d. is varied for a filament lamp, a diode and a resistor.',
        ],
      },
      {
        heading: 'Series and parallel circuits',
        icon: 'workflow',
        bullets: [
          'Series circuits: the current is the same everywhere; the total p.d. is shared between components (the sum of the p.d.s equals the supply p.d.); total resistance = R₁ + R₂ + …',
          'Parallel circuits: the p.d. is the same across every branch; the current from the supply splits between branches (sum of branch currents = supply current).',
          'Total resistance in parallel is less than the smallest individual resistor, and adding branches lowers the total resistance.',
          'Required Practical 3: resistance in series and parallel — add resistors and measure total resistance for each combination.',
        ],
      },
      {
        heading: 'Mains electricity and safety',
        icon: 'triangle-alert',
        bullets: [
          'UK mains supply is alternating current (a.c.), about 230 V and 50 Hz: the current repeatedly changes direction. Cells and batteries supply direct current (d.c.): current flows one way only.',
          'Three-core cable: live wire (brown) carries the 230 V alternating p.d. from the supply; neutral wire (blue) carries current away and is at about 0 V; earth wire (green and yellow) connects the metal case to the ground.',
          'The live wire and the fuse (or circuit breaker) protect the user: a fault to earth causes a large current that melts the fuse and disconnects the live wire, preventing electric shock.',
          'A fuse should be rated just above the normal current for the appliance. Double-insulated appliances have no earth wire because the case is an insulator.',
        ],
      },
      {
        heading: 'Power, the National Grid and static electricity',
        icon: 'repeat',
        bullets: [
          'Electrical power: P = V I. Energy transferred: E = P t = V I t. Higher: P = I² R and P = V² ÷ R.',
          'The National Grid is a system of cables and transformers linking power stations to consumers. Step-up transformers raise the p.d. to very high values (for example 400 kV) so the current is smaller and less energy is wasted as heat in the cables; step-down transformers reduce the p.d. to safe levels (230 V) for homes.',
          'Static electricity: insulating materials become charged when electrons are transferred by friction. A plastic rod rubbed with a cloth becomes negatively charged (gains electrons); the cloth becomes positively charged.',
          'Like charges repel; opposite charges attract. Sparks happen when charge jumps to an earthed conductor — earthing straps prevent sparks in fuel tankers and during refuelling.',
          'Electric fields: field lines go from positive to negative and are strongest near the charged object. Sparks and shocks occur when the field is strong enough to make charge jump.',
        ],
      },
    ],
    terms: [
      { term: 'Current', meaning: 'The rate of flow of electrical charge, I = Q ÷ t, measured in amperes.' },
      { term: 'Potential difference', meaning: 'The energy transferred per unit charge, measured in volts.' },
      { term: 'Resistance', meaning: 'How hard it is for current to flow: R = V ÷ I, measured in ohms.' },
      { term: 'Ohm\'s law', meaning: 'For an ohmic resistor at constant temperature, current is directly proportional to p.d.' },
      { term: 'Thermistor', meaning: 'A resistor whose resistance decreases as temperature increases.' },
      { term: 'Alternating current', meaning: 'Current that repeatedly changes direction, such as UK mains electricity.' },
      { term: 'Fuse', meaning: 'A safety device that melts and breaks the circuit when the current is too large.' },
      { term: 'National Grid', meaning: 'The network of cables and transformers that carries electricity from power stations to homes.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Series vs parallel circuits',
      note: 'Use the rules to predict readings and explain brightness.',
      leftLabel: 'Series',
      left: ['Same current everywhere', 'Potential difference is shared between components', 'Total resistance = R₁ + R₂ + …', 'If one component breaks, the whole circuit stops'],
      rightLabel: 'Parallel',
      right: ['Potential difference is the same across every branch', 'Supply current splits between branches', 'Total resistance is less than the smallest resistor', 'Each branch works independently'],
    },
    phrases: [
      'In series the current is the same everywhere, so the ammeter reads the same on both sides of the lamp.',
      'In parallel the potential difference across each branch is the same as the supply, so both lamps receive 230 V.',
      'The resistance of the filament lamp increases as the p.d. rises because the filament gets hotter, so the I–V graph curves.',
      'Step-up transformers reduce the current in the transmission cables, so less energy is wasted as heat by resistance.',
      'The fuse melts when a fault to earth causes a large current, which disconnects the live wire and protects the user from shock.',
    ],
    mistakes: [
      'Placing an ammeter in parallel or a voltmeter in series — ammeters go in series and voltmeters in parallel.',
      'Saying current is "used up" in a series circuit.',
      'Saying total resistance in parallel is bigger than the individual resistors — it is smaller.',
      'Saying the neutral wire is at 230 V — the live wire is at 230 V relative to earth.',
    ],
    sources: [...PHYS, BBC_COMBINED],
  },

  'ko-phys-particles': {
    overview: 'The particle model explains solids, liquids and gases. Density, specific heat capacity and latent heat describe how much energy a substance stores or needs.',
    bigQuestion: 'How does the arrangement and energy of particles explain the properties of matter and changes of state?',
    sections: [
      {
        heading: 'Particle model and states',
        icon: 'layers',
        bullets: [
          'Solids: particles in a regular lattice, close together, vibrating about fixed positions. Liquids: particles close together but randomly arranged, able to slide. Gases: particles far apart, randomly arranged, moving quickly in all directions.',
          'Solids keep a fixed shape and volume (strong forces of attraction); liquids keep a fixed volume but take the shape of the container; gases have no fixed shape or volume and can be compressed because there are large spaces between particles.',
          'Changes of state: melting, freezing, boiling/evaporating, condensing and subliming. They are physical changes: mass is conserved and the substance can change back.',
        ],
      },
      {
        heading: 'Density and Required Practical: measuring density',
        icon: 'scale',
        bullets: [
          'Density: ρ = m ÷ V (kg/m³ or g/cm³; 1 g/cm³ = 1000 kg/m³). Density is related to how closely the particles are packed together.',
          'Measure mass with a balance. For a regular solid measure length × width × height with a ruler.',
          'For an irregular solid use a displacement can to measure the volume of water displaced. For a liquid measure the mass of a measuring cylinder before and after adding a measured volume of liquid.',
          'Take repeats and calculate a mean to reduce random error; read the volume at eye level to avoid parallax.',
        ],
      },
      {
        heading: 'Internal energy, specific heat capacity and latent heat',
        icon: 'zap',
        bullets: [
          'Internal energy is the total kinetic energy and potential energy of all the particles in a system. Heating increases internal energy, either raising the temperature or changing the state.',
          'Specific heat capacity (c) is the energy needed to raise the temperature of 1 kg of a substance by 1 °C: E = m c Δθ.',
          'Specific latent heat (L) is the energy needed to change the state of 1 kg of a substance with no change in temperature: E = m L.',
          'Latent heat of fusion is for melting and freezing; latent heat of vaporisation is for boiling and condensing.',
          'Required Practical: determine specific heat capacity. Use a metal block with holes for an immersion heater and a thermometer, measure its mass, insulate it well, supply energy for a measured time (E = P t), record the initial and final temperature, then use c = E ÷ (m Δθ).',
        ],
      },
      {
        heading: 'Heating graphs and gas pressure',
        icon: 'chart-column',
        bullets: [
          'Heating and cooling graphs: during a change of state the temperature stays constant (flat sections) even though energy is still being transferred. The sloping sections show the temperature change of a single state: the specific heat capacity relates to the slopes and the latent heat relates to the flat parts.',
          'Gas particles move randomly and collide with the walls of the container. Each collision exerts a force, so the total force per unit area is the pressure.',
          'Raising the temperature makes particles move faster → more frequent and harder collisions → pressure rises. Reducing the volume brings particles closer together → more frequent collisions → pressure rises.',
          'For a fixed mass of gas at constant temperature: p₁ V₁ = p₂ V₂ (use the same units on both sides).',
          'Doing work on a gas (for example compressing it) transfers energy to the gas and increases its internal energy, so its temperature rises (this is why a bicycle pump gets warm).',
        ],
      },
    ],
    terms: [
      { term: 'Density', meaning: 'Mass per unit volume: ρ = m ÷ V.' },
      { term: 'Internal energy', meaning: 'The total kinetic and potential energy of all the particles in a system.' },
      { term: 'Specific heat capacity', meaning: 'The energy needed to raise the temperature of 1 kg of a substance by 1 °C.' },
      { term: 'Specific latent heat', meaning: 'The energy needed to change the state of 1 kg of a substance with no change in temperature.' },
      { term: 'Latent heat of fusion', meaning: 'The energy needed to melt 1 kg of a solid, or released when it freezes.' },
      { term: 'Latent heat of vaporisation', meaning: 'The energy needed to boil 1 kg of a liquid, or released when it condenses.' },
      { term: 'Gas pressure', meaning: 'The total force exerted by gas particles colliding with a surface, per unit area.' },
    ],
    diagram: {
      kind: 'bars',
      title: 'Specific latent heat of water (J/kg)',
      note: 'Vaporising water needs about 6.8 times more energy than melting the same mass of ice, because the latent heat of vaporisation is much larger.',
      bars: [
        { label: 'Fusion (melting ice)', value: 334000, hint: '3.34 × 10⁵ J/kg' },
        { label: 'Vaporisation (boiling water)', value: 2260000, hint: '2.26 × 10⁶ J/kg' },
      ],
    },
    phrases: [
      'The temperature stays constant during melting because the energy is used to break the forces between the particles, not to increase their kinetic energy.',
      'The bubbles get bigger when the volume increases because the gas pressure is lower inside the bubbles than outside.',
      'Density is measured by dividing the mass of the irregular solid by the volume of water it displaces.',
      'A bicycle pump gets warm because doing work on the gas transfers energy to it, increasing its internal energy.',
    ],
    mistakes: [
      'Forgetting to convert g/cm³ to kg/m³ (multiply by 1000).',
      'Saying temperature rises during a change of state — it stays constant.',
      'Using the wrong equation: E = m c Δθ for a temperature change and E = m L for a change of state.',
      'Using different units for pressure or volume on the two sides of p₁V₁ = p₂V₂.',
    ],
    sources: [...PHYS, BBC_COMBINED],
  },

  'ko-phys-atomic': {
    overview: 'Atoms have a tiny positive nucleus surrounded by electrons. Unstable nuclei emit radiation, which can be measured, used safely or harnessed in fission and fusion.',
    bigQuestion: 'What is inside an atom, how does radioactivity work and how do we use radiation safely?',
    sections: [
      {
        heading: 'Atomic structure and the nuclear model',
        icon: 'atom',
        bullets: [
          'Atoms have a small, dense, positively charged nucleus (protons and neutrons) surrounded by electrons in energy levels (shells). The nucleus is tiny compared with the atom (the atom is mostly empty space).',
          'Protons have relative charge +1 and mass 1; neutrons have charge 0 and mass 1; electrons have charge −1 and negligible mass. Atomic number = number of protons; mass number = protons + neutrons; isotopes are atoms of the same element with different numbers of neutrons. Ions form when atoms lose or gain electrons.',
          'Absorption of electromagnetic radiation can move an electron to a higher energy level, further from the nucleus. When an electron falls back to a lower level it emits electromagnetic radiation.',
          'The atomic model changed over time: Dalton\'s solid spheres → Thomson\'s plum pudding model → Rutherford\'s alpha-particle scattering (most alpha particles went straight through, a few were deflected back → small, dense, positive nucleus) → Bohr\'s orbits/shells → Chadwick\'s discovery of the neutron.',
        ],
      },
      {
        heading: 'Radioactive decay and half-life',
        icon: 'timer',
        bullets: [
          'Radioactive decay is random and spontaneous: unstable nuclei give out alpha, beta or gamma radiation to become more stable.',
          'Activity is the rate of decay, measured in becquerels (Bq); 1 Bq = 1 decay per second. Count rate is measured with a Geiger–Müller tube.',
          'Nuclear decay equations: alpha emission reduces the mass number by 4 and the atomic number by 2; beta emission leaves the mass number unchanged and increases the atomic number by 1 (a neutron turns into a proton and an electron). Balance mass numbers and atomic numbers on both sides.',
          'Half-life (t½) is the time taken for the number of radioactive nuclei in a sample to halve, or for the count rate (activity) to halve. After n half-lives the fraction remaining is (1/2)ⁿ.',
          'Determine half-life from a graph: find the time for the activity to fall to half of its starting value, or use two values (for example count rate falls from 800 Bq to 200 Bq = 2 half-lives, so half-life = time ÷ 2).',
        ],
      },
      {
        heading: 'Using and handling radiation',
        icon: 'triangle-alert',
        bullets: [
          'Alpha radiation is a helium nucleus (2 protons + 2 neutrons): strongly ionising, stopped by paper or skin, range in air a few cm.',
          'Beta radiation is a fast-moving electron: moderately ionising, stopped by a few mm of aluminium, range in air about 1 m.',
          'Gamma radiation is an electromagnetic wave: weakly ionising, stopped (reduced) by thick lead or concrete, range in air very far.',
          'Uses: alpha — smoke detectors (americium-241); beta — thickness control in paper or metal production, and medical tracers; gamma — sterilising medical equipment and food, radiotherapy to destroy cancer cells, and medical imaging tracers. Choose a source using penetration, ionising power and half-life (long enough to work, short enough to decay safely).',
          'Hazards: contamination is the unwanted presence of radioactive atoms on or inside other materials, objects or people; irradiation is exposure to radiation from a source outside the body (it does not make the person radioactive).',
          'Precautions: wear gloves and a lab coat, use tongs or remote handling, keep sources shielded and at a distance, limit exposure time, use lead aprons and wash hands. Alpha radiation is most dangerous inside the body; gamma is the most penetrating outside the body.',
          'Background radiation comes from natural sources (radon gas, rocks, cosmic rays, food) and man-made sources (medical X-rays, nuclear weapons fallout, nuclear power). Radiation dose can depend on occupation (for example radiographers) and location (for example high altitude or granite areas with radon).',
        ],
      },
      {
        heading: 'Fission, fusion and peer review',
        icon: 'repeat',
        bullets: [
          'Nuclear fission: a large unstable nucleus (for example uranium-235 or plutonium-239) absorbs a neutron and splits into two smaller nuclei, releasing energy and 2–3 neutrons. These neutrons can be absorbed by other nuclei, causing a chain reaction.',
          'In a nuclear reactor the chain reaction is controlled and the heat is used to make steam to turn turbines; uncontrolled reactions are used in nuclear weapons.',
          'Nuclear fusion: two light nuclei (for example hydrogen-2 and hydrogen-3) join to form a heavier nucleus (helium), releasing a large amount of energy. It happens in stars and is being researched for power, but needs extremely high temperature and pressure.',
          'Peer review: findings about the effects of radiation must be published and checked by other scientists so they are valid and reliable, and can inform safety advice and guidelines. Studies should be repeatable and data shared.',
        ],
      },
    ],
    terms: [
      { term: 'Nucleus', meaning: 'The small, dense, positively charged centre of an atom containing protons and neutrons.' },
      { term: 'Isotope', meaning: 'Atoms of the same element with different numbers of neutrons.' },
      { term: 'Alpha radiation', meaning: 'A helium nucleus (2 protons + 2 neutrons); strongly ionising and stopped by paper or skin.' },
      { term: 'Beta radiation', meaning: 'A fast-moving electron; stopped by a few mm of aluminium.' },
      { term: 'Gamma radiation', meaning: 'An electromagnetic wave; weakly ionising and reduced by thick lead or concrete.' },
      { term: 'Half-life', meaning: 'The time taken for the number of radioactive nuclei or the count rate to halve.' },
      { term: 'Contamination', meaning: 'Unwanted radioactive atoms on or inside materials, objects or people.' },
      { term: 'Irradiation', meaning: 'Exposure to radiation from a source outside the body.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Types of nuclear radiation',
      note: 'Match the source to the job using penetration, ionising power and half-life.',
      leftLabel: 'Alpha (α)',
      left: ['Helium nucleus: 2 protons + 2 neutrons', 'Strongly ionising', 'Stopped by paper or skin', 'Range in air: a few cm', 'Used in smoke detectors (americium-241)'],
      rightLabel: 'Beta (β) and gamma (γ)',
      right: ['Beta: fast-moving electron; stopped by a few mm of aluminium; range about 1 m', 'Gamma: electromagnetic wave; reduced by thick lead or concrete; range very far', 'Beta ionises moderately; gamma ionises weakly', 'Used for thickness control, tracers, sterilising and radiotherapy'],
    },
    phrases: [
      'Alpha particles are more ionising than gamma rays because they have a larger charge and mass, so they knock electrons from more atoms.',
      'After two half-lives, one quarter of the original radioactive nuclei remain because the sample halves twice.',
      'The source chosen for a smoke detector is an alpha emitter because alpha radiation is strongly ionising but has a short range and is stopped by the detector.',
      'Contamination is dangerous inside the body because alpha radiation cannot penetrate the skin from outside but damages cells when the source is inside.',
      'In beta decay the mass number stays the same and the atomic number increases by 1 because a neutron turns into a proton and an electron.',
    ],
    mistakes: [
      'Saying alpha radiation is the most penetrating — it is the least penetrating but the most ionising.',
      'Saying irradiation makes an object radioactive — only contamination puts radioactive material on or in it.',
      'Forgetting to balance mass numbers and atomic numbers in decay equations.',
      'Saying half-life is half the time the material lasts — half-life is the time for half the nuclei (or count rate) to decay.',
    ],
    sources: [...PHYS, BBC_COMBINED],
  },

  // =====================================================================
  // Physics Paper 2 (AQA 8463)
  // =====================================================================
  'ko-phys-forces': {
    overview: 'Forces explain why objects speed up, slow down, change direction or stay still. Newton\'s laws, motion graphs and momentum connect forces to movement.',
    bigQuestion: 'How do forces change the motion of an object, and how can we calculate and explain those changes?',
    sections: [
      {
        heading: 'Scalars, vectors and weight',
        icon: 'target',
        bullets: [
          'Scalar quantities have magnitude only: distance, speed, mass, temperature, energy, time and electric current.',
          'Vector quantities have magnitude and direction: displacement, velocity, acceleration, force, weight, momentum and gravitational field strength.',
          'Contact forces act when objects touch: friction, air resistance, tension, normal contact force and upthrust. Non-contact forces act at a distance: gravity, magnetism and electrostatic force.',
          'Weight is the force of gravity on an object: W = mg (g = 9.8 N/kg on Earth). Mass is the amount of matter (kg); weight is a force (N) and changes with gravitational field strength.',
        ],
      },
      {
        heading: 'Resultant forces, work and springs',
        icon: 'workflow',
        bullets: [
          'A resultant force is the single force that has the same effect as all the forces combined. Free-body diagrams show all the forces on one object. Higher: resolve forces into horizontal and vertical components, and use scale drawings to find the resultant.',
          'When a force moves an object through a distance, work is done and energy is transferred: W = Fs (joules). One joule = one newton-metre.',
          'Hooke\'s law: the extension of a spring is directly proportional to the force applied, F = ke, up to the limit of proportionality. Beyond the elastic limit, the spring is permanently deformed.',
          'Required Practical 6: hang masses from a spring beside a vertical ruler. Weight = mass × 9.8 N/kg; extension = stretched length − original length. Plot extension against weight: a straight line through the origin shows Hooke\'s law; the gradient is 1 ÷ spring constant.',
        ],
      },
      {
        heading: 'Motion and graphs',
        icon: 'chart-column',
        bullets: [
          'Distance is how far an object moves (scalar); displacement is the distance in a straight line in a given direction (vector).',
          'Speed = distance ÷ time. Velocity is speed in a stated direction. Acceleration = change in velocity ÷ time (a = Δv/t).',
          'Distance–time graphs: the gradient is speed. Velocity–time graphs: the gradient is acceleration and the area under the graph is the distance travelled. Higher: use a tangent to find the gradient of a curve.',
          'Using the equation sheet: v² − u² = 2as and s = ut + ½at² for uniform acceleration.',
        ],
      },
      {
        heading: 'Newton\'s laws, terminal velocity and required practical 7',
        icon: 'repeat',
        bullets: [
          'Newton\'s First Law: if the resultant force on an object is zero, a stationary object stays at rest and a moving object keeps moving at the same speed in a straight line. Inertia is the tendency of an object to resist change in its motion.',
          'Newton\'s Second Law: F = ma (resultant force = mass × acceleration). One newton is the force that gives a 1 kg mass an acceleration of 1 m/s².',
          'Newton\'s Third Law: when two objects interact, they exert equal and opposite forces on each other. These forces act on different objects, so they do not cancel on the same object.',
          'Terminal velocity: an object falling under gravity accelerates until the upward drag (air resistance) equals its weight. The resultant force is then zero, so it falls at a constant speed. Opening a parachute increases drag, so the skydiver decelerates to a new, lower terminal velocity.',
          'Required Practical 7: vary the force with a constant mass (move masses from the weight stack onto the trolley), then vary the mass with a constant force, and plot acceleration against force or 1/mass.',
        ],
      },
      {
        heading: 'Stopping distances, moments and momentum',
        icon: 'timer',
        bullets: [
          'Stopping distance = thinking distance + braking distance. Thinking distance is affected by tiredness, alcohol, distractions and reaction time. Braking distance increases with greater speed (it increases with the square of the speed), poor road or weather conditions, worn brakes or tyres, and a heavier vehicle.',
          'Triple: a moment is the turning effect of a force: M = Fd, where d is the perpendicular distance from the pivot. An object is balanced when the total clockwise moment equals the total anticlockwise moment.',
          'Triple: pressure in a fluid = force ÷ area (p = F/A). In a liquid, pressure increases with depth and density: p = hρg. Atmospheric pressure decreases with height.',
          'Higher: momentum = mass × velocity (p = mv), in kg m/s. In a closed system, total momentum before an event equals total momentum after it (conservation of momentum).',
          'Triple & Higher: force = change in momentum ÷ time taken (F = mΔv/Δt). A longer impact time (crumple zones, airbags) lowers the force for the same change in momentum.',
        ],
      },
    ],
    terms: [
      { term: 'Scalar', meaning: 'A quantity with magnitude only, such as speed or mass.' },
      { term: 'Vector', meaning: 'A quantity with both magnitude and direction, such as velocity or force.' },
      { term: 'Resultant force', meaning: 'The single force that has the same effect as all the forces acting on an object combined.' },
      { term: 'Work done', meaning: 'Energy transferred when a force moves an object through a distance: W = Fs.' },
      { term: 'Spring constant', meaning: 'How stiff a spring is: the force needed per metre of extension, k = F ÷ e.' },
      { term: 'Acceleration', meaning: 'The rate of change of velocity, a = Δv ÷ t, measured in m/s².' },
      { term: 'Terminal velocity', meaning: 'The constant speed reached when drag equals weight and the resultant force is zero.' },
      { term: 'Momentum', meaning: 'Mass × velocity (p = mv), conserved in a closed system.' },
    ],
    diagram: {
      kind: 'bars',
      title: 'Typical total stopping distances (metres)',
      note: 'Thinking distance plus braking distance for a car on a dry road. Braking distance increases with the square of the speed, so total stopping distance rises steeply at higher speeds.',
      bars: [
        { label: '20 mph', value: 12 },
        { label: '30 mph', value: 23 },
        { label: '40 mph', value: 37 },
        { label: '50 mph', value: 53 },
        { label: '60 mph', value: 73 },
        { label: '70 mph', value: 96 },
      ],
    },
    phrases: [
      'The object is at terminal velocity because the drag force equals its weight, so the resultant force is zero and it falls at a constant speed.',
      'The spring obeys Hooke\'s law because extension is directly proportional to force up to the limit of proportionality.',
      'The crumple zone increases the time taken to stop, so the force on the passengers is reduced for the same change in momentum.',
      'Acceleration is the gradient of the velocity–time graph, and the distance travelled is the area under the graph.',
      'When the parachute opens, air resistance increases, so the resultant force is upwards and the skydiver decelerates.',
    ],
    mistakes: [
      'Forgetting to square the speed when explaining why braking distance rises so quickly.',
      'Giving weight in kilograms — mass is in kg, weight is in newtons.',
      'Saying a stationary object has no forces acting on it — it has balanced forces (resultant force = zero).',
      'Mixing up distance–time and velocity–time graphs: the gradient of a velocity–time graph is acceleration.',
    ],
    sources: [...PHYS, { label: 'BBC Bitesize: Scalar and vector quantities (AQA)', url: 'https://www.bbc.co.uk/bitesize/guides/zpqngdm/revision/1', note: 'Scalars, vectors and vector diagrams.' }],
  },

  'ko-phys-waves': {
    overview: 'Waves carry energy from place to place. Their speed, frequency and wavelength are linked, and the electromagnetic spectrum uses these properties for many jobs.',
    bigQuestion: 'How do waves behave, how do we measure them, and how is the electromagnetic spectrum used?',
    sections: [
      {
        heading: 'Wave properties',
        icon: 'chart-column',
        bullets: [
          'Waves transfer energy without transferring matter.',
          'Transverse waves have oscillations perpendicular to the direction of energy transfer (light, all EM waves, water ripples, waves on a string). Longitudinal waves have oscillations parallel to the transfer (sound, ultrasound, seismic P waves).',
          'Amplitude is the maximum displacement of a point from its rest position. Wavelength is the distance between two consecutive peaks (or identical points).',
          'Frequency is the number of waves passing a point each second, in hertz (Hz). Period is the time for one complete wave (T = 1 ÷ f).',
          'Wave speed = frequency × wavelength (v = fλ). When a wave changes speed and direction at a boundary, it is refracted.',
        ],
      },
      {
        heading: 'Measuring wave speed (Required Practical 8)',
        icon: 'timer',
        bullets: [
          'Ripple tank: measure the wavelength across several wavefronts and count waves in 10 s to find frequency, then calculate v = fλ.',
          'Stretched string: use a vibration generator, find the standing wave wavelength and frequency, then calculate v = fλ.',
          'Take repeats and calculate a mean; measure across several waves and divide to reduce the uncertainty in wavelength.',
        ],
      },
      {
        heading: 'Reflection, refraction, sound and lenses (Triple)',
        icon: 'eye',
        bullets: [
          'Triple: reflection — light reflects at the same angle as it hits a surface (angle of incidence = angle of reflection), measured from the normal. Specular reflection from a smooth surface gives a clear image; diffuse reflection from a rough surface scatters light.',
          'Triple: sound waves are longitudinal and need a medium. Frequency gives pitch; amplitude gives loudness. Ultrasound (above 20,000 Hz) is used for medical imaging (echoes) and cleaning.',
          'Triple: seismic P waves are longitudinal and travel through solids and liquids; S waves are transverse and travel only through solids. Their speeds and paths reveal the Earth\'s structure.',
          'Triple: a convex lens converges rays to a real image (and a virtual image when used as a magnifier); a concave lens diverges rays to form a virtual image. For ray diagrams use a ray parallel to the axis that passes through the focal point, and a ray through the centre of the lens that does not bend.',
          'Triple: magnification = image height ÷ object height. Opaque objects reflect some wavelengths and absorb the rest, so they look coloured. Red filters transmit red light.',
        ],
      },
      {
        heading: 'The electromagnetic spectrum',
        icon: 'layers',
        bullets: [
          'In order of increasing frequency (decreasing wavelength): radio waves, microwaves, infrared, visible light, ultraviolet, X-rays and gamma rays.',
          'All EM waves are transverse, travel at the speed of light in a vacuum (3 × 10⁸ m/s) and can be reflected, refracted, absorbed and transmitted.',
          'Uses and dangers: radio waves — TV and radio transmission; microwaves — satellite TV, cooking and mobile phones; infrared — electric heaters, thermal imaging and remote controls; visible light — cameras, vision and fibre optics.',
          'Ultraviolet — sun tanning, fluorescent lamps and detecting forgeries (can cause skin cancer and eye damage); X-rays — medical imaging (can cause cell damage and cancer); gamma rays — sterilising medical equipment, radiotherapy and medical tracers (dangerous because they are highly ionising).',
        ],
      },
      {
        heading: 'Infrared radiation and black bodies (Required Practical 10)',
        icon: 'target',
        bullets: [
          'Required Practical 10: infrared radiation from different surfaces. Use a Leslie cube filled with hot water and an infrared detector at the same distance from each face. Black matt surfaces emit and absorb the most infrared; shiny silver surfaces emit the least.',
          'Triple & Higher: all objects emit and absorb infrared radiation. The hotter an object, the more infrared it emits per second and the shorter the wavelength of the peak emission.',
          'A perfect black body absorbs all radiation and is the best possible emitter. The temperature of the Earth depends on the balance of absorption and emission.',
        ],
      },
    ],
    terms: [
      { term: 'Transverse wave', meaning: 'A wave whose oscillations are perpendicular to the direction of energy transfer.' },
      { term: 'Longitudinal wave', meaning: 'A wave whose oscillations are parallel to the direction of energy transfer.' },
      { term: 'Amplitude', meaning: 'The maximum displacement of a point from its rest position.' },
      { term: 'Wavelength', meaning: 'The distance between two consecutive peaks (or identical points) of a wave.' },
      { term: 'Frequency', meaning: 'The number of waves passing a point each second, in hertz (Hz).' },
      { term: 'Refraction', meaning: 'The change of direction of a wave when it changes speed at a boundary.' },
      { term: 'Electromagnetic spectrum', meaning: 'The family of transverse waves that travel at the speed of light in a vacuum.' },
      { term: 'Black body radiation', meaning: 'Infrared radiation emitted by all objects; hotter objects emit more and at shorter wavelengths.' },
    ],
    diagram: {
      kind: 'layers',
      title: 'The electromagnetic spectrum',
      note: 'Listed from lowest frequency (longest wavelength) to highest frequency (shortest wavelength). All travel at 3 × 10⁸ m/s in a vacuum.',
      layers: [
        { label: 'Radio waves', note: 'Longest wavelength · TV and radio · lowest frequency' },
        { label: 'Microwaves', note: 'Satellite TV, cooking and mobile phones' },
        { label: 'Infrared', note: 'Heaters, thermal imaging and remote controls' },
        { label: 'Visible light', note: 'Cameras, vision and fibre optics' },
        { label: 'Ultraviolet', note: 'Tans skin, detects forgeries · can damage eyes and skin' },
        { label: 'X-rays', note: 'Medical imaging · can damage cells' },
        { label: 'Gamma rays', note: 'Shortest wavelength · sterilising and radiotherapy · highest frequency and energy' },
      ],
    },
    phrases: [
      'The wave speed is 15 m/s because v = fλ = 5 Hz × 3 m.',
      'Gamma rays are used to sterilise medical equipment because they are highly penetrating and kill microorganisms.',
      'The black matt surface emits more infrared radiation than the shiny surface over the same time.',
      'Refraction happens because light slows down when it enters glass, so it bends towards the normal.',
      'X-rays are safe for medical imaging because they pass through soft tissue, but they are ionising and can damage cells so exposure is limited.',
    ],
    mistakes: [
      'Using cm for wavelength without converting to metres before v = fλ.',
      'Saying sound can travel through space — sound needs a medium; light does not.',
      'Forgetting to measure angles of incidence and reflection from the normal, not the surface.',
      'Saying microwaves are ionising — gamma rays, X-rays and ultraviolet are the ionising waves.',
    ],
    sources: [...PHYS, BBC_COMBINED],
  },

  'ko-phys-mag': {
    overview: 'Magnets and electric currents create magnetic fields. That link gives us electromagnets, motors, generators and transformers.',
    bigQuestion: 'How do magnetic fields interact with electric currents to make motors, generators and transformers work?',
    sections: [
      {
        heading: 'Magnets and magnetic fields',
        icon: 'target',
        bullets: [
          'Every magnet has a north pole and a south pole. Like poles repel and opposite poles attract.',
          'A permanent magnet produces its own magnetic field; an induced magnet becomes magnetic only when placed in a magnetic field and always attracts.',
          'Magnetic field lines show the direction a north pole would move. They run from north to south outside the magnet and are closest together where the field is strongest.',
          'The Earth has a magnetic field like a bar magnet with its south pole near the geographic North Pole.',
        ],
      },
      {
        heading: 'Electromagnets and the motor effect',
        icon: 'zap',
        bullets: [
          'A current-carrying wire has a circular magnetic field around it. A solenoid (coil) produces a field like a bar magnet; adding an iron core makes an electromagnet, which can be switched on and off.',
          'The field strength increases with more current, more turns and an iron core.',
          'The motor effect: a wire carrying a current in a magnetic field experiences a force. Higher: Fleming\'s left-hand rule — point the First finger along the Field (N to S), the seCond finger along the Current and the thuMb shows the direction of Motion (force).',
          'Higher: the size of the force on a conductor is F = BIl (magnetic flux density × current × length). Changing the direction of the current or the field reverses the force.',
          'Higher: a d.c. electric motor — forces on opposite sides of a current-carrying coil make it turn. A split-ring commutator reverses the current every half turn so the coil keeps turning. Increase the speed with more current, more turns or a stronger magnet.',
          'Triple & Higher: loudspeakers and headphones use the motor effect: an alternating current in the coil makes it move back and forth in a magnetic field, creating vibrations in the air that we hear as sound.',
        ],
      },
      {
        heading: 'The generator effect and transformers',
        icon: 'repeat',
        bullets: [
          'Triple & Higher: a conductor moving in a magnetic field (or a changing magnetic field) induces a potential difference. Reversing the motion or the field reverses the induced potential difference.',
          'Making more turns, moving faster or using a stronger magnet increases the induced potential difference. This is used in a.c. generators and microphones.',
          'Triple & Higher: a transformer changes the size of an alternating potential difference. An alternating current in the primary coil creates a changing magnetic field in the iron core, which induces a potential difference in the secondary coil.',
          'Turns ratio: Vp/Vs = np/ns. For a 100% efficient transformer: VpIp = VsIs. Transformers cannot work with d.c. because a direct current gives a constant magnetic field, so no potential difference is induced in the secondary.',
          'Step-up transformers increase the voltage and reduce the current for transmission; the National Grid uses high voltage to reduce energy lost as heat in the cables. Transformers are not 100% efficient: some energy is lost as heat in the coils and core.',
        ],
      },
    ],
    terms: [
      { term: 'Permanent magnet', meaning: 'A magnet that produces its own magnetic field all the time.' },
      { term: 'Induced magnet', meaning: 'A material that becomes magnetic only when placed in a magnetic field.' },
      { term: 'Electromagnet', meaning: 'A solenoid with an iron core whose magnetism can be switched on and off.' },
      { term: 'Motor effect', meaning: 'The force on a current-carrying conductor in a magnetic field.' },
      { term: 'Fleming\'s left-hand rule', meaning: 'Thumb = motion (force), first finger = field, second finger = current.' },
      { term: 'Generator effect', meaning: 'The induction of a potential difference when a conductor moves in a magnetic field.' },
      { term: 'Transformer', meaning: 'A device that changes the size of an alternating potential difference using two coils on an iron core.' },
      { term: 'Turns ratio', meaning: 'Vp/Vs = np/ns, which links the voltages and numbers of turns in a transformer.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'How a transformer works',
      note: 'Only an alternating current works, because the magnetic field must keep changing.',
      steps: [
        { label: 'Alternating current in the primary coil', note: 'Creates a changing magnetic field' },
        { label: 'Changing field in the iron core', note: 'The core carries the field to the secondary coil' },
        { label: 'Changing field through the secondary coil', note: 'Induces an alternating potential difference' },
        { label: 'Step-up or step-down', note: 'More secondary turns: step-up; fewer secondary turns: step-down' },
      ],
    },
    phrases: [
      'The wire experiences a force because a current flows at right angles to a magnetic field (the motor effect).',
      'The split-ring commutator reverses the current every half turn so the coil keeps rotating in the same direction.',
      'A transformer cannot work with direct current because a steady current produces a constant magnetic field, so no potential difference is induced in the secondary coil.',
      'The National Grid uses step-up transformers because a higher voltage means a lower current, so less energy is wasted as heat in the cables.',
      'The induced potential difference increases when the magnet is moved faster because the magnetic field through the coil changes more quickly.',
    ],
    mistakes: [
      'Saying a transformer changes the voltage of d.c. — it only works with alternating current.',
      'Mixing up step-up and step-down: more turns on the secondary = step-up.',
      'Saying like poles attract — like poles repel.',
      'Forgetting to say the magnetic field must be changing (or the conductor must be moving) for induction to happen.',
    ],
    sources: [...PHYS, BBC_COMBINED],
  },

  'ko-phys-space': {
    overview: 'Gravity holds the solar system together, stars live and die in predictable life cycles, and the red-shift of galaxies is evidence that the universe is expanding.',
    bigQuestion: 'What is in the solar system, how do stars evolve, and what evidence supports the Big Bang theory?',
    sections: [
      {
        heading: 'The solar system',
        icon: 'target',
        bullets: [
          'The solar system formed about 4.5 billion years ago from a cloud of dust and gas (a nebula) pulled together by gravity.',
          'The Sun is a star at the centre. The eight planets orbit the Sun (Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune), with dwarf planets such as Pluto, and moons, asteroids and comets.',
          'Natural satellites (moons) orbit planets; artificial satellites orbit Earth or other bodies and are used for communication, navigation, weather and Earth observation.',
        ],
      },
      {
        heading: 'The life cycle of stars',
        icon: 'repeat',
        bullets: [
          'All stars form from a nebula: gravity pulls dust and gas together to form a protostar. When it is hot enough, hydrogen nuclei fuse into helium in the main sequence.',
          'A star like the Sun: main sequence → red giant → white dwarf → black dwarf.',
          'A star much larger than the Sun: main sequence → red supergiant → supernova → neutron star (or black hole if it is massive enough). Supernovae are bright and briefly outshine their galaxy.',
          'Fusion of hydrogen into helium releases energy that balances the inward pull of gravity for most of a star\'s life.',
        ],
      },
      {
        heading: 'Orbits and satellites',
        icon: 'workflow',
        bullets: [
          'Gravity keeps planets and satellites in orbit. An object in a circular orbit has a constantly changing velocity because its direction changes, even though its speed is constant.',
          'The gravitational force provides the centripetal force towards the centre of the orbit.',
          'Higher: a satellite in a lower orbit must move faster. Changing a satellite\'s speed changes its orbital radius.',
        ],
      },
      {
        heading: 'Red-shift and the Big Bang',
        icon: 'chart-column',
        bullets: [
          'Red-shift: when a galaxy moves away from us, its light is stretched to longer (redder) wavelengths. The further away a galaxy is, the greater its red-shift, so the universe is expanding.',
          'The Big Bang theory says the universe began from a very hot, dense point about 13.8 billion years ago and has been expanding ever since.',
          'Evidence: red-shift of distant galaxies and the discovery that distant supernovae are further away than expected, showing expansion is accelerating.',
          'Dark mass and dark energy are ideas used to explain why galaxies rotate faster than expected and why expansion is speeding up.',
        ],
      },
    ],
    terms: [
      { term: 'Solar system', meaning: 'The Sun and all the planets, dwarf planets, moons, asteroids and comets that orbit it.' },
      { term: 'Nebula', meaning: 'A cloud of dust and gas from which stars form.' },
      { term: 'Protostar', meaning: 'The hot, dense ball of gas formed as gravity pulls a nebula together before fusion begins.' },
      { term: 'Main sequence star', meaning: 'A stable star that fuses hydrogen into helium, such as the Sun.' },
      { term: 'Red supergiant', meaning: 'A huge star formed when a massive main sequence star expands and cools.' },
      { term: 'Supernova', meaning: 'The explosive death of a massive star, which can leave a neutron star or black hole.' },
      { term: 'Red-shift', meaning: 'The stretching of light from galaxies moving away from us to longer wavelengths.' },
      { term: 'Big Bang theory', meaning: 'The theory that the universe began from a very hot, dense point about 13.8 billion years ago.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Two life cycles of stars',
      note: 'The mass of the star decides which path it takes.',
      leftLabel: 'A star like the Sun',
      left: ['Nebula', 'Protostar', 'Main sequence star', 'Red giant', 'White dwarf', 'Black dwarf'],
      rightLabel: 'A star much larger than the Sun',
      right: ['Nebula', 'Protostar', 'Main sequence star', 'Red supergiant', 'Supernova', 'Neutron star or black hole'],
    },
    phrases: [
      'Red-shift provides evidence for the Big Bang because light from distant galaxies is stretched to longer wavelengths, showing that they are moving away from us.',
      'The further away a galaxy is, the greater its red-shift, so the universe is expanding.',
      'Only massive stars become supernovae, because they are hot and dense enough to fuse heavier elements and then collapse explosively.',
      'A satellite in a circular orbit has a changing velocity because its direction changes continuously.',
      'Gravity pulls dust and gas together to form a protostar, and when the temperature is high enough hydrogen fusion begins.',
    ],
    mistakes: [
      'Saying the Sun will become a supernova — it is not massive enough; it will become a red giant, white dwarf and black dwarf.',
      'Saying red-shift means the galaxy is moving towards us — it means it is moving away.',
      'Saying there is no gravity in space — gravity keeps planets and satellites in orbit.',
      'Saying the solar system is the same as the universe — the solar system is one small part of the universe.',
    ],
    sources: [...PHYS, BBC_COMBINED],
  },
};

