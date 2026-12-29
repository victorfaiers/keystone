// Extra core-subject knowledge organisers written for Keystone.
// These sit alongside the core topic organisers and add exam-skill sheets:
// Grade 9 toolkits for every core subject, a poem-by-poem Power and Conflict
// grid, and required-practical sheets for the three sciences.
// Written to the AQA 8700/8702/8062/8461/8462/8463, Edexcel 1MA1/1SP1 specs.

import type { KnowledgeEntry } from './schema';

const AQA_ENG_LANG_SPEC = {
  label: 'AQA GCSE English Language 8700: specification at a glance',
  url: 'https://www.aqa.org.uk/subjects/english/gcse/english-8700/specification/specification-at-a-glance',
  note: 'Paper 1 and Paper 2 structure, question marks and assessment objectives.',
};
const AQA_ENG_LIT_SPEC = {
  label: 'AQA GCSE English Literature 8702: specification',
  url: 'https://www.aqa.org.uk/subjects/english/gcse/english-8702/specification',
  note: 'Set texts, paper structure, assessment objectives and past-paper resources.',
};
const AQA_ENG_LIT_COMMENTARY = {
  label: 'AQA 8702: answers and commentary (sample set 1)',
  url: 'https://filestore.aqa.org.uk/resources/english/AQA-8702-EX-COMMENTARY.PDF',
  note: 'Examiner commentary on real student answers: what earns each level.',
};
const AQA_ENG_LIT_REPORT = {
  label: 'AQA examiner report: Paper 1, June 2025',
  url: 'https://www.aqa.org.uk/files/cRIpdimsSKiybuSFvQKGG0/3976f0473adcf2651657f956f5fac2f9aa574a96.pdf',
  note: 'What examiners praised and criticised in the most recent Paper 1 series.',
};
const EDEXCEL_MATHS_SPEC = {
  label: 'Pearson Edexcel GCSE Mathematics (9–1) 1MA1 specification',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/mathematics/2015/specification-and-sample-assesment/gcse-maths-2015-specification.pdf',
  note: 'Content list, Higher tier content, assessment objectives and command words.',
};
const PMT_MATHS = {
  label: 'Physics & Maths Tutor: GCSE Maths past papers and model answers',
  url: 'https://physicsandmathstutor.com/past-papers/gcse-maths/',
  note: 'Past papers with mark schemes and worked model answers by board.',
};
const AQA_RS_AT_A_GLANCE = {
  label: 'AQA GCSE Religious Studies A 8062: specification at a glance',
  url: 'https://www.aqa.org.uk/subjects/religious-studies/gcse/religious-studies-8062/specification/specification-at-a-glance',
  note: 'Component 1 and Component 2 structure, marks and SPaG.',
};
const AQA_RS_PAPER2_MARK_SCHEME = {
  label: 'AQA 8062/2A: Paper 2 mark scheme (June 2025)',
  url: 'https://www.aqa.org.uk/files/cRIpdimsSKiybuSFvPUag2/4e4677f8ec6f3ba8aee70d76e22bcae77543b027.pdf',
  note: 'Levels of response and indicative content for the themes and 12-mark questions.',
};
const AQA_BIO_PRACTICALS = {
  label: 'AQA GCSE Biology 8461: required practical activities',
  url: 'https://www.aqa.org.uk/subjects/biology/gcse/biology-8461/specification/practical-assessment',
  note: 'The official list of required practicals and apparatus skills.',
};
const AQA_CHEM_PRACTICALS = {
  label: 'AQA GCSE Chemistry 8462: required practical activities',
  url: 'https://www.aqa.org.uk/subjects/chemistry/gcse/chemistry-8462/specification/practical-assessment',
  note: 'The official list of required practicals and apparatus skills.',
};
const AQA_PHYS_PRACTICALS = {
  label: 'AQA GCSE Physics 8463: required practical activities',
  url: 'https://www.aqa.org.uk/subjects/physics/gcse/physics-8463/specification/practical-assessment',
  note: 'The official list of required practicals and apparatus skills.',
};
const AQA_COMBINED_PRACTICALS = {
  label: 'AQA Combined Science: Trilogy practical handbook (8464)',
  url: 'https://filestore.aqa.org.uk/resources/science/AQA-8464-8465-PRACTICALS-HB.PDF',
  note: 'Suggested methods for every Combined Science required practical.',
};

