"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildQuiz, type Question } from "@/lib/quiz";

const KIND: Record<Question["kind"], string> = {
  company: "From real annual reports",
  term: "Vocabulary",
  sum: "Work it out",
  idea: "The idea behind it",
};

const LETTERS = ["A", "B", "C", "D"];

function Tick() {
  return <svg className="quiz-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
}
function Cross() {
  return <svg className="quiz-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>;
}

function verdict(right: number, total: number): string {
  if (right === total) return "A clean sheet. An annual report should hold no surprises for you.";
  if (right >= total * 0.75) return "Strong. The ones that got away are below, with the reasoning.";
  if (right >= total * 0.5) return "A solid start. The ones that got away are below, with the reasoning.";
  return "Everyone starts somewhere. The reasoning for each one is below, and the questions change every round.";
}

/**
 * A short quiz on reading company numbers. Everything runs in the browser: answers are never sent or saved.
 * The first round comes from the seed the page was served with, so it reads the same before and after loading.
 */
export function Quiz({ seed }: { seed: number }) {
  const [round, setRound] = useState(seed);
  const questions = useMemo(() => buildQuiz(round), [round]);
  const [at, setAt] = useState(0);
  /** The option picked for each question so far, in order. */
  const [picks, setPicks] = useState<number[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);

  const done = at >= questions.length;
  const q = done ? null : questions[at];
  const picked = picks[at] ?? null;
  const right = picks.filter((p, i) => questions[i] && p === questions[i].answer).length;

  // Keyboard and screen-reader users follow along: to the new question, then to the button that moves on.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [at, round]);
  useEffect(() => {
    if (picked !== null) next.current?.focus();
  }, [picked]);

  function choose(i: number) {
    if (picked !== null || !q) return;
    moved.current = true;
    setPicks((p) => [...p.slice(0, at), i]);
  }
  function again() {
    moved.current = true;
    setPicks([]);
    setAt(0);
    setRound(Math.floor(Math.random() * 2 ** 31));
  }

  if (!questions.length) return <p className="watch-empty">The quiz could not be put together just now. Try again in a moment.</p>;

  if (done || !q) {
    return (
      <div className="quiz">
        <div className="quiz-card quiz-done">
          <span className="kicker">Your score</span>
          <h2 className="quiz-score" ref={heading} tabIndex={-1}>
            {right}<small> out of {questions.length}</small>
          </h2>
          <p className="quiz-verdict">{verdict(right, questions.length)}</p>
          <div className="co-actions">
            <button className="btn" type="button" onClick={again}>Play another round</button>
            <Link className="btn ghost" href="/glossary">Open the glossary</Link>
          </div>
        </div>
        <ol className="quiz-review">
          {questions.map((item, i) => {
            const ok = picks[i] === item.answer;
            return (
              <li key={item.id} className={ok ? "ok" : "no"}>
                <span className="quiz-mark">{ok ? <Tick /> : <Cross />}<span className="sr">{ok ? "Right" : "Missed"}</span></span>
                <div>
                  <p className="quiz-review-q">{item.prompt}</p>
                  <p className="quiz-review-a">
                    <b>{item.options[item.answer]}</b>
                    {ok ? null : <span> · you chose {item.options[picks[i]] ?? "nothing"}</span>}
                  </p>
                  {ok ? null : <p className="quiz-review-why">{item.why}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  const correct = picked === q.answer;
  const last = at === questions.length - 1;
  return (
    <div className="quiz">
      <div className="quiz-top">
        <span>Question {at + 1} of {questions.length}</span>
        <span>{picks.length ? `${right} right so far` : "No score yet"}</span>
      </div>
      <div className="quiz-bar" aria-hidden="true">
        {questions.map((item, i) => (
          <i key={item.id} className={i < picks.length ? "on" : i === at ? "now" : undefined} />
        ))}
      </div>

      <div className="quiz-card">
        <span className="grade info">{KIND[q.kind]}</span>
        <h2 id="quiz-q" ref={heading} tabIndex={-1}>{q.prompt}</h2>
        <div className="quiz-opts" role="group" aria-labelledby="quiz-q">
          {q.options.map((o, i) => {
            const state = picked === null ? "" : i === q.answer ? " right" : i === picked ? " wrong" : " dim";
            return (
              <button key={o} type="button" className={`quiz-opt${state}`} onClick={() => choose(i)} aria-disabled={picked !== null} aria-pressed={picked === i}>
                <span className="quiz-key" aria-hidden="true">{LETTERS[i]}</span>
                <span className="quiz-text">{o}</span>
                {picked !== null && i === q.answer ? <span className="quiz-tag"><Tick />Right answer</span> : null}
                {picked !== null && i === picked && i !== q.answer ? <span className="quiz-tag"><Cross />Your answer</span> : null}
              </button>
            );
          })}
        </div>

        <div className="quiz-why" aria-live="polite">
          {picked !== null ? (
            <>
              <b>{correct ? "Right." : `Not quite. It is ${q.options[q.answer]}.`}</b>
              <p>{q.why}</p>
              {q.link ? <Link href={q.link.href}>{q.link.label}</Link> : null}
            </>
          ) : null}
        </div>

        {picked !== null ? (
          <div className="quiz-next">
            <button ref={next} className="btn" type="button" onClick={() => setAt(at + 1)}>
              {last ? "See your score" : "Next question"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
