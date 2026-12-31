//! Curated starter cards, unit-map notes and first-run tasks.

use crate::curriculum::Subject;
use crate::model::{CardType, Priority};
use crate::util::{local_date_key, DAY_MS};

#[path = "starter_curated.rs"]
mod curated;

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

/// Curated starter cards for a subject. Knowledge-heavy subjects have a pack;
/// Spanish and the coursework art/media subjects deliberately have none.
pub fn starter_cards(subject_id: &str) -> Vec<StarterCard> {
    if curated::excluded_subject(subject_id) {
        return Vec::new();
    }
    if let Some(cards) = curated::cards(subject_id) {
        return cards;
    }
    let mut cards = starter_cards_base(subject_id);
    cards.extend(extra_starter_cards(subject_id));
    cards.extend(curated::extra_cards(subject_id));
    cards
}

fn starter_cards_base(subject_id: &str) -> Vec<StarterCard> {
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
        "ancient-history" => vec![
            b("Who was Alexander the Great?", "King of Macedon (356–323 BC) who created one of the largest empires of the ancient world after conquering Persia and Egypt.", "He was tutored by Aristotle and never lost a battle.", &["alexander"]),
            c("Alexander defeated the Persian king Darius III at the battles of Issus (333 BC) and {{c1::Gaugamela}} (331 BC).", "", "These victories ended the Persian Empire and made Alexander ruler of Asia.", &["alexander"]),
            b("Why did Alexander's empire divide after his death?", "He died in 323 BC without a clear adult heir, so his generals (the Diadochi) fought over the territory.", "The empire split into the Hellenistic kingdoms of Macedon, Egypt and the Seleucid Empire.", &["alexander"]),
            b("How did the Macedonian phalanx help Philip II and Alexander win battles?", "Soldiers carried long sarissa spears in a tight formation, which kept enemies at a distance and broke their lines.", "Philip II built the army and united Greece before Alexander invaded Persia.", &["greece-persia"]),
            b("What was the main cause of the Persian Wars?", "Athenian support for the Ionian Revolt and Persian expansion into mainland Greece.", "Darius I wanted to punish Athens and control Greece.", &["greece-persia"]),
            c("At the Battle of Marathon (490 BC), the {{c1::Athenians}} defeated the first Persian invasion.", "", "The Greeks also won at Salamis (480 BC) and Plataea (479 BC).", &["greece-persia"]),
            b("What were the three periods of Roman government?", "The Monarchy (753–509 BC), the Republic (509–27 BC) and the Empire (27 BC onwards).", "Rome began as a kingdom, then rule passed to the Senate and people, then to emperors.", &["rome"]),
            b("Why was the Roman Republic unstable by the 1st century BC?", "Growing inequality, rival generals with loyal armies and the Social War weakened shared rule.", "Civil wars between Marius, Sulla, Pompey and Caesar ended the Republic.", &["rome"]),
            b("What was the significance of Augustus's reign?", "He became the first Roman emperor in 27 BC and established the Principate, keeping one-man rule while appearing to restore the Republic.", "His reign began the Pax Romana, a long period of relative peace.", &["rome"]),
            b("How do historians evaluate an ancient source?", "Consider its author, date, purpose, audience, bias and whether other evidence supports it.", "A source can be useful as evidence of what its author believed, even if it is biased.", &["sources"]),
            b("What was the consequence of the Roman conquest of Britain?", "Britain became part of the Roman Empire, with new towns, roads, villas and a new ruling culture.", "The Romans invaded in AD 43 under Claudius and stayed until about AD 410.", &["causes"]),
        ],
        "classical-civilisation" => vec![
            b("Who were the twelve Olympian gods?", "The main Greek gods, including Zeus, Hera, Poseidon, Athena, Apollo and Artemis, believed to live on Mount Olympus.", "Each god had a sphere of power and was worshipped at temples and festivals.", &["myth"]),
            b("What is a myth?", "A traditional story that explains the world, explores values or celebrates heroes and gods.", "Myths were passed on orally and used in art, drama and religion.", &["myth"]),
            c("Homer's Iliad tells of the final year of the {{c1::Trojan}} War.", "", "The Odyssey tells of Odysseus's ten-year journey home from the same war.", &["homer"]),
            b("What is the Odyssey about?", "Odysseus's long journey home to Ithaca after the Trojan War, facing monsters, storms and the anger of gods.", "It explores themes of cleverness, hospitality and homecoming.", &["homer"]),
            b("What was a Roman domus?", "A town house for wealthy Romans with an atrium, impluvium and peristyle garden.", "Frescoes, mosaics and household shrines show the family's status and values.", &["roman-city"]),
            b("What was the Roman forum used for?", "The public centre for markets, law courts, temples and politics.", "Oratory, elections and business all took place in the forum.", &["roman-city"]),
            b("How was the Roman army organised?", "In legions of about 5,000 men, divided into cohorts and centuries, with strict discipline and fortified camps.", "Training, equipment and organisation made the Roman army hard to defeat.", &["warfare"]),
            b("Why did Athens and Sparta fight in the Peloponnesian War?", "Sparta feared the growth of Athenian power and empire; the war lasted 431–404 BC and ended with Athens defeated.", "Thucydides wrote a famous history of the war.", &["warfare"]),
            c("Roman values included virtus, pietas and {{c1::gravitas}}, shown in literature and public life.", "", "These values shaped how Romans expected citizens and leaders to behave.", &["literature"]),
            b("What does 'hubris' mean in Greek tragedy?", "Excessive pride that leads a character to ignore warnings and suffer a downfall.", "Hubris is often followed by nemesis, the deserved punishment.", &["literature"]),
            b("What helps historians judge the reliability of an ancient source?", "Its author and date, whether it is primary, its purpose and bias, and whether other sources agree with it.", "Herodotus and Livy wrote histories that mixed fact, legend and moral lessons.", &["sources"]),
        ],
        "german" => vec![
            c("In German, the definite article for a masculine noun in the nominative case is {{c1::der}}.", "", "Feminine is die, neuter is das and plural is die.", &["grammar"]),
            b("Translate: 'Ich habe einen Bruder und zwei Schwestern.'", "I have one brother and two sisters.", "Use the accusative for the direct object: einen Bruder.", &["family"]),
            b("Translate: 'In meiner Stadt gibt es einen Park und ein Schwimmbad.'", "In my town there is a park and a swimming pool.", "Gibt es means 'there is' or 'there are'.", &["local-area"]),
            b("How do you say 'I like going to school' using gern?", "Ich gehe gern zur Schule.", "Gern goes after the verb to show you like doing something.", &["school"]),
            b("Translate: 'Letztes Jahr bin ich nach Berlin gefahren.'", "Last year I went to Berlin.", "Bewegungsverben like fahren use sein in the perfect tense.", &["holidays"]),
            b("Translate: 'Ich sehe gern Filme auf meinem Handy.'", "I like watching films on my phone.", "auf meinem Handy uses the dative case after auf for devices.", &["media"]),
            b("What does 'Ich möchte später Arzt werden' mean?", "I would like to become a doctor later.", "Möchte is the polite form of mögen and is followed by an infinitive at the end.", &["future"]),
            b("Translate: 'Wir müssen die Umwelt schützen.'", "We must protect the environment.", "Modal verbs such as müssen send the infinitive to the end of the sentence.", &["global-issues"]),
            b("Where does the verb go in a German main clause?", "The finite verb goes in second position; in a subordinate clause it goes to the end.", "In a question or command the verb comes first.", &["grammar"]),
            b("What does 'weil' do to word order?", "'Weil' (because) is a subordinating conjunction, so the finite verb moves to the end of the clause.", "The same happens with dass, wenn and obwohl.", &["grammar"]),
        ],
        "latin" => vec![
            c("In Latin, the nominative case is used for the {{c1::subject}} of a sentence.", "", "The ending of the noun tells you its job in the sentence.", &["cases"]),
            b("What does the accusative case show?", "The direct object of a verb; it is also used after some prepositions.", "For example, puellam videt = he sees the girl.", &["cases"]),
            b("List the six Latin cases.", "Nominative, vocative, accusative, genitive, dative and ablative.", "The vocative is used for direct address.", &["cases"]),
            b("What is the genitive singular ending of the first declension?", "-ae, for example puellae = of the girl.", "The genitive shows possession and gives the stem for other endings.", &["declensions"]),
            b("How do you form the perfect tense of a regular Latin verb?", "Perfect stem + -i, -isti, -it, -imus, -istis, -erunt (for example amavi = I loved or have loved).", "The perfect describes a completed action.", &["tenses"]),
            b("How do adjectives agree with nouns in Latin?", "In case, number and gender, for example bonus puer (good boy) and bona puella (good girl).", "Adjectives usually follow the noun.", &["adjectives"]),
            b("What does a participle do?", "It is a verbal adjective that describes a noun, such as 'the fleeing man' (vir fugiens).", "Present and perfect participles are common in Latin prose.", &["participles"]),
            b("When is the subjunctive used in Latin?", "For wishes, purpose, indirect questions and commands, often introduced by ut or cum.", "The subjunctive shows uncertainty, purpose or command rather than plain fact.", &["subjunctives"]),
            c("The Roman goddess of wisdom and war was {{c1::Minerva}}; her Greek equivalent was Athena.", "", "Jupiter was the king of the gods and Mars the god of war.", &["mythology"]),
            b("How should you approach a Latin translation?", "Find the main verb, work out the subject and object from the endings, then translate each clause and check the sense.", "Latin word order is flexible, so rely on endings first.", &["translation"]),
            b("Give the Latin for 'and', 'but' and 'because'.", "et = and; sed = but; quod or quia = because.", "Connectives help you follow the argument of a passage.", &["vocabulary"]),
        ],
        "mandarin-chinese" => vec![
            c("The measure word for most people and flat objects in Mandarin is {{c1::个 (ge)}}.", "", "For example, 一个哥哥 yi ge gege = one older brother.", &["sentence-patterns"]),
            b("What are the four tones in Mandarin?", "First tone (high level), second tone (rising), third tone (falling-rising) and fourth tone (falling).", "Tone changes the meaning of a word, so practise listening and repeating.", &["characters-tones"]),
            b("How do you say 'I have one older brother' in Mandarin?", "我有一个哥哥 (Wo you yi ge gege).", "有 (you) means 'to have'.", &["family"]),
            b("Translate: '我喜欢打篮球和听音乐.'", "I like playing basketball and listening to music.", "喜欢 (xihuan) = to like; it is followed by a verb or noun.", &["hobbies"]),
            b("How do you say 'I go to school by bus'?", "我坐公共汽车去学校 (Wo zuo gonggong qiche qu xuexiao).", "坐 (zuo) = to travel by; 去 (qu) = to go.", &["school"]),
            b("What does '我要喝水' mean?", "I want to drink water.", "要 (yao) = to want; 喝 (he) = to drink; 水 (shui) = water.", &["food-health"]),
            b("How do you say 'I would like to become a teacher'?", "我想当老师 (Wo xiang dang laoshi).", "想 (xiang) + verb means 'want to' or 'would like to'.", &["future"]),
            b("What does '我们应该保护环境' mean?", "We should protect the environment.", "应该 (yinggai) = should; 保护 (baohu) = to protect.", &["global-issues"]),
            b("How is a yes/no question formed in Mandarin?", "Add 吗 (ma) at the end of the statement, for example 你好吗? (Ni hao ma? = How are you?).", "The word order of the statement does not change.", &["sentence-patterns"]),
            b("What are the three parts of a Mandarin character you can learn to recognise?", "The meaning component (radical), the sound component and the strokes written in a fixed order.", "Learning radicals helps you guess the meaning of new words.", &["characters-tones"]),
        ],
        "italian" => vec![
            c("In Italian, 'I am' is sono and 'I have' is {{c1::ho}}.", "", "Essere and avere are irregular verbs used to build many tenses.", &["grammar"]),
            b("Translate: 'Ho una sorella e un fratello.'", "I have one sister and one brother.", "Fratello and sorella mean brother and sister.", &["family"]),
            b("Translate: 'Nella mia citta c'e un parco e ci sono molti negozi.'", "In my town there is a park and there are many shops.", "C'e means 'there is'; ci sono means 'there are'.", &["local-area"]),
            b("What does 'Mi piace andare a scuola' mean?", "I like going to school.", "Mi piace + singular noun or infinitive means 'I like'.", &["school"]),
            b("Translate: 'L'anno scorso sono andato in Italia.'", "Last year I went to Italy.", "Andare uses essere in the passato prossimo, so the participle agrees with the subject.", &["holidays"]),
            b("How do you say 'I am going to study this evening'?", "Stasera vado a studiare.", "The near future uses andare + a + infinitive.", &["future"]),
            b("Translate: 'Dobbiamo proteggere l'ambiente.'", "We must protect the environment.", "Dovere is a modal verb followed by an infinitive.", &["global-issues"]),
            b("How do you form the passato prossimo of most verbs?", "Present tense of avere or essere + past participle, for example ho mangiato (I ate or have eaten).", "Regular -are participles end in -ato, -ere in -uto and -ire in -ito.", &["grammar"]),
            b("Which verbs take essere in the passato prossimo?", "Verbs of movement or change of state, such as andare, venire, arrivare and partire; the participle agrees with the subject.", "Ho andato is wrong: it is sono andato.", &["grammar"]),
            b("What does 'Guardo sempre i video sul telefono' mean?", "I always watch videos on my phone.", "Sempre means always and usually goes after the verb.", &["media"]),
        ],
        "polish" => vec![
            c("In Polish, 'I am' is jestem and 'you are' (informal) is {{c1::jesteś}}.", "", "Polish pronouns are often dropped because the verb ending shows the person.", &["grammar"]),
            b("Translate: 'Mam brata i dwie siostry.'", "I have a brother and two sisters.", "Miec = to have; dwie is used with feminine nouns.", &["family"]),
            b("Translate: 'W moim mieście jest park i dużo sklepów.'", "In my town there is a park and lots of shops.", "Jest = there is; there is no separate word for 'a' in Polish.", &["local-area"]),
            b("What does 'Lubię chodzić do szkoły' mean?", "I like going to school.", "Lubic + infinitive means 'to like doing something'.", &["school"]),
            b("Translate: 'W zeszłym roku pojechałam do Polski.'", "Last year I went to Poland (female speaker).", "Male speakers say pojechałem; the past tense agrees with the subject's gender.", &["holidays"]),
            c("The Polish word for 'thank you' is {{c1::dziękuję}}.", "", "Proszę means please or you're welcome.", &["vocabulary"]),
            b("How do you say 'I would like to become a doctor'?", "Chciałbym zostać lekarzem (male speaker) or Chciałabym zostać lekarką (female speaker).", "The form of 'would like' changes with gender.", &["future"]),
            b("Translate: 'Musimy chronić środowisko.'", "We must protect the environment.", "Musiec = must; it is followed by an infinitive.", &["global-issues"]),
            b("How do Polish nouns change in the accusative case?", "Feminine nouns often add -ę; masculine inanimate nouns usually stay the same; masculine animate nouns take the genitive ending.", "Accusative is used for the direct object.", &["grammar"]),
            b("Translate: 'Oglądam filmy w internecie.'", "I watch films on the internet.", "Ogladac = to watch; w internecie = on the internet.", &["media"]),
        ],
        "urdu" => vec![
            c("Urdu is written from {{c1::right to left}} in a Perso-Arabic script.", "", "It is read and written right to left, like Arabic and Persian.", &["script"]),
            b("In Urdu, how do you say 'My name is Ali'?", "Mera naam Ali hai (میرا نام علی ہے).", "Literally: My name Ali is.", &["basics"]),
            b("Translate: 'Mujhe cricket khelna pasand hai.'", "I like playing cricket.", "Mujhe pasand hai = I like; the verb comes before pasand hai.", &["hobbies"]),
            b("How do you say 'I go to school every day'?", "Main har din school jaata hoon (male speaker) / jaati hoon (female speaker).", "The final verb agrees with the speaker's gender.", &["school"]),
            b("Translate: 'Kal main Dilli gaya.'", "Yesterday I went to Delhi (male speaker).", "Gaya is masculine; a female speaker says gayi.", &["past"]),
            b("What does 'Main doctor banna chahta hoon' mean?", "I want to become a doctor (male speaker).", "Chahta hoon (male) or chahti hoon (female) = I want.", &["future"]),
            b("How do you say 'We must protect the environment'?", "Humein mahaul ki hifazat karni chahiye.", "Chahiye expresses duty or need: 'one ought to'.", &["global-issues"]),
            b("What is the difference between the past habitual and the past perfect in Urdu?", "The habitual past (karta tha) describes repeated past actions; the past perfect (kiya tha) describes an action completed before another past moment.", "Example: Main roz khelta tha = I used to play every day.", &["grammar"]),
            b("How do Urdu nouns show gender?", "Every noun is masculine or feminine, and adjectives and verbs agree with the noun's gender and number.", "For example, achha larka (good boy) and achhi larki (good girl).", &["grammar"]),
            b("Translate: 'Main television dekhta hoon.'", "I watch television (male speaker).", "Dekhna = to see or watch; dekhta/dekhti changes with gender.", &["media"]),
        ],
        "arabic" => vec![
            c("Arabic is written from {{c1::right to left}}.", "", "Arabic script has 28 letters and is cursive.", &["script"]),
            b("How do you say 'My name is Sara' in Arabic?", "Ismi Sara (اسمي سارة).", "Ismi = my name.", &["basics"]),
            b("Translate: 'أحب أن ألعب كرة القدم.'", "I like playing football.", "Uhibbu = I like; an al'ab = to play.", &["hobbies"]),
            b("How do you say 'I go to school by bus'?", "Adhhabu ila al-madrasa bil-hafila (أذهب إلى المدرسة بالحافلة).", "Providing full vowel marks is helpful when revising.", &["school"]),
            b("What does 'أريد أن أكون طبيباً' mean?", "I want to become a doctor.", "Uridu = I want; akuna = to be.", &["future"]),
            b("Translate: 'يجب أن نحمي البيئة.'", "We must protect the environment.", "Yajibu an = it is necessary that / must.", &["global-issues"]),
            b("Translate: 'أنا من إنجلترا.'", "I am from England.", "Min = from.", &["family"]),
            b("How many letters are in the Arabic alphabet, and how do they join?", "28 letters in a cursive script; letters join both ways except six letters that do not connect to the following letter.", "The non-connecting letters include ا, د, ذ, ر, ز and و.", &["script"]),
            b("What is the difference between the past tense and the present tense in Arabic?", "The past tense uses suffixes on a stem (kataba = he wrote); the present tense uses prefixes for present or future actions (yaktubu = he writes).", "Arabic has three short vowels and three long vowels.", &["grammar"]),
            b("Translate: 'أشاهد التلفاز كل مساء.'", "I watch television every evening.", "Kull masa' = every evening.", &["media"]),
        ],
        "art-graphic-communication" => vec![
            c("GCSE Art and Design is assessed on four assessment objectives, which are weighted {{c1::equally}}.", "", "Each objective is worth 25% of the marks.", &["assessment"]),
            b("Name four areas of graphic communication.", "Advertising, illustration, typography, packaging (also branding and web design).", "Graphic communication uses words and images together to send a message.", &["areas"]),
            b("What is typography?", "The design and arrangement of letterforms to communicate a message and create a visual style.", "Font choice, size, spacing and layout all affect how text is read.", &["areas"]),
            b("Who should you research for graphic design work, and what should you record?", "Designers, studios and design movements; record images, analyse their techniques and explain how they influence your ideas.", "Strong research connects directly to your own developing designs.", &["research"]),
            b("What is a thumbnail sketch?", "A small, quick line drawing used to try out layout and composition ideas before developing them.", "Make several thumbnails to compare different arrangements.", &["recording"]),
            b("Name two print or digital processes used in graphic communication.", "Screen printing, lino printing, digital illustration, photo editing or vector graphics.", "Explain why you chose a process and what effect it created.", &["experimenting"]),
            b("What happens in the 10-hour externally set assignment?", "You produce a finished outcome and supporting preparatory work under supervised exam conditions.", "Plan your time for research, development and the final piece.", &["esa"]),
            b("What does AO3 ask you to do?", "Record your ideas, observations and insights relevant to your intentions as your work progresses.", "Annotate your photographs, sketches and experiments.", &["assessment"]),
            b("How do you refine and present a final graphic outcome?", "Select and improve the strongest idea, apply consistent typography and colour, and present it professionally with clear annotations.", "Presentation can include mock-ups in context, such as on a poster or product.", &["presenting"]),
            b("What does AO2 ask you to do?", "Refine your work by exploring ideas and selecting and experimenting with appropriate processes, media and materials.", "Show a clear journey from simple experiments to a refined design.", &["assessment"]),
        ],
        "art-3d-design" => vec![
            c("Three-dimensional design includes areas such as architecture, sculpture, product design and {{c1::interior design}}.", "", "Choose a starting point from one of these areas for your portfolio.", &["areas"]),
            b("Name three materials used in 3D design.", "Any three of: wood, metal, clay, plaster, card, textiles, glass, plastic or resin.", "Each material has different properties and working methods.", &["materials"]),
            b("Why record models and maquettes in your sketchbook?", "They test form, scale, construction and materials and show how your ideas develop through photographs and annotations.", "Photograph each model from several angles and annotate what you learned.", &["recording"]),
            b("What does research into designers, makers and cultures add to your work?", "It gives context and inspiration for your own ideas, which you should analyse and connect to your designs.", "Research should influence your making, not just fill a page.", &["research"]),
            b("Which sculptors or designers could you research for 3D design?", "For example Barbara Hepworth, Henry Moore, Rachel Whiteread or Zaha Hadid.", "Link their forms, materials or ideas to your own designs.", &["research"]),
            b("What should your annotations explain in a 3D portfolio?", "What you made, why you chose the materials and techniques, what problems you solved and how you will develop the idea.", "Write annotations as you work, not at the end.", &["recording"]),
            b("How do you present a 3D outcome professionally?", "Photograph the final piece from several angles and, where suitable, show it in a setting or context.", "Good presentation shows scale, surface and detail clearly.", &["presenting"]),
            b("What does AO2 ask you to do?", "Refine your work by exploring ideas and selecting and experimenting with appropriate processes, media, materials and techniques.", "Show a clear progression from first tests to a refined outcome.", &["assessment"]),
            b("How is the externally set assignment structured?", "You choose from a paper's starting points, prepare a body of work and make a final 3D outcome during 10 hours of supervised time.", "Use the preparation time to test materials and plan the final piece.", &["esa"]),
            b("What does AO4 require in 3D design?", "A personal and meaningful response that realises your intentions and shows understanding of visual language.", "The final outcome must clearly connect to your research and development.", &["assessment"]),
        ],
        "art-photography" => vec![
            c("In photography, the amount of light reaching the sensor is controlled by the aperture, shutter speed and {{c1::ISO}}.", "", "These three settings are called the exposure triangle.", &["camera"]),
            b("What does aperture control?", "The size of the lens opening, which affects exposure and the amount of background blur (depth of field).", "A wide aperture (small f-number) gives a shallow depth of field.", &["camera"]),
            b("What does shutter speed control?", "How long the sensor is exposed to light; fast speeds freeze motion and slow speeds create blur.", "Slow shutter speeds need a tripod to avoid camera shake.", &["camera"]),
            b("What is the rule of thirds?", "A composition guide that places key elements near the intersections of an imaginary 3x3 grid.", "It helps create balance and a clear focal point.", &["composition"]),
            b("What is the difference between a wide-angle and a telephoto lens?", "Wide-angle lenses capture wide scenes with deep space; telephoto lenses magnify distant subjects and compress perspective.", "Choose the lens that suits the subject and the effect you want.", &["camera"]),
            b("Name two image-editing adjustments in photography.", "Brightness and contrast, cropping, colour balance, saturation, levels or sharpening.", "Explain why you edited each image, not just what you did.", &["editing"]),
            b("What should photographer research include?", "Examples of the photographer's work, analysis of their techniques and ideas, and how it influenced your own shoot.", "Link each photographer to a specific part of your project.", &["research"]),
            b("What is a contact sheet and why make one?", "A grid of images from a shoot, used to compare and select the strongest photographs for development.", "Annotate your choices to show why certain images are strongest.", &["recording"]),
            b("What does AO4 ask for in photography?", "A personal and meaningful response that realises your intentions and demonstrates understanding of visual language.", "Your final portfolio should show a clear journey from research to outcome.", &["assessment"]),
            b("What happens in the photography externally set assignment?", "You respond to a starting point with preparatory studies and produce a final outcome in 10 hours of supervised time.", "Plan shoots, editing and printing or presentation in advance.", &["esa"]),
        ],
        "art-textiles" => vec![
            c("In textiles, {{c1::batik}} is a technique where a hot wax resist is applied to fabric before dyeing.", "", "The wax stops the dye reaching the covered areas of fabric.", &["techniques"]),
            b("Name three textile techniques.", "Any three of: batik, tie-dye, printing, embroidery, applique, felting, weaving, knitting or quilting.", "Experiment with each technique before choosing one for your final piece.", &["techniques"]),
            b("What is applique?", "A technique where pieces of fabric are sewn or bonded onto a background fabric.", "It is often used to build pattern, texture or imagery.", &["techniques"]),
            b("How do you analyse a textile designer's work?", "Describe the materials, techniques, colour palette and mood, then explain how the ideas could influence your own work.", "Link the designer's choices to your own emerging theme.", &["research"]),
            b("What is a sample in textiles, and why make one?", "A small test piece that experiments with a technique, material or colour combination before using it in the final outcome.", "Samples show your experiments and help you choose the best approach.", &["samples"]),
            b("Which textile artists or designers could you research?", "For example Alice Kettle (embroidery), Kaffe Fassett (colour and patchwork), William Morris (pattern) or Zandra Rhodes (fashion print).", "Choose someone whose work connects to your theme.", &["research"]),
            b("What is the difference between natural and synthetic fibres?", "Natural fibres come from plants or animals (cotton, wool, silk); synthetic fibres are made by humans (polyester, nylon, acrylic).", "The fibre affects how fabric feels, dyes and lasts.", &["materials"]),
            b("What does AO2 ask you to do in textiles?", "Refine your work by exploring ideas and selecting and experimenting with appropriate textile materials, techniques and processes.", "Show your trials and explain your decisions.", &["assessment"]),
            b("What happens during the 10-hour textiles outcome?", "You make your final textile piece under supervised exam conditions, applying the techniques you developed in your portfolio.", "Prepare your materials and plan your time before the exam.", &["esa"]),
            b("What does AO3 ask you to record in textiles?", "Ideas, observations and insights relevant to your intentions as your work progresses.", "Annotate photographs, samples and sketches throughout the project.", &["assessment"]),
        ],
        "film-studies" => vec![
            c("In film studies, mise-en-scene includes set, lighting, costume, props and {{c1::actor positioning}}.", "", "Every element placed in frame can create meaning.", &["language"]),
            b("What is genre?", "A category or type of film defined by shared conventions, such as horror, comedy, science fiction or thriller.", "Genres can change and mix over time.", &["genre"]),
            b("What is narrative in film?", "The way the story is told to the audience through plot, characters, structure and cause and effect.", "Narrative can be linear, non-linear or open-ended.", &["narrative"]),
            b("Name two ways films represent groups or places.", "Through stereotypes and countertypes, camera work, music, costume and dialogue.", "Analyse whether a representation challenges or repeats assumptions.", &["representation"]),
            b("How do film industries promote and distribute films?", "Through trailers, posters, social media, film festivals and release strategies on different platforms.", "Marketing shapes who hears about a film and when.", &["industry"]),
            b("What is a blockbuster?", "A big-budget film designed to be a major commercial success, supported by global marketing and a wide release.", "Franchises and sequels are common blockbuster strategies.", &["industry"]),
            b("What is global film and why is it important?", "Films produced outside Hollywood, such as world cinema, which show different cultures, languages and styles.", "Global films widen the range of stories and perspectives audiences see.", &["global"]),
            b("Name one period in US film history and its style.", "Classical Hollywood (1930s-50s) used studio genres and star actors; New Hollywood (late 1960s-70s) was more director-led and experimental.", "Each period reflects changes in technology, audience and industry.", &["us-film"]),
            b("How do you evaluate your own film production?", "Refer to your intentions, research, planning, technical choices and how the finished product communicates meaning to the audience.", "Be specific about strengths and areas to improve.", &["production"]),
            b("What is the difference between production and evaluation?", "Production is planning, shooting and editing the film; evaluation is judging how well the finished film met its intentions and audience.", "Use feedback and evidence in your evaluation.", &["production"]),
        ],
        "drama" => vec![
            c("A monologue is a long speech by {{c1::one}} character, while a duologue is a scene for two.", "", "Monologues are used to reveal a character's thoughts.", &["interpreting"]),
            b("What is devising theatre?", "Creating an original piece of drama from ideas, stimuli and improvisation, usually in a group.", "Devised work is shaped by the group's research, rehearsal and choices.", &["devising"]),
            b("What is a stimulus in drama?", "A starting point for devising, such as a photograph, poem, newspaper story or piece of music.", "Use research on the stimulus to develop ideas and meaning.", &["devising"]),
            b("Name three theatre roles other than actor.", "Director, playwright, set designer, lighting designer, costume designer, stage manager or sound designer.", "Each role contributes to the meaning of the performance.", &["theatre-roles"]),
            b("What is naturalistic theatre?", "A style that aims to show real life convincingly, with realistic settings, dialogue and acting.", "Stanislavski developed techniques to help actors create believable characters.", &["practitioners"]),
            b("What is epic theatre (Brecht)?", "A style that reminds the audience they are watching a play, using placards, narration and direct address to make them think critically.", "Brecht wanted audiences to question the message, not just feel emotion.", &["practitioners"]),
            b("How should you write a live theatre evaluation?", "Describe key moments, use theatre terminology (lighting, staging, costume, voice) and explain how the choices created meaning for the audience.", "Support each point with a specific moment from the performance.", &["evaluation"]),
            b("What does 'interpreting theatre' mean?", "Understanding and analysing how a play is staged and performed, including design and directorial choices.", "Focus on how meaning is created for the audience.", &["interpreting"]),
            b("What does a performer do to interpret a script?", "Explore the character's objectives, relationships and context, and use vocal and physical skills to communicate them.", "Vocal skills include pitch, pace, pause and volume; physical skills include gesture and movement.", &["performing"]),
            b("What is staging in theatre?", "The way a performance is arranged in the space, including set, levels, entrances and audience position.", "Staging choices such as thrust, proscenium or traverse affect the audience's experience.", &["theatre-roles"]),
        ],
        "dance" => vec![
            c("Dance actions include travel, turn, {{c1::elevation}} (jump) and gesture, with balance and stillness.", "", "Actions are combined with space, dynamics and relationships.", &["technical-skills"]),
            b("What are the five sections of a dance warm-up?", "Pulse raiser, mobility, stretching, strengthening and skill rehearsal.", "A warm-up prepares the body and reduces the risk of injury.", &["safe-practice"]),
            b("Name three performance skills in dance.", "Focus, projection, spatial awareness, musicality, timing, expression or stamina.", "Performance skills help the audience read the intention of the movement.", &["performance"]),
            b("What is choreography?", "The art of planning and creating dance movement and sequences.", "Choreographers make decisions about movement, space, dynamics and music.", &["choreography"]),
            b("Name three choreographic devices.", "Unison, canon, repetition, motif, contrast, mirroring, levels or formation changes.", "Devices help develop movement material and create interest.", &["choreography"]),
            b("What is a dance motif?", "A short, recurring movement phrase that can be developed throughout a dance.", "A motif can be changed in size, speed, direction or level.", &["choreography"]),
            b("Name two professional dance works and their choreographers.", "For example A Linha Curva by Itzik Galili, Shadows by Christopher Bruce, Within Her Eyes by James Cousins or Emancipation of Expressionism by Kenrick Sandy.", "Set works are studied for choreographic intent, style and production features.", &["professional-works"]),
            b("Why is safe practice important in dance?", "It prevents injury, so dancers warm up, use correct technique, keep hydrated and work safely in the space.", "Cool down after exercise and report injuries to your teacher.", &["safe-practice"]),
            b("How do you analyse a dance work?", "Describe the movement, dancers, spatial design, aural setting and costume, then explain the choreographic intent.", "Use the four frameworks: choreographic intent, movement, dancers and production features.", &["appreciation"]),
            b("What are the set phrases in GCSE dance used for?", "Short technical sequences that test accuracy, control, strength and performance quality.", "Set phrases are performed solo and developed in choreography.", &["technical-skills"]),
        ],
        "engineering" => vec![
            c("In engineering, a {{c1::tolerance}} is the acceptable range of variation in a dimension.", "", "Tighter tolerances improve accuracy but usually cost more to manufacture.", &["drawings"]),
            b("Name three properties of materials that engineers consider.", "Strength, hardness, malleability, durability, conductivity, density or elasticity.", "Choose materials to suit the job and the manufacturing process.", &["materials"]),
            b("What is the difference between ferrous and non-ferrous metals?", "Ferrous metals contain iron and are magnetic (steel, cast iron); non-ferrous metals do not contain iron (aluminium, copper, brass).", "Rusting is a problem for ferrous metals unless they are protected.", &["materials"]),
            b("What is an orthographic projection?", "A 2D drawing showing an object from the front, side and plan views, with dimensions and hidden detail lines.", "Views are arranged in line with each other so they can be read together.", &["drawings"]),
            b("Name two types of engineering drawing view.", "Orthographic, isometric, sectional, exploded or part view.", "Isometric drawings show a 3D view with lines at 30 degrees.", &["drawings"]),
            b("What is the difference between additive and subtractive manufacturing?", "Additive builds parts up layer by layer (3D printing); subtractive removes material (milling, turning, drilling).", "Choose the process that suits the material, shape and batch size.", &["manufacture"]),
            b("What is quality control in engineering?", "Checking products against the specification and tolerances during and after manufacture to make sure they work and are consistent.", "Quality control can use measurement, templates, jigs and testing.", &["quality"]),
            b("What is the engineering design process?", "Identify the problem and requirements, research and design, model and test, manufacture, then evaluate.", "Testing and evaluation lead to improvements.", &["problem-solving"]),
            b("What should an NEA engineering project include?", "A design brief and specification, research, sketches and CAD, a made and tested prototype, and an evaluation.", "Keep evidence of each stage and record your testing results.", &["nea"]),
            b("What does CAD help engineers do?", "Create, edit and test accurate 2D and 3D designs, simulate performance and send files to CAM machines.", "CAD stands for computer-aided design.", &["cad"]),
            b("What is a mechanical system and what is an electrical system?", "A mechanical system uses parts such as gears, levers, cams and linkages to move; an electrical system uses circuits, components and power sources.", "Many products combine both, for example a robotic arm with motors and sensors.", &["systems"]),
        ],
        "further-maths" => vec![
            c("The quadratic formula gives the solutions of ax² + bx + c = 0 as x = {{c1::(-b ± √(b² − 4ac)) / 2a}}.", "", "The discriminant b² − 4ac tells you how many real roots there are.", &["algebra"]),
            b("What does the discriminant b² − 4ac tell you about a quadratic?", "If it is positive there are two distinct real roots; zero means one repeated root; negative means no real roots.", "On a graph, the roots are where the curve crosses the x-axis.", &["algebra"]),
            b("What is the equation of a circle centred at the origin with radius r?", "x² + y² = r².", "A circle with centre (a, b) has equation (x − a)² + (y − b)² = r².", &["graphs"]),
            b("What is the gradient of a line perpendicular to a line with gradient m?", "−1/m. The two gradients multiply to −1.", "Perpendicular lines meet at 90°.", &["graphs"]),
            c("For f(x) = x³, the derivative is f′(x) = {{c1::3x²}}.", "", "For f(x) = xⁿ, the derivative is n·xⁿ⁻¹.", &["calculus"]),
            b("How do you find the turning points of a curve using calculus?", "Differentiate to find dy/dx, solve dy/dx = 0 for x, then substitute back to find y. Use the second derivative or a sign check to classify each point.", "A positive second derivative gives a minimum; a negative second derivative gives a maximum.", &["calculus"]),
            b("What does a matrix with determinant 0 mean?", "It has no inverse, so it is singular and represents a transformation that squashes a 2D shape onto a line or a point (area scale factor 0).", "You can use matrices to describe rotations, reflections and enlargements.", &["matrices"]),
            b("What is the sine rule?", "a / sin A = b / sin B = c / sin C. Use it for a non-right-angled triangle when you know a side and its opposite angle.", "Use the cosine rule when you know two sides and the angle between them, or all three sides.", &["trigonometry"]),
            b("How do you prove a statement by exhaustion?", "Check every possible case within the scope of the statement, for example by testing all possible remainders when dividing by 3.", "Exhaustion can prove a general statement when there are only a small number of cases.", &["proof"]),
            b("What is the difference between the mean and the median?", "The mean is the total divided by the number of values and uses every value; the median is the middle value when the data is ordered and is not affected by extreme values.", "For skewed data the median often describes a typical value better.", &["statistics"]),
        ],
        // Unknown subject ids get no cards.
        _ => Vec::new(),
    }
}

