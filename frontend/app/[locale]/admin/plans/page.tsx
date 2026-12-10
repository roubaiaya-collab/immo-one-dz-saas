import { redirect } from 'next/navigation';

/** The plans editor now lives in the "Offres" tab of the subscriptions page. */
export default async function AdminPlansPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${locale}/admin/subscriptions?tab=offers`);
}
