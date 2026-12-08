import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Disclaimer } from "@/components/Disclaimer";
import { Portfolio } from "@/components/Portfolio";
import { parseTicker } from "@/lib/validate";

export const metadata: Metadata = { title: "Portfolio" };

type Props = { searchParams: Promise<{ add?: string | string[] }> };

export default async function PortfolioPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/signin");

  const add = (await searchParams).add;
  const initialTicker = parseTicker(Array.isArray(add) ? add[0] : add) ?? "";

  return (
    <>
      <header className="co-head">
        <span className="kicker">
          <Link href="/dashboard">Dashboard</Link> / Portfolio
        </span>
        <h1>Your portfolio</h1>
        <p className="source">
          Enter what you own to see what it is worth, how strong each holding looks, and what stands out across the whole
          lot.
        </p>
      </header>
      <Portfolio initialTicker={initialTicker} />
      <Disclaimer />
    </>
  );
}
