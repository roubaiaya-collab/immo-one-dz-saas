import { cn } from "./cn";

type Props = {
  children: string;
  tone?: "light" | "dark";
  className?: string;
};

/**
 * Petit libellé doré en majuscules. L'or plus sombre sur ivoire conserve un
 * contraste de 4.5:1 tout en restant proche de l'accent de la maquette.
 */
export function SectionLabel({ children, tone = "light", className }: Props) {
  return (
    <p
      className={cn(
        "flex items-center gap-3 text-[0.7rem] font-bold uppercase tracking-[0.18em]",
        tone === "light" ? "text-accent-ink" : "text-accent-light",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-px w-6 shrink-0 bg-gradient-to-r from-accent to-accent-light",
          tone === "light" ? "motion-label-line" : "",
        )}
      />
      {children}
    </p>
  );
}
