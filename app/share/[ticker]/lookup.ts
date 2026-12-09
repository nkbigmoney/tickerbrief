import "server-only";
import { cache } from "react";
import { publicLookup } from "@/lib/guard";

/** One lookup per request, shared by the page and its metadata. */
export const sharedBrief = cache((ticker: string) => publicLookup(ticker));
