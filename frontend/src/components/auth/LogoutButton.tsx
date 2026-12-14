"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export default function LogoutButton({
  className = "",
}: {
  className?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    if (pending) return;
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error("logout failed");
      }
      router.replace("/login");
      router.refresh();
    } catch {
      setError("La déconnexion a échoué. Réessayez.");
      setPending(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleLogout}
        disabled={pending}
        title="Se déconnecter"
        aria-label="Se déconnecter"
        className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      >
        <LogOut size={16} />
        <span className="hidden sm:inline">
          {pending ? "Déconnexion…" : "Déconnexion"}
        </span>
      </button>

      {error && (
        <p
          role="alert"
          className="absolute right-0 top-full z-50 mt-1 w-56 rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] leading-snug text-white shadow-lg"
        >
          {error}
        </p>
      )}
    </div>
  );
}
