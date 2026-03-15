"use client";

type AlertBannerProps = {
  confusion: number;
  distracted: number;
};

export default function AlertBanner({ confusion, distracted }: AlertBannerProps) {
  const showConfusionAlert = confusion > 40;
  const showDistractedAlert = distracted > 30;

  if (!showConfusionAlert && !showDistractedAlert) {
    return null;
  }

  return (
    <div className="app-card grid gap-3 p-4 sm:p-5">
      {showConfusionAlert ? (
        <div className="rounded-xl border border-[color:var(--warning)]/35 bg-[color:var(--warning)]/10 px-4 py-3 text-sm">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[color:var(--warning)]">
            Alert: High Confusion
          </p>
          <p className="mt-1 text-[var(--foreground)]">
            Confusion exceeded 40%. Consider revisiting key concepts.
          </p>
        </div>
      ) : null}
      {showDistractedAlert ? (
        <div className="rounded-xl border border-[color:var(--danger)]/35 bg-[color:var(--danger)]/10 px-4 py-3 text-sm">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[color:var(--danger)]">
            Alert: High Distraction
          </p>
          <p className="mt-1 text-[var(--foreground)]">
            Distracted behavior exceeded 30%. Shift to an interactive activity.
          </p>
        </div>
      ) : null}
    </div>
  );
}