export const KNOWLEDGE_CORE_EXTRA: KnowledgeEntry[] = [
  // ---------------------------------------------------------------------
  // Mathematics — Grade 9 toolkit
  // ---------------------------------------------------------------------
  {
    id: 'ko-math-grade9-toolkit',
    subjectId: 'mathematics',
    paper: 'mathematics-p1',
    topic: 'Grade 9 toolkit: proof, reasoning and problem solving',
    title: 'Grade 9 maths toolkit: proof, reasoning and problem solving',
    keyPoints: [
      'Algebraic proof: represent consecutive integers as n and n + 1, consecutive even numbers as 2n and 2n + 2, consecutive odd numbers as 2n + 1 and 2n + 3, and a multiple of 5 as 5n. Expand, simplify and show the result has the required form, then finish with a sentence such as “which is a multiple of 8 for all integer values of n”.',
      'Completing the square: x² + bx + c = (x + b/2)² + c − (b/2)². Use it to find the turning point of a quadratic (the minimum of y = (x + p)² + q is at (−p, q)) and to prove a quadratic is always positive.',
      'Quadratic inequalities: solve the matching equation first, sketch the parabola, then read the solution from the graph. For x² < k the solution is −√k < x < √k; for x² > k it is x < −√k or x > √k.',
      'Circle theorems: give a reason for every angle you find (angle at the centre is twice the angle at the circumference; angle in a semicircle is 90°; angles in the same segment are equal; opposite angles in a cyclic quadrilateral sum to 180°; tangent is perpendicular to the radius; alternate segment theorem).',
      'Bounds and error intervals: upper bound = (value + half the degree of accuracy) and lower bound = (value − half the degree of accuracy). For a rounded value x to d decimal places, the error interval is x − 0.5 × 10⁻ᵈ ≤ value < x + 0.5 × 10⁻ᵈ. Use bounds for calculations with rounded measurements.',
      'Problem solving with ratio, proportion and percentages: identify the multiplier (increase of 20% is × 1.2), use reverse percentages by dividing by the multiplier, and solve compound interest with amount = principal × multiplierⁿ. For “show that” problems, work from the given information to the required statement without assuming it.',
      'Graded problem solving (Grade 7–9): multi-step problems often link two topics (for example forming and solving an equation from a geometric sequence, or using similarity with area scale factors). Write the formula, substitute, solve, then interpret the answer in context with correct units.',
      'Communication marks: show every stage of working, keep the equals signs aligned, do not round until the final answer, and give the answer to a sensible degree of accuracy (usually 3 significant figures unless told otherwise).',
    ],
    formulas: [
      'difference of two squares: a² − b² = (a + b)(a − b)',
      'completing the square: x² + bx + c = (x + b/2)² + c − b²/4',
      'turning point of y = (x + p)² + q is (−p, q)',
      'quadratic formula: x = (−b ± √(b² − 4ac)) ÷ 2a',
      'error interval for x rounded to d d.p.: x − 0.5 × 10⁻ᵈ ≤ value < x + 0.5 × 10⁻ᵈ',
      'compound interest: A = P × (1 + r/100)ⁿ',
      'area scale factor = (length scale factor)²; volume scale factor = (length scale factor)³',
    ],
    examTip: 'For proof, start with clear algebra (n, 2n or 2n + 1) and show every expansion. For “show that” questions, the given answer is the target, not a hint to work backwards: start from the left-hand side and reach the right-hand side. If you are stuck for more than a minute, write the relevant formula and substitute what you know to earn method marks.',
    keywords: ['algebraic proof', 'completing the square', 'quadratic inequality', 'circle theorems', 'bounds', 'error interval', 'compound interest', 'scale factor', 'similarity', 'reasoning', 'working'],
    sheet: {
      overview: 'The Grade 9 habits that turn a good mathematician into a top-band one: prove it, explain why and keep every step visible.',
      bigQuestion: 'How do I show my reasoning clearly enough to earn every method mark on a Grade 9 problem?',
      sections: [
        {
          heading: 'Algebraic proof',
          icon: 'calculator',
          bullets: [
            'Choose sensible algebra: n and n + 1 for consecutive integers; 2n and 2n + 2 for even numbers; 2n + 1 and 2n + 3 for odd numbers.',
            'Expand every bracket carefully, then collect like terms and factorise if the question asks for a multiple or a specific form.',
            'Finish with a conclusion sentence: “This is 8(2n + 1), which is a multiple of 8 for all integer n.”',
            'To prove a statement is false, find one counterexample — one case is enough.',
          ],
        },
        {
          heading: 'Completing the square and quadratics',
          icon: 'workflow',
          bullets: [
            'Write x² + bx + c in the form (x + p)² + q, where p = b/2 and q = c − p².',
            'The turning point is (−p, q): a minimum when the coefficient of x² is positive and a maximum when it is negative.',
            'Prove a quadratic is always positive by completing the square and showing (x + p)² + q has a positive q.',
            'For quadratic inequalities, find the two roots, sketch the parabola and read off where it is above or below zero.',
          ],
        },
        {
          heading: 'Shape, bounds and reasoning',
          icon: 'target',
          bullets: [
            'Every circle-theorem angle needs a named reason, written in full, beside the angle.',
            'Add lines to a diagram to reveal a radius, a diameter, a tangent or a cyclic quadrilateral.',
            'For bounds, write the upper and lower bound of each measurement before you calculate; for division, the largest answer uses upper ÷ lower.',
            'Give the final answer with a full sentence that answers the question asked, using the units or context.',
          ],
        },
        {
          heading: 'Multi-step problem solving',
          icon: 'lightbulb',
          bullets: [
            'Underline the information that links two topics (for example a ratio that creates an equation, or a percentage change in a geometry problem).',
            'Introduce a variable for the unknown and form an equation from the facts you underlined.',
            'Check the answer in the original context (for example: does the price make sense? is the length positive?).',
            'Keep an eye on time: roughly 1 minute per mark; leave the last few minutes to check arithmetic and units.',
          ],
        },
      ],
      terms: [
        { term: 'Conjecture', meaning: 'A statement that seems true from examples but has not been proved.' },
        { term: 'Proof', meaning: 'A logical argument that shows a statement is true for every case using algebra or known facts.' },
        { term: 'Counterexample', meaning: 'One case that shows a general statement is false.' },
        { term: 'Error interval', meaning: 'The range of values a rounded or truncated number could have come from.' },
        { term: 'Upper bound', meaning: 'The largest value a rounded measurement could actually be.' },
        { term: 'Turning point', meaning: 'A maximum or minimum point on a graph, found from the completed-square form of a quadratic.' },
        { term: 'Cyclic quadrilateral', meaning: 'A four-sided shape whose vertices all lie on a circle; opposite angles add to 180°.' },
        { term: 'Congruent', meaning: 'Exactly the same shape and size; prove it with SSS, SAS, ASA or RHS.' },
      ],
      diagram: {
        kind: 'flow',
        title: 'How to attack a Grade 9 problem',
        note: 'The first two steps take about 20 seconds each — do not skip them.',
        steps: [
          { label: 'Read and mark up', note: 'Underline the facts and the question word (“prove”, “show that”, “find”).' },
          { label: 'Name the maths', note: 'Which topic or formula does this link to?' },
          { label: 'Write it down', note: 'Formula, then substitute; show every step.' },
          { label: 'Solve and check', note: 'Algebra, units, sensible rounding; test the answer.' },
          { label: 'Conclude', note: 'Full sentence that answers the exact question.' },
        ],
      },
      phrases: [
        '“Therefore … for all integer values of n.”',
        '“This is a multiple of [k], so the statement is proved.”',
        '“The angle is [x]° because angles in the same segment are equal.”',
        '“Using the lower bound of [a] and the upper bound of [b] gives …”',
      ],
      mistakes: [
        'Using n + 1 for consecutive even numbers instead of 2n + 2.',
        'Working backwards from the answer in a “show that” question, which assumes what you must prove.',
        'Rounding too early in the middle of a calculation and losing accuracy marks at the end.',
        'Giving a circle-theorem reason that is close but wrong (for example “angles in a triangle” for a semicircle angle).',
      ],
      sources: [EDEXCEL_MATHS_SPEC, PMT_MATHS],
    },
  },

  // ---------------------------------------------------------------------
  // English Language — Grade 9 writing toolkit
  // ---------------------------------------------------------------------
  {
    id: 'ko-eng-lang-writing-toolkit',
    subjectId: 'english-language',
    paper: 'english-language-p1',
    topic: 'Grade 9 writing: descriptive, narrative and argument',
    title: 'Grade 9 writing toolkit for Paper 1 and Paper 2',
    keyPoints: [
      'Both writing questions are worth 40 marks (24 for AO5 content and organisation, 16 for AO6 technical accuracy) and take about 45 minutes each. Paper 1 Question 5 is descriptive or narrative writing based on a picture or statement; Paper 2 Question 5 asks you to write to present a viewpoint in a specific form for a specific audience and purpose.',
      'Plan for about 5 minutes: choose your form, your audience, your tone and a clear line of argument or a sequence of scenes. Write 4–6 paragraphs over roughly 1½ sides, then leave 3 minutes to proofread.',
      'Open with something that hooks the reader: a single-sentence paragraph, a striking image, a question, a sound or a sharp opinion. Avoid “In this piece of writing I will…” and avoid weather-only openings.',
      'Structure for effect: zoom from a wide view to a close-up, use a shift of focus (time, place or person), use a cyclical structure that returns to the opening image or phrase, and use single-sentence paragraphs for emphasis or turning points.',
      'Use methods deliberately: a semantic field, personification, pathetic fallacy, precise verbs and adjectives (“show, don’t tell”), a motif, contrast, and rhetorical devices for Paper 2 (direct address, rhetorical question, anaphora, tricolon, anecdote, counter-argument).',
      'Paper 2 forms: an article needs a headline and subheading; a letter needs an address and salutation; a speech needs an opening address and a call to action; a text for an essay needs a clear argument. Match the register, tense and level of formality to the form and audience.',
      'AO6 technical accuracy: use a wide range of punctuation accurately (full stop, comma, question mark, exclamation mark, apostrophe, colon and semicolon, brackets or dashes), vary sentence types and lengths, write in clear paragraphs, keep tense consistent and spell ambitious vocabulary correctly.',
      'Grade 9 responses are accurate throughout, use fluent, convincing writing that is clearly shaped for the audience and purpose, and use ambitious vocabulary naturally — never use a word or feature you could not explain.',
    ],
    formulas: [
      'Paper 1 Question 5: 40 marks = 24 AO5 + 16 AO6; about 45 minutes',
      'Paper 2 Question 5: 40 marks = 24 AO5 + 16 AO6; about 45 minutes',
      '5 minutes plan + 35 minutes write + 3–5 minutes proofread',
    ],
    examTip: 'Read the question three times and circle the form, audience, purpose and topic. Spend 5 minutes planning with a simple box plan. In the last 3 minutes, check the five things examiners notice most: capital letters and full stops, apostrophes, paragraphs, tense consistency and spelling of ambitious words.',
    keywords: ['AO5', 'AO6', 'descriptive', 'narrative', 'viewpoint', 'form', 'audience', 'purpose', 'semantic field', 'cyclical structure', 'pathetic fallacy', 'anaphora', 'semicolon', 'register'],
    sheet: {
      overview: 'A 40-mark writing question rewards a clear plan, a deliberate structure and tight accuracy — this sheet shows you how to build all three.',
      bigQuestion: 'How do I write a Grade 9 response of 40 marks in Paper 1 or Paper 2 Question 5?',
      sections: [
        {
          heading: 'What the examiner rewards (AO5 and AO6)',
          icon: 'target',
          bullets: [
            'AO5 (24 marks): compelling, convincing writing that is clearly matched to the audience, purpose and form, with a deliberate structure.',
            'AO6 (16 marks): varied and ambitious vocabulary, a range of sentence types and punctuation used accurately, with almost no errors.',
            'Top-band writing is accurate and fluent throughout — not just in the first paragraph.',
            'Both objectives are marked on the whole response: plan a strong ending, not just a strong opening.',
          ],
        },
        {
          heading: 'Plan in five minutes',
          icon: 'list',
          bullets: [
            'Circle the form (description, story, article, letter, speech, essay), the audience and the purpose.',
            'Jot down five or six paragraphs: an opening hook, 2–3 developed ideas, a shift of focus, and an ending that echoes the opening.',
            'For Paper 2, note two or three main points and one counter-argument to make the argument convincing.',
            'Choose three or four methods you will use deliberately — not every method you know.',
          ],
        },
        {
          heading: 'Openers and structure that score',
          icon: 'layers',
          bullets: [
            'Start with a single-sentence paragraph: a sharp image, a sound, a line of dialogue or a clear opinion.',
            'Zoom from a wide establishing shot to one small detail: “The market breathed. Beneath its noise, a single dropped coin rang on the cobbles.”',
            'Use a shift of focus — time moves, the camera turns or a new voice speaks — to show structural control.',
            'End by circling back to your opening phrase or image, but with the meaning changed.',
          ],
        },
        {
          heading: 'Technical accuracy (AO6)',
          icon: 'pen-tool',
          bullets: [
            'Use a semicolon to link two closely related clauses and a colon to introduce an explanation or list.',
            'Use dashes and brackets for an aside, and commas for fronted adverbials (“At dusk, …”).',
            'Apostrophes: possession (the soldier’s coat) and contraction (it’s = it is; its = belonging to it).',
            'Proofread backwards from the last sentence so your brain reads what is actually there.',
          ],
        },
        {
          heading: 'Paper 2: audience, form and argument',
          icon: 'message-square',
          bullets: [
            'Article: headline + subheading, a hook, punchy paragraphs, a clear conclusion or call to action.',
            'Letter: address, date, salutation, formal tone, a clear purpose, a sign-off that matches the opening.',
            'Speech: greet the audience, use direct address and a rhetorical question, finish with a memorable call to action.',
            'Match register to form: an article for teenagers can be lively; a formal letter to a council must be polite and measured.',
          ],
        },
      ],
      terms: [
        { term: 'Semantic field', meaning: 'A group of words that share a meaning or mood (for example “shatter, splinter, shard” builds a field of breakage).' },
        { term: 'Cyclical structure', meaning: 'An ending that returns to the opening idea or image, often changing its meaning.' },
        { term: 'Pathetic fallacy', meaning: 'Weather or setting that reflects the mood (a storm for anger, fading light for loss).' },
        { term: 'Anaphora', meaning: 'Starting successive clauses or sentences with the same words for emphasis.' },
        { term: 'Tricolon', meaning: 'A list of three things; the third often lands the point.' },
        { term: 'Register', meaning: 'The level of formality of the language, chosen to fit the form and audience.' },
        { term: 'Clause', meaning: 'A group of words built around a verb; joining clauses in different ways varies sentence structure.' },
        { term: 'Ambitious vocabulary', meaning: 'Precise, effective words used correctly — not long words used to show off.' },
      ],
      diagram: {
        kind: 'flow',
        title: 'Building a 40-mark answer in 45 minutes',
        note: 'Timing guide: spend at least 30 minutes actually writing.',
        steps: [
          { label: 'Read the question', note: '2 minutes: circle form, audience, purpose, topic.' },
          { label: 'Plan', note: '5 minutes: 5–6 paragraph box plan, 3–4 chosen methods.' },
          { label: 'Write', note: '35 minutes: strong opening, developed middle, echoing ending.' },
          { label: 'Proofread', note: '3–5 minutes: punctuation, tense, spelling, form conventions.' },
        ],
      },
      phrases: [
        '“The question is not whether …, but whether …”',
        '“I urge you, therefore, to see this not as a problem but as a choice.”',
        '“Beyond the window, the city held its breath.”',
        '“It is tempting to argue that … However, the evidence tells a different story.”',
      ],
      mistakes: [
        'Writing a story when the question asks for an article or a speech — always check the form.',
        'Too much plot and not enough description: zoom into small details instead of rushing to an ending.',
        'Feature spotting: naming a technique without explaining its effect on the reader.',
        'Saving no time to proofread, so capital letters, apostrophes and tense slips cost AO6 marks.',
      ],
      sources: [
        AQA_ENG_LANG_SPEC,
        {
          label: 'Save My Exams: Paper 1 Question 5 mark scheme',
          url: 'https://www.savemyexams.com/gcse/english-language/aqa/17/revision-notes/paper-1/question-5/paper-1-question-5-mark-scheme',
          note: 'How AO5 and AO6 are banded for Question 5, with what a Grade 9 response needs.',
        },
        {
          label: 'Save My Exams: Paper 2 Question 5 article model answer',
          url: 'https://www.savemyexams.com/gcse/english-language/aqa/17/revision-notes/paper-2/question-5/paper-2-question-5-article-model-answer',
          note: 'A full-mark article answer with commentary on structure and technique.',
        },
      ],
    },
  },

  // ---------------------------------------------------------------------
  // English Literature — Level 6 essay toolkit
  // ---------------------------------------------------------------------
  {
    id: 'ko-eng-lit-essay-toolkit',
    subjectId: 'english-literature',
    paper: 'english-literature-p1',
    topic: 'Level 6 essay toolkit',
    title: 'Level 6 essay toolkit: how to hit the top band',
    keyPoints: [
      'AQA 8702 marks each essay on three objectives: AO1 (12 marks) read and respond with a critical style and textual references; AO2 (12 marks) analyse language, form and structure using subject terminology; AO3 (6 marks) show understanding of the relationships between texts and the contexts in which they were written.',
      'On Paper 1 Section A (Shakespeare) and Paper 2 Section A (modern text) there are 4 extra marks for AO4: spelling, punctuation, vocabulary and sentence structure. The poetry question is assessed on AO1, AO2 and AO3 only.',
      'Level 6 (26–30 marks) needs a sustained, conceptualised response: a clear argument that runs through the whole essay, precise references, and analysis of how effects are created — not a list of features.',
      'The question matters: every paragraph should answer the exact wording (theme, character, idea or method) and keep coming back to it. Use the extract as a springboard to discuss the whole text.',
      'Paragraph recipe: a topic sentence that makes a point; a short embedded quotation or precise reference; zoom in on one or two words or a structural choice; explain the effect on the audience; link to the writer’s purpose and context where it genuinely fits.',
      'AO3 context should be woven into the analysis of ideas (for example, beliefs about kingship, class, gender or responsibility at the time the text was written or set), not bolted on as a separate paragraph.',
      'Write in the present tense about the text (“Shakespeare presents…”, “the Inspector challenges…”). Use embedded quotations and keep them short; accuracy matters more than length.',
      'Timing: about 45 minutes for a 30-mark essay including 5 minutes of planning. Plan a clear thesis, three developed ideas and a short conclusion that delivers a judgement.',
    ],
    formulas: [
      'AO1 (12) + AO2 (12) + AO3 (6) = 30 marks for each essay',
      'AO4 (4 marks SPaG) applies to the Shakespeare essay and the modern text essay',
      'Level 6 = 26–30 marks: sustained, conceptualised argument with precise analysis',
      '45 minutes: 5 plan + 35 write + 5 check',
    ],
    examTip: 'In the first two minutes, turn the question into a one-sentence thesis. In every paragraph, link back to a word in the question. Use short quotations and always write about the effect of a specific word or structural choice, not just what happens.',
    keywords: ['AO1', 'AO2', 'AO3', 'AO4', 'Level 6', 'thesis', 'critical style', 'embedded quotation', 'subject terminology', 'context', 'extract', 'judgement', 'present tense'],
    sheet: {
      overview: 'The top band is not about writing more — it is about arguing clearly about methods and meanings, with a line of thought that never drops.',
      bigQuestion: 'What does a Level 6 literature essay look like, and how do I plan one in five minutes?',
      sections: [
        {
          heading: 'What Level 6 looks like',
          icon: 'target',
          bullets: [
            'A critical, informed voice: you have an argument and you develop it across the whole essay.',
            'Precise, short references are embedded inside your sentences, not tacked on at the end.',
            'Analysis explains how meaning is made: word choice, imagery, form, structure, sound and patterns across the text.',
            'A conclusion that answers the question directly, with judgement about the writer’s intentions or the reader’s response.',
          ],
        },
        {
          heading: 'The five-minute plan',
          icon: 'list',
          bullets: [
            'Underline the key word in the question and write your thesis: a one-sentence answer you will prove.',
            'Choose three moments or ideas that support it — from the extract, then across the rest of the text.',
            'For each idea, pick one short quotation and one method or structural feature to analyse.',
            'Decide your conclusion: how far does the writer present the idea in the way the question suggests?',
          ],
        },
        {
          heading: 'A paragraph that climbs',
          icon: 'layers',
          bullets: [
            'Topic sentence: “Shakespeare presents ambition as a dangerous self-deception from the first soliloquy.”',
            'Evidence: a short embedded quotation with the speaker and moment.',
            'Analysis: zoom in on one word, image or structural choice and explain the layers of meaning.',
            'Link: connect to the writer’s purpose, the rest of the text, and (only where relevant) context.',
          ],
        },
        {
          heading: 'Using context (AO3)',
          icon: 'landmark',
          bullets: [
            'Context is worth 6 marks: use it to explain why the writer shapes ideas in a particular way.',
            'Match context to the question: beliefs about power, class, gender, religion, poverty, war or psychology.',
            'Use one clear idea per reference — do not write a separate “context paragraph” with no link to language.',
            'Remember that AO3 rewards understanding of how context shapes meaning, not a list of dates.',
          ],
        },
        {
          heading: 'The extract and the whole text',
          icon: 'book-open',
          bullets: [
            'Spend the first paragraph on the extract — show that you can read it closely.',
            'Then move outwards: “This moment foreshadows…”, “Elsewhere in the play…”, “In contrast, the final act…”',
            'Track a motif or a pattern across the text to show you see the text as a whole.',
            'Avoid retelling the plot: “In Act 1 she says…” needs to lead straight to analysis and argument.',
          ],
        },
        {
          heading: 'SPaG (AO4): the four free marks',
          icon: 'pen-tool',
          bullets: [
            'Use the writer’s name and the text’s title correctly (italics or quotation marks for the text).',
            'Write in the present tense and keep it consistent.',
            'Vary sentence structure: short sentences for emphasis, semicolons for linked clauses.',
            'Check apostrophes, capital letters for names and technical terms, and spelling of key terms (soliloquy, juxtaposition, monologue).',
          ],
        },
      ],
      terms: [
        { term: 'Thesis', meaning: 'Your one-sentence overall argument that the whole essay proves.' },
        { term: 'Conceptualised response', meaning: 'An answer built around ideas and argument, not a list of techniques.' },
        { term: 'Embedded quotation', meaning: 'A short quotation worked into your own sentence, not a separate line.' },
        { term: 'Subject terminology', meaning: 'Accurate literary terms such as soliloquy, dramatic irony, cyclical structure, semantic field.' },
        { term: 'Dramatic irony', meaning: 'When the audience understands more than a character does.' },
        { term: 'Motif', meaning: 'A recurring image, idea or phrase that develops a theme.' },
        { term: 'Juxtaposition', meaning: 'Placing two contrasting ideas or images side by side for effect.' },
        { term: 'Volta', meaning: 'A turn in argument or feeling, especially in a sonnet.' },
      ],
      diagram: {
        kind: 'layers',
        title: 'The essay ladder: from plot to top band',
        note: 'Climb one rung with each sentence — do not stay on the bottom rung.',
        layers: [
          { label: 'Level 3 · What happens', note: '“She says this and then that happens.” Retelling the plot.' },
          { label: 'Level 4 · Feature spotting', note: '“The writer uses a metaphor.” Names the method but does not explain it.' },
          { label: 'Level 5 · Effect', note: '“This makes the reader feel…” Explains effect, sometimes broadly.' },
          { label: 'Level 6 · Argument and method', note: 'Explains how precise choices create layers of meaning and sustains an argument across the text.' },
        ],
      },
      phrases: [
        '“The writer presents [idea] as … through the use of …”',
        '“The word ‘…’ is particularly revealing because …”',
        '“This moment foreshadows the later … and so exposes …”',
        '“While the extract shows …, the wider text develops this idea by …”',
        '“Ultimately, the writer’s purpose is to challenge the audience to …”',
      ],
      mistakes: [
        'Retelling the plot instead of analysing how meaning is made.',
        'Naming techniques without explaining their effect (feature spotting).',
        'Writing a separate context paragraph that is not linked to the question or the language.',
        'Ignoring the extract in an extract-based question, or ignoring the rest of the text.',
        'Using the wrong pronoun or tense (“the reader feels” in a way that is never explained; past tense mixed with present).',
      ],
      sources: [AQA_ENG_LIT_SPEC, AQA_ENG_LIT_COMMENTARY, AQA_ENG_LIT_REPORT],
    },
  },
  // ---------------------------------------------------------------------
  // English Literature — Power and Conflict poem grid
  // ---------------------------------------------------------------------
  {
    id: 'ko-eng-lit-power-poems',
    subjectId: 'english-literature',
    paper: 'english-literature-p2',
    topic: 'Power and Conflict: poem-by-poem grid',
    title: 'Power and Conflict: all 15 poems at a glance',
    keyPoints: [
      'Paper 2 Section B is worth 30 marks (AO1 12, AO2 12, AO3 6) and takes about 45 minutes. One poem from the cluster is named and printed in the question paper; you choose one other poem from the cluster and write about it from memory.',
      'You must write about both poems: an answer that discusses only the printed poem cannot reach the top bands. Compare ideas and methods from the very first paragraph — do not analyse one poem, then the other, then add a sentence of comparison.',
      'Ozymandias (Shelley): the pride of a tyrant is defeated by time and nature. Methods: ironic inscription, broken statue, “sneer of cold command”, lone and level sands. Context: Romantic belief in nature’s power over human power.',
      'London (Blake): institutions — church, monarchy, marriage — trap people in misery. Methods: first-person walk, repetition of “every” and “charter’d”, “mind-forg’d manacles”, contrast of innocence and experience. Context: Industrial Revolution and French revolutionary hopes.',
      'Extract from The Prelude (Wordsworth): nature is beautiful and then terrifying; guilt follows theft. Methods: first person, blank verse, “troubled pleasure”, “a huge peak, black and huge”, the change of tone. Context: Romantic sublime and childhood education through nature.',
      'My Last Duchess (Browning): a Renaissance duke reveals his jealousy, pride and controlling cruelty. Methods: dramatic monologue, possessed pronouns (“my”), “I gave commands; Then all smiles stopped together”, the statue of Neptune. Context: Victorian concerns about power, status and the objectification of women.',
      'The Charge of the Light Brigade (Tennyson): soldiers obey a fatal order with courage; war is both glorious and a blunder. Methods: dactylic rhythm, repetition (“Half a league”), “Someone had blundered”, refrain “Honour the charge”. Context: Crimean War 1854 report in The Times.',
      'Exposure (Owen): the enemy is the freezing weather, not the enemy army; war is futile. Methods: present-tense repetition of “But nothing happens”, pararhyme, personified winds, questions. Context: Wilfred Owen’s WWI trench experience, winter 1917.',
      'Storm on the Island (Heaney): the islanders are prepared for the storm, yet fear the unknown. Methods: opening declaratives, military vocabulary (“bombarded”, “salvo”), extended metaphor of the storm, paradox of “a huge nothing that we fear”. Context: rural Ireland and a community under threat.',
      'Bayonet Charge (Hughes): a soldier runs from the horror of war and questions why he is there. Methods: in medias res, “raw / In raw-seamed hot khaki”, “cold clockwork”, the hare caught in the threshing machine. Context: WWI and the dehumanising power of conflict.',
      'Remains (Armitage): a soldier’s guilt after shooting a looter; he cannot escape the memory. Methods: colloquial monologue, “probably armed, possibly not”, repetition, “his bloody life in my bloody hands”. Context: modern conflict and PTSD, based on former soldiers’ interviews.',
      'Poppies (Weir): a mother’s painful pride and grief as her son leaves for war. Methods: dramatic monologue, domestic images (sewing, treasure chest), “playground voice catching on the wind”, the church and memorial references. Context: mothers left behind by modern wars.',
      'War Photographer (Duffy): a photographer develops images of suffering that readers overlook. Methods: contrast of “ordered rows” and “a hundred agonies”, religious language (“Mass”, “Rural England”), the “half-formed ghost”. Context: indifference of comfortable readers and the power of images.',
      'Tissue (Dharker): fragile paper embodies human power and life, yet light passes through it. Methods: “Paper that lets the light / shine through”, extended metaphor, family and religious references (Koranic pages), “the sun shines through their borderlines”. Context: fragility of human power, faith, identity.',
      'The Émigrée (Rumens): an exile’s sunlit memory of her homeland against its present reality. Methods: repetition of “sunlight”, “bright, filled paperweight”, oxymorons, contrasting images of war and tyrants. Context: displacement and the way memory protects identity.',
      'Checking Out Me History (Agard): a child educated in a British curriculum reclaims Black history. Methods: phonetic Creole, lack of punctuation, repetition of “Dem tell me”, contrasts with Toussaint, Nanny de Maroon and Mary Seacole, “I carving out me identity”. Context: colonial education and identity.',
      'Kamikaze (Garland): a Japanese pilot turns back from a suicide mission and lives with shame, while his daughter’s memory of him stays tender. Methods: third-person narrative, “a tuna, the dark prince, muscular, dangerous”, imagery of nature and honour, the ending “which had been the better way to die”. Context: WWII kamikaze pilots, honour culture and family memory.',
    ],
    formulas: [
      'Paper 2 Section B: 30 marks = AO1 12 + AO2 12 + AO3 6; about 45 minutes',
      'One printed poem + one poem of your choice from the cluster',
      'No SPaG (AO4) marks in Section B (SPaG is in Section A only)',
    ],
    examTip: 'In the exam, underline the key idea in the question (“effects of power”, “how people are affected”, “ideas about conflict”). Choose your second poem because it makes the strongest comparison on that idea, not because it is your favourite. Open with a sentence that compares both poems straight away.',
    keywords: ['Ozymandias', 'London', 'The Prelude', 'My Last Duchess', 'Light Brigade', 'Exposure', 'Storm on the Island', 'Bayonet Charge', 'Remains', 'Poppies', 'War Photographer', 'Tissue', 'The Émigrée', 'Checking Out Me History', 'Kamikaze', 'comparison'],
    sheet: {
      overview: 'All 15 AQA poems on one page: key idea, method, context and a quotation you can learn for each — plus the comparison moves that earn AO1, AO2 and AO3.',
      bigQuestion: 'How do I compare any two Power and Conflict poems under exam pressure?',
      sections: [
        {
          heading: 'Power of nature, time and humans',
          icon: 'globe',
          bullets: [
            'Ozymandias — Shelley. Idea: pride is outlasted by time. Method: ironic inscription, “sneer of cold command”. Context: Romanticism. Quote: “Look on my Works, ye Mighty, and despair!” (ironic: “Nothing beside remains”).',
            'Extract from The Prelude — Wordsworth. Idea: nature is a sublime power. Method: blank verse, tonal shift, “a huge peak, black and huge”. Context: Romantic childhood. Quote: “troubled pleasure”.',
            'Storm on the Island — Heaney. Idea: communities prepare for danger but still fear it. Method: military imagery, one-sentence stanza, paradox. Context: Ireland under threat. Quote: “we fear” / “a huge nothing”.',
            'Tissue — Dharker. Idea: paper is fragile, yet takes on power and can let light through. Method: extended metaphor, enjambment, religious and financial imagery. Context: fragility of power and faith. Quote: “Paper that lets the light / shine through”.',
            'Kamikaze — Garland. Idea: honour culture destroys a life; memory softens shame. Method: narrative voice shifts, natural imagery of the sea and its creatures. Context: WWII kamikaze pilots. Quote: “which had been the better way to die.”',
          ],
        },
        {
          heading: 'Power of humans and the effects of conflict',
          icon: 'users',
          bullets: [
            'London — Blake. Idea: corrupt institutions trap people. Method: repetition (“every”, “charter’d”), “mind-forg’d manacles”. Context: Industrial Revolution. Quote: “I wander thro’ each charter’d street”.',
            'My Last Duchess — Browning. Idea: patriarchy and jealousy abuse power. Method: dramatic monologue, possessive pronouns, euphemism. Context: Victorian and Renaissance power. Quote: “I gave commands; / Then all smiles stopped together.”',
            'The Charge of the Light Brigade — Tennyson. Idea: courage and futility of war. Method: dactylic rhythm, anaphora, “Someone had blundered”. Context: Crimean War 1854. Quote: “Half a league, half a league, / Half a league onward”.',
            'Exposure — Owen. Idea: war is waiting for death; nature is the enemy. Method: repetition, pararhyme, personification of wind. Context: WWI trenches. Quote: “But nothing happens.”',
            'Bayonet Charge — Hughes. Idea: war strips identity and purpose. Method: in medias res, hurtling enjambment, “cold clockwork”. Context: WWI. Quote: “Suddenly he awoke and was running – raw / In raw-seamed hot khaki”.',
            'Remains — Armitage. Idea: guilt after killing destroys peace of mind. Method: conversational monologue, colloquial language, repetition, the ending image. Context: modern war and PTSD. Quote: “his bloody life in my bloody hands”.',
            'Poppies — Weir. Idea: a mother’s grief and pride are bound up with domestic detail. Method: dramatic monologue, sewing imagery, caesura, “each pleat I held”. Context: families in modern conflict. Quote: “playground voice catching on the wind.”',
            'War Photographer — Duffy. Idea: suffering is ordered for readers who barely care. Method: contrast, religious imagery, “a half-formed ghost”. Context: photojournalism and public indifference. Quote: “A hundred agonies in black and white”.',
            'The Émigrée — Rumens. Idea: exile keeps a sunlit memory of home alive against tyranny. Method: imagery of light, oxymoron, repetition, contrasts. Context: displacement and dictatorship. Quote: “branded by an impression of sunlight.”',
            'Checking Out Me History — Agard. Idea: reclaiming history builds identity. Method: phonetic spelling, no punctuation in the history stanzas, repetition “Dem tell me”. Context: colonial education. Quote: “I carving out me identity.”',
          ],
        },
        {
          heading: 'How to compare like a Grade 9',
          icon: 'scale',
          bullets: [
            'Open with a comparative thesis: “Both poets present nature as more powerful than humanity, but Shelley mocks human pride while Wordsworth shows nature as awe-inspiring.”',
            'Compare methods side by side: “Whereas Shelley frames the inscription in irony, Browning uses a dramatic monologue so the Duke exposes himself…”',
            'Use comparative connectives: “similarly”, “whereas”, “in contrast”, “both poets”, “this difference is reinforced by…”',
            'Include AO3 only where it changes your reading: context should explain the poet’s purpose or the reader’s response.',
            'Learn 3–4 quotations per poem and 2–3 methods — enough to write about any poem from memory.',
          ],
        },
      ],
      terms: [
        { term: 'Dramatic monologue', meaning: 'A poem spoken by a single character to an implied listener, revealing their personality (My Last Duchess, Poppies, Remains).' },
        { term: 'Pararhyme', meaning: 'Half-rhyme with different vowels and the same consonants (e.g. “knive us / nervous”), used by Owen to unsettle the reader.' },
        { term: 'Sublime', meaning: 'The Romantic idea that nature is vast, beautiful and terrifying at the same time.' },
        { term: 'Anaphora', meaning: 'Repeating the same words at the start of successive lines or sentences.' },
        { term: 'Caesura', meaning: 'A pause inside a line, often marked by punctuation, that slows the pace or heightens emotion.' },
        { term: 'Semantic field', meaning: 'A group of words connected in meaning, such as the military language of Storm on the Island.' },
        { term: 'Extended metaphor', meaning: 'A metaphor developed across a whole poem (for example paper in Tissue).' },
        { term: 'Volta', meaning: 'A turn in viewpoint or mood; often the moment where a poem changes direction.' },
      ],
      diagram: {
        kind: 'compare',
        title: 'The poem pairings that fit the most questions',
        note: 'Choose your second poem to match the focus word in the question.',
        leftLabel: 'Power of nature',
        left: ['Ozymandias + The Prelude', 'Storm on the Island + Exposure', 'Tissue + Kamikaze'],
        rightLabel: 'People and conflict',
        right: ['My Last Duchess + London', 'Bayonet Charge + Remains', 'War Photographer + Poppies', 'The Émigrée + Checking Out Me History'],
      },
      phrases: [
        '“Both poets explore … yet they present it differently:”',
        '“Whereas [Poet A] shows …, [Poet B] instead uses … to suggest …”',
        '“The use of [method] in both poems highlights …, although …”',
        '“This difference is reinforced by the context in which each poem was written:”',
      ],
      mistakes: [
        'Writing about only one poem — both poems must be compared, and the second is written from memory.',
        'Writing two separate mini-essays with a comparison sentence at the end, instead of comparing throughout.',
        'Quoting long lines and explaining them line by line instead of picking a short phrase and analysing its effect.',
        'Retelling the poem’s “story” rather than writing about the poet’s methods and ideas.',
        'Forgetting AO3 context (6 marks) or, at the other extreme, writing a paragraph of facts not linked to the poems.',
      ],
      sources: [AQA_ENG_LIT_SPEC, AQA_ENG_LIT_COMMENTARY, AQA_ENG_LIT_REPORT],
    },
  },
  // ---------------------------------------------------------------------
  // Chemistry — required practicals
  // ---------------------------------------------------------------------
  {
    id: 'ko-chem-practical-skills',
    subjectId: 'chemistry',
    paper: 'chemistry-p1',
    topic: 'Required practicals and investigative skills',
    title: 'Chemistry required practicals: methods, results and errors',
    keyPoints: [
      'RP1 (Paper 1): prepare a pure, dry sample of a soluble salt from an insoluble oxide or carbonate. Warm dilute acid, add excess copper oxide (or similar), filter off the excess, heat the filtrate to concentrate it, leave to crystallise, then pat dry between filter papers.',
      'RP2 (Paper 1, Chemistry only): titration to find the reacting volumes of a strong acid and a strong alkali. Use a pipette for the alkali, a burette for the acid and phenolphthalein; repeat until you get concordant titres (within 0.10 cm³) and calculate a mean.',
      'RP3 (Paper 1): electrolysis of aqueous solutions using inert electrodes. Copper sulfate solution with inert electrodes gives oxygen at the anode and copper at the cathode; sodium chloride solution gives chlorine at the anode and hydrogen at the cathode; copper electrodes with copper sulfate change the electrodes and the solution.',
      'RP4 (Paper 1): temperature changes in reacting solutions (acid + metal, acid + carbonate, neutralisation, displacement). Use a polystyrene cup in a beaker for insulation, measure the initial temperature, add the reactant, stir and record the maximum temperature; plot a graph of temperature change against the variable.',
      'RP5 (Paper 2): rate of reaction by measuring the volume of gas produced (e.g. magnesium + acid with a gas syringe) or the time taken for a cross to disappear (turbidity, sodium thiosulfate + acid). Rate = amount of reactant used or product formed ÷ time.',
      'RP6 (Paper 2): paper chromatography to separate coloured substances and identify them. Draw a pencil baseline, spot the samples, run the solvent below the top of the paper, then measure and calculate Rf = distance moved by substance ÷ distance moved by solvent.',
      'RP7 (Paper 2, Chemistry only): identify ions using flame tests (Li, Na, K, Ca, Cu), hydroxide precipitates (Al, Ca, Cu, Fe²⁺, Fe³⁺, Mg), and tests for carbonates, sulfates and halides (dilute acid + limewater; barium chloride + HCl; silver nitrate + dilute nitric acid).',
      'RP8 (Paper 2): analysis and purification of water samples. Test pH with universal indicator, measure dissolved solids by evaporating to dryness and weighing, and purify by distillation: heat the flask, condense the vapour and collect the distillate.',
      'Every practical answer needs: a clear method with apparatus, the independent, dependent and control variables, a results table with units, a graph with labelled axes and a line of best fit, and an evaluation of errors and improvements.',
    ],
    formulas: ['Rf = distance moved by substance ÷ distance moved by solvent', 'rate = amount of product formed ÷ time (or amount of reactant used ÷ time)', 'mean titre = sum of concordant titres ÷ number of concordant titres', 'energy change (J) = mass of solution (g) × 4.2 × temperature change (°C)'],
    examTip: 'When asked to improve a method, name the change and say what it improves: “use a polystyrene cup to reduce heat loss to the surroundings, so the temperature change is more accurate”. When asked for an error, say whether it is random or systematic and give its effect on the result.',
    keywords: ['required practical', 'making salts', 'titration', 'electrolysis', 'temperature change', 'rate of reaction', 'chromatography', 'Rf value', 'ion tests', 'water purification', 'independent variable', 'control variable', 'accuracy', 'error'],
    sheet: {
      overview: 'All eight AQA Chemistry required practicals on one sheet: what to do, what goes wrong and the exact sentences that earn the method and evaluation marks.',
      bigQuestion: 'What do I need to know and write for every AQA Chemistry required practical?',
      sections: [
        {
          heading: 'Paper 1 practicals (RP1–RP4)',
          icon: 'flask-conical',
          bullets: [
            'RP1 Making salts: warm the acid → add excess insoluble base (copper oxide) → filter → heat the filtrate to concentrate → cool to crystallise → pat dry. The excess solid ensures all the acid reacts.',
            'RP2 Titration (Chemistry only): pipette 25 cm³ alkali + phenolphthalein → add acid from a burette until the colour changes → repeat and take a mean of concordant titres. Read at the bottom of the meniscus at eye level.',
            'RP3 Electrolysis: aqueous copper sulfate with inert electrodes → copper at the cathode, oxygen at the anode; with copper electrodes the anode loses mass and the cathode gains mass. Write half equations where asked.',
            'RP4 Temperature changes: polystyrene cup + lid reduces heat loss; measure initial temperature, add the solid or solution, stir, record the maximum temperature. Plot temperature change against the independent variable.',
          ],
        },
        {
          heading: 'Paper 2 practicals (RP5–RP8)',
          icon: 'chart-column',
          bullets: [
            'RP5 Rates: gas syringe for volume of gas (calculate the initial rate from the tangent or from the steepest part); disappearing cross for turbidity. Change one variable at a time (concentration, temperature, surface area or catalyst).',
            'RP6 Chromatography: pencil baseline, small spots, solvent below the baseline, lid on to stop solvent evaporating, remove when the solvent is near the top. Rf values depend on the solvent and temperature.',
            'RP7 Identifying ions (Chemistry only): flame tests for metal ions; sodium hydroxide gives coloured precipitates (Cu²⁺ blue, Fe²⁺ green, Fe³⁺ brown); acid + carbonate bubbles CO₂ that turns limewater cloudy; barium chloride for sulfate; silver nitrate for halide.',
            'RP8 Water purification: pH test, evaporation weighs dissolved solids, distillation makes pure water. Distillation works because the solvent boils off and condenses, leaving dissolved solids behind.',
          ],
        },
        {
          heading: 'Methods and written answers that score',
          icon: 'pen-tool',
          bullets: [
            'Name the apparatus and the measurement: “10 cm³ measuring cylinder”, “temperature every 10 s”, “gas syringe”.',
            'State the independent variable (what you change), dependent variable (what you measure) and at least two control variables (what you keep the same).',
            'Say what you repeat and why: “repeat three times and calculate a mean to reduce the effect of random errors”.',
            'Explain improvements with a reason: “use a lid to stop evaporation, so the mass of solution stays constant”.',
          ],
        },
        {
          heading: 'Errors, data and conclusions',
          icon: 'triangle-alert',
          bullets: [
            'Random error: unpredictable variation (reading a thermometer slightly differently). Reduce it by repeating and taking a mean.',
            'Systematic error: every reading is off by the same amount (e.g. an unzeroed balance). It shifts the graph rather than scattering the points.',
            'A graph should have labelled axes with units, a sensible scale, plotted points and a line of best fit. Describe trends using numbers (“as concentration doubles, the rate doubles”).',
            'For rate questions, draw a tangent at the start of the curve to find the initial rate; for ion tests, give the test, the observation and the ion.',
          ],
        },
      ],
      terms: [
        { term: 'Independent variable', meaning: 'The variable you change (for example the concentration of acid).' },
        { term: 'Dependent variable', meaning: 'The variable you measure (for example the volume of gas produced).' },
        { term: 'Control variable', meaning: 'A variable kept the same so the test is fair (for example the temperature).' },
        { term: 'Accuracy', meaning: 'How close a measurement is to the true value.' },
        { term: 'Precision', meaning: 'How close repeated measurements are to each other; use more decimal places on the instrument.' },
        { term: 'Concordant titres', meaning: 'Repeat titres that agree with each other, within 0.10 cm³ of each other.' },
        { term: 'Rf value', meaning: 'Distance moved by the substance ÷ distance moved by the solvent in chromatography.' },
        { term: 'Turbidity', meaning: 'Cloudiness; rate of reaction can be measured by the time taken for a cross seen through the mixture to disappear.' },
      ],
      diagram: {
        kind: 'flow',
        title: 'Answer any required practical question in five moves',
        note: 'The variables and evaluation marks are usually the ones students drop.',
        steps: [
          { label: 'Apparatus + method', note: 'Name the equipment and the steps in order.' },
          { label: 'Variables', note: 'Independent, dependent, at least two controls.' },
          { label: 'Measurements', note: 'Quantities, apparatus and units; repeats and mean.' },
          { label: 'Results', note: 'Table, graph, trend described with numbers.' },
          { label: 'Evaluate', note: 'One error + effect + improvement with reason.' },
        ],
      },
      phrases: [
        '“The independent variable is …; the dependent variable is …; … is kept constant.”',
        '“This is a random error, which is reduced by repeating and calculating a mean.”',
        '“Using a lid reduces heat loss to the surroundings, so the temperature change is more accurate.”',
        '“As [independent variable] increases, [dependent variable] increases, because …”',
      ],
      mistakes: [
        'Adding only a small amount of base in RP1 — excess is needed to react with all the acid.',
        'Reading the burette from the top instead of the bottom of the meniscus.',
        'Forgetting units on graph axes or drawing a bar chart for continuous data.',
        'Saying “human error” as an evaluation point — name the specific error and its effect.',
      ],
      sources: [AQA_CHEM_PRACTICALS, AQA_COMBINED_PRACTICALS, { label: 'BBC Bitesize: GCSE Combined Science (AQA Trilogy)', url: 'https://www.bbc.co.uk/bitesize/examspecs/z8r997h', note: 'Revision and video summaries for practicals and core topics.' }],
    },
  },
  // ---------------------------------------------------------------------
  // Biology — required practicals
  // ---------------------------------------------------------------------
  {
    id: 'ko-bio-practical-skills',
    subjectId: 'biology',
    paper: 'biology-p1',
    topic: 'Required practicals and investigative skills',
    title: 'Biology required practicals: methods, results and errors',
    keyPoints: [
      'RP1 (Paper 1): use a light microscope to observe, draw and label plant and animal cells. Start on the lowest power, focus with the coarse then fine adjustment, add a magnification scale, and calculate magnification = image size ÷ real size.',
      'RP2 (Paper 1, Biology only): investigate the effect of antiseptics or antibiotics on bacterial growth using agar plates and measuring the zone of inhibition. Work aseptically, keep the lid closed, and repeat for reliability.',
      'RP3 (Paper 1): osmosis in plant tissue. Cut equal potato cylinders, measure their initial mass, place them in a range of salt or sugar concentrations, leave for the same time, dry them, reweigh and calculate percentage change in mass. Plot percentage change against concentration.',
      'RP4 (Paper 1): food tests. Benedict’s test for reducing sugars (heat in a water bath: blue → green → yellow → orange-brown), iodine for starch (orange-brown → blue-black), Biuret for proteins (blue → purple), ethanol emulsion test for lipids (cloudy white emulsion).',
      'RP5 (Paper 1): effect of pH on amylase. Mix starch and amylase at a set temperature, take samples at fixed times onto spotting tiles with iodine, and record the time for the starch to disappear (iodine stays orange-brown) at each pH.',
      'RP6 (Paper 2): light intensity and photosynthesis. Use pondweed (Elodea) in water, count oxygen bubbles or measure the volume of gas collected in a set time with a lamp at different distances, and control temperature, time and sodium hydrogencarbonate concentration.',
      'RP7 (Paper 2): reaction time (the ruler drop test). The person catches a ruler dropped without warning; repeat and calculate a mean; compare with the effect of a distraction or a caffeinated drink. Control the hand used, the ruler position and the catch distance.',
      'RP8 (Paper 2, Biology only): plant responses. Germinate seedlings in the light, then expose them to light from one side or to gravity with a clinostat; record the direction of shoot and root growth. Shoot grows towards light (positive phototropism); root grows towards gravity (positive gravitropism).',
      'RP9 (Paper 2): population size using quadrats and transects. Place quadrats randomly (random number generator), count the species, calculate mean per quadrat, then estimate population = mean × total area ÷ quadrat area. Use a transect to study how distribution changes along a gradient.',
      'RP10 (Paper 2, Biology only): decay of milk. Measure the pH change of fresh milk at different temperatures (e.g. 5 °C, 25 °C, 45 °C) with lipase/bacteria; the lower the pH, the more decay. Control the volume of milk and time.',
    ],
    formulas: ['magnification = image size ÷ real size', 'percentage change in mass = (final mass − initial mass) ÷ initial mass × 100', 'estimated population = mean per quadrat × total area ÷ area of one quadrat', 'rate of reaction = 1 ÷ time taken for the iodine to stay orange-brown'],
    examTip: 'For practical questions, always state the independent, dependent and control variables, the number of repeats and how the mean is used. When evaluating, name the error and its effect (“the potato cylinders had different surface areas, so water could enter at different rates; cut them to the same length and use a cork borer”).',
    keywords: ['microscope', 'magnification', 'aseptic', 'zone of inhibition', 'osmosis', 'percentage change in mass', 'food tests', 'Benedict’s', 'iodine', 'amylase', 'pondweed', 'reaction time', 'phototropism', 'quadrat', 'transect', 'decay'],
    sheet: {
      overview: 'All ten AQA Biology required practicals on one sheet: methods, what to measure, the calculations and the evaluation sentences examiners look for.',
      bigQuestion: 'What do I need to know and write for every AQA Biology required practical?',
      sections: [
        {
          heading: 'Cells and transport (RP1–RP3)',
          icon: 'dna',
          bullets: [
            'RP1 Microscopy: lowest power first → coarse then fine focus → draw with a sharp pencil → label → include a scale bar. Magnification = image size ÷ real size (convert units: 1 mm = 1000 µm).',
            'RP2 Microbiology (Biology only): sterilise the loop, spread the bacteria, place the antiseptic or antibiotic disc, incubate at 25 °C (schools) so harmful bacteria are not encouraged to grow, and measure the zone of inhibition in mm.',
            'RP3 Osmosis: same size potato cylinders, same time, same temperature, equal volumes of solution; blot dry before weighing. Plot percentage change in mass against concentration; where the line crosses zero, the solutions are isotonic.',
          ],
        },
        {
          heading: 'Biochemistry and enzymes (RP4–RP5)',
          icon: 'flask-conical',
          bullets: [
            'RP4 Food tests: always test the food in a clean test tube. Benedict’s needs heating and detects reducing sugars (not sucrose unless it is digested first). Iodine detects starch by turning blue-black.',
            'RP4 Results: Biuret turns purple for protein; the ethanol emulsion test turns cloudy white for lipids. Record the colour change, not just “positive”.',
            'RP5 Amylase: the starch–amylase mixture is kept at the same temperature in a water bath; samples are spotted onto iodine at every 30 seconds until the iodine stays orange-brown (starch has gone).',
            'RP5 Graph: plot the time for starch to disappear against pH; the lowest time is the optimum pH. Repeat and calculate a mean; the rate = 1 ÷ time.',
          ],
        },
        {
          heading: 'Plants, responses and fieldwork (RP6–RP10)',
          icon: 'eye',
          bullets: [
            'RP6 Photosynthesis: control the temperature, time, volume of water and distance from the lamp (measure light intensity with a light meter); count bubbles or collect the gas in a syringe. As distance increases, light intensity falls, so the rate falls.',
            'RP7 Reaction time: use the same ruler drop position, the same hand and the same person measuring; repeat and calculate a mean; compare a calm condition with a distracted condition.',
            'RP8 Plant responses (Biology only): keep seedlings moist, darken them before using light from one side, and record the angle of growth. Shoots are positively phototropic and negatively gravitropic; roots are the opposite.',
            'RP9 Quadrats and transects: use a random number generator for coordinates, take at least 10 quadrats, identify species accurately, and calculate estimated population. A transect is a line or belt along which distribution changes are recorded.',
            'RP10 Decay (Biology only): fresh milk at different temperatures, same volume and same starting pH; measure pH every 24 hours. Lower pH means more decay; the higher the temperature, the faster the decay (until enzymes denature).',
          ],
        },
        {
          heading: 'Writing the answer: variables, data and evaluation',
          icon: 'pen-tool',
          bullets: [
            'Identify the independent variable (what you change), dependent variable (what you measure) and at least two control variables (what you keep the same).',
            'Describe the measurement and apparatus with units (“measure the mass in g using a balance accurate to 0.01 g”).',
            'Explain repeats: “repeat three times and calculate a mean to reduce the effect of random errors”.',
            'Evaluate with an error and its effect, then an improvement: “some potato cylinders had different surface areas, so osmosis happened at different rates; cut them with the same cork borer”.',
          ],
        },
      ],
      terms: [
        { term: 'Independent variable', meaning: 'The variable you change (for example the salt concentration).' },
        { term: 'Dependent variable', meaning: 'The variable you measure (for example the percentage change in mass).' },
        { term: 'Control variable', meaning: 'A variable kept the same so the comparison is fair.' },
        { term: 'Aseptic technique', meaning: 'Working in a way that keeps unwanted microorganisms out (sterile loop, closed lid, no mouth contact).' },
        { term: 'Zone of inhibition', meaning: 'The clear area around a disc where bacteria have been killed or prevented from growing.' },
        { term: 'Isotonic', meaning: 'A solution with the same concentration as the cell contents, so there is no net movement of water.' },
        { term: 'Random sampling', meaning: 'Choosing quadrat positions by chance so the sample is not biased.' },
        { term: 'Random error', meaning: 'Unpredictable variation between readings, reduced by repeating and taking a mean.' },
      ],
      diagram: {
        kind: 'flow',
        title: 'Answer any Biology practical question in five moves',
        note: 'State variables before you describe the data.',
        steps: [
          { label: 'Method in order', note: 'Apparatus, amounts, timing, safety.' },
          { label: 'Variables', note: 'Independent, dependent, controls.' },
          { label: 'Measurements', note: 'What, how, units; repeats and mean.' },
          { label: 'Results', note: 'Table, graph, trend with numbers.' },
          { label: 'Evaluate', note: 'Error + effect + improvement with reason.' },
        ],
      },
      phrases: [
        '“The independent variable is …; the dependent variable is …; … is controlled by …”',
        '“Repeat each measurement three times and calculate a mean to reduce the effect of random errors.”',
        '“As [independent variable] increases, [dependent variable] …, because …”',
        '“This is a source of error because …; it could be improved by …”',
      ],
      mistakes: [
        'Forgetting to blot the potato cylinders dry before weighing in RP3 (water on the surface adds mass).',
        'In RP5, letting the iodine samples dry out and not refreshing them, so the colour change is misread.',
        'In RP9, dropping quadrats where they land instead of using random numbers — this is biased sampling.',
        'Evaluating with “human error” or “not enough time” instead of a specific measurement error.',
      ],
      sources: [AQA_BIO_PRACTICALS, AQA_COMBINED_PRACTICALS, { label: 'BBC Bitesize: GCSE Combined Science (AQA Trilogy)', url: 'https://www.bbc.co.uk/bitesize/examspecs/z8r997h', note: 'Revision and video summaries of key biology practicals.' }],
    },
  },
  // ---------------------------------------------------------------------
  // Physics — required practicals
  // ---------------------------------------------------------------------
  {
    id: 'ko-phys-practical-skills',
    subjectId: 'physics',
    paper: 'physics-p1',
    topic: 'Required practicals and investigative skills',
    title: 'Physics required practicals: methods, results and errors',
    keyPoints: [
      'RP1 (Paper 1): specific heat capacity. Use a metal block with holes for an immersion heater and a thermometer, measure its mass, insulate it well, measure the energy supplied with a joulemeter (or E = P t), record the initial and final temperature, then use c = E ÷ (m Δθ).',
      'RP2 (Paper 1, Physics only): thermal insulators. Wrap identical containers in different materials, fill with hot water at the same starting temperature, record the temperature at set intervals and plot cooling curves. The slowest cooling material is the best insulator.',
      'RP3 (Paper 1): I–V characteristics. Build a circuit with a cell, variable resistor, component (filament lamp, diode or resistor), ammeter in series and voltmeter in parallel. Vary the p.d., record current and plot I against V. Use a variable resistor to change the current; reverse the connections for negative values if asked.',
      'RP4 (Paper 1): resistance. Measure the resistance of a wire at different lengths at constant temperature (turn off the current between readings so the wire does not heat up), then investigate resistors in series and parallel. R = V ÷ I; in series R = R₁ + R₂; in parallel the total is less than the smallest resistor.',
      'RP5 (Paper 1): density. Measure mass with a balance. For a regular solid measure length × width × height; for an irregular solid use a displacement can (or overflow can) and a measuring cylinder; for a liquid measure the mass of the cylinder before and after adding a known volume, then ρ = m ÷ V.',
      'RP6 (Paper 2): force and extension. Hang masses from a spring and record extension with a ruler; plot force against extension. The gradient is the spring constant (F = k e); beyond the limit of proportionality the line curves. Use a safety ruler or clamp to avoid injury if the spring snaps.',
      'RP7 (Paper 2): acceleration. Use a light gate or video to measure acceleration of a trolley on a track, varying the force (masses on a string over a pulley) and then the mass of the trolley with a constant force. Plot a against F (straight line through the origin) and a against 1/m.',
      'RP8 (Paper 2): waves. Measure the frequency, wavelength and speed of waves in a ripple tank (strobe or slow-motion camera, ruler) and in a solid (e.g. a stretched string or a signal generator with a vibration generator). v = f λ; improve accuracy by measuring across several waves.',
      'RP9 (Paper 2, Physics only): reflection and refraction. Use a ray box and a mirror to measure angles of incidence and reflection; use a glass or Perspex block to trace light entering and leaving it, measure the angles and compare the behaviour for different substances.',
      'RP10 (Paper 2): infrared radiation. Use Leslie cubes or similar containers with different surfaces (black, white, shiny, matt) filled with hot water, or an infrared thermometer to measure radiation absorbed by surfaces. Measure temperature at set intervals; dark, matt surfaces emit and absorb infrared radiation faster.',
    ],
    formulas: ['c = E ÷ (m Δθ)', 'ρ = m ÷ V', 'R = V ÷ I', 'F = k × e (force = spring constant × extension)', 'v = f × λ', 'E = P × t (energy transferred = power × time)', 'a = change in velocity ÷ time taken'],
    examTip: 'For every practical: name the independent, dependent and control variables, give the measurement in units, describe how to reduce error (repeat, mean, insulation, small current) and say what the graph shows. In RP4, switching off between readings keeps resistance constant — a favourite exam point.',
    keywords: ['specific heat capacity', 'thermal insulator', 'I–V characteristics', 'resistance', 'density', 'force and extension', 'acceleration', 'waves', 'refraction', 'infrared radiation', 'random error', 'systematic error', 'control variable'],
    sheet: {
      overview: 'All ten AQA Physics required practicals on one sheet: circuit and apparatus set-ups, the key equation for each, the errors and the graph shapes.',
      bigQuestion: 'What do I need to know and write for every AQA Physics required practical?',
      sections: [
        {
          heading: 'Energy and electricity (RP1–RP4)',
          icon: 'zap',
          bullets: [
            'RP1 Specific heat capacity: E = m c Δθ; use a joulemeter or E = P t; insulate the block; stir or wait for the temperature to even out; repeat and calculate a mean. Sources of error: heat loss to surroundings (improved by insulation).',
            'RP2 Thermal insulators (Physics only): same volume of hot water, same starting temperature, same thickness of material; record temperature every minute for 10 minutes; plot cooling curves; the flattest curve is the best insulator.',
            'RP3 I–V characteristics: ammeter in series, voltmeter in parallel; vary p.d. with a variable resistor; record at least 6 pairs of readings. Filament lamp curve = S-shape (resistance rises as temperature rises); diode = current only one way; resistor = straight line.',
            'RP4 Resistance: only the length is varied for the wire test; open the switch between readings so the wire stays at constant temperature; plot R against length (straight line through origin). For combinations, measure total R for series and parallel and compare with theory.',
          ],
        },
        {
          heading: 'Matter, forces and motion (RP5–RP7)',
          icon: 'workflow',
          bullets: [
            'RP5 Density: regular solid → ρ = m ÷ (l × w × h); irregular solid → displacement can and measuring cylinder; liquid → mass of measuring cylinder before and after; 1 g/cm³ = 1000 kg/m³.',
            'RP6 Force and extension: F = k e; add masses gently, wait for the spring to settle, measure extension from the original length; the limit of proportionality is where the line stops being straight.',
            'RP7 Acceleration: light gate measures final speed and time; a = change in velocity ÷ time. Vary force with constant mass, then vary mass with constant force; the trolley track should be tilted slightly to compensate for friction.',
            'RP7 Graphs: a against F is a straight line through the origin (F = m a); a against m curves; a against 1/m is a straight line through the origin.',
          ],
        },
        {
          heading: 'Waves and radiation (RP8–RP10)',
          icon: 'atom',
          bullets: [
            'RP8 Waves: ripple tank → count waves passing a point in 10 s to find frequency, measure wavelength across several waves with a ruler, then v = f λ. Waves in a solid → signal generator, vibration generator, string; measure wavelength and frequency.',
            'RP8 Improvements: use a strobe light to slow the wave pattern; measure across 5 or more waves and divide; repeat and take a mean.',
            'RP9 Reflection and refraction (Physics only): angles are measured from the normal; reflection: angle of incidence = angle of reflection; refraction: the ray bends towards the normal when entering a denser block and away when leaving it.',
            'RP10 Infrared radiation: dark, matt surfaces are good emitters and absorbers; light, shiny surfaces are good reflectors; measure with an infrared thermometer at set intervals and plot a cooling curve for each surface.',
          ],
        },
        {
          heading: 'Errors, precision and evaluation',
          icon: 'triangle-alert',
          bullets: [
            'Random error: unpredictable scatter — reduce with repeats and a mean. Systematic error: every reading shifted the same way (zero error, heat loss) — fix the apparatus or method.',
            'Accuracy: closeness to the true value. Precision: how close readings are to each other (more decimal places on the instrument = greater precision).',
            'Common improvements: insulation (reduce heat loss), lower current or open switch (keep temperature constant), repeat and mean (random error), use a light gate (remove human reaction time).',
            'Always link the error to its effect: “heat loss to the surroundings means the temperature rise is smaller, so the calculated specific heat capacity is too large”.',
          ],
        },
      ],
      terms: [
        { term: 'Independent variable', meaning: 'The variable you change (for example the length of the wire).' },
        { term: 'Dependent variable', meaning: 'The variable you measure (for example the resistance).' },
        { term: 'Control variable', meaning: 'A variable kept the same to make the test fair (for example temperature).' },
        { term: 'Systematic error', meaning: 'An error that shifts every reading in the same direction (for example heat loss, zero error).' },
        { term: 'Random error', meaning: 'Unpredictable variation between readings, reduced by repeats and a mean.' },
        { term: 'Limit of proportionality', meaning: 'The point beyond which extension is no longer directly proportional to force.' },
        { term: 'Normal', meaning: 'A line drawn at 90° to the surface; angles in reflection and refraction are measured from it.' },
        { term: 'Precision', meaning: 'How close repeated measurements are to each other; finer scale divisions give greater precision.' },
      ],
      diagram: {
        kind: 'flow',
        title: 'Answer any Physics practical question in five moves',
        note: 'Link every error to its effect on the result.',
        steps: [
          { label: 'Set-up + method', note: 'Apparatus, circuit or stand, steps in order.' },
          { label: 'Variables', note: 'Independent, dependent, controls.' },
          { label: 'Measurements', note: 'Instrument, quantity, units; repeats and mean.' },
          { label: 'Data + graph', note: 'Table, axes, line of best fit, trend.' },
          { label: 'Evaluate', note: 'Error + direction of effect + improvement.' },
        ],
      },
      phrases: [
        '“The independent variable is …; the dependent variable is …; … is kept constant by …”',
        '“Heat lost to the surroundings means the temperature rise is too small, so the calculated value of c is too large.”',
        '“Opening the switch between readings keeps the temperature of the wire constant, so resistance depends only on length.”',
        '“Repeating and calculating a mean reduces the effect of random errors.”',
      ],
      mistakes: [
        'Putting the voltmeter in series or the ammeter in parallel — both give wrong readings.',
        'Leaving the current on in RP4, so the wire heats up and its resistance changes.',
        'Measuring the angles in reflection or refraction from the surface instead of from the normal.',
        'Forgetting units on the axes or saying “it is inaccurate” without naming the specific error and its effect.',
      ],
      sources: [AQA_PHYS_PRACTICALS, AQA_COMBINED_PRACTICALS, { label: 'BBC Bitesize: GCSE Combined Science (AQA Trilogy)', url: 'https://www.bbc.co.uk/bitesize/examspecs/z8r997h', note: 'Revision and video summaries of physics practicals.' }],
    },
  },
  // ---------------------------------------------------------------------
  // Spanish — Grade 9 toolkit
  // ---------------------------------------------------------------------
  {
    id: 'ko-spanish-grade9-toolkit',
    subjectId: 'spanish',
    paper: 'spanish-p1',
    topic: 'Grade 9 toolkit: speaking, writing and tenses',
    title: 'Spanish Grade 9 toolkit: speaking, writing and key tenses',
    keyPoints: [
      'Edexcel 1SP1 has four papers, each worth 25%: Speaking, Listening, Reading and Writing. The six themes are My personal world; Lifestyle and wellbeing; My neighbourhood; Media and technology; Studying and my future; Travel and tourism. The Writing paper is 1 hour 15 (Foundation) or 1 hour 20 (Higher); Speaking is 7–9 minutes (Foundation) or 10–12 minutes (Higher), each with 15 minutes’ preparation.',
      'Grade 9 answers use at least three time frames naturally: present, preterite (completed past), imperfect (habitual past or description), near future (ir a + infinitive), simple future and conditional. Add the perfect tense (he/has/ha + -ado/-ido) and the present continuous (estar + gerund) where they fit.',
      'Extend every opinion with a reason and an example: “Me encanta escuchar música porque me relaja, sobre todo cuando voy al instituto en autobús.” Then add a contrast: “sin embargo”, “aunque”, “por otro lado”, “a pesar de que”.',
      'Learn fixed structures that lift the grade: “lo que más me gusta es…”, “desde hace tres años”, “me gustaría + infinitive”, “si tuviera la oportunidad, …”, “ojalá + subjunctive”, “es importante que + subjunctive”, “acabo de + infinitive”, “suelo + infinitive”.',
      'Use direct object pronouns (lo, la, los, las), comparatives (“más … que”, “tan … como”) and superlatives (“el más …”), and avoid repeating the same adjective by varying vocabulary (estupendo, fenomenal, decepcionante, agobiante, imprescindible).',
      'Speaking: in the role play, use polite forms (¿podría…?, querría…, me gustaría…) and ask a question when the prompt needs one. In the photo card, describe what you see (present continuous), speculate (parece que, quizás, tal vez) and give opinions with reasons. In the general conversation, give extended answers and ask “¿Y tú? ¿Qué opinas?”.',
      'Writing: plan each bullet point with a tense and an opinion; write 2–3 linked sentences for each bullet, and check gender agreement, adjective endings, verb endings and accents. Aim for a clear introduction, developed paragraphs and a conclusion with a “Me gustaría…” or “En el futuro…” phrase.',
      'Grade 9 accuracy: check that the verb matches the subject (soy / es / somos), that gustar agrees with the thing liked (me gusta el cine; me gustan los libros), and that the preterite and imperfect are not mixed up. Use accents correctly: qué, cómo, sí (yes) vs si (if), él vs el, está vs esta.',
    ],
    formulas: [
      'preterite regular endings: -é, -aste, -ó, -amos, -asteis, -aron (hablar); -í, -iste, -ió, -imos, -isteis, -ieron (comer/vivir)',
      'imperfect endings: -aba, -abas, -aba, -ábamos, -abais, -aban (hablar); -ía, -ías, -ía, -íamos, -íais, -ían (comer/vivir)',
      'near future: ir (present) + a + infinitive — voy a estudiar',
      'perfect: he/has/ha/hemos/habéis/han + past participle (-ado / -ido)',
      'conditional: infinitive + -ía, -ías, -ía, -íamos, -íais, -ían — me gustaría viajar',
      'subjunctive trigger phrases: ojalá…, es importante que…, es necesario que…, aunque…, para que…',
    ],
    examTip: 'In writing and speaking, aim for one “wow” phrase in every paragraph: a subordinate clause with “porque”, “cuando” or “aunque”, a past-tense anecdote and a future or conditional sentence. In the exam, spend five minutes planning the tenses for each bullet before you write.',
    keywords: ['present tense', 'preterite', 'imperfect', 'near future', 'simple future', 'conditional', 'perfect tense', 'subjunctive', 'opinions with reasons', 'connectives', 'direct object pronouns', 'comparatives', 'photo card', 'role play', 'general conversation'],
    sheet: {
      overview: 'The structures, tenses and phrases that turn a secure pass into a Grade 9 in Spanish writing and speaking.',
      bigQuestion: 'How do I show range, complexity and accuracy in Spanish speaking and writing?',
      sections: [
        {
          heading: 'Time frames that impress',
          icon: 'clock',
          bullets: [
            'Present: “Vivo en una ciudad pequeña y estudio en un instituto cerca de mi casa.”',
            'Preterite (completed past): “El verano pasado fui a España con mi familia y visité la Sagrada Familia.”',
            'Imperfect (what things were like / used to): “Cuando era pequeño, solía jugar al fútbol todos los sábados.”',
            'Near future: “Este fin de semana voy a estudiar para los exámenes con mis amigos.”',
            'Conditional + infinitive: “Me gustaría viajar por Sudamérica después del instituto.”',
          ],
        },
        {
          heading: 'Opinions with reasons and contrast',
          icon: 'message-square',
          bullets: [
            '“En mi opinión, … porque …”, “Personalmente, creo que … ya que …”, “Me parece que … pero …”.',
            'Contrast: “sin embargo”, “por otro lado”, “aunque”, “a pesar de que”.',
            'Strong reactions: “me encanta”, “me apasiona”, “lo paso fatal”, “me agobia”, “me da miedo”, “me hace sentir…”',
            'Add examples and detail: “por ejemplo”, “sobre todo”, “además”, “incluso”, “cada vez más”.',
          ],
        },
        {
          heading: 'Complex structures for the top band',
          icon: 'sparkles',
          bullets: [
            'Subjunctive triggers: “Ojalá llueva menos en verano.” “Es importante que reciclemos más.” “Aunque sea difícil, voy a intentarlo.”',
            'Conditional sentences: “Si tuviera más tiempo, aprendería a tocar la guitarra.” “Si apruebo todos los exámenes, celebraré con mi familia.”',
            'Perfect and continuous: “Últimamente he leído muchos libros en español.” “Estoy intentando mejorar mi pronunciación.”',
            'Pronouns and comparisons: “Lo uso todos los días.” “Es más sano que la comida rápida.” “Es el mejor lugar que he visitado.”',
            'Time phrases: “desde hace dos años”, “hace tres meses”, “dentro de poco”, “de vez en cuando”.',
          ],
        },
        {
          heading: 'Speaking exam moves',
          icon: 'users',
          bullets: [
            'Role play: use “¿podría…?” and “querría…” for requests; ask questions like “¿A qué hora sale el tren?” when prompted.',
            'Photo card: describe (veo, hay, están), speculate (parece que, tal vez, quizás) and link to your own experience (en mi caso, yo también, nunca lo he hecho).',
            'General conversation: answer, extend with a reason and an example, then ask the examiner “¿Y tú?” or “¿Qué opinas?”.',
            'If you are unsure: use repair phrases (“¿Puedes repetir, por favor?”, “No estoy seguro, pero creo que…”) and keep speaking.',
          ],
        },
        {
          heading: 'Accuracy checks that protect the grade',
          icon: 'check-check',
          bullets: [
            'Gustar agrees with the thing: “Me gusta el cine” but “Me gustan los deportes”.',
            'Present vs preterite endings: -o (I) vs -ó (he/she); -a (she) vs -á (future).',
            'Accents change meaning: sí/si, qué/que, cómo/como, él/el, está/esta, más/mas.',
            'Adjective agreement: “una película interesante”, “unos libros interesantes”, “las ciudades más grandes”.',
            'Keep to the word limit and answer every bullet point — an unfinished piece costs more marks than a simple one, so check your plan before you write.',
          ],
        },
      ],
      terms: [
        { term: 'Preterite', meaning: 'Past tense for completed actions (“fui”, “comí”, “estudié”).' },
        { term: 'Imperfect', meaning: 'Past tense for descriptions, habits and “was going to” (“era”, “jugaba”, “hacía”).' },
        { term: 'Near future', meaning: 'ir + a + infinitive: “voy a viajar” = I am going to travel.' },
        { term: 'Conditional', meaning: '“would”: me gustaría, viajaría, podríamos.' },
        { term: 'Subjunctive', meaning: 'A verb form used after wishes and impersonal statements: ojalá apruebe, es importante que estudies.' },
        { term: 'Porque / ya que / como', meaning: 'Connectives meaning “because”; use them to add reasons.' },
        { term: 'Sin embargo', meaning: 'However; a contrast connective for balancing opinions.' },
        { term: 'Lo que más me gusta es…', meaning: 'What I like most is…; a high-scoring opener for opinions.' },
      ],
      diagram: {
        kind: 'layers',
        title: 'Build a Grade 9 paragraph, layer by layer',
        note: 'Each layer adds marks — aim for all five in every bullet point.',
        layers: [
          { label: 'Opinion', note: '“En mi opinión, el reciclaje es imprescindible…”' },
          { label: 'Reason', note: '“…porque protege el medio ambiente.”' },
          { label: 'Example + tense', note: '“Por ejemplo, el año pasado empezamos un proyecto en el instituto.”' },
          { label: 'Contrast or complication', note: '“Sin embargo, algunas personas todavía no lo hacen.”' },
          { label: 'Future / wish', note: '“Ojalá el gobierno tome más medidas en el futuro.”' },
        ],
      },
      phrases: [
        '“Lo que más me gusta de… es… porque…”',
        '“Si tuviera la oportunidad, me gustaría…”',
        '“Aunque es difícil, creo que es importante que…”',
        '“El año pasado fui a… y me pareció…”',
        '“En mi opinión, deberíamos… para que…”',
      ],
      mistakes: [
        'Using the preterite for descriptions and habits that need the imperfect (“Cuando era niño, jugaba…” not “jugué”).',
        'Forgetting that gustar agrees with the thing liked (me gustan las series, not me gusta las series).',
        'Writing a list of short sentences with the same opener instead of developing each point with a reason and example.',
        'Missing accents that change the meaning of a verb (hablo vs habló).',
      ],
      sources: [
        {
          label: 'Pearson Edexcel GCSE Spanish (2024) 1SP1 specification',
          url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/Spanish/2024/specification-and-sample-assessments/gq000027-gcse-spanish-specification-2024-issue-2.pdf',
          note: 'Themes, paper formats, marks and assessment objectives for first assessment 2026.',
        },
        {
          label: 'BBC Bitesize: GCSE Spanish',
          url: 'https://www.bbc.co.uk/bitesize/subjects/z4dqxnb',
          note: 'Grammar, vocabulary and topic revision with audio and exam-board guides.',
        },
      ],
    },
  },
  // ---------------------------------------------------------------------
  // Religious Studies — Grade 9 evaluated answers
  // ---------------------------------------------------------------------
  {
    id: 'ko-rs-grade9-toolkit',
    subjectId: 'religious-studies',
    paper: 'religious-studies-p2',
    topic: 'Grade 9 toolkit: 12-mark evaluated answers',
    title: 'Grade 9 toolkit: 12-mark evaluated answers (RS)',
    keyPoints: [
      'Both AQA 8062 papers finish each five-part question with a 12-mark “Evaluate this statement” question (1, 1, 4, 6, 12 marks per theme). You must give a reasoned, developed answer that reaches a justified conclusion and considers different viewpoints, including non-religious views where they are relevant.',
      'The 12-mark question is marked by levels of response: AO1 (knowledge and understanding of religion and belief, 6 marks) and AO2 (analysis and evaluation, 6 marks). Top-band answers show accurate, relevant knowledge and a sustained, logical evaluation that weighs arguments against each other.',
      'Plan before you write: define the key term in the statement, decide your overall judgement, then choose two arguments for the statement and two against, each with a religious teaching and a source of authority.',
      'Develop every paragraph with the same chain: state the argument → give a religious teaching or source of authority → explain what it means → apply it to the statement → link back to the question.',
      'Use specific sources of authority: Bible passages (for Christianity), the Qur’an and Hadith (for Islam), Church teaching (for example the Magisterium, papal encyclicals), and the example of Jesus or the Prophet Muhammad. Named scholars, denominations and key terms add precision.',
      'Include non-religious viewpoints such as humanism, utilitarianism, situation ethics or scientific explanations where they help the debate, and explain why religious believers might agree or disagree with them.',
      'A Grade 9 conclusion is not a repeat of the introduction: it weighs which arguments are stronger and why, answers the exact wording of the statement (“I disagree to a large extent because…”), and may offer a nuanced final position.',
      'AO1 accuracy matters: use key terms correctly (agape, sanctity of life, dominion, stewardship, khilafah, ummah, shari’ah, hadith, tawhid, fitrah), do not misquote scripture, and keep every point relevant to the statement. SPaG is also assessed on Component 1 (6 marks) and Component 2 (3 marks).',
    ],
    formulas: [
      'Each theme: 1 + 1 + 4 + 6 + 12 = 24 marks',
      '12-mark question: AO1 6 marks (knowledge) + AO2 6 marks (analysis and evaluation)',
      'Component 1: 1 h 45 min · 96 marks + 6 SPaG · 50% of GCSE',
      'Component 2: 1 h 45 min · 96 marks + 3 SPaG · 50% of GCSE',
    ],
    examTip: 'For the 12-mark question, write about 4–5 developed paragraphs plus a conclusion, in about 15–18 minutes. Use the words of the statement in every paragraph. Do not save all your evaluation for the end: weigh each argument as you go, then judge clearly in the conclusion.',
    keywords: ['AO1', 'AO2', 'levels of response', 'evaluation', 'justified conclusion', 'source of authority', 'scripture', 'magisterium', 'Qur’an', 'Hadith', 'humanism', 'utilitarianism', 'agape', 'sanctity of life', 'stewardship'],
    sheet: {
      overview: 'How to turn your knowledge into a top-band 12-mark evaluation: precise sources of authority, chains of reasoning, balanced arguments and a justified judgement.',
      bigQuestion: 'How do I plan and write a Grade 9 answer to “Evaluate this statement” in Religious Studies?',
      sections: [
        {
          heading: 'What the examiner rewards',
          icon: 'target',
          bullets: [
            'AO1 (6 marks): accurate, relevant knowledge with clear understanding of religion and belief, including sources of authority.',
            'AO2 (6 marks): sustained analysis and evaluation — weighing arguments, comparing viewpoints and reaching a justified conclusion.',
            'Top-band answers are logical and well structured: each paragraph advances the argument instead of listing facts.',
            'The best answers answer the exact statement (for example “to a large extent”, “partly”, “I disagree because…”), not just the topic in general.',
          ],
        },
        {
          heading: 'Plan in three minutes',
          icon: 'list',
          bullets: [
            'Underline the key term and the claim in the statement (for example “sanctity of life”, “the best way to reduce crime is…”, “forgiveness”).',
            'Decide your judgement now: agree, disagree or partly agree, and why.',
            'Choose two arguments for and two against; for each, name one religious teaching and one source of authority.',
            'Add one non-religious view (humanism, utilitarianism, situation ethics) and say how it supports or challenges religion.',
          ],
        },
        {
          heading: 'A Grade 9 paragraph recipe',
          icon: 'layers',
          bullets: [
            'Point: “One reason some Christians agree with the statement is…”',
            'Evidence: “This is shown in the Bible when Jesus said… (Matthew 25), which teaches…”',
            'Explanation: “This means that…”, “For Christians, this is important because…”, “A Catholic would apply this by…”',
            'Application: link directly back to the statement (“Therefore, this supports the view that…”).',
          ],
        },
        {
          heading: 'Sources of authority to use accurately',
          icon: 'book-open',
          bullets: [
            'Christianity: the Bible (four Gospels, Sermon on the Mount, the Decalogue, 1 Corinthians 13 on love), Jesus as a role model, and Church teaching (for example the Catechism, papal encyclicals, the Magisterium).',
            'Islam: the Qur’an (the word of God), the Hadith and Sunnah (the words and actions of the Prophet), shari’ah law, the Ummah and the Mosque; key terms such as tawhid, khilafah and akhirah.',
            'Christian practices and ethics: agape, sanctity of life, stewardship, dominion, situation ethics (Fletcher), just war theory (Aquinas), forgiveness and reconciliation.',
            'Non-religious and ethical views: humanism (reason and human welfare), utilitarianism (greatest happiness for the greatest number), relativism and scientific explanations.',
          ],
        },
        {
          heading: 'Writing the conclusion that gets the top band',
          icon: 'check-check',
          bullets: [
            'Weigh, don’t repeat: “Although the Qur’an strongly supports…, this argument depends on…, whereas the view that… is stronger because…”',
            'Answer the wording of the statement directly: “Overall, I disagree to a large extent because…”',
            'Give a clear, justified final judgement; you do not need to agree with one religion, but you must explain your reasoning.',
            'Spend the last two minutes checking key terms, scripture references and SPaG.',
          ],
        },
      ],
      terms: [
        { term: 'AO1', meaning: 'Knowledge and understanding of religion and belief, including sources of authority.' },
        { term: 'AO2', meaning: 'Analysis and evaluation: developing arguments, comparing views and reaching a justified conclusion.' },
        { term: 'Agape', meaning: 'Unconditional, selfless love, central to Christian ethics.' },
        { term: 'Sanctity of life', meaning: 'The belief that life is sacred and holy, so humans should not take it.' },
        { term: 'Stewardship', meaning: 'The belief that humans are responsible for caring for the world on God’s behalf.' },
        { term: 'Khilafah', meaning: 'The Islamic belief that humans are trustees or stewards of the Earth.' },
        { term: 'Shari’ah', meaning: 'Islamic law derived from the Qur’an, Hadith and scholarly reasoning.' },
        { term: 'Utilitarianism', meaning: 'The ethical theory that the right action produces the greatest good for the greatest number.' },
      ],
      diagram: {
        kind: 'flow',
        title: 'The 12-mark answer from start to finish',
        note: 'About 15–18 minutes. Keep returning to the wording of the statement.',
        steps: [
          { label: 'Define + judge', note: 'Define the key term; state your overall view.' },
          { label: 'Argue FOR', note: 'Two paragraphs: teaching + source + application.' },
          { label: 'Argue AGAINST', note: 'Two paragraphs: teaching + source + application.' },
          { label: 'Non-religious view', note: 'Humanism or utilitarianism — agree or challenge.' },
          { label: 'Weigh + conclude', note: 'Say which arguments are stronger and why.' },
        ],
      },
      phrases: [
        '“Evaluate this statement: ‘…’” — “Overall, I agree/disagree to a large extent because…”',
        '“This is supported by the Qur’an, which teaches that…”',
        '“A Catholic might disagree because… This is because the Catechism teaches…”',
        '“However, a humanist would argue that…, which challenges the religious view because…”',
        '“On balance, the stronger argument is… because…”',
      ],
      mistakes: [
        'Describing religious beliefs without evaluating them — AO2 needs weighing, not just description.',
        'Giving a one-sided answer with no arguments against your own view.',
        'Quoting a source without explaining what it means or how it applies to the statement.',
        'A conclusion that just repeats the introduction instead of making a justified judgement.',
        'Using a key term or scripture reference inaccurately (for example mixing up tawhid and shirk).',
      ],
      sources: [AQA_RS_AT_A_GLANCE, AQA_RS_PAPER2_MARK_SCHEME],
    },
  },
];
