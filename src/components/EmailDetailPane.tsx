import { ReactElement, useState, useMemo, useEffect, useCallback } from "react";
import { EmailItem, AttachmentItem, LabelChip } from "../utils/emailMapper";
import { sanitizeHtml, CidMap } from "../utils/htmlSanitizer";
import { AttachmentTile } from "./AttachmentTile";
import { Translations } from "../utils/i18n";

export interface EmailDetailPaneProps {
    email: EmailItem;
    attachments: AttachmentItem[];
    cidMap?: CidMap;
    threadEmails?: EmailItem[];
    threadLabels?: Record<string, LabelChip[]>;
    readOnly?: boolean;
    t: Translations;
    onReply: () => void;
    onForward: () => void;
    onLabel: () => void;
    onLabelThreadEmail?: (emailId: string) => void;
    onRemoveLabel: (label: LabelChip) => void;
    onRemoveThreadLabel?: (emailId: string, label: LabelChip) => void;
    onDownloadAttachment: (attachmentId: string) => void;
    onDownloadAllAttachments: () => void;
    onBack: () => void;
    /** Called when expanding a thread card — triggers email selection + data fetch */
    onSelectThreadEmail?: (emailId: string) => void;
}

/**
 * EmailDetailPane — right panel read mode matching the KHDA design.
 *
 * When an email belongs to a conversation thread, ALL emails in the thread
 * (including the selected one) are rendered as independent, collapsible card
 * boxes.  The selected/latest email is expanded by default; others collapsed.
 */
