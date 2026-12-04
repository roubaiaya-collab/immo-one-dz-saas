import type {
  ActiveDemand,
  AvailableProperty,
  Client,
  ClientStatus,
  ClientsData,
} from "./types";

const clients: Client[] = [
  {
    id: 1,
    name: "Sarah Benali",
    phone: "0550 12 34 56",
    agent: "Karim S.",
    status: "En négociation",
  },
  {
    id: 2,
    name: "Yacine Hamdi",
    phone: "0661 23 45 67",
    agent: "Meroua M.",
    status: "En attente",
  },
  {
    id: 3,
    name: "Nadia Cherif",
    phone: "0770 34 56 78",
    agent: "Salima B.",
    status: "Satisfait",
  },
  {
    id: 4,
    name: "Omar Zeroual",
    phone: "0555 45 67 89",
    agent: "Mehdi D.",
    status: "En attente",
  },
  {
    id: 5,
    name: "Lilia Mansouri",
    phone: "0698 56 78 90",
    agent: "Karim S.",
    status: "En négociation",
  },
  {
    id: 6,
    name: "Rachid Bouzid",
    phone: "0541 67 89 01",
    agent: "Amine B.",
    status: "En attente",
  },
];

const demands: ActiveDemand[] = [
  {
    id: 1,
    clientId: 1,
    transaction: "Achat",
    propertyType: "Appartement",
    city: "Hydra",
    budget: 32000000,
    surface: 80,
    rooms: 3,
  },
  {
    id: 2,
    clientId: 2,
    transaction: "Location",
    propertyType: "Studio",
    city: "Oran",
    budget: 55000,
    surface: 35,
    rooms: 1,
  },
  {
    id: 3,
    clientId: 5,
    transaction: "Achat",
    propertyType: "Villa",
    city: "Bab Ezzouar",
    budget: 70000000,
    surface: 220,
    rooms: 5,
  },
];

export const MOCK_AVAILABLE_PROPERTIES: AvailableProperty[] = [
  {
    id: 1,
    ref: "BI-1042",
    transaction: "Achat",
    propertyType: "Appartement",
    city: "Hydra",
    price: 30000000,
    surface: 82,
    rooms: 3,
    status: "Disponible",
  },
  {
    id: 2,
    ref: "BI-1043",
    transaction: "Achat",
    propertyType: "Appartement",
    city: "Hydra",
    price: 35000000,
    surface: 90,
    rooms: 4,
    status: "Disponible",
  },
  {
    id: 3,
    ref: "BI-1044",
    transaction: "Location",
    propertyType: "Studio",
    city: "Oran",
    price: 50000,
    surface: 36,
    rooms: 1,
    status: "Disponible",
  },
  {
    id: 4,
    ref: "BI-1045",
    transaction: "Achat",
    propertyType: "Villa",
    city: "Bab Ezzouar",
    price: 65000000,
    surface: 215,
    rooms: 5,
    status: "Disponible",
  },
  {
    id: 5,
    ref: "BI-1046",
    transaction: "Achat",
    propertyType: "Appartement",
    city: "Alger Centre",
    price: 28000000,
    surface: 75,
    rooms: 3,
    status: "Disponible",
  },
  {
    id: 6,
    ref: "BI-1047",
    transaction: "Location",
    propertyType: "Appartement",
    city: "Hydra",
    price: 80000,
    surface: 100,
    rooms: 4,
    status: "Loué",
  },
  {
    id: 7,
    ref: "BI-1048",
    transaction: "Achat",
    propertyType: "Villa",
    city: "Oran",
    price: 60000000,
    surface: 200,
    rooms: 5,
    status: "Disponible",
  },
];

let nextClientId = Math.max(...clients.map((item) => item.id)) + 1;
let nextDemandId = Math.max(...demands.map((item) => item.id)) + 1;

export function getMockClientsData(): ClientsData {
  return {
    clients: clients.map((client) => ({ ...client })),
    demands: demands.map((demand) => ({ ...demand })),
  };
}

export function createMockClient(
  input: Omit<Client, "id">
): ClientsData {
  clients.unshift({
    ...input,
    id: nextClientId++,
  });

  return getMockClientsData();
}

export function updateMockClient(
  clientId: number,
  input: Omit<Client, "id">
): ClientsData {
  const index = clients.findIndex(
    (client) => client.id === clientId
  );

  if (index !== -1) {
    clients[index] = {
      ...input,
      id: clientId,
    };
  }

  return getMockClientsData();
}

export function deleteMockClient(
  clientId: number
): ClientsData {
  const clientIndex = clients.findIndex(
    (client) => client.id === clientId
  );

  if (clientIndex !== -1) {
    clients.splice(clientIndex, 1);
  }

  for (let i = demands.length - 1; i >= 0; i--) {
    if (demands[i].clientId === clientId) {
      demands.splice(i, 1);
    }
  }

  return getMockClientsData();
}

export function updateMockClientStatus(
  clientId: number,
  status: ClientStatus
): ClientsData {
  const client = clients.find(
    (item) => item.id === clientId
  );

  if (client) {
    client.status = status;
  }

  return getMockClientsData();
}

export function createMockDemand(
  input: Omit<ActiveDemand, "id">
): ClientsData {
  demands.push({
    ...input,
    id: nextDemandId++,
  });

  return getMockClientsData();
}

export function updateMockDemand(
  demandId: number,
  input: Omit<ActiveDemand, "id">
): ClientsData {
  const index = demands.findIndex(
    (demand) => demand.id === demandId
  );

  if (index !== -1) {
    demands[index] = {
      ...input,
      id: demandId,
    };
  }

  return getMockClientsData();
}

export function deleteMockDemand(
  demandId: number
): ClientsData {
  const index = demands.findIndex(
    (demand) => demand.id === demandId
  );

  if (index !== -1) {
    demands.splice(index, 1);
  }

  return getMockClientsData();
}

export function getMockAvailableProperties() {
  return MOCK_AVAILABLE_PROPERTIES.map(
    (property) => ({ ...property })
  );
}