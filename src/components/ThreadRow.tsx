import { ReactElement, useState, useCallback } from "react";
import { ConversationThread } from "../utils/threadGrouping";
import { Translations } from "../utils/i18n";

export interface ThreadRowProps {
    thread: ConversationThread;
    selectedEmailId: string;
    readOnly?: boolean;
    onSelectEmail: (id: string) => void;
    onLabelEmail: (id: string) => void;
    t: Translations;
}

/** Formats date for display — short format for compact view */
function formatThreadDate(date: Date): string {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    if (target.getTime() === today.getTime()) {
        // Today — show time only
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (target.getTime() === yesterday.getTime()) {
        return "Yesterday";
    }

    // Within current year — show Mon DD
    if (date.getFullYear() === now.getFullYear()) {
        return date.toLocaleDateString([], { month: "short", day: "numeric" });
    }

    // Older — show DD/MM/YYYY
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${day}/${month}/${date.getFullYear()}`;
}

/**
 * ThreadRow — single conversation thread row with expand/collapse.
 *
 * Collapsed: shows latest email info + count badge.
 * Expanded: shows all emails in the thread nested below.
 */
export function ThreadRow({
    thread,
    selectedEmailId,
    readOnly,
    onSelectEmail,
    onLabelEmail,
    t
}: ThreadRowProps): ReactElement {
    const [expanded, setExpanded] = useState(false);
    const { latestEmail, emails, count } = thread;
    const isMulti = count > 1;

    // Thread is "selected" if any email in it is currently selected
    const isThreadSelected = emails.some(e => e.id === selectedEmailId);

    const handleChevronClick = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
        setExpanded(prev => !prev);
    }, []);

    const handleRowClick = useCallback(() => {
        onSelectEmail(latestEmail.id);
    }, [onSelectEmail, latestEmail.id]);

    const isReply = latestEmail.subject.startsWith("Re:") || latestEmail.subject.startsWith("RE:");

    return (
        <div className={`khda-thread-row ${isThreadSelected ? "khda-thread-row--selected" : ""} ${expanded ? "khda-thread-row--expanded" : ""}`}>
            {/* ── Collapsed header row ── */}
            <div
                className={`khda-thread-row__header ${latestEmail.id === selectedEmailId ? "khda-thread-row__header--active" : ""} ${thread.hasUnread ? "khda-thread-row__header--unread" : ""}`}
                onClick={handleRowClick}
                role="option"
                aria-selected={isThreadSelected}
                tabIndex={0}
                onKeyDown={e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleRowClick();
                    }
                }}
            >
                {/* Chevron — only for multi-email threads */}
                {isMulti ? (
                    <button
                        className="khda-thread-row__chevron"
                        onClick={handleChevronClick}
                        type="button"
                        aria-label={expanded ? "Collapse thread" : "Expand thread"}
                        aria-expanded={expanded}
                    >
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                            {expanded ? (
                                <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                            ) : (
                                <path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                            )}
                        </svg>
                    </button>
                ) : (
                    <span className="khda-thread-row__chevron-spacer" />
                )}

                {/* Content area */}
                <div className="khda-thread-row__content">
                    {/* Row 1: Subject + indicators */}
                    <div className="khda-thread-row__row1">
                        <span className="khda-thread-row__subject" title={latestEmail.subject}>
                            {latestEmail.subject || t.noSubject}
                        </span>
                        <span className="khda-thread-row__indicators">
                            {isMulti && (
                                <span className="khda-thread-row__count">
                                    {count}
                                </span>
                            )}
                            {isReply && (
                                <svg className="khda-thread-row__icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>
                                </svg>
                            )}
                            {thread.hasAttachment && (
                                <svg className="khda-thread-row__icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                                </svg>
                            )}
                            {thread.hasUnread && (
                                <span className="khda-thread-row__unread-dot" />
                            )}
                            {!readOnly && (
                                <button
                                    className="khda-thread-row__tag-btn"
                                    onClick={e => {
                                        e.stopPropagation();
                                        onLabelEmail(latestEmail.id);
                                    }}
                                    type="button"
                                    title={t.assignLabel}
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/>
                                        <line x1="7" y1="7" x2="7.01" y2="7"/>
                                    </svg>
                                </button>
                            )}
                        </span>
                    </div>

                    {/* Row 2: Sender + date */}
                    <div className="khda-thread-row__row2">
                        <span className="khda-thread-row__sender" title={latestEmail.senderEmail || latestEmail.sender}>
                            {latestEmail.sender || latestEmail.senderEmail}
                        </span>
                        <span className="khda-thread-row__date">{formatThreadDate(latestEmail.date)}</span>
                    </div>

                    {/* Row 3: Preview */}
                    <div className="khda-thread-row__preview">{latestEmail.preview}</div>
                </div>
            </div>

            {/* ── Expanded children ── */}
            {isMulti && expanded && (
                <div className="khda-thread-row__children">
                    {emails.map(email => (
                        <div
                            key={email.id}
                            className={`khda-thread-row__child ${email.id === selectedEmailId ? "khda-thread-row__child--active" : ""} ${!email.isRead ? "khda-thread-row__child--unread" : ""}`}
                            onClick={() => onSelectEmail(email.id)}
                            role="option"
                            aria-selected={email.id === selectedEmailId}
                            tabIndex={0}
                            onKeyDown={e => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    onSelectEmail(email.id);
                                }
                            }}
                        >
                            <div className="khda-thread-row__child-row1">
                                <span className="khda-thread-row__child-sender" title={email.senderEmail || email.sender}>
                                    {email.sender || email.senderEmail}
                                </span>
                                <span className="khda-thread-row__child-indicators">
                                    {email.hasAttachment && (
                                        <svg className="khda-thread-row__icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                                        </svg>
                                    )}
                                    <span className="khda-thread-row__child-date">{formatThreadDate(email.date)}</span>
                                </span>
                            </div>
                            <div className="khda-thread-row__child-preview">{email.preview}</div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
