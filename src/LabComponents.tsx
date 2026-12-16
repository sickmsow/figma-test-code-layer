import { useId, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import "./lab-theme.css";

/* ---------- Button ---------- */
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
  children: ReactNode;
};

export function Button({ variant = "primary", className = "", children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={`lab-button lab-button--${variant} ${className}`} {...rest}>
      {children}
    </button>
  );
}

/* ---------- Card ---------- */
type CardProps = {
  title: string;
  details: string;
  actionLabel?: string;
  onAction?: () => void;
  defaultExpanded?: boolean;
};

export function Card({ title, details, actionLabel = "Get started", onAction, defaultExpanded = false }: CardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const detailsId = useId();

  return (
    <section className="lab-card" data-expanded={expanded}>
      <h2 className="lab-card__title">{title}</h2>

      <div className="lab-card__details" id={detailsId} aria-hidden={!expanded}>
        <p>{details}</p>
      </div>

      <div className="lab-card__actions">
        <Button variant="primary" onClick={onAction}>{actionLabel}</Button>
        <Button
          variant="secondary"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded(e => !e)}
        >
          {expanded ? "Show less" : "Learn more"}
        </Button>
      </div>
    </section>
  );
}

/* ---------- Demo: same card in both themes ---------- */
export default function LabDemo() {
  return (
    <div style={{ display: "flex" }}>
      {(["light", "dark"] as const).map(theme => (
        <div
          key={theme}
          data-theme={theme}
          style={{ flex: 1, display: "grid", placeItems: "center", minHeight: 320, padding: 40, background: "var(--color-surface)" }}
        >
          <Card
            title="Welcome to the event"
            details="Doors open at 9:00. Check in at Hall B, then follow the robot to your seat."
          />
        </div>
      ))}
    </div>
  );
}
