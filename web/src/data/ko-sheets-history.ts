// Full-page sheet designs for the History knowledge organisers (Edexcel GCSE
// History 1HI0: Paper 1 Medicine in Britain + The British sector of the
// Western Front; Paper 2 Superpower relations and the Cold War + Henry VIII
// and his ministers; Paper 3 Weimar and Nazi Germany). Each design reorganises
// the same exam-accurate facts into themed panels, a glossary, a diagram and
// examiner hints. Checked against the Pearson Edexcel specification and the
// published exemplar packs (December 2026).

import type { KoSheet } from './schema';

const PEARSON_P1_EXEMPLARS = {
  label: 'Pearson Edexcel Paper 1 exemplars (Summer 2022)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/gcse-history-paper-1-exemplars-june-2022.pdf',
  note: 'Examiner commentaries on source and extended-writing answers for Medicine in Britain and the Western Front.',
};
const PEARSON_P2_EXEMPLARS = {
  label: 'Pearson Edexcel Paper 2 period study exemplars (Summer 2022)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/gcse-history-paper-2-period-study-exemplars-june-2022.pdf',
  note: 'Candidate answers and examiner comments for the narrative account and importance questions (including the Cold War).',
};
const PEARSON_P3_EXEMPLARS = {
  label: 'Pearson Edexcel Paper 3 modern depth study exemplars (Summer 2022)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/GCSE-History-Paper-3-Modern-depth-study-exemplars-June-2022.pdf',
  note: 'Exemplar answers for the source-utility and interpretations questions (including Weimar and Nazi Germany).',
};
const PEARSON_SUPPORT = {
  label: 'Pearson Edexcel GCSE History support materials',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/gcse-history-support-materials-details-and-links.pdf',
  note: 'Links to the specification, examiner reports, exemplar answers and knowledge boosters.',
};
const BBC_HUB = {
  label: 'BBC Bitesize: Edexcel GCSE History',
  url: 'https://www.bbc.co.uk/bitesize/examspecs/zw4bv4j',
  note: 'Revision guides, quizzes and exam guidance for every Edexcel Paper 1–3 topic.',
};

