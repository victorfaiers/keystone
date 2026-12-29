//! Curated starter cards, unit-map notes and first-run tasks.

use crate::curriculum::Subject;
use crate::model::{CardType, Priority};
use crate::util::{local_date_key, DAY_MS};

#[derive(Clone, Debug)]
pub struct StarterCard {
    pub front: String,
    pub back: String,
    pub explanation: String,
    pub card_type: CardType,
    pub tags: Vec<String>,
}

#[derive(Clone, Debug)]
pub struct StarterTask {
    pub title: String,
    pub subject_id: Option<String>,
    pub due_date: String,
    pub priority: Priority,
    pub estimate_minutes: u32,
}

fn tags(list: &[&str]) -> Vec<String> {
    list.iter().map(|s| s.to_string()).collect()
}

fn b(front: &str, back: &str, explanation: &str, tag_list: &[&str]) -> StarterCard {
    StarterCard {
        front: front.into(),
        back: back.into(),
        explanation: explanation.into(),
        card_type: CardType::Basic,
        tags: tags(tag_list),
    }
}

fn c(front: &str, back: &str, explanation: &str, tag_list: &[&str]) -> StarterCard {
    StarterCard {
        front: front.into(),
        back: back.into(),
        explanation: explanation.into(),
        card_type: CardType::Cloze,
        tags: tags(tag_list),
    }
}

