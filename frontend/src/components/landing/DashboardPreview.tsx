import { cn } from "./cn";
import type { DashboardContent } from "./content";
import { LandingIcon, type LandingIconName } from "./LandingIcon";

const NAV_ICONS: LandingIconName[] = [
  "dashboard",
  "building",
  "users",
  "calendar",
  "transactions",
  "settings",
];

type Props = {
  content: DashboardContent;
  className?: string;
};

export function DashboardPreview({ content, className }: Props) {
  const bars = [38, 56, 44, 72, 62, 86];
  const bars2 = [24, 40, 32, 48, 54, 68];

  return (
    <div
      data-testid="dashboard-preview"
      className={cn(
        "rounded-2xl border border-white/90 bg-white/96 p-2 shadow-[0_28px_60px_-20px_rgba(20,43,82,0.35)] ring-1 ring-brand/5 backdrop-blur sm:p-2.5",
        className,
      )}
    >
      <div className="overflow-hidden rounded-xl border border-line bg-surface-card">
        <div className="flex items-center justify-between gap-3 border-b border-brand/10 bg-brand px-3 py-2 text-white">
          <div className="flex items-center gap-2">
            <span className="grid h-5 w-5 place-items-center rounded-md bg-white/10 text-[0.5rem] font-bold text-accent-light">
              IO
            </span>
            <div className="min-w-0">
              <p className="truncate text-[0.62rem] font-semibold leading-tight">
                {content.brand}
              </p>
              <p className="truncate text-[0.45rem] text-white/65">
                {content.brandSub}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[0.45rem] font-medium text-white/85">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-light" />
            {content.role ?? ""}
          </span>
        </div>

        <div className="flex">
          <aside className="hidden w-[108px] shrink-0 border-e border-line bg-[#f3f3ef] p-2.5 sm:block">
            <nav aria-label={content.brandSub}>
              <ul className="grid gap-1">
                {content.nav.slice(0, 6).map((item, index) => {
                  const active = index === 0;
                  return (
                    <li key={item}>
                      <span
                        className={cn(
                          "flex items-center gap-2 rounded-lg px-2 py-1.5 text-[0.58rem] font-medium leading-tight",
                          active ? "bg-brand text-white" : "text-brand/70",
                        )}
                      >
                        <LandingIcon
                          name={NAV_ICONS[index] ?? "dashboard"}
                          size={10}
                          className={
                            active ? "text-accent-light" : "text-brand/50"
                          }
                        />
                        <span className="truncate">{item}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          <div className="min-w-0 flex-1 p-2.5 sm:p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[0.78rem] font-bold text-brand sm:text-[0.95rem]">
                  {content.greeting}
                </p>
                <p className="mt-0.5 truncate text-[0.5rem] text-muted sm:text-[0.58rem]">
                  {content.subtitle}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-brand px-2 py-1 text-[0.46rem] font-semibold text-white">
                <LandingIcon name="plus" size={9} />
                {content.addProperty}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:gap-2">
              {content.stats.map((stat, index) => (
                <div
                  key={stat.label}
                  className={`motion-rise motion-delay-${Math.min(index + 1, 5)} rounded-lg border border-line bg-white p-2`}
                >
                  <p className="truncate text-[0.48rem] font-medium text-muted sm:text-[0.55rem]">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-sm font-bold leading-none text-brand sm:text-[1.15rem]">
                    {stat.value}
                  </p>
                  <p className="mt-1 truncate text-[0.44rem] font-medium text-accent-ink sm:text-[0.52rem]">
                    {stat.hint}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-2.5 grid gap-2 sm:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-lg border border-line bg-white p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[0.58rem] font-semibold text-brand sm:text-[0.65rem]">
                    {content.chartTitle}
                  </p>
                  <div className="flex items-center gap-2 text-[0.44rem] text-muted">
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                      {content.chartLegend[0]}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                      {content.chartLegend[1]}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex h-[78px] items-end gap-1.5 sm:h-[92px]">
                  {bars.map((h, i) => (
                    <div
                      key={content.chartMonths[i] ?? i}
                      className="flex flex-1 flex-col items-center gap-1"
                    >
                      <div className="flex h-full w-full items-end justify-center gap-[2px]">
                        <span
                          className="w-full max-w-[10px] rounded-t-sm bg-brand/85"
                          style={{ height: `${h}%` }}
                        />
                        <span
                          className="w-full max-w-[10px] rounded-t-sm bg-accent/70"
                          style={{ height: `${bars2[i]}%` }}
                        />
                      </div>
                      <span className="text-[0.36rem] text-muted sm:text-[0.42rem]">
                        {content.chartMonths[i]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex min-w-0 flex-col justify-between rounded-lg border border-line bg-brand p-3 text-white">
                <div>
                  <p className="text-[0.48rem] font-semibold uppercase tracking-[0.12em] text-accent-light">
                    {content.nextVisit.title}
                  </p>
                  <p className="mt-2 text-[1.2rem] font-bold leading-none sm:text-[1.5rem]">
                    {content.stats[2]?.value ?? ""}
                  </p>
                  <p className="mt-1 text-[0.5rem] text-white/70">
                    {content.stats[2]?.hint ?? ""}
                  </p>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-[0.48rem] text-white/75">
                    <span>{content.transactions[0]?.property ?? ""}</span>
                    <span className="font-semibold text-accent-light">
                      {content.transactions[0]?.amount ?? ""}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <span className="block h-full w-[72%] rounded-full bg-gradient-to-r from-accent to-accent-light" />
                  </div>
                  <div className="flex items-center justify-between text-[0.48rem] text-white/75">
                    <span>
                      {content.transactions[1]?.property ?? ""}
                    </span>
                    <span className="font-semibold text-accent-light">
                      {content.transactions[1]?.amount ?? ""}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <span className="block h-full w-[48%] rounded-full bg-gradient-to-r from-accent to-accent-light" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
