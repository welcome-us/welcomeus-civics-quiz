import questions from "@/data/questions.json";
import type { Question } from "@/lib/quiz/types";
import { ROUND_SIZE, type Flashcard } from "./round";

/**
 * Server-only: builds the flashcard deck from the same bank the quiz grades
 * against, so a bank update (e.g. a new Speaker of the House) reaches both.
 *
 * State-specific questions (your senators, your representative) are left out —
 * one printed answer can't be right for every family. Time-sensitive ones
 * (`dynamic`) stay in, with whatever the bank currently says.
 *
 * Note this ships `acceptableAnswers` to the browser for /family-flashcards,
 * unlike the quiz routes. That is intended: revealing answers is the game, and
 * they are the public USCIS answers anyway.
 */
export function loadDeck(): Flashcard[] {
  const deck = (questions as Question[])
    .filter((q) => !q.stateSpecific)
    .map((q) => ({
      id: Number(q.id.replace(/^q-/, "")),
      question: q.question,
      answers: q.acceptableAnswers,
    }));

  // drawRound avoids repeating the previous round, so it needs two rounds' worth.
  if (deck.length < ROUND_SIZE * 2) {
    throw new Error(`Flashcard deck has ${deck.length} cards; needs at least ${ROUND_SIZE * 2}.`);
  }
  return deck;
}