/// Curated starter cards for a subject. Subjects without a pack still get a deck.
pub fn starter_cards(subject_id: &str) -> Vec<StarterCard> {
    match subject_id {
        "mathematics" => vec![
            b("Solve 3x + 7 = 22.", "x = 5", "Subtract 7 from both sides to get 3x = 15, then divide by 3.", &["algebra"]),
            b("State the quadratic formula for ax² + bx + c = 0.", "x = (-b ± √(b² − 4ac)) / 2a", "Use it when a quadratic will not factorise. Work out the discriminant b² − 4ac first.", &["algebra"]),
            b("In a right-angled triangle, state Pythagoras' theorem.", "a² + b² = c², where c is the hypotenuse.", "The hypotenuse is opposite the right angle and is the longest side.", &["geometry"]),
            b("How do you find the probability that an event does not happen?", "P(not A) = 1 − P(A)", "The probabilities of an event and its complement add up to 1.", &["probability"]),
            b("A line has gradient m. What is the gradient of a line perpendicular to it?", "−1/m (the negative reciprocal)", "The two gradients multiply to −1: m × (−1/m) = −1.", &["graphs"]),
            b("What is the formula for compound interest?", "A = P(1 + r/100)ⁿ", "P is the starting amount, r is the annual rate as a percentage and n is the number of years.", &["ratio-proportion"]),
            b("Solve x² − 5x + 6 = 0.", "x = 2 or x = 3", "Factorise: (x − 2)(x − 3) = 0, so x = 2 or x = 3. Check by substituting back into the original equation.", &["algebra"]),
            b("What is the equation of a straight line?", "y = mx + c, where m is the gradient and c is the y-intercept.", "Gradient = change in y ÷ change in x. Parallel lines have equal gradients.", &["graphs"]),
            c("The quadratic formula is x = {{c1::(−b ± √(b² − 4ac)) ÷ 2a}}.", "", "Use it when a quadratic will not factorise. Work out the discriminant first.", &["algebra"]),
            b("What does the discriminant b² − 4ac tell you?", "How many real roots a quadratic has: positive = two, zero = one repeated root, negative = no real roots.", "It is the part under the square root in the quadratic formula.", &["algebra"]),
            b("How do you share £60 in the ratio 2 : 3?", "£24 and £36", "2 + 3 = 5 shares; £60 ÷ 5 = £12 per share; 2 × 12 = £24 and 3 × 12 = £36.", &["ratio-proportion"]),
            b("How do you find the nth term of 5, 9, 13, 17, …?", "4n + 1", "The common difference is 4, so it starts with 4n. For n = 1, 4n gives 4 and the term is 5, so add 1.", &["algebra"]),
            c("A 20% increase is a multiplier of {{c1::1.2}} and a 15% decrease is a multiplier of {{c2::0.85}}.", "", "Add or subtract the percentage from 100%, then divide by 100.", &["ratio-proportion"]),
            b("State Pythagoras' theorem.", "a² + b² = c², where c is the hypotenuse.", "It only works in right-angled triangles. To find a shorter side, subtract: a² = c² − b².", &["geometry"]),
            b("How do you find the probability that an event does not happen?", "P(not A) = 1 − P(A)", "The probabilities of an event and its complement add up to 1.", &["probability"]),
            b("What does SOHCAHTOA help you find?", "Missing sides and angles in right-angled triangles: sin = opposite ÷ hypotenuse, cos = adjacent ÷ hypotenuse, tan = opposite ÷ adjacent.", "Label the sides opposite, adjacent and hypotenuse relative to the angle first.", &["geometry"]),
            b("What is the area of a circle and its circumference?", "Area = πr²; circumference = 2πr (or πd).", "Use the radius, not the diameter, in πr². The diameter is twice the radius.", &["geometry"]),
            b("Solve 5x − 3 > 12.", "x > 3", "Add 3 to both sides (5x > 15), then divide by 5. The inequality sign only flips if you multiply or divide by a negative number.", &["algebra"]),
            b("What are the first four terms of the sequence with nth term 3n − 2?", "1, 4, 7, 10", "Substitute n = 1, 2, 3 and 4 into 3n − 2.", &["algebra"]),
            b("What is the formula for average speed?", "Speed = distance ÷ time", "Rearrange for distance (speed × time) or time (distance ÷ speed). Convert minutes to hours first.", &["ratio-proportion"]),
            c("The mean is the total of the values divided by the {{c1::number of values}}.", "", "The mean uses every value but is affected by outliers; the median is the middle value when the data is ordered.", &["statistics"]),
        ],
        "combined-science" => vec![
            b("Name three organelles found in an animal cell.", "Any three of: nucleus, cytoplasm, cell membrane, mitochondria, ribosomes.", "Animal cells do not have a cell wall or chloroplasts.", &["biology", "cells"]),
            c("In photosynthesis, carbon dioxide and {{c1::water}} react to produce glucose and {{c2::oxygen}}.", "", "Light energy and chlorophyll are also needed. The oxygen released comes from the water.", &["biology", "bioenergetics"]),
            b("What is an ionic bond?", "The electrostatic attraction between oppositely charged ions.", "Metal atoms lose electrons and non-metal atoms gain electrons to form ions.", &["chemistry", "bonding"]),
            b("What is the pH of a neutral solution at 25 °C?", "pH 7", "Acids have pH below 7 and alkalis above 7. Each step of 1 on the pH scale is a tenfold change in hydrogen ion concentration.", &["chemistry", "acids"]),
            c("The relative formula mass of CO₂ is {{c1::44}}.", "", "Carbon is 12 and each oxygen is 16, so 12 + 16 + 16 = 44.", &["chemistry", "quantitative"]),
            b("State the equation that links speed, distance and time.", "speed = distance ÷ time", "Rearrange it as distance = speed × time or time = distance ÷ speed.", &["physics", "motion"]),
            b("State Ohm's law.", "Potential difference = current × resistance (V = IR)", "This holds when temperature stays constant. Rearrange to I = V/R or R = V/I.", &["physics", "electricity"]),
            b("What is the law of conservation of energy?", "Energy cannot be created or destroyed, only transferred between stores.", "Useful energy is never lost, but some is often dissipated to the surroundings by heating.", &["physics", "energy"]),
            b("State the equation linking charge, current and time.", "charge = current × time (Q = I t)", "Charge in coulombs, current in amperes, time in seconds.", &["physics", "electricity"]),
            b("What is a catalyst?", "A substance that speeds up a chemical reaction without being used up.", "Enzymes are biological catalysts that work by lowering the activation energy.", &["chemistry", "rates"]),
            b("What is the difference between a mixture and a compound?", "In a mixture substances are not chemically joined and can be separated easily; in a compound elements are chemically bonded in fixed proportions.", "Air is a mixture; water is a compound.", &["chemistry", "atomic-structure"]),
            c("In a series circuit the current is the same everywhere; in a parallel circuit the {{c1::potential difference}} is the same across each branch.", "", "Series: p.d. is shared. Parallel: current splits between branches.", &["physics", "electricity"]),
            b("What is the function of the mitochondria?", "The site of aerobic respiration, releasing energy for the cell.", "More active cells, such as muscle cells, contain more mitochondria.", &["biology", "cells"]),
            b("What is osmosis?", "The movement of water through a partially permeable membrane from a dilute solution to a concentrated solution.", "It is passive: no energy is needed. In pure water plant cells become turgid.", &["biology", "transport"]),
            b("What is active transport?", "The movement of particles against a concentration gradient, using energy from respiration.", "Root hair cells use active transport to absorb mineral ions from dilute soil.", &["biology", "transport"]),
            b("What is the lock-and-key model of enzyme action?", "The substrate fits into the enzyme's active site; the reaction happens and the products are released.", "High temperature or the wrong pH changes the shape of the active site, so the enzyme denatures.", &["biology", "organisation"]),
            b("Name three adaptations of alveoli for gas exchange.", "Large surface area, thin walls (one cell thick) and a rich blood supply.", "They also have a moist lining and good ventilation to keep a steep concentration gradient.", &["biology", "organisation"]),
            b("What is an isotope?", "Atoms of the same element with the same number of protons but different numbers of neutrons.", "Isotopes have the same chemical properties but different physical properties such as mass.", &["chemistry", "atomic-structure"]),
            b("Why do ionic compounds have high melting points?", "Strong electrostatic forces of attraction between oppositely charged ions in a giant ionic lattice need a lot of energy to overcome.", "They conduct electricity only when molten or dissolved, when the ions are free to move.", &["chemistry", "bonding"]),
            b("Why does graphite conduct electricity?", "Each carbon atom has a delocalised electron that can move between the layers.", "Weak forces between the layers also let them slide, so graphite is soft and is used as a lubricant.", &["chemistry", "bonding"]),
            b("What is electrolysis?", "The decomposition of an ionic compound using electricity, usually when molten or in aqueous solution.", "Positive ions move to the cathode (negative electrode); negative ions move to the anode.", &["chemistry", "chemical-changes"]),
            c("In electrolysis, positive ions move to the {{c1::cathode}} and negative ions move to the anode.", "", "The cathode is the negative electrode and the anode is the positive electrode.", &["chemistry", "chemical-changes"]),
            b("State the equation that links acceleration, change in velocity and time.", "acceleration = change in velocity ÷ time taken", "Acceleration is measured in m/s². A negative value means the object is slowing down.", &["physics", "motion"]),
            c("Kinetic energy is calculated using KE = {{c1::½ m v²}}.", "", "m is the mass in kilograms and v is the speed in metres per second. Kinetic energy is measured in joules.", &["physics", "energy"]),
            b("State the wave equation that links wave speed, frequency and wavelength.", "wave speed = frequency × wavelength (v = f λ)", "Frequency is in hertz and wavelength in metres. Wave speed is in m/s.", &["physics", "waves"]),
            b("How does an electrical appliance waste energy?", "Some energy is dissipated to the surroundings by heating, so it is not usefully transferred.", "Reduce waste by lubrication to reduce friction and by using insulation to reduce unwanted transfer by heating.", &["physics", "energy"]),
        ],
        "biology" => vec![
            b("What is the function of the mitochondria?", "The site of aerobic respiration, releasing energy for the cell.", "More active cells, such as muscle cells, contain more mitochondria.", &["cells"]),
            c("The two products of aerobic respiration are carbon dioxide and {{c1::water}}.", "", "Aerobic respiration also releases energy. It takes place in the mitochondria.", &["respiration"]),
            b("What is mitosis?", "Cell division that produces two genetically identical diploid cells.", "It is used for growth, repair and asexual reproduction.", &["cells"]),
            b("Name the four main components of blood.", "Plasma, red blood cells, white blood cells and platelets.", "Red cells carry oxygen, white cells defend against infection and platelets help blood clot.", &["organisation"]),
            b("What is homeostasis?", "The regulation of internal conditions to keep a stable optimum environment for cells and enzymes.", "Examples include controlling body temperature and blood glucose concentration.", &["homeostasis"]),
            c("A fungal cell wall is made of {{c1::chitin}}, not cellulose.", "", "Bacterial cell walls are made of peptidoglycan. Plant cell walls are made of cellulose.", &["cells"]),
            b("What is diffusion?", "The net movement of particles from a higher concentration to a lower concentration, down a concentration gradient.", "It is passive: no energy is needed. Oxygen and carbon dioxide move by diffusion in the lungs.", &["transport"]),
            b("What is osmosis?", "The movement of water through a partially permeable membrane from a dilute solution to a concentrated solution.", "It is passive. In pure water plant cells become turgid, while animal cells may burst.", &["transport"]),
            b("What is active transport?", "The movement of particles against a concentration gradient, using energy from respiration.", "Root hair cells use active transport to absorb mineral ions from dilute soil.", &["transport"]),
            b("State the word equation for photosynthesis.", "carbon dioxide + water → glucose + oxygen", "It is endothermic. Light energy and chlorophyll are needed, and the oxygen comes from the water.", &["bioenergetics"]),
            b("State the word equation for aerobic respiration.", "glucose + oxygen → carbon dioxide + water (+ energy)", "It happens mainly in the mitochondria and releases a lot of energy.", &["respiration"]),
            c("Anaerobic respiration in muscle cells produces {{c1::lactic acid}}, which builds up an oxygen debt.", "", "In yeast, anaerobic respiration produces ethanol and carbon dioxide instead.", &["respiration"]),
            b("What is the role of white blood cells?", "They defend against pathogens: lymphocytes make antibodies and antitoxins, and phagocytes engulf pathogens.", "Memory lymphocytes stay in the blood so a second infection is fought faster.", &["infection"]),
            b("How does vaccination protect you?", "It injects dead or weakened pathogens so white blood cells make antibodies and memory cells without making you ill.", "A later infection triggers a faster, stronger immune response.", &["infection"]),
            b("What is the lock-and-key model of enzyme action?", "The substrate fits into the enzyme's active site; the reaction happens and the products are released.", "High temperature or the wrong pH changes the shape of the active site, so the enzyme denatures.", &["organisation"]),
            b("Name three adaptations of alveoli for gas exchange.", "Large surface area, thin walls (one cell thick) and a rich blood supply.", "They also have a moist lining and good ventilation to keep a steep concentration gradient.", &["organisation"]),
            b("What is the difference between mitosis and meiosis?", "Mitosis makes two identical diploid cells for growth and repair; meiosis makes four non-identical haploid gametes.", "Meiosis halves the chromosome number so fertilisation restores the diploid number.", &["inheritance"]),
            b("What is natural selection?", "Organisms best adapted to their environment survive, reproduce and pass on their alleles, so the population changes over time.", "Example: bacteria that resist an antibiotic survive and multiply.", &["inheritance"]),
            b("What is a quadrat used for?", "To sample the number of organisms in a small area and estimate population size.", "Use random coordinates and repeat the sample to get a reliable mean.", &["ecology"]),
            c("In a food chain, energy is lost as heat in {{c1::respiration}}, in waste and through movement.", "", "Only about 10% of energy passes from one trophic level to the next, which is why food chains are short.", &["ecology"]),
        ],
        "chemistry" => vec![
            c("In covalent bonding, atoms share a pair of {{c1::electrons}}.", "", "Covalent bonds form between non-metal atoms. Dot-and-cross diagrams show the shared pair.", &["bonding"]),
            b("What is a mole?", "The amount of substance that contains 6.02 × 10²³ particles (the Avogadro constant).", "Moles = mass ÷ relative formula mass.", &["quantitative"]),
            b("How do you test for carbon dioxide gas?", "Bubble it through limewater; the limewater turns cloudy or milky.", "This is a common required practical test.", &["analysis"]),
            b("What happens to the temperature in an exothermic reaction?", "It increases because energy is released to the surroundings.", "Endothermic reactions absorb energy and cool the surroundings.", &["energy"]),
            b("What is electrolysis?", "The decomposition of an ionic compound using electricity, usually when molten or in aqueous solution.", "Positive ions move to the cathode (negative electrode); negative ions move to the anode.", &["chemical-changes"]),
            b("What is a displacement reaction?", "A reaction in which a more reactive element displaces a less reactive element from its compound.", "Use the reactivity series to predict whether a displacement will happen.", &["chemical-changes"]),
            b("What are the charges and masses of a proton, neutron and electron?", "Proton: charge +1, mass 1. Neutron: charge 0, mass 1. Electron: charge −1, negligible mass.", "Atomic number = number of protons; mass number = protons + neutrons.", &["atomic-structure"]),
            b("What is an isotope?", "Atoms of the same element with the same number of protons but different numbers of neutrons.", "Isotopes have the same chemical properties but different physical properties such as mass.", &["atomic-structure"]),
            b("Why do Group 1 metals become more reactive down the group?", "The outer electron is further from the nucleus and is lost more easily.", "Group 1 metals react with water to form a metal hydroxide and hydrogen.", &["periodic-table"]),
            b("Why are the noble gases unreactive?", "They have full outer electron shells.", "Their boiling points increase down the group as the atoms get larger.", &["periodic-table"]),
            b("What happens when chlorine reacts with potassium bromide solution?", "Chlorine displaces bromine: chlorine + potassium bromide → potassium chloride + bromine.", "A more reactive halogen displaces a less reactive halogen from a solution of its salt.", &["periodic-table"]),
            b("Why do ionic compounds have high melting points?", "Strong electrostatic forces of attraction between oppositely charged ions in a giant ionic lattice need a lot of energy to overcome.", "They conduct electricity only when molten or dissolved, when the ions are free to move.", &["bonding"]),
            b("Why does graphite conduct electricity?", "Each carbon atom has a delocalised electron that can move between the layers.", "Weak forces between the layers also let them slide, so graphite is soft and is used as a lubricant.", &["bonding"]),
            c("Metals conduct electricity because they contain {{c1::delocalised electrons}} that are free to move.", "", "In a metal, positive ions sit in a regular close-packed lattice surrounded by these electrons.", &["bonding"]),
            b("How many moles are in 44 g of carbon dioxide (Mr = 44)?", "1 mole", "Moles = mass ÷ Mr = 44 ÷ 44 = 1 mol, which contains 6.02 × 10²³ molecules.", &["quantitative"]),
            b("Write the formula for percentage yield.", "percentage yield = (actual mass of product ÷ theoretical mass) × 100%", "Yields are below 100% because reactions may be incomplete or product is lost during separation.", &["quantitative"]),
            c("On the pH scale, a solution with pH 7 is {{c1::neutral}}.", "", "Acids have pH below 7 and alkalis above 7.", &["chemical-changes"]),
            b("Name the products when an acid reacts with a metal carbonate.", "A salt, water and carbon dioxide", "For example: hydrochloric acid + calcium carbonate → calcium chloride + water + carbon dioxide.", &["chemical-changes"]),
            b("What happens at the cathode in electrolysis?", "Positive ions gain electrons (reduction) and form the product, such as a metal or hydrogen.", "At the anode, negative ions lose electrons (oxidation). Remember OIL RIG: Oxidation Is Loss, Reduction Is Gain.", &["chemical-changes"]),
            b("What is an exothermic reaction?", "A reaction that releases energy to the surroundings, so the temperature rises.", "Examples: combustion, neutralisation and respiration.", &["energy-changes"]),
            b("State the bond energy equation (Higher).", "ΔH = energy needed to break bonds − energy released when new bonds form", "A negative ΔH means exothermic; a positive ΔH means endothermic.", &["energy-changes"]),
        ],
        "physics" => vec![
            b("What is the equation for kinetic energy?", "Kinetic energy = ½ × mass × velocity²", "Energy is measured in joules (J), mass in kilograms and velocity in metres per second.", &["energy"]),
            b("What is the difference between a scalar and a vector quantity?", "A scalar has magnitude only; a vector has both magnitude and direction.", "Speed and energy are scalars. Velocity, force and acceleration are vectors.", &["general"]),
            b("State the equation linking charge, current and time.", "charge = current × time (Q = It)", "Charge is in coulombs (C), current in amperes (A) and time in seconds (s).", &["electricity"]),
            b("What are the units of force, energy and power?", "Force: newton (N); energy: joule (J); power: watt (W).", "Power is the rate of energy transfer: P = E ÷ t.", &["energy"]),
            b("State the law of reflection.", "The angle of incidence equals the angle of reflection.", "Both angles are measured between the ray and the normal line.", &["waves"]),
            b("How is weight linked to mass and gravitational field strength?", "Weight = mass × gravitational field strength (W = mg)", "Mass is the amount of matter in kilograms. Weight is a force in newtons.", &["forces"]),
            b("State the equation for kinetic energy.", "KE = ½ m v²", "Mass in kilograms, velocity in m/s, energy in joules (J).", &["energy"]),
            b("State the equation for gravitational potential energy.", "GPE = m g h", "g is about 9.8 N/kg on Earth and height is in metres.", &["energy"]),
            b("What is power?", "The rate of energy transfer or work done: P = E ÷ t, measured in watts (W).", "One watt is one joule per second.", &["energy"]),
            b("How do you calculate efficiency?", "efficiency = useful output energy ÷ total input energy × 100%", "Efficiency is never more than 100%; the rest is usually wasted by heating.", &["energy"]),
            c("In a series circuit the current is {{c1::the same everywhere}}, while in a parallel circuit the potential difference across each branch is {{c2::the same}}.", "", "Total resistance in series adds up; in parallel it is less than the smallest resistor.", &["electricity"]),
            b("State Ohm's law.", "Potential difference = current × resistance (V = I R) at constant temperature.", "Rearranged: I = V ÷ R or R = V ÷ I.", &["electricity"]),
            b("What happens to the resistance of a filament lamp as the current increases?", "Resistance increases because the filament gets hotter.", "That is why the I–V graph curves into an S shape.", &["electricity"]),
            b("Why is the live wire dangerous?", "It carries the 230 V alternating potential difference from the supply.", "A fuse or circuit breaker in the live wire melts or trips when the current is too large, protecting the user.", &["electricity"]),
            b("Why do step-up transformers reduce energy loss in the National Grid?", "They raise the potential difference, so the current is smaller and less energy is wasted as heat in the cables.", "Step-down transformers then lower the potential difference to 230 V for homes.", &["electricity"]),
            b("What is specific heat capacity?", "The energy needed to raise the temperature of 1 kg of a substance by 1 °C: E = m c Δθ.", "Water has a high specific heat capacity, which is useful in heating systems.", &["particles"]),
            c("The energy needed to change the state of 1 kg of a substance with no temperature change is its {{c1::specific latent heat}}: E = m L.", "", "Latent heat of fusion is for melting and freezing; latent heat of vaporisation is for boiling and condensing.", &["particles"]),
            b("What happens to gas pressure if you raise the temperature at constant volume?", "Pressure rises because the particles move faster and collide with the walls more often and harder.", "Pressure is the force per unit area from these collisions.", &["particles"]),
            b("State Newton's second law.", "Resultant force = mass × acceleration (F = m a)", "Force in newtons, mass in kilograms, acceleration in m/s².", &["forces"]),
            b("What is the difference between transverse and longitudinal waves?", "Transverse waves vibrate perpendicular to the direction of travel (light, water waves); longitudinal waves vibrate along the direction of travel (sound).", "Both transfer energy, not matter.", &["waves"]),
            b("State the wave equation.", "wave speed = frequency × wavelength (v = f λ)", "Frequency is in hertz (Hz) and wavelength in metres.", &["waves"]),
        ],
        "english-language" => vec![
            b("What does PEEL stand for in analytical writing?", "Point, Evidence, Explain, Link", "Extend your explanation by zooming in on a word or phrase and its effect on the reader.", &["essay"]),
            b("Define a simile.", "A comparison using 'like' or 'as'.", "Example: 'the hall was as quiet as a held breath'.", &["language"]),
            b("What is a semantic field?", "A group of words related in meaning that create a shared mood or idea.", "Describing a battlefield with 'crimson, iron, smoke and ash' builds a semantic field of war.", &["language"]),
            c("Denotation is a word's literal meaning; {{c1::connotation}} is the idea or feeling it suggests.", "", "For example, 'cheap' denotes low cost but connotes poor quality.", &["language"]),
            b("What should a good summary include?", "Only the key points from the text, in your own words, with no opinions or extra detail.", "Select the points that answer the question, then link them into clear sentences.", &["reading"]),
            b("What does Paper 1 Question 5 ask you to do?", "Write a description or a story worth 40 marks: 24 for content and organisation, 16 for technical accuracy.", "Plan for 5 minutes: hook, zoom in on details, a shift of focus and a strong ending.", &["writing"]),
            b("What does a Grade 9 article include?", "A headline, an engaging hook, clear paragraphs that each make one point, rhetorical devices and a call to action.", "Match the tone to the audience and purpose named in the question.", &["writing"]),
            c("An adjective describes a noun; an {{c1::adverb}} describes a verb, an adjective or another adverb.", "", "Adverbs often end in -ly: quietly, carefully, extremely.", &["language"]),
            b("What is a metaphor?", "A comparison that says one thing is another, without using 'like' or 'as'.", "“The classroom was a zoo” is a metaphor; “as noisy as a zoo” is a simile.", &["language"]),
            b("What is personification?", "Giving human qualities to a non-human thing.", "“The wind screamed” brings the storm to life and creates a threatening mood.", &["language"]),
            b("What is a cyclical structure?", "When the ending returns to the opening image, idea or phrase.", "It can show how a character has changed or that nothing has changed.", &["structure"]),
            b("How do you use a semicolon?", "To join two closely related independent clauses in one sentence.", "“The rain stopped; the crowd cheered.” Do not use a semicolon unless there is a full clause on both sides.", &["writing"]),
            b("What is the difference between ‘its’ and ‘it’s’?", "‘Its’ shows possession; ‘it’s’ is short for ‘it is’ or ‘it has’.", "Test it: if you can say “it is”, write ‘it’s’.", &["writing"]),
            b("What is a rhetorical question?", "A question asked for effect, not because an answer is expected.", "“Why should our streets be unsafe?” pulls the reader into the argument.", &["writing"]),
        ],
        "english-literature" => vec![
            b("What is dramatic irony?", "When the audience knows something a character does not.", "It can create tension, suspense or humour.", &["drama"]),
            b("What is iambic pentameter?", "A line of five iambs: ten syllables in an unstressed–stressed pattern.", "Shakespeare often breaks the rhythm to show disturbance or strong emotion.", &["poetry"]),
            b("What is a sonnet?", "A 14-line poem, usually with a volta (turn) and a fixed rhyme scheme.", "Petrarchan sonnets have an octave and a sestet. Shakespearean sonnets have three quatrains and a couplet.", &["poetry"]),
            b("How should you include context in a GCSE essay?", "Link context directly to the writer's ideas, characters or language in the same paragraph.", "Do not bolt on a separate 'context paragraph' that does not answer the question.", &["essay"]),
            b("What is a motif?", "A recurring idea, image or phrase that helps develop a theme.", "In Macbeth, blood is a motif linked to guilt and ambition.", &["analysis"]),
            b("What is a soliloquy?", "A speech in which a character alone on stage shares their thoughts with the audience.", "It reveals private feelings, such as Macbeth's ambition or Lady Macbeth's guilt.", &["drama"]),
            b("How many marks is each English Literature essay worth?", "30 marks for each essay, plus 4 SPaG marks on the Shakespeare essay and the modern text essay.", "AO1 and AO2 are 12 marks each, AO3 is 6 marks and AO4 (SPaG) is 4 marks.", &["essay"]),
            c("AQA Power and Conflict poetry is worth {{c1::30}} marks and is assessed on AO1, AO2 and AO3 only.", "", "One poem is printed in the exam; you choose a second poem from the cluster to compare.", &["poetry"]),
            b("What should a Grade 9 literature paragraph do?", "Make a point, embed a short quotation, zoom in on a word or method, explain the effect and link back to the question.", "Always analyse how meaning is made rather than retelling the plot.", &["essay"]),
            b("In Macbeth, what does ‘vaulting ambition’ show?", "Ambition is presented as something that leaps too far and destroys the person who holds it.", "‘Vaulting ambition, which o'erleaps itself’ suggests ambition is dangerous and self-defeating.", &["analysis"]),
            b("How is Lady Macbeth presented at the start of the play?", "Powerful and ruthless: she calls on spirits to ‘unsex me here’ and takes control of the plan.", "By Act 5 her guilt drives her to sleepwalking and madness.", &["analysis"]),
            b("What is the context of A Christmas Carol?", "Dickens wrote it in 1843 to attack the Poor Law, workhouses and Victorian greed.", "Scrooge's change teaches that everyone has a duty to help the poor.", &["analysis"]),
            b("What is the Inspector's key message in An Inspector Calls?", "“We are members of one body. We are responsible for each other.”", "Priestley uses the Inspector to promote collective responsibility and socialism.", &["analysis"]),
            b("How do you include context effectively?", "Weave it into your analysis to explain the writer's purpose, instead of writing a separate context paragraph.", "Link beliefs of the time to the methods and ideas the writer presents.", &["essay"]),
            b("What does unseen poetry ask you to do?", "Analyse one unseen poem (24 marks), then compare it with a second unseen poem (8 marks).", "Read twice, plan for 5 minutes, and write about ideas, methods and effects.", &["poetry"]),
        ],
        "history" => vec![
            b("What is a primary source?", "A source created at the time of the event or by someone directly involved.", "Diaries, letters, photographs and official records can all be primary sources.", &["sources"]),
            b("What makes a source useful for an enquiry?", "Content that helps answer the specific question, supported by reliable provenance and typicality.", "Usefulness depends on the enquiry, not just on whether the source seems reliable.", &["sources"]),
            b("Why can historians reach different interpretations of the same event?", "They ask different questions, select different evidence, and emphasise different causes or individuals.", "Interpretations change as new evidence is found or as perspectives shift.", &["interpretations"]),
            b("What is a turning point in history?", "An event that causes significant, lasting change in the direction of events.", "Explain what changed, for whom, and how far the change lasted.", &["change"]),
            b("Give two factors that help explain why a ruler kept power.", "Any two of: strong army, control of money and taxes, propaganda, religion, alliances, weak opposition.", "Support each factor with specific evidence from the period you studied.", &["power"]),
            b("When was the Treaty of Versailles signed?", "28 June 1919", "It forced Germany to accept the War Guilt clause, pay reparations and limit its army to 100,000 men.", &["weimar"]),
            b("What was the Spartacist uprising?", "A communist revolt in Berlin in January 1919, crushed by the Freikorps.", "Its leaders Rosa Luxemburg and Karl Liebknecht were killed.", &["weimar"]),
            b("What caused hyperinflation in Germany in 1923?", "The government printed money to pay striking workers during the French occupation of the Ruhr.", "Savings became worthless and a loaf of bread cost billions of marks.", &["weimar"]),
            b("What was the Munich Putsch?", "Hitler's failed attempt to seize power in Munich on 8–9 November 1923.", "Hitler was jailed, where he wrote Mein Kampf and changed strategy to winning elections.", &["weimar"]),
            b("What was the Dawes Plan (1924)?", "An agreement that restructured German reparations and gave US loans to help Germany rebuild.", "It helped bring stability during the ‘Golden Years’ of 1924–29.", &["weimar"]),
            b("Give two effects of the Wall Street Crash on Germany.", "American loans were withdrawn, businesses collapsed and unemployment rose to about 6 million by early 1932.", "It led to the collapse of the Weimar government and the rise of Nazi support.", &["weimar"]),
            b("When did Hitler become Chancellor?", "30 January 1933", "Hindenburg appointed him after the Nazis became the largest party in the Reichstag.", &["nazi-germany"]),
            b("What was the Reichstag Fire and why did it matter?", "The Reichstag building burned down on 27 February 1933 and the Nazis blamed the communists.", "The Fire Decree suspended civil liberties and helped the Nazis win the March 1933 election.", &["nazi-germany"]),
            b("What was the Enabling Act?", "A law passed on 23 March 1933 that let Hitler make laws without the Reichstag for four years.", "It gave Hitler legal power to create a dictatorship.", &["nazi-germany"]),
            b("What was the Night of the Long Knives?", "30 June 1934, when the SS murdered SA leader Ernst Röhm and other rivals.", "Hitler removed opposition inside the party and won the support of the army.", &["nazi-germany"]),
            b("What were the Nuremberg Laws (1935)?", "Laws that removed Jewish citizenship and forbade marriage or relationships between Jews and non-Jews.", "They made persecution of Jewish people official state policy.", &["nazi-germany"]),
            b("Why did the Berlin Blockade happen in 1948?", "Stalin blocked land routes to West Berlin to force the Western powers out after they merged their zones and created a new currency.", "The Allies responded with the Berlin Airlift, flying in supplies for 11 months.", &["cold-war"]),
            b("What was NATO and when was it formed?", "The North Atlantic Treaty Organization, a military alliance led by the USA, formed in April 1949.", "It was a response to the Berlin Blockade and the Soviet threat; the Warsaw Pact followed in 1955.", &["cold-war"]),
            b("What happened in the Cuban Missile Crisis (1962)?", "Soviet missiles were placed in Cuba; after a 13-day standoff the USSR withdrew them in return for the USA removing missiles from Turkey.", "It led to the hotline and the Test Ban Treaty and made both sides seek détente.", &["cold-war"]),
            b("What was the Prague Spring (1968)?", "A period of reform in Czechoslovakia under Alexander Dubček, ended when Soviet and Warsaw Pact troops invaded.", "It led to the Brezhnev Doctrine: the USSR would intervene to stop reform in communist states.", &["cold-war"]),
            b("Why did Henry VIII break with Rome?", "To annul his marriage to Catherine of Aragon and have a male heir, helped by Anne Boleyn and Thomas Cromwell.", "The Act of Supremacy (1534) made Henry head of the Church of England.", &["henry-viii"]),
            b("Who was Thomas Cromwell?", "Henry VIII's chief minister from 1532 to 1540, who organised the break with Rome and the dissolution of the monasteries.", "He was executed in 1540 after the failure of Henry's marriage to Anne of Cleves.", &["henry-viii"]),
            b("Name two problems of treating wounded soldiers on the Western Front.", "Shell shock, infected wounds, shattered bones needing amputation, gas attacks and limited blood transfusion or antibiotics.", "The chain of evacuation moved men from the front line to dressing stations and base hospitals.", &["medicine"]),
            b("What was the ‘chain of evacuation’?", "The system that moved wounded soldiers from the front line to dressing stations, casualty clearing stations and base hospitals.", "It used stretcher bearers, horse-drawn and motor ambulances, hospital trains and hospital ships.", &["medicine"]),
            b("Which change in medicine happened in the 19th century and why was it important?", "Germ theory (Pasteur, 1861) showed that diseases are caused by microbes, leading to antiseptics, vaccines and public health reform.", "It replaced the miasma theory and made surgery far safer.", &["medicine"]),
            b("How should you answer a 'how useful are the sources' question (8 marks)?", "Judge each source on content, provenance and purpose, add your own precise knowledge, then say how useful it is for the specific enquiry.", "A biased source can be useful as evidence of what its creator wanted people to believe.", &["sources"]),
        ],
        "geography" => vec![
            b("Define weathering.", "The in situ breakdown of rock by physical, chemical or biological processes.", "Weathering breaks rock down where it is. Erosion removes and transports the broken material.", &["landscapes"]),
            b("Name the three types of plate margin.", "Destructive, constructive and conservative.", "Destructive margins form volcanoes and deep ocean trenches. Constructive margins form mid-ocean ridges.", &["tectonics"]),
            b("What is the long profile of a river?", "The gradient of a river from source to mouth: steep in the upper course and flatter in the lower course.", "The cross profile also changes from narrow and steep-sided to wide and flat.", &["rivers"]),
            b("What are push and pull factors?", "Push factors drive people away from a place; pull factors attract people to a new place.", "Push examples: conflict and unemployment. Pull examples: jobs and better services.", &["population"]),
            b("Define sustainable development.", "Development that meets the needs of the present without preventing future generations from meeting their own needs.", "It balances social, economic and environmental needs.", &["sustainability"]),
        ],
        "computer-science" => vec![
            b("What is binary 1011 in denary?", "11", "Place values double from right to left: 8 + 0 + 2 + 1 = 11.", &["data"]),
            b("What is the difference between a stack and a queue?", "A stack is LIFO (last in, first out). A queue is FIFO (first in, first out).", "Stacks are used for undo and recursion. Queues are used for printer jobs and scheduling.", &["algorithms"]),
            b("What is the role of the ALU in a CPU?", "It performs arithmetic calculations and logic operations.", "The control unit directs operations. Registers hold data the CPU is using now.", &["systems"]),
            b("What is a primary key in a relational database?", "A field that uniquely identifies each record in a table.", "Foreign keys refer to primary keys in other tables to create relationships.", &["databases"]),
            b("Define an algorithm.", "A sequence of clear steps or rules for solving a problem.", "A good algorithm is unambiguous, finite and gives the correct result for valid inputs.", &["algorithms"]),
            c("Lossy compression permanently removes {{c1::data}} that people are less likely to notice, while lossless compression keeps all the original data.", "", "JPEG is lossy. PNG and ZIP are lossless.", &["data"]),
        ],
        "cambridge-national-it" => vec![
            b("What is a phishing attack?", "A fraudulent message that tricks a user into revealing sensitive data or clicking a malicious link.", "Check the sender, look for urgency and never enter passwords from an email link.", &["cyber-security"]),
            b("What is the difference between data and information?", "Data is raw facts and figures. Information is data that has been processed so it has meaning.", "Data on its own is hard to use for decisions. Information helps people act.", &["data"]),
            b("What is a relational database?", "A database that stores related data in separate tables linked by keys.", "Relationships reduce duplication and help keep data consistent.", &["databases"]),
            b("What are the three parts of the CIA triad?", "Confidentiality, integrity and availability.", "Confidentiality keeps data private, integrity keeps it accurate and availability keeps it accessible to authorised users.", &["cyber-security"]),
            b("What is the purpose of a firewall?", "To monitor and filter incoming and outgoing network traffic against a security policy.", "A firewall can block unauthorised connections, but it cannot stop every threat, such as a user installing malware.", &["networks"]),
            b("What is a prototype?", "An early working model of a product or solution used to test ideas and collect feedback.", "Prototypes can be low-fidelity (paper sketches) or high-fidelity (working software).", &["design"]),
            b("What does cloud storage mean?", "Data is stored on remote servers, accessed over the internet and managed by a provider.", "Benefits: access from anywhere and easy backup. Risks: internet dependence, data security and ongoing cost.", &["cloud"]),
            b("What is validation?", "Checking that data is reasonable and sensible before it is accepted, such as a range check or a type check.", "Validation does not prove the data is correct; it only reduces obvious errors.", &["data"]),
            b("What is the difference between validation and verification?", "Validation checks data is sensible when entered; verification checks data has been copied or transmitted accurately.", "Verification methods include double entry and visual checks.", &["data"]),
            b("Name two types of validation check.", "Range check, type check, length check, presence check, format check or lookup check.", "Choose the check that matches the data being collected.", &["data"]),
            b("What is a WAN?", "A wide area network that covers a large geographical area, such as the internet or a bank's network.", "A LAN covers a small area such as a school or office.", &["networks"]),
            b("What is the digital divide?", "The gap between people who have access to digital technology and the skills to use it, and those who do not.", "Causes include cost, location, age and skills; it can limit access to education and services.", &["society"]),
            b("What is a suitable primary research method for a new media product?", "A questionnaire or focus group asking the target audience about their preferences.", "Collect the views of the target audience and summarise the findings to inform design decisions.", &["research"]),
        ],
        "business" => vec![
            b("What is a sole trader?", "A business owned and run by one person, with unlimited liability.", "The owner keeps all the profit but is personally responsible for business debts.", &["ownership"]),
            b("What is the difference between revenue and profit?", "Revenue is total income from sales. Profit is what remains after total costs are subtracted.", "Profit = total revenue − total costs.", &["finance"]),
            b("What is the break-even point?", "The level of output where total revenue equals total costs, so there is no profit or loss.", "Break-even output = fixed costs ÷ contribution per unit.", &["finance"]),
            b("What is market segmentation?", "Dividing customers into groups with similar characteristics or needs.", "Common bases are age, income, gender, location and lifestyle.", &["marketing"]),
            b("What is cash flow?", "The movement of money into and out of a business over a period of time.", "A profitable business can still fail if it runs out of cash in the short term.", &["finance"]),
        ],
        "french" => vec![
            b("Translate: 'J'ai quinze ans.'", "I am fifteen years old.", "Use avoir (to have) for age in French, not être.", &["basics"]),
            b("How do you say 'I like studying' using aimer + infinitive?", "J'aime étudier.", "Aimer + infinitive means 'to like doing something'.", &["grammar"]),
            b("Translate: 'L'année dernière, je suis allé(e) en France.'", "Last year, I went to France.", "Aller uses être in the passé composé, so the past participle agrees with the subject.", &["past"]),
            b("What does 'Je vais étudier ce soir' mean?", "I am going to study this evening.", "The near future is aller in the present tense + infinitive.", &["future"]),
            b("Translate: 'Il faut faire les devoirs.'", "You must do the homework.", "Il faut + infinitive is an impersonal way to say 'one must' or 'you have to'.", &["grammar"]),
        ],
        "spanish" => vec![
            b("Translate: 'Tengo quince años.'", "I am fifteen years old.", "Use tener (to have) for age in Spanish.", &["basics"]),
            b("How do you form the near future in Spanish?", "ir (present tense) + a + infinitive", "Example: voy a estudiar = I am going to study.", &["future"]),
            b("Translate: 'El año pasado fui a España.'", "Last year I went to Spain.", "Fui is the preterite 'I went' form of ir.", &["past"]),
            b("What does 'Me gusta estudiar' mean?", "I like studying.", "Gustar literally means 'to please': me gusta = it pleases me.", &["basics"]),
            b("Translate: 'Hay que hacer los deberes.'", "You have to do the homework.", "Hay que + infinitive is an impersonal obligation.", &["grammar"]),
            b("How do you form the preterite of regular -ar verbs?", "Add -é, -aste, -ó, -amos, -asteis, -aron: hablé, hablaste, habló, hablamos, hablasteis, hablaron.", "Use the preterite for completed actions in the past.", &["past"]),
            b("What does the imperfect tense describe?", "Descriptions, habits and ongoing actions in the past: era, tenía, vivía, solía.", "“Cuando era pequeño, jugaba al fútbol” = When I was little, I used to play football.", &["past"]),
            b("How do you say ‘I would like to travel’ in Spanish?", "Me gustaría viajar.", "Me gustaría + infinitive is a polite way to say what you would like to do.", &["future"]),
            b("What does ‘Me gustan los deportes’ mean, and why ‘gustan’?", "It means ‘I like sports’. ‘Gustan’ is plural because ‘los deportes’ is plural.", "Gustar agrees with the thing liked: me gusta el cine, me gustan las películas.", &["grammar"]),
            b("Translate: ‘Ojalá apruebe los exámenes.’", "I hope I pass the exams.", "Ojalá is followed by the subjunctive: apruebe, not apruebo.", &["grammar"]),
            b("Give three connectives for a Grade 9 answer.", "sin embargo (however), además (also), por lo tanto (therefore), ya que (since).", "Use a contrast connective to balance opinions and a reason connective to develop them.", &["writing"]),
            b("Translate: ‘Lo paso fatal cuando hay muchos exámenes.’", "I have a terrible time when there are lots of exams.", "Pasar + lo + adjective describes how you feel; ‘lo paso genial’ means you have a great time.", &["opinions"]),
            b("What do you say in a Spanish role play to ask politely?", "¿Podría…? / Querría… / Me gustaría…", "Using polite request forms and asking a question earns marks for communication.", &["speaking"]),
            b("How does ‘desde hace’ work?", "‘Desde hace’ means ‘for’ with a period of time up to now: Vivo aquí desde hace tres años = I have lived here for three years.", "Use it with the present tense in Spanish.", &["grammar"]),
        ],
        "religious-studies" => vec![
            b("What is the difference between sanctity of life and quality of life?", "Sanctity of life: life is sacred and should not be taken. Quality of life: how far life is worth living based on wellbeing.", "These ideas shape religious views on abortion, euthanasia and war.", &["ethics"]),
            b("Define agape.", "Unconditional, selfless love.", "Agape is central to Christian ethics and the example of Jesus.", &["christianity"]),
            b("What is situation ethics?", "A consequentialist approach that says the most loving action is right in each situation.", "Joseph Fletcher developed it. It focuses on agape rather than fixed rules.", &["ethics"]),
            b("What does 'omnipotent' mean?", "All-powerful.", "It is one of the classic attributes of God, alongside omniscience and omnibenevolence.", &["beliefs"]),
            b("What is a religious vocation?", "A calling from God to a particular way of life or work.", "Examples include priesthood, monastic life or a calling to serve others.", &["beliefs"]),
            b("What do Muslims believe about Tawhid?", "Tawhid is the belief in the oneness of Allah; shirk is the sin of associating partners with Allah.", "Tawhid is the most important belief in Islam and is expressed in the Shahadah.", &["islam"]),
            b("What is the Shahadah?", "The declaration of faith: ‘There is no god but Allah, and Muhammad is the Messenger of Allah.’", "It is the first Pillar of Islam.", &["islam"]),
            b("What is the sanctity of life?", "The belief that life is holy and sacred, given by God, so humans should not take it.", "It shapes Christian views on abortion, euthanasia and war.", &["ethics"]),
            b("Give two reasons some Christians support a just war.", "To defend the innocent and restore peace; war can be a last resort when all peaceful options have failed.", "Just war theory (Aquinas) sets conditions such as just cause, proportionality and legitimate authority.", &["ethics"]),
            b("What is utilitarianism?", "The ethical theory that the right action produces the greatest good for the greatest number.", "It weighs consequences and is often used in debates about euthanasia and animal testing.", &["ethics"]),
        ],
        "psychology" => vec![
            b("What is the difference between the CNS and the PNS?", "The central nervous system is the brain and spinal cord. The peripheral nervous system connects the CNS to the rest of the body.", "The PNS includes the somatic and autonomic nervous systems.", &["brain"]),
            b("What is a neuron?", "A nerve cell that transmits electrical and chemical signals.", "Neurons communicate across synapses using neurotransmitters.", &["brain"]),
            b("Name the four lobes of the brain.", "Frontal, parietal, temporal and occipital.", "The frontal lobe is linked to decision-making and personality. The occipital lobe processes vision.", &["brain"]),
            b("What is the role of the cerebellum?", "It coordinates movement, balance and posture.", "It sits at the back of the brain, below the cerebrum.", &["brain"]),
            b("What is a schema?", "A mental framework that helps organise and interpret information.", "Schemas help us process information quickly but can also lead to stereotypes and memory errors.", &["memory"]),
        ],
        "sociology" => vec![
            b("What is socialisation?", "The process of learning the norms, values and roles of society.", "It can be primary (early childhood, usually family) or secondary (school, peers, media).", &["basics"]),
            b("What is primary socialisation?", "Socialisation in early childhood, mainly within the family.", "Children learn basic norms, language and values from parents or carers.", &["family"]),
            b("What is a nuclear family?", "A household of two parents and their dependent children.", "Other family types include extended, lone-parent, reconstituted and same-sex families.", &["family"]),
            b("What is the hidden curriculum?", "Lessons learned at school through routines and rules, such as obedience, punctuality and competition.", "It is not taught as a formal subject but shapes pupils' values.", &["education"]),
            b("Define material deprivation.", "Lack of money and the resources needed for a healthy, fulfilled life.", "It can affect housing, diet, school resources and educational achievement.", &["education"]),
        ],
        "media-studies" => vec![
            b("What is a media stereotype?", "A simplified, generalised representation of a group that often reinforces assumptions.", "Stereotypes can become harmful when they repeat negative ideas.", &["representation"]),
            b("What does mise-en-scène mean?", "Everything placed in front of the camera: set, costume, lighting, props and actor positioning.", "It is a key part of media language used to create meaning.", &["language"]),
            b("What is a media conglomerate?", "A large company that owns many media businesses across different platforms.", "Conglomerates can control multiple stages of production and distribution.", &["industry"]),
            b("What are uses and gratifications?", "The needs audiences meet through media, such as information, personal identity, social interaction and entertainment.", "The theory sees audiences as active in choosing media to satisfy needs.", &["audience"]),
        ],
        "design-technology" => vec![
            b("What is a design brief?", "A statement of the problem to solve, including the client's needs and constraints.", "A good brief is specific enough to guide design decisions.", &["design"]),
            b("Name three types of motion.", "Linear, rotary and reciprocating (also oscillating).", "Mechanisms change one type of motion into another, such as a cam and follower.", &["mechanisms"]),
            b("What is CAM?", "Computer-aided manufacturing: machines controlled by computers, such as laser cutters and 3D printers.", "CAM improves repeatability and speed after a design is made in CAD.", &["manufacture"]),
            b("What is planned obsolescence?", "Designing a product with a limited useful life so that consumers replace it sooner.", "It can increase sales but contributes to waste and resource use.", &["sustainability"]),
        ],
        "physical-education" => vec![
            b("What does SMART stand for in goal setting?", "Specific, Measurable, Achievable, Realistic and Time-bound.", "SMART goals help athletes focus training and track progress.", &["psychology"]),
            b("Name the three energy systems.", "Aerobic, anaerobic (lactic acid) and ATP–PC (phosphocreatine).", "ATP–PC is for short explosive efforts. Aerobic is for longer, steady exercise.", &["physiology"]),
            b("What is the FITT principle?", "Frequency, Intensity, Time and Type.", "FITT describes how to apply the principle of overload to a training programme.", &["training"]),
            b("Define muscular endurance.", "The ability of a muscle group to keep working for a long period without tiring.", "It is tested with repeated sit-ups or press-ups.", &["fitness"]),
            b("What is aerobic exercise?", "Exercise at a steady pace that uses oxygen to release energy, such as long-distance running.", "Aerobic training improves cardiovascular endurance.", &["physiology"]),
        ],
        "cambridge-national-imedia" => vec![
            b("What is the purpose of a client brief?", "It sets out what the client wants the media product to do, for whom, and within what constraints.", "Always check the brief's audience, purpose, format and deadline before planning.", &["planning"]),
            b("What is a target audience?", "The specific group of people a media product is designed for.", "Age, gender, interests and income can shape how a product is designed and marketed.", &["audience"]),
            b("What is a focus group?", "A small group discussion used to gather feedback on a product or idea.", "Focus groups give detailed opinions but may not represent the whole target audience.", &["research"]),
            b("What is an asset in a media project?", "Any resource used in the product, such as images, audio, video, fonts or graphics.", "Keep a record of where each asset came from for copyright and permissions.", &["planning"]),
        ],
        "cambridge-national-enterprise-marketing" => vec![
            b("What is a customer profile?", "A description of a customer group's characteristics, needs and buying behaviour.", "It helps a business design a product and marketing mix that fits its target segment.", &["marketing"]),
            b("What is a unique selling point (USP)?", "A feature that makes a product different from and better than its competitors.", "A strong USP is clear, hard to copy and valued by customers.", &["marketing"]),
            b("What is a brand?", "A name, design or identity that distinguishes a product and shapes how customers perceive it.", "Brands can build loyalty and let a business charge more than rivals.", &["marketing"]),
            b("What is market research?", "Collecting and analysing information about customers, competitors and the market to support decisions.", "Primary research is new data. Secondary research uses existing data.", &["research"]),
        ],
        "cambridge-national-health-social-care" => vec![
            b("Name three care values in health and social care.", "Any three of: promoting anti-discriminatory practice, maintaining confidentiality, promoting individual rights and choices, supporting dignity, independence, health and safety.", "Care values guide how professionals treat and support individuals.", &["values"]),
            b("What is person-centred care?", "Care planned around the individual's needs, preferences and choices, with them involved in decisions.", "It treats the person as an expert on their own life and needs.", &["values"]),
            b("What is safeguarding?", "Protecting people's health, wellbeing and human rights, and enabling them to live free from harm, abuse and neglect.", "Safeguarding applies to children and adults at risk.", &["safeguarding"]),
            b("What is the difference between growth and development?", "Growth is an increase in physical size. Development is the acquisition of skills and abilities.", "Development includes physical, intellectual, emotional and social areas.", &["development"]),
        ],
        "cambridge-national-sport-science" => vec![
            b("What is the principle of overload?", "Training more than normal so the body adapts and improves fitness.", "Overload must be progressive and matched to the performer's current fitness.", &["training"]),
            b("What is the purpose of a warm-up?", "Raise body temperature and heart rate, mobilise joints and reduce the risk of injury.", "A warm-up usually includes a pulse raiser, mobility work and sport-specific drills.", &["training"]),
            b("What does RICE stand for?", "Rest, Ice, Compression, Elevation.", "RICE is first aid for soft tissue injuries such as sprains.", &["injury"]),
            b("What is cardiovascular endurance?", "The ability of the heart and lungs to supply oxygen to working muscles over a long period.", "It is often tested with a multi-stage fitness test or a 12-minute run.", &["fitness"]),
        ],
        "cambridge-national-engineering" => vec![
            b("What is a tolerance on an engineering drawing?", "The acceptable range of variation in a dimension for a part to fit and work correctly.", "Tighter tolerances improve accuracy but usually cost more to manufacture.", &["drawings"]),
            b("What is CAD used for?", "Computer-aided design: creating, modifying and analysing digital drawings and 3D models.", "CAD models can be tested and sent to CAM machines for manufacture.", &["design"]),
            b("What is a jig?", "A device that holds work securely and guides a tool to the correct position for repeatable accuracy.", "Jigs speed up production and make parts more consistent.", &["manufacture"]),
            b("What is lean manufacturing?", "Reducing waste while keeping quality and value for the customer.", "Waste includes defects, waiting, overproduction, inventory and unnecessary motion.", &["manufacture"]),
        ],
        "economics" => vec![
            b("What is opportunity cost?", "The next best alternative given up when a choice is made.", "Every economic choice has an opportunity cost because resources are scarce.", &["basics"]),
            b("What is inflation?", "A sustained rise in the general price level over time.", "It reduces the purchasing power of money. In the UK it is usually measured by the CPI.", &["economy"]),
            b("State the law of demand.", "As the price of a product rises, quantity demanded falls, all other things being equal.", "A movement along the demand curve is caused by a price change.", &["markets"]),
            b("What is GDP?", "The total market value of goods and services produced in a country over a period of time.", "Real GDP adjusts for inflation and is used to compare living standards over time.", &["economy"]),
        ],
        "citizenship-studies" => vec![
            b("What is a democracy?", "A system of government where citizens choose their representatives through free and fair elections.", "The UK is a representative democracy and a constitutional monarchy.", &["politics"]),
            b("What is the rule of law?", "The principle that everyone, including the government, is subject to and accountable under the law.", "It protects citizens from arbitrary use of power.", &["law"]),
            b("What do magistrates do?", "They hear less serious criminal cases in the Magistrates' Court and decide guilt or sentence in many cases.", "More serious cases go to the Crown Court, often with a jury.", &["law"]),
            b("What is proportional representation?", "An electoral system where parties gain seats in rough proportion to the votes they receive.", "The UK uses first-past-the-post for general elections and forms of PR in devolved elections.", &["politics"]),
        ],
        "statistics" => vec![
            b("How do you calculate the mean?", "Add all values and divide by the number of values.", "The mean uses every value but is affected by extreme outliers.", &["summarising"]),
            b("What is the difference between correlation and causation?", "Correlation means two variables are related. Causation means one actually causes the other.", "A third variable may explain a correlation.", &["correlation"]),
            b("What is a stratified sample?", "A sample split into groups (strata) in proportion to their size in the population.", "It makes sure every group is represented.", &["sampling"]),
            b("What is the interquartile range?", "The range of the middle 50% of the data: upper quartile minus lower quartile (Q3 − Q1).", "The IQR is a measure of spread that is not affected by outliers.", &["spread"]),
        ],
        "astronomy" => vec![
            b("What is a light year?", "The distance light travels in one year, about 9.5 trillion kilometres.", "A light year measures distance, not time.", &["basics"]),
            b("What is redshift?", "The stretching of light from objects moving away from us to longer, redder wavelengths.", "The greater the redshift of a distant galaxy, the faster it is receding.", &["cosmology"]),
            b("What happens during a lunar eclipse?", "The Earth passes between the Sun and the Moon, and Earth's shadow falls on the Moon.", "A solar eclipse happens when the Moon passes between the Sun and the Earth.", &["earth-moon"]),
            b("What is the main sequence?", "The stage of a star's life when it fuses hydrogen into helium in its core.", "Our Sun is a main-sequence star.", &["stars"]),
        ],
        "art-fine-art" => vec![
            b("What are the four GCSE Art assessment objectives?", "Develop ideas, refine work by exploring ideas and selecting media, record ideas and observations, and present a personal response.", "All four objectives are weighted equally.", &["assessment"]),
            b("Why annotate sketchbook work?", "To explain your thinking, links to artists and how you will develop your ideas.", "Annotations should analyse, not just describe.", &["sketchbook"]),
            b("What is a primary source in Art?", "Something you observe or record directly, such as your own photographs or drawings from life.", "Secondary sources are other people's images, artworks or research.", &["research"]),
            b("What is a mixed-media approach?", "Using more than one material or technique in the same artwork.", "It can create texture and contrast and show experimentation.", &["techniques"]),
        ],
        "food-prep-nutrition" => vec![
            b("What are the three macronutrients?", "Carbohydrates, proteins and fats.", "They provide energy and the materials needed for growth and repair.", &["nutrition"]),
            b("What is the function of protein in the diet?", "Growth and repair of body tissues, plus a secondary source of energy.", "Sources include meat, fish, eggs, pulses, tofu and dairy.", &["nutrition"]),
            b("What is the 'danger zone' for bacterial growth?", "Roughly 5 °C to 63 °C, where bacteria multiply fastest.", "Keep food out of the danger zone for as short a time as possible.", &["safety"]),
            b("What is a functional property of food?", "How an ingredient behaves in a recipe, such as thickening, emulsifying, setting or gelatinising.", "For example, starch gelatinises when heated in liquid and thickens a sauce.", &["science"]),
        ],
        "music" => vec![
            b("What does 'forte' mean in music?", "Loud.", "The opposite is piano (soft). Mezzo-forte is moderately loud.", &["elements"]),
            b("What is a cadence?", "A pair of chords that ends a musical phrase.", "A perfect cadence (V–I) sounds finished. An imperfect cadence (I–V) sounds unfinished.", &["harmony"]),
            b("What is syncopation?", "Rhythmic emphasis on normally weak beats or off-beats.", "It is common in jazz, pop and Latin music.", &["rhythm"]),
            b("What is a leitmotif?", "A short musical idea linked to a character, place or idea, used to develop a narrative.", "Wagner made leitmotifs famous in his operas.", &["listening"]),
        ],
        // Generic starter cards for every other GCSE and Cambridge National
        // option subject, built from the topics in the curriculum catalogue.
        _ => match crate::curriculum::subject(subject_id) {
            Some(subject) => subject
                .topics
                .iter()
                .take(4)
                .map(|topic| {
                    b(
                        &format!("What are the key points of {} in {}?", topic, subject.short_name),
                        &format!("Give the meaning of the main terms, one key fact and one example for {} ({}). Check the Knowledge Organiser and RAG sheet for this topic.", topic, subject.short_name),
                        "Self-quizzing works best when you explain the idea in your own words, then check it against your organiser.",
                        &[subject.id.as_str()],
                    )
                })
                .collect(),
            None => Vec::new(),
        },
    }
}

