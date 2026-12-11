import { cn } from '@/lib/utils';
import type { DashboardContent } from '@/lib/landing/types';
import { LandingIcon, type LandingIconName } from './LandingIcon';

const NAV_ICONS: LandingIconName[] = ['dashboard', 'building', 'users', 'calendar', 'transactions', 'settings'];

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
        'group rounded-[1.5rem] border border-white/80 bg-white/90 p-2.5 shadow-[0_32px_80px_-24px_rgba(19,42,84,0.38)] ring-1 ring-[#132A54]/[0.06] backdrop-blur-sm transition duration-500 hover:-translate-y-1 hover:shadow-[0_40px_90px_-24px_rgba(19,42,84,0.42)] sm:p-3',
        className,
      )}
    >
      <div className="overflow-hidden rounded-[1rem] border border-[#D9D9D9] bg-[#FEF9E4]">
        <div className="flex items-center justify-between gap-3 border-b border-[#132A54]/10 bg-[#132A54] px-3.5 py-2.5 text-white">
          <div className="flex items-center gap-2.5">
            <span className="grid h-6 w-6 place-items-center rounded-lg bg-white/10 text-[0.52rem] font-bold text-[#D8BB7B] ring-1 ring-white/10">IO</span>
            <div className="min-w-0">
              <p className="truncate text-[0.66rem] font-semibold leading-tight tracking-[0.01em]">IMMO ONE DZ</p>
              <p className="truncate text-[0.46rem] text-white/60">{content.brandSub}</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[0.46rem] font-medium text-white/85 ring-1 ring-white/10">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C7A15A]" />
            {content.role ?? 'Admin'}
          </span>
        </div>

        <div className="flex min-h-[320px]">
          <aside className="hidden w-[118px] shrink-0 border-e border-[#D9D9D9] bg-white p-2.5 sm:block">
            <p className="px-2 pb-2 text-[0.42rem] font-bold uppercase tracking-[0.14em] text-[#777777]">Menu</p>
            <nav aria-label={content.brandSub}>
              <ul className="grid gap-1">
                {content.nav.slice(0, 6).map((item, index) => {
                  const active = index === 0;
                  return (
                    <li key={item}>
                      <span
                        className={cn(
                          'flex items-center gap-2 rounded-lg px-2.5 py-2 text-[0.58rem] font-medium leading-tight transition-colors duration-200',
                          active
                            ? 'bg-[#132A54] text-white shadow-sm'
                            : 'text-[#252525]/72 hover:bg-[#F6F6F6] hover:text-[#252525]',
                        )}
                      >
                        <LandingIcon name={NAV_ICONS[index] ?? 'dashboard'} size={10} className={active ? 'text-[#D8BB7B]' : 'text-[#777777]'} />
                        <span className="truncate">{item}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </aside>

          <div className="min-w-0 flex-1 p-3 sm:p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[0.88rem] font-bold tracking-[-0.01em] text-[#252525] sm:text-[1rem]">{content.greeting}</p>
                <p className="mt-1 truncate text-[0.52rem] text-[#777777] sm:text-[0.6rem]">{content.subtitle}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#C7A15A] px-2.5 py-1.5 text-[0.48rem] font-semibold text-white shadow-sm transition duration-200 group-hover:bg-[#b8914e]">
                <LandingIcon name="plus" size={9} />
                {content.addProperty}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {content.stats.map((stat, index) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-[#D9D9D9] bg-white p-2.5 shadow-[0_1px_2px_rgba(19,42,84,0.03)] transition duration-300 hover:-translate-y-0.5 hover:border-[#C7A15A]/35 hover:shadow-[0_10px_20px_-14px_rgba(19,42,84,0.25)]"
                  style={{ animationDelay: `${index * 80}ms` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[0.48rem] font-medium text-[#777777] sm:text-[0.56rem]">{stat.label}</p>
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#FEF9E4] text-[#C7A15A] ring-1 ring-[#D9D9D9]">
                      <LandingIcon name={NAV_ICONS[index] ?? 'dashboard'} size={9} />
                    </span>
                  </div>
                  <p className="mt-2 text-[1rem] font-bold leading-none tracking-[-0.02em] text-[#132A54] sm:text-[1.2rem]">{stat.value}</p>
                  <p className="mt-1.5 truncate text-[0.44rem] font-medium text-[#C7A15A] sm:text-[0.52rem]">{stat.hint}</p>
                </div>
              ))}
            </div>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-[1.18fr_0.82fr]">
              <div className="rounded-xl border border-[#D9D9D9] bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[0.62rem] font-semibold text-[#252525] sm:text-[0.7rem]">{content.chartTitle}</p>
                    <p className="mt-0.5 text-[0.42rem] text-[#777777]">Aperçu mensuel</p>
                  </div>
                  <div className="flex items-center gap-2.5 text-[0.44rem] text-[#777777]">
                    <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[#132A54]" />{content.chartLegend[0]}</span>
                    <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-[#C7A15A]" />{content.chartLegend[1]}</span>
                  </div>
                </div>
                <div className="mt-4 flex h-[92px] items-end gap-1.5 sm:h-[104px]">
                  {bars.map((h, i) => (
                    <div key={content.chartMonths[i] ?? i} className="group/bar flex flex-1 flex-col items-center gap-1.5">
                      <div className="flex h-full w-full items-end justify-center gap-[3px]">
                        <span className="w-full max-w-[10px] rounded-t-[4px] bg-[#132A54] transition-all duration-500 group-hover/bar:opacity-90" style={{ height: `${h}%` }} />
                        <span className="w-full max-w-[10px] rounded-t-[4px] bg-[#C7A15A]/80 transition-all duration-500 group-hover/bar:bg-[#C7A15A]" style={{ height: `${bars2[i]}%` }} />
                      </div>
                      <span className="text-[0.36rem] font-medium text-[#777777] sm:text-[0.42rem]">{content.chartMonths[i]}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex min-w-0 flex-col justify-between rounded-xl border border-[#132A54]/10 bg-[#132A54] p-3.5 text-white">
                <div>
                  <p className="text-[0.48rem] font-semibold uppercase tracking-[0.14em] text-[#D8BB7B]">{content.nextVisit.title}</p>
                  <p className="mt-3 text-[1.35rem] font-bold leading-none tracking-[-0.02em] sm:text-[1.7rem]">{content.stats[2]?.value ?? '4,2 M'}</p>
                  <p className="mt-1.5 text-[0.52rem] text-white/60">{content.stats[2]?.hint ?? 'DA'}</p>
                </div>
                <div className="mt-5 space-y-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[0.5rem] text-white/75">
                      <span>{content.transactions[0]?.property ?? 'Vente'}</span>
                      <span className="font-semibold text-[#D8BB7B]">{content.transactions[0]?.amount ?? ''}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <span className="block h-full w-[72%] rounded-full bg-gradient-to-r from-[#C7A15A] to-[#D8BB7B] transition-all duration-700" />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-[0.5rem] text-white/75">
                      <span>{content.transactions[1]?.property ?? 'Location'}</span>
                      <span className="font-semibold text-[#D8BB7B]">{content.transactions[1]?.amount ?? ''}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <span className="block h-full w-[48%] rounded-full bg-gradient-to-r from-[#C7A15A] to-[#D8BB7B] transition-all duration-700" />
                    </div>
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
