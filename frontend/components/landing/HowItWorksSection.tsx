import { getTranslations } from 'next-intl/server';
import type { StepItem } from '@/lib/landing/types';
import { SectionLabel } from './SectionLabel';

export async function HowItWorksSection() {
  const t = await getTranslations('landing.how');
  const steps = t.raw('steps') as StepItem[];

  return (
    <section className="bg-surface px-5 py-10 sm:px-8 sm:py-14 lg:px-10 lg:py-16">
      <div className="mx-auto w-full max-w-[84rem] border-x border-t border-brand/20 bg-surface">
        <div className="border-b border-brand/15 px-6 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
          <div className="reveal max-w-2xl">
            <SectionLabel>{t('label')}</SectionLabel>
            <h2 className="mt-5 text-3xl font-semibold leading-[1.15] tracking-[-0.03em] text-brand sm:text-4xl lg:text-[2.9rem]">
              {t('title')}
            </h2>
          </div>

          <ol className="mt-10 grid gap-0 sm:mt-12 lg:grid-cols-3">
            {steps.map((step, index) => (
              <li
                key={step.number}
                className={`reveal ${index === 1 ? 'motion-delay-1' : index === 2 ? 'motion-delay-2' : ''} group relative border-brand/12 py-8 lg:px-10 lg:py-4 ${
                  index !== 0 ? 'border-t lg:border-l lg:border-t-0' : ''
                } ${index === 0 ? 'lg:ps-0' : ''} ${index === steps.length - 1 ? 'lg:pe-0' : ''}`}
              >
                <span className="block text-[3.2rem] font-semibold leading-none tracking-[-0.04em] text-accent sm:text-[3.8rem]">
                  {step.number}
                </span>
                <h3 className="mt-8 text-[1.2rem] font-semibold text-brand sm:text-[1.35rem]">{step.title}</h3>
                <p className="mt-3 max-w-xs text-sm leading-[1.8] text-muted">{step.description}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="h-0 border-b border-brand/20" />
      </div>
    </section>
  );
}
