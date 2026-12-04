// Pure round logic for the /family-flashcards game. No React, no DOM — safe to
// import from both the server page and the client component.

/** Cards per round. Matches the real interview: 20 questions, 12 to pass. */
export const ROUND_SIZE = 20;

/** The pass mark shown in the copy ("Get 12 out of 20 right to pass"). */
export const PASS_MARK = 12;

/** The halfway note shows after this many cards (once per round, going forward). */
export const HALFWAY = ROUND_SIZE / 2;

/**
 * One flashcard. Unlike the quiz's PublicQuestion, this carries the answers:
 * revealing them is the whole point of the game.
 */
export interface Flashcard {
  /** Official USCIS question number, shown as "No. 23". */
  id: number;
  question: string;
  answers: string[];
}

/**
 * Draws a fresh round of ROUND_SIZE cards, never repeating a card from the
 * previous round so "Play another round" always feels new. Partial
 * Fisher–Yates: only the first ROUND_SIZE slots get shuffled.
 */
export function drawRound(deck: Flashcard[], previous: Flashcard[]): Flashcard[] {
  const exclude = new Set(previous.map((card) => card.id));
  const pool = deck.filter((card) => !exclude.has(card.id));
  for (let i = 0; i < ROUND_SIZE; i++) {
    const pick = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[pick]] = [pool[pick], pool[i]];
  }
  return pool.slice(0, ROUND_SIZE);
}

const QUANTITY = /\b(one|two|three|five)\b/i;

/** The label above the answer list: "Answer", "Choose two from…", or "Any of these counts:". */
export function answerHint(card: Flashcard): string {
  if (card.answers.length === 1) return "Answer";
  const quantity = card.question.match(QUANTITY);
  return quantity
    ? `Choose ${quantity[1].toLowerCase()} from these answers:`
    : "Any of these counts:";
}
