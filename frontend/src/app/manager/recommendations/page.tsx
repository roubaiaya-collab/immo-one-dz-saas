import { RecommendationsView } from "@/components/matching/RecommendationsView";
import { readLanguage } from "@/lib/i18n/language.server";

export default async function ManagerRecommendationsPage() {
  const language = await readLanguage();

  return <RecommendationsView scope="manager" language={language} />;
}
