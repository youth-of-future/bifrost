/** Placeholder blocks shaped like the content that is loading, so the layout does not jump when data
 * arrives. Decorative: the surrounding LoadingState carries the status text. */
export function Skeleton({ width = "100%", height = 14, radius }: { width?: number | string; height?: number | string; radius?: number }) {
  return <span className="ap-skeleton" aria-hidden="true" style={{ width, height, borderRadius: radius }} />;
}

export function SkeletonCard() {
  return (
    <div className="ap-card ap-card--skeleton" aria-hidden="true">
      <Skeleton width="70%" height={18} />
      <Skeleton width="45%" />
      <div style={{ display: "flex", gap: 8 }}>
        <Skeleton width={72} height={22} radius={999} />
        <Skeleton width={56} height={22} radius={999} />
      </div>
      <Skeleton width="90%" />
      <Skeleton width="60%" />
    </div>
  );
}
