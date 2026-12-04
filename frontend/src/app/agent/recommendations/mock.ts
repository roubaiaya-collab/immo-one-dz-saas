import type { AgentRecommendationsData } from "./types";

export const MOCK_AGENT_RECOMMENDATIONS: AgentRecommendationsData = {
  total: 8,

  recommendations: [
    {
      id: 1,
      clientId: 1,
      clientName: "Sarah Benali",
      propertyId: 101,
      propertyTitle: "Appartement F3 – Hydra",
      propertyType: "Appartement",
      location: "Hydra, Alger",
      price: 14500000,
      rooms: 3,
      surface: 105,
      image:
        "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=900",
      matchPercentage: 92,
      explanation:
        "Budget respecté, localisation recherchée et nombre de pièces correspondant.",
      status: "Disponible",
    },
    {
      id: 2,
      clientId: 2,
      clientName: "Amina Kaci",
      propertyId: 102,
      propertyTitle: "Villa – Dely Ibrahim",
      propertyType: "Villa",
      location: "Dely Ibrahim, Alger",
      price: 28000000,
      rooms: 5,
      surface: 220,
      image:
        "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=900",
      matchPercentage: 82,
      explanation:
        "Budget respecté, localisation recherchée et nombre de pièces correspondant.",
      status: "Disponible",
    },
    {
      id: 3,
      clientId: 3,
      clientName: "Yacine Merabet",
      propertyId: 103,
      propertyTitle: "Appartement F4 – Alger Centre",
      propertyType: "Appartement",
      location: "Alger Centre",
      price: 18500000,
      rooms: 4,
      surface: 130,
      image:
        "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?w=900",
      matchPercentage: 88,
      explanation:
        "Le bien correspond aux critères de localisation et de surface du client.",
      status: "Disponible",
    },
    {
      id: 4,
      clientId: 4,
      clientName: "Lina Haddad",
      propertyId: 104,
      propertyTitle: "Studio – Bab Ezzouar",
      propertyType: "Studio",
      location: "Bab Ezzouar, Alger",
      price: 7500000,
      rooms: 1,
      surface: 45,
      image:
        "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=900",
      matchPercentage: 79,
      explanation:
        "Prix adapté au budget et emplacement proche des commodités.",
      status: "Disponible",
    },
    {
      id: 5,
      clientId: 1,
      clientName: "Sarah Benali",
      propertyId: 105,
      propertyTitle: "Appartement F3 – Kouba",
      propertyType: "Appartement",
      location: "Kouba, Alger",
      price: 13200000,
      rooms: 3,
      surface: 98,
      image:
        "https://images.unsplash.com/photo-1600210491892-03d54c0aaf87?w=900",
      matchPercentage: 85,
      explanation:
        "Surface et nombre de pièces adaptés aux besoins du client.",
      status: "Disponible",
    },
    {
      id: 6,
      clientId: 2,
      clientName: "Amina Kaci",
      propertyId: 106,
      propertyTitle: "Villa – Cheraga",
      propertyType: "Villa",
      location: "Cheraga, Alger",
      price: 31000000,
      rooms: 5,
      surface: 240,
      image:
        "https://images.unsplash.com/photo-1600607687644-c7171b42498f?w=900",
      matchPercentage: 76,
      explanation:
        "Le bien répond à plusieurs critères de recherche du client.",
      status: "Disponible",
    },
    {
      id: 7,
      clientId: 3,
      clientName: "Yacine Merabet",
      propertyId: 107,
      propertyTitle: "Appartement F3 – El Biar",
      propertyType: "Appartement",
      location: "El Biar, Alger",
      price: 17000000,
      rooms: 3,
      surface: 112,
      image:
        "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=900",
      matchPercentage: 90,
      explanation:
        "Très bonne correspondance avec les critères de recherche.",
      status: "Disponible",
    },
    {
      id: 8,
      clientId: 4,
      clientName: "Lina Haddad",
      propertyId: 108,
      propertyTitle: "Appartement F2 – Ouled Fayet",
      propertyType: "Appartement",
      location: "Ouled Fayet, Alger",
      price: 10500000,
      rooms: 2,
      surface: 75,
      image:
        "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=900",
      matchPercentage: 81,
      explanation:
        "Budget et surface compatibles avec les préférences du client.",
      status: "Disponible",
    },
  ],
};