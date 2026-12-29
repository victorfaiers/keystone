// All option-subject study content bundled with Keystone.
// Each option subject is written in its own file (languages, humanities,
// enterprise, arts, performance/technology, sport and Cambridge Nationals)
// and expanded through optionKit.ts into a RAG sheet, knowledge organisers,
// exam-practice questions and an official past-paper link.

import { collectOptionContent } from './optionKit';
import { OPTION_LANGUAGES } from './option-languages';
import { OPTION_HUMANITIES } from './option-humanities';
import { OPTION_ENTERPRISE } from './option-enterprise';
import { OPTION_ARTS } from './option-arts';
import { OPTION_PERFORMANCE_TECH } from './option-performance-tech';
import { OPTION_SPORT_NATS } from './option-sport-nats';

export const OPTION_CONTENT = collectOptionContent([
  ...OPTION_LANGUAGES,
  ...OPTION_HUMANITIES,
  ...OPTION_ENTERPRISE,
  ...OPTION_ARTS,
  ...OPTION_PERFORMANCE_TECH,
  ...OPTION_SPORT_NATS,
]);