pub fn unit_note_body(subject: &Subject) -> String {
    let mut body = String::new();
    for topic in &subject.topics {
        body.push_str(&format!("- [ ] {topic}\n"));
    }
    body.push_str(&format!(
        "\n**Specification:** {} · {}\n\n",
        subject.spec, subject.qualification
    ));
    body.push_str(&format!("#unit-map #{}", subject.id));
    body
}

pub fn welcome_note_body(subject_links: &[String]) -> String {
    let links = if subject_links.is_empty() { "- Add subjects to generate unit maps.".to_string() } else { subject_links.join("\n") };
    format!(
        "Welcome to **Keystone**. This vault keeps your revision notes.\n\n\
         ## Unit maps\n\n{links}\n\n\
         ## Editing\n\n\
         - Click a block to edit it. Click away to see the formatted Markdown.\n\
         - **New note** starts a page. Link ideas with [[wikilinks]] and #tags.\n\
         - **Obsidian sync** keeps this vault in step with your computer.\n\n\
         #welcome #guide"
    )
}

pub fn starter_tasks(now_ms: u64) -> Vec<StarterTask> {
    vec![
        StarterTask {
            title: "Run your first 10-minute Smart Mix".into(),
            subject_id: None,
            due_date: local_date_key(now_ms, 0),
            priority: Priority::High,
            estimate_minutes: 10,
        },
        StarterTask {
            title: "Check your exam dates and add key deadlines".into(),
            subject_id: None,
            due_date: local_date_key(now_ms + DAY_MS, 0),
            priority: Priority::Medium,
            estimate_minutes: 15,
        },
        StarterTask {
            title: "Link an Obsidian vault or write your first note".into(),
            subject_id: None,
            due_date: local_date_key(now_ms + 3 * DAY_MS, 0),
            priority: Priority::Medium,
            estimate_minutes: 20,
        },
    ]
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::curriculum::catalog;

    #[test]
    fn starter_cards_are_valid_and_curated() {
        let cat = catalog();
        let mut curated = 0;
        for subject in &cat {
            for card in starter_cards(&subject.id) {
                assert!(!card.front.trim().is_empty());
                if card.card_type == CardType::Basic {
                    assert!(!card.back.trim().is_empty(), "{} basic card needs a back", subject.id);
                } else {
                    assert!(card.front.contains("{{c") && card.front.contains("::"), "{} cloze syntax", subject.id);
                }
                assert!(!card.tags.is_empty());
            }
            if !starter_cards(&subject.id).is_empty() {
                curated += 1;
            }
        }
        assert!(curated >= 25, "expected a broad starter library, got {curated} subjects");
    }

    #[test]
    fn unit_notes_include_topics() {
        let subject = crate::curriculum::subject("cambridge-national-it").unwrap();
        let body = unit_note_body(&subject);
        assert!(body.contains("cyber security"));
        assert!(body.contains("#cambridge-national-it"));
        assert!(body.contains("OCR J836"));
    }
}
