import { BriefSkeleton } from "@/components/Skeleton";

export default function Loading() {
  return <BriefSkeleton label="Loading the shared brief…" cards={3} />;
}
