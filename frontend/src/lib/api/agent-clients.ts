import type {
  Client,
  FollowUpStatus,
} from "@/app/manager/clients/types";

import { toAgentClientUpdatePayload } from "./agent-adapters";
import { bffRequest } from "./bff-client";
import { toClient } from "./manager-adapters";
import type { ClientDto } from "./mappers";

/**
 * Seul PATCH autorisé pour un agent : statut de suivi et notes.
 * Le BFF rejette tout autre champ avant d'atteindre le backend.
 */
export async function updateAgentClient(
  id: string,
  followUpStatus: FollowUpStatus,
  notes: string,
): Promise<Client> {
  const dto = await bffRequest<ClientDto>(
    `/api/clients/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(
        toAgentClientUpdatePayload(followUpStatus, notes),
      ),
    },
  );

  return toClient(dto);
}
