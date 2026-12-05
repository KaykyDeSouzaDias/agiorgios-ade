import { t } from "@/lib/i18n";
import { SAINT_GEORGE_ART } from "./georgeAscii";

/** Splits on the ⟦ ⟧ markers: odd-indexed pieces are the red ones. */
function pieces(art: string): { text: string; red: boolean }[] {
  return art.split(/[⟦⟧]/).map((text, index) => ({ text, red: index % 2 === 1 }));
}

/** Saint George as ASCII art, white with red accents, pinned to the top of the empty state. Never scrolls: a narrow container crops it evenly on both sides. */
export function SaintGeorgeArt() {
  return (
    <div className="flex w-full justify-center overflow-hidden border-b border-edge bg-canvas px-2 py-2">
      <pre
        role="img"
        aria-label={t("workspaces.none.art")}
        className="shrink-0 font-mono text-caption leading-none whitespace-pre text-ink select-none"
      >
        {pieces(SAINT_GEORGE_ART).map(({ text, red }, index) =>
          red ? (
            <span key={index} className="text-signal">
              {text}
            </span>
          ) : (
            text
          ),
        )}
      </pre>
    </div>
  );
}
