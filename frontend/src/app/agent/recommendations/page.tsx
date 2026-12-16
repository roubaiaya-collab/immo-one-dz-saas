import { RecommendationsView } from "@/components/matching/RecommendationsView";
import { readLanguage } from "@/lib/i18n/language.server";

export default async function AgentRecommendationsPage() {
  const language = await readLanguage();

  return <RecommendationsView scope="agent" language={language} />;
}
