"use client";

import { useEffect, useState } from "react";
import { brandLink, displayType, kickerStyle, sectionShell } from "./theme-style";

export function QuizGame({
  kicker,
  title,
  intro,
  questions,
}: {
  kicker: string;
  title: string;
  intro: string;
  questions: { prompt: string; choices: string[]; answer: number; explain: string }[];
}) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const question = questions[index];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (done || picked !== null || !question) return;
      const choice = Number(event.key) - 1;
      if (choice < 0 || choice >= question.choices.length) return;
      setPicked(choice);
      if (choice === question.answer) setScore((value) => value + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, picked, question]);

  const choose = (choice: number) => {
    if (picked !== null || !question) return;
    setPicked(choice);
    if (choice === question.answer) setScore((value) => value + 1);
  };

  const next = () => {
    if (index + 1 >= questions.length) {
      setDone(true);
      return;
    }
    setIndex((value) => value + 1);
    setPicked(null);
  };

  const reset = () => {
    setIndex(0);
    setPicked(null);
    setScore(0);
    setDone(false);
  };

  return (
    <section id="play" style={sectionShell}>
      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        <p style={kickerStyle}>{kicker}</p>
        <h2 style={{ ...displayType, fontSize: "clamp(2.4rem, 5vw, 4.2rem)", margin: "0.7rem 0 0.6rem" }}>{title}</h2>
        <p style={{ color: "var(--ov-muted-fg)", maxWidth: 520 }}>{intro}</p>
        <div style={{ display: "flex", gap: 8, margin: "1.2rem 0 1rem" }} aria-hidden>
          {questions.map((item, pip) => (
            <span key={item.prompt} style={{ height: 4, flex: 1, borderRadius: 99, background: pip <= index && !done ? "var(--ov-brand)" : "var(--ov-border)" }} />
          ))}
        </div>
        {done ? (
          <div style={{ background: "var(--ov-card)", border: "1px solid var(--ov-border)", borderRadius: 28, padding: "1.6rem" }}>
            <p style={kickerStyle}>Score</p>
            <p style={{ ...displayType, fontSize: "4.5rem", marginTop: "0.4rem" }}>{score}/{questions.length}</p>
            <p>{score === questions.length ? "Clean run. Teach it back to someone." : "The explanations are the point. Run it once more."}</p>
            <button type="button" onClick={reset} style={brandLink}>Play again</button>
          </div>
        ) : question ? (
          <div key={question.prompt} className="ov-quiz" style={{ background: "var(--ov-card)", border: "1px solid var(--ov-border)", borderRadius: 28, padding: "1.4rem" }}>
            <h3 style={{ ...displayType, fontSize: "2rem" }}>{question.prompt}</h3>
            <div style={{ display: "grid", gap: 8, marginTop: "1rem" }}>
              {question.choices.map((choice, choiceIndex) => {
                const selected = picked === choiceIndex;
                const correct = picked !== null && choiceIndex === question.answer;
                const wrong = selected && choiceIndex !== question.answer;
                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => choose(choiceIndex)}
                    className={wrong ? "ov-shake" : undefined}
                    style={{
                      textAlign: "left",
                      font: "inherit",
                      padding: "0.9rem 1rem",
                      borderRadius: 16,
                      cursor: picked === null ? "pointer" : "default",
                      border: `1px solid ${correct ? "var(--ov-brand)" : "var(--ov-border)"}`,
                      background: correct ? "color-mix(in srgb, var(--ov-brand) 18%, var(--ov-card))" : "transparent",
                      color: "inherit",
                    }}
                  >
                    <span style={{ color: "var(--ov-muted-fg)", marginRight: 8 }}>{choiceIndex + 1}</span>
                    {choice}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <div style={{ marginTop: "1rem" }}>
                <p>{question.explain}</p>
                <button type="button" onClick={next} style={brandLink}>
                  {index + 1 === questions.length ? "See score" : "Next"}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
      <style>{`
        .ov-quiz { animation: ov-quiz-in 0.45s cubic-bezier(.16,1,.3,1); }
        @keyframes ov-quiz-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        .ov-shake { animation: ov-shake 0.35s linear; }
        @keyframes ov-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
        @media (prefers-reduced-motion: reduce) {
          .ov-quiz, .ov-shake { animation: none; }
        }
      `}</style>
    </section>
  );
}
