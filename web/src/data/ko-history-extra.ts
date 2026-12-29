// Extra History knowledge organisers for Edexcel GCSE History 1HI0. These sit
// beside the topic organisers in data/ko.ts: exam-skills sheets that unpack
// the question types, and big-picture timeline sheets that tie each unit
// together. Written to the Pearson Edexcel specification and the published
// exemplar packs and examiner reports (checked December 2026).

import type { KnowledgeEntry } from './schema';

const EDEXCEL_HISTORY_HUB = {
  label: 'BBC Bitesize — Edexcel GCSE History hub',
  url: 'https://www.bbc.co.uk/bitesize/examspecs/zw4bv4j',
  note: 'Revision guides matched to every Edexcel 1HI0 option, including Medicine, the Cold War, Henry VIII and Weimar and Nazi Germany.',
};
const EDEXCEL_SUPPORT = {
  label: 'Pearson Edexcel GCSE History support materials',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/gcse-history-support-materials-details-and-links.pdf',
  note: 'Official links to the specification, examiner reports, exemplar answers and knowledge boosters.',
};
const EDEXCEL_P1_EXEMPLARS = {
  label: 'Pearson Edexcel Paper 1 exemplars (Summer 2022)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/gcse-history-paper-1-exemplars-june-2022.pdf',
  note: 'Candidate answers and examiner commentaries for source utility, follow-up enquiry and extended judgement questions.',
};
const EDEXCEL_P2_EXEMPLARS = {
  label: 'Pearson Edexcel Paper 2 exemplars (Summer 2022)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/gcse-history-paper-2-period-study-exemplars-june-2022.pdf',
  note: 'Exemplar narrative accounts and “explain the importance” answers with examiner comments.',
};
const EDEXCEL_P3_EXEMPLARS = {
  label: 'Pearson Edexcel Paper 3 exemplars (Summer 2022)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/GCSE-History-Paper-3-Modern-depth-study-exemplars-June-2022.pdf',
  note: 'Exemplar answers for the interpretations and “how far do you agree?” questions.',
};

