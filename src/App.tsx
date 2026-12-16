import { useState } from "react";
import { Card } from "./LabComponents";

// One card, switchable between the Light and Dark token sets.
export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  return (
    <div data-theme={theme} className="stage">
      <button className="theme-toggle" onClick={() => setTheme(t => (t === "light" ? "dark" : "light"))}>
        {theme === "light" ? "Dark" : "Light"} theme
      </button>
      <Card
        title="Welcome to the event"
        details="Doors open at 9:00. Check in at Hall B, then follow the robot to your seat."
      />
    </div>
  );
}
