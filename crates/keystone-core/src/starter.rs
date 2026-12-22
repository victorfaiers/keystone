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
        ],
        "biology" => vec![
            b("What is the function of the mitochondria?", "The site of aerobic respiration, releasing energy for the cell.", "More active cells, such as muscle cells, contain more mitochondria.", &["cells"]),
            c("The two products of aerobic respiration are carbon dioxide and {{c1::water}}.", "", "Aerobic respiration also releases energy. It takes place in the mitochondria.", &["respiration"]),
            b("What is mitosis?", "Cell division that produces two genetically identical diploid cells.", "It is used for growth, repair and asexual reproduction.", &["cells"]),
            b("Name the four main components of blood.", "Plasma, red blood cells, white blood cells and platelets.", "Red cells carry oxygen, white cells defend against infection and platelets help blood clot.", &["organisation"]),
            b("What is homeostasis?", "The regulation of internal conditions to keep a stable optimum environment for cells and enzymes.", "Examples include controlling body temperature and blood glucose concentration.", &["homeostasis"]),
            c("A fungal cell wall is made of {{c1::chitin}}, not cellulose.", "", "Bacterial cell walls are made of peptidoglycan. Plant cell walls are made of cellulose.", &["cells"]),
        ],
        "chemistry" => vec![
            c("In covalent bonding, atoms share a pair of {{c1::electrons}}.", "", "Covalent bonds form between non-metal atoms. Dot-and-cross diagrams show the shared pair.", &["bonding"]),
            b("What is a mole?", "The amount of substance that contains 6.02 × 10²³ particles (the Avogadro constant).", "Moles = mass ÷ relative formula mass.", &["quantitative"]),
            b("How do you test for carbon dioxide gas?", "Bubble it through limewater; the limewater turns cloudy or milky.", "This is a common required practical test.", &["analysis"]),
            b("What happens to the temperature in an exothermic reaction?", "It increases because energy is released to the surroundings.", "Endothermic reactions absorb energy and cool the surroundings.", &["energy"]),
            b("What is electrolysis?", "The decomposition of an ionic compound using electricity, usually when molten or in aqueous solution.", "Positive ions move to the cathode (negative electrode); negative ions move to the anode.", &["chemical-changes"]),
            b("What is a displacement reaction?", "A reaction in which a more reactive element displaces a less reactive element from its compound.", "Use the reactivity series to predict whether a displacement will happen.", &["chemical-changes"]),
        ],
        "physics" => vec![
            b("What is the equation for kinetic energy?", "Kinetic energy = ½ × mass × velocity²", "Energy is measured in joules (J), mass in kilograms and velocity in metres per second.", &["energy"]),
            b("What is the difference between a scalar and a vector quantity?", "A scalar has magnitude only; a vector has both magnitude and direction.", "Speed and energy are scalars. Velocity, force and acceleration are vectors.", &["general"]),
            b("State the equation linking charge, current and time.", "charge = current × time (Q = It)", "Charge is in coulombs (C), current in amperes (A) and time in seconds (s).", &["electricity"]),
            b("What are the units of force, energy and power?", "Force: newton (N); energy: joule (J); power: watt (W).", "Power is the rate of energy transfer: P = E ÷ t.", &["energy"]),
            b("State the law of reflection.", "The angle of incidence equals the angle of reflection.", "Both angles are measured between the ray and the normal line.", &["waves"]),
            b("How is weight linked to mass and gravitational field strength?", "Weight = mass × gravitational field strength (W = mg)", "Mass is the amount of matter in kilograms. Weight is a force in newtons.", &["forces"]),
        ],
        "english-language" => vec![
            b("What does PEEL stand for in analytical writing?", "Point, Evidence, Explain, Link", "Extend your explanation by zooming in on a word or phrase and its effect on the reader.", &["essay"]),
            b("Define a simile.", "A comparison using 'like' or 'as'.", "Example: 'the hall was as quiet as a held breath'.", &["language"]),
            b("What is a semantic field?", "A group of words related in meaning that create a shared mood or idea.", "Describing a battlefield with 'crimson, iron, smoke and ash' builds a semantic field of war.", &["language"]),
            c("Denotation is a word's literal meaning; {{c1::connotation}} is the idea or feeling it suggests.", "", "For example, 'cheap' denotes low cost but connotes poor quality.", &["language"]),
            b("What should a good summary include?", "Only the key points from the text, in your own words, with no opinions or extra detail.", "Select the points that answer the question, then link them into clear sentences.", &["reading"]),
        ],
        "english-literature" => vec![
            b("What is dramatic irony?", "When the audience knows something a character does not.", "It can create tension, suspense or humour.", &["drama"]),
            b("What is iambic pentameter?", "A line of five iambs: ten syllables in an unstressed–stressed pattern.", "Shakespeare often breaks the rhythm to show disturbance or strong emotion.", &["poetry"]),
            b("What is a sonnet?", "A 14-line poem, usually with a volta (turn) and a fixed rhyme scheme.", "Petrarchan sonnets have an octave and a sestet. Shakespearean sonnets have three quatrains and a couplet.", &["poetry"]),
            b("How should you include context in a GCSE essay?", "Link context directly to the writer's ideas, characters or language in the same paragraph.", "Do not bolt on a separate 'context paragraph' that does not answer the question.", &["essay"]),
            b("What is a motif?", "A recurring idea, image or phrase that helps develop a theme.", "In Macbeth, blood is a motif linked to guilt and ambition.", &["analysis"]),
        ],
        "history" => vec![
            b("What is a primary source?", "A source created at the time of the event or by someone directly involved.", "Diaries, letters, photographs and official records can all be primary sources.", &["sources"]),
            b("What makes a source useful for an enquiry?", "Content that helps answer the specific question, supported by reliable provenance and typicality.", "Usefulness depends on the enquiry, not just on whether the source seems reliable.", &["sources"]),
            b("Why can historians reach different interpretations of the same event?", "They ask different questions, select different evidence, and emphasise different causes or individuals.", "Interpretations change as new evidence is found or as perspectives shift.", &["interpretations"]),
            b("What is a turning point in history?", "An event that causes significant, lasting change in the direction of events.", "Explain what changed, for whom, and how far the change lasted.", &["change"]),
            b("Give two factors that help explain why a ruler kept power.", "Any two of: strong army, control of money and taxes, propaganda, religion, alliances, weak opposition.", "Support each factor with specific evidence from the period you studied.", &["power"]),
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
        ],
        "religious-studies" => vec![
            b("What is the difference between sanctity of life and quality of life?", "Sanctity of life: life is sacred and should not be taken. Quality of life: how far life is worth living based on wellbeing.", "These ideas shape religious views on abortion, euthanasia and war.", &["ethics"]),
            b("Define agape.", "Unconditional, selfless love.", "Agape is central to Christian ethics and the example of Jesus.", &["christianity"]),
            b("What is situation ethics?", "A consequentialist approach that says the most loving action is right in each situation.", "Joseph Fletcher developed it. It focuses on agape rather than fixed rules.", &["ethics"]),
            b("What does 'omnipotent' mean?", "All-powerful.", "It is one of the classic attributes of God, alongside omniscience and omnibenevolence.", &["beliefs"]),
            b("What is a religious vocation?", "A calling from God to a particular way of life or work.", "Examples include priesthood, monastic life or a calling to serve others.", &["beliefs"]),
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
