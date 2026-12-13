import { ChevronDown, FolderOpen, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { t } from "@/lib/i18n";

interface NewTerminalMenuProps {
  disabled?: boolean;
  onWorktree: () => void;
  onRepo: () => void;
}

/**
 * Split button: the main part opens a terminal in the session's worktree; the arrow opens a menu
 * with both places (worktree or main repository).
 */
export function NewTerminalMenu({ disabled, onWorktree, onRepo }: NewTerminalMenuProps) {
  return (
    <div className="flex items-center">
      <Button
        variant="secondary"
        className="rounded-r-none border-r-0"
        disabled={disabled}
        title={t("sessions.page.newTerminal.hint")}
        onClick={onWorktree}
      >
        <Terminal aria-hidden="true" size={16} />
        {t("sessions.page.newTerminal")}
      </Button>
      <DropdownMenu>
        <Tooltip content={t("sessions.page.newTerminal.choose")}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="secondary"
              className="rounded-l-none px-1"
              disabled={disabled}
              aria-label={t("sessions.page.newTerminal.choose")}
            >
              <ChevronDown aria-hidden="true" size={16} />
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={onWorktree}>
            <Terminal aria-hidden="true" size={16} />
            {t("sessions.page.extraWorktree")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onRepo}>
            <FolderOpen aria-hidden="true" size={16} />
            {t("sessions.page.extraRepo")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