export function EmailDetailPane({
    email,
    attachments,
    cidMap,
    threadEmails,
    threadLabels,
    readOnly,
    t,
    onReply,
    onForward,
    onLabel: _onLabel,
    onLabelThreadEmail,
    onRemoveLabel,
    onRemoveThreadLabel,
    onDownloadAttachment,
    onDownloadAllAttachments,
    onBack,
    onSelectThreadEmail
}: EmailDetailPaneProps): ReactElement {
    const thread = threadEmails ?? [];
    const hasThread = thread.length > 0;

    // Build a unified list of all conversation emails,
    // ordered newest-first (most recent at the top).
    const allConversationEmails: EmailItem[] = useMemo(() => {
        if (!hasThread) return [email];
        const combined = [email, ...thread];
        combined.sort((a, b) => b.date.getTime() - a.date.getTime());
        return combined;
    }, [email, thread, hasThread]);

    // The selected (clicked) email starts expanded — like Outlook's reading pane.
    const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set([email.id]));

    // When the selected email changes (via left list click), ensure it's expanded
    useEffect(() => {
        setExpandedIds(prev => {
            if (prev.has(email.id)) return prev;
            const next = new Set(prev);
            next.add(email.id);
            return next;
        });
    }, [email.id]);

    // Toggle expand/collapse — when expanding a non-selected card, also select it
    const handleToggle = useCallback((id: string) => {
        setExpandedIds(prev => {
            const isCurrentlyExpanded = prev.has(id);
            const next = new Set(prev);
            if (isCurrentlyExpanded) {
                next.delete(id);
            } else {
                next.add(id);
                // Expanding a card → also select it to load its body/attachments
                if (id !== email.id && onSelectThreadEmail) {
                    onSelectThreadEmail(id);
                }
            }
            return next;
        });
    }, [email.id, onSelectThreadEmail]);

    const expandAll = () => setExpandedIds(new Set(allConversationEmails.map(e => e.id)));
    const collapseAll = () => setExpandedIds(new Set());

    // ── If NOT a thread: render the old single-email layout ──
    if (!hasThread) {
        return (
            <SingleEmailView
                email={email}
                attachments={attachments}
                cidMap={cidMap}
                readOnly={readOnly}
                t={t}
                onReply={onReply}
                onForward={onForward}
                onRemoveLabel={onRemoveLabel}
                onDownloadAttachment={onDownloadAttachment}
                onDownloadAllAttachments={onDownloadAllAttachments}
                onBack={onBack}
            />
        );
    }

    // ── Thread view: collapsible card boxes ──
    return (
        <div className="khda-detail-pane" role="main" aria-label="Email details">
            {/* Back button for narrow screens */}
            <button
                className="khda-detail-pane__back"
                onClick={onBack}
                type="button"
                aria-label={t.backToEmailList}
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
                {t.back}
            </button>

            {/* Subject — shared across the conversation */}
            <h2 className="khda-detail-pane__subject">{email.subject || t.noSubject}</h2>

            {/* Label chips from the selected email */}
            {email.labels.length > 0 && (
                <div className="khda-detail-pane__labels">
                    {email.labels.map((label, idx) => (
                        <span
                            key={`${label.type}-${label.id}-${idx}`}
                            className={`khda-detail-label-chip khda-detail-label-chip--${label.type}`}
                        >
                            {label.name}
                            {!readOnly && (
                                <button
                                    className="khda-detail-label-chip__remove"
                                    onClick={() => onRemoveLabel(label)}
                                    aria-label={`Remove label ${label.name}`}
                                    type="button"
                                >
                                    &times;
                                </button>
                            )}
                        </span>
                    ))}
                </div>
            )}

            {/* Thread bar: message count + expand all / collapse all */}
            <div className="khda-thread-bar">
                <div className="khda-thread-bar__info">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                    </svg>
                    <span>{allConversationEmails.length} messages in this conversation</span>
                </div>
                <div className="khda-thread-bar__actions">
                    <button className="khda-thread-bar__btn" onClick={expandAll} type="button">
                        Expand All
                    </button>
                    <button className="khda-thread-bar__btn" onClick={collapseAll} type="button">
                        Collapse All
                    </button>
                </div>
            </div>

            {/* All conversation emails as card boxes */}
            <div className="khda-thread-cards">
                {allConversationEmails.map((msg) => {
                    const isSelected = msg.id === email.id;
                    const isExpanded = expandedIds.has(msg.id);

                    return (
                        <ThreadMessageCard
                            key={msg.id}
                            email={msg}
                            isSelected={isSelected}
                            isExpanded={isExpanded}
                            readOnly={readOnly}
                            effectiveLabels={threadLabels?.[msg.id] ?? email.labels}
                            attachments={isSelected ? attachments : []}
                            cidMap={cidMap}
                            t={t}
                            onToggle={() => handleToggle(msg.id)}
                            onReply={onReply}
                            onForward={onForward}
                            onLabelEmail={onLabelThreadEmail ? () => onLabelThreadEmail(msg.id) : undefined}
                            onRemoveLabel={isSelected ? onRemoveLabel : undefined}
                            onRemoveThreadLabel={!isSelected && onRemoveThreadLabel ? (label: LabelChip) => onRemoveThreadLabel(msg.id, label) : undefined}
                            onDownloadAttachment={isSelected ? onDownloadAttachment : undefined}
                            onDownloadAllAttachments={isSelected ? onDownloadAllAttachments : undefined}
                        />
                    );
                })}
            </div>
        </div>
    );
}


// ─────────────────────────────────────────────────────────────
// Single Email View (no thread)
// ─────────────────────────────────────────────────────────────
interface SingleEmailViewProps {
    email: EmailItem;
    attachments: AttachmentItem[];
    cidMap?: CidMap;
    readOnly?: boolean;
    t: Translations;
    onReply: () => void;
    onForward: () => void;
    onRemoveLabel: (label: LabelChip) => void;
    onDownloadAttachment: (attachmentId: string) => void;
    onDownloadAllAttachments: () => void;
    onBack: () => void;
}

