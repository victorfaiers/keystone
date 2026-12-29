// Full-page sheet designs for the core-subject knowledge organisers:
// Edexcel GCSE Maths, AQA GCSE English Language and Literature, Edexcel GCSE
// Spanish, OCR Cambridge National IT, AQA GCSE Religious Studies, Eduqas GCSE
// Graphic Communication. Layered on top of the core facts in ko-core.ts,
// ko-spanish.ts, ko-it.ts and ko-graphics-rs.ts.

import type { KoSheet } from './schema';

const EDEXCEL_MATHS = {
  label: 'Edexcel GCSE Mathematics (1MA1) specification',
  url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/mathematics/2015/specification-and-sample-assesment/gcse-maths-2015-specification.pdf',
  note: 'Official content, assessment objectives and paper structure.',
};
const BBC_MATHS = {
  label: 'BBC Bitesize: GCSE Maths revision (Edexcel)',
  url: 'https://bbc.co.uk/bitesize/examspecs/z9p3mnb',
  note: 'Topic notes, worked examples and quizzes.',
};
const PMT_MATHS = {
  label: 'Physics & Maths Tutor: GCSE Maths past papers',
  url: 'https://physicsandmathstutor.com/past-papers/gcse-maths/',
  note: 'Past papers, mark schemes and model answers by topic.',
};
const AQA_ENG_LANG = {
  label: 'AQA GCSE English Language 8700: specification at a glance',
  url: 'https://www.aqa.org.uk/subjects/english/gcse/english-8700/specification/specification-at-a-glance',
  note: 'Official paper structure and assessment objectives.',
};
const AQA_ENG_LIT = {
  label: 'AQA GCSE English Literature 8702: specification at a glance',
  url: 'https://www.aqa.org.uk/subjects/english/gcse/english-literature-8702/specification/specification-at-a-glance',
  note: 'Official papers, texts and assessment objectives.',
};
const PMT_LANG = {
  label: 'Physics & Maths Tutor: AQA GCSE English Language',
  url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa-language/',
  note: 'Language notes, practice papers and guides.',
};
const PMT_MACBETH = {
  label: 'Physics & Maths Tutor: AQA Macbeth',
  url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/macbeth/',
  note: 'Context, character profiles, themes and an essay guide.',
};
const PMT_CAROL = {
  label: 'Physics & Maths Tutor: AQA A Christmas Carol',
  url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/a-christmas-carol/',
  note: 'Context, stave summaries, characters and key quotations.',
};
const PMT_INSPECTOR = {
  label: 'Physics & Maths Tutor: AQA An Inspector Calls',
  url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/an-inspector-calls/',
  note: 'Character guides, themes, context and quotations.',
};
const PMT_POWER = {
  label: 'Physics & Maths Tutor: AQA Power and Conflict',
  url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/power-and-conflict/',
  note: 'Guides to all 15 poems with context and comparison ideas.',
};
const PMT_JEKYLL = {
  label: 'Physics & Maths Tutor: AQA Dr Jekyll and Mr Hyde',
  url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/dr-jekyll-and-mr-hyde',
  note: 'Context, chapter summaries, characters and quotations.',
};
const PMT_ROMEO = {
  label: 'Physics & Maths Tutor: AQA Romeo and Juliet',
  url: 'https://physicsandmathstutor.com/english-revision/gcse-aqa/romeo-and-juliet/',
  note: 'Context, characters, themes and key quotations.',
};
const AQA_EXEMPLARS = {
  label: 'AQA: GCSE English Literature answers and commentary (sample set 1)',
  url: 'https://filestore.aqa.org.uk/resources/english/AQA-8702-EX-COMMENTARY.PDF',
  note: 'Official exemplar answers with examiner commentary.',
};
const BBC_ENG_LIT = {
  label: 'BBC Bitesize: GCSE English Literature revision resources',
  url: 'https://www.bbc.co.uk/bitesize/articles/zm2k7v4',
  note: 'Sample exam questions and text guides by board.',
};

