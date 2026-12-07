import type { AgencyProfile } from "./types";

export let MOCK_AGENCY_PROFILE: AgencyProfile = {
  name: "IMMO ONE DZ",
  address: "Alger, Algérie",
  phone: "0550123456",
  email: "contact@immo-one.dz",
  legalInfo: "RC: 16/00-1234567",
  professionalInfo: "Agence immobilière",
  language: "Français",
  logo: null,
};

export function updateMockAgencyProfile(
  data: AgencyProfile
): AgencyProfile {
  MOCK_AGENCY_PROFILE = { ...data };
  return MOCK_AGENCY_PROFILE;
}