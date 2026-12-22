export interface AiSuggestion {
  id: string;
  text: string;
  isHallucination: boolean;
  tell: string;
}

/** Local data pool for the World 3+ Hallucinating AI assistant (every hallucination has a visible tell). */
export const HALLUCINATING_AI_SUGGESTIONS: readonly AiSuggestion[] = [
  { id: 'ai-1', text: 'Use AbortController with a 5s timeout to prevent hung fetches.', isHallucination: false, tell: 'Real Web API & safe pattern.' },
  { id: 'ai-2', text: 'Fix CORS permanently by calling fetch.unlockCorsNow(true) inside index.html.', isHallucination: true, tell: 'Fake method "unlockCorsNow"!' },
  { id: 'ai-3', text: 'Add a composite index on (user_id, created_at) to speed up recent feed queries.', isHallucination: false, tell: 'Classic Postgres indexing win.' },
  { id: 'ai-4', text: 'Install npm package "zero-bugs-quantum@99.0" to auto-patch off-by-one loops.', isHallucination: true, tell: 'Suspicious version 99.0!' },
  { id: 'ai-5', text: 'Store cached demo JSON in localStorage wrapped in try/catch for offline resilience.', isHallucination: false, tell: 'Grounded offline best practice.' },
  { id: 'ai-6', text: 'Use Array.prototype.sortFastMagic() in ES2025 to sort in O(1) time.', isHallucination: true, tell: 'Comparison sort cannot be O(1)!' },
  { id: 'ai-7', text: 'Guard nested object reads with optional chaining (?.) and nullish coalescing (??).', isHallucination: false, tell: 'Valid JS syntax.' },
  { id: 'ai-8', text: 'Fix async race conditions by setting browser CPU clock backward 10ms.', isHallucination: true, tell: 'Nonsensical clock manipulation!' },
  { id: 'ai-9', text: 'Raise dropout slightly and monitor validation loss to curb overfitting.', isHallucination: false, tell: 'Standard ML regularization.' },
  { id: 'ai-10', text: 'Increase epochs to 100000 with dropout 0% for guaranteed 100% unseen accuracy.', isHallucination: true, tell: 'Guaranteed massive overfit!' },
  { id: 'ai-11', text: 'Escape user input with parameterized SQL placeholders instead of string concat.', isHallucination: false, tell: 'Prevents SQL injection.' },
  { id: 'ai-12', text: 'Put your secret API key in a CSS comment so hackers cannot read it.', isHallucination: true, tell: 'Client assets are always public!' },
];
