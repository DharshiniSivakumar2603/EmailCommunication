import { ReactElement } from "react";
import { EmailItem } from "../utils/emailMapper";
import { Translations } from "../utils/i18n";

export interface EmailListItemProps {
    email: EmailItem;
    isSelected: boolean;
    readOnly?: boolean;
    onSelect: (id: string) => void;
    onLabel: (id: string) => void;
    t: Translations;
}

/**
 * EmailListItem — single email row matching the KHDA design.
 * Layout: Subject + indicator icons + tag btn on line 1,
 *         Sender + date on line 2, Preview on line 3.
 */
export function EmailListItem({ email, isSelected, readOnly, onSelect, onLabel, t }: EmailListItemProps): ReactElement {
    const dateStr = formatEmailDate(email.date);
    const isReply = email.subject.startsWith("Re:") || email.subject.startsWith("RE:");
    const hasConversation = !!email.conversationId;
    const hasLabels = email.labels.length > 0;

    return (
        <div
            className={`khda-email-item ${isSelected ? "khda-email-item--selected" : ""} ${
                !email.isRead ? "khda-email-item--unread" : ""
            }`}
            onClick={() => onSelect(email.id)}
            onKeyDown={e => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(email.id);
                }
            }}
            role="option"
            aria-selected={isSelected}
            tabIndex={0}
        >
            {/* Row 1: Subject + indicator icons + tag button */}
            <div className="khda-email-item__row1">
                <span className="khda-email-item__subject" title={email.subject}>
                    {email.subject || t.noSubject}
                </span>
                <span className="khda-email-item__indicators">
                    {isReply && (
                        <svg className="khda-email-item__ind-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-label={t.reply}>
                            <polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>
                        </svg>
                    )}
                    {hasConversation && !isReply && (
                        <svg className="khda-email-item__ind-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-label={t.hasConversation}>
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                        </svg>
                    )}
                    {email.hasAttachment && (
                        <svg className="khda-email-item__ind-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label={t.hasAttachments}>
                            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                        </svg>
                    )}
                    {!email.isRead && (
                        <span className="khda-email-item__unread-dot" title={t.unread} aria-label={t.unread} />
                    )}
                    {hasLabels && (
                        <span className="khda-email-item__label-dot" title={t.hasLabels} aria-label={t.hasLabels} />
                    )}
                    {!readOnly && (
                        <button
                            className="khda-email-item__tag-btn"
                            onClick={e => {
                                e.stopPropagation();
                                onLabel(email.id);
                            }}
                            type="button"
                            title={t.assignLabel}
                            aria-label={`${t.assignLabel} ${email.subject}`}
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
            <div className="khda-email-item__row2">
                <span className="khda-email-item__sender" title={email.senderEmail || email.sender}>
                    {email.senderEmail || email.sender}
                </span>
                <span className="khda-email-item__date">{dateStr}</span>
            </div>

            {/* Row 3: Preview text */}
            <div className="khda-email-item__preview">{email.preview}</div>
        </div>
    );
}

/** Formats email date as DD/MM/YYYY to match KHDA design */
function formatEmailDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
}
