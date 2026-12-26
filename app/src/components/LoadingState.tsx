import { SkeletonCard } from "./ui/Skeleton";

/** Loading placeholder: a polite status message plus skeleton cards in the shape of the content. */
export function LoadingState({ label = "Loading the research catalogue…", cards = 3 }: { label?: string; cards?: number }) {
  return (
    <div className="ap-loading">
      <p role="status" aria-live="polite" className="ap-loading__label">
        {label}
      </p>
      <div className="ap-card-grid">
        {Array.from({ length: cards }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}
