// Curated external revision resources. Links point to Physics & Maths Tutor
// (PMT), whose past papers, revision notes and English context notes are free
// to use. Keystone is not affiliated with PMT; always check the board and tier.

export type ResourceKind = 'Past papers' | 'Revision notes' | 'Context notes' | 'Formula sheet';

export interface RevisionResource {
  id: string;
  subjectId: string;
  title: string;
  kind: ResourceKind;
  url: string;
  description: string;
  board?: string;
  /** Set texts this resource applies to (English Literature). Empty means all. */
  texts?: string[];
  /** Short original context notes to help plan essays and explain the "why". */
  quickNotes?: string[];
}

const PMT = 'Physics & Maths Tutor';

export const REVISION_RESOURCES: RevisionResource[] = [
  // ----------------------------- sciences & maths -----------------------------
  {
    id: 'pmt-biology-papers',
    subjectId: 'biology',
    title: 'GCSE Biology past papers and mark schemes',
    kind: 'Past papers',
    board: 'AQA · Edexcel · OCR · Eduqas',
    url: 'https://physicsandmathstutor.com/past-papers/gcse-biology/',
    description: 'Past papers, mark schemes and examiner reports by board and paper.',
  },
  {
    id: 'pmt-biology-notes',
    subjectId: 'biology',
    title: 'GCSE Biology revision notes',
    kind: 'Revision notes',
    board: 'AQA · Edexcel · OCR',
    url: 'https://physicsandmathstutor.com/biology-revision/',
    description: 'Topic notes, diagrams and summary questions matched to each board.',
  },
  {
    id: 'pmt-chemistry-papers',
    subjectId: 'chemistry',
    title: 'GCSE Chemistry past papers and mark schemes',
    kind: 'Past papers',
    board: 'AQA · Edexcel · OCR · Eduqas',
    url: 'https://physicsandmathstutor.com/past-papers/gcse-chemistry/',
    description: 'Past papers, mark schemes and examiner reports by board and paper.',
  },
  {
    id: 'pmt-chemistry-notes',
    subjectId: 'chemistry',
    title: 'GCSE Chemistry revision notes',
    kind: 'Revision notes',
    board: 'AQA · Edexcel · OCR',
    url: 'https://physicsandmathstutor.com/chemistry-revision/',
    description: 'Topic notes, required practicals and worked examples by board.',
  },
  {
    id: 'pmt-physics-papers',
    subjectId: 'physics',
    title: 'GCSE Physics past papers and mark schemes',
    kind: 'Past papers',
    board: 'AQA · Edexcel · OCR',
    url: 'https://physicsandmathstutor.com/past-papers/gcse-physics/',
    description: 'Past papers, mark schemes and examiner reports by board and paper.',
  },
  {
    id: 'pmt-physics-notes',
    subjectId: 'physics',
    title: 'GCSE Physics revision notes and equations',
    kind: 'Revision notes',
    board: 'AQA · Edexcel · OCR',
    url: 'https://physicsandmathstutor.com/physics-revision/',
    description: 'Topic notes, equation practice and required practicals by board.',
  },
  {
    id: 'pmt-combined-papers',
    subjectId: 'combined-science',
    title: 'GCSE Combined Science past papers and mark schemes',
    kind: 'Past papers',
    board: 'AQA · Edexcel · OCR',
    url: 'https://physicsandmathstutor.com/past-papers/gcse-science/',
    description: 'Combined Science papers, mark schemes and examiner reports by board.',
  },
  {
    id: 'pmt-maths-papers',
    subjectId: 'mathematics',
    title: 'GCSE Maths past papers and mark schemes',
    kind: 'Past papers',
    board: 'AQA · Edexcel · OCR',
    url: 'https://physicsandmathstutor.com/past-papers/gcse-maths/',
    description: 'Foundation and Higher papers with mark schemes and grade boundaries.',
  },
  {
    id: 'pmt-maths-notes',
    subjectId: 'mathematics',
    title: 'GCSE Maths revision notes and worksheets',
    kind: 'Revision notes',
    board: 'AQA · Edexcel · OCR',
    url: 'https://physicsandmathstutor.com/maths-revision/',
    description: 'Worked examples, topic questions and practice worksheets by grade.',
  },
  // ----------------------------- English Literature -----------------------------
  {
    id: 'pmt-eng-lit-papers',
    subjectId: 'english-literature',
    title: 'GCSE English Literature past papers and mark schemes',
    kind: 'Past papers',
    board: 'AQA · Edexcel · OCR',
    url: 'https://physicsandmathstutor.com/past-papers/gcse-english-literature/',
    description: 'Past papers by board and paper, with mark schemes and sample answers.',
  },
  {
    id: 'pmt-eng-lit-revision',
    subjectId: 'english-literature',
    title: 'GCSE English Literature revision hub',
    kind: 'Revision notes',
    board: 'AQA · Edexcel',
    url: 'https://physicsandmathstutor.com/english-revision/',
    description: 'Text guides, context notes, key quotations and essay guides by board.',
  },
  {
    id: 'pmt-ctx-macbeth',
    subjectId: 'english-literature',
    title: 'Macbeth context and revision notes',
    kind: 'Context notes',
    board: 'AQA',
    url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/macbeth/',
    description: 'PMT context notes, plot, characters, themes and key quotations for Macbeth.',
    texts: ['Macbeth'],
    quickNotes: [
      'Jacobean England: James I believed in the Divine Right of Kings, so murdering a king was a crime against God and the natural order.',
      'Witchcraft was feared and prosecuted; the witches’ prophecies tempt Macbeth into acting on ambition.',
      'Use context to explain the writer’s purpose: Shakespeare warns that unchecked ambition destroys the individual and the country.',
    ],
  },
  {
    id: 'pmt-ctx-carol',
    subjectId: 'english-literature',
    title: 'A Christmas Carol context and revision notes',
    kind: 'Context notes',
    board: 'AQA',
    url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/a-christmas-carol/',
    description: 'PMT context notes, stave summaries, character guides and key quotations.',
    texts: ['A Christmas Carol'],
    quickNotes: [
      '1843 London: the Poor Law (1834) forced the poor into workhouses, and Malthus argued that charity encouraged overpopulation.',
      'Dickens’s father was imprisoned for debt, so he knew poverty and child labour first-hand.',
      'Use context to show Dickens’s purpose: he wanted readers to accept social responsibility and help the poor.',
    ],
  },
  {
    id: 'pmt-ctx-inspector',
    subjectId: 'english-literature',
    title: 'An Inspector Calls context and revision notes',
    kind: 'Context notes',
    board: 'AQA · Edexcel',
    url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/an-inspector-calls/',
    description: 'PMT context notes, character guides, themes and key quotations for An Inspector Calls.',
    texts: ['An Inspector Calls'],
    quickNotes: [
      'Set in 1912: rigid class divisions, few rights for women and no welfare state to protect the poor.',
      'Written in 1945: after two world wars, Priestley wanted a fairer society built on collective responsibility.',
      'Use context through dramatic irony: the Birlings’ confident 1912 opinions are proved wrong by the audience’s knowledge of the Titanic and war.',
    ],
  },
  {
    id: 'pmt-ctx-power-conflict',
    subjectId: 'english-literature',
    title: 'Power and Conflict poetry revision notes',
    kind: 'Context notes',
    board: 'AQA',
    url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/power-and-conflict/',
    description: 'PMT guides to all 15 poems, with context, themes and comparison ideas.',
    texts: ['Power and Conflict'],
    quickNotes: [
      'Link each poem to its context: Romantic rebellion against tyranny (Ozymandias, London), the Crimean War (Charge of the Light Brigade) or the horror of the trenches (Exposure).',
      'Modern conflict poems explore trauma after the event (Remains), family separation (Poppies, Kamikaze) and the power of identity and heritage (Checking Out Me History, The Émigrée).',
      'In the comparison question, compare ideas and methods directly; context should support your argument, not replace it.',
    ],
  },
  {
    id: 'pmt-ctx-romeo',
    subjectId: 'english-literature',
    title: 'Romeo and Juliet context and revision notes',
    kind: 'Context notes',
    board: 'AQA',
    url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/romeo-and-juliet/',
    description: 'PMT context notes, character guides, themes and key quotations for Romeo and Juliet.',
    texts: ['Romeo and Juliet'],
    quickNotes: [
      'Elizabethan England: daughters were expected to obey their fathers, and marriage was often arranged to protect family status.',
      'The feud between the Montagues and Capulets shows how inherited hatred destroys the young.',
      'Shakespeare presents fate through the Prologue and Romeo’s fear that “some consequence yet hanging in the stars” will begin with the ball.',
    ],
  },
  {
    id: 'pmt-ctx-jekyll',
    subjectId: 'english-literature',
    title: 'Dr Jekyll and Mr Hyde context and revision notes',
    kind: 'Context notes',
    board: 'AQA',
    url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/dr-jekyll-and-mr-hyde',
    description: 'PMT context notes, chapter summaries, character guides and key quotations.',
    texts: ['The Strange Case of Dr Jekyll and Mr Hyde'],
    quickNotes: [
      'Victorian Britain prized respectability and reputation, so many people kept a strict public and private self.',
      'Darwin’s ideas about evolution and new scientific experiments raised fears about the animal side of human nature.',
      'Stevenson presents duality as inside every person (“I was radically both”), not simply as two separate men.',
    ],
  },
  // ----------------------------- English Language & others -----------------------------
  {
    id: 'pmt-eng-lang-papers',
    subjectId: 'english-language',
    title: 'GCSE English Language past papers and mark schemes',
    kind: 'Past papers',
    board: 'AQA · Edexcel · OCR',
    url: 'https://physicsandmathstutor.com/past-papers/gcse-english-language/',
    description: 'Past papers by board and paper, with mark schemes and examiner reports.',
  },
  {
    id: 'pmt-history-papers',
    subjectId: 'history',
    title: 'GCSE History past papers and mark schemes',
    kind: 'Past papers',
    board: 'AQA · Edexcel · OCR',
    url: 'https://physicsandmathstutor.com/past-papers/gcse-history',
    description: 'Past papers, mark schemes and examiner reports by board, paper and option.',
  },
  {
    id: 'pmt-cs-papers',
    subjectId: 'computer-science',
    title: 'GCSE Computer Science past papers and mark schemes',
    kind: 'Past papers',
    board: 'OCR · AQA · Edexcel',
    url: 'https://physicsandmathstutor.com/past-papers/gcse-computer-science',
    description: 'Past papers and mark schemes for GCSE Computer Science by board.',
  },
  {
    id: 'pmt-hub',
    subjectId: 'all',
    title: 'Physics & Maths Tutor past papers',
    kind: 'Past papers',
    url: 'https://physicsandmathstutor.com/past-papers/',
    description: 'Browse every GCSE and IGCSE subject on Physics & Maths Tutor.',
  },
];

export const RESOURCE_PROVIDER = PMT;

/** Resources for the student's own subjects, filtered by English set texts when chosen. */
export function resourcesForSubjects(visibleSubjectIds: string[], setTexts: string[] = []): RevisionResource[] {
  const ids = new Set(visibleSubjectIds);
  const selected = setTexts.map((t) => t.toLowerCase());
  return REVISION_RESOURCES.filter((r) => {
    if (r.subjectId !== 'all' && !ids.has(r.subjectId)) return false;
    if (r.subjectId === 'all') return false;
    if (r.texts && r.texts.length > 0 && selected.length > 0) {
      return r.texts.some((t) => selected.includes(t.toLowerCase()));
    }
    return true;
  });
}