export const KO_SHEETS_HISTORY: Record<string, KoSheet> = {
  'ko-hist-p1-medieval': {
    overview: 'For 300 years English medicine was shaped by the Four Humours, the Church and Galen — and the Black Death showed how hard it was to stop disease.',
    bigQuestion: 'How far did medicine change between 1200 and 1500?',
    sections: [
      {
        heading: 'What people believed caused disease',
        icon: 'eye',
        bullets: [
          'The Four Humours (blood, phlegm, yellow bile and black bile) had to stay balanced. Illness meant they were out of balance.',
          'Miasma (bad air) was blamed for disease, especially in dirty or swampy places.',
          'God sent illness as a punishment for sin, so people prayed, fasted and went on pilgrimage.',
          'Physicians also studied the stars (astrology) and felt the patient’s pulse.',
        ],
      },
      {
        heading: 'Theories that lasted 1,000 years',
        icon: 'scroll',
        bullets: [
          'Hippocrates (ancient Greece) said disease came from an imbalance of the Four Humours.',
          'Galen (ancient Rome) developed the Theory of Opposites and wrote books that became the basis of medical training.',
          'The Church approved Galen because his ideas seemed to fit a designed universe, so few people challenged him.',
          'The Church controlled universities and discouraged dissection, which slowed down new discoveries.',
        ],
      },
      {
        heading: 'Who treated the sick',
        icon: 'users',
        bullets: [
          'Physicians: university-trained men who read ancient texts and diagnosed with urine charts. Expensive, so only the rich used them.',
          'Apothecaries: mixed and sold herbal remedies.',
          'Barber-surgeons: cut hair, pulled teeth, let blood and did simple surgery.',
          'Wise women: gave herbal remedies at home to ordinary people.',
          'Hospitals were mostly run by the Church for the poor. They offered rest and prayer, not cure. Most people were treated at home.',
        ],
      },
      {
        heading: 'Treatment and prevention',
        icon: 'flask-conical',
        bullets: [
          'Treatments aimed to rebalance the humours: bloodletting with leeches, purging and vomiting.',
          'Other treatments: herbal remedies, charms and amulets, and trepanning (drilling a hole in the skull).',
          'Prevention: keep clean, avoid bad air, eat a balanced diet and take moderation in food, drink and exercise.',
          'Urine charts (uroscopy) were the main diagnostic tool.',
        ],
      },
      {
        heading: 'The Black Death, 1348–49',
        icon: 'triangle-alert',
        bullets: [
          'Bubonic plague spread by fleas on rats and by droplets. It killed about one third to one half of Europe’s population.',
          'People blamed God’s punishment, miasma, corruption of the air and the alignment of the planets.',
          'Treatments included flagellation, herbal remedies, lucky charms and “plague doctors”.',
          'Real measures that worked: quarantining infected households for 40 days, isolating victims, cleaning streets and burning infected items. The King ordered these steps, and they helped slow the spread.',
        ],
      },
    ],
    terms: [
      { term: 'Four Humours', meaning: 'Blood, phlegm, yellow bile and black bile. Illness was believed to come from an imbalance.' },
      { term: 'Miasma', meaning: 'Bad or corrupted air, thought to cause disease.' },
      { term: 'Bloodletting', meaning: 'Removing blood (often with leeches) to restore the balance of humours.' },
      { term: 'Uroscopy', meaning: 'Diagnosing illness by checking a patient’s urine against a colour chart.' },
      { term: 'Trepanning', meaning: 'Drilling a hole in the skull to treat headaches, fits or mental illness.' },
      { term: 'Barber-surgeon', meaning: 'A craftsman who cut hair and also did small operations such as pulling teeth and bloodletting.' },
      { term: 'Apothecary', meaning: 'A person who prepared and sold herbal remedies.' },
      { term: 'Quarantine', meaning: 'Isolating sick households for 40 days to stop disease spreading.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'Medieval medicine at a glance',
      events: [
        { when: 'c.1250', what: 'Galen and the Four Humours dominate medical training; the Church controls universities.' },
        { when: '1348', what: 'The Black Death reaches England and spreads quickly.' },
        { when: '1349', what: 'King orders quarantine for 40 days, street cleaning and isolation of victims.' },
        { when: '1400s', what: 'Most hospitals are run by the Church; care is based on rest and prayer.' },
        { when: '1500', what: 'Roman ideas still guide doctors — and new anatomical study is about to start.' },
      ],
    },
    phrases: [
      'One feature of medieval ideas about disease was the belief in the Four Humours. This meant that...',
      'The Church limited progress in medicine because it controlled universities and discouraged dissection, so...',
      'A key continuity with the ancient world was that physicians still followed Galen’s Theory of Opposites.',
      'The Black Death did lead to some real change because the King ordered households to be quarantined for 40 days, which...',
    ],
    mistakes: [
      'Writing about Renaissance or germ-theory ideas in a question about 1200–1500.',
      'Saying people were “just stupid”. Explain why the beliefs made sense at the time: no microscopes, the Church’s authority and trust in Galen.',
      'Confusing barber-surgeons (surgery and bloodletting) with apothecaries (herbal medicines).',
      'Forgetting the real steps taken against the Black Death (quarantine, street cleaning, burning infected items).',
    ],
    sources: [
      { label: 'BBC Bitesize: Medicine in Britain overview', url: 'https://www.bbc.co.uk/bitesize/guides/zx3jwnb/revision/1', note: 'Change and continuity across the whole period.' },
      { label: 'BBC Bitesize: Medicine in medieval England', url: 'https://www.bbc.co.uk/bitesize/guides/zfkt6g8/revision/1', note: 'Ideas, practitioners and the Black Death.' },
      PEARSON_P1_EXEMPLARS,
    ],
  },

  'ko-hist-p1-renaissance': {
    overview: 'Renaissance doctors proved that Galen could be wrong, but everyday treatment changed slowly — and the Great Plague of 1665 showed the growing power of government action.',
    bigQuestion: 'How much did medicine really change between 1500 and 1700?',
    sections: [
      {
        heading: 'New ways of thinking',
        icon: 'lightbulb',
        bullets: [
          'The Renaissance (“rebirth”) brought a new interest in observation and experiment.',
          'The printing press spread new medical books across Europe quickly.',
          'The Church’s control over medicine weakened, and voyages to the New World brought new diseases such as syphilis.',
          'Humanist scholars questioned ancient texts instead of accepting them without testing.',
        ],
      },
      {
        heading: 'The men who challenged Galen',
        icon: 'users',
        bullets: [
          'Andreas Vesalius (1543, “On the Fabric of the Human Body”) dissected human corpses, drew accurate anatomy and showed Galen had made mistakes (for example, the jawbone and the septum of the heart).',
          'Ambroise Paré, a French army surgeon, replaced the cauterising iron with a soothing ointment of egg whites, rose oil and turpentine. He tied arteries with silk ligatures instead of burning them and designed artificial limbs.',
          'William Harvey (1628) proved that blood circulates around the body, pumped by the heart, and that arteries and veins are linked by tiny vessels. He used dissections and experiments.',
          'The Royal Society (founded 1660) shared and published experiments, encouraging scientists to test each other’s work.',
        ],
      },
      {
        heading: 'Continuity in causes and cures',
        icon: 'repeat',
        bullets: [
          'Most people still linked illness to the Four Humours and miasma, and treatments such as bloodletting and purging continued.',
          'Thomas Sydenham (1676) stressed careful observation and recording of symptoms, and treating the whole disease rather than just the symptoms.',
          'New imported medicines appeared: quinine from Cinchona bark for malaria and guaiacum for syphilis.',
          'Doctors still advised the “six non-naturals”: diet, sleep, exercise and a healthy environment.',
          'There was no germ theory yet, so prevention and cure could not be truly scientific.',
        ],
      },
      {
        heading: 'The Great Plague, 1665',
        icon: 'triangle-alert',
        bullets: [
          'The last major plague in Britain killed about 100,000 people in London.',
          'Many people still blamed miasma and God’s punishment, and used herbal remedies and charms.',
          'The Lord Mayor’s orders: infected houses sealed for 40 days, watchmen at the doors, searchers and plague physicians, burials at night, fires lit to cleanse the air.',
          'Cats and dogs were killed because people wrongly blamed them for spreading infection.',
          'The strict quarantine helped to end the outbreak — a sign that governments were beginning to act on public health.',
        ],
      },
    ],
    terms: [
      { term: 'Renaissance', meaning: 'The “rebirth” of learning from about 1400, based on observation, experiment and ancient texts studied critically.' },
      { term: 'Vesalius', meaning: 'Anatomy professor whose 1543 book corrected Galen’s errors using human dissections.' },
      { term: 'Paré', meaning: 'French army surgeon who used ligatures and soothing ointment rather than boiling oil or cauterisation.' },
      { term: 'Harvey', meaning: 'Doctor who proved in 1628 that blood circulates around the body.' },
      { term: 'Sydenham', meaning: 'Physician who said doctors should observe and record symptoms carefully (1676).' },
      { term: 'Royal Society', meaning: 'Scientific society founded in 1660 to publish and discuss experiments.' },
      { term: 'Quinine', meaning: 'Medicine made from Cinchona bark and used to treat malaria.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Change and continuity in the Renaissance, 1500–1700',
      leftLabel: 'What changed',
      left: [
        'Anatomy: Vesalius corrected Galen, 1543',
        'Surgery: Paré’s ligatures and soothing ointment',
        'Circulation: Harvey showed the heart pumps blood round the body, 1628',
        'Ideas spread faster: printing press and the Royal Society (1660)',
        'Government action: Lord Mayor’s orders against the plague, 1665',
      ],
      rightLabel: 'What stayed the same',
      right: [
        'Causes: Four Humours and miasma were still believed',
        'Treatments: bloodletting and purging continued',
        'Plague beliefs: God’s punishment, miasma and charms in 1665',
        'No germ theory until Pasteur, 1861',
        'Many ordinary people could not afford a physician',
      ],
    },
    phrases: [
      'One way medicine changed in the Renaissance was that Vesalius proved Galen had been wrong when he...',
      'However, progress in treatment was limited because people still believed in the Four Humours, which meant...',
      'The Great Plague showed continuity because most people still blamed miasma, even though the Lord Mayor...',
      'A key factor in change was the printing press, because it allowed...',
    ],
    mistakes: [
      'Claiming the Renaissance ended belief in the Four Humours — it did not.',
      'Saying Harvey discovered that blood circulates without saying how he proved it (dissection and experiments).',
      'Confusing Vesalius (anatomy), Paré (surgery) and Harvey (circulation).',
      'Forgetting government action in 1665: sealing houses, watchmen and night burials.',
    ],
    sources: [
      { label: 'BBC Bitesize: The medical Renaissance in England', url: 'https://www.bbc.co.uk/bitesize/guides/zktrg7h/revision/1', note: 'Ideas, treatments and the Great Plague.' },
      { label: 'BBC Bitesize: Medicine in Britain overview', url: 'https://www.bbc.co.uk/bitesize/guides/zx3jwnb/revision/1', note: 'How the period fits into the whole course.' },
      PEARSON_P1_EXEMPLARS,
    ],
  },

  'ko-hist-p1-industrial': {
    overview: 'From Jenner’s vaccine to Pasteur’s germ theory, 1700–1900 turned medicine from guesswork into science — and made public health a job for government.',
    bigQuestion: 'What changed medicine most between 1700 and 1900: science, war, government or individuals?',
    sections: [
      {
        heading: 'The first vaccine: Jenner, 1796',
        icon: 'target',
        bullets: [
          'Edward Jenner noticed that milkmaids who had caught cowpox did not catch smallpox.',
          'He tested his idea by injecting James Phipps (aged 8) with cowpox and later exposing him to smallpox. The boy did not catch it. This was the first vaccination.',
          'Some doctors opposed vaccination, and doctors who earned money from inoculation lost income.',
          'Smallpox vaccination was made compulsory for children in 1853.',
        ],
      },
      {
        heading: 'Pain and infection in surgery',
        icon: 'pen-tool',
        bullets: [
          'Before anaesthetics, surgery was limited by pain, infection and blood loss.',
          'Anaesthetics: nitrous oxide (1844), ether (1846) and chloroform (used by James Simpson in 1847) reduced pain.',
          'Germ theory gave Joseph Lister the idea of antiseptics: from 1865 he used carbolic acid spray and dressings, greatly reducing infection.',
          'Anaesthetics made longer operations possible, but until antiseptics, deeper surgery could let in more infection.',
        ],
      },
      {
        heading: 'Germ theory: Pasteur and Koch',
        icon: 'flask-conical',
        bullets: [
          'Louis Pasteur (1861) showed that germs in the air cause disease and decay. This ended the idea of spontaneous generation.',
          'Robert Koch (1870s–1880s) identified the specific bacteria that cause specific diseases, such as anthrax, tuberculosis and cholera.',
          'Germ theory changed surgery, vaccines and public health, because doctors now knew what to attack.',
        ],
      },
      {
        heading: 'Nursing and cholera',
        icon: 'heart-pulse',
        bullets: [
          'Florence Nightingale improved hygiene and nursing during the Crimean War (1854–56), cutting deaths from disease. Her work led to professional nursing.',
          'In 1854 John Snow mapped cholera deaths in Soho and traced the outbreak to the Broad Street water pump.',
          'The pump handle was removed, the outbreak ended, and Snow’s work helped show that cholera spread through dirty water.',
        ],
      },
      {
        heading: 'Public health and government',
        icon: 'building-2',
        bullets: [
          'Overcrowded industrial cities had poor sanitation and polluted water.',
          'Edwin Chadwick’s 1842 report linked poor living conditions to disease.',
          'The Public Health Acts of 1848 and 1875 gave local authorities powers to improve sewers, water supply and housing.',
          'The “Great Stink” of 1858 led Parliament to fund Joseph Bazalgette’s new London sewers.',
          'By 1900 germ theory was accepted, surgery was safer and public health was improving — but many people still lived in poor conditions.',
        ],
      },
    ],
    terms: [
      { term: 'Vaccination', meaning: 'Giving a person a weak or harmless form of a disease (or similar germ) so the body becomes immune.' },
      { term: 'Anaesthetic', meaning: 'A drug that removes pain during surgery, such as ether or chloroform.' },
      { term: 'Antiseptic', meaning: 'A chemical that kills germs on wounds, instruments or in the air, such as carbolic acid.' },
      { term: 'Germ theory', meaning: 'The theory that germs (micro-organisms) cause many diseases.' },
      { term: 'Spontaneous generation', meaning: 'The old belief that living things could appear from nothing or from decay.' },
      { term: 'Miasma', meaning: 'Bad air, still widely blamed for cholera and other diseases before germ theory.' },
      { term: 'Cholera', meaning: 'A deadly disease that spreads through dirty water and causes severe diarrhoea and vomiting.' },
      { term: 'Public health', meaning: 'Government action to protect the health of the whole population, such as clean water and sewers.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'The medical revolution, 1796–1875',
      events: [
        { when: '1796', what: 'Jenner develops the first vaccination (cowpox against smallpox).' },
        { when: '1842', what: 'Chadwick’s report links poor living conditions to disease.' },
        { when: '1847', what: 'Simpson uses chloroform as an anaesthetic.' },
        { when: '1854', what: 'John Snow and the Broad Street pump; Nightingale in the Crimea.' },
        { when: '1861', what: 'Pasteur publishes germ theory.' },
        { when: '1865–70s', what: 'Lister introduces antiseptic surgery with carbolic acid.' },
        { when: '1875', what: 'Public Health Act gives local authorities real powers.' },
      ],
    },
    phrases: [
      'Jenner’s discovery was important because it proved that a mild disease could protect against a deadly one, which led to...',
      'Germ theory was a turning point because Lister could now use carbolic acid to...',
      'The Public Health Act of 1875 changed government’s role because...',
      'Nightingale improved care by insisting on hygiene, which reduced deaths from...',
    ],
    mistakes: [
      'Saying Jenner discovered the germ that causes smallpox — he did not; he used cowpox to protect against it.',
      'Mixing up anaesthetics (pain relief, e.g. chloroform) and antiseptics (killing germs, e.g. carbolic acid).',
      'Claiming everyone accepted germ theory immediately — many doctors resisted for years.',
      'Forgetting the role of government (Chadwick, the Public Health Acts and Bazalgette’s sewers).',
    ],
    sources: [
      { label: 'BBC Bitesize: Medicine in Britain overview', url: 'https://www.bbc.co.uk/bitesize/guides/zx3jwnb/revision/1', note: 'Change and continuity, 1250 to the present.' },
      { label: 'BBC Bitesize: Medicine through time podcast', url: 'https://www.bbc.co.uk/bitesize/articles/zs8gp9q', note: 'Short episodes on ideas, beliefs and medical progress.' },
      PEARSON_P1_EXEMPLARS,
    ],
  },

  'ko-hist-p1-modern': {
    overview: 'In 1900 germs were accepted as the cause of disease. New science — magic bullets, DNA, scans and the NHS — then transformed what medicine could do.',
    bigQuestion: 'How far did medicine change between 1900 and the present day?',
    sections: [
      {
        heading: 'Magic bullets and antibiotics',
        icon: 'zap',
        bullets: [
          'Paul Ehrlich developed Salvarsan (1909), the first chemical “magic bullet”, to attack the germ that causes syphilis.',
          'Gerhard Domagk developed Prontosil, a second magic bullet, in the 1930s.',
          'Alexander Fleming discovered penicillin in 1928 when mould killed bacteria on a petri dish.',
          'Howard Florey and Ernst Chain turned penicillin into a usable drug, and the USA mass-produced it by the 1940s. It was ready for the D-Day landings and has saved millions of lives.',
          'Antibiotic resistance is a modern problem: overuse and misuse let resistant bacteria such as MRSA survive and spread.',
        ],
      },
      {
        heading: 'Diagnosis, genetics and science',
        icon: 'search',
        bullets: [
          'Causes: germ theory was accepted, and lifestyle factors (smoking, diet, lack of exercise) were linked to non-communicable diseases.',
          'Genetics: the structure of DNA was discovered in 1953 by Watson, Crick and Franklin, helping to explain inherited conditions.',
          'Diagnosis improved with mass X-rays, blood tests, endoscopes, CT scans (1971), MRI scans (1970s), keyhole surgery and genetic testing.',
          'War sped up progress: WWI and WWII brought blood banks, plastic surgery, better prosthetics and mass-produced antibiotics.',
        ],
      },
      {
        heading: 'Government and the NHS',
        icon: 'building-2',
        bullets: [
          'The NHS was set up in 1948 by Aneurin Bevan. It gave everyone free healthcare at the point of use.',
          'Public-health campaigns and laws followed: vaccination programmes, screening, and the smoking ban in 2007.',
          'Government action helped to reduce deaths from infectious diseases and to tackle lifestyle risks.',
        ],
      },
      {
        heading: 'Lung cancer and lifestyle',
        icon: 'triangle-alert',
        bullets: [
          'Lung cancer death rates rose steeply in the 20th century as cigarette smoking became popular.',
          'The 1950 Doll and Hill study linked smoking to lung cancer.',
          'Treatments include surgery, chemotherapy and radiotherapy.',
          'Advertising bans, high taxes, age limits and smoking bans reduced smoking rates.',
        ],
      },
      {
        heading: 'The big picture: change and inequality',
        icon: 'chart-column',
        bullets: [
          'Medicine moved from supernatural beliefs to scientific medicine based on evidence.',
          'The pace of change was much faster after 1900 because of science, technology, war, government money and communication.',
          'Yet inequalities in health remain between rich and poor, and antibiotic resistance is a new threat.',
        ],
      },
    ],
    terms: [
      { term: 'Magic bullet', meaning: 'A chemical drug that attacks one specific germ without harming the body, such as Salvarsan.' },
      { term: 'Penicillin', meaning: 'The first widely used antibiotic, discovered by Fleming in 1928 and developed by Florey and Chain.' },
      { term: 'Antibiotic resistance', meaning: 'When bacteria change so that antibiotics no longer kill them, e.g. MRSA.' },
      { term: 'NHS', meaning: 'The National Health Service, set up in 1948 to give free healthcare to everyone in Britain.' },
      { term: 'DNA', meaning: 'The molecule that carries genetic information; its structure was discovered in 1953.' },
      { term: 'Radiotherapy', meaning: 'Cancer treatment that uses radiation to kill or shrink tumour cells.' },
      { term: 'Chemotherapy', meaning: 'Cancer treatment that uses chemicals to kill or slow the growth of cancer cells.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'Modern medicine at a glance',
      events: [
        { when: '1909', what: 'Ehrlich develops Salvarsan, the first magic bullet.' },
        { when: '1928', what: 'Fleming discovers penicillin.' },
        { when: '1948', what: 'The NHS is founded by Aneurin Bevan.' },
        { when: '1950', what: 'Doll and Hill link smoking to lung cancer.' },
        { when: '1953', what: 'Watson, Crick and Franklin reveal the structure of DNA.' },
        { when: '1971', what: 'The first CT scan is used; MRI follows in the 1970s.' },
        { when: '2007', what: 'Smoking is banned in enclosed public places in England.' },
      ],
    },
    phrases: [
      'A major change after 1900 was the discovery of penicillin, because...',
      'Science and war worked together to speed up progress: for example, ...',
      'The NHS was significant because, for the first time, ...',
      'However, change was limited because inequalities remained, such as...',
      'Overall, the pace of change after 1900 was much faster than before because...',
    ],
    mistakes: [
      'Saying Fleming developed penicillin into a usable drug — Florey and Chain did, and US firms mass-produced it.',
      'Confusing magic bullets (chemical drugs such as Salvarsan) with antibiotics (made by microbes, such as penicillin).',
      'Forgetting government action (the NHS, campaigns, laws) when the question asks about change.',
      'Giving a one-sided answer to “how far”: say what changed AND what stayed the same or got worse (antibiotic resistance, health inequalities).',
    ],
    sources: [
      { label: 'BBC Bitesize: Medicine in Britain overview', url: 'https://www.bbc.co.uk/bitesize/guides/zx3jwnb/revision/1', note: 'Factors behind change across the whole period.' },
      { label: 'BBC Bitesize: Medicine through time podcast', url: 'https://www.bbc.co.uk/bitesize/articles/zs8gp9q', note: 'Episodes on modern medicine.' },
      PEARSON_P1_EXEMPLARS,
    ],
  },

  'ko-hist-p1-western-front': {
    overview: 'The trenches created wounds and illnesses that medicine had never faced — and the war pushed blood banks, plastic surgery and triage forward fast.',
    bigQuestion: 'How did the conditions of the Western Front change medical treatment?',
    sections: [
      {
        heading: 'The trenches and key battles',
        icon: 'map',
        bullets: [
          'Trench warfare on the Western Front (France and Belgium) lasted from 1914 to 1918.',
          'Key battles: the Somme (1 July–18 November 1916, about 60,000 British casualties on the first day), Ypres (1915 and 1917) and Verdun (1916).',
          'Stalemate was caused by machine guns, artillery, barbed wire, mud and poison gas.',
          'The trench system had a front line, support line and reserve line joined by communication trenches, with dugouts, sandbags, barbed wire and machine-gun posts. “No man’s land” lay between the two sides.',
        ],
      },
      {
        heading: 'Illnesses and wounds',
        icon: 'triangle-alert',
        bullets: [
          'Trench foot: swollen, painful feet from standing in cold water.',
          'Trench fever: a disease spread by lice.',
          'Shell shock: psychological trauma from constant shelling.',
          'Gas attacks: chlorine (1915), phosgene and mustard gas (1917). Poison gas killed around 90,000 soldiers and wounded over a million.',
          'Shrapnel and bullet wounds became infected in the mud, leading to gangrene and amputation. Head and facial wounds were common because soldiers looked over the parapet.',
          'The “PALS” battalions suffered heavy losses on the first day of the Somme. Rats, lice, flies, poor food and little sleep weakened soldiers.',
        ],
      },
      {
        heading: 'Treatment and the chain of evacuation',
        icon: 'workflow',
        bullets: [
          'Regimental aid post → dressing station → casualty clearing station (CCS) → base hospital.',
          'The Royal Army Medical Corps (RAMC) provided treatment. Stretcher bearers, often infantry, carried the wounded at night, and motor ambulances took them to hospitals.',
          'Wound excision and debridement cut away dead and infected tissue. Antiseptic dressings such as Chloramine helped prevent infection.',
          'The Thomas splint (1916) held broken legs still and reduced deaths from fractured femurs.',
        ],
      },
      {
        heading: 'Breakthroughs that lasted',
        icon: 'lightbulb',
        bullets: [
          'Blood transfusions: Karl Landsteiner identified the blood groups (1901). Sodium citrate stopped blood clotting (1914), and by 1917 blood could be stored in bottles with ice near the front.',
          'Mobile X-ray units near the front located bullets and shrapnel. Brain surgery improved (for example, Harvey Cushing).',
          'Harold Gillies set up a plastic surgery unit at Queen’s Hospital, Sidcup (1917) and developed skin grafts for facial injuries — the beginning of modern plastic surgery.',
          'Shell shock was treated at hospitals such as Craiglockhart with rest, occupation and talking therapies, an early form of psychological treatment.',
        ],
      },
    ],
    terms: [
      { term: 'No man’s land', meaning: 'The open ground between opposing trenches, swept by machine-gun and artillery fire.' },
      { term: 'Trench foot', meaning: 'A painful condition caused by standing in cold, wet trenches.' },
      { term: 'Shell shock', meaning: 'The First World War term for the psychological effects of constant shelling and combat.' },
      { term: 'Casualty clearing station', meaning: 'A medical post behind the lines where the wounded were sorted and treated before going to a base hospital.' },
      { term: 'Thomas splint', meaning: 'A splint that held a broken leg still and reduced deaths from thigh wounds.' },
      { term: 'Sodium citrate', meaning: 'A chemical added to blood so that it would not clot, making transfusions possible.' },
      { term: 'Debridement', meaning: 'Cutting away dead and infected tissue from a wound.' },
      { term: 'RAMC', meaning: 'The Royal Army Medical Corps, which ran medical care for the British Army.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'The chain of evacuation',
      steps: [
        { label: 'Regimental aid post', note: 'First treatment close to the front line.' },
        { label: 'Dressing station', note: 'Further treatment and bandaging behind the trenches.' },
        { label: 'Casualty clearing station', note: 'Surgery and sorting of the wounded, away from the front.' },
        { label: 'Base hospital', note: 'Longer care and specialist surgery back in Britain or at the coast.' },
      ],
    },
    phrases: [
      'The conditions of trench warfare changed medicine because...',
      'The Thomas splint was important because it...',
      'Blood transfusions on the Western Front were only possible after Landsteiner identified... and sodium citrate...',
      'A historian studying the Western Front would find hospital records useful because...',
    ],
    mistakes: [
      'Saying the First World War caused the discovery of germs or anaesthetics — it sped up treatments that already existed.',
      'Confusing the order of the chain of evacuation (aid post → dressing station → CCS → base hospital).',
      'Describing a source in a “usefulness” answer without judging its provenance or using own knowledge.',
      'Forgetting the dates: the Somme was 1916, and Gillies’s plastic surgery unit opened at Sidcup in 1917.',
    ],
    sources: [
      { label: 'BBC Bitesize: Medicine on the British sector of the Western Front', url: 'https://www.bbc.co.uk/bitesize/guides/z8p4cmn/revision/1', note: 'Trench system, wounds and treatments.' },
      { label: 'BBC Bitesize: Medicine in Britain overview', url: 'https://www.bbc.co.uk/bitesize/guides/zx3jwnb/revision/1', note: 'How the Western Front fits into the thematic study.' },
      PEARSON_P1_EXEMPLARS,
    ],
  },

  'ko-hist-p1-exam': {
    overview: 'Every question on Paper 1 tests a different skill — match the command word to the right answer shape and use precise evidence.',
    bigQuestion: 'How do I turn my medicine knowledge into full marks on Paper 1?',
    sections: [
      {
        heading: 'Source questions',
        icon: 'search',
        bullets: [
          '“How useful are Sources A and B”: judge usefulness using content (what each source shows or says), provenance (who made it, when, why and for whom) and your own knowledge. Use both sources and say what each tells you and what its limits are.',
          '“Follow up an enquiry”: state what the source tells you about the topic, suggest what further question you would ask, name the sources you would use (such as hospital records, diaries or official reports) and explain why they would help.',
          'Avoid simply describing the source — a usefulness answer must weigh content, provenance and context.',
        ],
      },
      {
        heading: 'Describe and explain',
        icon: 'zap',
        bullets: [
          '“Describe two features”: give two separate points, each with a specific fact and a short explanation. Keep each point focused on a feature, not a story.',
          '“Explain one way X was similar to / different from Y”: pick one clear similarity or difference and explain it with detailed evidence from both periods.',
          '“Explain why”: give two or three causes and explain each one with specific evidence. Link causes together (for example, war, government, religion, science, technology, individuals).',
        ],
      },
      {
        heading: 'The judgement essay',
        icon: 'scale',
        bullets: [
          '“How far do you agree”: write an argument for AND against the statement with named evidence, then a conclusion with a clear judgement.',
          'Weigh the criteria: extent of change, speed of change and who benefited.',
          'Use specific dates, names and terms in every answer (for example, 1348–49, Galen, 1543 Vesalius, 1796 Jenner, 1861 Pasteur, 1928 Fleming, 1948 NHS).',
          'A general answer without evidence earns few marks — every claim needs a fact.',
        ],
      },
    ],
    terms: [
      { term: 'Content', meaning: 'What a source shows or says.' },
      { term: 'Provenance', meaning: 'Who made a source, when, why and for whom — it affects how useful the source is.' },
      { term: 'Inference', meaning: 'Something you work out from a source that it does not state directly.' },
      { term: 'Judgement', meaning: 'A clear conclusion about “how far” you agree, supported by the evidence you have weighed.' },
      { term: 'Continuity', meaning: 'Something that stayed the same over time.' },
      { term: 'Significance', meaning: 'Why an event, person or discovery mattered — its short-term and long-term impact.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'How to answer a “How useful” source question',
      steps: [
        { label: '1. Content', note: 'What does the source show or say that helps the enquiry?' },
        { label: '2. Provenance', note: 'Who made it, when, why and for whom? Does that limit it?' },
        { label: '3. Own knowledge', note: 'Does it match what you know? What does it leave out?' },
        { label: '4. Judgement', note: 'How useful is it for THIS enquiry, and why?' },
      ],
    },
    phrases: [
      'Source A is useful because it shows... This is supported by my own knowledge that...',
      'The provenance of Source B limits its usefulness because it was produced by... in order to...',
      'A historian would need a further source such as... to find out...',
      'Overall, Source A is more useful than Source B for this enquiry because...',
      'Although there was some change, the main reason medicine stayed similar was...',
    ],
    mistakes: [
      'Describing a source instead of judging how useful it is.',
      'Ignoring provenance (who made it, when and why).',
      'Using only one of the two sources in a “Sources A and B” question.',
      'Writing a one-sided “how far do you agree” essay with no clear conclusion.',
      'Spending too long planning — one minute and two or three pieces of evidence is enough.',
    ],
    sources: [
      PEARSON_P1_EXEMPLARS,
      PEARSON_SUPPORT,
      BBC_HUB,
    ],
  },

  'ko-hist-p2-origins': {
    overview: 'Wartime allies became Cold War rivals as the USA and the USSR split Europe between capitalism and communism.',
    bigQuestion: 'Why did the Grand Alliance break down between 1945 and 1956?',
    sections: [
      {
        heading: 'Why the alliance was fragile',
        icon: 'users',
        bullets: [
          'The Grand Alliance (1941–45) united Britain (Churchill), the USA (Roosevelt) and the USSR (Stalin) only by the need to defeat Nazi Germany.',
          'Their ideologies clashed: capitalist democracies against a communist one-party state.',
          'They disagreed about when to open a second front in Europe and were suspicious of each other’s aims.',
          'The atomic bomb: the USA tested it in July 1945 and dropped bombs on Hiroshima and Nagasaki in August 1945. Stalin saw this as a threat, and the nuclear arms race began.',
        ],
      },
      {
        heading: 'The conferences: Tehran, Yalta and Potsdam',
        icon: 'landmark',
        bullets: [
          'Tehran (1943): agreed the second front and the United Nations.',
          'Yalta (February 1945): agreed free elections in Eastern Europe, the division of Germany into four zones, and that the USSR would enter the war against Japan.',
          'Potsdam (July–August 1945): Roosevelt had died and Attlee was now Prime Minister. The leaders disagreed over Germany, reparations and Soviet control of Eastern Europe.',
        ],
      },
      {
        heading: 'From suspicion to containment, 1946–47',
        icon: 'zap',
        bullets: [
          'Churchill’s “Iron Curtain” speech (Fulton, Missouri, March 1946) warned that “from Stettin in the Baltic to Trieste in the Adriatic, an iron curtain has descended across the continent.”',
          'The Long Telegram (Kennan, February 1946) said the USSR wanted to spread communism and the USA should use containment. The Novikov Telegram (September 1946) told Stalin the USA wanted world dominance.',
          'Truman Doctrine (March 1947): the USA would give money, equipment and advice to countries threatened by communism.',
          'Marshall Plan (1947): about $13 billion of economic aid to rebuild Europe and resist communism. The USSR rejected it and set up Cominform (1947) and Comecon (1949) to control its satellite states.',
        ],
      },
      {
        heading: 'The Berlin Crisis, 1948–49',
        icon: 'building-2',
        bullets: [
          'Britain, France and the USA combined their zones into Trizonia and introduced the Deutsche Mark.',
          'Stalin blockaded West Berlin (June 1948–May 1949).',
          'The Berlin Airlift flew in supplies almost every minute at its peak. About 2.3 million tonnes were delivered, the blockade failed, and Stalin reopened the borders.',
          'NATO formed in April 1949. Germany split into the FRG (West) and the GDR (East).',
        ],
      },
      {
        heading: 'Arms race and the Hungarian Uprising, 1956',
        icon: 'triangle-alert',
        bullets: [
          'Arms race: USA atomic bomb (1945), USSR atomic bomb (1949), USA hydrogen bomb (1952), USSR hydrogen bomb (1953).',
          'NATO (1949) and the Warsaw Pact (1955) divided Europe into two armed camps.',
          'Hungary (1956): protesters demanded free elections and an end to Soviet control. Imre Nagy announced reforms and took Hungary out of the Warsaw Pact.',
          'Soviet tanks invaded in November 1956, crushed the uprising (about 2,500 Hungarians killed, 200,000 fled) and Nagy was executed. The West did not intervene, so Khrushchev’s authority was strengthened.',
        ],
      },
    ],
    terms: [
      { term: 'Iron Curtain', meaning: 'The dividing line between communist Eastern Europe and the capitalist West, made famous by Churchill in 1946.' },
      { term: 'Containment', meaning: 'The US policy of stopping communism from spreading beyond where it already was.' },
      { term: 'Truman Doctrine', meaning: 'The 1947 promise of US money, equipment and advice to countries threatened by communism.' },
      { term: 'Marshall Plan', meaning: 'US economic aid (about $13 billion) to rebuild Western Europe after the Second World War.' },
      { term: 'Cominform', meaning: 'The Soviet organisation set up in 1947 to coordinate communist parties in Eastern Europe.' },
      { term: 'Comecon', meaning: 'The Soviet economic organisation set up in 1949 to link the economies of Eastern Europe.' },
      { term: 'Berlin Airlift', meaning: 'The Western air operation (1948–49) that supplied West Berlin during Stalin’s blockade.' },
      { term: 'Satellite state', meaning: 'A country in Eastern Europe controlled by the USSR through a communist government.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'From allies to enemies, 1943–1956',
      events: [
        { when: '1943', what: 'Tehran Conference: the Grand Alliance agrees the second front.' },
        { when: 'Feb 1945', what: 'Yalta Conference: free elections and four zones in Germany.' },
        { when: 'Jul–Aug 1945', what: 'Potsdam Conference: disagreements grow after Roosevelt dies.' },
        { when: 'Mar 1946', what: 'Churchill’s “Iron Curtain” speech.' },
        { when: 'Mar 1947', what: 'Truman Doctrine; the Marshall Plan follows.' },
        { when: '1948–49', what: 'Berlin Blockade and Airlift; NATO formed.' },
        { when: '1955', what: 'Warsaw Pact formed.' },
        { when: '1956', what: 'Hungarian Uprising crushed by Soviet tanks.' },
      ],
    },
    phrases: [
      'One consequence of the Truman Doctrine was the Marshall Plan, which gave $13 billion of aid, meaning that...',
      'The Berlin Blockade increased tension because...',
      'The main reason the Grand Alliance broke down was the difference in ideology, as...',
      'The Hungarian Uprising showed that the USSR was willing to use force to keep control because...',
    ],
    mistakes: [
      'Confusing Yalta (February 1945) with Potsdam (July–August 1945) — and forgetting that Roosevelt had died before Potsdam.',
      'Saying the Marshall Plan was offered only to Western Europe — it was offered to all of Europe, and Stalin rejected it.',
      'Giving a description of the Berlin Airlift instead of explaining its consequences.',
      'Forgetting that the West did not intervene in Hungary, which strengthened Khrushchev.',
    ],
    sources: [
      { label: 'BBC Bitesize: Superpower relations and the Cold War overview', url: 'https://www.bbc.co.uk/bitesize/guides/z8fwhv4/revision/1', note: 'Origins, key crises and the end of the Cold War.' },
      PEARSON_P2_EXEMPLARS,
    ],
  },

  'ko-hist-p2-crises': {
    overview: 'From Berlin to Cuba to Prague, each crisis brought the superpowers close to war — until détente, Afghanistan and Gorbachev’s reforms ended the Cold War.',
    bigQuestion: 'How close did the world come to nuclear war, and why did the Cold War end?',
    sections: [
      {
        heading: 'Berlin, 1958–61',
        icon: 'building-2',
        bullets: [
          'West Berlin was a “window in the Iron Curtain”. By 1961 about 3 million East Germans had fled through it.',
          'Khrushchev issued the Berlin Ultimatum (1958) demanding that the West leave Berlin. The Paris Summit (1960) collapsed after a US U-2 spy plane was shot down (Gary Powers, May 1960).',
          'On 13 August 1961 the Berlin Wall was built. It stopped the flow of refugees and became a symbol of the Cold War.',
          'US and Soviet tanks faced each other at Checkpoint Charlie in October 1961.',
        ],
      },
      {
        heading: 'Cuba, 1959–62',
        icon: 'target',
        bullets: [
          'Fidel Castro overthrew Batista in 1959 and allied Cuba with the USSR. The USA broke off relations.',
          'The CIA-backed invasion by Cuban exiles at the Bay of Pigs (April 1961) failed, humiliating President Kennedy and pushing Castro closer to the USSR.',
          'US U-2 photos showed Soviet missile sites in Cuba. On 22 October 1962 Kennedy announced a naval “quarantine” (blockade) and demanded the missiles be removed.',
          'After 13 tense days, Khrushchev agreed to remove the missiles in return for a US promise not to invade Cuba and a secret withdrawal of US Jupiter missiles from Turkey.',
          'Results: a permanent hotline (1963), the Test Ban Treaty (1963) and better communications — but the crisis showed how close the world came to nuclear war.',
        ],
      },
      {
        heading: 'Prague Spring and the Brezhnev Doctrine, 1968',
        icon: 'zap',
        bullets: [
          'Alexander Dubček introduced “socialism with a human face”: less censorship, more democracy and economic reforms.',
          'On 20 August 1968 Brezhnev ordered Warsaw Pact troops to invade Czechoslovakia.',
          'The Brezhnev Doctrine said the USSR would intervene if communism was threatened. The reforms were reversed and protests such as Jan Palach’s self-immolation were crushed.',
          'The West did not intervene, which showed the limits of the USA’s willingness to fight in Eastern Europe.',
        ],
      },
      {
        heading: 'Détente and the Second Cold War, 1969–85',
        icon: 'repeat',
        bullets: [
          'Détente (late 1960s–1970s) eased tension. Reasons: nuclear stalemate (mutually assured destruction, MAD), economic problems for both sides and the USA’s need for help ending the Vietnam War.',
          'SALT 1 (1972) limited nuclear weapons; the Helsinki Accords (1975) recognised borders and human rights; the Apollo–Soyuz mission (1975) linked US and Soviet spacecraft.',
          'Soviet invasion of Afghanistan (December 1979): the USSR invaded to support the communist government. The USA boycotted the 1980 Moscow Olympics, stopped grain sales and armed the mujahideen. It ended détente and began the “Second Cold War”.',
          'Reagan (1981–89) followed “peace through strength”: huge defence spending, the Strategic Defense Initiative (SDI or “Star Wars”, 1983) and tough anti-Soviet rhetoric. Later he signed the INF Treaty (1987) with Gorbachev.',
        ],
      },
      {
        heading: 'Gorbachev and the end of the Cold War, 1985–91',
        icon: 'history',
        bullets: [
          'Gorbachev’s New Thinking (from 1985): perestroika (restructuring the economy), glasnost (openness) and an end to the Brezhnev Doctrine.',
          'In 1989 revolutions swept Eastern Europe: Solidarity elections in Poland, Hungary opened its border to Austria, the Berlin Wall fell on 9 November 1989, the Velvet Revolution in Czechoslovakia and the overthrow of Ceaușescu in Romania.',
          'The Warsaw Pact ended in 1991. After a failed coup against Gorbachev in August 1991, the USSR dissolved in December 1991 and Boris Yeltsin led Russia.',
        ],
      },
    ],
    terms: [
      { term: 'Quarantine', meaning: 'Kennedy’s naval blockade of Cuba in 1962, called a quarantine because a blockade is technically an act of war.' },
      { term: 'Hotline', meaning: 'The direct telephone link set up between Washington and Moscow in 1963.' },
      { term: 'Détente', meaning: 'A period of eased tension between the superpowers in the late 1960s and 1970s.' },
      { term: 'Brezhnev Doctrine', meaning: 'The policy that the USSR would intervene in any communist country where its rule was threatened.' },
      { term: 'Perestroika', meaning: 'Gorbachev’s restructuring of the Soviet economy.' },
      { term: 'Glasnost', meaning: 'Gorbachev’s policy of openness, allowing more freedom of speech and information.' },
      { term: 'SDI', meaning: 'The Strategic Defense Initiative (“Star Wars”), Reagan’s plan for a space-based missile defence.' },
      { term: 'INF Treaty', meaning: 'The 1987 agreement between Reagan and Gorbachev to remove intermediate-range nuclear missiles.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'Cold War crises and the road to 1991',
      events: [
        { when: '1958–61', what: 'Berlin refugee crisis; Berlin Wall built (13 August 1961).' },
        { when: 'Oct 1962', what: 'Cuban Missile Crisis: 13 days on the brink of nuclear war.' },
        { when: 'Aug 1968', what: 'Prague Spring crushed; Brezhnev Doctrine declared.' },
        { when: '1972–75', what: 'Détente: SALT 1, Helsinki Accords, Apollo–Soyuz.' },
        { when: 'Dec 1979', what: 'Soviet invasion of Afghanistan begins the “Second Cold War”.' },
        { when: '1985', what: 'Gorbachev introduces New Thinking.' },
        { when: '9 Nov 1989', what: 'The Berlin Wall falls.' },
        { when: 'Dec 1991', what: 'The USSR dissolves.' },
      ],
    },
    phrases: [
      'The Cuban Missile Crisis brought the world close to nuclear war because...',
      'One consequence of the Prague Spring was that the Brezhnev Doctrine...',
      'Détente improved relations because... However, it ended when...',
      'Gorbachev’s reforms contributed to the collapse of Soviet control because...',
    ],
    mistakes: [
      'Mixing up the Bay of Pigs (1961, failed invasion) with the Cuban Missile Crisis (1962, missiles).',
      'Saying the USA removed its missiles from Turkey publicly — that part of the deal was kept secret.',
      'Forgetting the reasons for détente (MAD, economic problems, Vietnam) and treating it as a list of treaties.',
      'Writing about Gorbachev as if the USA alone ended the Cold War — he ended the Brezhnev Doctrine and weakened Soviet control.',
    ],
    sources: [
      { label: 'BBC Bitesize: Superpower relations and the Cold War overview', url: 'https://www.bbc.co.uk/bitesize/guides/z8fwhv4/revision/1', note: 'Guides and quizzes for every crisis.' },
      PEARSON_P2_EXEMPLARS,
    ],
  },

  'ko-hist-p2-cw-exam': {
    overview: 'Cold War questions reward chains of cause and effect, precise dates and a clear link between events.',
    bigQuestion: 'How do I structure Paper 2 Cold War answers for full marks?',
    sections: [
      {
        heading: '“Explain two consequences”',
        icon: 'zap',
        bullets: [
          'Give two separate consequences and develop each with a specific fact and an explanation.',
          'Say what happened as a result and, if possible, how it increased tension.',
          'Example: one consequence of the Truman Doctrine was the Marshall Plan, which gave $13 billion of aid and divided Europe into two camps.',
        ],
      },
      {
        heading: '“Write a narrative account analysing…”',
        icon: 'workflow',
        bullets: [
          'Describe three events in the correct order and explain the link between them (cause and effect).',
          'Use linking phrases such as “This led to…”, “As a result…” and “Following this…”.',
          'Make the chain of events clear: each paragraph should explain how one event caused the next.',
        ],
      },
      {
        heading: '“Explain the importance of…”',
        icon: 'target',
        bullets: [
          'Explain two different reasons why the event mattered.',
          'One reason can be its short-term impact on relations between the superpowers; the other can be its longer-term significance (for example, starting the arms race or dividing Europe).',
          'Think about three levels: relations between the superpowers, the effect on one country or region, and the effect on alliances or the arms race.',
        ],
      },
      {
        heading: 'Precision toolkit',
        icon: 'clock',
        bullets: [
          'Dates: 1947 Truman Doctrine, 1948–49 Berlin Airlift, 1955 Warsaw Pact, 1961 Berlin Wall, 1962 Cuban Missile Crisis, 1968 Prague Spring, 1972 SALT 1, 1979 Afghanistan, 1989 Berlin Wall falls, 1991 USSR dissolves.',
          'Names: Stalin, Truman, Khrushchev, Kennedy, Brezhnev, Gorbachev, Reagan, Dubček, Nagy.',
          'Terms: containment, satellite states, Iron Curtain, détente, Brezhnev Doctrine, perestroika, glasnost.',
        ],
      },
    ],
    terms: [
      { term: 'Consequence', meaning: 'A result or effect of an event.' },
      { term: 'Narrative account', meaning: 'An ordered explanation of how a series of events unfolded and led to an outcome.' },
      { term: 'Importance', meaning: 'How much an event mattered — its significance and impact.' },
      { term: 'Causation', meaning: 'Explaining how one event caused another.' },
      { term: 'Superpower', meaning: 'A state with global military and political power — here the USA and the USSR.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'How to build a narrative account chain',
      steps: [
        { label: 'Event 1', note: 'Describe what happened, with a date and fact.' },
        { label: 'Because of this…', note: 'Explain the link to the next event.' },
        { label: 'Event 2', note: 'Describe, then link again.' },
        { label: 'Event 3', note: 'Show the final result or consequence.' },
      ],
    },
    phrases: [
      'One consequence of the Berlin Blockade was that... This increased tension because...',
      'First, ... This led to ... As a result, ...',
      'The importance of the Cuban Missile Crisis was that it changed the relationship between the superpowers by...',
      'A short-term consequence was... whereas the longer-term importance was...',
    ],
    mistakes: [
      'Listing events without explaining the links between them in a narrative account.',
      'Giving one long consequence instead of two separate ones in “Explain two consequences”.',
      'Answering “describe” when the question asks for “importance” or “consequences”.',
      'Using vague dates such as “after the war” instead of 1947, 1961 or 1962.',
    ],
    sources: [
      { label: 'BBC Bitesize: Superpower relations and the Cold War overview', url: 'https://www.bbc.co.uk/bitesize/guides/z8fwhv4/revision/1', note: 'Topic guides and quizzes.' },
      PEARSON_P2_EXEMPLARS,
    ],
  },

  'ko-hist-p2-wolsey': {
    overview: 'Thomas Wolsey rose from an Ipswich butcher’s son to run England — and fell when he could not give Henry VIII his annulment.',
    bigQuestion: 'Why did Wolsey rise to power, and why did he fall in 1529?',
    sections: [
      {
        heading: 'Henry VIII: the young king',
        icon: 'award',
        bullets: [
          'Henry VIII became king in 1509 at the age of 17.',
          'He was young, athletic and ambitious: he wanted to be a warrior king like Henry V, win glory in France and be remembered as a Renaissance prince.',
          'He relied on trusted advisors such as Thomas Wolsey to run the country day to day.',
        ],
      },
      {
        heading: 'Wolsey’s rise',
        icon: 'trending-up',
        bullets: [
          'The son of an Ipswich butcher, Wolsey was educated at Oxford, became a priest and royal advisor, then Lord Chancellor (1515), Archbishop of York (1514) and a cardinal (1515).',
          'He was hard-working, organised and ambitious, and Henry trusted him with the day-to-day running of the country.',
        ],
      },
      {
        heading: 'Domestic policies: law and money',
        icon: 'scale',
        bullets: [
          'Legal: Wolsey used the Court of Star Chamber to give fair justice, especially to the poor against powerful nobles. This made him popular with some people but unpopular with the nobility.',
          'Money: he raised money for Henry’s wars through the Fifteenth and Tenth taxes and “subsidies” based on wealth.',
          'The Amicable Grant (1525) demanded more tax without Parliament’s consent and led to protests. It was cancelled, and Henry was angry that Wolsey had failed to raise the money.',
        ],
      },
      {
        heading: 'Foreign policy: glory and failure',
        icon: 'globe',
        bullets: [
          'Aims: make England influential and win glory for Henry.',
          'Successes: the Treaty of London (1518) organised a European peace, the Field of the Cloth of Gold (1520) was a spectacular meeting with Francis I of France, and the Battle of the Spurs (1513) won Tournai.',
          'Failures: wars with France (1512–14 and 1522–23) cost money and achieved little, and the alliance with Charles V failed to win France.',
        ],
      },
      {
        heading: 'The annulment and Wolsey’s fall',
        icon: 'triangle-alert',
        bullets: [
          'Henry wanted to end his marriage to Catherine of Aragon (who had only produced a daughter, Mary, and was past childbearing age) so he could marry Anne Boleyn and have a male heir.',
          'He argued the marriage broke biblical law (marrying his brother’s widow) and asked the Pope for an annulment. The Pope refused, partly because Catherine’s nephew Charles V controlled Rome.',
          'Wolsey’s legatine court failed to settle the case (1529).',
          'Anne Boleyn and her allies (including the Duke of Norfolk and Thomas Boleyn) blamed Wolsey. In 1529 he was charged with praemunire (serving the Pope rather than the king) and lost his offices. He died in November 1530 on the way to London to face trial.',
        ],
      },
    ],
    terms: [
      { term: 'Lord Chancellor', meaning: 'The king’s most senior minister, who ran the government and the courts. Wolsey held the post from 1515.' },
      { term: 'Court of Star Chamber', meaning: 'A royal court used by Wolsey to enforce fair justice and control powerful nobles.' },
      { term: 'Amicable Grant', meaning: 'Wolsey’s 1525 demand for extra tax without Parliament, which caused protests and was cancelled.' },
      { term: 'Annulment', meaning: 'An official declaration that a marriage was never valid. Henry wanted one from the Pope.' },
      { term: 'Legatine court', meaning: 'A church court held by Wolsey as the Pope’s legate to decide the annulment; it failed to give a verdict.' },
      { term: 'Praemunire', meaning: 'The offence of obeying a foreign authority (the Pope) instead of the king. It was used to bring Wolsey down in 1529.' },
      { term: 'Field of the Cloth of Gold', meaning: 'The lavish 1520 meeting between Henry VIII and Francis I of France.' },
      { term: 'Treaty of London', meaning: 'Wolsey’s 1518 agreement that aimed to bring peace to Europe.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'Wolsey’s rise and fall',
      events: [
        { when: '1509', what: 'Henry VIII becomes king at the age of 17.' },
        { when: '1513', what: 'Battle of the Spurs; Tournai captured.' },
        { when: '1515', what: 'Wolsey becomes Lord Chancellor and a cardinal.' },
        { when: '1518', what: 'Treaty of London brings European peace.' },
        { when: '1520', what: 'Field of the Cloth of Gold.' },
        { when: '1525', what: 'Amicable Grant fails; Henry is angry.' },
        { when: '1527–29', what: 'Annulment crisis; Pope refuses; legatine court fails.' },
        { when: '1529–30', what: 'Wolsey charged with praemunire, loses office and dies (November 1530).' },
      ],
    },
    phrases: [
      'Wolsey rose to power because he was hard-working and organised, which meant that...',
      'One failure of Wolsey’s foreign policy was the war with France in 1522–23, which...',
      'Wolsey fell from power mainly because he failed to win Henry’s annulment, as...',
      'Court factions mattered in Wolsey’s downfall because Anne Boleyn and her allies...',
    ],
    mistakes: [
      'Saying Wolsey was Archbishop of Canterbury — he was Archbishop of York (Thomas Cranmer was Archbishop of Canterbury later).',
      'Treating the Amicable Grant as a success when it was cancelled after protests.',
      'Blaming Wolsey’s fall on one reason only — link the annulment, court factions and Henry’s anger.',
      'Confusing the Field of the Cloth of Gold (1520, peace with France) with the Battle of the Spurs (1513, war with France).',
    ],
    sources: [
      { label: 'Save My Exams: Henry VIII & His Ministers, 1509–40', url: 'https://www.savemyexams.com/gcse/history/edexcel/24/british-depth-study-paper-2-booklet-b/topics/henry-viii-his-ministers-1509-40', note: 'Topic notes and exam practice for the British depth study.' },
      PEARSON_SUPPORT,
    ],
  },

  'ko-hist-p2-cromwell': {
    overview: 'Cromwell gave Henry the legal machinery to break with Rome — then lost his head when the Anne of Cleves marriage failed.',
    bigQuestion: 'How did Thomas Cromwell change England between 1529 and 1540?',
    sections: [
      {
        heading: 'Cromwell’s rise',
        icon: 'trending-up',
        bullets: [
          'Born around 1485, the son of a Putney brewer and innkeeper, Cromwell worked as a merchant and lawyer abroad and became an MP in 1523.',
          'He served Wolsey, and after Wolsey’s fall he became a loyal royal advisor, entered the King’s Council (1531), became Chancellor of the Exchequer (1533) and Vicegerent in Spirituals (1535).',
          'He was an efficient administrator and a religious reformer who wanted to break with Rome and make the changes permanent through Parliament.',
        ],
      },
      {
        heading: 'Reforming government',
        icon: 'landmark',
        bullets: [
          'Royal finance: the Court of First Fruits and Tenths (1534) collected church taxes for the king, and the Court of Augmentations (1536) handled the monastery lands and money.',
          'He made the Privy Council more formal and efficient and used Parliament to pass the Reformation laws.',
          'The Laws in Wales Acts (1535 and 1542) united Wales with England.',
        ],
      },
      {
        heading: 'Anne Boleyn and Jane Seymour',
        icon: 'users',
        bullets: [
          'Anne Boleyn (1536): accused of adultery, incest and treason, and executed on 19 May 1536 after her marriage to Henry was annulled. Her enemies (Cromwell and supporters of Jane Seymour) helped bring her down.',
          'Jane Seymour: Henry’s third wife, married on 30 May 1536. She gave birth to Henry’s son Edward on 12 October 1537 and died on 24 October 1537 from complications after the birth.',
        ],
      },
      {
        heading: 'Downfall, 1540',
        icon: 'triangle-alert',
        bullets: [
          'Cromwell arranged Henry’s marriage to Anne of Cleves (January 1540) to build a Protestant alliance with the German states.',
          'Henry disliked her (he called her “the Flanders mare”) and the marriage was annulled after six months (July 1540).',
          'Cromwell’s enemies (the Duke of Norfolk and the Earl of Southampton) accused him of treason and heresy. He was executed on 28 July 1540.',
          'Henry then married Catherine Howard in July 1540.',
        ],
      },
      {
        heading: 'Factions at court',
        icon: 'scale',
        bullets: [
          'Rival groups at court competed for Henry’s favour: Cromwell against Norfolk and the conservatives; Anne Boleyn against the Seymours.',
          'Court factions played a key role in the falls of both Wolsey and Cromwell.',
        ],
      },
    ],
    terms: [
      { term: 'Vicegerent in Spirituals', meaning: 'The post Cromwell held from 1535 as the king’s deputy in charge of the Church.' },
      { term: 'Court of Augmentations', meaning: 'The court set up in 1536 to manage the money and land from the dissolved monasteries.' },
      { term: 'Court of First Fruits and Tenths', meaning: 'The court set up in 1534 to collect church taxes for the king.' },
      { term: 'Privy Council', meaning: 'The small group of the king’s closest advisers, made more formal under Cromwell.' },
      { term: 'Faction', meaning: 'A group of people at court competing for the king’s favour and power.' },
      { term: 'Laws in Wales Acts', meaning: 'Acts of 1535 and 1542 that brought Wales fully under English law and government.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Cromwell: strengths and what destroyed him',
      leftLabel: 'Why Henry trusted him',
      left: [
        'Hard-working and efficient administrator',
        'Got the Break with Rome through Parliament (1533–34)',
        'Reorganised royal finance, e.g. Court of Augmentations (1536)',
        'Led the dissolution of the monasteries (1536–40)',
      ],
      rightLabel: 'Why he fell, 1540',
      right: [
        'The Anne of Cleves marriage failed (January–July 1540)',
        'Court rivals such as the Duke of Norfolk plotted against him',
        'Accused of treason and heresy',
        'Henry needed a scapegoat for the failed alliance',
      ],
    },
    phrases: [
      'Cromwell rose to power because...',
      'Cromwell changed royal government by setting up the Court of Augmentations, which...',
      'Cromwell’s fall was mainly caused by the failure of the Anne of Cleves marriage because...',
      'Court factions were important because...',
    ],
    mistakes: [
      'Saying Cromwell was executed because of Anne Boleyn — she was executed in 1536; Cromwell fell in 1540 because of Anne of Cleves and his enemies.',
      'Confusing Jane Seymour (Henry’s third wife and Edward’s mother) with Anne of Cleves (the fourth wife).',
      'Forgetting that Cromwell’s reforms continued after his death — Henry kept the Break with Rome.',
      'Writing only about the dissolution of the monasteries when the question asks about government reform.',
    ],
    sources: [
      { label: 'Save My Exams: Henry VIII & His Ministers, 1509–40', url: 'https://www.savemyexams.com/gcse/history/edexcel/24/british-depth-study-paper-2-booklet-b/topics/henry-viii-his-ministers-1509-40', note: 'Cromwell, his reforms and his fall.' },
      PEARSON_SUPPORT,
    ],
  },

  'ko-hist-p2-reformation': {
    overview: 'Between 1533 and 1540 Henry broke from Rome, made himself head of the Church and sold off the monasteries — the biggest change to religion, land and power in Tudor England.',
    bigQuestion: 'Why did Henry break with Rome, and how much did England’s religion change by 1540?',
    sections: [
      {
        heading: 'The laws of the Break with Rome',
        icon: 'scroll',
        bullets: [
          'Act in Restraint of Appeals (1533): stopped appeals to the Pope and declared the king supreme in spiritual matters.',
          'Act of Succession (1534): settled the crown on Henry and Anne Boleyn’s children and required an oath of loyalty.',
          'Act of Supremacy (1534): made Henry “Supreme Head of the Church of England”.',
          'Act of Treason (1534): made denying these acts a crime. The First Fruits and Tenths Act (1534) gave church taxes to the king.',
        ],
      },
      {
        heading: 'Why Henry broke with Rome',
        icon: 'target',
        bullets: [
          'The annulment: Henry wanted a male heir and to marry Anne Boleyn.',
          'Money: the Church was rich, and the king wanted its wealth.',
          'Royal power: Henry wanted to control the Church in his own realm.',
          'Protestant influence: Cromwell, Cranmer and Anne Boleyn pushed for reform. Henry kept many Catholic beliefs and practices.',
        ],
      },
      {
        heading: 'Opposition',
        icon: 'triangle-alert',
        bullets: [
          'Thomas More (Lord Chancellor) and Bishop John Fisher refused the oath and were executed (1535).',
          'Carthusian monks of the London Charterhouse were executed for refusing to accept the king’s supremacy.',
          'Elizabeth Barton, the “Holy Maid of Kent”, was executed for prophesying against the marriage.',
          'Opposition was strongest in the north and among the clergy.',
        ],
      },
      {
        heading: 'Religious change, 1536–39',
        icon: 'book-open',
        bullets: [
          'The Ten Articles (1536) and the Bishop’s Book (1537) set out new doctrine with fewer sacraments.',
          'The English Bible (1539) was printed, and some services were in English.',
          'Saints’ shrines and images were removed, such as the shrine of Thomas Becket at Canterbury (1538).',
          'Many people accepted the changes slowly, and many Catholic practices remained.',
        ],
      },
      {
        heading: 'The Dissolution of the Monasteries, 1536–40',
        icon: 'building-2',
        bullets: [
          'Cromwell’s commissioners surveyed the monasteries (Valor Ecclesiasticus, 1535). Smaller monasteries were dissolved first (1536) after the Act for the Dissolution of the Lesser Monasteries.',
          'Larger monasteries were dissolved by 1540 (for example, Glastonbury in 1539 and Waltham in 1540). Abbots who resisted, such as Abbot Whiting of Glastonbury, were executed.',
          'About 10,000 monks and nuns were evicted or given pensions. Monasteries had provided education, hospitals and poor relief.',
          'The land and property were sold to the gentry and nobility, enriching them and making them support the Reformation. The dissolution gave the crown about £1.3 million.',
        ],
      },
      {
        heading: 'The Pilgrimage of Grace, 1536–37',
        icon: 'flame',
        bullets: [
          'A rebellion in Lincolnshire and then Yorkshire, led by Robert Aske, against the dissolution of the monasteries, new taxes and the break with Rome.',
          'About 30,000–40,000 rebels took part — the largest rebellion of Henry’s reign.',
          'Henry pretended to negotiate, promised a pardon and a parliament, then broke his word: Aske and other leaders were executed (1537) and about 200 rebels were killed.',
          'It showed serious discontent, but it failed.',
        ],
      },
    ],
    terms: [
      { term: 'Act of Supremacy', meaning: 'The 1534 law that made Henry VIII “Supreme Head of the Church of England”.' },
      { term: 'Act of Restraint of Appeals', meaning: 'The 1533 law that ended appeals to the Pope and made the king the final judge in church matters.' },
      { term: 'Act of Treason', meaning: 'The 1534 law that made denying the king’s supremacy a crime punishable by death.' },
      { term: 'Ten Articles', meaning: 'The 1536 statement of doctrine that moved the Church of England away from some Catholic beliefs.' },
      { term: 'Valor Ecclesiasticus', meaning: 'Cromwell’s 1535 survey of the wealth of the monasteries.' },
      { term: 'Dissolution of the Monasteries', meaning: 'The closure and sale of England’s monasteries between 1536 and 1540.' },
      { term: 'Pilgrimage of Grace', meaning: 'The 1536–37 northern rebellion against the Reformation, led by Robert Aske.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'From annulment crisis to Reformation',
      steps: [
        { label: '1527–29', note: 'Annulment crisis stalls; Wolsey fails.' },
        { label: '1533', note: 'Act in Restraint of Appeals ends appeals to Rome.' },
        { label: '1534', note: 'Act of Supremacy: Henry is Head of the Church.' },
        { label: '1536–40', note: 'Dissolution of the Monasteries; Pilgrimage of Grace crushed.' },
        { label: '1539', note: 'English Bible; most Catholic beliefs still remain.' },
      ],
    },
    phrases: [
      'Henry broke with Rome mainly because he wanted an annulment, which meant that...',
      'The dissolution of the monasteries increased royal power because...',
      'The Pilgrimage of Grace failed because...',
      'Religion changed only partly by 1540, since Henry kept Catholic beliefs such as...',
    ],
    mistakes: [
      'Saying the break with Rome made England fully Protestant — Henry kept many Catholic beliefs and practices.',
      'Mixing up the Act of Supremacy (1534) with the Act in Restraint of Appeals (1533).',
      'Forgetting the motives other than Anne Boleyn: money, royal power and Protestant influence.',
      'Treating the Pilgrimage of Grace as a success — it was crushed and its leaders executed.',
    ],
    sources: [
      { label: 'BBC Bitesize: Henry VIII background', url: 'https://www.bbc.co.uk/bitesize/articles/zmst6g8', note: 'Henry VIII, his marriages and the break with Rome.' },
      PEARSON_SUPPORT,
    ],
  },

  'ko-hist-p2-h8-exam': {
    overview: 'Henry VIII questions test how well you explain why people rose and fell — and how far religion, money and power changed England.',
    bigQuestion: 'How do I earn full marks on the Henry VIII Paper 2 booklet?',
    sections: [
      {
        heading: '“Describe two features”',
        icon: 'list',
        bullets: [
          'Give two developed points with specific facts (for example, two features of Wolsey’s domestic policies or of the dissolution of the monasteries).',
          'Each point needs a fact and a brief explanation. Do not write a story.',
        ],
      },
      {
        heading: '“Explain why”',
        icon: 'zap',
        bullets: [
          'Give two or three reasons and support each with specific evidence (dates, names, statutes).',
          'Link the reasons: for example, Wolsey’s failure to get the annulment → Henry’s anger → Wolsey’s fall.',
        ],
      },
      {
        heading: '“How far do you agree”',
        icon: 'scale',
        bullets: [
          'Write both sides of the argument. For example, on the dissolution of the monasteries, argue that religion and obedience mattered, but also that money, power and the Pilgrimage of Grace mattered.',
          'End with a clear judgement that weighs the evidence.',
          'For significance questions, think about the impact on the monarchy, religion, government, the nobility and ordinary people.',
        ],
      },
      {
        heading: 'Precision toolkit',
        icon: 'clock',
        bullets: [
          'Wolsey: Lord Chancellor 1515; the Amicable Grant 1525; the annulment crisis 1527–29; Wolsey’s fall 1529.',
          'Cromwell: rise 1531–35; Break with Rome 1533–34; Anne Boleyn’s fall 1536; Pilgrimage of Grace 1536; birth of Edward 1537.',
          '1540: Anne of Cleves (January), Cromwell’s execution (28 July), Catherine Howard (July).',
        ],
      },
    ],
    terms: [
      { term: 'Significance', meaning: 'Why a person or event mattered — its impact and importance.' },
      { term: 'Faction', meaning: 'A group at court competing for the king’s favour.' },
      { term: 'Dissolution', meaning: 'The closure of the monasteries (1536–40).' },
      { term: 'Annulment', meaning: 'A declaration that a marriage was never valid.' },
      { term: 'Judgement', meaning: 'A clear conclusion about “how far” you agree, supported by weighed evidence.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Plan a “How far do you agree?” answer',
      steps: [
        { label: '1. Unpack the claim', note: 'Underline the statement and decide the criteria for judging it.' },
        { label: '2. Two points FOR', note: 'Each with a precise date, name or statute.' },
        { label: '3. Two points AGAINST', note: 'Show what the claim misses or exaggerates.' },
        { label: '4. Judgement', note: 'How far do you agree, and why? Weigh the strongest evidence.' },
      ],
    },
    phrases: [
      'One reason Wolsey fell from power was... This mattered because...',
      'On the other hand, Henry’s own wishes mattered more because...',
      'Overall, I agree only partly with the statement because...',
      'The significance of the dissolution of the monasteries was that it changed...',
    ],
    mistakes: [
      'Writing only one side in a “how far do you agree” answer.',
      'Using vague evidence such as “Henry was angry” without the date, person or law.',
      'Confusing Wolsey’s posts with Cromwell’s posts (Wolsey = Lord Chancellor; Cromwell = Vicegerent in Spirituals).',
      'Planning too much — two or three points for each side is enough.',
    ],
    sources: [
      { label: 'Save My Exams: Henry VIII & His Ministers, 1509–40', url: 'https://www.savemyexams.com/gcse/history/edexcel/24/british-depth-study-paper-2-booklet-b/topics/henry-viii-his-ministers-1509-40', note: 'Topic notes, questions and model answers.' },
      PEARSON_SUPPORT,
    ],
  },

  'ko-hist-p3-weimar': {
    overview: 'Germany’s first democracy survived revolution, invasion and hyperinflation — then enjoyed five “Golden Years” built on American loans.',
    bigQuestion: 'Was the Weimar Republic stable by 1928?',
    sections: [
      {
        heading: 'Defeat and the Treaty of Versailles, 1919',
        icon: 'scroll',
        bullets: [
          'Germany asked for an armistice on 11 November 1918. The Kaiser Wilhelm II abdicated on 9 November 1918.',
          'Treaty of Versailles (June 1919): War Guilt clause (Article 231), reparations (fixed at £6.6 billion in 1921), an army limited to 100,000 men, no air force, only 6 battleships, the Rhineland demilitarised and about 13% of land lost, including Alsace-Lorraine and the colonies.',
          'Many Germans hated the “Diktat” and blamed the “November Criminals” who signed it.',
        ],
      },
      {
        heading: 'The Weimar Constitution, 1919',
        icon: 'landmark',
        bullets: [
          'The new constitution was written in Weimar (because Berlin was unstable) and adopted in August 1919. Friedrich Ebert became the first President.',
          'A President (elected every 7 years) appointed the Chancellor, commanded the army and could rule by emergency decree under Article 48.',
          'A Reichstag elected every 4 years by proportional representation. All men and women over 20 could vote, and a Bill of Rights guaranteed freedoms.',
          'Strengths: fair representation and democratic rights. Weaknesses: proportional representation led to weak coalitions, and Article 48 let the President rule without Parliament.',
        ],
      },
      {
        heading: 'Challenges, 1919–23',
        icon: 'flame',
        bullets: [
          'Spartacist Uprising (January 1919): communists Rosa Luxemburg and Karl Liebknecht were crushed by the Freikorps and both leaders were killed.',
          'Kapp Putsch (March 1920): right-wing Freikorps and Dr Kapp were defeated by a general strike.',
          'Political murders (Erzberger 1921, Rathenau 1922) and lenient right-wing judges weakened the Republic.',
          'Hyperinflation (1923): the government printed money; a loaf of bread cost billions of marks by November 1923 and savings were wiped out.',
          'France and Belgium occupied the Ruhr (January 1923) to take reparations in goods. The government supported passive resistance (strikes), which worsened the crisis.',
        ],
      },
      {
        heading: 'Stresemann’s recovery, 1924–28',
        icon: 'trending-up',
        bullets: [
          'Gustav Stresemann, Foreign Minister, called off resistance and introduced the Rentenmark (November 1923) to stabilise the currency.',
          'The Dawes Plan (1924) restarted reparations with US loans of about $200 million.',
          'The Locarno Pact (1925) guaranteed Germany’s western borders; Germany joined the League of Nations (1926); the Kellogg–Briand Pact (1928) renounced war.',
          'The Young Plan (1929) reduced reparations to £2.1 billion over 59 years. Industry and wages recovered — but the recovery depended on American loans.',
        ],
      },
      {
        heading: 'Society in the Golden Years',
        icon: 'building-2',
        bullets: [
          'Berlin became a centre of modern art and design (the Bauhaus), cinema (Metropolis, 1927), cabaret and jazz.',
          'Women gained more freedom: the vote, work, shorter hair and fashion — the “New Woman”. Conservative attitudes remained strong.',
          'There was more social welfare, but farmers and small businesses did not share the prosperity, and right-wing violence continued.',
          'The Wall Street Crash of 1929 would destroy the recovery because it ended the US loans.',
        ],
      },
    ],
    terms: [
      { term: 'Diktat', meaning: 'The “dictated peace” — the German name for the Treaty of Versailles, which they were forced to sign.' },
      { term: 'Article 48', meaning: 'The clause that let the President rule by emergency decree without Parliament.' },
      { term: 'Proportional representation', meaning: 'A voting system where parties gain seats in proportion to their votes; it often produced unstable coalitions.' },
      { term: 'Freikorps', meaning: 'Right-wing ex-soldiers used by the government to crush the Spartacist Uprising.' },
      { term: 'Hyperinflation', meaning: 'Runaway inflation in 1923 when money lost almost all its value.' },
      { term: 'Rentenmark', meaning: 'The new currency introduced in November 1923 to stop hyperinflation.' },
      { term: 'Dawes Plan', meaning: 'The 1924 agreement that restarted reparations and brought US loans to Germany.' },
      { term: 'New Woman', meaning: 'The image of modern, independent women in 1920s Germany who worked, voted and wore shorter hair and skirts.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Strengths and weaknesses of the Weimar Constitution',
      leftLabel: 'Strengths',
      left: [
        'All men and women over 20 could vote',
        'Proportional representation gave smaller parties a voice',
        'A Bill of Rights guaranteed freedoms',
        'The President was elected every 7 years',
      ],
      rightLabel: 'Weaknesses',
      right: [
        'Coalitions were weak and short-lived',
        'Article 48 let the President rule by decree',
        'Army officers and judges often opposed the Republic',
        'Extreme parties on the left and right used violence',
      ],
    },
    phrases: [
      'One weakness of the Weimar Constitution was Article 48, which meant that...',
      'The hyperinflation of 1923 damaged the Republic because...',
      'Stresemann’s foreign policy improved Germany’s position because...',
      'The “Golden Years” were fragile because...',
    ],
    mistakes: [
      'Saying the Kaiser abdicated in 1919 — he abdicated on 9 November 1918, and the constitution was adopted in August 1919.',
      'Confusing the Spartacist Uprising (left-wing, 1919) with the Kapp Putsch (right-wing, 1920).',
      'Claiming everyone prospered in 1924–28 — farmers, small businesses and the unemployed did not.',
      'Forgetting that reparations were fixed at £6.6 billion in 1921, then reduced by the Dawes Plan (1924) and Young Plan (1929).',
    ],
    sources: [
      { label: 'BBC Bitesize: Weimar and Nazi Germany, 1918–39', url: 'https://www.bbc.co.uk/bitesize/guides/zt9v7hv/revision/1', note: 'Weimar Germany and life in Nazi Germany.' },
      { label: 'BBC Bitesize: The Weimar Republic 1918–1929', url: 'https://www.bbc.co.uk/bitesize/guides/z9y64j6/revision/1', note: 'Constitution, early challenges, hyperinflation and recovery.' },
      PEARSON_P3_EXEMPLARS,
    ],
  },

  'ko-hist-p3-rise': {
    overview: 'Hitler’s Nazis were a fringe party in 1928. The Great Depression, propaganda and backroom deals made Hitler Chancellor in January 1933.',
    bigQuestion: 'Why did the Nazi Party grow from 12 seats in 1928 to the largest party in 1932?',
    sections: [
      {
        heading: 'The early Nazi Party, 1919–23',
        icon: 'history',
        bullets: [
          'Anton Drexler founded the German Workers’ Party (DAP) in 1919. Hitler joined in September 1919 and became its leader.',
          'The 25 Point Programme (February 1920): abolish Versailles, unite Greater Germany, only “true Germans” as citizens, land for the German people. The party was renamed the National Socialist German Workers’ Party (NSDAP).',
          'The SA (“Brownshirts”) was formed in 1921 to protect meetings, break up opponents’ meetings and intimidate people.',
          'Munich Putsch (8–9 November 1923): Hitler led about 2,000 Nazis to seize Munich before marching on Berlin. The police broke up the march and 16 Nazis were killed.',
          'Hitler was tried for treason, but the judges were sympathetic and he served only about 9 months at Landsberg prison, where he wrote “Mein Kampf”.',
          '“Mein Kampf” set out lebensraum (living space in Eastern Europe), racial purity and anti-Semitism, and hatred of Weimar and Communism. The failed putsch taught Hitler to win power legally.',
        ],
      },
      {
        heading: 'The Lean Years, 1924–28',
        icon: 'timer',
        bullets: [
          'During the Republic’s recovery, Nazi support fell. In the May 1928 election the Nazis won only 12 seats (2.6% of the vote).',
          'Hitler reorganised the party (1925) with Gauleiter leaders in each region, the SS (1925, black-uniformed elite bodyguard) and the Hitler Youth for young people.',
        ],
      },
      {
        heading: 'The Great Depression, from 1929',
        icon: 'triangle-alert',
        bullets: [
          'The Wall Street Crash (October 1929) caused the Great Depression in Germany.',
          'By 1932 about 6 million people were unemployed, benefits were cut and the government seemed unable to cope.',
          'The Nazis offered scapegoats (Jews, communists and Weimar politicians), promised “work and bread”, and used propaganda, mass rallies and the SA.',
        ],
      },
      {
        heading: 'Elections and propaganda',
        icon: 'chart-column',
        bullets: [
          'September 1930: 107 seats (18.3%), the second-largest party.',
          'July 1932: 230 seats (37.3%), the largest party. November 1932: 196 seats (33.1%).',
          'Hitler’s speeches, posters, rallies and the SA’s visible presence made the Nazis seem strong and active while the Weimar parties argued.',
          'In the March 1933 election (after Hitler became Chancellor) the Nazis won 288 seats (43.9%) — still short of a majority.',
        ],
      },
      {
        heading: 'The backroom deal and the road to dictatorship',
        icon: 'key-round',
        bullets: [
          'The Weimar governments of Brüning, von Papen and von Schleicher failed to solve the Depression.',
          'President Hindenburg appointed Hitler Chancellor on 30 January 1933 after von Papen and conservative allies persuaded him they could control Hitler, with von Papen as Vice-Chancellor. Only three Nazis were in the cabinet.',
          'Reichstag Fire (27 February 1933): blamed on the Dutch communist Marinus van der Lubbe. The Nazis used it to suspend civil rights by decree and arrest communists.',
          'Enabling Act (23 March 1933): let Hitler make laws without the Reichstag. Communist deputies were arrested or excluded and the SA intimidated the Reichstag, giving the dictatorship a legal foundation.',
        ],
      },
    ],
    terms: [
      { term: '25 Point Programme', meaning: 'The Nazi Party’s 1920 statement of aims: nationalist, anti-Versailles and anti-Semitic.' },
      { term: 'SA', meaning: 'The Sturmabteilung (“Brownshirts”), the Nazi paramilitary force formed in 1921.' },
      { term: 'Munich Putsch', meaning: 'Hitler’s failed attempt to seize power in Munich, 8–9 November 1923.' },
      { term: 'Mein Kampf', meaning: 'Hitler’s book, written in prison, setting out his racist and expansionist ideas.' },
      { term: 'Gauleiter', meaning: 'A Nazi regional leader in charge of a party district (a Gau).' },
      { term: 'Wall Street Crash', meaning: 'The October 1929 collapse of the US stock market that triggered the Great Depression.' },
      { term: 'Reichstag Fire', meaning: 'The February 1933 fire the Nazis blamed on communists and used to suspend civil rights.' },
      { term: 'Enabling Act', meaning: 'The March 1933 law that let Hitler make laws without the Reichstag.' },
    ],
    diagram: {
      kind: 'bars',
      title: 'Nazi seats in the Reichstag, 1928–1933',
      note: 'The Depression, propaganda and backroom deals turned a small party into the largest — but never a majority before March 1933.',
      bars: [
        { label: 'May 1928', value: 12, hint: '2.6%' },
        { label: 'Sep 1930', value: 107, hint: '18.3%' },
        { label: 'Jul 1932', value: 230, hint: '37.3%' },
        { label: 'Nov 1932', value: 196, hint: '33.1%' },
        { label: 'Mar 1933', value: 288, hint: '43.9%' },
      ],
    },
    phrases: [
      'The Great Depression helped the Nazis because...',
      'Propaganda and the SA increased Nazi support by...',
      'The Weimar governments were weak because...',
      'The Reichstag Fire was important because it allowed Hitler to...',
      'The Enabling Act was the key step to dictatorship because...',
    ],
    mistakes: [
      'Saying the Nazis won a majority in the Reichstag — they never did in a free election before 1933; Hitler needed the Enabling Act.',
      'Forgetting the Lean Years (1924–28), when Nazi support fell to 12 seats.',
      'Treating the Munich Putsch as a success — it failed, though it made Hitler famous.',
      'Ignoring the backroom deal (Hindenburg, von Papen) and saying Germans simply elected Hitler as dictator.',
    ],
    sources: [
      { label: 'BBC Bitesize: Hitler’s rise to power, 1919–1933', url: 'https://www.bbc.co.uk/bitesize/guides/z3bp82p/revision/1', note: 'Early Nazi Party, Munich Putsch and the road to 1933.' },
      { label: 'BBC Bitesize: Weimar Germany exam guidance', url: 'https://www.bbc.co.uk/bitesize/guides/zxj4hv4/revision/1', note: 'Exam skills for the Weimar and Nazi Germany paper.' },
      PEARSON_P3_EXEMPLARS,
    ],
  },

  'ko-hist-p3-control': {
    overview: 'In 18 months Hitler turned a democracy into a dictatorship, using legal acts, terror by the SS and Gestapo, and total propaganda.',
    bigQuestion: 'How did the Nazis control Germany between 1933 and 1939?',
    sections: [
      {
        heading: 'Building the dictatorship, 1933–34',
        icon: 'landmark',
        bullets: [
          'Reichstag Fire (27 February 1933) and its decree suspended civil rights. The Enabling Act (23 March 1933) let Hitler make laws without the Reichstag.',
          'Civil Service Law (April 1933) removed Jews and opponents from state jobs. Trade unions were banned and replaced by the German Labour Front (DAF, May 1933). All other parties were banned in July 1933.',
          'Night of the Long Knives (30 June–2 July 1934): Hitler used the SS to murder about 200 SA leaders, including Ernst Röhm, and other rivals. The army’s leaders were pleased to see their rival SA destroyed, so they supported Hitler.',
          'Hindenburg died on 2 August 1934. Hitler combined the jobs of President and Chancellor as “Führer”, and the army swore a personal oath of loyalty to him. Germany was now a dictatorship with no legal limits on Hitler’s power.',
        ],
      },
      {
        heading: 'The police state',
        icon: 'eye',
        bullets: [
          'The SS, led by Heinrich Himmler, ran the police and security services; the Gestapo (secret state police) spied on and arrested opponents, often using information from ordinary people’s denunciations.',
          'The SD investigated political enemies. Concentration camps (the first at Dachau, March 1933) held political prisoners and later other groups.',
          'The People’s Court (1934) tried treason cases, and block wardens watched neighbourhoods.',
        ],
      },
      {
        heading: 'Propaganda and censorship',
        icon: 'megaphone',
        bullets: [
          'Josef Goebbels was Minister of Public Enlightenment and Propaganda from March 1933.',
          'The Nazi Party controlled newspapers, radio (cheap “People’s Receiver” radios so people could hear Hitler’s speeches), films, and the arts through the Reich Chamber of Culture (1933).',
          'Book burnings (10 May 1933) destroyed “un-German” books. Mass rallies (Nuremberg), posters, the swastika and the “Heil Hitler” salute built a cult of personality around Hitler.',
          'The Berlin Olympics (1936) showed Nazi Germany to the world.',
        ],
      },
      {
        heading: 'Opposition and resistance',
        icon: 'users',
        bullets: [
          'Communists and socialists ran underground groups; the Confessing Church (Martin Niemöller, Dietrich Bonhoeffer) opposed Nazi church policies.',
          'The White Rose group (Hans and Sophie Scholl) handed out anti-Nazi leaflets at Munich University (1942–43).',
          'The Edelweiss Pirates and Swing Youth rejected the Hitler Youth and sometimes helped deserters or attacked Nazi officials.',
          'Army officers led the July 1944 bomb plot against Hitler (Claus von Stauffenberg).',
        ],
      },
      {
        heading: 'Why opposition failed',
        icon: 'scale',
        bullets: [
          'The police state used terror and denunciations; propaganda won many people over; the churches were divided; and most people were not willing to risk their families.',
          'Most Germans did not actively resist, and many supported or accepted the regime. The regime did not face mass resistance until the war went badly.',
        ],
      },
    ],
    terms: [
      { term: 'Enabling Act', meaning: 'The March 1933 law that let Hitler make laws without the Reichstag for four years.' },
      { term: 'Night of the Long Knives', meaning: 'The June–July 1934 purge in which the SS murdered SA leaders such as Röhm.' },
      { term: 'Führer', meaning: '“Leader” — the title Hitler took in August 1934 when he combined President and Chancellor.' },
      { term: 'SS', meaning: 'The Nazi elite guard, led by Himmler, which ran the police state and the camps.' },
      { term: 'Gestapo', meaning: 'The Nazi secret state police that spied on and arrested opponents.' },
      { term: 'SD', meaning: 'The SS security service that investigated political enemies.' },
      { term: 'Dachau', meaning: 'The first Nazi concentration camp, opened in March 1933.' },
      { term: 'White Rose', meaning: 'A student resistance group at Munich University led by Hans and Sophie Scholl.' },
    ],
    diagram: {
      kind: 'layers',
      title: 'Layers of Nazi control',
      layers: [
        { label: 'Hitler and the Führer cult', note: 'Oaths of loyalty, rallies and propaganda presenting Hitler as Germany’s saviour.' },
        { label: 'Nazi Party leaders and Gauleiter', note: 'Party officials controlled regions, jobs and local administration.' },
        { label: 'SS, Gestapo and SD', note: 'Terror, spying, denunciations, People’s Court and concentration camps.' },
        { label: 'Propaganda ministry', note: 'Goebbels controlled the press, radio, film and culture.' },
        { label: 'Block wardens and neighbours', note: 'Local surveillance and denunciations reached into every street.' },
      ],
    },
    phrases: [
      'One way the Nazis controlled Germany was through terror, such as...',
      'The Night of the Long Knives helped Hitler because...',
      'Propaganda was effective because Goebbels...',
      'Opposition to the Nazis was limited because...',
    ],
    mistakes: [
      'Saying the Enabling Act was the only step to dictatorship — it worked with the Reichstag Fire decree, the Civil Service Law and later the Führer title.',
      'Confusing the SS (Himmler’s elite guard and police state) with the SA (the Brownshirts of the 1920s, destroyed in 1934).',
      'Forgetting that the army supported Hitler in 1934 after the SA was destroyed.',
      'Saying most Germans resisted — only a minority actively opposed the regime.',
    ],
    sources: [
      { label: 'BBC Bitesize: Nazi control and dictatorship, 1933–1939', url: 'https://www.bbc.co.uk/bitesize/guides/zsvhk7h/revision/1', note: 'How Hitler created and kept his dictatorship.' },
      { label: 'BBC Bitesize: Weimar and Nazi Germany, 1918–39', url: 'https://www.bbc.co.uk/bitesize/guides/zt9v7hv/revision/1', note: 'Overview of the whole Paper 3 course.' },
      PEARSON_P3_EXEMPLARS,
    ],
  },

  'ko-hist-p3-life': {
    overview: 'The Nazis tried to reshape every part of daily life — family, school, work and leisure — and used race laws to exclude and persecute minorities.',
    bigQuestion: 'How far did the Nazis change life for ordinary Germans between 1933 and 1939?',
    sections: [
      {
        heading: 'Women and the family',
        icon: 'heart',
        bullets: [
          'The Nazi ideal was “Kinder, Küche, Kirche” (children, kitchen, church). Women were encouraged to leave work.',
          'The Law for the Encouragement of Marriage (1933) gave loans of 1,000 marks to couples, with part of the debt cancelled for each child.',
          'The Mother’s Cross (1938) honoured mothers with four or more children (gold for eight).',
          'Women were expected to be healthy, modest and loyal and were not allowed to join the SA or the army. From 1936–39 labour shortages led to women being encouraged back to work.',
        ],
      },
      {
        heading: 'Young people and education',
        icon: 'graduation-cap',
        bullets: [
          'The Hitler Youth (HJ) for boys aged 14–18 and the Jungvolk (10–14); the League of German Girls (BDM, 14–18) and the Jungmädel (10–14).',
          'They organised sports, camping, military drills and Nazi indoctrination. Education was controlled: race studies, eugenics and Nazi history were taught.',
          'Teachers joined the Nazi Teachers’ League (about 97% by 1937), and elite schools (Napolas) trained future leaders. Pupils were encouraged to denounce disloyal teachers and parents.',
        ],
      },
      {
        heading: 'Work and living standards',
        icon: 'briefcase',
        bullets: [
          'The “Battle for Work” included public works schemes (autobahns, the National Labour Service/RAD), rearmament from 1935 and conscription (1935).',
          'Unemployment fell from about 6 million in 1932 to about 0.3–0.5 million by 1939 — but women, Jews and opponents were not counted in the figures.',
          '“Strength through Joy” (Kraft durch Freude, KdF) organised cheap holidays, cruises, concerts and sports, and a savings scheme for the Volkswagen (“People’s Car”) — but no worker received a car before the war. “Beauty of Labour” campaigned for better workplaces.',
          'Wages rose, but not above 1928 levels for many workers, and food prices rose.',
        ],
      },
      {
        heading: 'Persecution of Jewish people',
        icon: 'triangle-alert',
        bullets: [
          'Anti-Semitism was central to Nazi ideology. The 1933 boycott of Jewish shops (1 April 1933) and the Civil Service Law removed Jews from state jobs.',
          'The Nuremberg Laws (September 1935) took away Jewish citizenship and banned marriage or relationships between Jews and non-Jews. Jewish businesses and professions were restricted and “Aryanised”.',
          'Kristallnacht (9–10 November 1938): after the assassination of German diplomat Ernst vom Rath by Herschel Grynszpan, synagogues were burned, Jewish shops and homes smashed, about 30,000 Jewish men were arrested and sent to concentration camps, and Jews were fined and made to pay for the damage. Jewish children were banned from state schools (1938).',
        ],
      },
      {
        heading: 'Other persecuted groups',
        icon: 'users',
        bullets: [
          'Roma and Sinti (Gypsies) were persecuted from the start of the regime.',
          'Disabled people: the T4 “euthanasia” programme from 1939 killed about 70,000 people.',
          'Homosexuals: homosexual acts were criminalised and many were sent to camps.',
          '“Asocials” (beggars, prostitutes, habitual criminals), Jehovah’s Witnesses and political opponents were also targeted. The Nazis used eugenics and “race science” to justify these policies.',
        ],
      },
    ],
    terms: [
      { term: 'Kinder, Küche, Kirche', meaning: '“Children, kitchen, church” — the Nazi ideal role for women.' },
      { term: 'Mother’s Cross', meaning: 'An award from 1938 given to German mothers with four or more children (gold for eight).' },
      { term: 'Hitler Youth', meaning: 'The Nazi youth organisation for boys (and the BDM for girls) that trained young people in Nazi ideas.' },
      { term: 'RAD', meaning: 'The National Labour Service, which gave young men public-works jobs such as building autobahns.' },
      { term: 'Strength through Joy', meaning: 'The KdF, which organised cheap holidays, leisure and the Volkswagen savings scheme.' },
      { term: 'Nuremberg Laws', meaning: 'The 1935 laws that removed Jewish citizenship and banned Jewish–non-Jewish marriage.' },
      { term: 'Kristallnacht', meaning: 'The “Night of Broken Glass” (9–10 November 1938) when Nazi violence destroyed Jewish property and arrested about 30,000 Jewish men.' },
      { term: 'Aryanisation', meaning: 'The forced transfer of Jewish businesses to non-Jewish owners.' },
      { term: 'T4', meaning: 'The secret Nazi programme from 1939 that murdered about 70,000 disabled people.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Inside and outside the Nazi “national community”',
      leftLabel: 'Included — the “Aryan” ideal',
      left: [
        'Families with many children (loans, Mother’s Cross)',
        'Boys in the Hitler Youth and girls in the BDM',
        'Workers in the RAD, KdF and rearmament industries',
        'Loyal party members and “Aryan” Germans',
      ],
      rightLabel: 'Excluded and persecuted',
      right: [
        'Jewish people — boycotted, then stripped of citizenship (1935) and attacked (1938)',
        'Disabled people — T4 programme from 1939',
        'Roma, Sinti, homosexuals and “asocials”',
        'Political opponents and Jehovah’s Witnesses',
      ],
    },
    phrases: [
      'Nazi policies changed the lives of women because...',
      'The Hitler Youth was important because it...',
      'The Nuremberg Laws were a turning point for Jewish people because...',
      'Life improved for some workers through Strength through Joy, but...',
      'Kristallnacht showed how persecution escalated because...',
    ],
    mistakes: [
      'Saying all workers were better off — wages were below 1928 levels for many and food prices rose.',
      'Forgetting that the unemployment figures did not count women, Jews or opponents.',
      'Mixing up the Nuremberg Laws (1935) with Kristallnacht (1938).',
      'Describing Nazi policies as “helping” women — they pushed women out of work and controlled their choices.',
    ],
    sources: [
      { label: 'BBC Bitesize: Life in Nazi Germany, 1933–1939', url: 'https://www.bbc.co.uk/bitesize/guides/zt9v7hv/revision/2', note: 'Women, young people, workers and persecution.' },
      { label: 'BBC Bitesize: Weimar and Nazi Germany, 1918–39', url: 'https://www.bbc.co.uk/bitesize/guides/zt9v7hv/revision/1', note: 'Overview of the Paper 3 course.' },
      PEARSON_P3_EXEMPLARS,
    ],
  },

  'ko-hist-p3-exam': {
    overview: 'Weimar and Nazi Germany questions test inference, source usefulness, interpretations and a judgement — each has its own move.',
    bigQuestion: 'How do I answer every Paper 3 question type for full marks?',
    sections: [
      {
        heading: 'Inference questions',
        icon: 'eye',
        bullets: [
          '“Give two inferences from Source A”: make two points about what the source suggests, not just what it says.',
          'Support each inference with a quotation or detail from the source. Use the phrase “This suggests that… because the source says…”.',
        ],
      },
      {
        heading: '“Explain why” questions',
        icon: 'zap',
        bullets: [
          'Give two or three reasons with specific evidence (dates, names, statistics).',
          'Link each reason to the outcome and explain how they worked together.',
        ],
      },
      {
        heading: 'Source usefulness: Sources B and C',
        icon: 'search',
        bullets: [
          'Evaluate both sources. Use content (what each source shows or says) and provenance (who produced it, when and why — for Nazi Germany, beware of propaganda).',
          'Use your own knowledge to confirm or challenge them, and reach a judgement about usefulness for the specific enquiry in the question.',
        ],
      },
      {
        heading: 'Interpretations',
        icon: 'scale',
        bullets: [
          '“What is the main difference between the interpretations”: identify the main difference and support it with details or quotations from both interpretations.',
          '“Why do the interpretations differ”: explain reasons such as the historian’s purpose, when they wrote, the sources they used, which events they emphasised, and their view of Hitler’s role (intentionalist versus structuralist views).',
          '“How far do you agree with Interpretation 1”: argue both sides using your knowledge of the period, evaluate the interpretation’s strengths and limits, and finish with a clear judgement supported by evidence. This extended answer also carries 4 marks for spelling, punctuation and grammar.',
        ],
      },
      {
        heading: 'Precision toolkit',
        icon: 'clock',
        bullets: [
          'Versailles 1919, Munich Putsch 1923, Dawes Plan 1924, Wall Street Crash 1929, Hitler Chancellor 30 January 1933, Enabling Act March 1933, Night of the Long Knives June 1934, Nuremberg Laws 1935, Kristallnacht November 1938.',
          'Use exact statistics: 230 Nazi seats in July 1932; about 6 million unemployed in 1932; about 30,000 Jewish men arrested in Kristallnacht.',
        ],
      },
    ],
    terms: [
      { term: 'Inference', meaning: 'Something you work out from a source that it does not state directly.' },
      { term: 'Provenance', meaning: 'Who produced a source, when, why and for whom — it affects how useful the source is.' },
      { term: 'Interpretation', meaning: 'A historian’s view or argument about what happened and why.' },
      { term: 'Intentionalist', meaning: 'A historian who argues Hitler planned the Holocaust and Nazi policy in advance.' },
      { term: 'Structuralist', meaning: 'A historian who argues Nazi policy developed from pressures and rivalries inside the regime rather than one plan.' },
      { term: 'Judgement', meaning: 'A clear conclusion about “how far” you agree, supported by weighed evidence.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Plan a “How far do you agree with Interpretation 1?” answer',
      steps: [
        { label: '1. State the view', note: 'What does Interpretation 1 argue about the topic?' },
        { label: '2. Agree', note: 'Use own knowledge and evidence that supports the interpretation.' },
        { label: '3. Disagree', note: 'Use own knowledge and evidence that challenges it.' },
        { label: '4. Judge', note: 'How far do you agree, and why? Use both interpretations in the conclusion.' },
      ],
    },
    phrases: [
      'One inference I can make from Source A is... This is shown by the source, which says...',
      'Source B is useful because it shows... However, its provenance limits its usefulness because...',
      'The main difference between Interpretations 1 and 2 is that Interpretation 1 argues... whereas Interpretation 2...',
      'The interpretations differ mainly because the historians used different sources, such as...',
      'I agree with Interpretation 1 to a large extent because... However, it underestimates...',
    ],
    mistakes: [
      'Describing the source in an inference question instead of saying what it suggests.',
      'Leaving out provenance or own knowledge in a usefulness answer.',
      'Giving a one-sided answer to “How far do you agree” with no evaluation of the interpretation itself.',
      'Using vague dates such as “after the Depression” instead of 1929, 1933 or 1938.',
      'Forgetting that the extended judgement answer is also marked for spelling, punctuation and grammar.',
    ],
    sources: [
      { label: 'BBC Bitesize: Weimar Germany exam guidance', url: 'https://www.bbc.co.uk/bitesize/guides/zxj4hv4/revision/1', note: 'Exam advice for the Weimar and Nazi Germany paper.' },
      PEARSON_P3_EXEMPLARS,
      PEARSON_SUPPORT,
    ],
  },
};
