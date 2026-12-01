import type { Metadata } from "next";
import { alternateGothic } from "@/app/fonts";
import { loadDeck } from "@/lib/flashcards/deck";
import FlashcardsApp from "./FlashcardsApp";
import styles from "./flashcards.module.css";

// Family flashcards: read a question aloud, everyone writes an answer, reveal
// together. No grading, no lead form — the family keeps score on paper.
export const metadata: Metadata = {
  title: "Family Civics Flashcards — Welcome.US",
  description:
    "Make time to learn together. Read a civics question, talk it over with your family, and tap to reveal the answer.",
};

export default function FamilyFlashcardsPage() {
  return (
    <div className={`${styles.page} ${alternateGothic.variable}`}>
      <FlashcardsApp deck={loadDeck()} />
    </div>
  );
}
