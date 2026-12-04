// Analytics event tracking for the civics quiz and the family flashcards.
//
// Thin, typed wrapper over @next/third-parties' sendGTMEvent. Each call pushes a
// named event plus its params onto the GTM dataLayer; GTM forwards them to GA4
// (see docs/analytics.md for the GTM tag + GA4 custom-dimension setup). When GTM
// is not configured (no NEXT_PUBLIC_GTM_ID) the push is a harmless no-op, so
// call sites never need to guard on it.

import { sendGTMEvent } from "@next/third-parties/google";
import type { QuizVariant } from "@/lib/quiz/variants";

type QuizResult = "passed" | "failed";
type AnswerResult = "correct" | "incorrect";
/** Which message the lead form carried — not to be confused with quiz_variant. */
type LeadVariant = "pass" | "fail" | "giveup";
type InterstitialKind = "welcome" | "quote";

// The single source of truth for every event we emit and the params it carries.
// Keeping the shapes here (rather than inline at call sites) means GA4's expected
// payloads live in one place — mirror any change here in docs/analytics.md.
type QuizEvents = {
  /** Quiz session begins (Start modal confirmed). */
  quiz_start: { quiz_variant: QuizVariant; lead_capture: boolean };
  /** One graded answer. High volume — drives per-question drop-off analysis. */
  question_answered: {
    question_number: number;
    result: AnswerResult;
    correct_count: number;
  };
  /** Quiz reaches a terminal pass/fail state. */
  quiz_complete: {
    quiz_variant: QuizVariant;
    result: QuizResult;
    score: number;
    questions_answered: number;
  };
  /** User bails out mid-quiz via "Give Up". */
  quiz_give_up: { question_number: number; correct_count: number };
  /** A between-questions message is shown. */
  interstitial_view: {
    message_id: string;
    kind: InterstitialKind;
    /** The question waiting on the other side of the break. */
    question_number: number;
  };
  /** User leaves the break to resume the quiz. */
  interstitial_skip: {
    message_id: string;
    kind: InterstitialKind;
    question_number: number;
    /** How long the break stayed on screen — reads as dwell time on the copy. */
    seconds_visible: number;
  };
  /** The lead-capture / success modal is shown. */
  lead_form_view: { quiz_variant: QuizVariant; variant: LeadVariant };
  /** Lead submitted successfully — the primary conversion (GA4 recommended name). */
  generate_lead: {
    quiz_variant: QuizVariant;
    variant: LeadVariant;
    marketing_consent: boolean;
    has_zip: boolean;
  };
  /** Lead submission failed server-side — otherwise invisible lead loss. */
  lead_submit_error: { quiz_variant: QuizVariant; variant: LeadVariant };
  /** Answer grading threw (server unreachable) — a reliability signal. */
  grade_error: { question_number: number };

  // ── /family-flashcards ────────────────────────────────────────────────
  // Arrivals ("clicks to the app") are GA4's own page_view on this path; these
  // events measure what happens after the click.
  /** A round of cards is dealt: "Play a round", "Play another round", or "Shuffle cards". */
  flashcards_start: { round_number: number };
  /** The family reached the end of a round (results screen shown). */
  flashcards_round_complete: { round_number: number };
  /** Self-reported score on the results screen. Reuses `result` (passed = 12+). */
  flashcards_self_score: { round_number: number; result: QuizResult };
  /** "Share the game" — native share sheet, link copied, or manual copy box shown. */
  flashcards_share: { share_method: "native" | "clipboard" | "manual" };
  /** The halfway note (after question 10) is shown. */
  flashcards_halfway_view: { round_number: number };
  /** A results-screen CTA is clicked. `citizen_guide` is the game's conversion. */
  flashcards_cta_click: { cta: "citizen_guide" | "oath_ceremony"; round_number: number };
};

export function track<E extends keyof QuizEvents>(
  event: E,
  params: QuizEvents[E],
): void {
  // sendGTMEvent pushes { event, ...params } onto window.dataLayer. It is safe to
  // call during SSR (no-op) and when GTM is disabled.
  sendGTMEvent({ event, ...params });
}
