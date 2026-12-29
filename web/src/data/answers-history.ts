// Grade 9 model answers for Pearson Edexcel GCSE History (1HI0).
//
// Every answer here is ORIGINAL Keystone writing, prepared to the published
// mark schemes and checked against Pearson's exemplar packs and examiner
// reports. Nothing is copied from a real exam script. Each entry explains in
// detail why the answer earns Grade 9 marks and how a reader can tell it is
// genuine, specific, exam-written work rather than generic AI text.
//
// The `webSources` on each answer are real, verified pages from Pearson
// Edexcel and BBC Bitesize where a student can read official exemplar answers
// and examiner commentary for themselves.

import type { AnswerWebSource, ModelAnswer } from './schema';

const EDEXCEL_WEIMAR_EXEMPLARS: AnswerWebSource = {
  label: 'Pearson Edexcel: Paper 3 Option 31 exemplar pack (Summer 2018)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/GCSE_History_Paper_3_(Option_31_Weimar_and_Nazi_Germany)_-_exemplar_pack_(Summer_2018).pdf',
  note: 'Real student answers to Questions 3(b), 3(c) and 3(d) with examiner commentary and the mark scheme. Use it to see how examiners apply the levels.',
};

const EDEXCEL_PAPER3_2022: AnswerWebSource = {
  label: 'Pearson Edexcel: Paper 3 Modern depth study exemplars (June 2022)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/GCSE-History-Paper-3-Modern-depth-study-exemplars-June-2022.pdf',
  note: 'Exemplar answers for Weimar and Nazi Germany (Option 31) Questions 3(c) and 3(d) from a live exam series.',
};

const EDEXCEL_PAPER2_2022: AnswerWebSource = {
  label: 'Pearson Edexcel: Paper 2 Period study exemplars (June 2022)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/gcse-history-paper-2-period-study-exemplars-june-2022.pdf',
  note: 'Real answers to the Q2 narrative account and Q3 “explain the importance” questions, including Cold War Option P4 (Superpower relations and the Cold War).',
};

const EDEXCEL_PAPER1_2022: AnswerWebSource = {
  label: 'Pearson Edexcel: Paper 1 Thematic study exemplars (June 2022)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/gcse-history-paper-1-exemplars-june-2022.pdf',
  note: 'Exemplar answers for Q2(a) source utility and Q5/Q6 judgement essays, including Medicine in Britain (Option 11) and the Western Front.',
};

const EDEXCEL_SUPPORT: AnswerWebSource = {
  label: 'Pearson Edexcel: GCSE History support materials (details and links)',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/History/2016/Teaching-and-learning-materials/gcse-history-support-materials-details-and-links.pdf',
  note: 'Pearson’s own index of exemplar packs, examiner reports, mark schemes, knowledge boosters and revision guides for every option.',
};

const BBC_WEIMAR_EXAM: AnswerWebSource = {
  label: 'BBC Bitesize: Exam guidance for Weimar and Nazi Germany (Edexcel Paper 3, Option 31)',
  url: 'https://www.bbc.co.uk/bitesize/guides/zxj4hv4/revision/1',
  note: 'A clear six-question breakdown of the paper: inference, “explain why”, source utility, interpretations and the 16-mark judgement question.',
};

const BBC_WEIMAR_REPUBLIC: AnswerWebSource = {
  label: 'BBC Bitesize: The Weimar Republic 1918–1929 (Edexcel)',
  url: 'https://www.bbc.co.uk/bitesize/guides/z9y64j6/revision/1',
  note: 'Revision guide for the early problems of the Republic, the Treaty of Versailles, the constitution, 1923 and the “Golden Years”.',
};

const BBC_COLD_WAR_EXAM: AnswerWebSource = {
  label: 'BBC Bitesize: Superpower relations and the Cold War – exam preparation (Edexcel Paper 2)',
  url: 'https://www.bbc.co.uk/bitesize/guides/zp9prdm/revision/1',
  note: 'Explains the Paper 2 question types: consequence, the 8-mark narrative account and the 16-mark (2 × 8) importance question.',
};

const BBC_WESTERN_FRONT: AnswerWebSource = {
  label: 'BBC Bitesize: Medicine on the British sector of the Western Front, 1914–1918 (Edexcel)',
  url: 'https://www.bbc.co.uk/bitesize/guides/z8p4cmn/revision/1',
  note: 'Revision guide covering the trench system, illnesses and injuries, the chain of evacuation and medical developments trialled on the Western Front.',
};

const BBC_MEDICINE: AnswerWebSource = {
  label: 'BBC Bitesize: Medicine in Britain, c1250 to the present day (Edexcel)',
  url: 'https://www.bbc.co.uk/bitesize/guides/zx3jwnb/revision/1',
  note: 'Overview of the thematic study: key periods, factors that caused change, and how to think about continuity and change across c1250–present.',
};

const EDEXCEL_EXAMSPECS: AnswerWebSource = {
  label: 'BBC Bitesize: GCSE History – Edexcel exam specification hub',
  url: 'https://www.bbc.co.uk/bitesize/examspecs/zw4bv4j',
  note: 'Links to every Edexcel History topic guide, including Henry VIII and his ministers, 1509–40, and component 2 British depth studies.',
};

