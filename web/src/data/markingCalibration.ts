// Calibration set for AI marking. Each case is a typical GCSE answer (blank, weak,
// partial or strong) with a strict teacher mark taken from the mark scheme.
// `scripts/check-marking.mjs` measures the local-first marker and, with --live,
// the AI marker against these teacher marks. Keep the set broad: all four main
// boards, 2-, 4- and 6-mark questions, and answers that need examiner judgement.
import type { PaperQuestion } from './schema';

export type CalibrationBoard = 'AQA' | 'Edexcel' | 'OCR' | 'Eduqas';
export type CalibrationQuality = 'blank' | 'weak' | 'partial' | 'strong';

export interface MarkingCalibrationCase {
  id: string;
  board: CalibrationBoard;
  subjectId: string;
  marks: 2 | 4 | 6;
  quality: CalibrationQuality;
  question: PaperQuestion;
  answer: string;
  /** Strict teacher mark against the question's mark scheme. */
  teacherMarks: number;
  /** Why the teacher awarded this mark. */
  teacherNote: string;
}

function q(
  id: string,
  subjectId: string,
  paper: string,
  topic: string,
  subtopic: string,
  marks: 2 | 4 | 6,
  type: PaperQuestion['type'],
  question: string,
  markScheme: { mark: number; text: string }[],
  guidance: string,
): PaperQuestion {
  return { id, subjectId, paper, topic, subtopic, marks, type, tier: 'both', question, markScheme, guidance };
}

