import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { Quiz } from "@/components/Quiz";
import { QUIZ_LENGTH } from "@/lib/quiz";

export const metadata: Metadata = {
  title: "Quiz",
  description: "Test yourself on reading company numbers: real annual-report figures, the vocabulary, and a few small sums.",
};

// A fresh set of questions for every visit.
export const dynamic = "force-dynamic";

export default function QuizPage() {
  const seed = Math.floor(Math.random() * 2 ** 31);
  return (
    <>
      <header className="co-head">
        <span className="kicker">Quiz</span>
        <h1>Can you read the numbers?</h1>
        <p className="source">
          {QUIZ_LENGTH} quick questions: some from real annual reports, some on the vocabulary, some small sums. Nothing is
          saved or sent anywhere. Stuck on a word? It is in the <Link href="/glossary">glossary</Link>.
        </p>
      </header>
      <Quiz seed={seed} />
      <Disclaimer />
    </>
  );
}
