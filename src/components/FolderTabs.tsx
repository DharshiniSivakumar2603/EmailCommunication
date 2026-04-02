import { ReactElement, useCallback, useMemo } from "react";
import { Translations } from "../utils/i18n";

export type FolderType = "Inbox" | "Drafts" | "Sent" | "AssignedToMe";

export interface FolderTabsProps {
    activeFolder: FolderType;
    onSelectFolder: (folder: FolderType) => void;
    counts?: { inbox: number; drafts: number; sent: number; assignedToMe?: number };
    t: Translations;
}

/**
 * FolderTabs — Inbox / Assigned to Me / Drafts / Sent Items tabs with badge counts.
 * Matches the KHDA design: active tab has maroon underline, badges show counts.
 */
export function FolderTabs({ activeFolder, onSelectFolder, counts, t }: FolderTabsProps): ReactElement {
    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent, folder: FolderType) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectFolder(folder);
            }
        },
        [onSelectFolder]
    );

    const folderConfig = useMemo(() => [
        { key: "Inbox" as FolderType, label: t.inbox, countKey: "inbox" as const },
        { key: "AssignedToMe" as FolderType, label: t.assignedToMe, countKey: "assignedToMe" as const },
        { key: "Drafts" as FolderType, label: t.drafts, countKey: "drafts" as const },
        { key: "Sent" as FolderType, label: t.sentItems, countKey: "sent" as const }
    ], [t]);

    return (
        <div className="khda-folder-tabs" role="tablist" aria-label="Email folders">
            {folderConfig.map(({ key, label, countKey }) => {
                const count = counts?.[countKey];
                const isActive = activeFolder === key;
                return (
                    <button
                        key={key}
                        className={`khda-folder-tabs__tab ${isActive ? "khda-folder-tabs__tab--active" : ""}`}
                        role="tab"
                        aria-selected={isActive}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => onSelectFolder(key)}
                        onKeyDown={e => handleKeyDown(e, key)}
                        type="button"
                    >
                        <span className="khda-folder-tabs__label">{label}</span>
                        {count !== undefined && (
                            <span className={`khda-folder-tabs__badge ${isActive ? "khda-folder-tabs__badge--active" : ""}`}>
                                {count < 10 ? `0${count}` : count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
