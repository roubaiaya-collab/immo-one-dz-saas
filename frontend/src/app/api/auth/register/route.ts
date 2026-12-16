import { registerAgency } from "@/lib/auth/identity";
import { handleAgencyRegistration } from "@/lib/server/registration";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleAgencyRegistration({
    request,
    deps: { register: registerAgency },
  });
}