export const KNOWLEDGE_HISTORY_EXTRA: KnowledgeEntry[] = [
  // ---------------------------------------------------------------------
  // Paper 1 exam skills: sources
  // ---------------------------------------------------------------------
  {
    id: 'ko-hist-p1-source-skills',
    subjectId: 'history',
    paper: 'history-p1',
    topic: 'Exam skills: Paper 1 source questions',
    title: 'Source questions: how to earn full marks (Paper 1)',
    keyPoints: [
      'Q2(a) (8 marks): “How useful are Sources A and B for an enquiry into…?” You must use both sources AND your own knowledge of the historical context.',
      'Judge usefulness by content, provenance and purpose. Content is what the source shows or says and what it leaves out. Provenance is who made it, when, where and why. Purpose is what the author wanted the audience to think or do.',
      'A source can be useful even when it is biased or limited: explain what it tells you, what it does not tell you, and why that matters for the enquiry.',
      'Use the provenance to test reliability: a government poster is useful evidence of what the government wanted people to believe; a soldier’s diary is useful evidence of life in the trenches, but it is one person’s view.',
      'Bring in precise own knowledge (dates, names, statistics, events) to confirm, challenge or add to what the sources show. “This is supported by…” and “However, the source does not mention…” earn marks.',
      'Q2(b) (4 marks): “How could you follow up Source A to find out more about…?” State one thing you would need to find out, name a specific type of source you would use, and explain why that source would help.',
      'Strong follow-up sources are specific: hospital admission registers, trench diaries, government reports, newspaper reports, court records, eyewitness accounts, church records or local council minutes.',
      'Keep the enquiry in focus: every paragraph should come back to the exact question (for example “useful for finding out about the problems of treating wounded soldiers on the Western Front”).',
    ],
    formulas: ['Usefulness = what it shows (content) + who made it and why (provenance and purpose) + what you know (own knowledge) + what is missing'],
    examTip: 'Write two short paragraphs per source or a combined answer with one paragraph per source, then a short judgement. Always name the source (Source A / Source B) and quote or describe a detail from it before you explain.',
    keywords: ['usefulness', 'content', 'provenance', 'purpose', 'reliability', 'own knowledge', 'follow-up enquiry', 'Source A', 'Source B', 'limitations'],
    sheet: {
      overview: 'Source questions are not a test of whether a source is “true”. They test whether you can use a source as evidence for a specific enquiry.',
      bigQuestion: 'How useful are Sources A and B for an enquiry into…? How could you follow up a source to find out more?',
      sections: [
        {
          heading: 'The 8-mark question: “How useful are Sources A and B…”',
          icon: 'search',
          bullets: [
            'Decode the enquiry first: underline exactly what you are finding out (for example treatment of wounds, the role of the RAMC, public attitudes to vaccination).',
            'Content: say what Source A shows or says, using a short detail or quotation, and link it back to the enquiry.',
            'Provenance: identify the type of source, the author, the date and the purpose. Ask who it was made for and why.',
            'Own knowledge: add a precise fact the source does not give you (a date, a named person, a statistic or an event).',
            'Limits: say what the source misses out, exaggerates or hides, and what another source would add.',
          ],
        },
        {
          heading: 'Judging provenance like an examiner',
          icon: 'scale',
          bullets: [
            'Official government sources (posters, recruitment films, reports) are strong evidence of government aims and propaganda, not always of what ordinary people actually did.',
            'Diaries, letters and memoirs are strong evidence of personal experience, but they are one person’s view and may be written later from memory.',
            'Newspapers and cartoons show what readers were told and what arguments were being made; they can be biased or exaggerated for effect.',
            'Statistical records (hospital registers, casualty figures, vaccination returns) are strong for patterns and numbers, but they may be incomplete or badly recorded.',
            'Always explain why the provenance makes the source more or less useful for THIS enquiry — not just “it is biased, so it is useless”.',
          ],
        },
        {
          heading: 'The 4-mark follow-up enquiry',
          icon: 'link-2',
          bullets: [
            'Say what the source tells you already about the topic in one sentence.',
            'State one question you would still need to answer to find out more.',
            'Name a specific type of source you would use (for example “the admission and discharge registers of a casualty clearing station”).',
            'Explain why that source would help: it would give figures or personal detail from the time that Source A does not provide.',
            'Do not choose another textbook or the same source again — choose real historical evidence that could answer your question.',
          ],
        },
        {
          heading: 'Sentence starters that earn marks',
          icon: 'quote',
          bullets: [
            '“Source A is useful for this enquiry because it shows… This is supported by…”',
            '“The provenance of Source B makes it particularly useful as evidence of… because it was produced by… in order to…”',
            '“However, Source A does not mention… My own knowledge tells me that…”',
            '“To find out more, I would use… This would help because…”',
          ],
        },
      ],
      terms: [
        { term: 'Content', meaning: 'What the source shows, says or leaves out.' },
        { term: 'Provenance', meaning: 'The origin of the source: author, type, date, place and audience.' },
        { term: 'Purpose', meaning: 'Why the source was made and what it was meant to achieve.' },
        { term: 'Enquiry', meaning: 'The specific historical question the sources are being used to answer.' },
        { term: 'Follow-up source', meaning: 'A further piece of evidence you would use to find out more.' },
        { term: 'Utility', meaning: 'How useful a source is as evidence for a particular enquiry.' },
      ],
      diagram: {
        kind: 'flow',
        title: 'How to build an 8-mark source answer',
        note: 'Work through the steps in order, then add a judgement about how useful the source is overall.',
        steps: [
          { label: 'Enquiry', note: 'Underline the exact question' },
          { label: 'Content', note: 'What the source shows or says' },
          { label: 'Provenance', note: 'Who, when, why, for whom' },
          { label: 'Own knowledge', note: 'Add a precise fact' },
          { label: 'Limits', note: 'What is missing or one-sided' },
          { label: 'Judgement', note: 'Useful for what, and why' },
        ],
      },
      phrases: [
        '“Source A is useful as evidence that… because the author…”',
        '“The value of Source B is limited for this enquiry because…”',
        '“My own knowledge supports this: in 1916, …”',
        '“I would follow this up by looking at… because it would show…”',
      ],
      mistakes: [
        'Writing about whether the source is “reliable” or “trustworthy” instead of how useful it is for the enquiry.',
        'Ignoring one of the sources, or failing to use own knowledge for the 8-mark question.',
        'Treating a biased source as useless instead of explaining what its bias reveals.',
        'Giving a vague follow-up source (“a website” or “a book”) instead of a specific historical record.',
      ],
      sources: [EDEXCEL_SUPPORT, EDEXCEL_P1_EXEMPLARS, EDEXCEL_HISTORY_HUB],
    },
  },
  // ---------------------------------------------------------------------
  // Paper 1 exam skills: 16-mark judgement essays
  // ---------------------------------------------------------------------
  {
    id: 'ko-hist-p1-judgement',
    subjectId: 'history',
    paper: 'history-p1',
    topic: 'Exam skills: 16-mark judgement essays',
    title: '16-mark judgement essays: plan, argue, judge',
    keyPoints: [
      'The 16-mark “How far do you agree…?” question (with 4 SPaG marks in Q5/Q6 on Paper 1 and Q3(d) on Paper 3) needs a sustained argument, not a list of facts.',
      'The mark scheme uses levels, not a point-per-fact tally. Top-band answers show a clear line of argument, explain causes and consequences, use precise evidence and reach a justified judgement.',
      'Plan for 2–3 minutes: write a one-line judgement, then 2–3 points agreeing and 2–3 points disagreeing, each with its best piece of evidence.',
      'Use the “because → therefore → however” chain: state the point, explain how it caused the outcome, give evidence, then weigh it against a rival factor.',
      'Paragraphs should follow: Point → Evidence → Explain → Evaluate back to the question. This is sometimes called PEEE or PEEL with a judgement at the end.',
      'Deal with the statement directly: agree with it where the evidence supports it, but argue that another factor mattered more or limited its impact.',
      'Weigh using criteria: short term vs long term, extent of change, how many people were affected, how lasting the change was, and causes vs consequences.',
      'The conclusion must answer the question in one clear judgement: “Overall, I agree/disagree to a [large/some/limited] extent because…”. Do not sit on the fence and do not introduce new evidence.',
      'Spelling, punctuation and grammar (4 marks) are awarded for accurate, well-organised writing: use clear topic sentences, connectives and correct names and dates.',
    ],
    formulas: ['Paragraph = Point + Evidence + Explain + Evaluate (link back to the question)', 'Judgement = extent (how far) + reason (because) + criteria (long term, extent, impact)'],
    examTip: 'Spend about 25 minutes on a 16-mark question. Write a plan, 3–4 developed paragraphs and a conclusion. Aim for at least two pieces of precise evidence in every paragraph.',
    keywords: ['judgement', 'extent', 'criteria', 'levels', 'sustained argument', 'PEEL', 'significance', 'counter-argument', 'conclusion', 'SPaG'],
    sheet: {
      overview: 'The examiner is not counting facts. They are checking whether you can argue a case, use evidence to back it up and reach a judgement that answers the question.',
      bigQuestion: 'How far do you agree with this statement? How far did X change Y?',
      sections: [
        {
          heading: 'Plan before you write',
          icon: 'list',
          bullets: [
            'Underline the command words, the topic and the key term in the statement (for example “main reason”, “most important”, “how far”).',
            'Write your one-sentence judgement at the top of the plan: “I agree to a large extent because…”',
            'Jot two or three points for each side, each with a precise fact: a date, a name, a statistic or a specific event.',
            'Choose the order: start with the side you agree with least, then build to your stronger argument, or start with the statement and then challenge it.',
            'Cross out anything that does not help answer the question — a paragraph about a different period or a different person earns nothing.',
          ],
        },
        {
          heading: 'Build each paragraph',
          icon: 'layers',
          bullets: [
            'Point: make a clear claim that answers the question in the first sentence.',
            'Evidence: give a precise fact with a date, name or statistic (for example “in 1915, the introduction of the Thomas splint reduced deaths from fractured femurs from about 80% to about 20%”).',
            'Explain: say how the evidence supports your point, using “because” and “therefore”.',
            'Evaluate: weigh the point — how important was it? Was it short term or long term? Did it affect many people? What limits its importance?',
            'Link: finish with a sentence that connects back to the question and the next paragraph.',
          ],
        },
        {
          heading: 'Weigh the factors like an examiner',
          icon: 'scale',
          bullets: [
            'Use at least one clear criterion to compare factors: short term vs long term, scale of impact, lasting change, or who benefited.',
            'Argue that other factors mattered: for example war, government, religion, communication, science and technology, or individual genius in Medicine.',
            'Explain interaction: one factor often made another possible (for example the printing press spread Vesalius’s work, so people could challenge Galen).',
            'Be precise about “how far”: judge whether the statement is the main reason, an important reason, or only a small part of the story.',
            'In the conclusion, give a clearly reasoned judgement and say what tipped the balance: “Overall, I disagree that X was the main reason because…”',
          ],
        },
        {
          heading: 'Common pitfalls to avoid',
          icon: 'triangle-alert',
          bullets: [
            'Narrating the story of the topic instead of arguing about the statement.',
            'Giving a list of unrelated facts with no explanation of how they support a point.',
            'Writing only one side and calling it a judgement.',
            'Sitting on the fence: “both sides are equally important, so it is hard to say.”',
            'Writing a conclusion that adds new evidence or a new argument you have not discussed.',
          ],
        },
      ],
      terms: [
        { term: 'Judgement', meaning: 'A clear, reasoned overall answer to the question.' },
        { term: 'Criteria', meaning: 'The standards you use to weigh factors, such as extent, duration or impact.' },
        { term: 'Levels of response', meaning: 'The mark scheme bands that describe the whole quality of the answer.' },
        { term: 'Sustained argument', meaning: 'A line of reasoning carried through the whole answer with supporting evidence.' },
        { term: 'Consequence', meaning: 'An outcome that results from a cause.' },
        { term: 'Counter-argument', meaning: 'The strongest point against the view you have taken.' },
      ],
      diagram: {
        kind: 'layers',
        title: 'The 16-mark answer pyramid',
        note: 'Each layer depends on the layer below it. A judgement at the top only works if it is built on evidence.',
        layers: [
          { label: 'Judgement', note: 'Answer the question; say what tipped the balance' },
          { label: 'Evaluation', note: 'Weigh each point: extent, duration, impact' },
          { label: 'Explanation', note: 'How and why the evidence supports the point' },
          { label: 'Evidence', note: 'Dates, names, statistics, events' },
          { label: 'Point', note: 'One clear claim per paragraph' },
        ],
      },
      phrases: [
        '“The most important reason was… because it led directly to…”',
        '“This mattered because… therefore…”',
        '“However, this only explains part of the change; a more significant factor was…”',
        '“Overall, I agree to a [large / some / limited] extent because…”',
      ],
      mistakes: [
        'Starting to write before making a plan and a judgement.',
        'Giving a confident judgement with no reason or criterion to justify it.',
        'Writing a conclusion that just repeats the introduction.',
        'Leaving out the “how far” — always judge the extent of the change or agreement.',
      ],
      sources: [EDEXCEL_SUPPORT, EDEXCEL_P1_EXEMPLARS, EDEXCEL_HISTORY_HUB],
    },
  },
  // ---------------------------------------------------------------------
  // Paper 2 period study timeline: Cold War
  // ---------------------------------------------------------------------
  {
    id: 'ko-hist-p2-coldwar-timeline',
    subjectId: 'history',
    paper: 'history-p2',
    topic: 'Cold War: the big picture timeline',
    title: 'The Cold War: every key crisis at a glance',
    keyPoints: [
      'The Cold War was a period of rivalry between the USA and the USSR (1941–1991). They never fought each other directly (“hot war”) but competed through alliances, propaganda, espionage, the arms race and proxy wars.',
      '1941–1945: the Grand Alliance (Britain, USA, USSR) met at Tehran (1943), Yalta (February 1945) and Potsdam (July–August 1945). Tensions grew over Poland, Germany and eastern Europe.',
      '1946–1947: Churchill’s “Iron Curtain” speech (March 1946), the Long Telegram (February 1946) and Novikov’s telegram, then the Truman Doctrine (March 1947) and Marshall Aid (June 1947). Cominform (September 1947) coordinated communist parties.',
      '1948–1949: the Berlin Blockade (June 1948–May 1949) and the Berlin Airlift; NATO was formed in April 1949. Trizonia and the new West German state (FRG, May 1949) and East Germany (GDR, October 1949) split Germany.',
      '1955–1956: the Warsaw Pact (May 1955) was the communist military response to NATO and West Germany joining NATO (1955). The Hungarian Uprising (October–November 1956) was crushed by Soviet tanks; Nagy was executed (1958).',
      '1958–1962: the Berlin ultimatum (1958), the Paris summit and U-2 crisis (1960), the Bay of Pigs invasion (April 1961), the building of the Berlin Wall (13 August 1961) and the Cuban Missile Crisis (October 1962).',
      '1968: the Prague Spring (Alexander Dubček’s reforms) was ended by the Soviet-led invasion of Czechoslovakia in August 1968; the Brezhnev Doctrine justified intervention. The “Prague Spring” showed the limits of reform inside the Warsaw Pact.',
      '1972–1979: détente — SALT 1 (1972), the Helsinki Accords (1975), SALT 2 (1979) — then the Soviet invasion of Afghanistan (December 1979) ended détente and led to the Second Cold War.',
      '1985–1991: Gorbachev’s “new thinking”, glasnost and perestroika; the INF Treaty (1987); revolutions in eastern Europe (1989); the fall of the Berlin Wall (9 November 1989); the Warsaw Pact ended (1991) and the USSR collapsed (December 1991).',
      'Causes of tension: ideological differences (capitalism vs communism), the atomic bomb (USA 1945; USSR 1949), misunderstandings at Yalta and Potsdam, Soviet control of eastern Europe and the arms race.',
    ],
    formulas: ['Cold War = no direct fighting between the USA and USSR; conflict through alliances, arms race, propaganda and proxy wars'],
    examTip: 'For a narrative account, link each event to the one before it with a connective (“As a result…”, “This led to…”) and explain how it increased or reduced tension. For “explain the importance of…”, give one short-term consequence and one long-term consequence.',
    keywords: ['Grand Alliance', 'Tehran', 'Yalta', 'Potsdam', 'Iron Curtain', 'Truman Doctrine', 'Marshall Aid', 'Cominform', 'Berlin Blockade', 'NATO', 'Warsaw Pact', 'Hungarian Uprising', 'Berlin Wall', 'Cuban Missile Crisis', 'Prague Spring', 'détente', 'SALT', 'Afghanistan', 'Gorbachev', 'glasnost', 'perestroika'],
    sheet: {
      overview: 'The Cold War can be revised as one story of growing distrust that twice came close to becoming a hot war (Berlin 1948–49 and Cuba 1962), eased during détente, and ended suddenly under Gorbachev.',
      bigQuestion: 'How did rivalry between the USA and the USSR grow, come close to war, and finally end between 1941 and 1991?',
      sections: [
        {
          heading: '1941–1949: from allies to enemies',
          icon: 'building-2',
          bullets: [
            'Tehran (1943), Yalta (February 1945) and Potsdam (July–August 1945): the Grand Alliance agreed to divide Germany and hold free elections in eastern Europe, but Stalin wanted a “buffer zone” and the USA and Britain feared Soviet expansion.',
            'Churchill’s “Iron Curtain” speech (March 1946) and the Long Telegram (February 1946) described the USSR as an expansionist threat.',
            'Truman Doctrine (March 1947): the USA promised to help countries resisting communism; Marshall Aid (June 1947) gave $13 billion to rebuild Europe and weaken communist support.',
            'Cominform (September 1947) tightened Soviet control; the Berlin Blockade (June 1948–May 1949) and Airlift forced the USSR to back down, and NATO formed in April 1949.',
          ],
        },
        {
          heading: '1950–1962: crises and the brink of war',
          icon: 'zap',
          bullets: [
            'The arms race escalated: the USSR tested its first atomic bomb in 1949 and the hydrogen bomb in 1953; both sides built huge nuclear arsenals.',
            'The Warsaw Pact (1955) was created after West Germany joined NATO. The Hungarian Uprising (1956) was crushed by Soviet tanks, showing the USSR would not allow its satellite states to leave.',
            'The Berlin Wall (13 August 1961) stopped East Germans escaping to the West and became a symbol of the divided world.',
            'The Cuban Missile Crisis (October 1962) was the closest the world came to nuclear war: US discovery of Soviet missiles in Cuba, the naval “quarantine”, and a deal in which the USSR removed its missiles in return for a US pledge not to invade Cuba and a secret removal of US missiles from Turkey.',
          ],
        },
        {
          heading: '1968–1979: reform, détente and new conflict',
          icon: 'repeat',
          bullets: [
            'Prague Spring (1968): Dubček introduced “socialism with a human face” (freer press, more political parties). The USSR and Warsaw Pact allies invaded in August 1968 and the Brezhnev Doctrine claimed the right to intervene.',
            'Détente (1970s): SALT 1 (1972) limited some nuclear weapons; the Helsinki Accords (1975) recognised borders and agreed human rights; SALT 2 (1979) was signed but never ratified.',
            'The Soviet invasion of Afghanistan (December 1979) ended détente and began the “Second Cold War”; the USA boycotted the 1980 Moscow Olympics and funded the mujahideen.',
          ],
        },
        {
          heading: '1985–1991: the end of the Cold War',
          icon: 'check-check',
          bullets: [
            'Gorbachev (leader from 1985) introduced “new thinking”, glasnost (openness) and perestroika (economic reform) to modernise the USSR.',
            'The INF Treaty (1987) removed an entire class of nuclear missiles; Soviet troops withdrew from Afghanistan (1989).',
            'Revolutions swept eastern Europe in 1989; the Berlin Wall fell on 9 November 1989; Germany was reunified in October 1990.',
            'The Warsaw Pact ended in 1991 and the USSR broke up in December 1991. The Cold War was over.',
          ],
        },
      ],
      terms: [
        { term: 'Iron Curtain', meaning: 'Churchill’s phrase for the dividing line between communist eastern Europe and the capitalist West.' },
        { term: 'Truman Doctrine', meaning: 'US policy (1947) of “containing” communism by supporting countries that resisted it.' },
        { term: 'Marshall Aid', meaning: 'US economic aid (from 1947) to rebuild Europe and reduce communist influence.' },
        { term: 'Cominform', meaning: 'The Soviet organisation (1947) that coordinated communist parties across Europe.' },
        { term: 'Berlin Blockade', meaning: 'Stalin’s 1948–49 attempt to cut off West Berlin; defeated by the Berlin Airlift.' },
        { term: 'NATO', meaning: 'North Atlantic Treaty Organisation (1949): the Western military alliance led by the USA.' },
        { term: 'Warsaw Pact', meaning: 'The communist military alliance (1955) led by the USSR.' },
        { term: 'Détente', meaning: 'A period of reduced tension between the superpowers in the 1970s.' },
        { term: 'Glasnost', meaning: 'Gorbachev’s policy of openness and freedom of speech in the USSR.' },
        { term: 'Perestroika', meaning: 'Gorbachev’s policy of restructuring the Soviet economy.' },
      ],
      diagram: {
        kind: 'timeline',
        title: 'The Cold War in ten dates',
        note: 'Learn these as anchors, then add detail around each one.',
        events: [
          { when: '1945', what: 'Yalta and Potsdam conferences' },
          { when: '1947', what: 'Truman Doctrine and Marshall Aid' },
          { when: '1948–49', what: 'Berlin Blockade and Airlift; NATO' },
          { when: '1955', what: 'Warsaw Pact' },
          { when: '1956', what: 'Hungarian Uprising crushed' },
          { when: '1961', what: 'Berlin Wall built' },
          { when: '1962', what: 'Cuban Missile Crisis' },
          { when: '1968', what: 'Prague Spring crushed' },
          { when: '1972–79', what: 'Détente: SALT 1, Helsinki, SALT 2' },
          { when: '1979', what: 'Soviet invasion of Afghanistan' },
          { when: '1989', what: 'Berlin Wall falls' },
          { when: '1991', what: 'USSR collapses' },
        ],
      },
      phrases: [
        '“This increased tension because… As a result, the other superpower responded by…”',
        '“The importance of [event] was that in the short term… and in the long term…”',
        '“This was a turning point because… whereas before…”',
        '“The USA/USSR was most responsible for the crisis because…”',
      ],
      mistakes: [
        'Retelling events without explaining how one event led to the next.',
        'Confusing NATO (1949) and the Warsaw Pact (1955), or the Marshall Plan (economic aid) with the Truman Doctrine (military and economic support).',
        'Calling the Cold War a “hot war” — the USA and USSR never fought each other directly.',
        'Mixing up the Berlin Blockade (1948–49) with the building of the Berlin Wall (1961).',
      ],
      sources: [
        {
          label: 'BBC Bitesize — Superpower relations and the Cold War overview',
          url: 'https://www.bbc.co.uk/bitesize/guides/z8fwhv4/revision/1',
          note: 'Topic-by-topic revision guides with quick quizzes.',
        },
        EDEXCEL_P2_EXEMPLARS,
        EDEXCEL_SUPPORT,
      ],
    },
  },
  // ---------------------------------------------------------------------
  // Paper 1 thematic study: Medicine through time big picture
  // ---------------------------------------------------------------------
  {
    id: 'ko-hist-p1-medicine-timeline',
    subjectId: 'history',
    paper: 'history-p1',
    topic: 'Medicine through time: the big picture',
    title: 'Medicine through time: 1250 to today at a glance',
    keyPoints: [
      'c1250–c1500 (Medieval): illness was explained by the Four Humours, miasma and God’s punishment. Galen and Hippocrates were accepted because the Church approved them. Treatments were bloodletting, purging, herbal remedies and prayer; hospitals were run by the Church.',
      'The Black Death (1348–49) killed about one third to one half of Europe’s population. Most people blamed God, miasma or the planets, but quarantine (40 days) and street cleaning began to limit the spread.',
      'c1500–c1700 (Renaissance): observation and experiment challenged Galen. Vesalius (1543) corrected anatomy, Paré (1545) used ligatures and ointment instead of cauterising, Harvey (1628) proved blood circulates, and the Royal Society (1660) shared new ideas. Treatment and beliefs changed slowly because there was no germ theory.',
      'c1700–c1900 (Industrial): Jenner’s vaccination against smallpox (1796); Simpson’s chloroform (1847); Snow’s Broad Street pump investigation (1854); Nightingale’s nursing reforms (1854–56); Pasteur’s germ theory (1861); Lister’s antiseptics (1865–70s); Koch’s work on specific bacteria (1870s–80s); public health Acts (1848, 1875) and Bazalgette’s sewers after the Great Stink (1858).',
      'c1900–present (Modern): magic bullets (Ehrlich’s Salvarsan, 1909), penicillin (Fleming 1928; Florey and Chain 1939–41; mass-produced by the USA in the 1940s), the NHS (1948), DNA (1953), CT and MRI scans, keyhole surgery, chemotherapy and radiotherapy.',
      'Mystery of the cause of disease: supernatural and miasma beliefs lasted longest; the scientific breakthrough was germ theory, which finally showed that microbes cause disease.',
      'Key individuals: Hippocrates and Galen (ancient ideas), Vesalius (anatomy), Paré (surgery), Harvey (circulation), Jenner (vaccination), Snow (epidemiology), Nightingale (nursing), Pasteur and Koch (germ theory), Lister (antiseptics), Ehrlich (magic bullets), Fleming, Florey and Chain (penicillin).',
      'Factors behind progress: war, government, religion, communication (printing), science and technology, and individual genius. War and government mattered most in the modern period; religion held back progress in the medieval period.',
      'Big pattern: change was slow until the 19th century, then accelerated quickly. There was continuity as well as change: many people still used folk remedies and believed in miasma for centuries.',
      'Health inequalities remain today: life expectancy and access to treatment still differ by income and region, even in a country with the NHS.',
    ],
    formulas: ['Medieval → Renaissance → Industrial → Modern: ideas about cause move from supernatural and humours → observation and anatomy → germ theory → scientific medicine', 'Progress = cause (ideas) + treatment + prevention + who provides care'],
    examTip: 'For “how far did medicine change?” essays, use the four periods as your structure and judge by criteria: speed, extent, who benefited and how long the change lasted. Name at least one dated individual or event in every period.',
    keywords: ['Four Humours', 'miasma', 'Galen', 'Vesalius', 'Paré', 'Harvey', 'Jenner', 'Snow', 'Nightingale', 'Pasteur', 'Koch', 'Lister', 'Fleming', 'Florey', 'Chain', 'NHS', 'germ theory', 'vaccination', 'penicillin'],
    sheet: {
      overview: 'A 750-year journey from Four Humours and prayer to germ theory, antibiotics and the NHS. The story is not just “progress”: for most of the period, change was slow and beliefs stayed the same.',
      bigQuestion: 'How and why did ideas about the cause, treatment and prevention of disease change from c1250 to the present day?',
      sections: [
        {
          heading: 'c1250–c1500: Medieval medicine',
          icon: 'scroll',
          bullets: [
            'Four Humours (blood, phlegm, yellow bile, black bile) had to be balanced; treatments included bloodletting, purging, vomiting and herbal remedies.',
            'Miasma (bad air) and God’s punishment were common explanations; people prayed, went on pilgrimage and fasted.',
            'Galen and Hippocrates dominated training because the Church approved their work; dissection was discouraged.',
            'Practitioners: physicians (university-trained), apothecaries (herbal remedies), barber-surgeons (bleeding, tooth pulling, simple surgery) and wise women.',
            'Black Death (1348–49): belief in God’s punishment and miasma stayed, but quarantine (40 days), street cleaning and burning infected items began to work.',
          ],
        },
        {
          heading: 'c1500–c1700: Renaissance breakthroughs',
          icon: 'eye',
          bullets: [
            'Vesalius (1543) dissected human bodies and corrected Galen’s mistakes; his accurate book spread because of the printing press.',
            'Paré (1510–1590) used a soothing ointment instead of cauterising and silk ligatures instead of burning arteries; he designed artificial limbs.',
            'Harvey (1628) proved that blood circulates around the body; the Royal Society (1660) encouraged sharing experiments.',
            'Sydenham (1676) stressed careful observation of symptoms. New medicines came from the New World, such as quinine for malaria.',
            'The Great Plague (1665): local government orders sealed infected houses for 40 days and stopped the outbreak, but treatments were still based on miasma and the humours.',
          ],
        },
        {
          heading: 'c1700–c1900: germ theory and surgery',
          icon: 'zap',
          bullets: [
            'Jenner (1796) tested cowpox as protection against smallpox and created the first vaccination; smallpox vaccination became compulsory for children in 1853.',
            'Anaesthetics (nitrous oxide 1844, ether 1846, chloroform 1847) removed pain; Lister’s carbolic acid (1865–70s) reduced infection in surgery.',
            'Pasteur (1861) proved that germs in the air cause disease and decay; Koch (1870s–80s) identified the specific bacteria for anthrax, tuberculosis and cholera.',
            'Florence Nightingale improved hygiene in the Crimean War (1854–56); John Snow’s map of cholera deaths traced the 1854 outbreak to the Broad Street pump.',
            'Public health: Chadwick’s report (1842), the Public Health Acts (1848, 1875) and Bazalgette’s sewers after the Great Stink (1858) tackled dirty water and overcrowding.',
          ],
        },
        {
          heading: 'c1900–today: modern medicine',
          icon: 'heart',
          bullets: [
            'Magic bullets: Ehrlich’s Salvarsan for syphilis (1909) was the first chemical drug to target a specific germ; Domagk’s Prontosil followed in the 1930s.',
            'Penicillin: Fleming noticed mould killing bacteria (1928); Florey and Chain developed it into a usable drug and the USA mass-produced it by the 1940s.',
            'The NHS began in 1948 (Aneurin Bevan), giving free healthcare at the point of use. Vaccination and screening programmes followed.',
            'Technology and science: DNA structure (1953), CT and MRI scans, keyhole surgery, chemotherapy, radiotherapy and genetic testing.',
            'War sped up progress: blood banks, plastic surgery, prosthetics and mass-produced antibiotics. Smoking and lung cancer were linked by Doll and Hill (1950).',
          ],
        },
        {
          heading: 'The big pattern: change and continuity',
          icon: 'chart-column',
          bullets: [
            'Medieval: 300 years of very little change in ideas about causes, because the Church controlled teaching and there was no way to test ideas.',
            'Renaissance: anatomy and surgery improved, but treatments stayed much the same until germ theory.',
            'Industrial: the fastest change in the whole period — germ theory, anaesthetics, antiseptics, vaccination and public health.',
            'Modern: scientific medicine, mass production and government provision (the NHS). Inequalities in health still remain.',
            'Weighing factors: war, government, religion, communication, science and technology, and individual genius all drove progress at different times.',
          ],
        },
      ],
      terms: [
        { term: 'Four Humours', meaning: 'The belief that illness came from an imbalance of blood, phlegm, yellow bile and black bile.' },
        { term: 'Miasma', meaning: 'The belief that bad-smelling air caused disease.' },
        { term: 'Continuity', meaning: 'Ideas, treatments or practices that stay the same over time.' },
        { term: 'Germ theory', meaning: 'The scientific theory that microscopic germs cause disease (Pasteur, 1861).' },
        { term: 'Vaccination', meaning: 'Giving a harmless form of a disease to make the body immune (Jenner, 1796).' },
        { term: 'Antiseptic', meaning: 'A substance that kills germs on wounds and surgical instruments (Lister’s carbolic acid).' },
        { term: 'Magic bullet', meaning: 'A chemical drug that attacks one specific germ (Ehrlich’s Salvarsan).' },
        { term: 'Public health', meaning: 'Government action to protect the health of the whole population, such as clean water and sewers.' },
      ],
      diagram: {
        kind: 'timeline',
        title: 'Medicine through time: turning points',
        note: 'The pace of change is slow at first, then very fast after 1850.',
        events: [
          { when: 'c1250–1500', what: 'Four Humours, Galen, miasma, Church hospitals' },
          { when: '1348–49', what: 'Black Death; quarantine used in towns' },
          { when: '1543', what: 'Vesalius corrects Galen’s anatomy' },
          { when: '1628', what: 'Harvey proves blood circulates' },
          { when: '1665', what: 'Great Plague; government quarantine orders' },
          { when: '1796', what: 'Jenner develops vaccination' },
          { when: '1847', what: 'Simpson uses chloroform' },
          { when: '1854', what: 'Snow finds the Broad Street pump; Nightingale in the Crimea' },
          { when: '1861', what: 'Pasteur’s germ theory' },
          { when: '1865–70s', what: 'Lister’s antiseptic surgery' },
          { when: '1875', what: 'Public Health Act' },
          { when: '1928', what: 'Fleming discovers penicillin' },
          { when: '1948', what: 'NHS founded' },
          { when: '1953', what: 'Structure of DNA discovered' },
        ],
      },
      phrases: [
        '“In the medieval period, change was limited because…”',
        '“The most significant turning point was… because it changed ideas about… for the long term.”',
        '“There was continuity as well as change: … continued until…”',
        '“War mattered most in the modern period because it led to…”',
      ],
      mistakes: [
        'Thinking everyone in the medieval period was stupid — they had logical reasons for their beliefs given what they knew.',
        'Saying “medicine changed a lot in the Renaissance” without giving examples of what did NOT change (treatments, belief in the humours).',
        'Confusing Jenner (vaccination, 1796) with Pasteur (germ theory, 1861) or Lister (antiseptics, 1865).',
        'Writing a list of individuals without linking each one to cause, treatment or prevention.',
      ],
      sources: [
        {
          label: 'BBC Bitesize — Medicine in Britain overview (Edexcel)',
          url: 'https://www.bbc.co.uk/bitesize/guides/zx3jwnb/revision/1',
          note: 'Change and continuity across time, with guides for each period.',
        },
        EDEXCEL_P1_EXEMPLARS,
        EDEXCEL_SUPPORT,
      ],
    },
  },
  // ---------------------------------------------------------------------
  // Paper 2 British depth study timeline: Henry VIII
  // ---------------------------------------------------------------------
  {
    id: 'ko-hist-p2-henry-timeline',
    subjectId: 'history',
    paper: 'history-p2',
    topic: 'Henry VIII: key people, places and dates',
    title: 'Henry VIII and his ministers: the whole story at a glance',
    keyPoints: [
      'Henry VIII became king in 1509. He was a young Renaissance prince who wanted glory through war in France, and a male heir to protect the Tudor dynasty.',
      'Thomas Wolsey (Lord Chancellor 1515–1529) ran the government and the Church. He improved the legal system (the Court of Star Chamber), raised taxation for war (the Amicable Grant of 1525 caused unrest) and failed to get Henry an annulment of his marriage.',
      'The annulment crisis: Catherine of Aragon had not produced a surviving male heir, and Henry wanted to marry Anne Boleyn. Pope Clement VII refused to annul the marriage because he was under the control of Charles V (Catherine’s nephew). Wolsey failed and fell from power in 1529 (he died in 1530).',
      'Thomas Cromwell became Henry’s chief minister (1532–1540). He organised the break with Rome: the Act in Restraint of Appeals (1533), the Act of Supremacy (1534, making Henry Supreme Head of the Church of England) and the Act of Succession (1534).',
      'The Dissolution of the Monasteries (1536–1540): commissioners surveyed monasteries, smaller houses were closed first (1536) and larger ones followed; their lands and wealth went to the Crown. The money was spent on war and buildings, not all on education.',
      'Opposition: the Pilgrimage of Grace (1536–37), a rebellion in the north led by Robert Aske, opposed the closure of monasteries and the loss of Catholic traditions; it was crushed. Henry executed Aske and other leaders.',
      'Henry’s marriages: Catherine of Aragon (annulled 1533), Anne Boleyn (executed 1536), Jane Seymour (died 1537 after having Edward VI), Anne of Cleves (annulled 1540), Catherine Howard (executed 1542) and Catherine Parr (survived Henry, who died in 1547).',
      'Foreign policy: war with France (1512–14, 1522–25, 1544–46) and Scotland (1542–46) cost huge sums. The Battle of the Spurs (1513) and the capture of Tournai gave Henry little lasting gain; the Field of Cloth of Gold (1520) was a spectacular summit with Francis I but no real alliance.',
      'Religion after 1534: the Ten Articles (1536) and the Bishop’s Book (1537) moved the Church in a Protestant direction, but the Act of Six Articles (1539) restored Catholic beliefs. Henry kept Catholic doctrine while rejecting the Pope’s authority.',
      'Key people: Wolsey, Cromwell, Catherine of Aragon, Anne Boleyn, Jane Seymour, Anne of Cleves, Catherine Howard, Catherine Parr, Charles V, Pope Clement VII, Martin Luther, William Tyndale, Robert Aske and Archbishop Cranmer.',
    ],
    formulas: ['Henry VIII = war in France + the “King’s Great Matter” (annulment) + break with Rome + dissolution of the monasteries'],
    examTip: 'For “explain why Henry broke with Rome”, link the causes: the annulment, Anne Boleyn, Henry’s desire for power and money, and the influence of Cromwell and Protestant ideas. Explain how they connected, not just list them.',
    keywords: ['Wolsey', 'Cromwell', 'annulment', 'Catherine of Aragon', 'Anne Boleyn', 'Charles V', 'Pope Clement VII', 'Act of Supremacy', 'Dissolution of the Monasteries', 'Pilgrimage of Grace', 'Robert Aske', 'Field of Cloth of Gold', 'Six Articles', 'Jane Seymour', 'Anne of Cleves'],
    sheet: {
      overview: 'One marriage crisis turned into a revolution in Church and state: Henry broke from Rome, closed the monasteries, and spent the money on war and display.',
      bigQuestion: 'Why and how did Henry VIII break with Rome, and how far did England change between 1509 and 1547?',
      sections: [
        {
          heading: '1509–1529: the young king and Wolsey',
          icon: 'users',
          bullets: [
            'Henry VIII became king in 1509; he wanted military glory in France and a male heir.',
            'Thomas Wolsey was Lord Chancellor (1515–1529) and a cardinal. He improved justice through the Court of Star Chamber, which gave poor people a fairer hearing.',
            'Wolsey raised money for war: the Amicable Grant (1525) provoked resistance and had to be abandoned.',
            'Foreign policy: war with France (1512–14), the Battle of the Spurs (1513), the Field of Cloth of Gold (1520) — expensive, with little lasting gain.',
            'Wolsey failed to secure the annulment of Henry’s marriage to Catherine of Aragon. Pope Clement VII was controlled by Charles V, Catherine’s nephew, and refused. Wolsey fell in 1529 and died in 1530.',
          ],
        },
        {
          heading: '1529–1534: Cromwell and the break with Rome',
          icon: 'scroll',
          bullets: [
            'Thomas Cromwell became Henry’s chief minister in 1532. He was an efficient administrator and a reformer who wanted to weaken the Pope’s power in England.',
            'Act in Restraint of Appeals (1533): no appeals to Rome; this allowed Cranmer to annul Henry’s marriage to Catherine and Henry married Anne Boleyn (1533).',
            'Act of Supremacy (1534): Henry became “Supreme Head of the Church of England”; the Act of Succession settled the crown on Anne’s children.',
            'The Treason Act (1534) made denying the royal supremacy a crime; Thomas More and Bishop Fisher were executed for refusing to accept it.',
            'Cromwell’s reforms of government: the Court of Augmentations handled monastery money; the Privy Council and the role of Secretary became more important.',
          ],
        },
        {
          heading: '1536–1540: the monasteries and opposition',
          icon: 'landmark',
          bullets: [
            'Dissolution of the Monasteries: commissioners (such as Thomas Leyton and Richard Layton) surveyed monasteries in 1535; smaller houses (value under £200 a year) were closed in 1536 and the larger ones followed by 1540.',
            'Monastery lands and valuables went to the Crown; much was sold to nobles and gentry, which won Henry loyal supporters.',
            'The Pilgrimage of Grace (1536–37) was a northern rebellion of up to 30,000 people led by Robert Aske. It opposed the closure of monasteries and the loss of Catholic traditions. Henry promised to listen, then crushed it and executed Aske.',
            'The Ten Articles (1536) and Bishop’s Book (1537) moved towards Protestant ideas, but the Act of Six Articles (1539) restored Catholic beliefs such as transubstantiation.',
            'Anne Boleyn was accused of adultery and executed in 1536; Henry married Jane Seymour, who gave birth to Edward VI in 1537 and died soon after.',
          ],
        },
        {
          heading: '1540–1547: the last years',
          icon: 'clock',
          bullets: [
            'Cromwell arranged Henry’s marriage to Anne of Cleves (1540) to build an alliance with German Protestant princes; Henry disliked her, the marriage was annulled and Cromwell was executed in July 1540.',
            'Catherine Howard became Henry’s fifth wife and was executed for adultery in 1542; Catherine Parr became his sixth wife and outlived him.',
            'War with Scotland (1542–46) and France (1544–46) cost a huge amount; Henry captured Boulogne but the wars bankrupted the Crown.',
            'Henry died in January 1547. His son Edward VI became king at the age of nine.',
          ],
        },
      ],
      terms: [
        { term: 'Annulment', meaning: 'A declaration that a marriage was never valid; Henry wanted this to marry Anne Boleyn.' },
        { term: 'Act of Supremacy', meaning: 'The 1534 law making the king Supreme Head of the Church of England.' },
        { term: 'Dissolution of the Monasteries', meaning: 'The closing of religious houses between 1536 and 1540 and the seizure of their wealth.' },
        { term: 'Pilgrimage of Grace', meaning: 'The 1536–37 rebellion in the north against the closure of monasteries and religious change.' },
        { term: 'Six Articles', meaning: 'The 1539 law that restored Catholic beliefs and practices in the Church of England.' },
        { term: 'Amicable Grant', meaning: 'Wolsey’s 1525 forced tax to pay for war with France; it failed.' },
        { term: 'Tudor', meaning: 'The royal family (1485–1603) to which Henry VIII belonged.' },
      ],
      diagram: {
        kind: 'timeline',
        title: 'Henry VIII: the key dates',
        note: 'Use these dates as anchors for “explain why” and “describe two features” answers.',
        events: [
          { when: '1509', what: 'Henry VIII becomes king' },
          { when: '1515', what: 'Wolsey becomes Lord Chancellor' },
          { when: '1520', what: 'Field of Cloth of Gold' },
          { when: '1529', what: 'Wolsey falls from power' },
          { when: '1533', what: 'Act in Restraint of Appeals; Henry marries Anne Boleyn' },
          { when: '1534', what: 'Act of Supremacy; Act of Succession' },
          { when: '1536', what: 'Anne Boleyn executed; monasteries closed; Pilgrimage of Grace' },
          { when: '1537', what: 'Edward VI born; Pilgrimage of Grace crushed' },
          { when: '1539', what: 'Act of Six Articles' },
          { when: '1540', what: 'Cromwell executed; Anne of Cleves marriage annulled' },
          { when: '1547', what: 'Henry VIII dies; Edward VI becomes king' },
        ],
      },
      phrases: [
        '“Henry broke with Rome because… and this was made possible by…”',
        '“The most important minister was… because he…”',
        '“The dissolution of the monasteries changed England because…”',
        '“The Pilgrimage of Grace was a serious threat because…”',
      ],
      mistakes: [
        'Confusing Wolsey and Cromwell: Wolsey worked for Henry until 1529; Cromwell led the break with Rome from 1532 to 1540.',
        'Saying Henry became a Protestant — the Act of Six Articles (1539) kept Catholic beliefs, and Henry stayed Catholic in doctrine.',
        'Mixing up Anne Boleyn (executed 1536) and Anne of Cleves (marriage annulled 1540).',
        'Forgetting the Pilgrimage of Grace was caused by the closure of monasteries and religious change, not only by taxes.',
      ],
      sources: [
        {
          label: 'Pearson Edexcel Henry VIII revision guide sample',
          url: 'https://www.pearsonschoolsandfecolleges.co.uk/asset-library/pdf/Secondary/history/edexcel-gcse-history/samples/revise-edexcel-gcse-history-henry-viii-revison-guide-and-workbook.pdf',
          note: 'Specification-matched revision guide content for Henry VIII and his ministers, 1509–1540.',
        },
        EDEXCEL_P2_EXEMPLARS,
        EDEXCEL_SUPPORT,
      ],
    },
  },
  // ---------------------------------------------------------------------
  // Paper 2 period study exam skills: narrative accounts and importance
  // ---------------------------------------------------------------------
  {
    id: 'ko-hist-p2-narrative-importance',
    subjectId: 'history',
    paper: 'history-p2',
    topic: 'Exam skills: narrative accounts and importance',
    title: 'Narrative accounts and “explain the importance”: Paper 2 skills',
    keyPoints: [
      'Paper 2 Booklet P (period study, 32 marks) now starts with Q1(a) and Q1(b): “Explain one consequence of…” (4 marks each). Give one clear consequence, then develop it with specific knowledge and a link (“as a result…”, “this led to…”).',
      'Q2 is a narrative account (8 marks): “Write a narrative account analysing the key events of…” You may use the two stimulus points, but you must also use your own information. A narrative account is a connected story of causes and consequences in chronological order, not a list of facts and not an essay with a conclusion.',
      'Narrative account structure: an opening sentence naming the first event and its cause; then 3–4 stages linked with connectives (“as a result”, “this led to”, “following this”, “in response”); finish with the outcome. Aim for three well-developed stages rather than five thin ones.',
      'Q3 asks you to “Explain two of the following: the importance of… for…” — two parts from a choice of three, 8 marks each (16 marks in total). “Importance” means the difference the event, person or development made: short-term and long-term consequences, for the topic and for later events.',
      'For “explain the importance”, pick two prompts you know best and write about 3–4 developed points for each: what happened, why it mattered at the time, what changed afterwards, and a mini-judgement on how important it was compared with other factors.',
      'Use precise knowledge as evidence: dates, names, statistics and specific events (for example the Berlin Blockade 1948–49, the airlift delivering about 4,700 tonnes of supplies a day at its peak, NATO formed in April 1949).',
      'Make the link explicit in every paragraph: “This was important because it led to…”, “The significance of this was that…”, “Without this, … would not have happened.”',
      'Keep to the mark tariff: about 8 minutes for each 4-mark consequence question, about 12–15 minutes for the narrative account and about 15 minutes for each importance question in Q3.',
    ],
    formulas: [
      'Paper 2 Booklet P: Q1(a) + Q1(b) = 8 marks · Q2 narrative = 8 marks · Q3 two importance parts = 16 marks',
      'Narrative account recipe: stage 1 cause → stage 2 development → stage 3 turning point → outcome',
      'Importance recipe: what happened → short-term effect → long-term effect → judgement',
    ],
    examTip: 'In the narrative account, start with the trigger event and make every sentence push the story forward. Never write “The first reason is… The second reason is…” — that is an essay, not a narrative. In the importance question, answer only two parts, label them clearly and keep linking back to the word “importance”.',
    keywords: ['consequence', 'narrative account', 'causation', 'importance', 'significance', 'stimulus points', 'short-term', 'long-term', 'Berlin Blockade', 'Berlin Airlift', 'NATO', 'Warsaw Pact', 'Cuban Missile Crisis', 'Prague Spring'],
    sheet: {
      overview: 'Paper 2’s period study rewards students who can turn events into a cause-and-effect story and explain why a moment mattered beyond the day it happened.',
      bigQuestion: 'How do I write a narrative account and an “explain the importance” answer that reach the top level?',
      sections: [
        {
          heading: 'Explain one consequence (Q1a and Q1b, 4 marks each)',
          icon: 'link-2',
          bullets: [
            'Give one clear consequence in your first sentence, then support it with specific knowledge.',
            'Develop it in a chain: “Because…, this meant that…, and as a result…”',
            'Use the language of consequence: “as a result”, “this led to”, “consequently”, “this meant that”.',
            'One well-developed consequence scores more than two vague ones — depth beats breadth here.',
          ],
        },
        {
          heading: 'Narrative account (Q2, 8 marks)',
          icon: 'workflow',
          bullets: [
            'Open with the first event and its cause: “The Berlin Blockade began in June 1948 when Stalin cut off road, rail and canal links to West Berlin.”',
            'Build 3–4 stages in chronological order: blockade → airlift → Stalin ends the blockade (May 1949) → results (NATO, two German states).',
            'Link stages with consequence connectives, not with “firstly, secondly”.',
            'End with the outcome and why it mattered — one sentence is enough.',
            'Use both stimulus points only as prompts; add your own precise knowledge (dates, numbers, names).',
          ],
        },
        {
          heading: 'Explain the importance (Q3, two parts, 8 marks each)',
          icon: 'target',
          bullets: [
            'Importance = the difference it made: at the time, in the short term and in the long term.',
            'For each prompt, write 3–4 paragraphs: what happened; why it mattered at the time; what changed afterwards.',
            'Compare significance with other events: “More important than the Truman Doctrine because…”',
            'Finish with a mini-judgement: “Overall, the Berlin Blockade was important because it turned the Cold War into a divided world.”',
            'Answer two prompts only, and make it obvious which two you have chosen.',
          ],
        },
        {
          heading: 'Worked example: Berlin Blockade and Airlift, 1948–49',
          icon: 'file-text',
          bullets: [
            'Narrative: Trizonia created and new currency (June 1948) → Stalin blockades Berlin → Allies airlift supplies for 11 months → Stalin ends blockade (May 1949) → NATO (April 1949) and the two German states.',
            'Importance (short term): West Berlin survived, and the West showed it would not back down.',
            'Importance (long term): Europe was divided by the Iron Curtain; NATO and the Warsaw Pact (1955) fixed two armed camps.',
            'Precise evidence: about 2.3 million tonnes of supplies flown in; at one point a plane landed every minute.',
          ],
        },
      ],
      terms: [
        { term: 'Narrative account', meaning: 'A connected, chronological account that explains how events developed and why, using causes and consequences.' },
        { term: 'Consequence', meaning: 'An outcome or result of an event or development.' },
        { term: 'Significance', meaning: 'The importance or meaning of an event — what difference it made.' },
        { term: 'Stimulus points', meaning: 'Suggested events printed in the question to help you start; you must also use your own information.' },
        { term: 'Short-term impact', meaning: 'What changed immediately or within a few years.' },
        { term: 'Long-term impact', meaning: 'What changed over decades or for later events.' },
        { term: 'Second-order concept', meaning: 'Historical thinking such as cause, consequence, change, continuity, similarity and significance.' },
      ],
      diagram: {
        kind: 'flow',
        title: 'The Berlin Blockade: a narrative chain you can reuse',
        note: 'Each step is linked to the next by causes and consequences.',
        steps: [
          { label: 'Jan–Jun 1948', note: 'Western zones merge (Trizonia); new currency (Deutschmark) introduced.' },
          { label: '24 June 1948', note: 'Stalin blockades all land routes into West Berlin.' },
          { label: 'Jun 1948–May 1949', note: 'Allies airlift food, coal and supplies; about 2.3 million tonnes.' },
          { label: 'May 1949', note: 'Stalin lifts the blockade; West Berlin survives.' },
          { label: 'April 1949 / Oct 1949', note: 'NATO formed; Germany splits into FRG and GDR.' },
        ],
      },
      phrases: [
        '“This led to…, which in turn meant that…”',
        '“The importance of … was that it changed … for the next … years.”',
        '“As a result of…, relations between the USA and USSR became…”',
        '“This was significant because it was the first time that…”',
      ],
      mistakes: [
        'Writing the narrative account as a list of separate reasons (“Firstly… Secondly…”) instead of a chronological, linked story.',
        'Using the stimulus points as the whole answer and adding no precise knowledge of your own.',
        'Describing what happened without explaining the importance in the Q3 answers.',
        'Running out of time by writing too much on one Q3 prompt and not finishing the second.',
      ],
      sources: [EDEXCEL_P2_EXEMPLARS, EDEXCEL_SUPPORT, EDEXCEL_HISTORY_HUB],
    },
  },
  // ---------------------------------------------------------------------
  // Paper 3 big picture: Weimar and Nazi Germany dates and people
  // ---------------------------------------------------------------------
  {
    id: 'ko-hist-p3-weimar-timeline',
    subjectId: 'history',
    paper: 'history-p3',
    topic: 'Weimar and Nazi Germany: key dates and people',
    title: 'Weimar and Nazi Germany: key dates and people at a glance',
    keyPoints: [
      '1918: the German Revolution. Sailors at Kiel mutiny (Oct–Nov), Kaiser Wilhelm II abdicates on 9 November, Philipp Scheidemann proclaims the Republic on the same day, and the Armistice is signed on 11 November. The “November Criminals” and “stab in the back” myth begin here.',
      '1919: the Weimar Republic is born. The Spartacist uprising (January) is crushed by the Freikorps, with Rosa Luxemburg and Karl Liebknecht killed; the Treaty of Versailles is signed on 28 June (land, army limited to 100,000, no air force, £6.6 billion reparations, War Guilt clause 231); the Weimar Constitution is signed on 11 August. Ebert becomes the first President.',
      '1920–1923: crises. The Kapp Putsch (March 1920) shows the army will not defend the Republic from the right; Erzberger (1921) and Rathenau (1922) are assassinated; France and Belgium occupy the Ruhr (January 1923); hyperinflation peaks in November 1923 (a loaf of bread cost billions of marks); the Munich Putsch fails on 8–9 November 1923.',
      '1923–1929: the Stresemann era (“Golden Years”). Stresemann becomes Chancellor in August 1923 and introduces the Rentenmark; the Dawes Plan (1924) and Young Plan (1929) restructure reparations; the Locarno Pact (1925) and Kellogg–Briand Pact (1928) restore Germany’s standing; Hindenburg is elected President (1925); Germany joins the League of Nations (1926). Culture flourishes and women gain the vote (1918).',
      '1929–1932: the Great Depression. The Wall Street Crash (October 1929) ends US loans; unemployment rises to about 6 million by early 1932; Brüning rules by Article 48; the Nazis win 107 seats (September 1930), 230 seats (July 1932, the largest party) and lose some ground in November 1932 (196 seats).',
      '1933: Hitler becomes Chancellor on 30 January. The Reichstag Fire (27 February) and the Fire Decree (28 February) suspend civil liberties; the Enabling Act (23 March) lets Hitler make laws without the Reichstag; trade unions are banned (2 May); the one-party state is declared on 14 July.',
      '1934–1939: the Nazi state and the road to war. Night of the Long Knives (30 June 1934) removes the SA leadership; Hindenburg dies (2 August 1934) and Hitler becomes Führer; the Saar votes to return (1935); Nuremberg Laws (September 1935); Rhineland remilitarised (March 1936); Berlin Olympics (August 1936); Anschluss (March 1938); Munich Agreement (September 1938); Kristallnacht (9–10 November 1938); invasion of Poland (1 September 1939) begins World War Two.',
      'Key people: Ebert (SPD President), Scheidemann (proclaimed the Republic), Luxemburg and Liebknecht (Spartacists), Kapp (right-wing Putsch), Erzberger and Rathenau (assassinated politicians), Stresemann (Chancellor 1923 and Foreign Minister 1923–29), Brüning (Chancellor 1930–32), von Papen and von Schleicher (short-lived Chancellors 1932–33), Hindenburg (President 1925–34), Hitler, Goebbels (propaganda), Göring (Luftwaffe, Gestapo, Four Year Plan), Himmler (SS), Röhm (SA, killed 1934).',
    ],
    formulas: [
      '1918–1923: crisis and survival → 1924–1929: stability → 1929–1933: collapse → 1933–1934: dictatorship → 1934–1939: control and war',
      'Key laws: Article 48 (emergency rule) · Enabling Act (passed 23 March 1933) · Nuremberg Laws (15 September 1935)',
      'Treaty of Versailles: signed 28 June 1919, War Guilt clause 231, reparations fixed at £6.6 billion in 1921',
    ],
    examTip: 'Learn the dates as a timeline with cause and consequence attached: do not just memorise 1919, 1923, 1929, 1933 — know what each turning point caused. In Paper 3 questions, link every fact to a judgement about how far something changed or how far you agree.',
    keywords: ['November Criminals', 'Treaty of Versailles', 'War Guilt clause', 'Weimar Constitution', 'Article 48', 'Spartacist uprising', 'Kapp Putsch', 'hyperinflation', 'Munich Putsch', 'Rentenmark', 'Dawes Plan', 'Young Plan', 'Locarno Pact', 'Wall Street Crash', 'Reichstag Fire', 'Enabling Act', 'Night of the Long Knives', 'Nuremberg Laws', 'Kristallnacht'],
    sheet: {
      overview: 'The whole Weimar and Nazi Germany course as one timeline, with the people who shaped each turning point and the causal links examiners want to see.',
      bigQuestion: 'How did Germany go from a new democracy in 1918 to a Nazi dictatorship by 1934 — and what happened next?',
      sections: [
        {
          heading: 'Part 1: The Weimar Republic, 1918–1929',
          icon: 'clock',
          bullets: [
            '1918 (Oct–Nov): Kiel mutiny → Kaiser abdicates 9 Nov → Republic proclaimed → Armistice 11 Nov. Ebert (SPD) leads the new government; the “stab in the back” myth spreads.',
            '1919: Spartacist uprising (Jan) crushed by Freikorps; Treaty of Versailles (28 June) — 231 War Guilt, 100,000-man army, no air force, 13% of land lost, reparations; Weimar Constitution (11 Aug) — proportional representation, Article 48, President elected every 7 years.',
            '1920–23: Kapp Putsch (Mar 1920), political murders (Erzberger 1921, Rathenau 1922), Ruhr occupation (Jan 1923), hyperinflation (1923), Munich Putsch (8–9 Nov 1923).',
            '1923–29: Stresemann’s policy of fulfilment — Rentenmark (Nov 1923), Dawes Plan (1924), Locarno Pact (1925), Germany joins League of Nations (1926), Young Plan (1929). Hindenburg elected President (1925).',
            '1924–29: “Golden Years” for culture and some workers, but not everyone: farmers suffered falling prices, and unemployment reached about 1.3 million by 1929; the Nazis were a fringe party with 12 seats in 1928.',
          ],
        },
        {
          heading: 'Part 2: The rise of the Nazis, 1929–1933',
          icon: 'chart-column',
          bullets: [
            'Wall Street Crash (Oct 1929): American loans called in, businesses collapse, unemployment rises to about 6 million by early 1932. Brüning’s government cuts wages and raises taxes.',
            'Nazi tactics: propaganda led by Goebbels, the SA protecting meetings and disrupting opponents, Hitler’s speeches and use of aircraft, and scapegoating (Jews, communists, the Versailles system).',
            'Election results: 12 seats (1928) → 107 seats (Sept 1930, second largest) → 230 seats (July 1932, largest party) → 196 seats (Nov 1932).',
            'Political intrigue: von Papen and von Schleicher fail to govern; on 30 January 1933 Hindenburg appoints Hitler as Chancellor in a coalition cabinet with von Papen as Deputy.',
          ],
        },
        {
          heading: 'Part 3: Creating a dictatorship, 1933–1934',
          icon: 'zap',
          bullets: [
            'Reichstag Fire (27 Feb 1933): blamed on the communists; the Fire Decree (28 Feb) suspends freedom of speech, press and assembly; 4,000 communists arrested.',
            'Election (5 March 1933): Nazis win 43.9% of the vote; the Enabling Act (23 March) gives Hitler power to pass laws without the Reichstag for four years.',
            'Gleichschaltung (coordination): trade unions banned (2 May 1933), other parties banned (July 1933), state governments taken over, the SA and SS grow.',
            'Night of the Long Knives (30 June 1934): SS kills Röhm and other SA leaders to win the army’s support; Hindenburg dies (2 Aug 1934) and Hitler combines President and Chancellor as Führer.',
          ],
        },
        {
          heading: 'Part 4: Life in Nazi Germany, 1933–1939',
          icon: 'users',
          bullets: [
            'Control: SS and Gestapo, concentration camps (Dachau, 1933), informers and the Reich Church opposition (Confessing Church, Pastor Niemöller).',
            'Persecution: boycotts of Jewish shops (April 1933), Nuremberg Laws (Sept 1935) remove citizenship and forbid marriage between Jews and non-Jews, Kristallnacht (Nov 1938), and the start of ghettoisation.',
            'Young people: Hitler Youth and League of German Girls; schools rewrite the curriculum to teach Nazi ideology and racial theory.',
            'Women and workers: KdF (“Strength through Joy”) and the DAF (“Beauty of Labour”) instead of free trade unions; “Kinder, Küche, Kirche” policy encourages women to leave work, then rearmament brings them back.',
          ],
        },
      ],
      terms: [
        { term: 'November Criminals', meaning: 'Right-wing term for the politicians who signed the Armistice in November 1918.' },
        { term: 'Article 48', meaning: 'Weimar Constitution rule allowing the President to pass emergency laws without the Reichstag.' },
        { term: 'Proportional representation', meaning: 'Election system where parties gain seats in proportion to votes; it produced many small parties and unstable coalitions.' },
        { term: 'Freikorps', meaning: 'Right-wing ex-soldiers used by the government to crush communist uprisings.' },
        { term: 'Hyperinflation', meaning: 'Rapid rise in prices as the value of money collapses, worst in Germany in 1923.' },
        { term: 'Rentenmark', meaning: 'New currency introduced in November 1923 to stop hyperinflation.' },
        { term: 'Enabling Act', meaning: 'Law of 23 March 1933 allowing Hitler to make laws without the Reichstag for four years.' },
        { term: 'Gleichschaltung', meaning: '“Coordination”: bringing all parts of German life under Nazi control.' },
        { term: 'Führer', meaning: '“Leader”: Hitler’s title after combining the roles of President and Chancellor in 1934.' },
      ],
      diagram: {
        kind: 'timeline',
        title: 'Weimar and Nazi Germany: ten dates that unlock the course',
        note: 'Link each date to what it caused, not just what happened.',
        events: [
          { when: 'Nov 1918', what: 'Kaiser abdicates; Republic proclaimed; Armistice.' },
          { when: 'Jun 1919', what: 'Treaty of Versailles signed.' },
          { when: 'Jan 1923', what: 'France and Belgium occupy the Ruhr; hyperinflation follows.' },
          { when: 'Nov 1923', what: 'Munich Putsch fails; Rentenmark stabilises the currency.' },
          { when: 'Oct 1929', what: 'Wall Street Crash ends the Golden Years.' },
          { when: 'July 1932', what: 'Nazis become the largest party (230 seats).' },
          { when: 'Jan–Mar 1933', what: 'Hitler Chancellor; Reichstag Fire; Enabling Act.' },
          { when: 'Jun–Aug 1934', what: 'Night of the Long Knives; Hindenburg dies; Hitler becomes Führer.' },
          { when: 'Sep 1935', what: 'Nuremberg Laws remove Jewish rights.' },
          { when: 'Nov 1938', what: 'Kristallnacht; Jewish persecution becomes open and violent.' },
        ],
      },
      phrases: [
        '“This was a turning point because it led to…, which meant that…”',
        '“The main reason for … was …, because it caused…”',
        '“However, this only mattered because … had already weakened the Republic.”',
        '“As a result of…, the Nazis were able to…”',
      ],
      mistakes: [
        'Confusing the Kapp Putsch (1920) and the Munich Putsch (1923), or the Spartacist uprising (January 1919) with both.',
        'Mixing up the Enabling Act (March 1933) with the Reichstag Fire Decree (February 1933).',
        'Thinking the Nazis won an overall majority in March 1933 — they won 43.9% of the vote and relied on the DNVP and the Enabling Act.',
        'Writing that the Night of the Long Knives was about removing political opponents generally; it targeted the SA leadership to win army support.',
      ],
      sources: [EDEXCEL_P3_EXEMPLARS, EDEXCEL_SUPPORT, EDEXCEL_HISTORY_HUB],
    },
  },
  // ---------------------------------------------------------------------
  // Paper 3 exam skills: sources and interpretations
  // ---------------------------------------------------------------------
  {
    id: 'ko-hist-p3-interpretations',
    subjectId: 'history',
    paper: 'history-p3',
    topic: 'Exam skills: interpretations and “how far do you agree?”',
    title: 'Interpretations: how to earn the top band (Paper 3)',
    keyPoints: [
      'Paper 3 (modern depth study) is 1 hour 30 minutes, 52 marks and 30% of the GCSE. Section A: Q1 “Give two things you can infer from Source A about…” (4 marks) and Q2(a) or Q2(b) “Explain why…” (12 marks, with two stimulus points). Section B is all one enquiry: Q3(a) sources B and C (8 marks), Q3(b) and Q3(c) interpretations (4 marks each), and Q3(d) “How far do you agree with Interpretation 1/2 about…?” (16 marks + 4 SPaG).',
      'Q3(a) (8 marks): “How useful are Sources B and C for an enquiry into…?” Judge each source on its content (what it says or shows, supported by precise detail), its provenance (nature, origin, purpose) and your own contextual knowledge. Finish each source with a judgement about how useful it is for this specific enquiry.',
      'Q3(b) (4 marks): state the main difference between the views in Interpretations 1 and 2, then support it with details from both. The difference is about the overall view or emphasis (for example one says Nazi control was strong, the other that it relied on fear and consent), not just one fact they disagree about.',
      'Q3(c) (4 marks): suggest one reason why the interpretations give different views. Answers could point to the historian’s focus or question, the evidence or sources they used, when they wrote, or their interpretation of the same events. Give one reason and develop it.',
      'Q3(d) (16 marks + 4 SPaG, about 30 minutes): “How far do you agree with Interpretation X about…?” You must evaluate the interpretation: agree and disagree with it, using precise own knowledge AND references to both interpretations, then reach a clear judgement about how far you agree.',
      'The mark scheme for 3(d) rewards sustained evaluation: arguments must be supported by specific historical context (dates, statistics, events, people) and show why the evidence supports or challenges the interpretation — not just describe what happened.',
      'Strong 3(d) structure: state your overall judgement in the introduction; write 2–3 paragraphs agreeing with the interpretation (supported by facts and interpretations); write 2–3 paragraphs challenging it; finish with a justified conclusion that answers “how far”.',
      'Use the wording of the interpretation as a thread through your answer (“The interpretation argues that… This is supported by… However, it understates…”). SPaG marks reward accurate spelling of key terms (Reichstag, Gleichschaltung, Führer, propaganda), punctuation and clear paragraphs.',
    ],
    formulas: [
      'Paper 3: 1 h 30 min · 52 marks · 30% of the GCSE',
      'Q1: 4 · Q2: 12 · Q3(a): 8 · Q3(b): 4 · Q3(c): 4 · Q3(d): 16 + 4 SPaG',
      '3(d) plan: judgement → agree with facts → disagree with facts → weigh → justified conclusion',
    ],
    examTip: 'For 3(d), answer the interpretation, not the topic in general: every paragraph must connect back to the view in Interpretation 1 or 2. Spend about 30 minutes on it; a rushed 3(d) costs more marks than any other question on the paper.',
    keywords: ['interpretation', 'Source utility', 'inference', 'provenance', 'main difference', 'AO3', 'AO4', 'evaluation', 'historical context', 'judgement', '3(a)', '3(b)', '3(c)', '3(d)'],
    sheet: {
      overview: 'Paper 3’s interpretation questions are the heart of the exam: here is how each part works, what earns the marks and how to judge an interpretation in 3(d).',
      bigQuestion: 'How do I evaluate sources and interpretations to reach the top band on Edexcel Paper 3?',
      sections: [
        {
          heading: 'The paper at a glance',
          icon: 'list',
          bullets: [
            'Section A: Q1 inference (4 marks); Q2(a) or Q2(b) explain why (12 marks, two stimulus points).',
            'Section B: Q3(a) utility of Sources B and C (8 marks); Q3(b) main difference between interpretations (4); Q3(c) reason for the difference (4); Q3(d) how far do you agree with an interpretation (16 + 4 SPaG).',
            'All four parts of Q3 deal with the same enquiry, so the sources and interpretations prepare you for 3(d).',
            'Timing: roughly 1 minute per mark plus reading time; leave at least 30 minutes for 3(d).',
          ],
        },
        {
          heading: 'Source utility and inference (Q1, Q3a)',
          icon: 'search',
          bullets: [
            'Q1: make two clear inferences from Source A, each supported by a detail from the source. “This shows that… because the source says…”',
            'Q3(a): for each source, use content (quote or describe detail) + your own knowledge to explain what it reveals.',
            'Then use provenance: who made it, when, for what purpose or audience. Purpose can limit usefulness (propaganda) or make a source valuable (a private diary).',
            'Judge usefulness for the specific enquiry: a source can be reliable but not useful, or unreliable but very useful as evidence of attitudes.',
          ],
        },
        {
          heading: 'Interpretations: difference and reason (Q3b, Q3c)',
          icon: 'scale',
          bullets: [
            'Q3(b): identify the overall difference in view in one sentence, then give a detail from Interpretation 1 and a detail from Interpretation 2 that shows it.',
            'Q3(c): give one clear reason for the difference — the historian’s focus, evidence used, time of writing, or interpretation of events — and develop it with specific detail.',
            'Do not simply repeat the difference from 3(b) in 3(c): explain why the difference exists.',
            'Use both interpretations by name (“Interpretation 1 argues… whereas Interpretation 2…”).',
          ],
        },
        {
          heading: '“How far do you agree?” (Q3d, 16 marks + 4 SPaG)',
          icon: 'target',
          bullets: [
            'Introduction: state how far you agree with the interpretation and why — a clear line of argument.',
            'Agree: 2–3 paragraphs supporting the interpretation with precise own knowledge and details from the interpretation itself.',
            'Disagree: 2–3 paragraphs challenging it with other evidence, other interpretations and the limits of the view.',
            'Weigh and conclude: which arguments are stronger and why; how far you agree overall.',
            'SPaG: accurate key terms, clear paragraphs, varied sentence structures, correct spelling of names and dates.',
          ],
        },
        {
          heading: 'Model phrases for judging an interpretation',
          icon: 'quote',
          bullets: [
            '“Interpretation 1 argues that… This is convincing to a large extent because…”',
            '“However, the interpretation overlooks…, as shown by…”',
            '“This evidence supports the view that…, but only to a limited extent, because…”',
            '“On balance, I agree with the interpretation to a moderate extent: it correctly explains… but it fails to account for…”',
          ],
        },
      ],
      terms: [
        { term: 'Interpretation', meaning: 'A historian’s view or explanation of the past, based on selected evidence.' },
        { term: 'Inference', meaning: 'A conclusion you draw from a source using its details, not something stated directly.' },
        { term: 'Utility', meaning: 'How useful a source is for a particular enquiry, judged by content, provenance and context.' },
        { term: 'Provenance', meaning: 'The origin of a source: who made it, when, where and why.' },
        { term: 'Content', meaning: 'What a source says or shows, including its detail and tone.' },
        { term: 'Judgement', meaning: 'A clear, supported conclusion that weighs the evidence and answers the question.' },
        { term: 'Own knowledge', meaning: 'Specific historical facts you bring to the answer to test and explain the sources.' },
      ],
      diagram: {
        kind: 'flow',
        title: 'The 3(d) essay in five moves',
        note: 'About 30 minutes including proofreading.',
        steps: [
          { label: 'Read the interpretation', note: 'Underline its main claim and mark your view: how far do you agree?' },
          { label: 'Plan agree / disagree', note: '2–3 points each with precise facts and interpretation references.' },
          { label: 'Argue agree', note: 'Support the view with own knowledge and detail from the interpretations.' },
          { label: 'Argue disagree', note: 'Challenge it with other evidence and limits of the view.' },
          { label: 'Judge', note: 'Weigh both sides; answer “how far do you agree” clearly.' },
        ],
      },
      phrases: [
        '“Interpretation 1 suggests that…; this is supported by…”',
        '“This difference exists because the historian’s focus is…, which leads them to emphasise…”',
        '“The source is useful because its content shows…; its purpose limits its reliability because…”',
        '“On balance, I agree to a large extent because…”',
      ],
      mistakes: [
        'Describing a source in 3(a) without judging how useful it is for the specific enquiry.',
        'Writing about the main difference in 3(b) but not supporting it with details from BOTH interpretations.',
        'Repeating the difference from 3(b) as the answer to 3(c) instead of explaining why the views differ.',
        'Writing 3(d) as a general essay about the topic with no reference to the interpretation.',
        'Using vague facts (“lots of people were unhappy”) instead of precise dates, numbers and names.',
      ],
      sources: [EDEXCEL_P3_EXEMPLARS, EDEXCEL_SUPPORT, EDEXCEL_HISTORY_HUB],
    },
  },
];