function SingleEmailView({
    email,
    attachments,
    cidMap,
    readOnly,
    t,
    onReply,
    onForward,
    onRemoveLabel,
    onDownloadAttachment,
    onDownloadAllAttachments,
    onBack
}: SingleEmailViewProps): ReactElement {
    const sanitizedBody = sanitizeHtml(email.bodyHtml, cidMap);
    const senderInitials = getSenderInitials(email.sender);
    const dateStr = formatDetailDate(email.date, t);

    return (
        <div className="khda-detail-pane" role="main" aria-label="Email details">
            <button
                className="khda-detail-pane__back"
                onClick={onBack}
                type="button"
                aria-label={t.backToEmailList}
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
                {t.back}
            </button>

            <h2 className="khda-detail-pane__subject">{email.subject || t.noSubject}</h2>

            {email.labels.length > 0 && (
                <div className="khda-detail-pane__labels">
                    {email.labels.map((label, idx) => (
                        <span
                            key={`${label.type}-${label.id}-${idx}`}
                            className={`khda-detail-label-chip khda-detail-label-chip--${label.type}`}
                        >
                            {label.name}
                            {!readOnly && (
                                <button
                                    className="khda-detail-label-chip__remove"
                                    onClick={() => onRemoveLabel(label)}
                                    aria-label={`Remove label ${label.name}`}
                                    type="button"
                                >
                                    &times;
                                </button>
                            )}
                        </span>
                    ))}
                </div>
            )}

            <div className="khda-detail-pane__sender-row">
                <div className="khda-detail-pane__avatar" aria-hidden="true">
                    {senderInitials}
                </div>
                <div className="khda-detail-pane__sender-info">
                    <span className="khda-detail-pane__sender-name">{email.sender}</span>
                    <span className="khda-detail-pane__sender-to">
                        {t.toPrefix}{formatRecipients(email.recipients)}
                    </span>
                </div>
                {!readOnly && (
                    <div className="khda-detail-pane__actions">
                        <button className="khda-detail-pane__action-btn" onClick={onReply} type="button">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>
                            </svg>
                            {t.reply}
                        </button>
                        <button className="khda-detail-pane__action-btn" onClick={onForward} type="button">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="15 17 20 12 15 7"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>
                            </svg>
                            {t.forward}
                        </button>
                    </div>
                )}
            </div>

            <div className="khda-detail-pane__date">{dateStr}</div>

            {attachments.length > 0 && (
                <div className="khda-detail-pane__attachments">
                    <div className="khda-detail-pane__attachments-header">
                        <span className="khda-detail-pane__attachments-count">
                            {t.attachmentFile(attachments.length)}
                        </span>
                        <button
                            className="khda-detail-pane__download-all"
                            onClick={onDownloadAllAttachments}
                            type="button"
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                <polyline points="7 10 12 15 17 10"/>
                                <line x1="12" y1="15" x2="12" y2="3"/>
                            </svg>
                            {t.downloadAll}
                        </button>
                    </div>
                    <div className="khda-detail-pane__attachments-grid">
                        {attachments.map(att => (
                            <AttachmentTile
                                key={att.id}
                                attachment={att}
                                onDownload={onDownloadAttachment}
                            />
                        ))}
                    </div>
                </div>
            )}

            <div
                className="khda-detail-pane__body"
                dangerouslySetInnerHTML={{ __html: sanitizedBody }}
            />
        </div>
    );
}


// ─────────────────────────────────────────────────────────────
// ThreadMessageCard — individual collapsible card for each email
// ─────────────────────────────────────────────────────────────
interface ThreadMessageCardProps {
    email: EmailItem;
    isSelected: boolean;
    isExpanded: boolean;
    readOnly?: boolean;
    effectiveLabels: LabelChip[];
    attachments: AttachmentItem[];
    cidMap?: CidMap;
    t: Translations;
    onToggle: () => void;
    onReply?: () => void;
    onForward?: () => void;
    onLabelEmail?: () => void;
    onRemoveLabel?: (label: LabelChip) => void;
    onRemoveThreadLabel?: (label: LabelChip) => void;
    onDownloadAttachment?: (attachmentId: string) => void;
    onDownloadAllAttachments?: () => void;
}

