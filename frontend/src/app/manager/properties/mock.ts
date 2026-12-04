import type {
  Property,
  PropertyForm,
  PropertiesData,
  Status,
} from "./types";

export const INITIAL_COUNTS: Record<Status, number> = {
  Disponible: 148,
  Réservé: 12,
  "En négociation": 34,
  Vendu: 61,
  Loué: 44,
  Archivé: 13,
};

export let MOCK_PROPERTIES: PropertiesData = {
  properties: [
    {
      ref: "BI-1042",
      type: "Appartement F3",
      zone: "Hydra, Alger",
      transaction: "Vente",
      price: "28 500 000 DA",
      agent: "Karim Sahraoui",
      status: "Disponible",
    },
    {
      ref: "BI-1043",
      type: "Villa",
      zone: "Bab Ezzouar",
      transaction: "Vente",
      price: "62 000 000 DA",
      agent: "Salima Benhalim",
      status: "En négociation",
    },
    {
      ref: "BI-1044",
      type: "Studio",
      zone: "Oran – Es Senia",
      transaction: "Location",
      price: "45 000 DA / mois",
      agent: "Meroua Maali",
      status: "Loué",
    },
    {
      ref: "BI-1045",
      type: "Local commercial",
      zone: "Alger Centre",
      transaction: "Location",
      price: "120 000 DA / mois",
      agent: "Mehdi Dellali",
      status: "Réservé",
    },
    {
      ref: "BI-1046",
      type: "Appartement F4",
      zone: "El Biar",
      transaction: "Vente",
      price: "35 000 000 DA",
      agent: "Karim Sahraoui",
      status: "Vendu",
    },
    {
      ref: "BI-1047",
      type: "Terrain",
      zone: "Blida",
      transaction: "Vente",
      price: "18 000 000 DA",
      agent: "Salima Benhalim",
      status: "Disponible",
    },
    {
      ref: "BI-1048",
      type: "Appartement F2",
      zone: "Constantine",
      transaction: "Location",
      price: "60 000 DA / mois",
      agent: "Amine Boudiaf",
      status: "Archivé",
    },
    {
      ref: "BI-1049",
      type: "Bureau",
      zone: "Hydra, Alger",
      transaction: "Location",
      price: "150 000 DA / mois",
      agent: "Meroua Maali",
      status: "Disponible",
    },
  ],

  counts: { ...INITIAL_COUNTS },
};

export function getMockProperties(): PropertiesData {
  return {
    properties: [...MOCK_PROPERTIES.properties],
    counts: { ...MOCK_PROPERTIES.counts },
  };
}

export function addMockProperty(form: PropertyForm): PropertiesData {
  const maxRef = MOCK_PROPERTIES.properties.reduce(
    (max, property) =>
      Math.max(
        max,
        parseInt(property.ref.replace("BI-", ""), 10) || 0
      ),
    1049
  );

  const newProperty: Property = {
    ref: `BI-${maxRef + 1}`,
    ...form,
  };

  MOCK_PROPERTIES = {
    properties: [newProperty, ...MOCK_PROPERTIES.properties],

    counts: {
      ...MOCK_PROPERTIES.counts,
      [form.status]: MOCK_PROPERTIES.counts[form.status] + 1,
    },
  };

  return getMockProperties();
}


export function updateMockPropertyStatus(
  ref: string,
  newStatus: Status
): PropertiesData {
  const property = MOCK_PROPERTIES.properties.find(
    (p) => p.ref === ref
  );

  if (!property || property.status === newStatus) {
    return getMockProperties();
  }

  const oldStatus = property.status;

  MOCK_PROPERTIES = {
    properties: MOCK_PROPERTIES.properties.map((p) =>
      p.ref === ref ? { ...p, status: newStatus } : p
    ),
    counts: {
      ...MOCK_PROPERTIES.counts,
      [oldStatus]: MOCK_PROPERTIES.counts[oldStatus] - 1,
      [newStatus]: MOCK_PROPERTIES.counts[newStatus] + 1,
    },
  };

  return getMockProperties();
}
