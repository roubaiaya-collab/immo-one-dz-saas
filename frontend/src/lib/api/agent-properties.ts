import { MOCK_AGENT_PROPERTIES } from "@/app/agent/properties/mock";

import type {
  AgentProperty,
  AgentPropertiesData,
  PropertyStatus,
} from "@/app/agent/properties/types";

const USE_MOCK = true;

const STORAGE_KEY = "immo_one_agent_properties";

function getStoredProperties(): AgentProperty[] {
  if (typeof window === "undefined") {
    return MOCK_AGENT_PROPERTIES;
  }

  const stored = localStorage.getItem(STORAGE_KEY);

  if (!stored) {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(MOCK_AGENT_PROPERTIES)
    );

    return MOCK_AGENT_PROPERTIES;
  }

  try {
    return JSON.parse(stored) as AgentProperty[];
  } catch {
    return MOCK_AGENT_PROPERTIES;
  }
}

function saveProperties(properties: AgentProperty[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(properties));
}

// GET ALL PROPERTIES
export async function getAgentProperties(): Promise<AgentPropertiesData> {
  if (USE_MOCK) {
    return { properties: getStoredProperties() };
  }

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/agent/properties`
  );

  if (!response.ok) {
    throw new Error("Impossible de charger les biens.");
  }

  return response.json();
}

// ADD PROPERTY
export async function addAgentProperty(
  property: Omit<AgentProperty, "id">
): Promise<AgentPropertiesData> {
  if (USE_MOCK) {
    const properties = getStoredProperties();

    const newProperty: AgentProperty = {
      ...property,
      id: Date.now(),
    };

    const updated = [newProperty, ...properties];

    saveProperties(updated);

    return { properties: updated };
  }

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/agent/properties`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(property),
    }
  );

  if (!response.ok) {
    throw new Error("Impossible d'ajouter le bien.");
  }

  return response.json();
}

// UPDATE PROPERTY INFORMATION
export async function updateAgentProperty(
  id: number,
  updatedProperty: AgentProperty
): Promise<AgentPropertiesData> {
  if (USE_MOCK) {
    const properties = getStoredProperties();

    const updated = properties.map((property) =>
      property.id === id ? updatedProperty : property
    );

    saveProperties(updated);

    return { properties: updated };
  }

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/agent/properties/${id}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updatedProperty),
    }
  );

  if (!response.ok) {
    throw new Error("Impossible de modifier le bien.");
  }

  return response.json();
}

// UPDATE PROPERTY STATUS
export async function updateAgentPropertyStatus(
  id: number,
  status: PropertyStatus
): Promise<AgentPropertiesData> {
  if (USE_MOCK) {
    const properties = getStoredProperties();

    const updated = properties.map((property) =>
      property.id === id ? { ...property, status } : property
    );

    saveProperties(updated);

    return { properties: updated };
  }

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/agent/properties/${id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }
  );

  if (!response.ok) {
    throw new Error("Impossible de modifier le statut.");
  }

  return response.json();
}

// DELETE PROPERTY
export async function deleteAgentProperty(
  id: number
): Promise<AgentPropertiesData> {
  if (USE_MOCK) {
    const updated = getStoredProperties().filter(
      (property) => property.id !== id
    );

    saveProperties(updated);

    return { properties: updated };
  }

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/agent/properties/${id}`,
    { method: "DELETE" }
  );

  if (!response.ok) {
    throw new Error("Impossible de supprimer le bien.");
  }

  return response.json();
}