"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import WusLogo from "@/public/wus-logo.svg";
import { track } from "@/lib/analytics";
import {
  PASS_MARK,
  ROUND_SIZE,
  answerHint,
  drawRound,
  type Flashcard,
} from "@/lib/flashcards/round";
import styles from "./flashcards.module.css";

type Phase = "welcome" | "playing" | "results";
type Score = "high" | "low";

const cx = (...names: (string | false)[]) => names.filter(Boolean).join(" ");

/** What the screen-reader live region says when a card is shown or flipped. */
function cardAnnouncement(card: Flashcard, position: number, revealed: boolean) {
  return revealed
    ? `Answer. ${card.answers.join(". ")}`
    : `Question ${position + 1} of ${ROUND_SIZE}. ${card.question}`;
}

export default function FlashcardsApp({ deck }: { deck: Flashcard[] }) {
  const [phase, setPhase] = useState<Phase>("welcome");
  const [round, setRound] = useState<Flashcard[]>([]);
  const [roundNumber, setRoundNumber] = useState(0);
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState<Score | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [shareStatus, setShareStatus] = useState("");
  const [shareFallback, setShareFallback] = useState<string | null>(null);

  // Read by the async share flow to drop results that land after a new round.
  const liveRound = useRef(0);
  const cardRef = useRef<HTMLButtonElement>(null);
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null);
  const helpRef = useRef<HTMLDialogElement>(null);
  const helpHeadingRef = useRef<HTMLHeadingElement>(null);
  const shareLinkRef = useRef<HTMLInputElement>(null);

  const card = round[position];

  function startRound({ shuffled = false } = {}) {
    const next = drawRound(deck, round);
    const number = roundNumber + 1;
    liveRound.current = number;
    setRound(next);
    setRoundNumber(number);
    setPosition(0);
    setRevealed(false);
    setScore(null);
    setShareStatus("");
    setShareFallback(null);
    setPhase("playing");
    setAnnouncement(
      shuffled ? `Cards shuffled. ${next[0].question}` : cardAnnouncement(next[0], 0, false),
    );
    track("flashcards_start", { round_number: number });
  }

  function flip() {
    setRevealed(!revealed);
    setAnnouncement(cardAnnouncement(card, position, !revealed));
  }

  function move(delta: number) {
    const next = position + delta;
    if (next === ROUND_SIZE) {
      setAnnouncement("");
      setPhase("results");
      track("flashcards_round_complete", { round_number: roundNumber });
    } else if (next >= 0) {
      setPosition(next);
      setRevealed(false);
      setAnnouncement(cardAnnouncement(round[next], next, false));
    }
  }

  function chooseScore(choice: Score) {
    if (choice === score) return;
    setScore(choice);
    track("flashcards_self_score", {
      round_number: roundNumber,
      result: choice === "high" ? "passed" : "failed",
    });
  }

  async function shareGame() {
    const thisRound = liveRound.current;
    // Path only: never forward the sharer's own UTM tags to the next family.
    const url = new URL(window.location.pathname, window.location.origin).href;
    setShareFallback(null);
    setShareStatus("");

    if (navigator.share) {
      try {
        await navigator.share({ title: document.title, url });
        track("flashcards_share", { share_method: "native" });
        return;
      } catch (error) {
        if ((error as Error).name === "AbortError") return;
      }
    }
    if (liveRound.current !== thisRound) return;

    try {
      await navigator.clipboard.writeText(url);
      if (liveRound.current !== thisRound) return;
      setShareStatus("Game link copied.");
      track("flashcards_share", { share_method: "clipboard" });
    } catch {
      if (liveRound.current !== thisRound) return;
      setShareFallback(url);
      track("flashcards_share", { share_method: "manual" });
    }
  }

  function openHelp() {
    helpRef.current?.showModal();
    helpHeadingRef.current?.focus();
  }

  // Focus follows the phase: the card when a round is dealt, the heading on results.
  useEffect(() => {
    if (phase === "playing") cardRef.current?.focus();
    if (phase === "results") resultsHeadingRef.current?.focus();
  }, [phase, roundNumber]);

  useEffect(() => {
    if (!shareFallback) return;
    shareLinkRef.current?.focus();
    shareLinkRef.current?.select();
  }, [shareFallback]);

  // Arrow keys step through the round (only while a round is on screen).
  useEffect(() => {
    if (phase !== "playing") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        move(1);
      } else if (event.key === "ArrowLeft" && position > 0) {
        event.preventDefault();
        move(-1);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  const cardAction = revealed ? "Show previous question" : "Reveal answers";

  return (
    <main className={styles.main}>
      <section className={styles.practice} aria-label="Civics flashcards">
        {phase === "welcome" && (
          <section className={cx(styles.panel, styles.welcome)} aria-labelledby="welcome-heading">
            <Image src={WusLogo} alt="Welcome.US" className={styles.logo} loading="eager" />
            <div className={styles.welcomeContent}>
              <p className={styles.eyebrow}>Family citizenship game</p>
              <h1 id="welcome-heading" className={styles.welcomeTitle}>
                Who in your family could pass the citizenship test?
              </h1>
              <p className={styles.welcomeCopy}>
                Grab a pen and paper. Everyone writes an answer. Then reveal it together. Get{" "}
                {PASS_MARK} out of {ROUND_SIZE} right to pass.
              </p>
            </div>
            <div className={styles.welcomeActions}>
              <button type="button" className={styles.primary} onClick={() => startRound()}>
                Play a round <span aria-hidden="true">→</span>
              </button>
              <button type="button" aria-haspopup="dialog" onClick={openHelp}>
                How to play
              </button>
            </div>
          </section>
        )}

        <dialog ref={helpRef} className={styles.help} aria-labelledby="help-heading">
          <h1 id="help-heading" ref={helpHeadingRef} tabIndex={-1} className={styles.helpTitle}>
            How to play
          </h1>
          <ol>
            <li>Grab a pen and paper.</li>
            <li>Read the question out loud.</li>
            <li>Everyone writes an answer. No peeking.</li>
            <li>Reveal the answer. One point for each right answer.</li>
            <li>
              After {ROUND_SIZE} questions, {PASS_MARK} or more passes.
            </li>
          </ol>
          <h2 className={styles.eyebrow}>Pick your style</h2>
          <ul>
            <li>
              <strong>All together:</strong> add up one family score.
            </li>
            <li>
              <strong>Head to head:</strong> highest score wins.
            </li>
            <li>
              <strong>Teams:</strong> split up and compare.
            </li>
          </ul>
          <form method="dialog">
            <button type="submit">Back to game</button>
          </form>
        </dialog>

        {phase === "playing" && card && (
          <>
            <div className={styles.cardMeta}>
              <span>
                Question {position + 1} of {ROUND_SIZE}
              </span>
              <button
                type="button"
                className={styles.textButton}
                onClick={() => startRound({ shuffled: true })}
              >
                Shuffle cards
              </button>
            </div>
            <div
              className={styles.progress}
              role="progressbar"
              aria-label="Question in round"
              aria-valuemin={1}
              aria-valuemax={ROUND_SIZE}
              aria-valuenow={position + 1}
            >
              <div style={{ width: `${((position + 1) / ROUND_SIZE) * 100}%` }} />
            </div>

            <button
              ref={cardRef}
              type="button"
              className={cx(styles.panel, styles.card, revealed && styles.revealed)}
              aria-label={`${card.question} ${cardAction}`}
              aria-expanded={revealed}
              onClick={flip}
            >
              <span className={styles.cardTop}>
                <span>{revealed ? "Answer" : "Question from the U.S. Citizenship Exam"}</span>
                <span>No. {card.id}</span>
              </span>
              <span className={styles.question}>{card.question}</span>
              {revealed && (
                <span className={styles.answerPanel}>
                  <span className={styles.answerHint}>{answerHint(card)}</span>
                  <span
                    className={cx(styles.answers, card.answers.length > 8 && styles.long)}
                    role="list"
                  >
                    {card.answers.map((answer) => (
                      <span key={answer} className={styles.answer} role="listitem">
                        {answer}
                      </span>
                    ))}
                  </span>
                </span>
              )}
              <span className={styles.cardBottom}>
                <span className={styles.flipLabel}>
                  {cardAction} <span aria-hidden="true">↗</span>
                </span>
                <span className={styles.cardPrompt}>
                  {revealed ? "Who got it? Give yourself a point." : "Write your answer. No peeking."}
                </span>
              </span>
            </button>

            <nav className={styles.controls} aria-label="Flashcard navigation">
              <button type="button" disabled={position === 0} onClick={() => move(-1)}>
                <span aria-hidden="true">←</span> Previous
              </button>
              <span className={styles.hint}>Read it out loud. Everyone gets a guess.</span>
              <button type="button" className={styles.next} onClick={() => move(1)}>
                {position === ROUND_SIZE - 1 ? "See your results" : "Next question"}{" "}
                <span aria-hidden="true">→</span>
              </button>
            </nav>
            <p className={styles.note}>The app doesn’t keep score. You do.</p>
          </>
        )}

        {phase === "results" && (
          <section className={cx(styles.panel, styles.results)} aria-labelledby="results-heading">
            <div>
              <h1 id="results-heading" ref={resultsHeadingRef} tabIndex={-1}>
                That’s {ROUND_SIZE} questions!
              </h1>
              <p id="score-question" className={styles.resultsQuestion}>
                How many did you get right?
              </p>
            </div>
            <div className={styles.buttonRow} role="group" aria-labelledby="score-question">
              <button type="button" aria-pressed={score === "high"} onClick={() => chooseScore("high")}>
                {PASS_MARK} or more
              </button>
              <button type="button" aria-pressed={score === "low"} onClick={() => chooseScore("low")}>
                {PASS_MARK - 1} or fewer
              </button>
            </div>
            <div
              className={cx(styles.ribbons, !score && styles.collapsed)}
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              {score === "high" && (
                <div>
                  <h2 className={styles.ribbon}>Star Spangled Smarty</h2>
                  <p>{PASS_MARK} or more right. You’d pass.</p>
                </div>
              )}
              {score === "low" && (
                <div>
                  <h2 className={cx(styles.ribbon, styles.ribbonLow)}>Rising star</h2>
                  <p>{PASS_MARK - 1} or fewer right. Play another round and beat it.</p>
                </div>
              )}
              {score && (
                <p className={styles.reflection}>
                  You learned a little. You connected a lot. Which answer surprised you most?
                </p>
              )}
            </div>
            <div className={styles.buttonRow}>
              <button type="button" className={styles.solid} onClick={() => startRound()}>
                Play another round
              </button>
              <button type="button" onClick={shareGame}>
                Share the game
              </button>
            </div>
            <p className={cx(styles.shareStatus, !shareStatus && styles.collapsed)} role="status">
              {shareStatus}
            </p>
            {shareFallback && (
              <div className={styles.shareFallback}>
                <label htmlFor="share-link">Copy the game link</label>
                <input
                  ref={shareLinkRef}
                  id="share-link"
                  type="url"
                  readOnly
                  value={shareFallback}
                />
              </div>
            )}
          </section>
        )}

        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
      </section>
    </main>
  );
}
