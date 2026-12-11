import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { Glossary } from "@/components/Glossary";
import { glossary } from "@/lib/glossary";

export const metadata: Metadata = {
  title: "Glossary",
  description: "Every money term TickerBrief uses, explained in plain English, with links to read more.",
};

export default function GlossaryPage() {
  const entries = glossary();
  return (
    <>
      <header className="co-head">
        <span className="kicker">Glossary</span>
        <h1>The words, in plain English</h1>
        <p className="source">
          Every term TickerBrief uses, what it means, and where to read more. {entries.length} terms. Think you know them?{" "}
          <Link href="/quiz">Take the quiz</Link>.
        </p>
      </header>
      <Glossary entries={entries} />
      <Disclaimer />
    </>
  );
}
