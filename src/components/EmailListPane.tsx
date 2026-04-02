import { ReactElement, useMemo } from "react";
import { EmailItem } from "../utils/emailMapper";
import { groupByDate } from "../utils/dateGrouping";
import { groupByConversation, ConversationThread } from "../utils/threadGrouping";
import { ThreadRow } from "./ThreadRow";
import { SearchBar } from "./SearchBar";
import { FolderTabs, FolderType } from "./FolderTabs";
import { Translations } from "../utils/i18n";

export interface EmailListPaneProps {
    emails: EmailItem[];
    allEmails: EmailItem[];
    selectedEmailId: string;
    activeFolder: FolderType;
    searchText: string;
    loading?: boolean;
    readOnly?: boolean;
    assignedToMeCount?: number;
    t: Translations;
    onSelectEmail: (id: string) => void;
    onSelectFolder: (folder: FolderType) => void;
    onSearchChange: (text: string) => void;
    onSearch: () => void;
    onLabelEmail: (emailId: string) => void;
}

/**
 * EmailListPane — left panel matching the KHDA design.
 * Search bar at top, folder tabs with badge counts, then grouped threaded email list.
 */
export function EmailListPane({
    emails,
    allEmails,
    selectedEmailId,
    activeFolder,
    searchText,
    loading,
    readOnly,
    assignedToMeCount,
    t,
    onSelectEmail,
    onSelectFolder,
    onSearchChange,
    onSearch,
    onLabelEmail
}: EmailListPaneProps): ReactElement {
    // Client-side search filtering — skip expensive bodyHtml search, use subject/sender/preview only
    const displayEmails = useMemo(() => {
        if (!searchText || !searchText.trim()) return emails;
        const query = searchText.trim().toLowerCase();
        return emails.filter(e =>
            e.subject.toLowerCase().includes(query) ||
            e.sender.toLowerCase().includes(query) ||
            e.senderEmail.toLowerCase().includes(query) ||
            e.preview.toLowerCase().includes(query)
        );
    }, [emails, searchText]);

    // Group emails into conversation threads
    const threads = useMemo(() => groupByConversation(displayEmails), [displayEmails]);

    const dateLabels = useMemo(() => ({
        today: t.today,
        yesterday: t.yesterday,
        lastWeek: t.lastWeek,
        older: t.older
    }), [t]);

    // Group threads by date (using latest email date in each thread)
    const grouped = groupByDate(threads, thread => thread.latestEmail.date, dateLabels);

    // Compute folder counts from all emails
    const counts = useMemo(() => ({
        inbox: allEmails.filter(e => e.folder.toLowerCase() === "inbox").length,
        assignedToMe: assignedToMeCount ?? 0,
        drafts: allEmails.filter(e => e.folder.toLowerCase() === "drafts").length,
        sent: allEmails.filter(e => e.folder.toLowerCase() === "sent").length
    }), [allEmails, assignedToMeCount]);

    return (
        <div className="khda-list-pane" role="navigation" aria-label="Email list">
            <div className="khda-list-pane__header">
                <SearchBar value={searchText} onChange={onSearchChange} onSearch={onSearch} t={t} />
                <FolderTabs activeFolder={activeFolder} onSelectFolder={onSelectFolder} counts={counts} t={t} />
            </div>

            <div className="khda-list-pane__body" role="listbox" aria-label="Email list">
                {loading ? (
                    <div className="khda-list-pane__loading">
                        <div className="khda-skeleton-item" />
                        <div className="khda-skeleton-item" />
                        <div className="khda-skeleton-item" />
                        <div className="khda-skeleton-item" />
                    </div>
                ) : threads.length === 0 ? (
                    <div className="khda-list-pane__empty">
                        <p>{searchText ? t.noMatchingEmails : t.noEmailsFound}</p>
                    </div>
                ) : (
                    grouped.map(group => (
                        <div key={group.group} className="khda-email-group">
                            <div className="khda-email-group__header">{group.group}</div>
                            {group.items.map((thread: ConversationThread) => (
                                <ThreadRow
                                    key={thread.conversationId}
                                    thread={thread}
                                    selectedEmailId={selectedEmailId}
                                    readOnly={readOnly}
                                    onSelectEmail={onSelectEmail}
                                    onLabelEmail={onLabelEmail}
                                    t={t}
                                />
                            ))}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
