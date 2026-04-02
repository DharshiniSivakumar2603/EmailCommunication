/**
 * threadGrouping.ts
 *
 * Groups emails by conversationId into conversation threads.
 * Used by EmailListPane to render Outlook-style grouped thread rows.
 */
import { EmailItem } from "./emailMapper";

export interface ConversationThread {
    /** Shared conversation ID — or the single email's ID for standalone messages */
    conversationId: string;
    /** Newest email in the thread — displayed in the collapsed row */
    latestEmail: EmailItem;
    /** All emails in the thread, sorted newest-first */
    emails: EmailItem[];
    /** Total email count */
    count: number;
    /** True if any email in the thread is unread */
    hasUnread: boolean;
    /** True if any email in the thread has an attachment */
    hasAttachment: boolean;
    /** True if any email in the thread has labels */
    hasLabels: boolean;
}

/**
 * Groups an array of emails into conversation threads.
 * - Emails sharing the same non-empty `conversationId` are grouped together.
 * - Emails without a conversationId become single-email threads.
 * - Threads are sorted by the latest email date (newest first).
 */
export function groupByConversation(emails: EmailItem[]): ConversationThread[] {
    const threadMap = new Map<string, EmailItem[]>();

    for (const email of emails) {
        // Use conversationId if available, otherwise use email.id as a unique key
        const key = email.conversationId || `__single_${email.id}`;
        const existing = threadMap.get(key);
        if (existing) {
            existing.push(email);
        } else {
            threadMap.set(key, [email]);
        }
    }

    const threads: ConversationThread[] = [];

    for (const [convId, threadEmails] of threadMap.entries()) {
        // Sort newest first within each thread
        threadEmails.sort((a, b) => b.date.getTime() - a.date.getTime());

        const latestEmail = threadEmails[0];

        threads.push({
            conversationId: convId,
            latestEmail,
            emails: threadEmails,
            count: threadEmails.length,
            hasUnread: threadEmails.some(e => !e.isRead),
            hasAttachment: threadEmails.some(e => e.hasAttachment),
            hasLabels: threadEmails.some(e => e.labels.length > 0)
        });
    }

    // Sort threads by latest email date, newest first
    threads.sort((a, b) => b.latestEmail.date.getTime() - a.latestEmail.date.getTime());

    return threads;
}