function ThreadMessageCard({
    email,
    isSelected,
    isExpanded,
    readOnly,
    effectiveLabels,
    attachments,
    cidMap,
    t,
    onToggle,
    onReply,
    onForward,
    onLabelEmail,
    onRemoveLabel,
    onRemoveThreadLabel,
    onDownloadAttachment,
    onDownloadAllAttachments
}: ThreadMessageCardProps): ReactElement {
    const initials = getSenderInitials(email.sender);
    const dateStr = formatDetailDate(email.date, t);
    // Strip quoted reply chains so each card shows only its own content
    const strippedBody = stripQuotedContent(email.bodyHtml);
    const sanitizedBody = sanitizeHtml(strippedBody, cidMap);
    const hasBody = sanitizedBody && sanitizedBody.trim().length > 10;

    const cardClasses = [
        "khda-thread-card",
        isSelected ? "khda-thread-card--selected" : "",
        isExpanded ? "khda-thread-card--expanded" : ""
    ].filter(Boolean).join(" ");

    return (
        <div className={cardClasses}>
            {/* Collapsed header — always visible */}
            <div
                className="khda-thread-card__header"
                onClick={onToggle}
                role="button"
                tabIndex={0}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggle(); } }}
                aria-expanded={isExpanded}
            >
                <div className="khda-thread-card__avatar">{initials}</div>
                <div className="khda-thread-card__meta">
                    <div className="khda-thread-card__meta-row1">
                        <span className="khda-thread-card__sender">{email.sender}</span>
                        <span className="khda-thread-card__date">{dateStr}</span>
                    </div>
                    {!isExpanded && (
                        <div className="khda-thread-card__preview">
                            {email.preview || ""}
                        </div>
                    )}
                    {!isExpanded && effectiveLabels.length > 0 && (
                        <div className="khda-thread-card__label-dots">
                            {effectiveLabels.map((lbl, idx) => (
                                <span
                                    key={`${lbl.type}-${idx}`}
                                    className={`khda-thread-card__label-dot khda-thread-card__label-dot--${lbl.type}`}
                                    title={lbl.name}
                                />
                            ))}
                        </div>
                    )}
                </div>
                <svg
                    className={`khda-thread-card__chevron ${isExpanded ? "khda-thread-card__chevron--open" : ""}`}
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                >
                    <polyline points="6 9 12 15 18 9"/>
                </svg>
            </div>

            {/* Expanded content */}
            {isExpanded && (
                <div className="khda-thread-card__body-wrap">
                    {/* Recipients */}
                    <div className="khda-thread-card__recipients">
                        <span className="khda-thread-card__recipients-label">{t.toPrefix}</span>
                        <span>{formatRecipients(email.recipients)}</span>
                    </div>

                    {/* Inherited/own label chips */}
                    {effectiveLabels.length > 0 && (
                        <div className="khda-thread-card__labels">
                            {effectiveLabels.map((label, idx) => (
                                <span
                                    key={`${label.type}-${label.id}-${idx}`}
                                    className={`khda-detail-label-chip khda-detail-label-chip--${label.type}`}
                                >
                                    {label.name}
                                    {!readOnly && isSelected && onRemoveLabel && (
                                        <button
                                            className="khda-detail-label-chip__remove"
                                            onClick={(e) => { e.stopPropagation(); onRemoveLabel(label); }}
                                            aria-label={`Remove label ${label.name}`}
                                            type="button"
                                        >
                                            &times;
                                        </button>
                                    )}
                                    {!readOnly && !isSelected && onRemoveThreadLabel && (
                                        <button
                                            className="khda-detail-label-chip__remove"
                                            onClick={(e) => { e.stopPropagation(); onRemoveThreadLabel(label); }}
                                            aria-label={`Remove label ${label.name}`}
                                            type="button"
                                        >
                                            &times;
                                        </button>
                                    )}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Attachments */}
                    {attachments.length > 0 && onDownloadAttachment && onDownloadAllAttachments && (
                        <div className="khda-detail-pane__attachments">
                            <div className="khda-detail-pane__attachments-header">
                                <span className="khda-detail-pane__attachments-count">
                                    {t.attachmentFile(attachments.length)}
                                </span>
                                <button
                                    className="khda-detail-pane__download-all"
                                    onClick={onDownloadAllAttachments}
                                    type="button"
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                        <polyline points="7 10 12 15 17 10"/>
                                        <line x1="12" y1="15" x2="12" y2="3"/>
                                    </svg>
                                    {t.downloadAll}
                                </button>
                            </div>
                            <div className="khda-detail-pane__attachments-grid">
                                {attachments.map(att => (
                                    <AttachmentTile
                                        key={att.id}
                                        attachment={att}
                                        onDownload={onDownloadAttachment}
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Email body — show sanitized HTML if available, otherwise preview text */}
                    {hasBody ? (
                        <div
                            className="khda-thread-card__body"
                            dangerouslySetInnerHTML={{ __html: sanitizedBody }}
                        />
                    ) : email.preview ? (
                        <div className="khda-thread-card__body">
                            <p>{email.preview}</p>
                        </div>
                    ) : null}

                    {/* Per-card actions */}
                    {!readOnly && (
                        <div className="khda-thread-card__footer">
                            {onReply && (
                                <button className="khda-thread-card__action-btn" onClick={onReply} type="button">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>
                                    </svg>
                                    {t.reply}
                                </button>
                            )}
                            {onForward && (
                                <button className="khda-thread-card__action-btn" onClick={onForward} type="button">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="15 17 20 12 15 7"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>
                                    </svg>
                                    {t.forward}
                                </button>
                            )}
                            {onLabelEmail && (
                                <button className="khda-thread-card__action-btn khda-thread-card__action-btn--label" onClick={(e) => { e.stopPropagation(); onLabelEmail(); }} type="button">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/>
                                        <line x1="7" y1="7" x2="7.01" y2="7"/>
                                    </svg>
                                    Label
                                </button>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}


// ─────────────────────────────────────────────────────────────
// Utility helpers
// ─────────────────────────────────────────────────────────────

/**
 * Strip quoted/forwarded reply chains from HTML email bodies.
 * Uses DOM parsing to safely remove quote containers without corrupting
 * surrounding HTML (e.g. table-based email signatures).
 *
 * NOTE: This is safe because the htmlSanitizer now uses transparent pixel
 * placeholders for unresolved CID images, so the DOM parser won't break
 * table layouts.
 */
function stripQuotedContent(html: string): string {
    if (!html) return "";

    try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
        const root = doc.body.firstElementChild;
        if (!root) return html;

        // 1. Remove all <blockquote> elements (Gmail, Outlook web, Apple Mail)
        root.querySelectorAll("blockquote").forEach(el => el.remove());

        // 2. Remove Gmail quote divs
        root.querySelectorAll('div.gmail_quote, div.gmail_extra').forEach(el => el.remove());

        // 3. Remove Outlook reply header divs
        root.querySelectorAll('#divRplyFwdMsg, #appendonsend').forEach(el => el.remove());

        // 4. Remove Mozilla cite prefix
        root.querySelectorAll('div.moz-cite-prefix').forEach(el => el.remove());

        // 5. Remove Outlook message header class
        root.querySelectorAll('.OutlookMessageHeader').forEach(el => el.remove());

        // 6. Remove "---------- Forwarded message ----------" marker and everything after it
        const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const forwardNodes: Element[] = [];
        let textNode: Node | null;
        while ((textNode = walker.nextNode())) {
            if (textNode.textContent && /^-{3,}\s*Forwarded message\s*-{3,}/i.test(textNode.textContent.trim())) {
                const parent = textNode.parentElement;
                if (parent && parent !== root) {
                    forwardNodes.push(parent);
                }
            }
        }
        for (const fwdNode of forwardNodes) {
            let sibling = fwdNode.nextElementSibling;
            while (sibling) {
                const next = sibling.nextElementSibling;
                sibling.remove();
                sibling = next;
            }
            fwdNode.remove();
        }

        // 7. Remove <hr> followed by "From:" header pattern (Outlook desktop)
        const hrs = root.querySelectorAll("hr");
        hrs.forEach(hr => {
            const nextEl = hr.nextElementSibling;
            if (nextEl) {
                const text = nextEl.textContent || "";
                if (/^\s*From:/i.test(text)) {
                    // Remove the hr and everything after it
                    let sib: Element | null = nextEl;
                    while (sib) {
                        const nxt: Element | null = sib.nextElementSibling;
                        sib.remove();
                        sib = nxt;
                    }
                    hr.remove();
                }
            }
        });

        return root.innerHTML;
    } catch {
        // If parsing fails, return original HTML unmodified
        return html;
    }
}

function getSenderInitials(sender: string): string {
    if (!sender) return "?";
    const parts = sender.replace(/@.*$/, "").split(/[\s.]+/);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return sender.substring(0, 2).toUpperCase();
}

function formatDetailDate(date: Date, t: Translations): string {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    const h = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const ampm = h >= 12 ? t.pm : t.am;
    const h12 = h % 12 || 12;
    return `${day}/${month}/${year}, ${String(h12).padStart(2, "0")}:${minutes}${ampm}`;
}

function formatRecipients(raw: string): string {
    if (!raw) return "";
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.map((r: { name?: string; email?: string }) => r.name || r.email || "").join(", ");
        }
    } catch {
        // Not JSON — return as-is
    }
    return raw;
}