export const MARKING_CALIBRATION_CASES: MarkingCalibrationCase[] = [
  // ----------------------------- AQA -----------------------------
  {
    id: 'aqa-chem-2-strong',
    board: 'AQA',
    subjectId: 'chemistry',
    marks: 2,
    quality: 'strong',
    question: q(
      'cal-aqa-chem-2', 'chemistry', 'chemistry-p1', 'Atomic structure', 'Isotopes', 2, 'explain',
      'Describe what is meant by an isotope.',
      [
        { mark: 1, text: 'Atoms of the same element with the same number of protons' },
        { mark: 1, text: 'Different numbers of neutrons' },
      ],
      'Name the particles in the nucleus. Isotopes have the same proton number but a different mass number.',
    ),
    answer: 'Isotopes are atoms of the same element that have the same number of protons but different numbers of neutrons.',
    teacherMarks: 2,
    teacherNote: 'Both mark points are clearly stated with correct wording.',
  },
  {
    id: 'aqa-bio-2-weak',
    board: 'AQA',
    subjectId: 'biology',
    marks: 2,
    quality: 'weak',
    question: q(
      'cal-aqa-bio-2', 'biology', 'biology-p1', 'Cell division', 'Mitosis and meiosis', 2, 'short',
      'Give two differences between mitosis and meiosis.',
      [
        { mark: 1, text: 'Mitosis produces two genetically identical cells' },
        { mark: 1, text: 'Meiosis produces four genetically different gametes' },
      ],
      'Compare the number of cells produced, their genetic identity and whether they are gametes.',
    ),
    answer: 'Mitosis makes body cells.',
    teacherMarks: 0,
    teacherNote: 'No comparison and no mark point earned: "body cells" is not a difference.',
  },
  {
    id: 'aqa-chem-4-partial',
    board: 'AQA',
    subjectId: 'chemistry',
    marks: 4,
    quality: 'partial',
    question: q(
      'cal-aqa-chem-4', 'chemistry', 'chemistry-p1', 'Bonding', 'Metallic bonding', 4, 'explain',
      'Explain why the melting point of magnesium is higher than that of sodium.',
      [
        { mark: 1, text: 'Magnesium has more delocalised electrons' },
        { mark: 1, text: 'Stronger electrostatic attraction between positive ions and delocalised electrons' },
        { mark: 1, text: 'More energy is needed to overcome these attractions' },
        { mark: 1, text: 'Magnesium ions have a higher charge density than sodium ions' },
      ],
      'Compare charge on the ions, the number of delocalised electrons and the strength of the metallic bonds.',
    ),
    answer: 'Magnesium has more delocalised electrons and a stronger electrostatic attraction between the positive ions and the delocalised electrons, so more energy is needed to overcome the attractions.',
    teacherMarks: 3,
    teacherNote: 'Earns points 1, 2 and 3. The charge density point is never mentioned.',
  },
  {
    id: 'aqa-bio-6-strong',
    board: 'AQA',
    subjectId: 'biology',
    marks: 6,
    quality: 'strong',
    question: q(
      'cal-aqa-bio-6', 'biology', 'biology-p1', 'Bioenergetics', 'Leaf adaptations', 6, 'explain',
      'Explain how the structure of a leaf is adapted for photosynthesis.',
      [
        { mark: 1, text: 'Large surface area to absorb light' },
        { mark: 1, text: 'Thin so gases diffuse a short distance' },
        { mark: 1, text: 'Palisade cells contain many chloroplasts' },
        { mark: 1, text: 'Stomata allow carbon dioxide to diffuse in' },
        { mark: 1, text: 'Spongy mesophyll has air spaces for gas diffusion' },
        { mark: 1, text: 'Veins contain xylem to supply water and phloem to transport glucose' },
      ],
      'Link each structure to the job it does in photosynthesis: light, carbon dioxide, water and glucose.',
    ),
    answer: 'The leaf has a large surface area to absorb light. It is thin so gases diffuse a short distance. Palisade cells contain many chloroplasts. Stomata allow carbon dioxide to diffuse in. The spongy mesophyll has air spaces for gas diffusion. Veins contain xylem to supply water and phloem to transport glucose.',
    teacherMarks: 6,
    teacherNote: 'All six adaptive features are present and linked to their function.',
  },

  // ----------------------------- Edexcel -----------------------------
  {
    id: 'edexcel-maths-2-strong',
    board: 'Edexcel',
    subjectId: 'mathematics',
    marks: 2,
    quality: 'strong',
    question: q(
      'cal-edexcel-math-2', 'mathematics', 'mathematics-p1', 'Number', 'Percentages', 2, 'calculate',
      'A coat costs £68. In a sale the price is reduced by 15%. Calculate the sale price of the coat.',
      [
        { mark: 1, text: 'Use the multiplier 0.85: 68 × 0.85 = 57.8' },
        { mark: 1, text: 'Sale price = £57.80' },
      ],
      'A 15% reduction means 85% of the original price remains. Check the answer is less than £68.',
    ),
    answer: '68 × 0.85 = 57.8, so the sale price is £57.80.',
    teacherMarks: 2,
    teacherNote: 'Correct multiplier and working, and the final price is clearly stated with units.',
  },
  {
    id: 'edexcel-maths-2-blank',
    board: 'Edexcel',
    subjectId: 'mathematics',
    marks: 2,
    quality: 'blank',
    question: q(
      'cal-edexcel-math-2b', 'mathematics', 'mathematics-p1', 'Number', 'Percentages', 2, 'calculate',
      'A bike costs £240. In a sale the price is reduced by 20%. Calculate the sale price of the bike.',
      [
        { mark: 1, text: 'Use the multiplier 0.8: 240 × 0.8 = 192' },
        { mark: 1, text: 'Sale price = £192' },
      ],
      'A 20% reduction means 80% remains. Multiply the original price by 0.8.',
    ),
    answer: '',
    teacherMarks: 0,
    teacherNote: 'Blank answer earns 0 marks.',
  },
  {
    id: 'edexcel-chem-4-strong',
    board: 'Edexcel',
    subjectId: 'chemistry',
    marks: 4,
    quality: 'strong',
    question: q(
      'cal-edexcel-chem-4', 'chemistry', 'chemistry-p1', 'Periodic table', 'Group 1', 4, 'explain',
      'Explain why the reactivity of group 1 metals increases down the group.',
      [
        { mark: 1, text: 'The outer electron is further from the nucleus' },
        { mark: 1, text: 'There is more shielding' },
        { mark: 1, text: 'The attraction between the nucleus and the outer electron is weaker' },
        { mark: 1, text: 'Less energy is needed to remove the outer electron' },
      ],
      'Follow the outer electron: distance from the nucleus, shielding, strength of attraction, energy needed to remove it.',
    ),
    answer: 'The outer electron is further from the nucleus and there is more shielding by inner electron shells, so the attraction between the nucleus and the outer electron is weaker and less energy is needed to remove the outer electron.',
    teacherMarks: 4,
    teacherNote: 'All four points are explained in a clear sequence.',
  },
  {
    id: 'edexcel-phys-6-partial',
    board: 'Edexcel',
    subjectId: 'physics',
    marks: 6,
    quality: 'partial',
    question: q(
      'cal-edexcel-phys-6', 'physics', 'physics-p2', 'Electromagnetic induction', 'Transformers', 6, 'explain',
      'Explain how a transformer changes the potential difference of an alternating current.',
      [
        { mark: 1, text: 'An alternating current in the primary coil produces a changing magnetic field' },
        { mark: 1, text: 'The iron core carries the changing magnetic field to the secondary coil' },
        { mark: 1, text: 'The changing magnetic field induces an alternating potential difference in the secondary coil' },
        { mark: 1, text: 'The turns ratio sets the potential difference: Vp/Vs = Np/Ns' },
        { mark: 1, text: 'A step-up transformer has more turns on the secondary coil' },
        { mark: 1, text: 'A step-down transformer has more turns on the primary coil' },
      ],
      'Describe the primary coil, the core, the secondary coil, then explain how the number of turns sets the size of the output.',
    ),
    answer: 'An alternating current in the primary coil produces a changing magnetic field. The iron core carries the changing magnetic field to the secondary coil, where it induces an alternating potential difference. A step-up transformer has more turns on the secondary coil.',
    teacherMarks: 4,
    teacherNote: 'Earns points 1, 2, 3 and 5. No turns ratio equation and no step-down comparison.',
  },

  // ----------------------------- OCR -----------------------------
  {
    id: 'ocr-bio-2-strong',
    board: 'OCR',
    subjectId: 'biology',
    marks: 2,
    quality: 'strong',
    question: q(
      'cal-ocr-bio-2', 'biology', 'biology-p1', 'Transport', 'Red blood cells', 2, 'short',
      'Describe two ways a red blood cell is adapted to carry oxygen.',
      [
        { mark: 1, text: 'Contains haemoglobin to bind oxygen' },
        { mark: 1, text: 'No nucleus so there is more room for haemoglobin' },
      ],
      'Think about haemoglobin, the nucleus and the shape of the cell.',
    ),
    answer: 'A red blood cell contains haemoglobin to bind oxygen and has no nucleus so there is more room for haemoglobin.',
    teacherMarks: 2,
    teacherNote: 'Two clear adaptations, each linked to oxygen transport.',
  },
  {
    id: 'ocr-phys-2-weak',
    board: 'OCR',
    subjectId: 'physics',
    marks: 2,
    quality: 'weak',
    question: q(
      'cal-ocr-phys-2', 'physics', 'physics-p1', 'Electricity', 'Potential difference', 2, 'short',
      'State what is meant by the term potential difference.',
      [
        { mark: 1, text: 'The work done per unit charge' },
        { mark: 1, text: 'The energy transferred per coulomb of charge' },
      ],
      'Define it in terms of energy or work and charge, not with the word voltage.',
    ),
    answer: 'It is the voltage in a circuit.',
    teacherMarks: 0,
    teacherNote: 'Restates the word with an everyday term; no energy or charge idea.',
  },
  {
    id: 'ocr-bio-4-strong',
    board: 'OCR',
    subjectId: 'biology',
    marks: 4,
    quality: 'strong',
    question: q(
      'cal-ocr-bio-4', 'biology', 'biology-p2', 'Homeostasis', 'Blood glucose', 4, 'explain',
      'Explain how the body responds to a rise in blood glucose concentration.',
      [
        { mark: 1, text: 'The pancreas detects the rise in blood glucose' },
        { mark: 1, text: 'The pancreas releases insulin' },
        { mark: 1, text: 'Insulin causes liver and muscle cells to take up glucose' },
        { mark: 1, text: 'Glucose is converted to glycogen for storage' },
      ],
      'Name the organ, the hormone, the target cells and the storage molecule.',
    ),
    answer: 'The pancreas detects the rise in blood glucose and releases insulin. Insulin causes liver and muscle cells to take up glucose, and glucose is converted to glycogen for storage.',
    teacherMarks: 4,
    teacherNote: 'Complete negative feedback sequence with all four points.',
  },
  {
    id: 'ocr-phys-6-partial',
    board: 'OCR',
    subjectId: 'physics',
    marks: 6,
    quality: 'partial',
    question: q(
      'cal-ocr-phys-6', 'physics', 'physics-p2', 'Forces', 'Crumple zones', 6, 'explain',
      "Explain, in terms of forces and momentum, why a car's crumple zone reduces injury in a crash.",
      [
        { mark: 1, text: 'The crumple zone increases the time taken for the car to stop' },
        { mark: 1, text: 'The change in momentum is the same' },
        { mark: 1, text: 'Increasing the time reduces the force on the passengers using F = Δp / t' },
        { mark: 1, text: 'The crumple zone deforms and absorbs kinetic energy' },
        { mark: 1, text: 'This reduces the deceleration of the passengers' },
        { mark: 1, text: 'Seat belts and airbags also increase the time taken to stop' },
      ],
      'Link the crumple zone to time, momentum change, force and deceleration.',
    ),
    answer: 'The crumple zone increases the time taken for the car to stop. The change in momentum is the same, so a longer time means a smaller force on the passengers using F = Δp / t. The crumple zone also deforms and absorbs kinetic energy.',
    teacherMarks: 4,
    teacherNote: 'Earns points 1, 2, 3 and 4. "A longer time means a smaller force" is the same physics as increasing time reducing force. No deceleration or airbag point.',
  },

  // ----------------------------- Eduqas -----------------------------
  {
    id: 'eduqas-chem-2-strong',
    board: 'Eduqas',
    subjectId: 'chemistry',
    marks: 2,
    quality: 'strong',
    question: q(
      'cal-eduqas-chem-2', 'chemistry', 'chemistry-p1', 'Chemical changes', 'Group 1 reactions', 2, 'short',
      'State two observations when sodium reacts with chlorine.',
      [
        { mark: 1, text: 'A bright yellow flame' },
        { mark: 1, text: 'A white solid is formed' },
      ],
      'Describe what you see, not the name of the product.',
    ),
    answer: 'There is a bright yellow flame and a white solid is formed.',
    teacherMarks: 2,
    teacherNote: 'Both observations are correct and clear.',
  },
  {
    id: 'eduqas-hist-2-blank',
    board: 'Eduqas',
    subjectId: 'history',
    marks: 2,
    quality: 'blank',
    question: q(
      'cal-eduqas-hist-2', 'history', 'history-p1', 'Causes of the First World War', 'Alliances', 2, 'short',
      'Describe one cause of the First World War.',
      [
        { mark: 1, text: 'The alliance system divided Europe into two armed camps' },
        { mark: 1, text: 'The assassination of Archduke Franz Ferdinand in 1914 triggered the crisis' },
      ],
      'Name one long-term or short-term cause and add one specific detail.',
    ),
    answer: '',
    teacherMarks: 0,
    teacherNote: 'Blank answer earns 0 marks.',
  },
  {
    id: 'eduqas-hist-4-partial',
    board: 'Eduqas',
    subjectId: 'history',
    marks: 4,
    quality: 'partial',
    question: q(
      'cal-eduqas-hist-4', 'history', 'history-p1', 'Weimar Germany', 'Treaty of Versailles', 4, 'explain',
      'Explain why the Treaty of Versailles was unpopular in Germany in 1919.',
      [
        { mark: 1, text: 'Germany was forced to accept sole war guilt' },
        { mark: 1, text: 'Germany had to pay reparations of £6.6 billion' },
        { mark: 1, text: 'Germany lost territories and 10% of its population' },
        { mark: 1, text: 'The army was limited to 100,000 men and conscription was banned' },
      ],
      'Cover war guilt, reparations, land and the armed forces. Explain why each angered Germans.',
    ),
    answer: 'In 1919 Germany was forced to accept the war guilt clause and pay £6.6 billion in reparations. Its army was limited to 100,000 men.',
    teacherMarks: 3,
    teacherNote: 'War guilt, reparations and the 100,000-man army are all present. No land loss and no conscription ban.',
  },
  {
    id: 'eduqas-hist-6-strong',
    board: 'Eduqas',
    subjectId: 'history',
    marks: 6,
    quality: 'strong',
    question: q(
      'cal-eduqas-hist-6', 'history', 'history-p2', 'Nazi Germany', 'Young people', 6, 'explain',
      'Explain how the lives of young people changed in Nazi Germany between 1933 and 1939.',
      [
        { mark: 1, text: 'Boys joined the Hitler Youth and were trained for military service' },
        { mark: 1, text: 'Girls joined the League of German Maidens and were prepared for motherhood' },
        { mark: 1, text: 'School lessons taught Nazi ideology and eugenics' },
        { mark: 1, text: 'Textbooks were rewritten to support Nazi ideas' },
        { mark: 1, text: 'Young people were encouraged to report parents who opposed the Nazis' },
        { mark: 1, text: 'Schemes like the RAD gave young people work' },
      ],
      'Use separate paragraphs for youth groups, school and work.',
    ),
    answer: 'Boys joined the Hitler Youth and were trained for military service, while girls joined the League of German Maidens and were prepared for motherhood. School lessons taught Nazi ideology and eugenics, and textbooks were rewritten to support Nazi ideas. Young people were encouraged to report parents who opposed the Nazis. Schemes like the RAD gave young people work.',
    teacherMarks: 6,
    teacherNote: 'Six specific changes, each explained with accurate detail.',
  },
];

/** Quick summary used by the report and the checks. */
export function calibrationSummary(cases: MarkingCalibrationCase[] = MARKING_CALIBRATION_CASES) {
  const boards = Array.from(new Set(cases.map((c) => c.board))).sort();
  const marks = Array.from(new Set(cases.map((c) => c.marks))).sort();
  const qualities = Array.from(new Set(cases.map((c) => c.quality))).sort();
  return { total: cases.length, boards, marks, qualities };
}
