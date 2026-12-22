// Evidence-based study techniques. School-neutral: every tip in Keystone works
// for any school, any GCSE or Cambridge National course and any exam board.
import type { StudyTechnique } from './schema';

export const STUDY_TECHNIQUES: StudyTechnique[] = [
  {
    id: 'retrieval-practice',
    name: 'Retrieval practice (self-quizzing)',
    summary:
      'Try to recall an answer from memory before you check it. The effort of pulling it out of memory is what makes it stick.',
    steps: [
      'Pick a fact or question from your Knowledge Organiser or flashcards.',
      'Cover the answer and say or write it without looking.',
      'Check against the correct answer and mark it right or wrong.',
      'Come back to the wrong ones sooner. Look, Cover, Write, Check is a simple way to do this.',
    ],
    bestFor: ['All subjects', 'Sciences', 'History dates and key terms', 'Languages vocabulary'],
    evidence:
      'Roediger & Karpicke (2006) found that testing improved long-term retention more than re-reading. Dunlosky et al. (2013) rated practice testing as high utility.',
  },
  {
    id: 'spaced-practice',
    name: 'Spaced practice',
    summary:
      'Spread the same topic over several days and weeks instead of doing it all in one night. Each reminder after a short gap makes the memory stronger.',
    steps: [
      'Split revision into short daily sessions (20–40 minutes) rather than one long cram.',
      'Revisit each topic after 1 day, then 3 days, then a week, then two weeks.',
      'Let your flashcard scheduler and Keystone’s daily goal decide what is due today.',
      'Keep a small daily habit, even on busy school days.',
    ],
    bestFor: ['All subjects', 'Long-term exam revision', 'Vocabulary and definitions'],
    evidence:
      'Cepeda et al. (2006) found that spaced study improved retention compared with massed study. Dunlosky et al. (2013) rated distributed practice as high utility.',
  },
  {
    id: 'interleaving',
    name: 'Interleaving',
    summary:
      'Mix different topics or question types in one session instead of practising one type for an hour. It feels harder, but it helps you choose the right method in the exam.',
    steps: [
      'Use Keystone Smart Mix, or make a short deck of cards from two or three topics.',
      'For Maths, mix question types from different topics rather than 10 of the same.',
      'When you get one wrong, ask: “Why was this method right and the other one wrong?”',
      'Keep new topics separate at first, then mix them once you can do each one.',
    ],
    bestFor: ['Maths', 'Sciences calculations', 'Physics equations', 'Chemistry calculations'],
    evidence:
      'Rohrer & Taylor (2007) found mixed practice improved learning of maths problem types. Dunlosky et al. (2013) rated interleaved practice as moderate utility: promising, especially for problem-solving.',
  },
  {
    id: 'elaboration',
    name: 'Elaboration and self-explanation',
    summary:
      'Explain how and why an answer is right, in your own words, and link it to something you already know.',
    steps: [
      'After answering a question, ask “Why is that true?” and write one sentence.',
      'Explain the idea out loud to a friend, parent or empty chair.',
      'Ask the AI Tutor to check your explanation or give a worked example.',
      'Connect the new fact to an earlier topic, for example a chemistry reaction to energy changes.',
    ],
    bestFor: ['Sciences', 'History essays', 'English analysis', 'Evaluating sources'],
    evidence:
      'Dunlosky et al. (2013) rated elaborative interrogation and self-explanation as moderate utility.',
  },
  {
    id: 'dual-coding',
    name: 'Dual coding',
    summary:
      'Pair words with a simple diagram, timeline or sketch. Two ways of storing the idea gives you two ways to remember it.',
    steps: [
      'Turn a process into a quick sketch or flow chart, for example the heart or a titration.',
      'Draw a timeline for History topics like Medicine in Britain.',
      'Add labels to a diagram without looking, then check them.',
      'Keep drawings simple and label them with the key words from the mark scheme.',
    ],
    bestFor: ['Biology', 'Physics', 'Chemistry', 'History timelines', 'Design research'],
    evidence:
      'Mayer’s multimedia learning research shows that combining words and pictures helps understanding. Dunlosky et al. (2013) note drawing is not the same as imagery; the key is linking the visual to the idea.',
  },
  {
    id: 'worked-examples',
    name: 'Worked examples',
    summary:
      'Study a fully worked solution first, then try a similar question with less help each time.',
    steps: [
      'Read through a model answer or worked example and label why each step happens.',
      'Cover the solution and copy it out from memory.',
      'Try a similar question on your own, then compare with the model.',
      'Look at the mark scheme to see where the marks are gained.',
    ],
    bestFor: ['Maths', 'Physics calculations', 'Chemistry calculations', 'English model paragraphs'],
    evidence:
      'Based on cognitive load theory (Sweller, 1988). Dunlosky et al. (2013) rated practice with worked examples as moderate utility.',
  },
  {
    id: 'self-marking',
    name: 'Self-marking and error analysis',
    summary:
      'Mark your own answers against the mark scheme and write down what you missed. Fixing mistakes is where most of the learning happens.',
    steps: [
      'Answer a past-paper question with no notes.',
      'Mark it against the mark scheme in a different colour. Give a tick for each mark point.',
      'Write down the exact words or idea you missed.',
      'Use Keystone’s exam practice, then set the subtopic to Red or Amber if you missed it.',
    ],
    bestFor: ['All exam subjects', 'History essay questions', 'Sciences long answers', 'Maths method marks'],
    evidence:
      'Practice testing with feedback improves learning (Agarwal et al., 2021). Black & Wiliam (1998) found that formative assessment, including self- and peer-marking, improves learning.',
  },
  {
    id: 'timed-papers',
    name: 'Timed past-paper practice',
    summary:
      'Do exam questions under real timing, then mark them. This builds speed, exam technique and confidence for the real paper.',
    steps: [
      'Start with one question under its mark-scheme timing (about one mark per minute).',
      'Move up to a full paper in silence with no notes.',
      'Read the command words: Describe, Explain, Evaluate, Calculate.',
      'Mark with the official mark scheme, then use Keystone’s RAG tracker to record weak subtopics.',
    ],
    bestFor: ['All exam subjects', 'Exam technique', 'History', 'Triple Science', 'Maths'],
    evidence:
      'Combines retrieval practice with exam technique. Practising under the test format also reduces test anxiety. Exam boards publish past papers and mark schemes for every specification.',
  },
  {
    id: 'pomodoro',
    name: 'Pomodoro / time-boxing',
    summary:
      'Work in short, focused blocks (usually 25 minutes) with a short break after each. It makes starting easier and keeps attention sharp.',
    steps: [
      'Choose one task and one subject, for example “10 RAG red Chemistry cards”.',
      'Set Keystone’s Pomodoro timer for 25 minutes and put your phone away.',
      'When the timer ends, take a 5-minute break. After four blocks, take a longer break.',
      'Use a 50/10 setting for past papers or longer writing.',
    ],
    bestFor: ['Getting started', 'Daily revision sessions', 'Homework', 'Avoiding distractions'],
    evidence:
      'Created by Francesco Cirillo in the 1980s as a time-management method. Research directly on Pomodoro and exam grades is limited; it is best used as a practical way to start and protect focused time.',
  },
  {
    id: 'blurting',
    name: 'Blurting (brain dump and check)',
    summary:
      'Write everything you can remember about a topic, then check it against the knowledge organiser in a different colour.',
    steps: [
      'Close the book and set a 3-minute timer.',
      'Write everything you remember about the topic, in any order.',
      'Open the Knowledge Organiser and add missing facts in a different colour.',
      'Turn each missing fact into a flashcard or mark that subtopic Amber or Red in Keystone.',
    ],
    bestFor: ['History', 'Biology', 'Chemistry', 'Physics', 'Religious Studies'],
    evidence:
      'This is a form of retrieval practice, which is rated high utility by Dunlosky et al. (2013) and supported by Roediger & Karpicke (2006).',
  },
];
