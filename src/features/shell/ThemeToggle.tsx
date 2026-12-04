import { useState } from "react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { currentTheme, setTheme } from "@/lib/theme";

/** Switches between Marble (light) and Nox (dark); the choice is remembered. */
export function ThemeToggle() {
  const [theme, setCurrent] = useState(currentTheme);

  function toggle() {
    const next = theme === "nox" ? "marble" : "nox";
    setTheme(next);
    setCurrent(next);
  }

  return (
    <Button variant="ghost" onClick={toggle}>
      {theme === "nox" ? t("theme.toggle.toMarble") : t("theme.toggle.toNox")}
    </Button>
  );
}
