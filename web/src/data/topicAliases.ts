// Some older question-bank entries use broader topic names than the RAG
// sheets (for example "Cell Biology" covers three Biology Paper 1 topics).
// This alias map links them so weak-area flags, topic practice and RAG
// "Practise exam questions" buttons find the right questions.

const RAG_TOPIC_ALIASES: Record<string, string[]> = {
  // Biology Paper 1
  'biology::cell structure': ['cell biology'],
  'biology::cell division': ['cell biology'],
  'biology::transport in cells': ['cell biology'],
  'biology::principles of organisation and animal systems': ['organisation'],
  'biology::plant organisation': ['organisation'],
  // History Paper 1
  'history::medieval medicine, 1200–1500': ['medicine through time'],
  'history::renaissance medicine, 1500–1700': ['medicine through time'],
  'history::industrial medicine, 1700–1900': ['medicine through time'],
  'history::modern medicine, 1900–present': ['medicine through time'],
  'history::the western front in wwi': ['medicine through time'],
  'history::exam questions: medicine': ['medicine through time'],
  // History Paper 2
  'history::origins of the cold war, 1941–1956': ['cold war'],
  'history::key crises of the cold war (1958–1991)': ['cold war'],
  'history::exam questions: cold war': ['cold war'],
  'history::henry viii and wolsey, 1509–1529': ['henry viii and his ministers'],
  'history::henry viii and cromwell, 1529–1540': ['henry viii and his ministers'],
  'history::the reformation, 1534–1540': ['henry viii and his ministers'],
  'history::exam questions: henry viii': ['henry viii and his ministers'],
  // History Paper 3
  'history::weimar republic, 1918–1928': ['weimar and nazi germany'],
  'history::rise of the nazis, 1919–1933': ['weimar and nazi germany'],
  'history::nazi control and dictatorship, 1933–1939': ['weimar and nazi germany'],
  'history::life in nazi germany, 1933–1939': ['weimar and nazi germany'],
  'history::exam questions: weimar and nazi germany': ['weimar and nazi germany'],
};

/** True when a question or knowledge organiser topic belongs to a RAG topic. */
export function questionInRagTopic(subjectId: string, ragTopicTitle: string, questionTopic: string): boolean {
  const rag = ragTopicTitle.trim().toLowerCase();
  const topic = questionTopic.trim().toLowerCase();
  if (rag === topic) return true;
  return (RAG_TOPIC_ALIASES[`${subjectId}::${rag}`] || []).includes(topic);
}