/// Extra curated cards added alongside the base packs so every subject covers
/// its full curriculum topic list and includes at least one cloze card.
fn extra_starter_cards(subject_id: &str) -> Vec<StarterCard> {
    match subject_id {
        "history" => vec![
            c("The Treaty of Versailles was signed in {{c1::1919}} and blamed Germany for starting the First World War.", "", "It is also called the Paris Peace Settlement.", &["weimar"]),
            b("What is a thematic study in history?", "A study of one theme, such as medicine or crime, across a long period of time, looking at change and continuity.", "Use key features, causes and consequences to explain the development of the theme.", &["thematic"]),
            b("What is a historic environment study?", "A study of a specific site or place in its historical context, for example a castle, town or battlefield.", "Link the site's features to the wider period you are studying.", &["environment"]),
        ],
        "geography" => vec![
            c("The wearing away of rock by rivers, waves and glaciers is called {{c1::erosion}}, while weathering breaks rock down where it sits.", "", "Transportation and deposition move and drop the broken material.", &["landscapes"]),
            b("Name two impacts of tropical rainforest deforestation.", "Loss of biodiversity and release of stored carbon dioxide (also soil erosion and loss of homes for indigenous people).", "Sustainable management includes replanting and using rainforest products carefully.", &["ecosystems"]),
            b("Give one strategy to reduce the development gap.", "Tourism, fair trade, investment or microfinance loans help poorer countries earn income and improve services.", "Evaluate how far each strategy improves life for local people.", &["economic-world"]),
            b("What does a flood hydrograph show?", "How river discharge changes over time after a rainfall event: peak discharge, lag time and the rising and falling limbs.", "A short lag time means the river responds quickly to rain.", &["rivers"]),
            b("Name one coastal management scheme and how it works.", "Groynes trap sediment and widen the beach; sea walls reflect wave energy; beach nourishment adds sand.", "Hard engineering is costly and can affect other stretches of coast.", &["coasts"]),
            b("What is urban regeneration?", "Reinvesting in a run-down urban area to improve housing, jobs, transport and the environment.", "Regeneration can attract investment but may raise house prices for local people.", &["urban"]),
            b("Describe one fieldwork method for measuring river characteristics.", "Measure velocity with a flow meter or float, and channel width and depth with a tape and ruler at several points along the river.", "Sampling at intervals helps identify changes downstream.", &["fieldwork"]),
            b("What is a weather hazard and what is one effect of climate change on it?", "An extreme weather event such as a drought, storm or heatwave; climate change is making some hazards more frequent and intense.", "Responses include prediction, building design and emergency planning.", &["weather"]),
        ],
        "computer-science" => vec![
            b("What is the difference between RAM and ROM?", "RAM is volatile main memory that stores programs and data in use; ROM is non-volatile and stores the start-up instructions.", "More RAM lets a computer run more programs at once.", &["systems"]),
            b("What is a variable in a program?", "A named store in memory that holds a value which can change while the program runs.", "Constants hold values that do not change.", &["programming"]),
            b("What does the operating system do?", "It manages hardware, files, memory, users and security, and provides a user interface for programs.", "Examples include Windows, macOS, Linux, Android and iOS.", &["systems-software"]),
            b("Name three common network topologies.", "Star, mesh and bus (also ring and tree).", "A star network uses a central switch; a mesh has many direct connections.", &["networks"]),
            b("What is the difference between a LAN and a WAN?", "A LAN covers a small area such as a school; a WAN covers a large geographical area, such as the internet.", "WANs use infrastructure leased from telecommunications companies.", &["networks"]),
            b("Give one legal or ethical issue in computer science.", "Data protection and privacy, copyright, cybercrime, or the environmental cost of data centres.", "The Data Protection Act 2018 controls how personal data is stored and used.", &["ethics"]),
            b("What are the three basic Boolean operators?", "AND, OR and NOT.", "Truth tables show the output for every possible input.", &["boolean"]),
        ],
        "business" => vec![
            c("Profit is calculated as total revenue minus {{c1::total costs}}.", "", "Total costs = fixed costs + variable costs.", &["finance"]),
            b("What is a franchise?", "A business that pays another business (the franchisor) for the right to use its brand, products and system.", "Franchising gives support and brand recognition but takes a share of profit.", &["ownership"]),
            b("Name the four Ps of the marketing mix.", "Product, Price, Place and Promotion.", "The mix is adjusted to suit the target market and product life cycle.", &["marketing"]),
            b("Explain two ways a business can grow.", "Organic growth by opening new outlets or launching products; external growth through a merger or takeover.", "Growth can bring economies of scale but may reduce control or choice.", &["growth"]),
            b("What is the difference between a stakeholder and a shareholder?", "A shareholder owns part of the business; a stakeholder is anyone affected by or interested in it, such as workers, customers or the local community.", "Stakeholders can have conflicting interests.", &["stakeholders"]),
            b("Name two methods of motivating employees.", "Financial methods such as bonuses and piece rate; non-financial methods such as job rotation, teamwork and praise.", "Motivation affects productivity and staff turnover.", &["hr"]),
            b("What is operations management?", "Planning and controlling the resources and processes that produce a business's goods or services, including stock, quality and suppliers.", "Efficient operations lower costs and improve quality.", &["operations"]),
            b("What is a business case study question asking you to do?", "Apply knowledge to a specific business, make a judgement and justify it with evidence from the case and business theory.", "Use connectives such as 'however' and 'therefore' to build your argument.", &["exam"]),
        ],
        "french" => vec![
            c("In the passe compose, most verbs use {{c1::avoir}} as the auxiliary verb.", "", "Movement verbs such as aller and arriver use etre, and the participle agrees with the subject.", &["grammar"]),
            b("Translate: 'Je m'entends bien avec ma sceur.'", "I get on well with my sister.", "S'entendre bien avec = to get on well with.", &["family"]),
            b("Translate: 'Dans mon college, il y a environ mille eleves.'", "In my school there are about a thousand pupils.", "Il y a = there is or there are; environ = about.", &["school"]),
            b("What does 'Je voudrais devenir medecin plus tard' mean?", "I would like to become a doctor later.", "Je voudrais + infinitive is a polite way to say what you would like to do.", &["future"]),
            b("How do you say 'we should protect the environment' using il faut?", "Il faut proteger l'environnement.", "Il faut + infinitive = one must or we must.", &["global-issues"]),
            b("Translate: 'Hier soir, j'ai regarde un film a la tele.'", "Last night I watched a film on TV.", "The passe compose describes a completed action in the past.", &["media"]),
            b("Translate: 'Pendant les vacances, j'ai visite Paris avec ma famille.'", "During the holidays I visited Paris with my family.", "Pendant les vacances = during the holidays.", &["holidays"]),
            b("Translate: 'Dans ma ville, il y a un parc et beaucoup de magasins.'", "In my town there is a park and lots of shops.", "Beaucoup de = a lot of.", &["local-area"]),
        ],
        "spanish" => vec![
            c("In the preterite, regular -er and -ir verbs take the endings -i, -iste, {{c1::-io}}, -imos, -isteis, -ieron.", "", "Regular -ar verbs take -e, -aste, -o, -amos, -asteis, -aron.", &["past"]),
            b("Translate: 'Me llevo bien con mi hermano.'", "I get on well with my brother.", "Llevarse bien con = to get on well with.", &["family"]),
            b("What does 'En mi opinion, deberiamos proteger el medio ambiente' mean?", "In my opinion, we should protect the environment.", "Deberiamos = we should; the conditional makes suggestions polite.", &["global-issues"]),
            b("Translate: 'El instituto tiene unos mil alumnos.'", "The school has about a thousand pupils.", "Unos or unas before a number means about.", &["school"]),
            b("Translate: 'El verano pasado fui a la playa con mi familia.'", "Last summer I went to the beach with my family.", "Fui is the preterite of ir and ser.", &["holidays"]),
            b("Translate: 'En mi tiempo libre veo series en Netflix.'", "In my free time I watch series on Netflix.", "En mi tiempo libre = in my free time.", &["media"]),
        ],
        "religious-studies" => vec![
            c("Christians believe God is {{c1::omnipotent}}, {{c2::omniscient}} and omnibenevolent.", "", "Omnipotent means all-powerful, omniscient means all-knowing and omnibenevolent means all-loving.", &["beliefs"]),
            c("The Five Pillars of Islam are Shahadah, Salah, Zakat, {{c1::Sawm}} and Hajj.", "", "Sawm is fasting during Ramadan; Hajj is the pilgrimage to Makkah.", &["islam"]),
            b("Name two religious responses to crime.", "Some believe punishment should reform the offender; others support retribution or forgiveness and restorative justice.", "Religious teachings often emphasise both justice and forgiveness.", &["crime"]),
            b("What is a religious teaching about human rights?", "Many religions teach that all humans are made in the image of God and should be treated with dignity and fairness.", "Believers may campaign against poverty, discrimination and injustice.", &["human-rights"]),
            b("Give two religious beliefs about the family.", "Marriage is a gift from God and the family is the basis of society; children should honour their parents.", "Many religious believers see family life as the main place to learn values.", &["family"]),
            b("What is a festival and why do believers celebrate it?", "A special religious occasion that remembers an event or truth and brings the community together, for example Christmas, Easter, Eid or Diwali.", "Festivals often include worship, family meals and charity.", &["practices"]),
            b("Give one religious view on peace and conflict.", "Many believers are pacifists who follow teachings of non-violence; others accept a just war as a last resort to defend the innocent.", "Examples include Jesus's teaching to love enemies and Islamic rules on lawful struggle.", &["peace"]),
        ],
        "psychology" => vec![
            c("The three stores in the multi-store model of memory are sensory memory, {{c1::short-term memory}} and long-term memory.", "", "Information passes through each store using attention, rehearsal and retrieval.", &["memory"]),
            b("What is a laboratory experiment?", "A controlled study in an artificial setting where the researcher manipulates an independent variable and measures a dependent variable.", "High control reduces extraneous variables but may lack ecological validity.", &["research-methods"]),
            b("What is the role of the amygdala?", "It processes emotions, especially fear and aggression, and helps form emotional memories.", "The amygdala is part of the limbic system.", &["brain"]),
            b("What is Piaget's theory of cognitive development?", "Children move through sensorimotor, preoperational, concrete operational and formal operational stages as they develop schemas.", "Object permanence develops in the sensorimotor stage.", &["development"]),
            b("What is social influence?", "The way other people affect our thoughts, feelings and behaviour, including conformity, obedience and peer pressure.", "Asch studied conformity and Milgram studied obedience.", &["social-influence"]),
            b("What is the difference between sensation and perception?", "Sensation is detecting information through the senses; perception is the brain interpreting and making sense of that information.", "Perception uses cues such as size, shape and context.", &["perception"]),
            b("What is a psychological problem explored in GCSE psychology?", "For example depression, addiction or phobias; these are explained and treated using biological, cognitive or behavioural approaches.", "Treatments include therapy, medication and behavioural techniques.", &["problems"]),
        ],
        "sociology" => vec![
            c("Primary socialisation happens in early childhood, mainly within the {{c1::family}}.", "", "Secondary socialisation happens later through school, peers, media and religion.", &["socialisation"]),
            b("What is a meritocracy?", "The idea that society rewards people on merit, such as ability and hard work, rather than on background.", "Functionalists see education as meritocratic; Marxists argue class still limits opportunity.", &["education"]),
            b("Name two functions of education according to functionalists.", "Teaching shared norms and values and preparing pupils for work and social roles.", "Durkheim and Parsons argued education creates social solidarity.", &["education"]),
            b("What is participant observation?", "A research method where the sociologist takes part in the group being studied while observing it.", "It gives rich insight but can be subjective and hard to repeat.", &["research-methods"]),
            b("What is labelling theory?", "The idea that the names or labels given to people, such as 'bright' or 'troublemaker', can influence how they are treated and how they behave.", "Teachers' labels can lead to the self-fulfilling prophecy.", &["education"]),
            b("What is social stratification?", "The ranking of people into unequal groups based on factors such as class, wealth, gender or ethnicity.", "Marxists, functionalists and feminists explain stratification differently.", &["stratification"]),
            b("Name one key sociologist and their idea about crime.", "Merton argued people commit crime when they cannot reach society's goals by legitimate means (strain theory).", "Other key ideas include labelling, subcultures and left and right realism.", &["crime"]),
            b("What is the sociological approach?", "Looking at patterns in society and how social structures and groups shape people's lives and opportunities.", "Sociologists use theory and evidence rather than common sense.", &["approach"]),
        ],
        "media-studies" => vec![
            c("A media product's target {{c1::audience}} is the group it is designed for.", "", "Audiences are grouped by age, gender, interests and income.", &["audience"]),
            b("What is a close study product (CSP)?", "A specific media product, such as a film, magazine, website or video game, studied in detail for its language, representation, industry and audience.", "Learn examples and specific details for each CSP.", &["csp"]),
            b("What is media language?", "The codes and conventions used to create meaning, including camera work, sound, editing, mise-en-scene, typography and colour.", "Analyse how each choice positions the audience.", &["language"]),
            b("What is narrative in media studies?", "The way a media text tells a story through structure, characters, conflict and enigma codes.", "Narrative can be linear, non-linear or serial.", &["language"]),
            b("What is meant by institutional context?", "The ownership, funding, regulation and production conditions of a media product, which shape what can be made and shared.", "Compare public service broadcasters with commercial companies.", &["industry"]),
            b("Name two theories that help analyse audiences.", "Uses and gratifications (audiences actively use media to meet needs) and reception theory (audiences interpret texts differently).", "Apply theory to your CSP examples.", &["audience"]),
            b("How do you create a media product for the NEA?", "Plan research and a statement of aims, produce the product using appropriate media language, then evaluate it against your intentions.", "Show clear links between your research and production choices.", &["production"]),
        ],
        "design-technology" => vec![
            c("A {{c1::cam}} and follower changes rotary motion into reciprocating motion.", "", "Other mechanisms include gears, levers, linkages and belts.", &["mechanisms"]),
            b("What is a smart material?", "A material that changes its properties in response to a change in its environment, such as shape memory alloy or thermochromic pigment.", "Smart materials are used in products such as self-darkening glasses.", &["materials"]),
            b("What is ergonomics?", "Designing products to fit human needs, size, strength and comfort so they are safe and easy to use.", "Anthropometric data such as hand size helps designers set dimensions.", &["design"]),
            b("What are the six Rs of sustainability?", "Rethink, Refuse, Reduce, Reuse, Recycle and Repair.", "Designers use them to reduce waste and environmental impact.", &["sustainability"]),
            b("What is the difference between CAD and CAM?", "CAD is computer-aided design, used to draw and model products; CAM is computer-aided manufacture, where machines make the product from those designs.", "CAD allows quick changes and virtual testing.", &["manufacture"]),
            b("What should the NEA design and make project include?", "A design brief and specification, research, design ideas and development, a made prototype and an evaluation.", "Iterative testing helps improve the final product.", &["nea"]),
            b("What is a programmable system?", "A system using a microcontroller or micro:bit with inputs, processes and outputs controlled by a program.", "Inputs can be sensors; outputs can be LEDs, motors or buzzers.", &["systems"]),
        ],
        "physical-education" => vec![
            c("The FITT principle stands for Frequency, {{c1::Intensity}}, Time and Type.", "", "FITT describes how to apply the principle of overload to training.", &["training"]),
            b("What is maximal oxygen uptake (VO2 max)?", "The maximum amount of oxygen the body can use during exercise; it is a measure of cardiovascular endurance.", "It is measured in millilitres of oxygen per kilogram per minute.", &["physiology"]),
            b("Name three components of fitness other than muscular endurance.", "Cardiovascular endurance, muscular strength, speed, flexibility, agility, balance, coordination, power or reaction time.", "Choose the component that matters most for a given activity.", &["fitness"]),
            b("What is a sedentary lifestyle?", "A lifestyle with little or no physical activity, which increases the risk of obesity, heart disease and type 2 diabetes.", "Regular exercise and reducing sitting time help health.", &["wellbeing"]),
            b("What is the difference between health and fitness?", "Health is a state of complete physical, mental and social wellbeing; fitness is the ability to meet the demands of an activity.", "A fit person can still make unhealthy lifestyle choices.", &["wellbeing"]),
            b("How does the muscular system help movement?", "Muscles work in antagonistic pairs: one contracts (agonist) while the other relaxes (antagonist) to move a joint.", "For example, the biceps and triceps move the elbow.", &["anatomy"]),
            b("What is a socio-cultural influence on sport?", "Factors such as gender, age, income, ethnicity, media and role models that affect participation and performance.", "Schemes such as Sport England funding aim to increase participation.", &["socio-cultural"]),
            b("Name one type of guidance or feedback in sport.", "Visual, verbal or manual guidance; intrinsic or extrinsic feedback such as video analysis or coach comments.", "Feedback should be specific and quick to be useful.", &["psychology"]),
        ],
        "cambridge-national-imedia" => vec![
            c("Pre-production documents include a {{c1::client brief}}, storyboard, script and budget.", "", "Planning documents save time and money during production.", &["preproduction"]),
            b("What is a storyboard?", "A sequence of drawings showing the planned shots or scenes, with notes on camera movement, sound and timing.", "It helps a team visualise and plan a media product.", &["preproduction"]),
            b("What is a visualisation diagram?", "A rough sketch of how a finished graphic or layout will look, including images, text and positioning.", "It is used before creating a digital graphic.", &["preproduction"]),
            b("What is a file format, and which are common for images, audio and video?", "The file type used to store media: PNG, JPEG or SVG for images; MP3 or WAV for audio; MP4 or MOV for video.", "Choose formats that suit quality, file size and the platform.", &["digital-graphics"]),
            b("What is copyright and why does it matter in media projects?", "The legal right of a creator to control how their work is used; you must get permission or use licensed assets.", "Keep records of the sources and licences for every asset.", &["legal"]),
            b("What is the difference between primary and secondary research?", "Primary research is new data you collect, such as a survey or focus group; secondary research uses existing sources such as websites, reports and books.", "Use both to understand your target audience.", &["research"]),
            b("What should you include in your pre-production portfolio evidence?", "The brief, research findings, target audience profile, ideas and drafts, planning documents and a production schedule.", "Explain your decisions and how they follow from the research.", &["portfolio"]),
            b("How do you review and refine a media product?", "Check it against the brief and success criteria, get feedback from the target audience, then make improvements and explain them.", "Record feedback evidence such as survey results or quotes.", &["review"]),
        ],
        "cambridge-national-enterprise-marketing" => vec![
            c("The four Ps of the marketing mix are Product, Price, Place and {{c1::Promotion}}.", "", "Each element must suit the target market and the product's position.", &["marketing-mix"]),
            b("How is profit calculated?", "Profit = total revenue minus total costs.", "Revenue is price times quantity sold; costs can be fixed or variable.", &["finance"]),
            b("What is a target market?", "The specific group of customers a business aims to sell to, based on shared needs and characteristics.", "A clear target market makes marketing decisions easier.", &["segmentation"]),
            b("What is an enterprise proposal?", "A document that sets out a business idea, its target market, marketing mix, costs and likely risks and benefits.", "It is used to present the idea to a bank, investor or competition panel.", &["coursework"]),
            b("What is a pitch?", "A short, persuasive presentation of a business idea to an audience of potential investors or customers.", "A strong pitch is clear, confident and answers likely questions.", &["pitch"]),
            b("What is the difference between primary and secondary market research?", "Primary research collects new data directly from customers, such as surveys or interviews; secondary research uses existing data, such as reports or competitor websites.", "Primary is more specific; secondary is quicker and cheaper.", &["research"]),
            b("What is an entrepreneur?", "A person who takes the risk of starting and running a business, bringing together land, labour, capital and enterprise.", "Entrepreneurs spot opportunities and make decisions.", &["enterprise"]),
            b("Name three costs a new enterprise might have.", "Any three of: stock, equipment, rent, utilities, marketing, wages, insurance or website costs.", "Separate start-up costs from running costs.", &["finance"]),
        ],
        "cambridge-national-health-social-care" => vec![
            c("Care values include promoting {{c1::anti-discriminatory}} practice and maintaining confidentiality.", "", "These values protect dignity, rights and trust.", &["care-values"]),
            b("Name the six life stages.", "Infancy, early childhood, adolescence, early adulthood, middle adulthood and later adulthood.", "Development can be measured physically, intellectually, emotionally and socially.", &["development"]),
            b("What is a barrier to accessing care?", "Something that stops a person using services, such as cost, transport, language, disability, fear or lack of information.", "Care workers can help by giving clear information, interpreters and accessible appointments.", &["barriers"]),
            b("Name three communication skills used in care settings.", "Active listening, clear speech, eye contact, body language, empathy and using the individual's preferred method of communication.", "Communication must be adapted to the person's needs and age.", &["communication"]),
            b("What is a care plan?", "A written plan agreed with the individual that sets out their needs, goals, support and review dates.", "It should be person-centred and reviewed regularly.", &["person-centred"]),
            b("What is a risk assessment in a care setting?", "Identifying hazards and deciding what could go wrong and what measures reduce the risk of harm.", "Examples include infection control, trip hazards and safe moving and handling.", &["safety"]),
            b("What does health and wellbeing include?", "Physical, intellectual, emotional and social health, as well as the absence of illness.", "Wellbeing is affected by lifestyle, relationships, housing and access to care.", &["wellbeing"]),
            b("What should the supporting individuals coursework include?", "A profile of an individual's needs, a plan of activities or support, evidence of the support given and an evaluation of its impact.", "Anonymise personal data and work within safeguarding rules.", &["coursework"]),
        ],
        "cambridge-national-sport-science" => vec![
            c("The principles of training include overload, {{c1::progression}} and reversibility.", "", "Overload must be progressive and matched to the performer's fitness.", &["training"]),
            b("Name three functions of the skeletal system.", "Support, protection of organs, movement (with muscles), blood cell production and mineral storage.", "Bones meet at joints, which allow different types of movement.", &["body-systems"]),
            b("What is the difference between muscular strength and muscular endurance?", "Muscular strength is the maximum force a muscle can exert once; muscular endurance is how long it can keep working without tiring.", "Strength is tested with a one-rep max; endurance with repeated press-ups.", &["fitness"]),
            b("What is a fitness test for cardiovascular endurance?", "The multi-stage fitness test (bleep test) or the 12-minute Cooper run.", "Fitness tests should be valid, reliable and safe for the performer.", &["fitness-testing"]),
            b("What is specificity in training?", "Training should match the demands of the sport or activity, including the energy systems, muscles and skills used.", "A marathon runner and a sprinter need different programmes.", &["training"]),
            b("Name two psychological factors that affect performance.", "Motivation, anxiety, aggression, confidence or concentration.", "Goal setting and mental rehearsal can improve performance.", &["psychology"]),
            b("What does the RICE procedure treat?", "Soft tissue injuries such as sprains: Rest, Ice, Compression and Elevation help reduce swelling and pain.", "Seek medical advice for serious injuries.", &["injury"]),
            b("What should the reducing injury risk coursework include?", "A chosen sport or activity, common injuries, risk factors and a warm-up or prevention programme with reasons.", "Justify each recommendation using sport science knowledge.", &["coursework"]),
        ],
        "cambridge-national-engineering" => vec![
            c("A tolerance is the acceptable {{c1::range of variation}} in a dimension on an engineering drawing.", "", "Tighter tolerances improve accuracy but usually cost more.", &["drawings"]),
            b("Name three health and safety rules in a workshop.", "Wear eye protection, tie back hair and loose clothing, keep aisles clear, use guards and follow machine instructions.", "Always follow your school's risk assessments.", &["safety"]),
            b("What is a design specification?", "A list of measurable requirements the product must meet, such as size, materials, cost, function and safety.", "Each requirement should be testable.", &["specification"]),
            b("What is quality control in engineering?", "Checking products against the specification and tolerances during and after manufacture to make sure they work and are consistent.", "Use measurement, jigs, templates and tests.", &["testing"]),
            b("What is an isometric drawing?", "A 3D drawing that shows an object with vertical edges and lines at 30 degrees, used to communicate shape clearly.", "Dimensions are often added to isometric drawings.", &["drawings"]),
            b("Name two types of engineering drawing.", "Orthographic projection, isometric, sectional, exploded or part view.", "Choose the view that shows the important features most clearly.", &["drawings"]),
            b("What are the stages of designing and making a product?", "Research, design, model or prototype, test, manufacture and evaluate against the specification.", "Testing each stage helps catch problems early.", &["coursework"]),
            b("What does CAD/CAM mean in engineering?", "CAD is computer-aided design for drawing and modelling parts; CAM is computer-aided manufacturing using machines such as 3D printers, laser cutters and CNC mills.", "CAD files are sent to CAM machines for accurate repeatable production.", &["cad"]),
            b("What is the difference between a ferrous and non-ferrous metal?", "Ferrous metals contain iron and are magnetic (steel, cast iron); non-ferrous metals do not contain iron (aluminium, copper, brass).", "Material choice depends on strength, weight, cost and corrosion.", &["materials"]),
            b("What is a risk assessment?", "A document that identifies hazards in a task, who might be harmed and the control measures used to reduce the risk.", "Review it before starting practical work.", &["safety"]),
        ],
        "economics" => vec![
            c("Inflation is a sustained rise in the general {{c1::price level}} over time.", "", "In the UK it is usually measured by the Consumer Prices Index (CPI).", &["economy"]),
            b("What is a market equilibrium?", "The point where quantity demanded equals quantity supplied, setting the equilibrium price.", "A shortage pushes price up; a surplus pushes price down.", &["markets"]),
            b("What are fixed and variable costs?", "Fixed costs do not change with output, such as rent; variable costs change with output, such as raw materials.", "Total costs = fixed costs + variable costs.", &["production"]),
            b("What is globalisation?", "The growing interdependence of countries through trade, investment, technology and migration.", "It can lower prices and create jobs but also cause job losses in some industries.", &["trade"]),
            b("What is an interest rate?", "The price of borrowing money or the reward for saving, set by the central bank in the UK.", "Higher interest rates can reduce borrowing and spending.", &["economy"]),
            b("What is specialisation and the division of labour?", "Workers and firms focus on one task or product where they are most efficient, which raises productivity.", "Division of labour can increase output but may make work repetitive.", &["production"]),
            b("What is an externality?", "A cost or benefit of production or consumption that falls on a third party, such as pollution or a neighbour's tidy garden.", "Governments may tax negative externalities or subsidise positive ones.", &["markets"]),
            b("Explain one way a government can reduce unemployment.", "Spending on infrastructure or training and cutting taxes can increase demand for workers.", "Evaluate using costs, time and effects on inflation.", &["economy"]),
        ],
        "citizenship-studies" => vec![
            c("In a democracy, citizens choose their representatives through free and {{c1::fair}} elections.", "", "The UK is a representative democracy and a constitutional monarchy.", &["politics"]),
            b("What does Parliament consist of?", "The House of Commons, the House of Lords and the monarch.", "Parliament makes laws, debates issues and scrutinises the government.", &["parliament"]),
            b("What is citizenship action?", "A planned activity by citizens to bring about change, such as a campaign, petition, survey or volunteering project.", "Identify the issue, plan the action, carry it out and evaluate the impact.", &["action"]),
            b("What is the difference between civil and criminal law?", "Criminal law deals with offences against society and punishment by the state; civil law resolves disputes between individuals or organisations, usually with compensation.", "The standard of proof is 'beyond reasonable doubt' in criminal cases and 'on the balance of probabilities' in civil cases.", &["law"]),
            b("What is a pressure group?", "An organised group that tries to influence public opinion or government policy without standing for election.", "Examples include trade unions, charities and campaign groups.", &["participation"]),
            b("What protects human rights in the UK?", "The Human Rights Act 1998 brings the European Convention on Human Rights into UK law; courts and public bodies must respect these rights.", "Rights are balanced with responsibilities to others.", &["rights"]),
            b("What are the rights and responsibilities of citizens?", "Rights include voting, free speech and a fair trial; responsibilities include obeying the law, paying tax, jury service and voting.", "Rights and duties are linked in a democracy.", &["rights"]),
            b("What are identities and communities in modern Britain?", "The different groups people belong to, such as local, national, ethnic, religious and online communities, and how they shape society.", "Diverse communities can bring shared strengths and tensions that need respect and dialogue.", &["identities"]),
        ],
        "statistics" => vec![
            c("The interquartile range is the {{c1::upper quartile}} minus the lower quartile (Q3 minus Q1).", "", "It measures the spread of the middle 50% of the data.", &["spread"]),
            b("What is a hypothesis?", "A testable statement about a population or relationship that can be checked using data.", "The null hypothesis states there is no relationship or difference.", &["hypothesis"]),
            b("What is the difference between a sample and a population?", "The population is the whole group being studied; the sample is the smaller group actually measured.", "A representative sample lets you make inferences about the population.", &["sampling"]),
            b("What is the product moment correlation coefficient (PMCC)?", "A number from -1 to 1 that measures the strength and direction of linear correlation between two variables.", "1 is perfect positive correlation, -1 perfect negative and 0 no linear correlation.", &["correlation"]),
            b("Name two types of data.", "Qualitative or quantitative; discrete or continuous; primary or secondary.", "The type of data affects which chart and average you should use.", &["data"]),
            b("How do you draw a box plot?", "Use the minimum, lower quartile, median, upper quartile and maximum, with a box from Q1 to Q3, a line at the median and whiskers to the extremes.", "Outliers are plotted as separate points beyond the whiskers.", &["summarising"]),
            b("What is the difference between a bar chart and a histogram?", "A bar chart shows frequencies of categories; a histogram shows the distribution of continuous data with touching bars whose widths show class intervals.", "Histograms need class width and frequency density.", &["presenting"]),
            b("How should you interpret a statistical claim?", "Check the source, sample size, method, context and whether the data actually supports the claim.", "Correlation does not prove causation.", &["interpreting"]),
        ],
        "astronomy" => vec![
            c("A light year is a unit of {{c1::distance}}, not time.", "", "It is the distance light travels in one year, about 9.5 trillion kilometres.", &["basics"]),
            b("What is the Hertzsprung-Russell diagram?", "A graph of star luminosity against surface temperature, showing the main sequence, giants, supergiants and white dwarfs.", "Hotter stars are plotted on the left.", &["stars"]),
            b("What is a terrestrial planet?", "A small, rocky planet with a solid surface, such as Mercury, Venus, Earth or Mars.", "The gas giants are much larger and mostly made of hydrogen and helium.", &["solar-system"]),
            b("How do you estimate the altitude and azimuth of an object in the sky?", "Altitude is the angle above the horizon and azimuth is the direction measured clockwise from north; use a simple clinometer and compass or a star chart.", "The observer's location and time determine which objects are visible.", &["observing"]),
            b("What is the fate of a low-mass star like the Sun?", "It expands into a red giant, sheds its outer layers as a planetary nebula and leaves a white dwarf that cools.", "More massive stars end in a supernova, leaving a neutron star or black hole.", &["stars"]),
            b("What is retrograde motion?", "The apparent backward motion of a planet against the background stars as Earth overtakes it in its orbit.", "It puzzled ancient astronomers and is explained by heliocentric models.", &["solar-system"]),
            b("What causes a lunar eclipse?", "The Earth passes between the Sun and the Moon, and Earth's shadow falls on the Moon.", "The Moon appears reddish because of sunlight scattered through Earth's atmosphere.", &["earth-moon-sun"]),
            b("What is the difference between the Doppler shift and cosmological redshift?", "The Doppler shift is a change in observed wavelength due to motion; cosmological redshift is the stretching of light by the expansion of space.", "More distant galaxies show greater redshift.", &["cosmology"]),
        ],
        "art-fine-art" => vec![
            c("GCSE Art work is assessed against four {{c1::assessment objectives}} weighted equally.", "", "Each objective is worth 25% of the marks.", &["assessment"]),
            b("What is a portfolio?", "A collection of your research, experiments, developments and outcomes that shows the journey of your project.", "It should be organised and annotated clearly.", &["portfolio"]),
            b("What is refinement in Art?", "Improving and developing your ideas by choosing the strongest elements and making them more effective or personal.", "Show what you changed and why.", &["refining"]),
            b("How should you prepare for the externally set assignment?", "Research the starting points, develop ideas with studies and experiments, and plan the final outcome before the 10-hour exam.", "Practise the techniques and materials you plan to use.", &["esa"]),
            b("What does AO3 require?", "Record ideas, observations and insights relevant to your intentions as your work progresses.", "Use drawing, photographs, notes and annotations as evidence.", &["assessment"]),
            b("What should artist research include?", "Examples of the artist's work, analysis of techniques and ideas, and a clear link to your own developing project.", "Copy and experiment with the artist's methods to learn from them.", &["research"]),
            b("What should you record in your Art sketchbook?", "Observations, drawings, photographs, colour studies and annotations that explain your thinking and link to your intentions.", "Record from primary sources as well as research images.", &["recording"]),
            b("How can you experiment with media in Art?", "Try different materials, tools, surfaces and techniques, and annotate what worked and what you would change.", "Test several media before choosing one for the final piece.", &["experimenting"]),
        ],
        "food-prep-nutrition" => vec![
            c("Bacteria multiply fastest in the danger zone, between {{c1::5 °C and 63 °C}}.", "", "Keep food out of the danger zone for as short a time as possible.", &["safety"]),
            b("What are the main food groups in the Eatwell Guide?", "Fruit and vegetables; potatoes, bread, rice, pasta and other starchy carbohydrates; dairy and alternatives; beans, pulses, fish, eggs, meat and other proteins; oils and spreads.", "Choose a variety of foods in the right proportions.", &["diet"]),
            b("What is a micronutrient? Name one.", "A vitamin or mineral needed in small amounts, such as vitamin C, calcium or iron.", "Micronutrients do not provide energy but are needed for health.", &["nutrition"]),
            b("What is food provenance?", "Where a food comes from, how it is produced and how far it travels to reach the consumer.", "Choosing local and seasonal food can reduce food miles.", &["provenance"]),
            b("What does the NEA food preparation assessment involve?", "A written report and a 3-hour practical exam in which you make three dishes that meet a brief.", "Dishes should show a range of skills and be planned to avoid cross-contamination.", &["nea"]),
            b("Name two food safety rules for the kitchen.", "Wash hands before cooking and after handling raw meat; keep raw and cooked food separate; cook food thoroughly; chill leftovers quickly.", "Clean surfaces and utensils between tasks to prevent cross-contamination.", &["safety"]),
            b("What is a dietary need and how can it be met?", "A condition or choice such as diabetes, coeliac disease, vegetarianism or a food allergy; dishes are adapted by replacing ingredients, for example gluten-free flour or plant proteins.", "Always check labels for allergens.", &["diet"]),
            b("What are the cooking methods for food science experiments?", "Test how ingredients behave, such as starch gelatinisation, protein coagulation, emulsification or raising agents, and record results.", "Explain the science behind what happened.", &["science"]),
        ],
        "music" => vec![
            c("A perfect cadence moves from chord {{c1::V}} to chord I.", "", "It sounds finished; an imperfect cadence (I to V) sounds unfinished.", &["harmony"]),
            b("What are the three main types of texture?", "Monophonic (one melody), homophonic (melody with chords) and polyphonic (several independent melodies).", "Texture can change within a piece to create contrast.", &["elements"]),
            b("What is a key signature?", "The sharps or flats written at the start of a staff that show which notes are altered throughout the music.", "It helps you identify the key of a piece.", &["theory"]),
            b("How do you read a bass clef?", "The bass clef marks F below middle C on the fourth line from the bottom, used for lower instruments and voices.", "Practice recognising notes on ledger lines.", &["score-reading"]),
            b("What is a set work?", "A piece of music chosen for detailed study, where you learn its context, structure, instruments, textures and musical features.", "Use the correct musical vocabulary when writing about it.", &["set-works"]),
            b("What is an ostinato?", "A repeated musical pattern, often in the bass, that holds a piece together.", "It can be rhythmic, melodic or harmonic.", &["composition"]),
            b("What is a solo and ensemble performance?", "A solo is performed by one player; an ensemble is performed by a group, requiring balance, timing and listening.", "Record and evaluate your performances against the criteria.", &["performance"]),
            b("Name one world or traditional music tradition and one feature.", "For example Indian classical music uses ragas and talas; West African drumming uses polyrhythms and call and response.", "Learn the instruments, context and key features.", &["world-music"]),
        ],
        "cambridge-national-it" => vec![
            c("In a relational database, a {{c1::primary key}} uniquely identifies each record in a table.", "", "A foreign key links to a primary key in another table.", &["databases"]),
            b("What is a virtual machine?", "Software that imitates a computer so other operating systems or programs can run on one device.", "Virtual machines save hardware costs and make testing easier.", &["systems"]),
            b("What is a client brief in an IT project?", "The client's requirements for the product, including purpose, audience, features, budget and deadline.", "Check the brief throughout the project to make sure the solution meets it.", &["design"]),
            b("What is the difference between a LAN and a WAN?", "A LAN covers a small area such as a school; a WAN covers a large area such as the internet or a bank's network.", "The internet is the largest WAN.", &["networks"]),
            b("What is the purpose of a testing plan?", "To list the tests a product must pass, including normal, extreme and invalid data, so faults are found and fixed.", "Record the expected and actual result for each test.", &["testing"]),
        ],
        _ => Vec::new(),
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
            let cards = starter_cards(&subject.id);
            if curated::excluded_subject(&subject.id) {
                assert!(cards.is_empty(), "{} should not have built-in flashcards", subject.id);
                continue;
            }
            assert!(
                cards.len() >= 8,
                "{} should have at least 8 built-in cards, got {}",
                subject.id,
                cards.len()
            );
            let mut fronts = std::collections::HashSet::new();
            let mut has_cloze = false;
            let mut has_choice = false;
            for card in &cards {
                assert!(!card.front.trim().is_empty());
                assert!(
                    !card.front.contains("What are the key points of"),
                    "{} still uses the generic fallback card",
                    subject.id
                );
                assert!(
                    fronts.insert(card.front.trim().to_lowercase()),
                    "{} has a duplicate card front: {}",
                    subject.id,
                    card.front
                );
                if card.card_type == CardType::Basic {
                    assert!(!card.back.trim().is_empty(), "{} basic card needs a back", subject.id);
                } else {
                    has_cloze = true;
                    assert!(card.front.contains("{{c") && card.front.contains("::"), "{} cloze syntax", subject.id);
                }
                if card.tags.iter().any(|t| t == "choice") {
                    has_choice = true;
                    let line = card.explanation.lines().next().unwrap_or("");
                    let wrongs: Vec<&str> = line
                        .trim_start_matches("Wrong: ")
                        .split('|')
                        .map(|s| s.trim())
                        .filter(|s| !s.is_empty())
                        .collect();
                    assert_eq!(wrongs.len(), 3, "{} choice card needs three wrong answers: {}", subject.id, card.front);
                    assert!(
                        !wrongs.iter().any(|w| w.eq_ignore_ascii_case(card.back.trim())),
                        "{} choice card repeats the correct answer as a wrong option: {}",
                        subject.id,
                        card.front
                    );
                    assert!(card.explanation.contains('\n'), "{} choice card needs a reason after the options", subject.id);
                }
                assert!(!card.tags.is_empty());
            }
            assert!(has_cloze, "{} should include at least one cloze card", subject.id);
            if matches!(subject.id.as_str(), "history" | "english-language" | "english-literature") {
                assert!(has_choice, "{} should include multiple-choice cards", subject.id);
            }
            curated += 1;
        }
        assert_eq!(
            curated,
            cat.iter().filter(|s| !curated::excluded_subject(&s.id)).count(),
            "every catalog subject with a built-in pack should have valid starter cards"
        );
        assert!(curated >= 30, "enough subjects should still have packs");
        assert!(starter_cards("spanish").is_empty(), "Spanish has no built-in flashcard pack");
        assert!(starter_cards("art-graphic-communication").is_empty(), "Graphics has no built-in flashcard pack");
        assert!(starter_cards("history").iter().any(|c| c.front.contains("main aims")));
        assert!(starter_cards("english-literature").iter().any(|c| c.front.contains("Mr Birling represent")));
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