export const KO_SHEETS_CORE: Record<string, KoSheet> = {
  // ---------------------------------------------------------------------
  // Mathematics (Edexcel 1MA1)
  // ---------------------------------------------------------------------
  'ko-math-number': {
    overview:
      'Every numerical skill on Edexcel Maths, from fractions and percentages to standard form, surds and bounds, with the method for each type of question.',
    bigQuestion: 'How do I choose the right numerical method and show every step for full marks?',
    sections: [
      {
        heading: 'Fractions and decimals',
        icon: 'calculator',
        bullets: [
          'Add and subtract: write both fractions over a common denominator first.',
          'Multiply straight across: numerators together, denominators together.',
          'Divide by a fraction: keep the first, change ÷ to ×, and flip the second fraction (multiply by the reciprocal).',
          'Mixed numbers: convert to improper fractions before multiplying or dividing.',
          'Fraction to decimal: divide the numerator by the denominator. 1/3 = 0.333… recurs.',
        ],
      },
      {
        heading: 'Percentages with multipliers',
        icon: 'chart-column',
        bullets: [
          'Percentage of an amount = (percentage ÷ 100) × amount.',
          'Percentage change = (change ÷ original) × 100.',
          'A 20% increase is × 1.2; a 15% decrease is × 0.85.',
          'Reverse percentage: divide by the multiplier. After 20% off, the sale price is 80% of the original, so divide by 0.8.',
          'Simple interest adds the same amount each year; compound interest uses amount = principal × multiplierⁿ. Depreciation is repeated decrease (multiplier less than 1).',
        ],
      },
      {
        heading: 'Powers, roots and standard form',
        icon: 'zap',
        bullets: [
          'aᵐ × aⁿ = aᵐ⁺ⁿ; aᵐ ÷ aⁿ = aᵐ⁻ⁿ; (aᵐ)ⁿ = aᵐⁿ; a⁰ = 1; a⁻ⁿ = 1 ÷ aⁿ.',
          'Higher: a^(m/n) = (ⁿ√a)ᵐ — the denominator is the root, the numerator is the power.',
          'Standard form: A × 10ⁿ where 1 ≤ A < 10. Use it for very large or very small numbers.',
          'On a calculator use the ×10ˣ or EXP key, not × 10 then the power key.',
          'To multiply standard form: multiply the A values and add the powers of 10.',
        ],
      },
      {
        heading: 'Surds, bounds and counting',
        icon: 'triangle-alert',
        bullets: [
          'Simplify surds by finding a square factor: √12 = √(4 × 3) = 2√3.',
          'Rationalise a denominator by multiplying top and bottom by the surd: 1/√2 = √2/2.',
          'Higher: (a + √b)(a − √b) = a² − b, so the surd disappears.',
          'Bounds: a number rounded to 2 decimal places lies in x − 0.005 ≤ value < x + 0.005.',
          'Product rule for counting: if one choice has m options and another has n options, there are m × n combinations.',
        ],
      },
    ],
    terms: [
      { term: 'Numerator', meaning: 'The top number of a fraction.' },
      { term: 'Denominator', meaning: 'The bottom number of a fraction.' },
      { term: 'Reciprocal', meaning: 'The fraction flipped upside down; multiplying by it is the same as dividing by the original.' },
      { term: 'Multiplier', meaning: 'The decimal you multiply by for a percentage change, e.g. 1.2 for +20%.' },
      { term: 'Compound interest', meaning: 'Interest on the original amount and on earlier interest: principal × multiplierⁿ.' },
      { term: 'Standard form', meaning: 'A × 10ⁿ with 1 ≤ A < 10.' },
      { term: 'Surd', meaning: 'A root that cannot be written as a fraction, such as √2.' },
      { term: 'Error interval', meaning: 'The range of values a rounded number could have come from.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Percentage questions: pick the method',
      note: 'Match the question to a multiplier before you calculate.',
      steps: [
        { label: 'Find a percentage of an amount', note: 'amount × (p ÷ 100)' },
        { label: 'Increase or decrease by p%', note: '× (1 ± p ÷ 100)' },
        { label: 'Reverse a percentage change', note: 'divide by the multiplier' },
        { label: 'Repeated change', note: '× multiplierⁿ' },
      ],
    },
    phrases: [
      'The multiplier is 1.2, so the new value is £240 × 1.2 = £288.',
      'Dividing by 0.8 reverses a 20% decrease, because the sale price is 80% of the original.',
      '3.2 × 10⁴ is the same as 32,000 in ordinary form.',
    ],
    mistakes: [
      'Adding percentages instead of multiplying multipliers: a 10% rise then a 10% fall gives 1.1 × 0.9 = 0.99, not 1.',
      'Rounding too early on a calculator. Keep at least 4 significant figures and round only the final answer.',
      'Writing standard form as 32 × 10³ instead of 3.2 × 10⁴.',
      'Forgetting that an error interval is ≤ on one side and < on the other.',
    ],
    sources: [EDEXCEL_MATHS, BBC_MATHS],
  },

  'ko-math-algebra': {
    overview:
      'The language of algebra: expand, factorise, rearrange, solve equations and sketch graphs — plus Higher proof and functions.',
    bigQuestion: 'How do I set out algebra so that every method mark is earned?',
    sections: [
      {
        heading: 'Expanding, factorising and equations',
        icon: 'brackets',
        bullets: [
          'Expand: multiply every term in the first bracket by every term in the second. (x + 3)(x − 5) = x² − 2x − 15.',
          'Factorise: always take out a common factor first, then use difference of two squares a² − b² = (a + b)(a − b) or split the middle term for x² + bx + c.',
          'Solve linear equations by doing the same operation to both sides: unknowns on one side, numbers on the other.',
          'Simultaneous equations: elimination (make one variable\'s coefficients equal, then add or subtract) or substitution.',
          'Rearrange formulae with inverse operations, line by line, doing the same to both sides.',
        ],
      },
      {
        heading: 'Quadratics and sequences',
        icon: 'chart-column',
        bullets: [
          'Rearrange to ax² + bx + c = 0, then solve by factorising, completing the square, or the quadratic formula x = (−b ± √(b² − 4ac)) ÷ 2a.',
          'The discriminant b² − 4ac tells you how many real roots there are: positive = 2, zero = 1 repeated root, negative = 0.',
          'Arithmetic sequence: nth term = an + b, where a is the common difference.',
          'Higher: a quadratic sequence has nth term an² + bn + c; the second difference is 2a.',
          'Inequalities: reverse the sign when you multiply or divide by a negative number. Use an open circle for < or > and a filled circle for ≤ or ≥.',
        ],
      },
      {
        heading: 'Graphs to recognise and transform',
        icon: 'workflow',
        bullets: [
          'Straight line y = mx + c: gradient m = (y₂ − y₁) ÷ (x₂ − x₁), y-intercept c.',
          'Parallel lines have equal gradients; perpendicular gradients multiply to −1 (Higher).',
          'Shapes: quadratic (parabola), cubic (S-shape), reciprocal (two branches), exponential (growth or decay), trigonometric (sine, cosine, tangent).',
          'y = f(x) + a translates the graph by (0, a); y = f(x + a) translates it by (−a, 0).',
        ],
      },
      {
        heading: 'Higher: proof, functions and inequalities',
        icon: 'check-check',
        bullets: [
          'Algebraic proof: use n and n + 1 for consecutive integers, 2n for even and 2n + 1 for odd numbers, and finish with a clear statement.',
          'Composite functions: fg(x) means f(g(x)) — do g first. Work outwards from the inside.',
          'The inverse function f⁻¹ reverses the operations of f; swap x and y, rearrange, then relabel.',
          'Quadratic inequalities: sketch the graph, find the critical values from the roots, then read off the region from the sketch.',
          'Represent regions in two variables by drawing the boundary line (solid for ≤ or ≥, dashed for < or >) and testing a point.',
        ],
      },
    ],
    terms: [
      { term: 'Root', meaning: 'A value of x that makes the equation equal to zero; where a graph crosses the x-axis.' },
      { term: 'Discriminant', meaning: 'b² − 4ac, which shows how many real roots a quadratic has.' },
      { term: 'Gradient', meaning: 'The steepness of a line: change in y ÷ change in x.' },
      { term: 'nth term', meaning: 'A formula for any term in a sequence, e.g. 4n − 3.' },
      { term: 'Composite function', meaning: 'fg(x) = f(g(x)): apply g first, then f.' },
      { term: 'Inverse function', meaning: 'f⁻¹(x): the function that undoes f.' },
      { term: 'Inequality', meaning: 'A statement that one expression is greater than, less than or equal to another.' },
      { term: 'Proof', meaning: 'A logical argument that shows a statement is always true, using algebra and general cases.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Solving a quadratic equation',
      steps: [
        { label: 'Rearrange to ax² + bx + c = 0', note: 'Move every term to one side' },
        { label: 'Factorise — or use the formula', note: 'x = (−b ± √(b² − 4ac)) ÷ 2a' },
        { label: 'Work out both values of x', note: 'A quadratic usually has two roots' },
        { label: 'Substitute back to check', note: 'Both roots should satisfy the original equation' },
      ],
    },
    phrases: [
      'x² − 2x − 15 = 0 factorises to (x − 5)(x + 3), so x = 5 or x = −3.',
      'The discriminant is b² − 4ac = 9 − 20 = −11, which is negative, so there are no real roots.',
      'The nth term is 4n − 3 because the common difference is 4 and the zero term is −3.',
    ],
    mistakes: [
      'Sign errors when expanding brackets that contain negatives.',
      'Forgetting to reverse the inequality sign when dividing by a negative number.',
      'Saying "no roots" when the discriminant is 0: there is one repeated root.',
      'Treating fg(x) as f(x) × g(x). It means f(g(x)).',
    ],
    sources: [EDEXCEL_MATHS, BBC_MATHS],
  },

  'ko-math-ratio': {
    overview:
      'Ratio, proportion, compound measures and rates of change, with the multiplier and scale-factor shortcuts examiners expect.',
    bigQuestion: 'How do I link two quantities and keep the units and scale factors right?',
    sections: [
      {
        heading: 'Ratio and scale',
        icon: 'scale',
        bullets: [
          'Share an amount in a ratio: add the parts, divide the amount by the total shares to find one share, then multiply by each part.',
          'Write ratios in simplest form by dividing by the highest common factor.',
          'A proportion compares a part to a whole. Direct proportion: y = kx. Inverse proportion: y = k ÷ x.',
          'Scale factor = new length ÷ original length. Area uses the scale factor squared; volume uses it cubed.',
          'Map scale 1 : 25,000 means 1 cm on the map is 25,000 cm = 250 m in real life.',
        ],
      },
      {
        heading: 'Compound measures and rates',
        icon: 'calculator',
        bullets: [
          'speed = distance ÷ time; density = mass ÷ volume; pressure = force ÷ area.',
          'Convert units before calculating: 15 minutes = 0.25 hours.',
          'Distance–time graph: gradient = speed. Velocity–time graph: gradient = acceleration.',
          'On a curved graph, a tangent gives the instantaneous rate of change; a chord gives the average rate over an interval.',
        ],
      },
      {
        heading: 'Repeated change and proportion graphs',
        icon: 'chart-column',
        bullets: [
          'Repeated percentage change: final = start × multiplierⁿ. A £12,000 car losing 15% a year is worth £12,000 × 0.85³ after 3 years.',
          'A multiplier between 0 and 1 models exponential decay; a multiplier above 1 models exponential growth.',
          'Higher: if y ∝ x², write y = kx² and find k from a pair of values.',
          'Higher: if y ∝ 1/x, write y = k ÷ x. A graph of y against 1/x is a straight line through the origin.',
        ],
      },
    ],
    terms: [
      { term: 'Ratio', meaning: 'A comparison of parts, such as 2 : 3.' },
      { term: 'Proportion', meaning: 'A comparison of a part to a whole, or two quantities that change together.' },
      { term: 'Scale factor', meaning: 'New length ÷ original length; squared for area and cubed for volume.' },
      { term: 'Direct proportion', meaning: 'Two quantities increase at the same rate: y = kx.' },
      { term: 'Inverse proportion', meaning: 'One quantity increases as the other decreases: y = k ÷ x.' },
      { term: 'Compound measure', meaning: 'A measure made from two others, such as speed (distance ÷ time).' },
      { term: 'Gradient', meaning: 'The rate of change on a graph: change in y ÷ change in x.' },
      { term: 'Rate of change', meaning: 'How quickly one quantity changes compared with another.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Sharing £240 in the ratio 2 : 3 : 5',
      steps: [
        { label: 'Add the parts', note: '2 + 3 + 5 = 10 shares' },
        { label: 'Find one share', note: '£240 ÷ 10 = £24' },
        { label: 'Multiply each part', note: '£48, £72 and £120' },
        { label: 'Check', note: '£48 + £72 + £120 = £240' },
      ],
    },
    phrases: [
      'Speed = distance ÷ time, so the average speed is 120 km ÷ 1.5 h = 80 km/h.',
      'The length scale factor is 3, so the area scale factor is 3² = 9.',
      'Folding paper in half three times multiplies its area by 0.5³ = 0.125.',
    ],
    mistakes: [
      'Forgetting the area scale factor is squared and the volume scale factor is cubed.',
      'Mixing units, e.g. using minutes with a speed in km/h.',
      'Adding 20% to a sale price to reverse a 20% discount, instead of dividing by 0.8.',
      'Confusing direct and inverse proportion graphs.',
    ],
    sources: [EDEXCEL_MATHS, PMT_MATHS],
  },

  'ko-math-geometry': {
    overview:
      'Angles, area, volume, Pythagoras, trigonometry, transformations and circle theorems — with the reasons and units that earn marks.',
    bigQuestion: 'How do I justify each angle and choose the right formula for shape problems?',
    sections: [
      {
        heading: 'Angles and polygons',
        icon: 'pen-tool',
        bullets: [
          'Angles on a straight line add to 180°; around a point they add to 360°; vertically opposite angles are equal.',
          'Angles in a triangle add to 180°; in a quadrilateral they add to 360°.',
          'Parallel lines: alternate angles (Z) are equal, corresponding angles (F) are equal, co-interior angles (C) add to 180°.',
          'Exterior angles of any polygon add to 360°. For a regular polygon, each exterior angle = 360° ÷ n and each interior angle = 180° − exterior angle.',
          'Interior angles of an n-sided polygon add to (n − 2) × 180°. Always give a geometric reason beside your answer.',
        ],
      },
      {
        heading: 'Area, volume and circles',
        icon: 'box',
        bullets: [
          'Area: rectangle lw; triangle ½bh; parallelogram bh; trapezium ½(a + b)h; circle πr²; circumference 2πr.',
          'Sector area = (θ ÷ 360) × πr²; arc length = (θ ÷ 360) × 2πr.',
          'Prism volume = cross-sectional area × length. Cylinder V = πr²h; cone V = ⅓πr²h; sphere V = (4/3)πr³.',
          'Surface area of a sphere is 4πr²; curved surface area of a cone is πrl.',
          'Give units: cm² for area, cm³ for volume, and match the units in the question.',
        ],
      },
      {
        heading: 'Pythagoras, trigonometry and bearings',
        icon: 'workflow',
        bullets: [
          'Pythagoras: a² + b² = c², where c is the hypotenuse. To find a shorter side, subtract: a² = c² − b².',
          'Label the hypotenuse, opposite and adjacent from the angle. SOH CAH TOA: sin = O/H, cos = A/H, tan = O/A.',
          'Use sin⁻¹, cos⁻¹ and tan⁻¹ to find an angle. Exact values include sin 30° = ½, cos 60° = ½, tan 45° = 1, sin 90° = 1.',
          'Higher: sine rule a ÷ sin A = b ÷ sin B = c ÷ sin C; cosine rule a² = b² + c² − 2bc cos A; area = ½ab sin C.',
          'Bearings are measured clockwise from north and written with three digits, e.g. 045°.',
        ],
      },
      {
        heading: 'Transformations, similarity and circle theorems',
        icon: 'layers',
        bullets: [
          'Describe every transformation fully: translation (column vector), rotation (angle, direction, centre), reflection (mirror line), enlargement (scale factor, centre).',
          'Higher: a negative scale factor enlarges through the centre onto the opposite side and inverts the shape.',
          'Congruent shapes are identical (SSS, SAS, ASA, RHS). Similar shapes have equal angles and proportional sides; area ratio = k², volume ratio = k³.',
          'Constructions and loci: perpendicular bisector (equidistant from two points), angle bisector (equidistant from two lines).',
          'Higher circle theorems: angle in a semicircle is 90°; angle at the centre is twice the angle at the circumference; angles in the same segment are equal; opposite angles of a cyclic quadrilateral add to 180°; a radius is perpendicular to a tangent; tangents from an external point are equal.',
        ],
      },
    ],
    terms: [
      { term: 'Alternate angles', meaning: 'Equal angles on opposite sides of a transversal between parallel lines (Z shape).' },
      { term: 'Bearing', meaning: 'An angle measured clockwise from north, written with three digits.' },
      { term: 'Locus', meaning: 'The set of all points that obey a rule.' },
      { term: 'Congruence', meaning: 'Two shapes identical in every way.' },
      { term: 'Similarity', meaning: 'Shapes with equal angles and sides in the same ratio.' },
      { term: 'Tangent', meaning: 'A line touching a circle at exactly one point, perpendicular to the radius there.' },
      { term: 'Cyclic quadrilateral', meaning: 'A four-sided shape whose vertices all lie on a circle; opposite angles add to 180°.' },
      { term: 'Column vector', meaning: 'A translation written as (x over y): x right, y up.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Trigonometry: which rule?',
      steps: [
        { label: 'Right-angled triangle?', note: 'Pythagoras or SOH CAH TOA' },
        { label: 'Any triangle with a matching side and angle?', note: 'Sine rule: a ÷ sin A = b ÷ sin B' },
        { label: 'Two sides and the angle between them?', note: 'Cosine rule: a² = b² + c² − 2bc cos A' },
        { label: 'Need the area?', note: 'Area = ½ab sin C' },
      ],
    },
    phrases: [
      'x = 65° because angles in a triangle add to 180° and vertically opposite angles are equal.',
      'sin θ = 6 ÷ 10 = 0.6, so θ = sin⁻¹(0.6) = 36.9° to 1 d.p.',
      'Volume = π × 7² × 20 = 3079 cm³ to 4 significant figures.',
    ],
    mistakes: [
      'Choosing the wrong trigonometric ratio because the sides were labelled from the wrong angle.',
      'Forgetting to square or cube the units for area and volume.',
      'Giving an angle answer with no reason.',
      'Using the sine rule when the triangle is right-angled and SOH CAH TOA is quicker.',
    ],
    sources: [EDEXCEL_MATHS, BBC_MATHS],
  },

  'ko-math-prob': {
    overview:
      'Probability from the basic scale to tree diagrams, two-way tables and conditional probability, with a method for every question type.',
    bigQuestion: 'How do I decide whether to add, multiply or use a complement?',
    sections: [
      {
        heading: 'The basics',
        icon: 'target',
        bullets: [
          'Probability runs from 0 (impossible) to 1 (certain). P(event) = favourable outcomes ÷ total possible outcomes.',
          'The probability that an event does not happen is P(not A) = 1 − P(A). Probabilities of an exhaustive set of outcomes add to 1.',
          'Expected number of successes = probability × number of trials.',
          'Relative frequency = number of successes ÷ number of trials. With more trials it gets closer to the true probability.',
        ],
      },
      {
        heading: 'Combined events',
        icon: 'workflow',
        bullets: [
          'Independent events: P(A and B) = P(A) × P(B).',
          'Mutually exclusive events cannot happen together: P(A or B) = P(A) + P(B).',
          'Sample space diagrams list every outcome of two events systematically so none are missed.',
          'Two-way tables organise data by two categories and make probabilities easy to read.',
          'Tree diagrams: multiply along the branches, add the outcomes that meet the condition. For "without replacement", the second set of branches changes.',
        ],
      },
      {
        heading: 'Higher: conditional probability and independence',
        icon: 'layers',
        bullets: [
          'P(A given B) = P(A and B) ÷ P(B). Read the "given" as narrowing the sample space to B.',
          'Events are independent when P(A and B) = P(A) × P(B), or when P(A given B) = P(A).',
          'Use Venn diagrams and two-way tables to find conditional probabilities without listing every outcome.',
          'For "at least one" questions, find 1 − P(none) unless the sample space is very small.',
        ],
      },
    ],
    terms: [
      { term: 'Outcome', meaning: 'One possible result of a trial.' },
      { term: 'Sample space', meaning: 'All possible outcomes of an experiment, often shown in a diagram.' },
      { term: 'Mutually exclusive', meaning: 'Events that cannot happen at the same time; add their probabilities.' },
      { term: 'Independent events', meaning: 'Events where one does not affect the other; multiply their probabilities.' },
      { term: 'Tree diagram', meaning: 'A branching diagram that shows combined probabilities.' },
      { term: 'Relative frequency', meaning: 'Experimental probability: successes ÷ trials.' },
      { term: 'Conditional probability', meaning: 'The probability of an event given that another has happened.' },
      { term: 'Venn diagram', meaning: 'Overlapping circles showing sets and their intersections.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'One question, one method',
      steps: [
        { label: 'Single event?', note: 'P = favourable ÷ total' },
        { label: 'Independent events (and)?', note: 'Multiply' },
        { label: 'Mutually exclusive (or)?', note: 'Add' },
        { label: '"At least one"?', note: '1 − P(none)' },
        { label: 'Without replacement?', note: 'Change the probabilities on the second branches' },
      ],
    },
    phrases: [
      'P(not A) = 1 − 0.35 = 0.65.',
      'The events are independent, so P(both) = 0.4 × 0.7 = 0.28.',
      'The probability of rolling a total of 7 with two dice is 6/36 = 1/6.',
    ],
    mistakes: [
      'Adding probabilities for independent events instead of multiplying.',
      'Forgetting to change the second branches for "without replacement".',
      'Treating mutually exclusive events as independent (or the other way round).',
      'Missing the complement shortcut for "at least one" questions.',
    ],
    sources: [EDEXCEL_MATHS, BBC_MATHS],
  },

  'ko-math-stats': {
    overview:
      'Collect data, summarise it with averages and spread, draw the right chart and compare distributions like an examiner.',
    bigQuestion: 'How do I describe data accurately and compare two distributions?',
    sections: [
      {
        heading: 'Collecting data',
        icon: 'search',
        bullets: [
          'Primary data is collected by you; secondary data was collected by someone else.',
          'A population is the whole group; a sample is a smaller group chosen to represent it.',
          'A random sample gives every member an equal chance of being chosen, which reduces bias.',
          'Questionnaires need clear, unbiased questions and response boxes that do not overlap. Avoid leading questions.',
        ],
      },
      {
        heading: 'Averages and spread',
        icon: 'chart-column',
        bullets: [
          'Mean = total of values ÷ number of values; median = middle value when ordered (or the mean of the two middle values); mode = most common value.',
          'Range = highest − lowest. It measures spread.',
          'Compare two distributions using one average (mean or median) and one measure of spread (range or interquartile range).',
          'For grouped data, use midpoints to estimate the mean. The median and IQR are not affected by extreme values.',
          'Always write averages with their units, e.g. "12 minutes".',
        ],
      },
      {
        heading: 'Charts and scatter graphs',
        icon: 'workflow',
        bullets: [
          'Bar charts and pictograms for discrete or categorical data; pie charts for proportions (angle = frequency ÷ total × 360°); line graphs for change over time.',
          'Scatter graphs show the relationship between two variables: positive, negative or no correlation.',
          'Draw a line of best fit through the middle of the points and use it to estimate values.',
          'Correlation does not prove that one variable causes the other.',
        ],
      },
      {
        heading: 'Higher: cumulative frequency, box plots and histograms',
        icon: 'layers',
        bullets: [
          'Cumulative frequency graphs plot the running total up to each value.',
          'Median at half the total frequency; lower quartile at one quarter; upper quartile at three quarters.',
          'Interquartile range = upper quartile − lower quartile. Box plots compare the median and IQR of two distributions.',
          'Histograms plot frequency density = frequency ÷ class width on the vertical axis, so the area of each bar is proportional to frequency.',
          'Use frequency density, not frequency, whenever class widths are unequal.',
        ],
      },
    ],
    terms: [
      { term: 'Population', meaning: 'The whole group being studied.' },
      { term: 'Sample', meaning: 'A smaller group chosen to represent the population.' },
      { term: 'Bias', meaning: 'A sample or question that unfairly favours some outcomes or groups.' },
      { term: 'Median', meaning: 'The middle value when the data is ordered.' },
      { term: 'Interquartile range', meaning: 'Upper quartile − lower quartile; the spread of the middle 50%.' },
      { term: 'Correlation', meaning: 'The relationship between two variables on a scatter graph.' },
      { term: 'Line of best fit', meaning: 'A straight line drawn through the trend of the points on a scatter graph.' },
      { term: 'Frequency density', meaning: 'Frequency ÷ class width, plotted on a histogram.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Choose the right chart',
      steps: [
        { label: 'Categories or discrete data', note: 'Bar chart or pictogram' },
        { label: 'Parts of a whole', note: 'Pie chart: angle = frequency ÷ total × 360°' },
        { label: 'Change over time', note: 'Line graph' },
        { label: 'Two variables', note: 'Scatter graph with a line of best fit' },
        { label: 'Grouped continuous data', note: 'Histogram with frequency density' },
      ],
    },
    phrases: [
      'The median is 14 minutes, which is higher than Class A\'s median of 11 minutes.',
      'The interquartile range is 18 − 9 = 9, so the middle 50% of times are spread over 9 minutes.',
      'The pie chart angle for "walk" is (8 ÷ 40) × 360° = 72°.',
    ],
    mistakes: [
      'Finding the median without putting the data in order first.',
      'Giving the pie chart angle when the question asks for the frequency.',
      'Drawing a line of best fit through the first and last points instead of the trend.',
      'Saying correlation proves that one variable causes the other.',
    ],
    sources: [EDEXCEL_MATHS, PMT_MATHS],
  },

  // ---------------------------------------------------------------------
  // English Language (AQA 8700)
  // ---------------------------------------------------------------------
  'ko-eng-lang-p1': {
    overview:
      'Paper 1 in one page: one fiction source, four reading questions and a 40-mark creative writing task — with a timing plan that keeps you finishing.',
    bigQuestion: 'How do I analyse an unseen fiction extract and write a Grade 9 description or story?',
    sections: [
      {
        heading: 'The paper at a glance',
        icon: 'clock',
        bullets: [
          '1 hour 45 minutes, 80 marks, 50% of the GCSE.',
          'Section A (reading): 40 marks on one unseen piece of literary fiction — Q1 4 marks, Q2 8, Q3 8, Q4 20.',
          'Section B (writing): 40 marks — Q5 description or narrative, 24 marks for content and organisation (AO5) and 16 for technical accuracy (AO6).',
          'Q1 retrieval; Q2 language; Q3 structure; Q4 evaluation; Q5 creative writing.',
          'Plan your time: 15 minutes reading the source, then 5, 10, 10 and 20 minutes on Q1–Q4, and about 40 minutes on Q5.',
        ],
      },
      {
        heading: 'Reading questions Q1–Q3',
        icon: 'eye',
        bullets: [
          'Q1: shade four true statements about the lines given. Only four — check every option against the exact words.',
          'Q2: choose two or three short quotations. Name a language method (word choice, metaphor, simile, personification, repetition, sensory language) and explain its effect on the reader in detail.',
          'Use "This suggests…" and "The effect on the reader is…" to turn a quotation into analysis.',
          'Q3: write about the whole text, not one sentence. Comment on what the writer focuses on at the start, how the focus shifts, changes in time or perspective, repetition, short sentences for tension and the ending.',
          'Quality beats quantity: two or three well-explained quotations score more than five comments with no explanation.',
        ],
      },
      {
        heading: 'Q4 evaluation and Q5 writing',
        icon: 'pen-tool',
        bullets: [
          'Q4 (20 marks): agree, or partly disagree, with the statement. Use its key words, support your view with quotations and comment on what the writer does, the methods used and the effect on the reader.',
          'Q5: plan for 5 minutes — characters, setting, problem and structure.',
          'Write 3–4 clear paragraphs with a strong opening, a shift (change in time, focus or tension) and a rounded ending.',
          'Use ambitious vocabulary, a range of sentence lengths (short sentences for tension), varied sentence openings and images that appeal to the senses.',
          'Leave 5 minutes to check punctuation, spelling and paragraphing. A clear, accurate answer beats a complicated one full of errors.',
        ],
      },
    ],
    terms: [
      { term: 'Retrieval', meaning: 'Finding information that is directly stated in the text (Q1).' },
      { term: 'Language method', meaning: 'A named technique such as metaphor, simile or personification.' },
      { term: 'Structural shift', meaning: 'A change of focus, time or perspective in the text (Q3).' },
      { term: 'Evaluation', meaning: 'Judging how far you agree with a statement, using evidence (Q4).' },
      { term: 'Semantic field', meaning: 'A group of words connected in meaning that create a shared mood.' },
      { term: 'Zoom in', meaning: 'Pick out a single word or phrase and explain its exact effect.' },
      { term: 'Cyclical structure', meaning: 'A text that ends where it began, often for a sense of entrapment or closure.' },
      { term: 'Discourse marker', meaning: 'A linking word or phrase that guides the reader, e.g. "Meanwhile", "However".' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'Paper 1 timing plan (1 h 45)',
      note: 'Times are a guide. Never leave Q5 to the last 20 minutes.',
      events: [
        { when: '15 min', what: 'Read the source and annotate it.' },
        { when: '5 min', what: 'Q1: shade four true statements.' },
        { when: '10 min', what: 'Q2: language analysis of 2–3 quotations.' },
        { when: '10 min', what: 'Q3: structure of the whole text.' },
        { when: '20 min', what: 'Q4: evaluate the statement.' },
        { when: '40 min', what: 'Q5: plan 5, write 30, check 5.' },
      ],
    },
    phrases: [
      'The writer uses the metaphor "…" to suggest…, which makes the reader feel… .',
      'At the start of the extract, the writer focuses on…, but then shifts attention to… .',
      'I agree with the statement because the writer presents… as… .',
    ],
    mistakes: [
      'Shading more than four circles in Q1.',
      'Writing about what happens instead of how the writer creates an effect.',
      'Spending too long on Q1–Q4 and rushing Q5.',
      'Spotting a technique and naming it without explaining the effect.',
    ],
    sources: [AQA_ENG_LANG, PMT_LANG],
  },

  'ko-eng-lang-p2': {
    overview:
      'Paper 2 in one page: two non-fiction sources a century apart, four reading questions that build towards comparison, and a 40-mark viewpoint writing task.',
    bigQuestion: 'How do I compare two writers\' viewpoints and present my own with authority?',
    sections: [
      {
        heading: 'The paper at a glance',
        icon: 'clock',
        bullets: [
          '1 hour 45 minutes, 80 marks, 50% of the GCSE.',
          'Two linked unseen non-fiction sources: one from the 19th century and one from the 20th or 21st century.',
          'Section A (reading): 40 marks — Q1 4 marks, Q2 8, Q3 12, Q4 16.',
          'Section B (writing): 40 marks — Q5 write your own viewpoint for a stated audience, purpose and form.',
          'Plan your time: 15 minutes reading both sources, 5 minutes Q1, 8–10 Q2, 12 Q3, 15–20 Q4, then 40 minutes on Q5.',
        ],
      },
      {
        heading: 'Reading: summary and comparison',
        icon: 'eye',
        bullets: [
          'Q1: shade four true statements from Source A. Check each one against the lines given.',
          'Q2: summarise differences or similarities between the two sources. Select relevant details from both, state the idea in your own words and write a clear summary.',
          'Do not analyse language in Q2 — explain what each source says, not how it says it.',
          'Q3 (12 marks): analyse words, phrases, language features and sentence forms in the named source. Zoom in on two or three quotations and explain the effect.',
          'Q4 (16 marks): compare the writers\' viewpoints and attitudes and how they are conveyed across both sources. Quote from both and compare directly: "whereas", "similarly", "in contrast".',
        ],
      },
      {
        heading: 'Q5: viewpoint writing',
        icon: 'pen-tool',
        bullets: [
          'Plan for 5 minutes: a clear viewpoint, 3–4 developed points, a counter-argument and a strong conclusion.',
          'Match your tone and register to the audience and form — formal for a broadsheet article or letter, lively and direct for a speech.',
          'Use rhetorical devices: direct address ("you"), rhetorical questions, rule of three, anecdotes, statistics or facts and emotive language.',
          'Organise paragraphs with clear topic sentences and discourse markers: "However", "Furthermore", "On the other hand".',
          'Keep your viewpoint consistent from start to finish and check punctuation, especially commas, colons and semicolons.',
        ],
      },
    ],
    terms: [
      { term: 'Synthesis', meaning: 'Combining information from two texts into one answer (Q2 and Q4).' },
      { term: 'Viewpoint', meaning: 'The writer\'s attitude or opinion on the topic.' },
      { term: 'Perspective', meaning: 'The position from which the writer sees and presents the subject.' },
      { term: 'Register', meaning: 'The level of formality that suits the audience, purpose and form.' },
      { term: 'Rhetorical question', meaning: 'A question asked for effect, not for an answer.' },
      { term: 'Rule of three', meaning: 'Three connected words or phrases that make a point memorable.' },
      { term: 'Direct address', meaning: 'Speaking to the reader as "you" to involve them.' },
      { term: 'Discourse marker', meaning: 'A linking word or phrase that shows how ideas connect.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Reading the two sources: Q2 vs Q4',
      leftLabel: 'Q2 Summary (8 marks)',
      left: [
        'What each source says',
        'Own words plus brief evidence',
        'Similarities or differences',
        'No language analysis',
      ],
      rightLabel: 'Q4 Comparison (16 marks)',
      right: [
        'Writers\' attitudes and viewpoints',
        'Methods: word choice, tone, structure, rhetoric',
        'Quotations from both sources',
        'Compare directly: whereas, similarly, in contrast',
      ],
    },
    phrases: [
      'Source A presents the workhouse as…, whereas Source B suggests… .',
      'The writer uses the rule of three — "…, … and …" — to build a sense of… .',
      'The rhetorical question "…" directly challenges the reader to… .',
    ],
    mistakes: [
      'Analysing language in Q2 when it only asks for a summary.',
      'Quoting from only one source in Q4.',
      'Ignoring the form or audience in Q5.',
      'Changing viewpoint halfway through Q5.',
    ],
    sources: [AQA_ENG_LANG, PMT_LANG],
  },

  // ---------------------------------------------------------------------
  // English Literature (AQA 8702)
  // ---------------------------------------------------------------------
  'ko-eng-lit-macbeth': {
    overview:
      'A brave soldier is tempted by prophecy and destroys himself, his wife and Scotland — and Shakespeare shows us exactly how.',
    bigQuestion: 'How does Shakespeare present ambition and its consequences in Macbeth?',
    sections: [
      {
        heading: 'Ambition and the witches',
        icon: 'flame',
        bullets: [
          'At the start Macbeth is “brave Macbeth” and “valour\'s minion” — a loyal hero. The witches\' prophecy plants the idea of kingship.',
          'In Act 1 Scene 7 Macbeth admits his “vaulting ambition, which o\'erleaps itself” — he knows the danger but cannot stop.',
          'The witches\' “Fair is foul, and foul is fair” (Act 1 Scene 1) inverts moral order: what is evil looks attractive.',
          'The apparitions give Macbeth false confidence: “none of woman born” shall harm him, and he is safe until Birnam Wood moves.',
          'His insecurity after Banquo\'s heirs are prophesied to be kings drives him to murder again.',
        ],
      },
      {
        heading: 'Kingship and tyranny',
        icon: 'landmark',
        bullets: [
          'Duncan is a generous, lawful king who rewards loyalty and trusts his nobles.',
          'Macbeth is a tyrant: “Something wicked this way comes” (Act 4 Scene 1) shows Scotland\'s disorder under his rule.',
          'Killing a king is regicide — a crime against God and the natural order, because of the Divine Right of Kings.',
          'Malcolm\'s final speech restores order, and Scotland is healed once the tyrant is dead.',
        ],
      },
      {
        heading: 'Guilt and Lady Macbeth',
        icon: 'heart',
        bullets: [
          'Before the murder Macbeth sees “a dagger of the mind” (Act 2 Scene 1); afterwards he cannot say “Amen”.',
          'Lady Macbeth calls on the spirits to “unsex me here” and tells Macbeth to “look like the innocent flower, but be the serpent under\'t” (Act 1 Scene 5).',
          'Her guilt surfaces in her sleepwalking: “Out, damned spot!” and “What\'s done cannot be undone” (Act 5 Scene 1).',
          'Both are destroyed by conscience: she dies offstage, and Macbeth ends believing life is “a tale told by an idiot”.',
        ],
      },
      {
        heading: 'Gender, the supernatural and context',
        icon: 'users',
        bullets: [
          'Lady Macbeth challenges Jacobean gender expectations by asking to be filled with “direst cruelty”.',
          'Banquo\'s ghost (Act 3 Scene 4) shows Macbeth\'s guilt and the supernatural\'s power over him.',
          'Shakespeare wrote the play around 1606 for a Jacobean audience. James I wrote about witchcraft in Daemonologie, and the Gunpowder Plot of 1605 made treason and equivocation topical.',
          'The Divine Right of Kings made regicide a sin against God; the play flatters James I, who claimed descent from Banquo.',
        ],
      },
      {
        heading: 'Form, structure and must-know quotations',
        icon: 'file-text',
        bullets: [
          'Blank verse (unrhymed iambic pentameter) gives the nobles a serious, elevated voice; prose is used for the Porter and Lady Macbeth\'s sleepwalking, showing disorder or a lower status.',
          'Dramatic irony: Duncan praises the castle at Inverness where he will be murdered.',
          'Structure: order → temptation → murder → tyranny → downfall → restored order.',
          'Quotations: “Fair is foul, and foul is fair”; “Look like the innocent flower”; “Is this a dagger which I see before me”; “Out, damned spot!”; “Life\'s but a walking shadow”; “Something wicked this way comes”.',
        ],
      },
    ],
    terms: [
      { term: 'Soliloquy', meaning: 'A speech in which a character alone on stage shares their thoughts, e.g. “Is this a dagger which I see before me”.' },
      { term: 'Regicide', meaning: 'The murder of a king — in Jacobean England a crime against God and the natural order.' },
      { term: 'Divine Right of Kings', meaning: 'The belief that a monarch rules by God\'s will, so rebelling against the king is a sin.' },
      { term: 'Equivocation', meaning: 'Using ambiguous language to mislead; the witches and the Porter\'s scene both point to it.' },
      { term: 'Dramatic irony', meaning: 'The audience knows something the characters do not, e.g. Duncan praising Inverness Castle.' },
      { term: 'Blank verse', meaning: 'Unrhymed iambic pentameter — the nobles\' elevated, serious verse form.' },
      { term: 'Hamartia', meaning: 'The fatal flaw that leads to a tragic hero\'s downfall — Macbeth\'s ambition.' },
      { term: 'Jacobean', meaning: 'Of the reign of James I (1603–1625), when Shakespeare wrote and first performed Macbeth.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'Macbeth\'s downfall',
      events: [
        { when: 'Act 1', what: 'The witches greet Macbeth; the first prophecy comes true and ambition is sparked.' },
        { when: 'Act 1 Sc 5–7', what: 'Lady Macbeth pushes the plan to murder Duncan.' },
        { when: 'Act 2', what: 'Duncan is murdered; Macbeth becomes king, full of guilt.' },
        { when: 'Act 3', what: 'Banquo is killed; his ghost haunts Macbeth.' },
        { when: 'Act 4', what: 'Apparitions give false confidence; Macduff\'s family is murdered.' },
        { when: 'Act 5', what: 'Lady Macbeth dies; Macduff kills Macbeth; Malcolm restores order.' },
      ],
    },
    phrases: [
      'Shakespeare presents Macbeth\'s ambition as dangerous through the metaphor “vaulting ambition, which o\'erleaps itself”.',
      'The verb “unsex” suggests…, which reflects the Jacobean fear of women with power.',
      'This links to the wider play, where… .',
    ],
    mistakes: [
      'Retelling the plot instead of analysing how Shakespeare creates effects.',
      'Writing only about the extract when the question also asks about the play as a whole.',
      'Listing context facts that do not answer the question.',
      'Blaming Lady Macbeth alone without exploring ambition, gender and the supernatural.',
    ],
    sources: [AQA_ENG_LIT, PMT_MACBETH, AQA_EXEMPLARS],
  },

  'ko-eng-lit-carol': {
    overview:
      'Dickens\'s Christmas ghost story is an allegory of redemption — a warning to Victorian readers about greed, poverty and social responsibility.',
    bigQuestion: 'How does Dickens present Scrooge\'s transformation and the need for social responsibility?',
    sections: [
      {
        heading: 'Scrooge\'s transformation',
        icon: 'repeat',
        bullets: [
          'Stave 1: Scrooge is “a squeezing, wrenching, grasping, scraping, clutching, covetous, old sinner!” and “solitary as an oyster”.',
          'The ghosts show him his past, the present poor and his own lonely death, so he changes.',
          'Stave 5: he “will honour Christmas in my heart”, becomes “as good a friend, as good a master, and as good a man, as the good old city knew”, and is “light as a feather” and “happy as an angel”.',
          'His change is seen in actions: he sends the prize turkey, raises Bob Cratchit\'s salary and becomes “a second father” to Tiny Tim.',
        ],
      },
      {
        heading: 'Social responsibility and poverty',
        icon: 'heart',
        bullets: [
          'Marley\'s Ghost warns that “Mankind was my business” — everyone is responsible for others.',
          'The charity collectors test Scrooge; he dismisses the poor with “Are there no prisons? … Are there no workhouses?”',
          'He speaks of “decreasing the surplus population” (Malthus\'s idea) and calls the poor “idle”.',
          'Ignorance and Want, two wretched children, warn of the consequences of neglecting the poor. Tiny Tim\'s “God bless us, every one!” moves the reader.',
        ],
      },
      {
        heading: 'Family, isolation and the ghosts',
        icon: 'users',
        bullets: [
          'Fred\'s warm invitation, the Cratchit family\'s love and Fezziwig\'s party show the value of family and community.',
          'Belle leaves Scrooge because greed has replaced love; her happy family life contrasts with his lonely rooms.',
          'The five staves are like the verses of a carol. Each ghost teaches: Past shows memory and regret; Present shows present suffering; Yet to Come is silent and frightening.',
          'Dickens uses pathetic fallacy and sensory description — fog, cold and darkness mirror Scrooge\'s isolation.',
        ],
      },
      {
        heading: 'Context and must-know quotations',
        icon: 'file-text',
        bullets: [
          'Published in 1843, after the Poor Law Amendment Act of 1834 forced the poor into harsh workhouses.',
          'Dickens\'s father was imprisoned for debt, so Dickens knew poverty and child labour first-hand.',
          'Malthus argued charity encouraged overpopulation; Scrooge uses this idea and Dickens attacks it.',
          'Quotations: “Bah! Humbug!”; “solitary as an oyster”; “I wear the chain I forged in life”; “Mankind was my business”; “decrease the surplus population”; “God bless us, every one!”; “I will honour Christmas in my heart”.',
        ],
      },
    ],
    terms: [
      { term: 'Allegory', meaning: 'A story with a clear moral meaning: Scrooge\'s journey shows the need for charity.' },
      { term: 'Redemption', meaning: 'Being saved from wrongdoing; Scrooge is redeemed by the ghosts\' lessons.' },
      { term: 'Stave', meaning: 'A verse of a carol; Dickens\'s five staves make the novella like a song with a moral.' },
      { term: 'Pathetic fallacy', meaning: 'Using weather to create mood — fog and cold mirror Scrooge\'s isolation.' },
      { term: 'Surplus population', meaning: 'Malthus\'s idea that charity encourages too many poor people; Scrooge uses it to refuse help.' },
      { term: 'Workhouse', meaning: 'A state institution where the poor lived and worked in harsh conditions under the 1834 Poor Law.' },
      { term: 'Symbolism', meaning: 'Objects that carry ideas: Marley\'s chain = greed; Tiny Tim = the poor; Ignorance and Want = neglect.' },
      { term: 'Caricature', meaning: 'Exaggerated description for comic or critical effect, e.g. Scrooge\'s list of adjectives.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'The five staves',
      events: [
        { when: 'Stave 1', what: 'Marley\'s Ghost warns Scrooge to change; “Mankind was my business”.' },
        { when: 'Stave 2', what: 'The Ghost of Christmas Past shows lonely childhood, Fezziwig and Belle.' },
        { when: 'Stave 3', what: 'The Ghost of Christmas Present shows the Cratchits and Ignorance and Want.' },
        { when: 'Stave 4', what: 'The silent Ghost of Yet to Come shows Scrooge\'s lonely death.' },
        { when: 'Stave 5', what: 'Scrooge is transformed: “I will honour Christmas in my heart”.' },
      ],
    },
    phrases: [
      'Dickens presents Scrooge as isolated through the simile “solitary as an oyster”.',
      'The adjective “covetous” suggests… and challenges the Victorian reader to… .',
      'Dickens\'s purpose is to make the reader feel… about the poor, because… .',
    ],
    mistakes: [
      'Describing the plot without analysing Dickens\'s language or structure.',
      'Writing vague context such as “in the 1800s poor people were poor”.',
      'Not linking context to Dickens\'s purpose of changing readers\' attitudes.',
      'Ignoring the extract when the question starts with one.',
    ],
    sources: [AQA_ENG_LIT, PMT_CAROL, BBC_ENG_LIT],
  },

  'ko-eng-lit-inspector': {
    overview:
      'A dinner party, a mysterious Inspector and one dead girl: Priestley\'s morality play asks every audience member what responsibility they owe to others.',
    bigQuestion: 'How does Priestley present ideas about social responsibility, class, gender and age in An Inspector Calls?',
    sections: [
      {
        heading: 'Responsibility and the Inspector\'s message',
        icon: 'message-square',
        bullets: [
          'The Inspector\'s final speech is the heart of the play: “We are members of one body. We are responsible for each other.”',
          'He warns that if people do not learn this, they “will be taught it in fire and blood and anguish” — a prophecy of the world wars.',
          'The play is built as a chain of events: each Birling and Gerald helped to destroy Eva Smith, so the family share the guilt.',
          'Sheila and Eric accept responsibility. Arthur, Sybil and Gerald largely resist. Priestley leaves the audience to judge them.',
        ],
      },
      {
        heading: 'Class, capitalism and socialism',
        icon: 'scale',
        bullets: [
          'Mr Birling is “a hard-headed, practical man of business” who believes “a man has to look after himself and his own”.',
          'The Inspector speaks for socialism: “millions and millions and millions of Eva Smiths” are being exploited for profit.',
          'Priestley sets the play in 1912 to show a rigid class system with no welfare safety net; he wrote it in 1945, after two world wars, when the welfare state (NHS, 1948) was being built.',
          'Mr Birling\'s talk of the Titanic (“unsinkable”) and war (“there won\'t be a war”) makes the audience distrust his capitalist confidence.',
        ],
      },
      {
        heading: 'Gender and the generations',
        icon: 'users',
        bullets: [
          'Mrs Birling tells Sheila “Girls of that class” and refuses Eva charity with “as if a girl of that sort would ever refuse money!”',
          'Sheila asks “Why shouldn\'t they try for higher wages?” — she speaks for a new kind of woman and accepts her part in Eva\'s death.',
          'Eric and Sheila change; the older generation do not. “It frightens me the way you talk,” says Sheila to her parents.',
          'Gerald uses the title “Daisy Renton” to distance himself from Eva and thinks Eva\'s death unnecessary — another sign of class arrogance.',
        ],
      },
      {
        heading: 'Dramatic methods and context',
        icon: 'eye',
        bullets: [
          'Priestley uses dramatic irony: the characters are proved wrong about the Titanic and war, and the Inspector\'s Goole name echoes “ghoul”.',
          'The play is one continuous act with a circular ending: the final phone call turns back to the start, so the Inspector will return, and the audience will too.',
          'Stage directions: the “pink and intimate” lighting becomes “brighter and harder” as the Inspector arrives — the family\'s illusion is stripped away.',
          'Priestley\'s voice: he was a socialist who wanted a fairer Britain after the Second World War; the play was written for audiences who had just lived through the “fire and blood and anguish” of two world wars.',
        ],
      },
      {
        heading: 'Must-know quotations',
        icon: 'quote',
        bullets: [
          '“We are members of one body. We are responsible for each other.”',
          '“If men will not learn that lesson, then they will be taught it in fire and blood and anguish.”',
          '“a man has to make his own way” — Mr Birling\'s view.',
          '“Girls of that class” — Mrs Birling.',
          '“Why shouldn\'t they try for higher wages?” — Sheila.',
        ],
      },
    ],
    terms: [
      { term: 'Dramatic irony', meaning: 'The audience knows more than the characters, e.g. about the Titanic and the coming war.' },
      { term: 'Socialism', meaning: 'The belief that wealth and responsibility should be shared fairly across society.' },
      { term: 'Capitalism', meaning: 'An economic system built on private profit; Mr Birling represents it.' },
      { term: 'Collective responsibility', meaning: 'The idea that everyone shares duty for each other — “members of one body”.' },
      { term: 'Catalyst', meaning: 'Someone who causes change; the Inspector triggers the family\'s confessions.' },
      { term: 'Circular structure', meaning: 'The ending returns to the beginning, as with the final phone call.' },
      { term: 'Patriarchy', meaning: 'A society dominated by men, seen in Mr Birling\'s control of his wife and daughter.' },
      { term: 'Stage directions', meaning: 'Priestley\'s instructions about setting, lighting and movement, e.g. “pink and intimate”.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'The chain of guilt: Eva Smith',
      note: 'Every character sets off the next part of Eva\'s destruction.',
      steps: [
        { label: 'Eva Smith', note: 'A young working-class woman with no safety net.' },
        { label: 'Mr Birling', note: 'Sacks her for asking for higher wages.' },
        { label: 'Sheila', note: 'Has her dismissed from Milwards out of jealousy.' },
        { label: 'Gerald', note: 'Makes her his mistress, then abandons her.' },
        { label: 'Mrs Birling', note: 'Refuses her charity appeal.' },
        { label: 'Eric', note: 'Gets her pregnant and steals money for her.' },
        { label: 'Eva Smith', note: 'Takes her own life — all five share responsibility.' },
      ],
    },
    phrases: [
      'Priestley uses the Inspector as a mouthpiece for socialism when he says… .',
      'The dramatic irony of Mr Birling\'s reference to the Titanic makes the audience… .',
      'Sheila\'s response “…” shows that the younger generation accept responsibility, whereas… .',
    ],
    mistakes: [
      'Retelling the story of Eva Smith instead of analysing Priestley\'s methods.',
      'Treating the Inspector as a real police officer rather than a dramatic device.',
      'Listing 1912 facts without linking them to Priestley\'s message in 1945.',
      'Forgetting to answer the exact question about class, gender or responsibility.',
    ],
    sources: [AQA_ENG_LIT, PMT_INSPECTOR, BBC_ENG_LIT],
  },

  'ko-eng-lit-power': {
    overview:
      'All 15 Power and Conflict poems grouped by idea and method, so you can pick the perfect partner poem and compare with confidence.',
    bigQuestion: 'How do poets present power and conflict, and how do I compare two poems directly?',
    sections: [
      {
        heading: 'Power of nature',
        icon: 'globe',
        bullets: [
          'Ozymandias (Shelley): a tyrant\'s statue is ruined by time — “Look on my Works, ye Mighty, and despair!”, “sneer of cold command”. Human power fades against nature and time.',
          'Extract from, The Prelude (Wordsworth): a boy steals a boat and is humbled by nature\'s “huge and mighty forms”; the tone shifts from confidence to awe and guilt.',
          'Storm on the Island (Heaney): nature\'s “pummels”, “salvo” and “strafes” are presented as a military attack on fragile homes: “We are prepared: we build our houses squat”.',
        ],
      },
      {
        heading: 'Conflict on individuals',
        icon: 'heart',
        bullets: [
          'Exposure (Owen): soldiers endure “the merciless iced east winds” while “nothing happens”; the weather is the enemy, and the repeated question “But nothing happens” shows boredom and dread.',
          'Remains (Armitage): a soldier is haunted after killing a possibly unarmed looter — “probably armed, possibly not”, “his bloody life in my bloody hands”. The colloquial voice and enjambment show trauma.',
          'Poppies (Weir): a mother\'s grief and anxiety as her son goes to war; sensory images and domestic details contrast with the danger outside.',
          'Kamikaze (Garland): a pilot turns back and is rejected by his family; honour, shame and memory are shown through his daughter\'s voice and natural imagery.',
          'War Photographer (Duffy): “spools of suffering” sit alongside ordinary England; the photographer remembers the dead, and the reader is challenged by “they do not care”.',
        ],
      },
      {
        heading: 'Patriotism, duty and the horror of war',
        icon: 'flame',
        bullets: [
          'The Charge of the Light Brigade (Tennyson): “Theirs not to reason why, Theirs but to do and die”; the dactylic rhythm imitates horses galloping, while “the valley of Death” and “Sabres bare” show the waste.',
          'Bayonet Charge (Hughes): a soldier\'s terror strips away “King, honour, human dignity, etcetera”; the brutal verbs and in medias res opening (“Suddenly he awoke”) show the shock of combat.',
          'Compare the poets\' attitudes: Tennyson celebrates duty and courage for a patriotic Victorian audience, while Hughes exposes the panic and loss of ideals felt by a single soldier.',
        ],
      },
      {
        heading: 'Power, identity and resistance',
        icon: 'users',
        bullets: [
          'London (Blake): “mind-forg\'d manacles” and “every black\'ning church appalls” show corrupt authority and the suffering of ordinary people.',
          'My Last Duchess (Browning): the Duke\'s possessive control over his dead wife — “I gave commands; Then all smiles stopped together” — is revealed in a dramatic monologue.',
          'Checking Out Me History (Agard): a child refuses a colonial education — “Dem tell me wha dem want to tell me” — and celebrates his own heritage.',
          'The Émigrée (Rumens): a hoped-for homeland of “sunlight” clashes with a land of “tyrants” and war; memory and loss are inseparable.',
          'Tissue (Dharker): paper becomes a metaphor for fragile human life and power — “paper that lets the light shine through”.',
        ],
      },
      {
        heading: 'Comparing with confidence',
        icon: 'workflow',
        bullets: [
          'One named poem is printed; you must compare it with one other poem of your choice. Pick a partner with a clear shared theme or contrasting method.',
          'Compare ideas and methods directly: “Both poets…”, “In contrast…”, “Similarly…”. Quote from both poems in every paragraph.',
          'Link context to the ideas in the question: Romantic rebellion against tyranny, the Crimean War, the trenches, or modern conflict and trauma.',
          'Methods to compare: voice and form (dramatic monologue, sonnet, free verse), structure (stanzas, enjambment, caesura, rhyme), imagery and tone.',
        ],
      },
    ],
    terms: [
      { term: 'Dramatic monologue', meaning: 'A poem spoken by one character to an implied listener, e.g. My Last Duchess or Remains.' },
      { term: 'Sonnet', meaning: 'A 14-line poem with a fixed rhyme scheme and often a volta (turn).' },
      { term: 'Enjambment', meaning: 'A sentence running past the end of a line without a pause.' },
      { term: 'Caesura', meaning: 'A pause inside a line, often marked by punctuation.' },
      { term: 'Free verse', meaning: 'Poetry with no fixed rhyme scheme or metre, e.g. Checking Out Me History.' },
      { term: 'Semantic field', meaning: 'A group of words connected in meaning, e.g. military language in Storm on the Island.' },
      { term: 'Juxtaposition', meaning: 'Placing two contrasting ideas or images side by side for effect.' },
      { term: 'Propaganda', meaning: 'One-sided information used to promote a cause, as in the patriotic language of The Charge of the Light Brigade.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Choosing a partner poem',
      note: 'Pick your partner for the idea in the question, not just because you know it.',
      leftLabel: 'Power of nature',
      left: [
        'Ozymandias — human power fades against time',
        'The Prelude — nature\'s “huge and mighty forms”',
        'Storm on the Island — nature against fragile homes',
      ],
      rightLabel: 'Conflict on people',
      right: [
        'Exposure — the “merciless iced east winds”',
        'Remains — a soldier\'s guilt and trauma',
        'Poppies and Kamikaze — family loss and honour',
      ],
    },
    phrases: [
      'Both poets present conflict as… . In Exposure, Owen uses…, whereas in Remains, Armitage uses… .',
      'The poet\'s choice of the verb “…” creates a sense of… .',
      'The context of… shapes the poet\'s message that… .',
    ],
    mistakes: [
      'Choosing a partner poem that does not answer the question.',
      'Writing about context instead of methods.',
      'Describing what happens in each poem rather than how it is presented.',
      'Quoting from only one poem in a comparison.',
    ],
    sources: [AQA_ENG_LIT, PMT_POWER, BBC_ENG_LIT],
  },

  'ko-eng-lit-jekyll': {
    overview:
      'A respectable doctor hides a secret self, and Stevenson\'s short, chilling novella asks whether every person is really two people.',
    bigQuestion: 'How does Stevenson present duality and the divided self in Dr Jekyll and Mr Hyde?',
    sections: [
      {
        heading: 'Duality and the divided self',
        icon: 'users',
        bullets: [
          'Jekyll believes “man is not truly one, but truly two” and says he was “radically both”.',
          'Hyde is not a separate monster: he is the evil side of Jekyll let loose, “the ghost of some old sin”.',
          'Jekyll calls it “the thorough and primitive duality of man” — the idea that every person contains both good and evil.',
          'As Jekyll gives in to Hyde, Hyde grows stronger and Jekyll weaker: the experiment becomes an addiction.',
        ],
      },
      {
        heading: 'Reputation and secrecy',
        icon: 'eye',
        bullets: [
          'Utterson and Enfield are respectable Victorian gentlemen who protect reputations. Utterson says “I let my brother go to the devil in his own way”.',
          'Jekyll\'s fear of scandal is why he hides Hyde and keeps his experiments secret.',
          'The house has a respectable front door for Jekyll and a sinister laboratory door for Hyde — a symbol of the divided self.',
          'London fog and dismal streets conceal secrets and create a mood of fear.',
        ],
      },
      {
        heading: 'Science, evil and the animal side',
        icon: 'box',
        bullets: [
          'Jekyll\'s experiment is an overreach: he tries to separate good and evil in himself, which only frees the evil.',
          'Hyde is described with animal imagery — “like a monkey”, “ape-like fury” — and is smaller and younger than Jekyll.',
          'Lanyon is so shocked by what he sees in the cabinet that he dies. Jekyll\'s science destroys those who touch it.',
          'Hyde has no concern for others: he tramples a young girl and murders Sir Danvers Carew without motive.',
        ],
      },
      {
        heading: 'Narrative methods and must-know quotations',
        icon: 'scroll',
        bullets: [
          'Stevenson shifts narrators: Utterson\'s investigation, Lanyon\'s letter and Jekyll\'s “Full Statement of the Case” build mystery and withhold the full truth until the end.',
          'Letters and documents (epistolary form) make the reader piece the story together — and the final confession confirms what the reader suspected.',
          'Quotations: “I was radically both”; “the thorough and primitive duality of man”; “If he be Mr Hyde, I shall be Mr Seek”; “the ghost of some old sin”; “like a sealed book”.',
        ],
      },
      {
        heading: 'Context: Victorian fears',
        icon: 'file-text',
        bullets: [
          'Victorian society prized outward respectability, while many people lived with hidden desires and secrets.',
          'Darwin\'s ideas about evolution and new scientific experiments raised fears about the animal side of human nature — the “ape-like” Hyde.',
          'Stevenson wrote the story after a vivid dream about Hyde and wrote it quickly in 1885; it was published in 1886.',
          'Physiognomy — the Victorian idea that a person\'s face shows their character — makes Hyde\'s “deformed” appearance seem like proof of evil.',
        ],
      },
    ],
    terms: [
      { term: 'Duality', meaning: 'The idea that every person has two sides; Jekyll says man is “not truly one, but truly two”.' },
      { term: 'Repression', meaning: 'Hiding desires or feelings; Jekyll represses his evil side until Hyde grows strong.' },
      { term: 'Narrator', meaning: 'The voice telling the story; Stevenson shifts from Utterson to Lanyon to Jekyll.' },
      { term: 'Epistolary', meaning: 'Told through letters and documents, such as Lanyon\'s letter and Jekyll\'s confession.' },
      { term: 'Symbolism', meaning: 'The split house — respectable front door and sinister laboratory door — stands for Jekyll and Hyde.' },
      { term: 'Pathetic fallacy', meaning: 'London fog and dismal streets create a mood of secrecy and fear.' },
      { term: 'Physiognomy', meaning: 'The Victorian belief that the face reveals character; Hyde\'s appearance is read as evil.' },
      { term: 'Atavism', meaning: 'Returning to a more primitive, animal state; Hyde is described as ape-like.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Jekyll and Hyde: one man, two sides',
      leftLabel: 'Dr Jekyll',
      left: [
        'Respectable, wealthy and well regarded',
        '“The very pink of the proprieties”',
        'Experiments to hide his evil side',
        'Grows weaker as Hyde grows stronger',
      ],
      rightLabel: 'Mr Hyde',
      right: [
        'Smaller, younger, deformed-looking',
        '“Like a monkey”, “ape-like fury”',
        'Tramples a child and murders Carew',
        'Stronger as Jekyll gives in to him',
      ],
    },
    phrases: [
      'Stevenson presents duality through… .',
      'The description of Hyde as “…” suggests…, which reflects Victorian fears of… .',
      'In the extract, the use of… shows Jekyll\'s growing… .',
    ],
    mistakes: [
      'Describing Hyde as a completely separate person from Jekyll.',
      'Saying Jekyll is “good” and Hyde is “evil” without exploring that both are one man.',
      'Ignoring the extract when the question starts with one.',
      'Getting the narrative order wrong: Utterson first, then Lanyon\'s letter, then Jekyll\'s confession.',
    ],
    sources: [AQA_ENG_LIT, PMT_JEKYLL, BBC_ENG_LIT],
  },

  'ko-eng-lit-romeo': {
    overview:
      'Love and hate collide in Shakespeare\'s most famous tragedy, where fate, family honour and the failure of adults destroy two young people.',
    bigQuestion: 'How does Shakespeare present love, hate and conflict in Romeo and Juliet?',
    sections: [
      {
        heading: 'Love and hate',
        icon: 'heart',
        bullets: [
          'The lovers speak a shared sonnet at their first meeting — their love is elevated and almost sacred: “two stars… I will be new baptised”.',
          'Oxymorons such as “heavy lightness” and “cold fire” show love and hate tangled together in Verona.',
          'The feud\'s violence and aggressive masculinity constantly threaten the lovers\' private world.',
          'Juliet\'s language in the balcony scene — “Deny thy father and refuse thy name” — shows love as a rebellion against family and name.',
        ],
      },
      {
        heading: 'The feud, honour and fate',
        icon: 'flame',
        bullets: [
          'The Montague–Capulet conflict is inherited hatred. Tybalt embodies family honour and violence.',
          'Mercutio\'s death is the turning point: Romeo\'s revenge on Tybalt makes the tragedy inevitable.',
          'The Prologue calls the lovers “star-crossed” and “death-marked”, and Romeo fears “some consequence yet hanging in the stars” before the ball.',
          'Dramatic irony makes the audience watch the tragedy unfold, knowing more than the characters.',
        ],
      },
      {
        heading: 'Youth, patriarchy and the adults',
        icon: 'users',
        bullets: [
          'Juliet is thirteen and pressured to marry Paris. Capulet\'s rage when she refuses — “Hang thee, young baggage!” — shows a daughter\'s lack of power.',
          'Juliet develops from obedient daughter to independent speaker: “I\'ll no longer be a Capulet”.',
          'The Nurse and Friar Laurence both fail Juliet: the Nurse advises her to marry Paris, and the Friar\'s plan goes wrong.',
          'Lady Capulet is distant from her daughter, which leaves Juliet to face the crisis alone.',
        ],
      },
      {
        heading: 'Shakespeare\'s methods and context',
        icon: 'file-text',
        bullets: [
          'Structure: the play opens with comic puns and banter, then turns to tragedy after Mercutio\'s death — the shift mirrors the loss of order.',
          'Form: sonnet form for the lovers\' first meeting; oxymorons; light and dark imagery; the apothecary scene speeds the tragedy to its end.',
          'Context: Elizabethan daughters were expected to obey their fathers, marriage was often arranged for family status, and honour was tied to family reputation.',
          'Quotations: “star-crossed lovers”; “two households”; “Deny thy father and refuse thy name”; “Hang thee, young baggage!”; “Thus with a kiss I die”.',
        ],
      },
    ],
    terms: [
      { term: 'Prologue', meaning: 'The opening sonnet that summarises the plot and calls the lovers “star-crossed”.' },
      { term: 'Oxymoron', meaning: 'Two contradictory words together (“heavy lightness”, “cold fire”) showing love and hate tangled.' },
      { term: 'Dramatic irony', meaning: 'The audience knows something the characters do not, which creates tension.' },
      { term: 'Sonnet', meaning: 'A 14-line love poem; Romeo and Juliet share one at their first meeting.' },
      { term: 'Feud', meaning: 'A long-running family quarrel; the Montague–Capulet feud drives the tragedy.' },
      { term: 'Patriarchy', meaning: 'A society ruled by men, seen when Capulet orders Juliet to marry Paris.' },
      { term: 'Fate', meaning: 'The idea that events are destined; the Prologue calls the lovers “death-marked”.' },
      { term: 'Masculinity', meaning: 'The aggressive code of honour and violence seen in Tybalt and Mercutio\'s world.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'Romeo and Juliet: how the tragedy unfolds',
      events: [
        { when: 'Prologue', what: 'The Chorus calls the lovers “star-crossed” and “death-marked”.' },
        { when: 'Act 1', what: 'At the Capulet ball, Romeo and Juliet meet and share a sonnet.' },
        { when: 'Act 2', what: 'They marry in secret in Friar Laurence\'s cell.' },
        { when: 'Act 3', what: 'Mercutio and Tybalt die; Romeo is banished.' },
        { when: 'Act 4', what: 'Juliet takes the Friar\'s sleeping potion.' },
        { when: 'Act 5', what: 'Romeo believes Juliet is dead; both take their lives; the feud ends.' },
      ],
    },
    phrases: [
      'Shakespeare presents the feud as… through… .',
      'The metaphor “…” emphasises the intensity of… .',
      'The audience knows that…, which makes the moment… .',
    ],
    mistakes: [
      'Retelling the plot instead of analysing Shakespeare\'s choices.',
      'Ignoring the extract when the question starts with one.',
      'Writing “Romeo and Juliet were just unlucky” without analysing language, form or context.',
      'Mixing up who says which quotation.',
    ],
    sources: [AQA_ENG_LIT, PMT_ROMEO, BBC_ENG_LIT],
  },

  'ko-eng-lit-unseen': {
    overview:
      'No context, no set text: the unseen poetry questions reward careful reading, precise quotation analysis and direct comparison.',
    bigQuestion: 'How do I analyse an unseen poem and compare it with a second poem under time pressure?',
    sections: [
      {
        heading: 'The task and timing',
        icon: 'clock',
        bullets: [
          'Paper 2 Section C has two parts: part a (24 marks) analyses one unseen poem; part b (8 marks) compares it with a second unseen poem printed alongside it.',
          'Spend about 30–35 minutes in total: 6–8 minutes reading and annotating both poems, 15–20 minutes on part a and 8–10 minutes on part b.',
          'There are no context marks: you do not need to know the poet\'s life. Use the text only.',
          'Part b is only worth 8 marks but is easy to miss, so keep time for it.',
        ],
      },
      {
        heading: 'First read and annotate',
        icon: 'search',
        bullets: [
          'Read each poem twice. Identify the speaker, the subject, the tone and the main idea.',
          'Label the poem: highlight language (metaphor, simile, personification), form (stanza shape, rhyme, rhythm, line length) and structure (beginning, shift, ending).',
          'Look at the title, the vocabulary, the imagery, the punctuation and the layout on the page.',
          'Ask: what is the poet\'s attitude, and which methods create it?',
        ],
      },
      {
        heading: 'Part a: analysis paragraph structure',
        icon: 'pen-tool',
        bullets: [
          'Write an introduction that answers the question directly, naming the poet\'s main idea.',
          'Then write 2–3 paragraphs: each has a short quotation, a named method and an explanation of the effect on the reader.',
          'Use phrases such as “The writer uses… to suggest…”, “The word… has connotations of…”, “This creates a sense of…”.',
          'Finish with a short conclusion about the poet\'s overall message.',
          'Quality beats quantity: three well-developed paragraphs beat five shallow points.',
        ],
      },
      {
        heading: 'Part b: the comparison',
        icon: 'workflow',
        bullets: [
          'Compare ideas and methods directly: “Both poems…”, “In contrast…”, “Similarly…”.',
          'Support each point with a short quotation from both poems.',
          'Part b assesses methods only (AO2): focus on how the poets achieve their effects, not on context.',
          'Say which poem presents the idea more powerfully and why.',
        ],
      },
    ],
    terms: [
      { term: 'Unseen poem', meaning: 'A poem you have not studied; the question tests reading and analysis on the spot.' },
      { term: 'Tone', meaning: 'The attitude the speaker seems to have towards the subject.' },
      { term: 'Volta', meaning: 'A turn in a poem, often in a sonnet, where the idea or mood changes.' },
      { term: 'Caesura', meaning: 'A pause inside a line, often marked by punctuation.' },
      { term: 'Enjambment', meaning: 'A sentence continuing past the end of a line without a pause.' },
      { term: 'Stanza', meaning: 'A group of lines in a poem; its shape and length can create meaning.' },
      { term: 'Sibilance', meaning: 'Repeated “s” sounds, often used to create a soft, whispering or sinister effect.' },
      { term: 'Connotation', meaning: 'The ideas or feelings a word suggests beyond its literal meaning.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'How to answer the unseen poetry questions',
      steps: [
        { label: 'Read both poems twice', note: 'Label language, form and structure' },
        { label: 'Part a: write 2–3 analytical paragraphs', note: 'Quotation + method + effect' },
        { label: 'Part b: compare directly', note: '“Both poets… In contrast…” plus a quotation from both' },
        { label: 'Check the question is answered', note: 'Refer back to the key words' },
      ],
    },
    phrases: [
      'The poet uses the metaphor “…” to suggest…, which creates a sense of… .',
      'Both poets explore…; however, the first poem…, whereas the second… .',
      'The structure of the final stanza… emphasises… .',
    ],
    mistakes: [
      'Retelling the poem\'s story instead of analysing it.',
      'Running out of time and missing part b.',
      'Writing about the poet\'s life or historical context, which earns no marks here.',
      'Spotting techniques without explaining their effect on the reader.',
    ],
    sources: [AQA_ENG_LIT, BBC_ENG_LIT, AQA_EXEMPLARS],
  },

  // ---------------------------------------------------------------------
  // Spanish (Edexcel 1SP1, first exams 2026)
  // ---------------------------------------------------------------------
  'ko-spanish-my-world': {
    overview:
      "From 'mi familia' to 'mis amigos': describe people accurately, give opinions with reasons and use ser and estar with confidence.",
    bigQuestion: "How do I describe my family, friends and relationships in extended Spanish?",
    sections: [
      {
        heading: 'Family vocabulary',
        icon: 'users',
        bullets: [
          'mi familia, mis padres (my parents), mi hermano/a (my brother/sister), mi hijo/a (my son/daughter), mis abuelos (my grandparents), mi primo/a (my cousin), mis amigos (my friends).',
          'Describe who you get on with: Me llevo bien con… (I get on well with…), Me llevo mal con… (I do not get on with…).',
          'Relationships: discutir (to argue), tener confianza con (to trust), apoyarse (to support each other), respetar (to respect).',
          'Values: la igualdad (equality), la diversidad (diversity), el respeto (respect), los derechos (rights), la discriminación (discrimination), la libertad (freedom).',
        ],
      },
      {
        heading: 'Describing people accurately',
        icon: 'search',
        bullets: [
          '¿Cómo es? asks what someone is like. Use adjectives such as alto/a (tall), bajo/a (short), simpático/a (nice), trabajador/a (hard-working), gracioso/a (funny), tímido/a (shy), generoso/a (generous).',
          'Adjectives agree with the noun: un chico alto, una chica alta, unos chicos altos, unas chicas altas. Most adjectives come after the noun.',
          'Use ser for lasting qualities and identity: soy, eres, es, somos, sois, son.',
          'Use estar for moods and places: estoy, estás, está, estamos, estáis, están. Estoy contento = I am happy (right now).',
        ],
      },
      {
        heading: 'Opinions, comparisons and present tense',
        icon: 'message-square',
        bullets: [
          'Opinions: En mi opinión…, Creo que…, Pienso que…, Me parece que…, Estoy de acuerdo (I agree), No estoy de acuerdo (I disagree). Always add porque (because).',
          'Comparisons: más… que (more… than), menos… que (less… than), tan… como (as… as). Superlative: el/la más… (the most…).',
          'Present tense endings: -ar → -o, -as, -a, -amos, -áis, -an; -er → -o, -es, -e, -emos, -éis, -en; -ir → -o, -es, -e, -imos, -ís, -en.',
          'Age uses tener: tengo quince años (I am fifteen years old).',
        ],
      },
    ],
    terms: [
      { term: '¿Cómo es?', meaning: 'What is he or she like? (for character and appearance).' },
      { term: 'llevarse bien con', meaning: 'to get on well with.' },
      { term: 'tener confianza con', meaning: 'to trust / confide in.' },
      { term: 'apoyarse', meaning: 'to support each other.' },
      { term: 'simpático/a', meaning: 'nice, friendly.' },
      { term: 'trabajador/a', meaning: 'hard-working.' },
      { term: 'generoso/a', meaning: 'generous.' },
      { term: 'tímido/a', meaning: 'shy.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Build a Grade 9 answer about a person',
      steps: [
        { label: 'Say who', note: 'Me llevo muy bien con mi hermana.' },
        { label: 'Describe them', note: 'Es muy graciosa y trabajadora.' },
        { label: 'Give a reason', note: 'porque siempre me apoya cuando estoy triste.' },
        { label: 'Add a comparison or tense', note: 'Es la persona más generosa de mi familia.' },
      ],
    },
    phrases: [
      'Me llevo bien con mi hermana porque es muy graciosa y me apoya.',
      'En mi opinión, la igualdad es importante porque todos somos iguales.',
      'Mi padre es más tranquilo que mi hermano, pero es menos hablador.',
    ],
    mistakes: [
      'Using ser for moods: say estoy contento, not soy contento.',
      'Wrong adjective agreement: una chica alta, not un chica alta.',
      'Placing most adjectives before the noun: un coche rojo, not un rojo coche.',
      'Using ser for age: say tengo quince años, not soy quince años.',
    ],
    sources: [
      {
        label: 'Edexcel GCSE Spanish (1SP1, 2024) specification',
        url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/Spanish/2024/specification-and-sample-assessments/gq000027-gcse-spanish-specification-2024-issue-2.pdf',
        note: 'Official themes, grammar and assessment for first exams 2026.',
      },
      {
        label: 'Spanish Grammar: Edexcel GCSE Spanish (1SP1) revision',
        url: 'https://spanishgrammar.co.uk/gcse-spanish/edexcel',
        note: 'Independent vocabulary, grammar and practice by theme.',
      },
    ],
  },

  'ko-spanish-lifestyle': {
    overview:
      'Food, sport, sleep and mental wellbeing: talk about your habits, give advice and say what you are going to change.',
    bigQuestion: '¿Llevas una vida sana? How do I talk about healthy living with opinions and reasons?',
    sections: [
      {
        heading: 'Food and healthy habits',
        icon: 'heart',
        bullets: [
          'Food: el desayuno (breakfast), la comida (food/lunch), la cena (dinner), la fruta (fruit), las verduras (vegetables), la carne (meat), el pescado (fish), el azúcar (sugar), la grasa (fat).',
          'Healthy habits: llevar una dieta sana (to eat a healthy diet), hacer ejercicio (to exercise), dormir lo suficiente (to sleep enough), beber mucha agua (to drink plenty of water), evitar el tabaco (to avoid tobacco).',
          'Health risks: el estrés (stress), la comida basura (junk food), el alcohol.',
          'Wellbeing: sentirse bien (to feel good), el bienestar (wellbeing), relajarse (to relax), preocuparse (to worry), la salud mental (mental health), pasarlo mal (to have a hard time).',
        ],
      },
      {
        heading: 'Sport and routines',
        icon: 'timer',
        bullets: [
          'Sports: el fútbol, el baloncesto, la natación (swimming), el ciclismo (cycling), correr (to run), hacer atletismo (to do athletics), el equipo (team), el gimnasio (gym).',
          'Use jugar al + sport (jugar al tenis) and hacer + sport (hacer natación), but correr and nadar need no noun.',
          'Frequency: suelo + infinitive (I usually…), todos los días (every day), a veces (sometimes), de vez en cuando (from time to time), nunca (never).',
          'Near future: ir a + infinitive — voy a hacer más deporte (I am going to do more sport).',
        ],
      },
      {
        heading: 'Opinions, pronouns and advice',
        icon: 'message-square',
        bullets: [
          'Lo que más me gusta es… (what I like most is…), Lo que menos me gusta es… (what I like least is…).',
          'Hace bien para la salud (it is good for your health), Es malo para la salud (it is bad for your health).',
          'Direct object pronouns: me, te, lo/la, nos, os, los/las. Lo como todos los días. The pronoun goes before the verb, or attaches to an infinitive: voy a comerlo.',
          'Advice: deberías + infinitive (you should), hay que + infinitive (one must), para + infinitive (in order to).',
        ],
      },
    ],
    terms: [
      { term: 'llevar una dieta sana', meaning: 'to eat a healthy diet.' },
      { term: 'hacer ejercicio', meaning: 'to exercise.' },
      { term: 'dormir lo suficiente', meaning: 'to get enough sleep.' },
      { term: 'el bienestar', meaning: 'wellbeing.' },
      { term: 'preocuparse', meaning: 'to worry.' },
      { term: 'pasarlo mal', meaning: 'to have a hard time.' },
      { term: 'suelo + infinitive', meaning: 'I usually (do something).' },
      { term: 'lo que más me gusta', meaning: 'what I like most.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Bueno o malo para la salud',
      leftLabel: 'Bueno para la salud',
      left: [
        'Hacer deporte todos los días',
        'Comer fruta y verduras',
        'Dormir lo suficiente',
        'Beber mucha agua',
      ],
      rightLabel: 'Malo para la salud',
      right: [
        'El estrés',
        'El tabaco',
        'Demasiada grasa y azúcar',
        'Pasar muchas horas delante de la pantalla',
      ],
    },
    phrases: [
      'Llevo una vida sana porque hago ejercicio tres veces a la semana y como mucha fruta.',
      'Lo que más me gusta es nadar, aunque lo que menos me gusta es levantarme temprano.',
      'Voy a hacer más deporte este año para sentirme mejor.',
    ],
    mistakes: [
      'jugar fútbol instead of jugar al fútbol.',
      'hacer fútbol instead of hacer deporte.',
      'Using ser for how you feel: estoy bien, not soy bien.',
      'Putting the pronoun after the conjugated verb: lo como, not como lo.',
    ],
    sources: [
      {
        label: 'Edexcel GCSE Spanish (1SP1, 2024) specification',
        url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/Spanish/2024/specification-and-sample-assessments/gq000027-gcse-spanish-specification-2024-issue-2.pdf',
        note: 'Official theme: Lifestyle and wellbeing.',
      },
      {
        label: 'Spanish Grammar: Edexcel GCSE Spanish (1SP1) revision',
        url: 'https://spanishgrammar.co.uk/gcse-spanish/edexcel',
        note: 'Independent vocabulary, grammar and practice by theme.',
      },
    ],
  },

  'ko-spanish-neighbourhood': {
    overview:
      'Describe where you live, shop with confidence, find your way around and argue for a greener neighbourhood.',
    bigQuestion: '¿Cómo es tu barrio? How do I describe my area and suggest improvements?',
    sections: [
      {
        heading: 'My town and shopping',
        icon: 'store',
        bullets: [
          'Places: el centro comercial (shopping centre), el mercado (market), la biblioteca (library), el ayuntamiento (town hall), la estación de tren (train station), el polideportivo (sports centre), el parque (park), la iglesia (church).',
          'Say what there is: hay (there is/are), no hay (there is not/are not). Say where it is: está(n) + location.',
          'Shopping: comprar (to buy), gastar (to spend), el precio (price), barato/a (cheap), caro/a (expensive), las rebajas (sales), pagar con tarjeta (to pay by card), la talla (size), probarse (to try on).',
        ],
      },
      {
        heading: 'Getting around',
        icon: 'map',
        bullets: [
          'Transport: el autobús, el tren, el metro, el coche, la bicicleta, a pie (on foot).',
          'Travel words: el billete (ticket), el horario (timetable), la parada (stop), el atasco (traffic jam).',
          'Compare places: mi barrio es más tranquilo que el centro; es el lugar más bonito de la ciudad; menos… que; tan… como.',
          'Problems and solutions: Hay demasiado ruido, así que creo que el ayuntamiento debería mejorar el transporte público.',
        ],
      },
      {
        heading: 'The natural world and the environment',
        icon: 'globe',
        bullets: [
          'Environmental issues: la contaminación (pollution), el ruido (noise), la basura (rubbish), reciclar (to recycle), el medio ambiente (environment), el cambio climático (climate change), los espacios verdes (green spaces).',
          'Natural world: el río (river), la montaña (mountain), el bosque (forest), la playa (beach), el campo (countryside), los animales (animals), el paisaje (landscape).',
          'Conditional plans: Me gustaría… (I would like…), Preferiría… (I would prefer…), Si pudiera, viviría… (If I could, I would live…).',
          'Polite requests: ¿Podría ayudarme? (Could you help me?).',
        ],
      },
    ],
    terms: [
      { term: 'el barrio', meaning: 'the neighbourhood.' },
      { term: 'el ayuntamiento', meaning: 'the town hall / council.' },
      { term: 'las rebajas', meaning: 'the sales.' },
      { term: 'probarse', meaning: 'to try on.' },
      { term: 'el atasco', meaning: 'the traffic jam.' },
      { term: 'reciclar', meaning: 'to recycle.' },
      { term: 'el medio ambiente', meaning: 'the environment.' },
      { term: 'más… que', meaning: 'more… than.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Mi barrio: lo bueno y lo malo',
      leftLabel: 'Lo bueno',
      left: ['Hay muchos espacios verdes', 'El transporte público es barato', 'Es más tranquilo que el centro'],
      rightLabel: 'Lo malo',
      right: ['Hay demasiado ruido', 'Falta un polideportivo', 'El centro comercial es caro'],
    },
    phrases: [
      'Mi barrio es más tranquilo que el centro, pero hay demasiado ruido por la noche.',
      'Creo que el ayuntamiento debería mejorar el transporte público.',
      'Si pudiera, viviría en el campo porque me encanta la naturaleza.',
    ],
    mistakes: [
      'Mixing hay and está: hay un parque, el parque está cerca.',
      'Using más bueno instead of mejor (better).',
      'Wrong gender: el barrio, la ciudad.',
      'Forgetting que in comparatives: más grande que, not más grande de.',
    ],
    sources: [
      {
        label: 'Edexcel GCSE Spanish (1SP1, 2024) specification',
        url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/Spanish/2024/specification-and-sample-assessments/gq000027-gcse-spanish-specification-2024-issue-2.pdf',
        note: 'Official theme: My neighbourhood.',
      },
      {
        label: 'Spanish Grammar: Edexcel GCSE Spanish (1SP1) revision',
        url: 'https://spanishgrammar.co.uk/gcse-spanish/edexcel',
        note: 'Independent vocabulary, grammar and practice by theme.',
      },
    ],
  },

  'ko-spanish-media': {
    overview:
      'Móviles, redes sociales and videojuegos: give opinions with reasons, and tell the difference between what you used to do and what happened yesterday.',
    bigQuestion: '¿Qué haces con la tecnología? How do I talk about media and technology in the past and present?',
    sections: [
      {
        heading: 'Technology and media vocabulary',
        icon: 'laptop',
        bullets: [
          'Technology: el móvil (mobile phone), el ordenador (computer), la tableta (tablet), las redes sociales (social networks), internet, la contraseña (password), descargar (to download), enviar (to send), chatear (to chat).',
          'Media: la televisión, la película (film), la serie (series), la música, el grupo (band), el cantante (singer), las noticias (the news), la revista (magazine), el periódico (newspaper).',
          'Gaming: los videojuegos (video games), jugar en línea (to play online), el mando (controller), el equipo (team), ganar (to win), perder (to lose), divertido/a (fun).',
        ],
      },
      {
        heading: 'Opinions and reasons',
        icon: 'lightbulb',
        bullets: [
          'Es útil (it is useful), Es una pérdida de tiempo (it is a waste of time), Es adictivo (it is addictive).',
          'Me permite… (it allows me to…), Me ayuda a… (it helps me to…), Es peligroso porque… (it is dangerous because…).',
          'Connectives: además (also), sin embargo (however), por eso (therefore), en cambio (on the other hand), primero, luego, finalmente.',
        ],
      },
      {
        heading: 'Past tenses: preterite and imperfect',
        icon: 'clock',
        bullets: [
          'Preterite for completed actions: vi (I saw), escuché (I listened to), jugué (I played), descargué (I downloaded), pasé (I spent). Irregulars: fui (I went/was), hice (I did), tuve (I had), vi (I saw).',
          'Preterite endings: -ar → -é, -aste, -ó, -amos, -asteis, -aron; -er/-ir → -í, -iste, -ió, -imos, -isteis, -ieron.',
          'Imperfect for habits and background: veía (I used to watch), jugaba (I used to play), era (it was), había (there was/were).',
          'Imperfect endings: -ar → -aba, -abas, -aba, -ábamos, -abais, -aban; -er/-ir → -ía, -ías, -ía, -íamos, -íais, -ían.',
          'Contrast: Cuando era pequeño, veía la televisión todos los días, pero ayer vi una película en el cine.',
        ],
      },
    ],
    terms: [
      { term: 'las redes sociales', meaning: 'social networks.' },
      { term: 'descargar', meaning: 'to download.' },
      { term: 'la contraseña', meaning: 'the password.' },
      { term: 'los videojuegos', meaning: 'video games.' },
      { term: 'el pretérito', meaning: 'the preterite: past tense for completed actions.' },
      { term: 'el imperfecto', meaning: 'the imperfect: past tense for habits and background.' },
      { term: 'sin embargo', meaning: 'however.' },
      { term: 'por eso', meaning: 'therefore / that is why.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Pretérito vs imperfecto',
      leftLabel: 'Pretérito: one-off events',
      left: [
        'ayer vi una película — yesterday I watched a film',
        'descargué una app — I downloaded an app',
        'jugué una partida — I played a game',
        'fui al cine — I went to the cinema',
      ],
      rightLabel: 'Imperfecto: habits and background',
      right: [
        'cuando era pequeño, veía la tele — when I was little, I used to watch TV',
        'todos los días jugaba — every day I used to play',
        'era muy divertido — it was fun',
        'había mucha gente — there were lots of people',
      ],
    },
    phrases: [
      'En mi opinión, las redes sociales son útiles porque me permiten hablar con mis amigos.',
      'Cuando era pequeño, veía la televisión todos los días, pero ayer vi una película en el cine.',
      'Sin embargo, creo que los videojuegos son adictivos si juegas demasiado.',
    ],
    mistakes: [
      'Using the imperfect for one-off events: ayer vi, not ayer veía.',
      'Irregular preterite errors: hice, not hacé; fui, not fuí.',
      'Using me gusta + noun for an activity: me gusta jugar, not me gusta juego.',
      'Forgetting accents on the preterite endings: jugué, habló.',
    ],
    sources: [
      {
        label: 'Edexcel GCSE Spanish (1SP1, 2024) specification',
        url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/Spanish/2024/specification-and-sample-assessments/gq000027-gcse-spanish-specification-2024-issue-2.pdf',
        note: 'Official theme: Media and technology.',
      },
      {
        label: 'Spanish Grammar: Edexcel GCSE Spanish (1SP1) revision',
        url: 'https://spanishgrammar.co.uk/gcse-spanish/edexcel',
        note: 'Independent vocabulary, grammar and practice by theme.',
      },
    ],
  },

  'ko-spanish-study': {
    overview:
      'Talk about school life, rules and results — then lift your grade with the future and conditional tenses and clear plans.',
    bigQuestion: '¿Qué vas a hacer en el futuro? How do I talk about school, rules and future plans?',
    sections: [
      {
        heading: 'School life and subjects',
        icon: 'book-open',
        bullets: [
          'el instituto (secondary school), las asignaturas (subjects), el horario (timetable), el profesor/a (teacher), el aula (classroom), los deberes (homework), los exámenes (exams), el recreo (break), el uniforme (uniform).',
          'Subjects: las matemáticas, las ciencias, la biología, la química, la física, el inglés, el español, la historia, la geografía, la informática (IT), el arte dramático (drama), la educación física (PE).',
          'School verbs: aprobar (to pass), suspender (to fail), sacar buenas notas (to get good marks), asistir a (to attend), aprender (to learn), entender (to understand), equivocarse (to make a mistake).',
        ],
      },
      {
        heading: 'Rules and opinions',
        icon: 'scale',
        bullets: [
          'Rules: se debe (you must), se prohíbe (it is forbidden), hay que (one must), no se puede (you cannot), está prohibido (it is prohibited).',
          'Opinions: Creo que…, En mi opinión…, Me parece que… + porque… (because) or ya que (since).',
          'Useful phrases: Lo mejor de mi instituto es… (the best thing about my school is…), Lo peor es… (the worst thing is…).',
        ],
      },
      {
        heading: 'Future and conditional: plans and dreams',
        icon: 'target',
        bullets: [
          'Future (will): add endings to the infinitive — -é, -ás, -á, -emos, -éis, -án: estudiaré (I will study), trabajaré (I will work), iré (I will go).',
          'Irregular future stems: haré (I will do), podré (I will be able to), querré (I will want), tendré (I will have), saldré (I will leave).',
          'Conditional (would): same endings on the infinitive — -ía, -ías, -ía, -íamos, -íais, -ían: estudiaría, trabajaría, me gustaría, preferiría. Irregular stems match the future: haría, podría, querría, tendría.',
          'Plans and hopes: quiero ser… (I want to be…), me gustaría ser… (I would like to be…), espero + infinitive (I hope to…), tengo la intención de… (I intend to…), cuando sea mayor (when I am older).',
        ],
      },
      {
        heading: 'Jobs and next steps',
        icon: 'briefcase',
        bullets: [
          'el trabajo (job), la carrera (degree/career), la universidad, el aprendiz (apprentice), las prácticas (work experience), el año sabático (gap year), viajar (to travel), ganar dinero (to earn money).',
          'Reason phrases: porque me gusta…, para ayudar a la gente (to help people), para tener un buen trabajo (to have a good job), para viajar por el mundo.',
          'Extend with a conditional consequence: Si estudio mucho, podré ir a la universidad.',
        ],
      },
    ],
    terms: [
      { term: 'el instituto', meaning: 'secondary school.' },
      { term: 'las asignaturas', meaning: 'school subjects.' },
      { term: 'los deberes', meaning: 'homework.' },
      { term: 'aprobar', meaning: 'to pass (an exam).' },
      { term: 'suspender', meaning: 'to fail (an exam).' },
      { term: 'se prohíbe', meaning: 'it is forbidden.' },
      { term: 'haré', meaning: 'I will do (future of hacer).' },
      { term: 'me gustaría', meaning: 'I would like.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Talking about the future in three steps',
      steps: [
        { label: 'Choose the tense', note: 'Future: infinitive + -é… / Conditional: infinitive + -ía…' },
        { label: 'Add a plan', note: 'Estudiaré informática en la universidad.' },
        { label: 'Give a reason', note: 'porque me gusta la tecnología y quiero ayudar a la gente.' },
        { label: 'Extend it', note: 'Si puedo, también haré prácticas en una empresa.' },
      ],
    },
    phrases: [
      'El año que viene estudiaré matemáticas porque quiero ser ingeniera.',
      'Me gustaría trabajar en el extranjero, aunque tendría que aprender otro idioma.',
      'En mi instituto se prohíbe usar el móvil en clase, pero se debe llevar el uniforme.',
    ],
    mistakes: [
      'haceré instead of haré — some future stems are irregular.',
      'Using the present for a firm future plan when the future tense is expected: estudiaré, not estudio.',
      'Forgetting adjective agreement: quiero ser trabajadora (for a girl).',
      'Mixing conditional endings with the future stem: me gustaría, not me gustaré.',
    ],
    sources: [
      {
        label: 'Edexcel GCSE Spanish (1SP1, 2024) specification',
        url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/Spanish/2024/specification-and-sample-assessments/gq000027-gcse-spanish-specification-2024-issue-2.pdf',
        note: 'Official theme: Studying and my future.',
      },
      {
        label: 'Spanish Grammar: Edexcel GCSE Spanish (1SP1) revision',
        url: 'https://spanishgrammar.co.uk/gcse-spanish/edexcel',
        note: 'Independent vocabulary, grammar and practice by theme.',
      },
    ],
  },

  'ko-spanish-travel': {
    overview:
      'Book it, pack it, tell the story: holidays, transport, hotels and polite problems — with the past tenses to tell an anecdote.',
    bigQuestion: '¿Adónde fuiste de vacaciones? How do I describe a past holiday and handle problems?',
    sections: [
      {
        heading: 'Holidays, transport and accommodation',
        icon: 'map',
        bullets: [
          'las vacaciones (holidays), el viaje (trip), el destino (destination), el alojamiento (accommodation), el hotel, el camping, la playa (beach), la montaña (mountains), el extranjero (abroad).',
          'Transport: el avión (plane), el barco (boat), el tren, el autobús, alquilar un coche (to hire a car), la ida y vuelta (return trip), el equipaje (luggage), la maleta (suitcase), el billete (ticket).',
          'Hotel: la habitación individual/doble (single/double room), con baño (with bathroom), la piscina (pool), el desayuno incluido (breakfast included), la recepción (reception).',
          'Sightseeing: visitar (to visit), el museo, el castillo (castle), la catedral, el monumento, el parque acuático (water park), hacer turismo (to sightsee), sacar fotos (to take photos), la excursión (day trip).',
        ],
      },
      {
        heading: 'Telling the story: preterite and imperfect',
        icon: 'clock',
        bullets: [
          'Preterite (completed events): viajé (I travelled), visité (I visited), fui (I went), me alojé (I stayed), probé (I tried), compré (I bought), me gustó (I liked it), lo pasé muy bien (I had a great time).',
          'Imperfect (background): el hotel era enorme (the hotel was huge), hacía sol (it was sunny), había mucha gente (there were lots of people), la comida era deliciosa (the food was delicious).',
          'Mix them: Hacía sol y había mucha gente, pero visité un castillo y saqué muchas fotos.',
          'Opinions at the end: Fue increíble / Lo pasé fatal / Me gustó mucho porque… .',
        ],
      },
      {
        heading: 'Problems and polite requests',
        icon: 'message-square',
        bullets: [
          'Perdí el tren (I missed the train), se me olvidó el pasaporte (I forgot my passport), no funciona (it does not work), el aire acondicionado no funciona (the air conditioning does not work).',
          '¿Podría ayudarme? (Could you help me?), ¿Dónde está…? (Where is…?), Quisiera… (I would like…), Quisiera una habitación doble. (I would like a double room.)',
          'Polite complaint: Lo siento, pero hay un problema con… (Sorry, but there is a problem with…).',
        ],
      },
    ],
    terms: [
      { term: 'las vacaciones', meaning: 'the holidays.' },
      { term: 'el alojamiento', meaning: 'accommodation.' },
      { term: 'la ida y vuelta', meaning: 'the return trip.' },
      { term: 'el equipaje', meaning: 'luggage.' },
      { term: 'me alojé', meaning: 'I stayed (preterite).' },
      { term: 'lo pasé muy bien', meaning: 'I had a great time.' },
      { term: 'hacía sol', meaning: 'it was sunny (imperfect).' },
      { term: '¿Podría ayudarme?', meaning: 'Could you help me? (polite).' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'Tell a holiday story',
      events: [
        { when: 'Antes', what: 'Describe the setting in the imperfect: el hotel era enorme y hacía sol.' },
        { when: 'Primero', what: 'viajé en avión y me alojé en un hotel.' },
        { when: 'Luego', what: 'visité un castillo y saqué muchas fotos.' },
        { when: 'Después', what: 'probé la comida típica y compré recuerdos.' },
        { when: 'Al final', what: 'lo pasé muy bien, aunque perdí el tren.' },
      ],
    },
    phrases: [
      'El año pasado fui a España con mi familia y nos alojamos en un hotel cerca de la playa.',
      'Hacía sol y había mucha gente, pero la comida era deliciosa.',
      'Lo pasé muy bien, aunque se me olvidó el pasaporte y tuve que volver al hotel.',
    ],
    mistakes: [
      'Using the imperfect for completed events: visité, not visitaba, for a single visit.',
      'Forgetting a after ir and viajar: fui a España, viajé a Madrid.',
      'Using quedé for stayed: me alojé / me quedé en un hotel.',
      'Saying pasé bien instead of lo pasé bien.',
    ],
    sources: [
      {
        label: 'Edexcel GCSE Spanish (1SP1, 2024) specification',
        url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/Spanish/2024/specification-and-sample-assessments/gq000027-gcse-spanish-specification-2024-issue-2.pdf',
        note: 'Official theme: Travel and tourism.',
      },
      {
        label: 'Spanish Grammar: Edexcel GCSE Spanish (1SP1) revision',
        url: 'https://spanishgrammar.co.uk/gcse-spanish/edexcel',
        note: 'Independent vocabulary, grammar and practice by theme.',
      },
    ],
  },

  'ko-spanish-grammar': {
    overview:
      'The grammar that unlocks every Spanish question: present, past, future and conditional tenses, agreement, pronouns, connectives and the four papers.',
    bigQuestion: 'How do I build accurate sentences and hit the top band in all four papers?',
    sections: [
      {
        heading: 'Present tense and key irregulars',
        icon: 'languages',
        bullets: [
          'Regular -ar, -er and -ir endings: hablo, hablas, habla, hablamos, habláis, hablan; como, comes, come, comemos, coméis, comen; vivo, vives, vive, vivimos, vivís, viven.',
          'ser (to be): soy, eres, es, somos, sois, son — identity and lasting qualities.',
          'estar (to be): estoy, estás, está, estamos, estáis, están — moods, places and temporary states.',
          'tener: tengo, tienes, tiene, tenemos, tenéis, tienen. ir: voy, vas, va, vamos, vais, van. hacer: hago, haces, hace, hacemos, hacéis, hacen.',
        ],
      },
      {
        heading: 'Past, future and conditional',
        icon: 'clock',
        bullets: [
          'Preterite for completed actions (ayer, la semana pasada, el año pasado): hablé, comí, viví; irregulars fui, hice, tuve, vi.',
          'Imperfect for habits and background (antes, todos los días, cuando era niño): hablaba, comía, vivía; era, tenía, iba, veía.',
          'Near future: ir a + infinitive — voy a viajar (I am going to travel).',
          'Future: infinitive + -é, -ás, -á, -emos, -éis, -án (hablaré, comeré, viviré). Conditional: infinitive + -ía, -ías, -ía, -íamos, -íais, -ían (hablaría, me gustaría).',
        ],
      },
      {
        heading: 'Nouns, adjectives and pronouns',
        icon: 'layers',
        bullets: [
          'All nouns are masculine (el/un) or feminine (la/una). Plural adds -s or -es: el libro → los libros; la ciudad → las ciudades.',
          'Adjectives agree in gender and number. Most end in -o/-a; others end in -e or a consonant for both genders: un libro interesante, una película interesante.',
          'Direct object pronouns: lo, la, los, las. Indirect: le, les. Reflexive: me, te, se, nos, os, se. Put them before the conjugated verb or attach to an infinitive: Lo voy a visitar / Voy a visitarlo.',
          'Possessives: mi(s), tu(s), su(s), nuestro/a/os/as. Demonstratives: este/a, ese/a, aquel/aquella.',
        ],
      },
      {
        heading: 'Opinions, questions and negatives',
        icon: 'message-square',
        bullets: [
          'Opinions: Creo que…, Pienso que…, En mi opinión…, Me parece que… Follow with porque (because), ya que (since) or aunque (although).',
          'Connectives: además (also), sin embargo (however), por lo tanto (therefore), primero (first), luego (then), finalmente (finally).',
          'Question words: ¿Qué?, ¿Quién?, ¿Cuándo?, ¿Dónde?, ¿Cómo?, ¿Cuánto/a/os/as?, ¿Por qué?, ¿Cuál?',
          'Negatives: no… nada (nothing), no… nadie (nobody), no… nunca (never), no… tampoco (neither).',
        ],
      },
      {
        heading: 'The four papers and exam skills',
        icon: 'clipboard-check',
        bullets: [
          'Edexcel 2024 (1SP1): Foundation and Higher tiers. Each paper is worth 50 marks and 25%.',
          'Speaking: 7–9 minutes plus 15 preparation at Foundation; 10–12 minutes plus 15 at Higher. Read aloud (12 marks), role play (10), picture task with description, two compulsory questions and conversation (28).',
          'Listening: 45 minutes (F) / 60 minutes (H), comprehension (40) and dictation (10). Reading: 45 (F) / 60 (H) minutes, comprehension (40) and translation into English (10).',
          'Writing: 1 h 15 (F) / 1 h 20 (H), with open-response tasks and translation into Spanish (10).',
          'Exam skills: read the whole question first; in listening, do not panic if you miss one item; in reading, look for cognates and context; in translation, check tense, agreement and word order.',
        ],
      },
    ],
    terms: [
      { term: 'ser', meaning: 'to be (identity and lasting qualities).' },
      { term: 'estar', meaning: 'to be (moods, temporary states and places).' },
      { term: 'tener', meaning: 'to have (also used for age: tengo quince años).' },
      { term: 'ir a + infinitive', meaning: 'near future: voy a viajar = I am going to travel.' },
      { term: 'el pretérito', meaning: 'past tense for completed actions.' },
      { term: 'el imperfecto', meaning: 'past tense for habits, background and descriptions.' },
      { term: 'objeto directo', meaning: 'lo, la, los, las: replaces the thing receiving the action.' },
      { term: 'aunque', meaning: 'although / even though.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Choosing a past tense',
      steps: [
        { label: 'Finished action with a time marker?', note: 'Preterite: ayer, la semana pasada → fui, vi, jugué' },
        { label: 'Habit or repeated action in the past?', note: 'Imperfect: antes, todos los días → iba, veía, jugaba' },
        { label: 'Description or background?', note: 'Imperfect: era, hacía, había' },
        { label: 'One background action and one event?', note: 'Use both: Cuando jugaba en el parque, empezó a llover.' },
      ],
    },
    phrases: [
      'Creo que estudiar idiomas es importante porque abre muchas puertas.',
      'Ayer fui al cine, pero cuando era pequeño iba al parque con mis abuelos.',
      'Lo voy a visitar mañana / Voy a visitarlo mañana.',
    ],
    mistakes: [
      'Using ser and estar wrongly: estoy cansado (I am tired), not soy cansado.',
      'Mixing the preterite and imperfect tenses in the same situation.',
      'Forgetting accents: habló (he spoke) and hablo (I speak) are different words.',
      'Translating word for word from English, which breaks word order and agreement.',
    ],
    sources: [
      {
        label: 'Edexcel GCSE Spanish (1SP1, 2024) specification',
        url: 'https://qualifications.pearson.com/content/dam/pdf/GCSE/Spanish/2024/specification-and-sample-assessments/gq000027-gcse-spanish-specification-2024-issue-2.pdf',
        note: 'Official grammar list, themes and paper structure.',
      },
      {
        label: 'Spanish Grammar: Edexcel GCSE Spanish (1SP1) revision',
        url: 'https://spanishgrammar.co.uk/gcse-spanish/edexcel',
        note: 'Independent grammar guides and practice by theme.',
      },
    ],
  },

  // ---------------------------------------------------------------------
  // Cambridge National IT (OCR J836)
  // ---------------------------------------------------------------------
  'ko-it-design': {
    overview:
      'Plan before you build: design tools, human–computer interfaces and the reasons behind every design choice.',
    bigQuestion: 'How do I choose the right design tool and explain what makes an interface good?',
    sections: [
      {
        heading: 'The four design tools',
        icon: 'pen-tool',
        bullets: [
          'Flow chart: shows steps, decisions and the order of a process. Good for logic and sequence, but not for appearance.',
          'Mind map: ideas branch from a central topic. Good for generating ideas, but can become messy.',
          'Visualisation diagram: shows what a product or interface will look like. Good for the overall look including colour and images.',
          'Wireframe: shows the layout and structure of a screen without detail such as colour. Quick to change before coding.',
        ],
      },
      {
        heading: 'Human–computer interfaces (HCI)',
        icon: 'users',
        bullets: [
          'HCI is the way a person interacts with a system. A good interface is easy to learn, efficient, consistent, accessible and enjoyable to use.',
          'Bad HCI causes errors and frustration. Users interact through touchscreen, mouse and keyboard, voice, gestures, buttons and icons, menus, forms and notifications.',
          'Hardware and software considerations: screen size and resolution, input devices, processor and memory, battery, operating system, browser.',
          'Accessibility features include large fonts, high contrast, screen readers, captions and keyboard navigation.',
          'Match the design to the purpose and audience: a children\'s app needs bright colours and large buttons; a business dashboard needs clear data and few distractions.',
        ],
      },
      {
        heading: 'R050 exam strategy',
        icon: 'clipboard-check',
        bullets: [
          'R050: 1 hour 30 minutes, 70 marks, 40% of the qualification. Section A is 15 marks of multiple choice and short answer; Section B is 55 marks of scenario questions, including an 8-mark “create” question and a 9-mark extended answer.',
          'When asked to choose a design tool, link it to the purpose: “a wireframe because it shows the layout of the app screens quickly and can be changed before coding”.',
          'For HCI questions, describe the strength or weakness, then say how it affects the user.',
          'For the 9-mark question, use PEEL paragraphs (Point, Evidence or example, Explain, Link) and give a judgement.',
        ],
      },
    ],
    terms: [
      { term: 'Flow chart', meaning: 'A diagram showing the steps, decisions and order of a process.' },
      { term: 'Mind map', meaning: 'A diagram with ideas branching out from a central topic.' },
      { term: 'Visualisation diagram', meaning: 'A drawing showing what a product or screen will look like.' },
      { term: 'Wireframe', meaning: 'A basic layout of a screen showing structure without detail or colour.' },
      { term: 'HCI', meaning: 'Human–computer interface: how a person interacts with a system.' },
      { term: 'Accessibility', meaning: 'Designing so people with different needs can use the system, e.g. captions and large text.' },
      { term: 'Input device', meaning: 'Hardware used to enter data, e.g. a touchscreen, keyboard or microphone.' },
      { term: 'Output device', meaning: 'Hardware that presents results, e.g. a screen, speaker or printer.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Choose a design tool',
      leftLabel: 'Flow chart',
      left: ['Shows steps, decisions and order', 'Best for logic and sequence', 'Not for appearance', 'Quick to follow and check'],
      rightLabel: 'Wireframe',
      right: ['Shows layout and structure of a screen', 'Ignores colour and fine detail', 'Quick to change before coding', 'Best for planning interfaces'],
    },
    phrases: [
      'A wireframe is the best choice because it shows the layout of the app screens quickly and can be changed before coding.',
      'This interface is easy to use because the buttons are large and consistently placed on every screen.',
      'However, the ticket machine can confuse first-time users because… .',
    ],
    mistakes: [
      'Describing a design tool without linking it to the scenario.',
      'Confusing a visualisation diagram with a wireframe.',
      'Ignoring accessibility when evaluating an interface.',
      'Listing points with no evaluation for the 9-mark question.',
    ],
    sources: [
      {
        label: 'OCR Cambridge National in IT (J836) specification',
        url: 'https://www.ocr.org.uk/Images/610951-specification-cambridge-nationals-it-j836.pdf',
        note: 'Official unit content and assessment for R050, R060 and R070.',
      },
      {
        label: 'OCR: Cambridge Nationals IT J836 assessment page',
        url: 'https://www.ocr.org.uk/qualifications/cambridge-nationals/it-level-1-2-j836/assessment',
        note: 'Past question papers, mark schemes and examiners\' reports.',
      },
    ],
  },

  'ko-it-data': {
    overview:
      'Raw data becomes useful information only after the right checks: validation, verification and a proper test plan.',
    bigQuestion: 'How do I stop bad data entering a system, and how do I prove the system works?',
    sections: [
      {
        heading: 'Data, information and data types',
        icon: 'layers',
        bullets: [
          'Data is raw facts and figures with no meaning on their own (“17”, “Anderson”). Information is processed data with meaning (“Mia Anderson is 17 years old”).',
          'Data types: text (string), numbers (integer and decimal), currency, date/time, percentage, boolean (true/false), alphanumeric and character.',
          'Choosing the right type saves storage and prevents errors — a date field stops “12 June” being stored as text where it cannot be sorted.',
        ],
      },
      {
        heading: 'Validation: is the data sensible?',
        icon: 'check-check',
        bullets: [
          'Validation checks that data is sensible and reasonable when it is entered. It does not prove the data is correct, only that it is allowed.',
          'Range check: between two values, e.g. age 11–18.',
          'Length check: a set number of characters, e.g. a postcode.',
          'Type check: numbers only; presence check: cannot be left blank.',
          'Format check (e.g. a date or email pattern), lookup list (choose from a list) and check digit (a calculated extra digit, as on barcodes).',
        ],
      },
      {
        heading: 'Verification and testing',
        icon: 'search',
        bullets: [
          'Verification checks that data has been copied or entered correctly: double entry (enter twice and compare), visual checking and proofreading.',
          'Verification does not stop someone entering valid but wrong data — a real email typed correctly is still the wrong email if it belongs to someone else.',
          'Test data: valid data follows all the rules and should be accepted; invalid data breaks a rule and should be rejected with a useful message; extreme (boundary) data sits on the edge of a valid range and should be accepted.',
          'Technical testing checks the system works (links, code, formulas, saving). User testing checks the user can complete tasks.',
          'A test plan records the test, the data used, the expected result, the actual result and any fix. Errors can be syntax, logic or runtime errors.',
        ],
      },
    ],
    terms: [
      { term: 'Data', meaning: 'Raw facts and figures with no meaning on their own.' },
      { term: 'Information', meaning: 'Data that has been processed so it has meaning.' },
      { term: 'Validation', meaning: 'A check that data is sensible and allowed when it is entered.' },
      { term: 'Verification', meaning: 'A check that data has been copied correctly.' },
      { term: 'Range check', meaning: 'Validation that a value lies between a minimum and a maximum.' },
      { term: 'Presence check', meaning: 'Validation that a field cannot be left blank.' },
      { term: 'Check digit', meaning: 'An extra digit calculated from the others to detect typing errors, e.g. on a barcode.' },
      { term: 'Test data', meaning: 'Data chosen to test a system: valid, invalid and extreme (boundary).' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Validation vs verification',
      leftLabel: 'Validation',
      left: ['Checks data is sensible or reasonable', 'Range, length, type, presence, format, lookup and check digit', 'Does NOT prove the data is correct', 'Stops bad data entering the system'],
      rightLabel: 'Verification',
      right: ['Checks data was copied correctly', 'Double entry, visual checking, proofreading', 'Does NOT stop valid-but-wrong data', 'Used after validation'],
    },
    phrases: [
      'A range check on age would accept 12 but reject 120 as invalid.',
      'Validation only checks the data is allowed; it cannot prove that the data is correct.',
      'Double entry is a verification method because it checks the data has been copied correctly.',
    ],
    mistakes: [
      'Confusing validation with verification.',
      'Saying “valid” is an example of test data without giving the data or a reason.',
      'Forgetting to name the data type.',
      'Claiming verification checks that the data is true.',
    ],
    sources: [
      {
        label: 'OCR Cambridge National in IT (J836) specification',
        url: 'https://www.ocr.org.uk/Images/610951-specification-cambridge-nationals-it-j836.pdf',
        note: 'Official R050 content on data and testing.',
      },
      {
        label: 'OCR: Cambridge Nationals IT J836 assessment page',
        url: 'https://www.ocr.org.uk/qualifications/cambridge-nationals/it-level-1-2-j836/assessment',
        note: 'Past question papers, mark schemes and examiners\' reports.',
      },
    ],
  },

  'ko-it-cyber': {
    overview:
      'The threats, the defences and the five laws every R050 candidate must name and explain.',
    bigQuestion: 'How do I protect a system from attack, and which law covers each situation?',
    sections: [
      {
        heading: 'Threats and their impact',
        icon: 'triangle-alert',
        bullets: [
          'Malware: viruses, worms, trojans, ransomware and spyware — programs that damage, steal or lock data.',
          'Phishing emails and texts trick users into revealing sensitive data or clicking malicious links. Hacking is unauthorised access to a system.',
          'Social engineering: pretexting (a made-up story), baiting (leaving infected USB sticks), shoulder surfing (watching someone type).',
          'Denial of service (DoS/DDoS) floods a service with traffic so real users cannot use it. Weak or reused passwords make all of these easier.',
          'Impacts: loss or theft of personal and financial data, financial loss, identity theft, damaged reputation, legal consequences, loss of service and harm or upset to users.',
        ],
      },
      {
        heading: 'Prevention and mitigation',
        icon: 'key-round',
        bullets: [
          'Strong, unique passwords and multi-factor authentication (something you know plus something you have).',
          'Firewalls monitor and filter network traffic; antivirus and anti-malware software detect and remove threats and must be updated regularly.',
          'Encrypt data in transit and at rest so it is useless if stolen; use access levels and permissions (least privilege).',
          'Keep regular backups offline; patch and update software; train staff to spot phishing and social engineering.',
          'Physical security: locks, screen privacy and keeping devices secure.',
        ],
      },
      {
        heading: 'The five laws',
        icon: 'scale',
        bullets: [
          'Computer Misuse Act 1990: illegal to access a computer without permission, to access it to commit further offences, or to damage or alter data without permission. Covers hacking and malware.',
          'Copyright, Designs and Patents Act 1988: protects original work such as software, music, images and text. You need permission or a licence to copy or use it. Creative Commons licences allow use under stated conditions.',
          'Data Protection Act 2018 / UK GDPR: rules for collecting, storing, using and sharing personal data securely and for the stated purpose; rights of access, correction and deletion. Enforced by the ICO.',
          'Freedom of Information Act 2000: the public can request information held by public authorities, subject to exemptions.',
          'Health and Safety at Work Act 1974: employers must protect employees\' health, safety and welfare, including safe use of computers and displays.',
        ],
      },
      {
        heading: 'Exam strategy',
        icon: 'clipboard-check',
        bullets: [
          'For a 9-mark cyber-security question, name several threats, explain the impact on the organisation and give a matching prevention for each.',
          'Then judge which measure matters most for the scenario and why — a judgement lifts the answer into the top band.',
          'For legislation questions, name the Act, say what it makes illegal or requires, and apply it to the scenario.',
        ],
      },
    ],
    terms: [
      { term: 'Malware', meaning: 'Software written to damage, steal from or lock a computer system.' },
      { term: 'Phishing', meaning: 'A fake message that tricks a user into giving data or clicking a malicious link.' },
      { term: 'Social engineering', meaning: 'Tricking people into giving information or access, e.g. pretexting or baiting.' },
      { term: 'Firewall', meaning: 'Software or hardware that monitors and filters network traffic against a security policy.' },
      { term: 'Encryption', meaning: 'Scrambling data so only someone with the key can read it.' },
      { term: 'Multi-factor authentication', meaning: 'Logging in with two or more forms of proof, e.g. a password plus a code.' },
      { term: 'DDoS attack', meaning: 'A distributed denial of service attack: many devices flood a service so real users cannot use it.' },
      { term: 'UK GDPR', meaning: 'Data protection rules (with the Data Protection Act 2018) for handling personal data.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Match the threat to the defence',
      steps: [
        { label: 'Phishing email', note: 'Staff training plus checking the sender and links' },
        { label: 'Weak or reused password', note: 'Strong unique passwords and multi-factor authentication' },
        { label: 'Malware or virus', note: 'Antivirus software and patched software' },
        { label: 'Data intercepted in transit', note: 'Encryption' },
        { label: 'Ransomware or data loss', note: 'Regular offline backups and access levels' },
      ],
    },
    phrases: [
      'Phishing is a threat because it tricks users into revealing passwords or clicking malicious links.',
      'Under the Computer Misuse Act 1990 it is illegal to access a computer without permission.',
      'The most important measure for this scenario is training because… .',
    ],
    mistakes: [
      'Naming a law without explaining what it does.',
      'Describing a threat with no impact.',
      'Giving only one prevention for a scenario.',
      'Confusing the Computer Misuse Act with the Data Protection Act.',
    ],
    sources: [
      {
        label: 'OCR Cambridge National in IT (J836) specification',
        url: 'https://www.ocr.org.uk/Images/610951-specification-cambridge-nationals-it-j836.pdf',
        note: 'Official R050 content on cyber-security and legislation.',
      },
      {
        label: 'OCR: Cambridge Nationals IT J836 assessment page',
        url: 'https://www.ocr.org.uk/qualifications/cambridge-nationals/it-level-1-2-j836/assessment',
        note: 'Past question papers, mark schemes and examiners\' reports.',
      },
    ],
  },

  'ko-it-comms': {
    overview:
      'How people and devices share information — from email and video calls to the Internet of Everything and smart homes.',
    bigQuestion: 'How do I choose the right communication method and evaluate the Internet of Everything?',
    sections: [
      {
        heading: 'Digital communication methods',
        icon: 'message-square',
        bullets: [
          'Software: email, instant messaging, video conferencing, social media, blogs, forums, collaborative documents and cloud storage.',
          'Features: attachments, notifications, replies, reactions and sharing. Devices include smartphones, tablets, laptops, desktops, smart speakers and wearables.',
          'Distribution channels are how content reaches the audience: websites, apps, social media, email, podcasts, streaming and broadcast.',
        ],
      },
      {
        heading: 'Choosing a method',
        icon: 'search',
        bullets: [
          'Decide using the audience, purpose, cost, speed, security and accessibility, and whether the message goes to one person or many.',
          'Email suits formal, long messages with attachments; instant messaging suits quick replies; video conferencing suits meetings where people need to see each other.',
          'Cloud storage and collaborative documents let several people edit the same file at once.',
        ],
      },
      {
        heading: 'The Internet of Everything (IoE)',
        icon: 'globe',
        bullets: [
          'IoE connects people, data, things and processes to create new value. The four pillars are people, data, things and processes.',
          'Examples: smart homes (heating, lights, doorbells), smart watches tracking health, connected cars, smart farming sensors and traffic management systems.',
          'Devices have embedded systems with sensors, processors and network connections.',
          'Benefits: convenience, efficiency, safety, energy savings and automatic decisions.',
          'Risks: privacy concerns, more devices to attack, high cost, dependence on internet connectivity and difficulty of use for some people.',
        ],
      },
      {
        heading: 'Digital interactivity and personalisation',
        icon: 'users',
        bullets: [
          'Digital interactivity means users do not just read content — they respond, choose, share and control it.',
          'Personalisation tailors a system to user needs: settings, recommendations, accessibility options and preferences.',
          'Inclusive design makes systems usable for everyone, including people with disabilities or limited digital skills.',
        ],
      },
    ],
    terms: [
      { term: 'Digital communication', meaning: 'Sharing information using electronic devices and software.' },
      { term: 'Cloud storage', meaning: 'Files stored on remote servers and accessed over the internet.' },
      { term: 'Distribution channel', meaning: 'The way content reaches its audience, e.g. an app, website or podcast.' },
      { term: 'Internet of Everything', meaning: 'Connecting people, data, things and processes to create new value.' },
      { term: 'Sensor', meaning: 'A device that detects a change, such as temperature or movement.' },
      { term: 'Smart home', meaning: 'A home where connected devices are controlled automatically or remotely.' },
      { term: 'Personalisation', meaning: 'Adapting a system to an individual user\'s needs and preferences.' },
      { term: 'Digital interactivity', meaning: 'Users responding to, choosing and controlling digital content.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'IoE: how data creates value',
      steps: [
        { label: 'Things collect data', note: 'Sensors in a smart home or smart watch' },
        { label: 'Data travels over a network', note: 'Wi-Fi or mobile internet' },
        { label: 'Processes turn data into information', note: 'Software spots patterns and makes decisions' },
        { label: 'People act on the information', note: 'Heating switches off, or a doctor checks a reading' },
      ],
    },
    phrases: [
      'A video conference is the best method because the audience is in different places and needs to see each other.',
      'One benefit of IoE in this scenario is… because… .',
      'However, connecting more devices increases the risk of… .',
    ],
    mistakes: [
      'Listing methods without choosing or justifying one.',
      'Confusing the Internet of Things (things only) with the Internet of Everything (people, data, things, processes).',
      'Ignoring drawbacks and risks.',
      'Forgetting to consider accessibility.',
    ],
    sources: [
      {
        label: 'OCR Cambridge National in IT (J836) specification',
        url: 'https://www.ocr.org.uk/Images/610951-specification-cambridge-nationals-it-j836.pdf',
        note: 'Official R050 content on digital communications and the IoE.',
      },
      {
        label: 'OCR: Cambridge Nationals IT J836 assessment page',
        url: 'https://www.ocr.org.uk/qualifications/cambridge-nationals/it-level-1-2-j836/assessment',
        note: 'Past question papers, mark schemes and examiners\' reports.',
      },
    ],
  },

  'ko-it-spreadsheets': {
    overview:
      'R060 in one page: plan, build, test and evaluate a spreadsheet that meets every client requirement.',
    bigQuestion: 'How do I plan, build and test a spreadsheet solution for the R060 NEA?',
    sections: [
      {
        heading: 'Plan and design',
        icon: 'clipboard-check',
        bullets: [
          'R060 is an OCR-set NEA worth 60 marks and 30% of the qualification, with about 36 guided learning hours.',
          'Identify the purpose, user requirements and target audience; plan inputs, processes and outputs.',
          'Use design tools: flow chart, wireframe, visualisation diagram or a sketch of the interface.',
          'Apply HCI principles: clear titles, consistent colours, labels, instructions, readable fonts and easy navigation.',
        ],
      },
      {
        heading: 'Formulae and functions',
        icon: 'calculator',
        bullets: [
          'Every formula starts with =, e.g. =SUM(B2:B10), =AVERAGE(C2:C10), =B2*C2.',
          'Cell references: relative references (B2) change when copied; absolute references ($B$2) stay fixed. Separate input cells from calculated cells and use named ranges where helpful.',
          'Functions: SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, COUNTIF, SUMIF, IF, nested IF, AND/OR/NOT, ROUND, VLOOKUP or XLOOKUP, LEN, LEFT, RIGHT, MID and CONCATENATE (or &).',
          'IF example: =IF(D2>=50,”Pass”,”Fail”). COUNTIF example: =COUNTIF(B2:B30,”Yes”).',
        ],
      },
      {
        heading: 'Data handling and charts',
        icon: 'layers',
        bullets: [
          'Data validation (drop-down lists, ranges, dates), conditional formatting to highlight values, sorting, filtering and pivot tables.',
          'Choose the chart to suit the data: bar for comparison, pie for proportions, line for trends over time.',
          'Importing data: spreadsheets import CSV and TXT files. Check delimiters, headings, number formats and data types after importing.',
          'Keep data secure with passwords and access settings.',
        ],
      },
      {
        heading: 'Test and evaluate',
        icon: 'check-check',
        bullets: [
          'Write a test plan with normal, valid, invalid and extreme data.',
          'Test the user interface (buttons, navigation, messages) and the technical functions (formulas, validation, charts).',
          'Record the expected result, the actual result and the action you took, then retest.',
          'Evaluate how far the solution meets each client requirement and HCI principle: give strengths, weaknesses and realistic improvements.',
        ],
      },
    ],
    terms: [
      { term: 'Cell reference', meaning: 'The address of a cell, e.g. B2; relative references change when copied.' },
      { term: 'Absolute reference', meaning: 'A reference with dollar signs, e.g. $B$2, that stays fixed when copied.' },
      { term: 'Function', meaning: 'A built-in formula such as =SUM or =IF.' },
      { term: 'IF', meaning: 'A logical function choosing between two results, e.g. =IF(D2>=50,”Pass”,”Fail”).' },
      { term: 'COUNTIF', meaning: 'A function that counts cells meeting a condition.' },
      { term: 'Data validation', meaning: 'A rule that limits what can be entered into a cell.' },
      { term: 'Conditional formatting', meaning: 'Changing a cell\'s appearance when a rule is met.' },
      { term: 'Pivot table', meaning: 'A summary table that groups and totals data.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'The R060 journey',
      steps: [
        { label: 'Plan and design', note: 'Requirements, inputs, processes, outputs and a wireframe' },
        { label: 'Create', note: 'Layout, formulas, functions, validation and formatting' },
        { label: 'Test', note: 'Test plan with valid, invalid and extreme data' },
        { label: 'Evaluate', note: 'Judge against client requirements and HCI principles' },
      ],
    },
    phrases: [
      '=IF(D2>=50,”Pass”,”Fail”) returns “Pass” when the mark in D2 is 50 or more.',
      'I used an absolute reference ($B$2) so the discount rate stayed fixed when the formula was copied down.',
      'The solution meets the client\'s requirement to… because… .',
    ],
    mistakes: [
      'Forgetting the = sign at the start of a formula.',
      'Using relative references when a cell should stay fixed.',
      'Choosing a pie chart for a trend over time.',
      'Recording tests without recording the fix and retesting.',
    ],
    sources: [
      {
        label: 'OCR Cambridge National in IT (J836) specification',
        url: 'https://www.ocr.org.uk/Images/610951-specification-cambridge-nationals-it-j836.pdf',
        note: 'Official R060 unit content and marking criteria.',
      },
      {
        label: 'OCR: Cambridge Nationals IT J836 assessment page',
        url: 'https://www.ocr.org.uk/qualifications/cambridge-nationals/it-level-1-2-j836/assessment',
        note: 'Official assessment materials and reports.',
      },
    ],
  },

  'ko-it-ar': {
    overview:
      'R070 in one page: design, build, test and review an augmented reality prototype that presents information to a real audience.',
    bigQuestion: 'How do I design and review an augmented reality prototype for the R070 NEA?',
    sections: [
      {
        heading: 'What AR is and how it works',
        icon: 'eye',
        bullets: [
          'Augmented reality adds digital content (images, text, video, 3D models, sound, links) on top of the real world through a camera. Virtual reality replaces the real world completely.',
          'Types of AR: object-recognition or marker-based (a trigger image or object is recognised), location-based or markerless (using GPS and the camera) and superimposed (content layered over a live camera view).',
          'Interaction can be static (content plays without input) or interactive (buttons, taps, drags, hotspots).',
        ],
      },
      {
        heading: 'Purposes and uses across sectors',
        icon: 'globe',
        bullets: [
          'Education: interactive textbook pages, 3D models. Retail: try-before-you-buy and product information.',
          'Tourism: guides and translations. Entertainment and games: characters and objects in the real world.',
          'Health: training and visualisation. Engineering and maintenance: instructions overlaid on equipment.',
          'Marketing: adverts, packaging and interactive posters.',
          'R070 is worth 60 marks and 30% of the qualification, with about 36 guided learning hours.',
        ],
      },
      {
        heading: 'Design and create the prototype',
        icon: 'pen-tool',
        bullets: [
          'State the purpose, user requirements, target audience and content. Choose assets (images, text, 3D models, audio, video), triggers and interactions.',
          'Use design tools such as flow charts, mind maps, mood boards, storyboards, visualisation diagrams and wireframes.',
          'In the AR software, place assets, set triggers, add interactions and control the order (scene flow).',
          'A prototype is an early working version used to test ideas and collect feedback; it may not have all final content or polish.',
        ],
      },
      {
        heading: 'Test and review',
        icon: 'check-check',
        bullets: [
          'Test on the target device: check that triggers and interactions work, record results and fixes, and collect user feedback against the user requirements.',
          'Review the design and creation process as well as the final prototype.',
          'Give specific strengths and weaknesses and a realistic improvement tied to the audience or purpose.',
        ],
      },
    ],
    terms: [
      { term: 'Augmented reality', meaning: 'Digital content layered over the real world through a camera.' },
      { term: 'Marker-based AR', meaning: 'AR triggered by recognising an image or object.' },
      { term: 'Markerless AR', meaning: 'AR that uses location or the camera without a trigger image.' },
      { term: 'Trigger', meaning: 'The image, object or location that starts the AR content.' },
      { term: 'Hotspot', meaning: 'A tappable area on screen that starts an interaction.' },
      { term: 'Storyboard', meaning: 'A panel-by-panel plan of what the user will see and do.' },
      { term: 'Prototype', meaning: 'An early working version used to test ideas and collect feedback.' },
      { term: 'Scene flow', meaning: 'The order in which AR scenes or content appear.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'How an AR prototype works',
      steps: [
        { label: 'Camera scans the trigger', note: 'An image, object or location' },
        { label: 'Software recognises it', note: 'Matches the trigger to the right content' },
        { label: 'Content appears', note: '3D model, video, text or sound over the real world' },
        { label: 'User interacts', note: 'Taps a hotspot, drags or moves around' },
      ],
    },
    phrases: [
      'Augmented reality is suitable for this brief because it lets the audience see a 3D model in their own room.',
      'I used a storyboard to plan the order of the scenes before building the prototype.',
      'A strength of the prototype is…, but a weakness is…, so I would… .',
    ],
    mistakes: [
      'Treating AR as the same as VR.',
      'Describing the final product instead of a prototype.',
      'Making no link to the audience or purpose.',
      'Writing a review with no specific improvement.',
    ],
    sources: [
      {
        label: 'OCR Cambridge National in IT (J836) specification',
        url: 'https://www.ocr.org.uk/Images/610951-specification-cambridge-nationals-it-j836.pdf',
        note: 'Official R070 unit content and marking criteria.',
      },
      {
        label: 'OCR: Cambridge Nationals IT J836 assessment page',
        url: 'https://www.ocr.org.uk/qualifications/cambridge-nationals/it-level-1-2-j836/assessment',
        note: 'Official assessment materials and reports.',
      },
    ],
  },

  // ---------------------------------------------------------------------
  // Eduqas GCSE Art and Design: Graphic Communication (C654QS)
  // ---------------------------------------------------------------------
  'ko-graphics-c1': {
    overview:
      'Your portfolio is 60% of the GCSE: a visual journey from a starting point, through research and experiments, to a personal final outcome.',
    bigQuestion: 'How do I build a portfolio that proves all four assessment objectives?',
    sections: [
      {
        heading: 'What Component 1 is',
        icon: 'file-text',
        bullets: [
          'Component 1 is the portfolio: 60% of the GCSE, 120 marks, set by your centre and marked internally, then moderated externally. There is no time limit — your teacher sets the deadline.',
          'Areas of study in Graphic Communication: advertising, communication graphics, design for print, illustration, interactive design (web, app and game), multi-media, package design, signage and typography.',
          'You can work across several areas, not just one. All four assessment objectives are equally weighted: 30 marks each in this component.',
        ],
      },
      {
        heading: 'AO1 and AO2: research and refine',
        icon: 'search',
        bullets: [
          'AO1 (30 marks): develop ideas through investigations and critical understanding of sources — artists, designers and cultures.',
          'Analyse the work of others with your own opinions, not just copying facts. Explain what you have learned from a designer and how it shaped your ideas.',
          'AO2 (30 marks): refine work by exploring ideas and experimenting with media, techniques and processes.',
          'Show risk-taking: try pencil, ink, digital, print, collage and photography; compare results, choose the most effective and improve it. Annotate the problems and the decisions.',
        ],
      },
      {
        heading: 'AO3 and AO4: record and present',
        icon: 'award',
        bullets: [
          'AO3 (30 marks): record ideas, observations and insights relevant to intentions.',
          'Use observational drawing, photography, colour studies, typography experiments and notes that link to your intentions. Every record should help you move forward.',
          'AO4 (30 marks): present a personal and meaningful response that realises intentions.',
          'Your final outcome (or series of outcomes) must connect clearly to your research and experiments. Evaluate how well it meets your intention.',
        ],
      },
      {
        heading: 'The portfolio journey',
        icon: 'workflow',
        bullets: [
          'A strong portfolio shows a clear journey: starting point or theme → research → recordings and observations → experiments → refinements → final outcome.',
          'Annotate every page with why, not just what: “I used a bold sans-serif font because the target audience is teenagers and it makes the slogan stand out.”',
          'Examiners reward clear links from research to experiment to final outcome, and evidence of your own thinking throughout.',
        ],
      },
    ],
    terms: [
      { term: 'AO1', meaning: 'Develop ideas through investigations and critical understanding of sources (30 marks in Component 1).' },
      { term: 'AO2', meaning: 'Refine work by exploring ideas and experimenting with media, techniques and processes (30 marks).' },
      { term: 'AO3', meaning: 'Record ideas, observations and insights relevant to intentions (30 marks).' },
      { term: 'AO4', meaning: 'Present a personal and meaningful response that realises intentions (30 marks).' },
      { term: 'Annotation', meaning: 'Written explanation of your decisions, links and next steps.' },
      { term: 'Typography', meaning: 'The design and arrangement of type: fonts, size, spacing and layout.' },
      { term: 'Thumbnail', meaning: 'A small, quick sketch used to try out layout ideas.' },
      { term: 'Moderation', meaning: 'External checking of your centre\'s marking.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'The portfolio journey',
      steps: [
        { label: 'Starting point', note: 'Theme, brief or personal idea' },
        { label: 'Research', note: 'Artists, designers and cultures — with your own analysis' },
        { label: 'Recording', note: 'Photographs, observational drawing and thumbnails' },
        { label: 'Experimenting', note: 'Media, techniques, digital and print — compare and refine' },
        { label: 'Final outcome', note: 'A personal response that answers your intention' },
        { label: 'Evaluate', note: 'How well does it meet the intention?' },
      ],
    },
    phrases: [
      'I developed my idea by… because… .',
      'The work of [designer] influenced me because…, which is why I experimented with… .',
      'From my experiments I learned…, so in my final outcome I refined… .',
    ],
    mistakes: [
      'Describing a designer\'s life instead of analysing their work.',
      'Copying a source without adding your own ideas.',
      'Writing annotation that only says what you did, not why.',
      'Making a final outcome that does not connect to your research.',
    ],
    sources: [
      {
        label: 'Eduqas GCSE Art and Design: specification and resources',
        url: 'https://www.eduqas.co.uk/qualifications/art-and-design-gcse',
        note: 'Official qualification page for C654QS Graphic Communication.',
      },
      {
        label: 'Eduqas GCSE Art and Design specification (C650QS–C656QS)',
        url: 'https://www.eduqas.co.uk/media/ozvlit0g/eduqas-gcse-art-and-design-spec-from-2016-27-01-2020.pdf',
        note: 'Official assessment objectives, weightings and component rules.',
      },
    ],
  },

  'ko-graphics-c2': {
    overview:
      'The externally set assignment is 40% of the GCSE: prepare thoroughly, then make a personal final response in 10 supervised hours.',
    bigQuestion: 'How do I prepare and make a final outcome in the 10-hour exam?',
    sections: [
      {
        heading: 'The ESA at a glance',
        icon: 'clock',
        bullets: [
          'Component 2 is the externally set assignment (ESA): 40% of the GCSE, 80 marks, set by Eduqas and marked internally, then moderated externally.',
          'Two parts: a preparatory study period, then 10 hours of supervised sustained focus to make your final response.',
          'The paper is released in January with a choice of starting points. Choose one and develop your own response.',
          'The 10 hours are scheduled by your school as supervised exam sessions, working unaided. You should not use the internet or your own electronic devices.',
        ],
      },
      {
        heading: 'AO1 and AO2: investigate and refine',
        icon: 'search',
        bullets: [
          'AO1 (20 marks): investigate sources — artists, designers, cultures and the exam theme. Record and critically analyse what you find and how it feeds your ideas.',
          'AO2 (20 marks): explore and refine media, materials, techniques and processes.',
          'Experiment with layout, typography, colour, imagery and formats, and show that you can select the most effective and improve it.',
        ],
      },
      {
        heading: 'AO3 and AO4: record and present',
        icon: 'award',
        bullets: [
          'AO3 (20 marks): record observations, ideas and insights. Use drawing, photography, annotation and design developments that are relevant to your intentions.',
          'AO4 (20 marks): present a personal, meaningful final response that realises your intentions and shows understanding of visual language.',
          'The final response should clearly grow from your preparation — not be a brand-new idea started in the exam.',
        ],
      },
      {
        heading: 'Plan the 10 hours',
        icon: 'clipboard-check',
        bullets: [
          'Preparation should be selective and purposeful: quality beats quantity. Show a clear direction, a developing idea and a plan for the final outcome.',
          'Before the exam, write a short plan of what you will make in each session. Check materials in advance.',
          'Leave time for final presentation and a short evaluation.',
        ],
      },
    ],
    terms: [
      { term: 'Externally set assignment (ESA)', meaning: 'The exam unit set by Eduqas, worth 40% of the GCSE.' },
      { term: 'Preparatory study period', meaning: 'The weeks before the 10 hours when you research, experiment and plan.' },
      { term: 'Sustained focus', meaning: 'The 10 supervised hours when you make your final response unaided.' },
      { term: 'Starting point', meaning: 'One of the themes offered on the exam paper that you choose to develop.' },
      { term: 'Visual language', meaning: 'How visual elements (colour, layout, type, image) communicate meaning.' },
      { term: 'Final response', meaning: 'The outcome(s) made in the 10 hours that realise your intentions.' },
      { term: 'AO1–AO4', meaning: 'Four assessment objectives, 20 marks each in Component 2.' },
      { term: 'Moderation', meaning: 'External check of your teacher\'s marking.' },
    ],
    diagram: {
      kind: 'timeline',
      title: 'From paper release to final piece',
      events: [
        { when: 'January', what: 'Eduqas releases the paper; choose your starting point.' },
        { when: 'Preparatory study', what: 'Research, record, experiment and refine ideas.' },
        { when: 'Before the exam', what: 'Write a session-by-session plan and check materials.' },
        { when: '10 hours', what: 'Make the final response under supervision, unaided.' },
        { when: 'After', what: 'Present and evaluate the outcome.' },
      ],
    },
    phrases: [
      'I chose this starting point because… .',
      'My preparatory studies explored…, which led me to… .',
      'In the 10 hours I will first…, then…, and finally… .',
    ],
    mistakes: [
      'Leaving preparation until the last minute.',
      'Planning to use the internet during the 10 supervised hours.',
      'Starting a brand-new idea in the exam.',
      'Making a final piece with no visible link to your preparation.',
    ],
    sources: [
      {
        label: 'Eduqas GCSE Art and Design specification (C650QS–C656QS)',
        url: 'https://www.eduqas.co.uk/media/ozvlit0g/eduqas-gcse-art-and-design-spec-from-2016-27-01-2020.pdf',
        note: 'Official Component 2 rules, assessment objectives and marking.',
      },
      {
        label: 'Eduqas GCSE Art and Design: specification and resources',
        url: 'https://www.eduqas.co.uk/qualifications/art-and-design-gcse',
        note: 'Official qualification page and exam materials.',
      },
      {
        label: 'Eduqas revision resources',
        url: 'https://www.eduqas.co.uk/home/student-support/revision/revision-resources',
        note: 'Student support materials and planners from Eduqas.',
      },
    ],
  },

  // ---------------------------------------------------------------------
  // Religious Studies (AQA 8062)
  // ---------------------------------------------------------------------
  'ko-rs-christianity': {
    overview:
      'Beliefs about God, Jesus and salvation, plus the worship and practices that shape Christian life — for Component 1.',
    bigQuestion: 'What do Christians believe about God, Jesus and the afterlife, and how does this shape worship?',
    sections: [
      {
        heading: 'Nature of God and the Trinity',
        icon: 'landmark',
        bullets: [
          'Christians believe God is omnipotent (all-powerful), benevolent (all-loving), just and loving. These qualities are shown through creation, the life of Jesus and salvation.',
          'Quotes: “For God so loved the world that he gave his one and only Son” (John 3:16); Psalm 103 calls the Lord “compassionate and gracious”.',
          'The Trinity: one God in three persons — Father (creator and sustainer), Son (Jesus Christ, fully God and fully human) and Holy Spirit (guide, comforter and empowerer).',
          'The Nicene Creed states belief in “one Lord Jesus Christ”; Christians worship one God, not three gods.',
        ],
      },
      {
        heading: 'Creation, Jesus and salvation',
        icon: 'heart',
        bullets: [
          'Creation: God created the universe and humans in his own image (“So God created mankind in his own image”, Genesis 1:27). Humans have stewardship over creation.',
          'Christians read Genesis in different ways: some literally, others as myth or poetry that carries truth about God\'s purpose.',
          'Jesus: incarnation (God became human), crucifixion (died to save humans from sin), resurrection (victory over death and hope), ascension (returned to heaven) and the second coming.',
          'Salvation: through Jesus\' sacrifice, all who believe can be forgiven and have eternal life.',
        ],
      },
      {
        heading: 'Afterlife, worship and sacraments',
        icon: 'scroll',
        bullets: [
          'After death, Christians believe in judgement. Heaven is union with God; hell is separation from God; some Catholics believe in purgatory, a process of purification before heaven.',
          'Worship: liturgical (set structure, e.g. Catholic Mass or Church of England services), non-liturgical (informal) and private (alone).',
          'Sacraments: baptism (infant or believer\'s baptism) and the Eucharist (Holy Communion) are central.',
          'Prayer: the Lord\'s Prayer, set prayers and informal prayer. Pilgrimage: Lourdes (healing) and Iona (reflection).',
          'Festivals and action: Christmas, Easter, charity work (food banks, Christian Aid) and mission or evangelism.',
        ],
      },
      {
        heading: 'The Church in Britain and worldwide',
        icon: 'users',
        bullets: [
          'The Church of England is the established church. Other denominations include Catholic, Baptist, Methodist and Pentecostal.',
          'Christians work for ecumenism (unity between churches) and support persecuted Christians around the world.',
          'Distinctive beliefs such as the Trinity and the resurrection are shared by all Christian denominations, even where worship styles differ.',
        ],
      },
    ],
    terms: [
      { term: 'Trinity', meaning: 'One God in three persons: Father, Son and Holy Spirit.' },
      { term: 'Incarnation', meaning: 'The belief that God became human in Jesus Christ.' },
      { term: 'Resurrection', meaning: 'Jesus rose from the dead, showing victory over death and giving hope.' },
      { term: 'Salvation', meaning: 'Being saved from sin and given eternal life through Jesus.' },
      { term: 'Sacrament', meaning: 'A sacred ritual, especially baptism and the Eucharist.' },
      { term: 'Eucharist', meaning: 'Holy Communion: sharing bread and wine in memory of Jesus.' },
      { term: 'Purgatory', meaning: 'In Catholic teaching, a process of purification before heaven.' },
      { term: 'Ecumenism', meaning: 'The movement for unity between Christian Churches.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'The Christian story of salvation',
      steps: [
        { label: 'Creation', note: 'God creates the world and humans in his image' },
        { label: 'The Fall', note: 'Sin enters the world; humans are separated from God' },
        { label: 'Incarnation', note: 'God becomes human in Jesus Christ' },
        { label: 'Crucifixion and resurrection', note: 'Jesus dies for sins and rises again' },
        { label: 'Salvation and eternal life', note: 'Believers are forgiven and share life with God' },
      ],
    },
    phrases: [
      'Christians believe God is omnipotent because… .',
      'The belief in the Trinity means that… .',
      'For many Christians, the resurrection is important because… .',
    ],
    mistakes: [
      'Describing the Trinity as three separate Gods.',
      'Mixing up the roles of Father, Son and Holy Spirit.',
      'Giving a quotation without explaining what it means.',
      'Writing arguments in 4- and 6-mark questions instead of explaining beliefs.',
    ],
    sources: [
      {
        label: 'AQA GCSE Religious Studies A (8062): specification at a glance',
        url: 'https://www.aqa.org.uk/subjects/religious-studies/gcse/religious-studies-8062/specification/specification-at-a-glance',
        note: 'Official components, themes and question structure.',
      },
      {
        label: 'AQA GCSE Religious Studies A (8062) specification (September 2025)',
        url: 'https://cdn.sanity.io/files/p28bar15/green/ab272d86486eb6b391a2c33de9072a5031e0f584.pdf',
        note: 'Official specification PDF with beliefs, teachings and sources of wisdom.',
      },
    ],
  },

  'ko-rs-islam': {
    overview:
      'Tawhid, prophethood and the afterlife, plus the Five Pillars, the Ten Obligatory Acts and the festivals that shape Muslim life.',
    bigQuestion: 'What do Muslims believe about Allah, the prophets and the Day of Judgement, and how do they put faith into practice?',
    sections: [
      {
        heading: 'Allah, angels and the Day of Judgement',
        icon: 'landmark',
        bullets: [
          'Tawhid is the belief in the oneness and unity of Allah. Muslims believe Allah is omnipotent, beneficent, merciful, fair and just.',
          'The Shahadah declares: “There is no god but Allah, and Muhammad is his messenger.”',
          'Angels, created from light, carry out Allah\'s commands; Jibril (Gabriel) revealed the Qur\'an to Muhammad. Other angels record deeds and guard humans.',
          'Predestination: nothing happens without Allah\'s knowledge, but humans still have free will and are responsible for their choices.',
          'The Day of Judgement: Allah judges every person by their deeds. The righteous go to paradise (Jannah); the wicked go to hell (Jahannam).',
        ],
      },
      {
        heading: 'Prophethood and holy books',
        icon: 'book-open',
        bullets: [
          'Allah sent messengers to guide humans, including Adam, Ibrahim (Abraham), Musa (Moses), Isa (Jesus) and Muhammad, the final prophet (Seal of the Prophets).',
          'The Qur\'an is the word of Allah revealed to Muhammad over 23 years. The Hadith and Sunnah guide Muslims on how to live.',
          'Muslims believe the Qur\'an confirms earlier scriptures and is the final, uncorrupted revelation.',
        ],
      },
      {
        heading: 'Sunni and Shi\'a Islam',
        icon: 'users',
        bullets: [
          'Sunni Muslims follow the Six Articles of Faith (Allah, angels, holy books, prophets, the Day of Judgement, predestination) and the Five Pillars.',
          'Shi\'a Muslims follow the Five Roots of Usul ad-Din (Tawhid, prophethood, resurrection, justice, Imamate) and the Ten Obligatory Acts.',
          'The Five Pillars: Shahadah, Salah, Sawm, Zakah and Hajj. Salah is prayer five times a day after wudu, facing Makkah; Sawm is fasting in Ramadan; Zakah is giving 2.5% of savings to the poor; Hajj is pilgrimage to Makkah once if able.',
          'The Ten Obligatory Acts include Salah, Sawm, Zakah, Khums (a 20% tax on savings), Hajj, Jihad (struggle to please Allah), Amr bil Ma\'ruf (encouraging good), Nahi anil Munkar (forbidding evil), Tawalla (loving Muhammad\'s family) and Tabarra (avoiding the enemies of Allah).',
        ],
      },
      {
        heading: 'Festivals and holy days',
        icon: 'heart',
        bullets: [
          'Id-ul-Fitr celebrates the end of Ramadan with prayer, gifts and sweets.',
          'Id-ul-Adha honours Ibrahim\'s obedience to Allah and involves sharing meat with the poor.',
          'Ashura is a day of mourning for Shi\'a Muslims remembering the death of Husayn, and a day of fasting and reflection for Sunnis.',
        ],
      },
    ],
    terms: [
      { term: 'Tawhid', meaning: 'The belief in the oneness and unity of Allah.' },
      { term: 'Jibril', meaning: 'The angel who revealed the Qur\'an to Muhammad.' },
      { term: 'Predestination', meaning: 'The belief that nothing happens without Allah\'s knowledge, though humans have free will.' },
      { term: 'Jannah', meaning: 'Paradise: the reward for the righteous on the Day of Judgement.' },
      { term: 'Shahadah', meaning: 'The declaration of faith: there is no god but Allah, and Muhammad is his messenger.' },
      { term: 'Zakah', meaning: 'Giving 2.5% of savings to the poor each year.' },
      { term: 'Hajj', meaning: 'The pilgrimage to Makkah, required once in a lifetime if able.' },
      { term: 'Imamate', meaning: 'The Shi\'a belief in the divinely appointed leadership of the Imams.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Sunni and Shi\'a Islam',
      leftLabel: 'Sunni',
      left: [
        'Six Articles of Faith: Allah, angels, holy books, prophets, Day of Judgement, predestination',
        'Five Pillars: Shahadah, Salah, Sawm, Zakah, Hajj',
        'Successors chosen by the community (caliphs)',
        'Ashura: a day of fasting and reflection',
      ],
      rightLabel: 'Shi\'a',
      right: [
        'Five Roots of Usul ad-Din: Tawhid, prophethood, resurrection, justice, Imamate',
        'Ten Obligatory Acts, including Khums and Jihad',
        'Leadership through the Imams, beginning with Ali',
        'Ashura: mourning the death of Husayn',
      ],
    },
    phrases: [
      'Muslims believe in Tawhid, which means… .',
      'For Shi\'a Muslims, the Ten Obligatory Acts include… .',
      'The Day of Judgement encourages Muslims to… .',
    ],
    mistakes: [
      'Saying Muslims worship Muhammad — they honour him as the final prophet.',
      'Confusing the Shahadah with the whole of the Five Pillars.',
      'Mixing Sunni and Shi\'a beliefs when the question asks about one group.',
      'Describing Zakah as optional charity rather than an obligatory annual payment.',
    ],
    sources: [
      {
        label: 'AQA GCSE Religious Studies A (8062): specification at a glance',
        url: 'https://www.aqa.org.uk/subjects/religious-studies/gcse/religious-studies-8062/specification/specification-at-a-glance',
        note: 'Official components, themes and question structure.',
      },
      {
        label: 'AQA GCSE Religious Studies A (8062) specification (September 2025)',
        url: 'https://cdn.sanity.io/files/p28bar15/green/ab272d86486eb6b391a2c33de9072a5031e0f584.pdf',
        note: 'Official specification PDF with beliefs, teachings and sources of wisdom.',
      },
    ],
  },

  'ko-rs-theme-a': {
    overview:
      'Relationships and families from Christian, Muslim and Humanist perspectives: marriage, divorce, contraception, family roles and gender equality.',
    bigQuestion: 'What do religions teach about relationships and families, and how do those teachings apply today?',
    sections: [
      {
        heading: 'Sexuality and marriage',
        icon: 'heart',
        bullets: [
          'Christians and Muslims believe sex is a gift from God for a loving, committed relationship, usually marriage.',
          'Views differ on same-sex relationships: many denominations and believers accept them, while others and traditional Islamic teaching do not. Humanists base decisions on wellbeing and consent.',
          'Christian marriage vows promise love, faithfulness and permanence; the ring symbolises eternity.',
          'Islamic marriage (nikah) is a contract made with consent and witnesses. Qur\'an 30:21 says Allah created spouses so that there is “love and mercy” between them.',
        ],
      },
      {
        heading: 'Divorce and contraception',
        icon: 'scale',
        bullets: [
          'Most Christians accept divorce as a last resort; Jesus allowed it for unfaithfulness (Matthew 19:9). The Catholic Church does not allow divorce, though a marriage can be annulled.',
          'Islam allows divorce (talaq) but it is discouraged; the couple should try to reconcile first, and there are waiting and financial rules (iddah) that protect the wife.',
          'Contraception: the Catholic Church forbids artificial contraception because sex should be open to new life. Other Christians and most Muslims accept it within marriage to plan a family responsibly; Muslim scholars differ.',
        ],
      },
      {
        heading: 'Family roles and gender equality',
        icon: 'users',
        bullets: [
          'Christians and Muslims value stable family life and the duty to care for children and elderly relatives (“Honour your father and mother”, Exodus 20:12; Qur\'an 17:23).',
          'Christians believe men and women are equal in dignity: “There is neither Jew nor Greek, slave nor free, male nor female, for you are all one in Christ Jesus” (Galatians 3:28).',
          'Muslims believe men and women have equal worth before Allah, though some traditions hold distinct roles (husband as provider, wife as carer).',
          'Both religions oppose sexism and unfair discrimination.',
        ],
      },
      {
        heading: 'Exam technique for Theme A',
        icon: 'clipboard-check',
        bullets: [
          'Each theme is worth 24 marks: questions of 1, 1, 4, 6 and 12 marks.',
          '4-mark questions: explain one belief with a reason. 6-mark questions: explain two beliefs or teachings with reasons.',
          '12-mark questions: present Christian views, Muslim views and a non-religious view, give reasons and quotes, then reach a justified conclusion.',
        ],
      },
    ],
    terms: [
      { term: 'Marriage', meaning: 'A legal contract and a religious commitment made before God.' },
      { term: 'Divorce', meaning: 'The legal ending of a marriage.' },
      { term: 'Annulment', meaning: 'A Catholic declaration that a marriage was never valid in the first place.' },
      { term: 'Contraception', meaning: 'Methods used to prevent pregnancy.' },
      { term: 'Chastity', meaning: 'Keeping sex within marriage, or abstaining from sex outside it.' },
      { term: 'Nikah', meaning: 'The Islamic marriage contract, made with consent and witnesses.' },
      { term: 'Gender equality', meaning: 'The belief that men and women have equal worth and rights.' },
      { term: 'Humanist', meaning: 'A non-religious worldview that bases decisions on reason, wellbeing and consent.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Christian and Muslim teaching on divorce',
      leftLabel: 'Christianity',
      left: [
        'Jesus allowed divorce for unfaithfulness (Matthew 19:9)',
        'Most Churches accept divorce as a last resort',
        'Catholics: no divorce, but annulment is possible',
        'Church support and prayer for reconciliation first',
      ],
      rightLabel: 'Islam',
      right: [
        'Divorce (talaq) is allowed but discouraged',
        'The couple should try to reconcile first',
        'A well-known Hadith says divorce is the most disliked of permitted things',
        'Waiting and financial rules (iddah) protect the wife',
      ],
    },
    phrases: [
      'Christians believe sex should be within marriage because… .',
      'However, some Christians accept same-sex relationships because… .',
      'In Islam, marriage is a contract because… .',
    ],
    mistakes: [
      'Saying all Christians agree on divorce.',
      'Confusing annulment with divorce.',
      'Giving only one religion\'s view in a 12-mark answer.',
      'Forgetting non-religious (Humanist) views for 12-mark questions.',
    ],
    sources: [
      {
        label: 'AQA GCSE Religious Studies A (8062): specification at a glance',
        url: 'https://www.aqa.org.uk/subjects/religious-studies/gcse/religious-studies-8062/specification/specification-at-a-glance',
        note: 'Official themes and question structure for Component 2.',
      },
      {
        label: 'AQA GCSE Religious Studies A (8062) specification (September 2025)',
        url: 'https://cdn.sanity.io/files/p28bar15/green/ab272d86486eb6b391a2c33de9072a5031e0f584.pdf',
        note: 'Official Theme A content, teachings and sources of wisdom.',
      },
    ],
  },

  'ko-rs-theme-b': {
    overview:
      'Religion and life: the value of the world, animal experimentation, abortion, euthanasia, the origins of life and beliefs about death.',
    bigQuestion: 'What do religions teach about the value of life, and how should believers respond to life-and-death issues?',
    sections: [
      {
        heading: 'The value of the world and animals',
        icon: 'globe',
        bullets: [
          'Christians and Muslims believe the world belongs to God and humans are stewards or khalifahs, caring for it on his behalf. “The Earth is the Lord\'s, and everything in it” (Psalm 24:1); Qur\'an 7:31 warns against waste.',
          'Abuse of the environment includes deforestation, pollution and overfishing; recycling, renewable energy and conservation are ways of exercising stewardship.',
          'Animal experimentation: some accept it if it reduces human suffering, while others (including many Muslims and Christians) reject it as disrespectful of God\'s creatures unless strictly justified.',
          'Humanists value nature for its own sake and for future generations.',
        ],
      },
      {
        heading: 'Abortion and euthanasia',
        icon: 'heart',
        bullets: [
          'Christians oppose abortion because life is sacred from conception (Psalm 139:13: “you knit me together in my mother\'s womb”), but some accept it in cases of rape or serious risk to the mother.',
          'Muslims believe ensoulment happens at 120 days, so abortion is strongly discouraged except for serious risk to the mother\'s health. Humanists argue the woman should choose.',
          'Euthanasia: most Christians and Muslims oppose it because life belongs to God and only God gives and takes life; the hospice movement shows how pain can be relieved.',
          'Some campaigners argue that people should have the right to choose a dignified death.',
        ],
      },
      {
        heading: 'Origins of the universe and human life',
        icon: 'search',
        bullets: [
          'Christians interpret Genesis in different ways: creationism (literal six days), intelligent design, and theistic evolution (God guided evolution).',
          'Muslims accept science as signs of Allah\'s creation but believe Allah created everything. Humanists rely on science and do not believe in a creator.',
          'Arguments that religion is good for individuals: it gives comfort, purpose and moral guidance. Atheists reply that this does not make religion true.',
        ],
      },
      {
        heading: 'Death and the afterlife',
        icon: 'scroll',
        bullets: [
          'Christians believe death is not the end: they will be judged by God and live forever with him in heaven (John 11:25: “I am the resurrection and the life”).',
          'Muslims believe the dead wait for the Day of Judgement; the faithful go to Jannah.',
          'Both religions believe the afterlife gives life meaning and encourages good deeds.',
        ],
      },
    ],
    terms: [
      { term: 'Stewardship', meaning: 'The duty to care for the world on God\'s behalf.' },
      { term: 'Khalifah', meaning: 'The Muslim belief that humans are Allah\'s trustees (stewards) on Earth.' },
      { term: 'Sanctity of life', meaning: 'The belief that life is sacred and belongs to God.' },
      { term: 'Abortion', meaning: 'Ending a pregnancy before the baby is born.' },
      { term: 'Euthanasia', meaning: 'Ending a person\'s life to relieve suffering.' },
      { term: 'Theistic evolution', meaning: 'The belief that God guided the process of evolution.' },
      { term: 'Afterlife', meaning: 'Life after death, in which people are judged by God.' },
      { term: 'Quality of life', meaning: 'How far life is worth living, based on wellbeing.' },
    ],
    diagram: {
      kind: 'flow',
      title: 'Sanctity of life: the argument',
      steps: [
        { label: 'God creates life', note: '“You knit me together in my mother\'s womb” (Psalm 139:13)' },
        { label: 'Life is sacred', note: 'Only God has the right to give and take life' },
        { label: 'Abortion and euthanasia', note: 'Most Christians and Muslims oppose them' },
        { label: 'Exceptions', note: 'Some accept abortion for rape or serious risk to the mother' },
        { label: 'Humanist response', note: 'The person should choose, based on wellbeing' },
      ],
    },
    phrases: [
      'Many Christians believe humans should be stewards of the Earth because… .',
      'The Qur\'an teaches that… .',
      'Humanists would disagree because they believe… .',
    ],
    mistakes: [
      'Mixing stewardship with dominion (ruling over the Earth for human benefit).',
      'Saying “all religious people oppose abortion” — views vary and some accept exceptions.',
      'Giving non-religious views no weight in an evaluation.',
      'Forgetting that the theme is about religion AND life, not just ethics.',
    ],
    sources: [
      {
        label: 'AQA GCSE Religious Studies A (8062): specification at a glance',
        url: 'https://www.aqa.org.uk/subjects/religious-studies/gcse/religious-studies-8062/specification/specification-at-a-glance',
        note: 'Official themes and question structure for Component 2.',
      },
      {
        label: 'AQA GCSE Religious Studies A (8062) specification (September 2025)',
        url: 'https://cdn.sanity.io/files/p28bar15/green/ab272d86486eb6b391a2c33de9072a5031e0f584.pdf',
        note: 'Official Theme B content, teachings and sources of wisdom.',
      },
    ],
  },

  'ko-rs-theme-d': {
    overview:
      'Religion, peace and conflict: why wars happen, just war and holy war, pacifism, nuclear weapons, terrorism and the work of peacemaking.',
    bigQuestion: 'When, if ever, can war be justified — and how do religions work for peace?',
    sections: [
      {
        heading: 'Why war and just war theory',
        icon: 'scale',
        bullets: [
          'Reasons for war: defence against attack, protecting civilians from a tyrant, removing an unjust government, defending allies or territory, and gaining economic resources.',
          'Just war theory (largely Christian, from Aquinas): declared by a lawful authority, just cause, right intention (to restore peace), last resort, proportionate force, and a reasonable chance of success.',
          'Civilians and prisoners must be protected. A war that fails these conditions is unjust.',
        ],
      },
      {
        heading: 'Holy war, jihad and pacifism',
        icon: 'flame',
        bullets: [
          'Holy war is fought in the name of God or for a religious purpose.',
          'In Islam, lesser jihad is the struggle to defend the faith and the Muslim community (Ummah) when attacked, with strict rules: protect civilians, trees and crops; no forced conversion. Greater jihad is the inner struggle to be a good Muslim.',
          'Some Christians argued for crusades in the past, but most Christians today reject holy war.',
          'Pacifism is the belief that war and violence are always wrong. Quakers follow Jesus\' teaching to “turn the other cheek” (Matthew 5:39) and “love your enemies” (Matthew 5:44). Many believers support pacifism personally while allowing defensive war by the state.',
        ],
      },
      {
        heading: 'Weapons, terrorism and peacemaking',
        icon: 'message-square',
        bullets: [
          'Nuclear weapons and weapons of mass destruction kill indiscriminately. Deterrence is the argument that holding them prevents attack; opponents say they are immoral and unstable.',
          'Terrorism uses violence against civilians for political or religious aims. Christians and Muslims condemn it; Qur\'an 5:32 stresses that killing an innocent person is like killing all of humanity.',
          'Peacemaking: prayer, protest, dialogue and aid through groups such as Pax Christi and the Muslim Peace Fellowship.',
          'Forgiveness and reconciliation: Christians pray “Forgive us our sins, as we forgive those who sin against us”; Muslims believe Allah is forgiving and merciful. Examples include Pope Francis washing prisoners\' feet, and the Truth and Reconciliation Commission in South Africa.',
        ],
      },
      {
        heading: 'Exam technique for Theme D',
        icon: 'clipboard-check',
        bullets: [
          'Apply just war criteria to the scenario — do not just list them.',
          'Give specific religious teachings and quotes, and explain why a believer might support or oppose a war in the scenario.',
          'For 12-mark questions, give both sides, include non-religious views and finish with a clear judgement.',
        ],
      },
    ],
    terms: [
      { term: 'Just war', meaning: 'A war that meets moral conditions such as just cause and last resort (Aquinas).' },
      { term: 'Holy war', meaning: 'War fought in the name of God or for a religious purpose.' },
      { term: 'Greater jihad', meaning: 'The inner struggle to be a good Muslim.' },
      { term: 'Lesser jihad', meaning: 'The outward struggle to defend the faith and the Muslim community when attacked.' },
      { term: 'Pacifism', meaning: 'The belief that war and violence are always wrong.' },
      { term: 'Weapons of mass destruction', meaning: 'Nuclear, chemical or biological weapons that kill indiscriminately.' },
      { term: 'Terrorism', meaning: 'Violence against civilians for political or religious aims.' },
      { term: 'Reconciliation', meaning: 'Bringing opposing sides together to rebuild peace and trust.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'Just war or holy war?',
      leftLabel: 'Just war (Aquinas)',
      left: [
        'Declared by a lawful authority',
        'Just cause and right intention',
        'Last resort and proportionate',
        'Reasonable chance of success',
        'Civilians protected',
      ],
      rightLabel: 'Holy war / lesser jihad',
      right: [
        'Fought in God\'s name or to defend the faith',
        'Only when the community is attacked (lesser jihad in Islam)',
        'Strict rules: protect civilians, trees and crops',
        'No forced conversion',
        'Greater jihad is the inner struggle',
      ],
    },
    phrases: [
      'Aquinas argued that a just war must… .',
      'Many Muslims believe that lesser jihad can only be declared when… .',
      'A pacifist would disagree with this war because… .',
    ],
    mistakes: [
      'Listing just war criteria without applying them to the scenario.',
      'Suggesting that Islam supports terrorism — scholars and the Qur\'an condemn killing innocents.',
      'Confusing greater and lesser jihad.',
      'Using no religious quotes or teachings.',
    ],
    sources: [
      {
        label: 'AQA GCSE Religious Studies A (8062): specification at a glance',
        url: 'https://www.aqa.org.uk/subjects/religious-studies/gcse/religious-studies-8062/specification/specification-at-a-glance',
        note: 'Official themes and question structure for Component 2.',
      },
      {
        label: 'AQA GCSE Religious Studies A (8062) specification (September 2025)',
        url: 'https://cdn.sanity.io/files/p28bar15/green/ab272d86486eb6b391a2c33de9072a5031e0f584.pdf',
        note: 'Official Theme D content, teachings and sources of wisdom.',
      },
    ],
  },

  'ko-rs-theme-e': {
    overview:
      'Religion, crime and punishment: why people commit crimes, the five aims of punishment, and what Christians, Muslims and Humanists believe about the death penalty and forgiveness.',
    bigQuestion: 'What is the purpose of punishment, and how should society treat people who break the law?',
    sections: [
      {
        heading: 'Crime and its causes',
        icon: 'search',
        bullets: [
          'Reasons for crime: poverty and need, upbringing and poor influences, mental illness, addiction, greed, opposition to unjust laws, and lack of education or opportunity.',
          'Christians and Muslims believe people are responsible for their actions and should obey the law, but they also believe in mercy and forgiveness.',
          'Many believers see crime as a sign of a broken society and support rehabilitation.',
        ],
      },
      {
        heading: 'Aims of punishment',
        icon: 'scale',
        bullets: [
          'Retribution: deserved payback for the crime.',
          'Deterrence: putting people off offending.',
          'Reformation: helping the offender change and not reoffend.',
          'Protection of society: keeping the public safe.',
          'Reparation: making amends to victims or the community.',
        ],
      },
      {
        heading: 'Christian and Muslim views',
        icon: 'message-square',
        bullets: [
          'The Bible teaches “an eye for an eye” (Exodus 21:24), but Jesus taught forgiveness and love of enemies. Christians support punishment that protects society and reforms offenders.',
          'Most Christians oppose the death penalty; some support it only for extreme crimes as a deterrent.',
          'In Islam, the Qur\'an sets out fixed penalties (Hudud) and allows Qisas (retaliation), but urges forgiveness and mercy. Punishment should be fair, and Zakah and charity reduce poverty, a cause of crime.',
          'Most Muslims accept the death penalty only for very serious crimes under strict conditions, though many scholars argue for its abolition in practice.',
        ],
      },
      {
        heading: 'Forgiveness, prison reform and the death penalty',
        icon: 'heart',
        bullets: [
          'Many Christians oppose the death penalty because only God gives life and innocent people may be executed. Humanists generally oppose it as inhumane and open to error.',
          'Christians believe in forgiveness and that people can change: “Forgive us our sins, as we forgive those who sin against us”. Muslims believe Allah is forgiving and merciful.',
          'Believers campaign for prison reform, education and counselling, and support prison chaplains and restorative justice, where offenders meet victims and make amends.',
        ],
      },
    ],
    terms: [
      { term: 'Retribution', meaning: 'Punishment as deserved payback for the crime.' },
      { term: 'Deterrence', meaning: 'Punishment designed to put others off committing crimes.' },
      { term: 'Reformation', meaning: 'Punishment designed to help the offender change and not reoffend.' },
      { term: 'Protection', meaning: 'Keeping the public safe from dangerous offenders.' },
      { term: 'Reparation', meaning: 'Making amends to the victim or the community.' },
      { term: 'Death penalty', meaning: 'Capital punishment: execution for a very serious crime.' },
      { term: 'Hudud', meaning: 'Fixed penalties in Islamic law for certain crimes.' },
      { term: 'Qisas', meaning: 'Retaliation (“an eye for an eye”) in Islamic law, though forgiveness is encouraged.' },
      { term: 'Restorative justice', meaning: 'Bringing offender and victim together so the offender makes amends.' },
    ],
    diagram: {
      kind: 'compare',
      title: 'What should prisons be for?',
      leftLabel: 'Retribution and deterrence',
      left: [
        'Punishment matches the harm done',
        '“An eye for an eye” (Exodus 21:24)',
        'Fear of punishment puts others off',
        'Protects the public',
      ],
      rightLabel: 'Reformation and reparation',
      right: [
        'Helps offenders change and not reoffend',
        'Forgiveness and mercy (Jesus; Allah is forgiving)',
        'Education, counselling and chaplains',
        'Restorative justice: making amends to victims',
      ],
    },
    phrases: [
      'Christians believe punishment should reform offenders because… .',
      'The Qur\'an allows Qisas but encourages… .',
      'Humanists oppose the death penalty because… .',
    ],
    mistakes: [
      'Confusing retribution with reparation.',
      'Saying all Christians support “an eye for an eye”.',
      'Ignoring forgiveness and mercy when explaining religious views.',
      'Writing no judgement in a 12-mark answer.',
    ],
    sources: [
      {
        label: 'AQA GCSE Religious Studies A (8062): specification at a glance',
        url: 'https://www.aqa.org.uk/subjects/religious-studies/gcse/religious-studies-8062/specification/specification-at-a-glance',
        note: 'Official themes and question structure for Component 2.',
      },
      {
        label: 'AQA GCSE Religious Studies A (8062) specification (September 2025)',
        url: 'https://cdn.sanity.io/files/p28bar15/green/ab272d86486eb6b391a2c33de9072a5031e0f584.pdf',
        note: 'Official Theme E content, teachings and sources of wisdom.',
      },
    ],
  },
};
