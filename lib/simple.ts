import type { ScoreItem } from "./types";

/** Super simple mode: each measure becomes an everyday question with a short answer. */
const QUESTIONS: Record<string, string> = {
  growth: "Is it selling more than last year?",
  margin: "Does it make money?",
  pe: "Is the share price high for what it earns?",
  de: "Does it owe a lot of money?",
  current: "Can it pay its bills this year?",
  roe: "Does it make good use of investors' money?",
};

const ANSWERS: Record<string, string> = {
  "Growing fast": "Yes, a lot more",
  "Growing steadily": "Yes, a little more",
  Flat: "About the same",
  Shrinking: "No, it is selling less",
  "Very profitable": "Yes, a lot",
  Profitable: "Yes",
  "Thin profit": "Only just",
  "Losing money": "No, it is losing money",
  "Very high expectations": "Yes, very high",
  "High expectations": "Yes, fairly high",
  "Typical range": "About normal",
  "Low expectations": "No, it is low",
  "Lightly borrowed": "No, very little",
  "Moderate debt": "A fair amount",
  "Heavily borrowed": "Yes, a lot",
  "Owes more than it owns": "Yes, more than it owns",
  Comfortable: "Yes, easily",
  Adequate: "Yes, just about",
  Tight: "It is a squeeze",
  Efficient: "Yes",
  Reasonable: "Fairly good",
  Weak: "Not very good",
  "Not measurable": "Can't tell from the numbers",
};

export type SimpleRow = { id: string; question: string; answer: string; tone: ScoreItem["tone"]; detail: string };

export function simpleRows(items: ScoreItem[]): SimpleRow[] {
  return items.map((i) => ({
    id: i.id,
    question: QUESTIONS[i.id] ?? i.label,
    answer: ANSWERS[i.grade] ?? i.grade,
    tone: i.tone,
    detail: i.here,
  }));
}

/** One short sentence for the 0-100 score. */
export function simpleVerdict(score: number | null): string {
  if (score === null) return "There are not enough numbers to judge this company.";
  if (score >= 70) return "Overall, the company's numbers look healthy.";
  if (score >= 50) return "Overall, the company's numbers are okay, with some weak spots.";
  if (score >= 30) return "Overall, the company's numbers have several weak spots.";
  return "Overall, the company's numbers look poor.";
}