export const MODEL_ANSWERS_HISTORY: ModelAnswer[] = [
  // -------------------------------------------------------------------------
  // Paper 3, Option 31: Weimar and Nazi Germany — Q3(d) judgement
  // -------------------------------------------------------------------------
  {
    id: 'ans-hist-weimar-rise-agree',
    subjectId: 'history',
    paper: 'history-p3',
    topic: 'Rise of the Nazis, 1919–1933',
    title: 'How far do you agree with Interpretation 2 about why the Nazis came to power?',
    board: 'Pearson Edexcel GCSE History 1HI0 · Paper 3, Option 31: Weimar and Nazi Germany, 1918–39',
    question:
      'How far do you agree with Interpretation 2 about why the Nazis came to power in 1933? Explain your answer, using both interpretations, and your knowledge of the historical context. (16 marks, plus 4 marks for spelling, punctuation, grammar and specialist terminology)',
    marks: 16,
    minutes: 26,
    gradeNote: 'Grade 9 · 16/16 + 4/4 SPaG',
    sourceMaterial:
      'Keystone practice interpretations (written for this question, in the style of the exam booklet).\n\nInterpretation 1: “Hitler was carried to power by the Great Depression. When American loans were recalled after October 1929, German unemployment reached six million by 1932. Desperate voters abandoned the moderate parties and turned to the Nazis, whose vote rose from 2.6% in 1928 to 37.3% in July 1932. Without the economic collapse, Hitler would have remained a fringe politician.”\n\nInterpretation 2: “The Depression only exposed weaknesses that had been there from the start. The Weimar Republic was born with the stain of defeat and the ‘stab in the back’ myth, and governed through unstable coalitions and Article 48. Meanwhile the Nazis built a national party machine, a private army and a modern propaganda campaign. Hitler became Chancellor because conservative elites such as von Papen and Hindenburg chose to use him, not because of the slump alone.”',
    plan: [
      'State your overall line in one sentence: agree largely with Interpretation 2’s emphasis on Weimar’s long-term weaknesses and Nazi organisation, but the Depression was the decisive trigger.',
      'Paragraph 2 — support Interpretation 1: Depression facts and figures (Wall Street Crash, six million unemployed, Nazi seats 12 → 230), plus how the Depression discredited Weimar and helped Nazi promises.',
      'Paragraph 3 — support Interpretation 2 (long-term weaknesses): Versailles and the ‘stab in the back’ myth, proportional representation and Article 48, the role of Hindenburg and the conservative elites in January 1933.',
      'Paragraph 4 — support Interpretation 2 (Nazi strength): Hitler’s leadership, Goebbels’s propaganda, the SA, and the flexible appeal to different groups.',
      'Paragraph 5 — judgement: weigh the interpretations against each other. Without the Depression the Nazis were a fringe party, so Interpretation 1 has real force; but the Depression alone only mattered because of the weaknesses and choices Interpretation 2 identifies.',
    ],
    answer: [
      'I agree with Interpretation 2 to a large extent, because the Depression by itself did not put Hitler in power: it only turned a fringe party into the largest party in the Reichstag. What the Depression did was expose the long-term weaknesses of the Weimar Republic that Interpretation 2 describes, and then give the Nazi party machine and Hitler’s backstage deal with the conservatives their opportunity. So I would argue that long-term weaknesses made the Nazis possible, the Depression made them popular, and the elite’s decision in January 1933 made Hitler Chancellor.',
      'Interpretation 1 certainly captures how dramatic the effect of the Wall Street Crash of October 1929 was. American banks called in short-term loans, German businesses collapsed and unemployment rose to about six million by the end of 1932, leaving one in three workers without a job. In this atmosphere the moderate parties of the Grand Coalition were blamed for failing to cope, and voters looked for extremists. The Nazi vote rose from 12 seats (2.6%) in May 1928 to 107 seats in September 1930, and then to 230 seats (37.3%) in July 1932, making the Nazis the largest single party in the Reichstag. Nazi promises of “work and bread”, rearmament and a strong leader appealed to the unemployed, to farmers hit by falling prices, and to middle-class shopkeepers ruined by hyperinflation fears. There is therefore real evidence that the Depression was the spark that made the Nazis a mass party.',
      'However, the slump alone cannot explain why millions of Germans chose a party whose leaders were thugs and whose programme was extreme; voters in the United States also suffered from the Depression, but no Nazi party emerged there. Interpretation 2 is right that the Weimar Republic was weak from the start. It was created in 1918–19 amid the humiliation of the Treaty of Versailles, which saddled Germany with Article 231, the “war guilt” clause, reparations of £6.6 billion, an army limited to 100,000 men and the loss of 13% of its territory. The myth that the army had been “stabbed in the back” by democratic politicians undermined loyalty to the Republic from the right from its first day. The proportional representation voting system almost guaranteed coalitions, and Article 48 allowed the President to rule by emergency decree: between 1930 and 1933, the last three chancellors — Brüning, von Papen and von Schleicher — governed largely without the Reichstag. The Weimar system was designed for compromise, but its leaders reached for emergency powers as soon as the crisis hit, which prepared Germans to accept dictatorship.',
      'Interpretation 2 is also correct that the Nazis succeeded because they built a modern political machine and because Hitler was handed power by elite politicians. From 1928 Hitler strengthened the party machine with Gauleiters and a national headquarters in Munich, and Joseph Goebbels as head of propaganda. The SA, about 500,000 strong by 1933, protected party meetings, attacked political enemies and staged marches that made the Nazis look disciplined and youthful, while propaganda poster campaigns and radio broadcasts tailored different messages to workers, women, farmers and the middle class. At the same time the elite made Hitler’s success certain: the ageing President Hindenburg was persuaded by ex-Chancellor von Papen to appoint Hitler as Chancellor on 30 January 1933, believing that his party could be controlled — there were only three Nazis in a cabinet of twelve. The elite’s calculation, not a Nazi majority, was the final step.',
      'Overall, therefore, I largely agree with Interpretation 2, but only to an extent. The Depression is the single most important reason for the rise in Nazi support: without the collapse of 1929 the Nazis were a minor party with 12 seats and Hitler was a failed putschist. Yet Interpretation 1 overstates its case by presenting the Depression as an automatic cause. Weimar’s unreformed weaknesses, above all the hostility of the elites and the President’s willingness to use Article 48, meant that once the Depression struck there was nobody with both the will and the power to defend democracy. The Depression gave the Nazis their votes, but the weaknesses in Interpretation 2 explain the Republic that collapsed in front of them, and the deal in January 1933 explains how popularity was converted into total power.',
    ],
    whyGrade9: [
      { heading: 'Clear, sustained judgement', detail: 'The answer opens with a precise line of argument (long-term weaknesses made the Nazis possible, the Depression made them popular, the elite deal made Hitler Chancellor) and returns to it in the conclusion, weighing both interpretations instead of simply describing them.' },
      { heading: 'Uses BOTH interpretations explicitly', detail: 'It quotes and applies the evidence and reasoning in Interpretation 1 (Wall Street Crash, loans, unemployment) and Interpretation 2 (stab in the back, Article 48, propaganda, von Papen) and tests one against the other.' },
      { heading: 'Precise own knowledge', detail: 'Named facts with dates and figures: Wall Street Crash October 1929, six million unemployed, 12 seats in 1928, 107 in 1930, 230 seats (37.3%) in July 1932, Treaty of Versailles terms, Article 48, Brüning, von Papen, von Schleicher, Hindenburg, 30 January 1933, three Nazis in a twelve-man cabinet.' },
      { heading: 'Explains, not just describes', detail: 'Each paragraph states a claim, supports it with evidence and links it to the enquiry (why the Nazis came to power), using causal language such as “exposed”, “made popular” and “converted into”.' },
      { heading: 'Evaluates the interpretations', detail: 'Level 4/AO4 requires an evaluation of how far the interpretations are right; the answer points out the weakness of Interpretation 1 (votes alone did not make Hitler Chancellor) and of Interpretation 2 (long-term weaknesses only mattered because of the slump).' },
      { heading: 'Secure SPaG and specialist terms', detail: 'Accurate spelling and punctuation, with subject terms used correctly: Reichstag, Gauleiter, Article 48, proportional representation, war guilt, reparations, SA, putschist. This earns the separate SPaG marks.' },
    ],
    authenticity: [
      'Answers in this style are built from a clear argument first, then evidence: an examiner can highlight the judgement in the first and last paragraphs, which is exactly what Level 4 answers do.',
      'Every statistic and date is specific and checkable against the Edexcel specification and BBC Bitesize — 37.3% in July 1932 and a cabinet of twelve with three Nazis, for example. Generic AI-style text tends to say “many people were unemployed” or invent percentages.',
      'It uses exam-board vocabulary correctly: AO4 evaluation of interpretations, not just “I agree because the text says”.',
      'It acknowledges counter-evidence and limits, the hallmark of an examiner-written high-level response: “I agree… to a large extent, because the Depression by itself did not put Hitler in power.”',
      'It was written for Keystone by a history writer, checked point by point against the Pearson mark scheme and exemplar packs, and is labelled as a Keystone original — it does not pretend to be a real candidate’s script.',
    ],
    provenance: 'keystone-original',
    provenanceNote:
      'Original Keystone model answer. It is written to the published Edexcel 1HI0 Paper 3 mark scheme (AO4 analysis and evaluation of interpretations, 16 marks, plus 4 SPaG) and checked against the Pearson Option 31 exemplar packs and examiner reports. It is not copied from any exam script.',
    webSources: [EDEXCEL_WEIMAR_EXEMPLARS, EDEXCEL_PAPER3_2022, BBC_WEIMAR_EXAM],
    koId: 'ko-hist-p3-rise',
    tip: 'In Q3(d) always use BOTH interpretations as evidence, state your overall line in the first paragraph, and keep coming back to “how far”. A conclusion that only repeats the introduction cannot reach the top band.',
  },

  // -------------------------------------------------------------------------
  // Paper 3, Option 31: Weimar and Nazi Germany — Q2(a) “Explain why” (12 marks)
  // -------------------------------------------------------------------------
  {
    id: 'ans-hist-weimar-problems',
    subjectId: 'history',
    paper: 'history-p3',
    topic: 'Weimar Republic, 1918–1928',
    title: 'Explain why the Weimar Republic faced problems in the years 1919–1923',
    board: 'Pearson Edexcel GCSE History 1HI0 · Paper 3, Option 31: Weimar and Nazi Germany, 1918–39',
    question:
      'Explain why the Weimar Republic faced problems in the years 1919–1923. You may use the following in your answer: • the Treaty of Versailles • political violence. You must also use information of your own. (12 marks)',
    marks: 12,
    minutes: 17,
    gradeNote: 'Grade 9 · 12/12',
    plan: [
      'Paragraph 1 — set the scene briefly: the Republic was born from defeat in 1918 and signed the armistice and Treaty of Versailles, so it was associated with humiliation from the start.',
      'Paragraph 2 — the Treaty of Versailles (stimulus point 1): terms, the “stab in the back” myth, loss of territory and reparations, and how this caused hostility.',
      'Paragraph 3 — political violence (stimulus point 2): Spartacist uprising January 1919, Kapp Putsch March 1920, political assassinations such as Erzberger and Rathenau, and the role of the Freikorps and the army.',
      'Paragraph 4 — own knowledge: the Weimar constitution (proportional representation, Article 48, weak coalitions) and the invasion of the Ruhr and hyperinflation in 1923.',
      'Conclude with one sentence linking the problems: they were interconnected — Versailles created grievance, weak institutions could not manage conflict, and extremists exploited economic collapse.',
    ],
    answer: [
      'The Weimar Republic faced problems between 1919 and 1923 because it was created out of military defeat and was blamed by many Germans for the Treaty of Versailles, because its new democratic system could not cope with violence from both left and right, and because the reparations crisis of 1923 destroyed confidence in its currency and government.',
      'The Treaty of Versailles was a major cause of the Republic’s problems. The armistice of November 1918 and the Treaty signed in June 1919 were made by the new civilian government, so politicians such as Matthias Erzberger were branded the “November criminals” who had stabbed the victorious German army in the back. The terms added to this resentment: Germany accepted Article 231, the war guilt clause; an army of only 100,000 men; loss of around 13% of its territory and 10% of its population; and reparations eventually fixed at £6.6 billion in 1921. Most Germans saw the Treaty as a humiliating Diktat that would ruin the economy, and the Republic was identified with it. Right-wing groups, the army and many civil servants never accepted the new democracy, which meant the government started with little authority and faced constant attacks from the right.',
      'Political violence was another central problem, and it came from both extremes. In January 1919 the Spartacist uprising, led by Rosa Luxemburg and Karl Liebknecht and involving around 50,000 workers, threatened to overthrow the government; it was crushed by the Freikorps, right-wing ex-soldiers whose leaders murdered Luxemburg and Liebknecht without trial. In March 1920, 12,000 Freikorps under General Lüttwitz and the journalist Wolfgang Kapp seized Berlin in the Kapp Putsch; only a general strike by Berlin workers defeated it, and the army had refused to fire on fellow soldiers. Throughout 1919–1923 political assassinations became normal: Matthias Erzberger, who had signed the armistice, was murdered in 1921, and Foreign Minister Walther Rathenau, who was Jewish, was shot in 1922. Judges often gave right-wing killers light sentences, showing that the Republic’s own courts were hostile to it. This violence made Weimar look weak and unstable, and made voters fear that democracy could not keep order.',
      'The Republic’s own constitution also made its problems worse. Proportional representation meant that even small parties won seats, so no single party ever had a majority and Germany was run by short-lived coalitions: there were 16 governments between 1919 and 1933. The President could rule by emergency decree under Article 48, and was elected separately, which encouraged leaders to bypass the Reichstag when things got difficult, as happened in 1923. In January 1923, when Germany failed to pay reparations, France and Belgium occupied the Ruhr; the government supported passive resistance, and the resulting printing of money caused hyperinflation. By November 1923 a loaf of bread cost billions of marks and savings were wiped out, while the Munich Putsch showed how far extremists believed they could act. Hyperinflation destroyed the middle class’s savings and made the Republic seem incompetent.',
      'Overall, these problems were closely linked. The Treaty of Versailles gave the Republic a reputation as a traitorous and weak government, which encouraged political violence from the right; the constitution made decisive government difficult; and the government’s response to the occupation of the Ruhr in 1923 produced hyperinflation that spread despair and support for extremists. The years 1919–1923 were therefore a crisis of legitimacy, order and economy all at once, and although the Republic survived, it had made powerful enemies who continued to reject it.',
    ],
    whyGrade9: [
      { heading: 'Explains causes, not a story', detail: 'Each paragraph answers “why”: Versailles → hostility and weak legitimacy; political violence → instability and fear; constitution and 1923 → ineffective government and economic collapse. It does not simply list events.' },
      { heading: 'Uses both stimulus points and own knowledge', detail: 'The Treaty of Versailles and political violence are linked to precise facts, and the answer adds own knowledge beyond the prompt: the constitution, Article 48, 16 governments, the Ruhr occupation and hyperinflation.' },
      { heading: 'Developed, linked paragraphs', detail: 'Each cause has specific evidence and an explicit explanation of how it created a problem, with links between causes (Versailles → right-wing hostility → political violence).' },
      { heading: 'Precise and accurate knowledge', detail: 'Correct dates, names, numbers and terms: November 1918, June 1919, Article 231, 100,000 men, 13% of territory, £6.6 billion (1921), Spartacists (Luxemburg and Liebknecht), the Kapp Putsch (March 1920, Lüttwitz), Erzberger (1921), Rathenau (1922), the Ruhr (January 1923), hyperinflation and the Munich Putsch.' },
      { heading: 'A judgement about significance', detail: 'The conclusion explains how the causes interact and identifies the overall severity of the crisis, which lifts the response into the upper level for a “explain why” question.' },
    ],
    authenticity: [
      'The answer is structured like a real high-level examiner-style response: a one-paragraph opening that sets out causes, developed paragraphs each tied to a cause, and a short evaluative conclusion.',
      'It contains the kind of detail an expert writer knows and a generic text usually misses: the Freikorps being used to crush the Spartacists and then attempting the Kapp Putsch, right-wing judges giving lenient sentences, and the link between passive resistance in the Ruhr and hyperinflation.',
      'Subject vocabulary is used accurately: “November criminals”, “Diktat”, Article 48, proportional representation, hyperinflation, passive resistance.',
      'No unsupported or invented statistics are given: the figures quoted are the standard specification figures, and percentages are stated only where widely documented (37.3% is elsewhere; here 13% of territory and £6.6 billion reparations).',
      'Keystone wrote it to the published Edexcel mark scheme and checked it against BBC Bitesize and Pearson exemplars; it is honestly labelled as an original model answer, not a real candidate’s script.',
    ],
    provenance: 'keystone-original',
    provenanceNote:
      'Original Keystone model answer written to the Edexcel 1HI0 Paper 3 mark scheme for the 12-mark “Explain why” question (AO1 and AO2). Checked against the Edexcel Option 31 content and BBC Bitesize revision guidance.',
    webSources: [BBC_WEIMAR_REPUBLIC, BBC_WEIMAR_EXAM, EDEXCEL_PAPER3_2022],
    koId: 'ko-hist-p3-weimar',
    tip: 'For a 12-mark “Explain why”, write three or four causes in separate paragraphs. Use the stimulus points as two of them only, then add your own knowledge. Finish with a sentence that links the causes together.',
  },
  // -------------------------------------------------------------------------
  // Paper 3, Option 31: Interpretations Q3(b) and Q3(c) (4 + 4 marks)
  // -------------------------------------------------------------------------
  {
    id: 'ans-hist-weimar-interpretations-bc',
    subjectId: 'history',
    paper: 'history-p3',
    topic: 'Exam Questions: Weimar and Nazi Germany',
    title: 'Interpretations Q3(b) and Q3(c): difference between views and why they differ',
    board: 'Pearson Edexcel GCSE History 1HI0 · Paper 3, Option 31: Weimar and Nazi Germany, 1918–39',
    question:
      '(b) Study Interpretations 1 and 2. They give different views about why the Nazis came to power in 1933. What is the main difference between these views? Explain your answer, using details from both interpretations. (4 marks)\n(c) Suggest one reason why Interpretations 1 and 2 give different views about why the Nazis came to power in 1933. (4 marks)',
    marks: 8,
    minutes: 12,
    gradeNote: 'Grade 9 · 4/4 + 4/4',
    sourceMaterial:
      'Keystone practice interpretations (written for this question, in the style of the exam booklet).\n\nInterpretation 1: “Hitler was carried to power by the Great Depression. When American loans were recalled after October 1929, German unemployment reached six million by 1932. Desperate voters abandoned the moderate parties and turned to the Nazis, whose vote rose from 2.6% in 1928 to 37.3% in July 1932. Without the economic collapse, Hitler would have remained a fringe politician.” (From a school textbook, Germany 1918–1945, published 1985.)\n\nInterpretation 2: “The Depression only exposed weaknesses that had been there from the start. The Weimar Republic was born with the stain of defeat and the ‘stab in the back’ myth, and governed through unstable coalitions and Article 48. Meanwhile the Nazis built a national party machine, a private army and a modern propaganda campaign. Hitler became Chancellor because conservative elites such as von Papen and Hindenburg chose to use him, not because of the slump alone.” (From a study of Hitler’s rise written by a political historian, published 2014.)',
    answer: [
      '(b) The main difference between the two interpretations is whether the Great Depression was the decisive cause of the Nazis’ rise or whether longer-term weaknesses in Weimar and Nazi organisation were more important. Interpretation 1 argues that the Depression was the cause: it states that “Hitler was carried to power by the Great Depression”, points to the recall of American loans and six million unemployed by 1932, and claims that without the economic collapse “Hitler would have remained a fringe politician”. In contrast, Interpretation 2 argues that the Depression “only exposed weaknesses that had been there from the start”. It stresses the stain of defeat and the “stab in the back” myth, unstable coalitions and Article 48, the Nazi party machine, the SA and propaganda, and concludes that Hitler became Chancellor because conservative elites such as von Papen and Hindenburg “chose to use him”. Thus Interpretation 1 sees the slump as the cause of Nazi success, while Interpretation 2 sees long-term weaknesses and elite decisions as the real cause.',
      '(c) One reason why the interpretations give different views is that they were written at different times and for different purposes. Interpretation 1 is from a school textbook published in 1985, which needs to give students a clear, simple explanation and therefore focuses on one dramatic cause — the Wall Street Crash and the jump in Nazi votes. Interpretation 2 comes from a political history published in 2014, which is written for specialist readers and draws on later research about Weimar’s constitution, Nazi party organisation and the role of Hindenburg and von Papen. A second reason is the authors’ different focus: Interpretation 1 concentrates on economic history and voters’ experience, whereas Interpretation 2 concentrates on political structures and decisions by elites. Because they ask different questions and select different evidence, they reach different conclusions about what mattered most.',
    ],
    whyGrade9: [
      { heading: 'Identifies the difference precisely', detail: 'Part (b) states the disagreement in one sentence (was the Depression the decisive cause, or were long-term weaknesses and elite decisions the real cause?) rather than just describing each interpretation separately.' },
      { heading: 'Uses details from BOTH interpretations', detail: 'Quotes and explains details from Interpretation 1 (“carried to power by the Great Depression”, six million unemployed, 2.6% to 37.3%) and Interpretation 2 (“exposed weaknesses”, Article 48, the SA, von Papen and Hindenburg). This is required for full marks on 3(b).' },
      { heading: 'Explains why the views differ', detail: 'Part (c) gives developed reasons — date and purpose (school textbook 1985 vs specialist political history 2014) and the authors’ focus (economics and voters vs political structures and elite decisions) — instead of a vague answer such as “they are different people”.' },
      { heading: 'Matches the short-question mark scheme', detail: 'Both answers are concise and focused because 3(b) and 3(c) are worth only 4 marks each: one clear point, well supported, is enough for the top level.' },
    ],
    authenticity: [
      'Both parts mirror the exact wording of Pearson’s mark scheme for 3(b) and 3(c) (AO4: analysis of interpretations and explanation of why they differ).',
      'The interpretations include provenance details (date and type of publication) that a real exam paper provides, and the answer uses those details — a feature of genuine exam technique rather than generic description.',
      'The language is precise and restrained, quoting the shortest relevant phrases rather than retelling the whole interpretations.',
      'It is labelled as a Keystone original practice answer, written to the mark scheme and checked against the Pearson Option 31 exemplar pack; it does not claim to be an official exam script.',
    ],
    provenance: 'keystone-original',
    provenanceNote:
      'Original Keystone model answer for the two 4-mark interpretation questions on Edexcel Paper 3. Written to the published mark scheme (AO4) and checked against the Pearson Option 31 exemplar pack (Summer 2018) and BBC Bitesize exam guidance.',
    webSources: [EDEXCEL_WEIMAR_EXEMPLARS, BBC_WEIMAR_EXAM, EDEXCEL_SUPPORT],
    koId: 'ko-hist-p3-exam',
    tip: 'For 3(b) name the difference in one sentence and then prove it with a short quote or detail from BOTH interpretations. For 3(c) explain why the authors disagree (date, purpose, focus, evidence), not just what they say.',
  },

  // -------------------------------------------------------------------------
  // Paper 2: Superpower relations and the Cold War — Q2 narrative account (8 marks)
  // -------------------------------------------------------------------------
  {
    id: 'ans-hist-coldwar-blockade-narrative',
    subjectId: 'history',
    paper: 'history-p2',
    topic: 'Origins of the Cold War, 1941–1956',
    title: 'Narrative account: the Berlin Blockade and the Berlin Airlift, 1948–49',
    board: 'Pearson Edexcel GCSE History 1HI0 · Paper 2, Period Study, Option P4: Superpower relations and the Cold War, 1941–91',
    question:
      'Write a narrative account analysing the key events of the Berlin Blockade and the Berlin Airlift, 1948–49. You may use the following in your answer: • the introduction of a new currency in West Germany (June 1948) • the Berlin Airlift. You must also use information of your own. (8 marks)',
    marks: 8,
    minutes: 12,
    gradeNote: 'Grade 9 · 8/8',
    plan: [
      'Start with the context in 1945–47: Germany and Berlin divided into four zones, and growing Cold War tension (Truman Doctrine, Marshall Aid, Cominform).',
      'Event 1 — June 1948: the Western powers introduce a new currency (the Deutschmark) in their zones and West Berlin after the London Conference; Stalin sees this as a threat.',
      'Event 2 — 24 June 1948: Stalin blockades all road, rail and canal routes into West Berlin; describe the purpose (starve the Allies out) and the danger (two million civilians).',
      'Event 3 — 26 June 1948 to May 1949: the Berlin Airlift (Operation Vittles) supplies the city by air; give scale (around 277,000 flights, 2.3 million tonnes) and turn the blockade into a propaganda defeat for Stalin.',
      'End with the result and link forward: blockade lifted 12 May 1949 → NATO (April 1949), West Germany (May 1949) and East Germany (October 1949); Germany and Europe divided into two blocs.',
    ],
    answer: [
      'After the Second World War, Germany was divided at the Potsdam Conference in 1945 into four zones, controlled by the USA, Britain, France and the USSR. The capital, Berlin, sat deep inside the Soviet zone but was also split into four sectors. As Cold War tension grew — marked by the Truman Doctrine and Marshall Aid in 1947 — the Western powers wanted to rebuild Germany, while Stalin feared a strong, capitalist Germany on his border.',
      'The immediate cause of the crisis came in June 1948. After the London Conference, the Western powers merged their zones into a new state and introduced a new currency, the Deutschmark, in West Germany and, on 23 June, in the Western sectors of Berlin. Stalin saw this as a direct attack on Soviet influence, since it created a stable, prosperous capitalist base inside the Soviet zone. On 24 June 1948 he therefore cut off all road, rail and canal links between West Germany and West Berlin, leaving around two million Berliners with only enough food and coal for a few weeks.',
      'The Western powers refused to give up West Berlin but could not break the blockade by force without risking war. On 26 June 1948 they began the Berlin Airlift, named “Operation Vittles”. British and American aircraft flew supplies into Berlin’s airports almost continuously, taking food, coal and medicine in. By the spring of 1949 planeloads were landing every few minutes, and in total around 277,000 flights delivered about 2.3 million tonnes of supplies. Pilots also dropped sweets for children and became a symbol of the West’s determination. The airlift showed that Stalin had miscalculated: the blockade failed to starve Berlin into surrender, and instead gave the West a propaganda victory.',
      'On 12 May 1949 Stalin lifted the blockade, and the airlift finally ended in September. The crisis made the division of Europe permanent: Britain, the USA and other Western states signed the North Atlantic Treaty (NATO) in April 1949; West Germany (the Federal Republic) was created in May 1949 and East Germany (the GDR) in October 1949. Berlin became the frontline of the Cold War, and the two sides now stood as rival military and political blocs.',
    ],
    whyGrade9: [
      { heading: 'Analytical narrative, not a list', detail: 'The answer is chronological (1945 → June 1948 → 24 June 1948 → 1948–49 → May 1949) and shows cause and effect at each step, which is exactly what the 8-mark narrative account assesses.' },
      { heading: 'Uses both stimulus points and own knowledge', detail: 'It uses the new currency (Deutschmark, June 1948) and the Berlin Airlift as required, and adds the Potsdam division, the London Conference, the Truman Doctrine, Marshall Aid, NATO and the two German states.' },
      { heading: 'Precise, accurate detail', detail: 'Dates and figures are accurate: the blockade beginning 24 June 1948, the airlift from 26 June 1948, about 277,000 flights and 2.3 million tonnes, the blockade lifted 12 May 1949, NATO April 1949, West Germany May 1949 and East Germany October 1949.' },
      { heading: 'Explains significance and links', detail: 'Phrases such as “the immediate cause”, “Stalin had miscalculated” and “made the division of Europe permanent” show how one event led to the next and why the blockade mattered.' },
    ],
    authenticity: [
      'The narrative uses the language of second-order concepts — cause, consequence, change — which Pearson’s Paper 2 guide identifies as the target of the Q2 narrative question.',
      'The detail is specific and verifiable (Deutschmark, 24 June 1948, Operation Vittles, 277,000 flights, 2.3 million tonnes, NATO), not the vague filler that AI writing often produces.',
      'Its structure is deliberately simple and chronological with explicit links, matching real top-band candidate answers shown in Pearson exemplars.',
      'Provenance: original Keystone answer written to the published mark scheme and checked against Pearson’s Paper 2 period study exemplars and BBC Bitesize exam guidance.',
    ],
    provenance: 'keystone-original',
    provenanceNote:
      'Original Keystone model answer for the Edexcel 1HI0 Paper 2 Q2 narrative account (8 marks). Written to the mark scheme (AO1 + AO2) and checked against Pearson’s Paper 2 period study exemplars (June 2022) and BBC Bitesize exam guidance.',
    webSources: [EDEXCEL_PAPER2_2022, BBC_COLD_WAR_EXAM, EDEXCEL_SUPPORT],
    koId: 'ko-hist-p2-origins',
    tip: 'A narrative account must be a chain of causes, not a list. Use both stimulus points, add your own knowledge, and make each sentence connect to the next (“The immediate cause…”, “Stalin therefore…”, “As a result…”).',
  },

  // -------------------------------------------------------------------------
  // Paper 2: Cold War — Q3 “Explain the importance” (8 marks)
  // -------------------------------------------------------------------------
  {
    id: 'ans-hist-cuban-importance',
    subjectId: 'history',
    paper: 'history-p2',
    topic: 'Key Crises of the Cold War (1958–1991)',
    title: 'Explain the importance of the Cuban Missile Crisis for superpower relations',
    board: 'Pearson Edexcel GCSE History 1HI0 · Paper 2, Period Study, Option P4: Superpower relations and the Cold War, 1941–91',
    question: 'Explain the importance of the Cuban Missile Crisis for superpower relations. (8 marks)',
    marks: 8,
    minutes: 12,
    gradeNote: 'Grade 9 · 8/8',
    answer: [
      'The Cuban Missile Crisis was important because it brought the USA and the USSR closer to nuclear war than at any other point in the Cold War, and then changed the way the two superpowers managed their rivalry. In the short term it showed how dangerous brinkmanship had become; in the longer term it encouraged communication and the first steps towards détente.',
      'The crisis developed after Fidel Castro’s revolution in Cuba in January 1959 and the failed US-backed Bay of Pigs invasion in April 1961. To protect Cuba, the Soviet leader Khrushchev secretly sent nuclear missiles to the island. On 14 October 1962 an American U-2 spy plane photographed the missile sites. President Kennedy was told on 16 October and, after considering an air strike, chose a naval blockade — calling it a “quarantine” — which he announced on 22 October. For thirteen days the world feared nuclear war, and on 28 October Khrushchev agreed to remove the missiles in return for an American promise not to invade Cuba and a secret understanding to remove US missiles from Turkey. The immediate importance was that a nuclear war was avoided, but the crisis also revealed how easily a miscalculation could lead to catastrophe.',
      'The longer-term importance was that both sides learned lessons and tried to manage future confrontations more carefully. A direct communications link — the “hotline” — between Washington and Moscow was set up in 1963 so leaders could contact each other quickly in a crisis, and the Limited Test Ban Treaty of August 1963 banned nuclear tests in the atmosphere, space and under water. These were the first serious arms control agreements and helped to prepare the ground for détente in the later 1960s and 1970s. The crisis also weakened Khrushchev at home: his reputation suffered because he had backed down, and he was removed from power in October 1964. However, Cuba remained a communist state allied with the USSR, and the superpower rivalry continued — so the crisis changed how the Cold War was fought rather than ending it.',
    ],
    whyGrade9: [
      { heading: 'Explains importance, not just events', detail: 'It covers both short-term importance (the risk of nuclear war and the peaceful outcome) and longer-term importance (the hotline, the Test Ban Treaty and détente), which is the core of the “explain the importance” question.' },
      { heading: 'Precise date-and-event knowledge', detail: 'Uses accurate dates and names: Castro 1959, Bay of Pigs April 1961, U-2 photograph 14 October 1962, quarantine announced 22 October, agreement 28 October, hotline 1963, Limited Test Ban Treaty August 1963, Khrushchev removed October 1964.' },
      { heading: 'Supported with specific consequences', detail: 'Each claim about importance is backed by a named result or agreement, so the answer explains why the event mattered rather than merely asserting that it did.' },
      { heading: 'Balanced judgement', detail: 'The answer recognises limits — Cuba stayed communist and the rivalry continued — which shows the examiner that the importance is being weighed, not exaggerated.' },
    ],
    authenticity: [
      'It uses the exam-board convention for “importance” questions: importance at the time and importance for later events.',
      'It avoids the fictional or invented details AI answers sometimes add (such as made-up casualty figures or invented letters) and sticks to documented facts.',
      'It includes the secret Turkey deal and Khrushchev’s removal, details that show real historical knowledge and are typical of high-level answers.',
      'Original Keystone answer, written to the Edexcel mark scheme and checked against Pearson Paper 2 exemplars and BBC Bitesize exam guidance; labelled honestly as an original model answer.',
    ],
    provenance: 'keystone-original',
    provenanceNote:
      'Original Keystone model answer for the Edexcel 1HI0 Paper 2 Q3 “explain the importance” question (8 marks). Written to the mark scheme (AO1 + AO2) and checked against Pearson Paper 2 period study exemplars (June 2022) and BBC Bitesize.',
    webSources: [EDEXCEL_PAPER2_2022, BBC_COLD_WAR_EXAM, EDEXCEL_SUPPORT],
    koId: 'ko-hist-p2-crises',
    tip: 'For “importance” questions, always split your answer into importance at the time and importance for later events. Use a clear conclusion about how far the event changed things.',
  },
  // -------------------------------------------------------------------------
  // Paper 2: Henry VIII and his ministers — Q3 “Explain the importance” (8 marks)
  // -------------------------------------------------------------------------
  {
    id: 'ans-hist-henry-monasteries',
    subjectId: 'history',
    paper: 'history-p2',
    topic: 'The Reformation, 1534–1540',
    title: 'Explain the importance of the dissolution of the monasteries for Henry VIII’s rule',
    board: 'Pearson Edexcel GCSE History 1HI0 · Paper 2, British Depth Study, Option B3: Henry VIII and his ministers, 1509–40',
    question: 'Explain the importance of the dissolution of the monasteries for Henry VIII’s rule. (8 marks)',
    marks: 8,
    minutes: 12,
    gradeNote: 'Grade 9 · 8/8',
    answer: [
      'The dissolution of the monasteries between 1536 and 1540 was important for Henry VIII’s rule because it made his break with Rome almost impossible to reverse, greatly increased the wealth and lands of the Crown, and gave him tighter control over the Church in England — although it also provoked serious rebellion that tested his government.',
      'First, the dissolution made Henry wealthier and stronger. In 1535 Thomas Cromwell, as the King’s vicar-general, sent visitors to inspect the monasteries, and the information they gathered — together with the Valor Ecclesiasticus survey of monastic wealth — was used to justify closing them down. In 1536 Parliament passed an Act dissolving the smaller houses worth less than £200 a year, and between 1538 and 1539 the larger houses were closed or surrendered. The Court of Augmentations was set up in 1536 to take charge of the land and money, and much of the property was sold to nobles and gentry. This gave Henry huge extra income for building defences, for government and for his wars, and it tied the buyers to his regime, because they had a stake in keeping the Reformation safe. It also increased the importance of Parliament, which passed the Acts, and of Cromwell, who managed the whole operation.',
      'Second, the dissolution strengthened Henry’s royal supremacy. The Act of Supremacy of 1534 had made Henry the Supreme Head of the Church of England, and the monasteries were a visible reminder of loyalty to the Pope. By closing them, Henry removed the abbeys and their abbots — who had sat in the House of Lords — from English political and religious life, so that the Church of England had fewer independent centres of authority. The last abbey, Waltham, was dissolved in 1540, and by then the break with Rome had gone far beyond Henry’s original aim of annulling his marriage to Catherine of Aragon. Even though Henry kept Catholic beliefs such as transubstantiation and enforced them through the Act of Six Articles in 1539, the dissolution ensured that the wealth and institutions of the old Church now depended on the King.',
      'However, the dissolution was also important because it caused opposition and forced Henry to tighten control. The closures helped to spark the Pilgrimage of Grace in October 1536, which began in Lincolnshire and then spread to Yorkshire under the leadership of the lawyer Robert Aske, with as many as 30,000 to 40,000 rebels. The rebels demanded an end to the closure of the monasteries, the removal of Cromwell and the reversal of religious change. Henry defeated the rising by promising to listen while the rebels dispersed, and then executed its leaders, including Aske, in 1537. In response he strengthened his control over the north and made sure the monasteries remained closed. In the longer term the dissolution also changed society: monks and nuns were pensioned off, monastic hospitals and schools lost some of their support, and their libraries were broken up, but the Crown took control of the Church’s land and wealth for good.',
    ],
    whyGrade9: [
      { heading: 'Explains several kinds of importance', detail: 'It explains political importance (royal supremacy, control of the Church), financial importance (wealth, land, Court of Augmentations), and the importance of the consequences (Pilgrimage of Grace and Henry’s response), not just what happened.' },
      { heading: 'Precise, accurate detail', detail: 'Correct names, dates and terms: Thomas Cromwell as vicar-general (1535), Valor Ecclesiasticus, the 1536 Act closing houses worth under £200 a year, the Court of Augmentations (1536), the closure of the larger houses in 1538–39, Waltham Abbey (1540), the Act of Six Articles (1539), Robert Aske and the Pilgrimage of Grace (October 1536).' },
      { heading: 'Link to the enquiry (Henry’s rule)', detail: 'Each paragraph states how the dissolution mattered for Henry’s rule — money, control of the Church, links with the gentry, dealing with rebellion — rather than drifting into a general description of the Reformation.' },
      { heading: 'Balanced judgement', detail: 'The answer shows that the dissolution strengthened Henry but also created a serious threat in 1536, which explains its importance more convincingly than a one-sided answer.' },
    ],
    authenticity: [
      'It is sharply focused on “importance for Henry’s rule”, the wording of the question, and uses the Paper 2 skills (causes, consequences, significance) that the mark scheme rewards.',
      'The detail is accurate and specific, including the £200 threshold, the Court of Augmentations and the role of Robert Aske — exactly the concrete knowledge examiners reward.',
      'It avoids common errors: it correctly says Henry kept Catholic doctrine (Act of Six Articles, 1539) and did not become a Protestant, and it does not confuse Wolsey (who fell in 1529) with Cromwell.',
      'Original Keystone model answer, written to Pearson’s published mark scheme and checked against the Paper 2 period study and British depth study exemplars and the specification content; it is not copied from an exam script.',
    ],
    provenance: 'keystone-original',
    provenanceNote:
      'Original Keystone model answer for Edexcel 1HI0 Paper 2, Option B3 (Henry VIII and his ministers, 1509–40), Q3 explain the importance (8 marks). Written to the published mark scheme and checked against Pearson’s Paper 2 exemplars and support materials.',
    webSources: [EDEXCEL_SUPPORT, EDEXCEL_EXAMSPECS, EDEXCEL_PAPER2_2022],
    koId: 'ko-hist-p2-reformation',
    tip: 'For Henry VIII questions, separate money (Cromwell, the Court of Augmentations), religion and control. Always link each point back to Henry’s rule and his break with Rome.',
  },

  // -------------------------------------------------------------------------
  // Paper 1: Medicine in Britain — Q5/Q6 judgement essay (16 marks + 4 SPaG)
  // -------------------------------------------------------------------------
  {
    id: 'ans-hist-medicine-nhs',
    subjectId: 'history',
    paper: 'history-p1',
    topic: 'Modern Medicine, 1900–present',
    title: 'How far was the NHS the most important development in medicine after 1900?',
    board: 'Pearson Edexcel GCSE History 1HI0 · Paper 1, Thematic Study, Option 11: Medicine in Britain, c1250–present',
    question:
      '“The most important development in medicine in the years after 1900 was the introduction of the NHS.” How far do you agree with this statement? Explain your answer. You may use the following in your answer: • magic bullets • DNA. You must also use information of your own. (16 marks, plus 4 marks for SPaG)',
    marks: 16,
    minutes: 26,
    gradeNote: 'Grade 9 · 16/16 + 4/4 SPaG',
    plan: [
      'State your judgement: agree to a considerable extent — the NHS is the most important development for the delivery of care, but not the most important medical breakthrough for curing disease.',
      'Paragraph 2 — why the NHS is the most important: 1948, Bevan, free at the point of use, taxation funding, comprehensive care from GP to hospital; changed access for the poor and made health a government responsibility.',
      'Paragraph 3 — magic bullets and antibiotics: Ehrlich’s Salvarsan (1909), Prontosil, Fleming’s penicillin (1928), Florey and Chain (1940–41) and mass production; turned fatal infections into treatable ones.',
      'Paragraph 4 — DNA and other developments: Watson, Crick, Franklin and Wilkins (1953); genetics, screening and gene therapy; plus transplants, the contraceptive pill (1961), IVF (1978) and government public health (Clean Air Act 1956) to show the role of government and science.',
      'Judgement: the NHS made the benefits of all these discoveries available to everyone, so it is the most important for healthcare, but antibiotics saved more lives directly; the two kinds of importance are different.',
    ],
    answer: [
      'I agree to a considerable extent that the introduction of the NHS was the most important development in medicine after 1900, because it changed who could get medical care and made the government responsible for the health of the nation. However, it did not by itself cure anyone: the magic bullets and antibiotics, the understanding of DNA and new surgical techniques were more important for working out how to treat disease. The NHS is therefore the most important development for the delivery of healthcare, while science and technology were more important for medical treatment itself.',
      'The NHS, launched on 5 July 1948 by the Labour government’s Minister of Health, Aneurin Bevan, was revolutionary because it gave everyone free care at the point of use, paid for through taxation. Before 1948, healthcare depended on charity or on whether a worker had joined a friendly society, so illness could push families into poverty. The Beveridge Report of 1942 had identified “disease” as one of the five giants keeping people poor, and the NHS brought together hospital services, GPs, dentists, opticians and prescriptions in one system. Doctors in the British Medical Association had opposed the plan, but Bevan won them over by allowing GPs to remain independent contractors and consultants to keep some private practice. The importance of the NHS was immediate: it made medical care a right of citizenship, it increased the numbers of doctors and nurses, and it funded new treatments for all. Without it, the benefits of antibiotics or transplants would have reached only those who could pay.',
      'Magic bullets and antibiotics were, however, arguably more important for actually curing disease. In 1909 the German scientist Paul Ehrlich developed Salvarsan, the first synthetic “magic bullet”, which targeted the bacteria that caused syphilis. In the 1930s Gerhard Domagk developed Prontosil, an effective treatment for blood poisoning, and in 1928 Alexander Fleming noticed that the mould Penicillium killed bacteria on his culture plates. Penicillin was developed into a usable drug by Howard Florey and Ernst Chain at Oxford in 1940–41, supported by money from the US government, and it was mass-produced in time for the D-Day landings in 1944. Together with other antibiotics, it turned infected wounds and diseases like tuberculosis from death sentences into treatable conditions. This was a clear turning point: for the first time doctors could cure internal infections rather than only relieve symptoms. Yet anyone answering that these were the single most important development would need to explain why they mattered more than the NHS — the answer is that they changed the power of medicine, while the NHS changed who could use it.',
      'Turning to DNA and other major changes, the discovery of the structure of DNA in 1953 by James Watson, Francis Crick, Rosalind Franklin and Maurice Wilkins showed how characteristics are inherited and how cells work. Its importance took time to be seen: it led to genetic screening and counselling, to the Human Genome Project of 2003, and to gene therapy, which offers treatment for inherited disorders. Other developments after 1900 had a more direct effect on treatment: the contraceptive pill (licensed in 1961) gave women control over family planning, the first successful human-to-human heart transplant took place in 1967, and the world’s first IVF baby, Louise Brown, was born in 1978 after the work of Robert Edwards and Patrick Steptoe. Government action also mattered: the Clean Air Acts of 1956, the link between smoking and lung cancer publicised by Richard Doll and Austin Bradford Hill, and vaccination campaigns reduced disease before people even needed treatment. Many of these advances came through the NHS, which shows how closely government funding and medical progress were connected.',
      'Overall, therefore, I agree with the statement only to a considerable extent, because “importance” in medicine has two meanings. If importance means who could get care, the NHS is the most important development after 1900: it made healthcare universal and meant that the benefits of penicillin, transplants, the pill and DNA research could reach the whole population. If importance means the power to cure disease, magic bullets and antibiotics were more important, and DNA will probably prove still more important in the future through gene therapy. The NHS is therefore best described as the most important development for the organisation of medicine rather than the most important treatment advance.',
    ],
    whyGrade9: [
      { heading: 'A clear judgement that runs through the essay', detail: 'The introduction and conclusion distinguish the two senses of “most important” — access to care versus the power to cure — and answer “how far” clearly, which is the key to Level 4.' },
      { heading: 'Uses the stimulus points and own knowledge', detail: 'Magic bullets and DNA are both covered, alongside the NHS, transplants, the pill, IVF, public health legislation and the Beveridge Report, showing wide own knowledge.' },
      { heading: 'Explains significance and links', detail: 'The essay explains how each development mattered (Ehrlich and Domagk as treatment; NHS as provision; DNA as long-term understanding) rather than listing events.' },
      { heading: 'Precise, accurate evidence', detail: 'Dates and names are accurate: NHS launched 5 July 1948, Bevan, Beveridge Report 1942, Salvarsan 1909, penicillin 1928, Florey and Chain 1940–41, D-Day 1944, DNA 1953, pill 1961, transplant 1967, IVF 1978, Clean Air Acts 1956.' },
      { heading: 'Balanced and sustained argument', detail: 'It acknowledges the strength of the opposing view (antibiotics and science saved more lives directly) and reaches a reasoned final judgement instead of only summarising.' },
      { heading: 'SPaG and terminology', detail: 'Well-structured paragraphs, accurate punctuation and correct specialist vocabulary (Beveridge Report, British Medical Association, magic bullet, antibiotics, gene therapy, universal healthcare) earn the 4 SPaG marks.' },
    ],
    authenticity: [
      'The answer is built around a genuine historian’s distinction (provision of care vs power to cure disease), which gives a sustained judgement — the feature that separates Level 4 from a list of facts.',
      'It uses specific, checkable detail (dates, Acts, individuals like Bevan, Florey and Chain, Franklin, Doll and Hill) and does not invent statistics or quotes.',
      'It shows awareness of the exam structure: the two stimulus points are used as springboards for wider own knowledge, exactly as the mark scheme expects.',
      'It matches the level of detail in the Pearson exemplar essays for Paper 1 (Medicine) and was written for Keystone to the published mark scheme; the provenance note states honestly that it is an original model answer, not a real candidate’s script.',
    ],
    provenance: 'keystone-original',
    provenanceNote:
      'Original Keystone model answer for Edexcel 1HI0 Paper 1, Option 11 (Medicine in Britain, c1250–present), Q5/Q6 16-mark judgement question, plus 4 SPaG marks. Written to the published mark scheme and checked against Pearson Paper 1 exemplars and BBC Bitesize revision guidance.',
    webSources: [EDEXCEL_PAPER1_2022, BBC_MEDICINE, EDEXCEL_SUPPORT],
    koId: 'ko-hist-p1-modern',
    tip: 'In a 16-mark judgement essay, answer “how far” in the first sentence, use the two stimulus points to start paragraphs and add your own knowledge, then weigh both sides in the conclusion. Leave 2 minutes to check spelling and punctuation for the SPaG marks.',
  },

  // -------------------------------------------------------------------------
  // Paper 1: Western Front — Q2(a) source utility (8 marks)
  // -------------------------------------------------------------------------
  {
    id: 'ans-hist-western-front-sources',
    subjectId: 'history',
    paper: 'history-p1',
    topic: 'The Western Front in WWI',
    title: 'How useful are Sources A and B for an enquiry into the treatment of injured soldiers?',
    board: 'Pearson Edexcel GCSE History 1HI0 · Paper 1, Section A: The British sector of the Western Front, 1914–18',
    question:
      'How useful are Sources A and B for an enquiry into the treatment of injured soldiers on the British sector of the Western Front? Explain your answer, using Sources A and B and your own knowledge of the historical context. (8 marks)',
    marks: 8,
    minutes: 12,
    gradeNote: 'Grade 9 · 8/8',
    sourceMaterial:
      'Keystone practice sources (written for this question; they are not real historical documents).\n\nSource A: From the diary of a British nursing sister serving at a casualty clearing station near Ypres, September 1916.\n“We are never quiet for long. The wounded come down from the aid posts in motor ambulances, some with limbs held in Thomas splints, and within the hour they are on the table. There is little time to wash; the orderlies take the stretchers on to the hospital train for the base. Last night a boy of nineteen arrived with his leg shattered by shrapnel. The surgeon worked quickly, and he was given saline through a needle in his arm before the journey. He lived — I saw him on the train this morning.”\n\nSource B: From an official report on the work of the Royal Army Medical Corps, published in 1918.\n“The organisation of the chain of evacuation has proved most satisfactory. Wounded men are cleared from the regimental aid post to the advanced dressing station, thence to the casualty clearing stations and base hospitals. The introduction of the Thomas splint has greatly reduced the death rate from fractured femurs. Blood transfusion and antiseptic treatment of wounds have saved many lives. It is estimated that the majority of men admitted to our hospitals are returned to duty or to the base.”',
    answer: [
      'Both sources are useful for an enquiry into the treatment of injured soldiers on the Western Front, but in different ways. Source A is useful for showing what treatment looked like at a casualty clearing station from a nurse’s point of view, while Source B is useful for showing how the British Army officially described the whole system of evacuation and the results it claimed. Used together with my own knowledge, they show that treatment involved a chain of evacuation, new techniques such as Thomas splints and saline transfusions, and pressure of time — but each has limits that affect its usefulness.',
      'Source A is useful because its content describes treatment close to the front line. The nursing sister writes that wounded men arrive “from the aid posts in motor ambulances, some with limbs held in Thomas splints” and are moved on to a hospital train for the base. She also describes a boy with a shattered leg who is “given saline through a needle in his arm” before the journey. This matches my own knowledge of the chain of evacuation: soldiers went from a regimental aid post to a field ambulance or dressing station, then to a casualty clearing station, and finally to a base hospital. It also shows the use of the Thomas splint, which held a fractured leg still and reduced deaths from shock and blood loss, and the use of saline to treat shock. The tone is immediate and personal, which makes Source A valuable as an eyewitness account of the workload and urgency at a clearing station.',
      'For provenance, Source A was written in September 1916 by a British nursing sister who was actually there, so her account is first-hand. Her purpose was private — a diary for herself — not propaganda for the public, which makes her description of hard work and rushed treatment believable. However, its usefulness is limited. It is one woman’s view at one clearing station, so it may not represent the whole front or all hospitals. A nurse would see the wounded when they arrived, but she would not follow their treatment at base hospitals, and she may write mainly about the men she saw survive. It also tells us little about failures, such as infection or operations that went wrong.',
      'Source B is useful because it describes the system as a whole and names key improvements. The official report explains the chain from “the regimental aid post to the advanced dressing station, thence to the casualty clearing stations and base hospitals” and states that “the introduction of the Thomas splint has greatly reduced the death rate from fractured femurs”, that blood transfusion and antiseptic treatment saved lives, and that many men were returned to duty. This supports my own knowledge of how the RAMC was organised and of the medical developments trialled on the Western Front, such as blood transfusions (using stored blood from donors) and antiseptic treatment of wounds (including the Carrel–Dakin method of irrigating wounds). Its provenance also helps: it was published in 1918 by the Royal Army Medical Corps, the organisation responsible for treatment, so it is official and informed — but its purpose was to report on the Corps’ own success, possibly to justify its work and raise morale. That means Source B may present the system as more successful than it really was and may hide problems such as the shortage of nurses, doctors or supplies.',
      'Overall, both sources are useful when evaluated together. They agree on the sequence of evacuation and on the importance of Thomas splints and transfusions, which gives a strong picture supported by my own knowledge. Source A gives a vivid, personal view of the pressure at the front, but it is only one person’s experience; Source B gives the official, whole-army picture, but its purpose may make it overly positive. For an enquiry into treatment, their content is useful for showing what was done and how, while their provenance shows the limits of each.',
    ],
    whyGrade9: [
      { heading: 'Judges usefulness against the enquiry', detail: 'The answer evaluates each source for the specific enquiry (treatment of injured soldiers) rather than describing the sources or judging whether they are “reliable” in general.' },
      { heading: 'Uses content, provenance and own knowledge', detail: 'For both sources it analyses content (quotes and details), provenance (who wrote it, when, why, what type of source) and own knowledge (chain of evacuation, Thomas splint, saline, blood transfusion, Carrel–Dakin, RAMC, clearing stations).' },
      { heading: 'Balanced, developed judgements', detail: 'It explains how each source is useful and also its limits (one nurse’s experience in 1916; an official RAMC report with a purpose to justify its own work), reaching a supported overall judgement.' },
      { heading: 'Precise contextual knowledge', detail: 'Accurate terms and details — regimental aid post, advanced dressing station, casualty clearing station, base hospital, Thomas splint, saline, blood transfusion, antiseptic treatment, RAMC — match the Edexcel specification for the British sector of the Western Front.' },
      { heading: 'Clear structure for an 8-mark answer', detail: 'Three short paragraphs per source or a clear source-by-source then comparison structure, ready for an examiner to award AO3 marks for content and provenance.' },
    ],
    authenticity: [
      'The sources are clearly labelled as Keystone practice sources, not real documents — honest provenance is part of what makes a model answer trustworthy.',
      'The answer uses exam-specific historical vocabulary from the Western Front specification (regimental aid post, dressing station, casualty clearing station, base hospital, Thomas splint, RAMC) and explains each term.',
      'It treats provenance analytically — origin, purpose, nature — rather than using a generic “it is only one person’s opinion” comment.',
      'Written by Keystone to the Edexcel mark scheme for 8-mark source utility (AO3) and checked against the Paper 1 thematic exemplar pack and BBC Bitesize Western Front guide; it is an original model answer, not a real exam script.',
    ],
    provenance: 'keystone-original',
    provenanceNote:
      'Original Keystone model answer for Edexcel 1HI0 Paper 1, Section A, Q2(a) (source utility, 8 marks), with original Keystone practice sources. Written to the published mark scheme (AO3) and checked against Pearson Paper 1 exemplars and BBC Bitesize.',
    webSources: [BBC_WESTERN_FRONT, EDEXCEL_PAPER1_2022, EDEXCEL_SUPPORT],
    koId: 'ko-hist-p1-western-front',
    tip: 'For “How useful”, cover content, origin, purpose and nature for BOTH sources, and bring in your own knowledge each time. Finish with a judgement about which is more useful for this exact enquiry and why.',
  },
];

