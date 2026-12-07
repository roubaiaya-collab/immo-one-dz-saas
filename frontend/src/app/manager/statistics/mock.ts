import type {
  Period,
  StatisticsData,
  TransactionMonth,
  SearchZone,
  PropertyTypeDemand,
} from "./types";

const MONTHS = [
  "Janv.",
  "Févr.",
  "Mars",
  "Avr.",
  "Mai",
  "Juin",
  "Juil.",
  "Août",
  "Sept.",
  "Oct.",
  "Nov.",
];

const MONTHLY_DATA = [
  { month: "Janv.", number: 1, visits: 32, transactions: 8 },
  { month: "Févr.", number: 2, visits: 35, transactions: 9 },
  { month: "Mars", number: 3, visits: 38, transactions: 10 },
  { month: "Avr.", number: 4, visits: 40, transactions: 11 },
  { month: "Mai", number: 5, visits: 42, transactions: 12 },
  { month: "Juin", number: 6, visits: 45, transactions: 12 },
  { month: "Juil.", number: 7, visits: 48, transactions: 15 },
  { month: "Août", number: 8, visits: 44, transactions: 13 },
  { month: "Sept.", number: 9, visits: 50, transactions: 19 },
  { month: "Oct.", number: 10, visits: 53, transactions: 17 },
  { month: "Nov.", number: 11, visits: 55, transactions: 21 },
];

const DEMANDS = [
  { id: "D01", month: 6, client: "Ahmed Benali", zone: "Alger Centre", type: "Appartement" },
  { id: "D02", month: 6, client: "Sarah Mansouri", zone: "Hydra", type: "Villa" },
  { id: "D03", month: 7, client: "Yacine Haddad", zone: "Alger Centre", type: "Appartement" },
  { id: "D04", month: 7, client: "Lina Boudiaf", zone: "Bab Ezzouar", type: "Local" },
  { id: "D05", month: 8, client: "Amine Kaci", zone: "Hydra", type: "Appartement" },
  { id: "D06", month: 8, client: "Nadia Saidi", zone: "Oran – Es Senia", type: "Villa" },
  { id: "D07", month: 9, client: "Karim Ali", zone: "Alger Centre", type: "Appartement" },
  { id: "D08", month: 9, client: "Meriem Omar", zone: "Hydra", type: "Appartement" },
  { id: "D09", month: 9, client: "Amine Kaci", zone: "Bab Ezzouar", type: "Local" },
  { id: "D10", month: 10, client: "Sarah Mansouri", zone: "Alger Centre", type: "Villa" },
  { id: "D11", month: 10, client: "Yacine Haddad", zone: "Hydra", type: "Appartement" },
  { id: "D12", month: 10, client: "Lina Boudiaf", zone: "Bab Ezzouar", type: "Appartement" },
  { id: "D13", month: 11, client: "Ahmed Benali", zone: "Alger Centre", type: "Appartement" },
  { id: "D14", month: 11, client: "Nadia Saidi", zone: "Hydra", type: "Villa" },
  { id: "D15", month: 11, client: "Karim Ali", zone: "Oran – Es Senia", type: "Local" },
  { id: "D16", month: 11, client: "Meriem Omar", zone: "Alger Centre", type: "Appartement" },
];

const PROPERTY_COLORS: Record<string, string> = {
  Appartement: "bg-[#F1E5C8] text-[#B58A3D]",
  Villa: "bg-[#D5D8D8] text-[#34445A]",
  Local: "bg-[#C9E9E0] text-[#268D79]",
};

function getMonths(period: Period) {
  switch (period) {
    case "month":
      return MONTHLY_DATA.slice(-1);

    case "3months":
      return MONTHLY_DATA.slice(-3);

    case "6months":
      return MONTHLY_DATA.slice(-6);

    case "year":
      return MONTHLY_DATA;
  }
}

function getPercentage(value: number, total: number) {
  if (total === 0) return 0;
  return Number(((value / total) * 100).toFixed(1));
}

export function getMockStatistics(
  period: Period
): StatisticsData {
  const months = getMonths(period);

  const visits = months.reduce(
    (total, item) => total + item.visits,
    0
  );

  const transactions = months.reduce(
    (total, item) => total + item.transactions,
    0
  );

  const selectedMonthNumbers = months.map(
    (item) => item.number
  );

  const selectedDemands = DEMANDS.filter((demand) =>
    selectedMonthNumbers.includes(demand.month)
  );

  const demandTotal = selectedDemands.length;

  const zones: SearchZone[] = [
    ...new Set(selectedDemands.map((demand) => demand.zone)),
  ].map((name) => {
    const matching = selectedDemands.filter(
      (demand) => demand.zone === name
    );

    return {
      name,
      count: matching.length,
      percentage: getPercentage(matching.length, demandTotal),
      details: matching.map(
        (item) => `${item.client} — ${item.type}`
      ),
    };
  }).sort((a, b) => b.count - a.count);

  const propertyTypes: PropertyTypeDemand[] = [
    ...new Set(selectedDemands.map((demand) => demand.type)),
  ].map((name) => {
    const matching = selectedDemands.filter(
      (demand) => demand.type === name
    );

    return {
      name,
      count: matching.length,
      percentage: getPercentage(matching.length, demandTotal),
      color:
        PROPERTY_COLORS[name] ??
        "bg-[#E5E7EB] text-[#34445A]",
      details: matching.map(
        (item) => `${item.client} — ${item.zone}`
      ),
    };
  }).sort((a, b) => b.count - a.count);

  const transactionData: TransactionMonth[] = months.map(
    (item) => ({
      month: item.month,
      value: item.transactions,
      details: [
        `${item.transactions} transactions réalisées`,
        `${item.visits} visites réalisées`,
      ],
    })
  );

  const conversionRate = getPercentage(
    transactions,
    visits
  );

  const periodLabel =
    period === "month"
      ? "Ce mois"
      : period === "3months"
        ? "3 derniers mois"
        : period === "6months"
          ? "6 derniers mois"
          : "Cette année";

  return {
    periodLabel,

    stats: [
      {
        id: "conversion",
        label: "Taux de conversion",
        value: `${conversionRate} %`,
        description: "Transactions / Visites",
        highlight: true,
        details: [
          `Visites réalisées : ${visits}`,
          `Transactions conclues : ${transactions}`,
          `Taux calculé : ${conversionRate} %`,
        ],
      },
      {
        id: "ai",
        label: "Acceptation IA",
        value: "N/D",
        description: "Données IA non disponibles",
        details: [
          "Les données réelles du système IA ne sont pas encore disponibles.",
        ],
      },
      {
        id: "transactions",
        label: "Transactions",
        value: String(transactions),
        description: periodLabel,
        details: [
          `Nombre de transactions : ${transactions}`,
          `Période : ${periodLabel}`,
        ],
      },
      {
        id: "visits",
        label: "Visites réalisées",
        value: String(visits),
        description: periodLabel,
        details: [
          `Nombre de visites : ${visits}`,
          `Période : ${periodLabel}`,
        ],
      },
    ],

    transactions: transactionData,
    zones,
    propertyTypes,

    // Pas de données IA réelles disponibles pour le moment.
    recommendations: null,
    acceptanceRate: null,
  };
}