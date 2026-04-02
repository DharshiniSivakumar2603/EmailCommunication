/**
 * emailMapper.ts
 *
 * Maps MxObject instances into plain TypeScript objects for React components.
 * All attribute names come from entityConfig.ts.
 */
import { MxObject, mxGetStr, mxGetBool, mxGetDate, mxGetNum } from "./mxDataHelper";
import {
    EMAIL_ATTR, ATTACHMENT_ATTR, RECIPIENT_ATTR, CONTEXT_LINK_ATTR,
    ENUM_CONTEXT_TYPE, ENUM_STATUS
} from "./entityConfig";

// ==================== Interfaces ====================

export interface EmailItem {
    id: string;
    guid: string;
    subject: string;
    sender: string;
    senderEmail: string;
    preview: string;
    date: Date;
    hasAttachment: boolean;
    isRead: boolean;
    labels: LabelChip[];
    recipients: string;
    cc: string;
    bodyHtml: string;
    folder: string;
    isDraft: boolean;
    isIncoming: boolean;
    conversationId: string;
}

export interface LabelChip {
    type: "project" | "partner" | "contact" | "account";
    id: string;
    name: string;
}

export interface AttachmentItem {
    id: string;
    guid: string;
    name: string;
    size: string;
    contentType: string;
    isInline: boolean;
}

export interface RecipientItem {
    type: string;
    displayName: string;
    emailAddress: string;
}

export interface ContextLinkItem {
    guid: string;
    contextType: string;
    linkSource: string;
    isPrimary: boolean;
    remarks: string;
}

export interface SelectOption {
    id: string;
    name: string;
    email?: string;
}

// ==================== Mappers ====================

/**
 * EmailCommunication MxObject → EmailItem
 */
export function mapEmailFromMxObject(obj: MxObject): EmailItem {
    const isIncoming = mxGetBool(obj, EMAIL_ATTR.IsIncoming);
    const isDraft = mxGetBool(obj, EMAIL_ATTR.IsDraft);
    const status = mxGetStr(obj, EMAIL_ATTR.Status);

    let folder = "Inbox";
    if (isDraft) folder = "Drafts";
    else if (!isIncoming) folder = "Sent";

    // Received emails are "read" once opened (status stays Received);
    // Sent emails are always considered read; Drafts are not.
    const isRead = status === ENUM_STATUS.Sent || status === ENUM_STATUS.Received;

    return {
        id: obj.getGuid(),
        guid: obj.getGuid(),
        subject: mxGetStr(obj, EMAIL_ATTR.Subject),
        sender: mxGetStr(obj, EMAIL_ATTR.FromName) || mxGetStr(obj, EMAIL_ATTR.FromEmail),
        senderEmail: mxGetStr(obj, EMAIL_ATTR.FromEmail),
        preview: mxGetStr(obj, EMAIL_ATTR.PreviewText),
        date: isIncoming
            ? mxGetDate(obj, EMAIL_ATTR.ReceivedDateTime)
            : mxGetDate(obj, EMAIL_ATTR.SentDateTime),
        hasAttachment: mxGetBool(obj, EMAIL_ATTR.HasAttachments),
        isRead,
        labels: [],
        recipients: mxGetStr(obj, EMAIL_ATTR.ToDisplay),
        cc: mxGetStr(obj, EMAIL_ATTR.CcDisplay),
        bodyHtml: mxGetStr(obj, EMAIL_ATTR.BodyHtml),
        folder,
        isDraft,
        isIncoming,
        conversationId: mxGetStr(obj, EMAIL_ATTR.ConversationId)
    };
}

/**
 * EmailAttachment MxObject → AttachmentItem
 */
export function mapAttachmentFromMxObject(obj: MxObject): AttachmentItem {
    // Try custom FileSize attribute first, then fall back to System.FileDocument's Size attribute
    let fileSize = mxGetNum(obj, ATTACHMENT_ATTR.FileSize);
    if (fileSize === 0) {
        fileSize = mxGetNum(obj, "Size");
    }
    return {
        id: obj.getGuid(),
        guid: obj.getGuid(),
        name: mxGetStr(obj, ATTACHMENT_ATTR.FileName),
        size: formatFileSize(fileSize),
        contentType: mxGetStr(obj, ATTACHMENT_ATTR.ContentType),
        isInline: mxGetBool(obj, ATTACHMENT_ATTR.IsInline)
    };
}

/**
 * EmailRecipient MxObject → RecipientItem
 */
export function mapRecipientFromMxObject(obj: MxObject): RecipientItem {
    return {
        type: mxGetStr(obj, RECIPIENT_ATTR.RecipientType),
        displayName: mxGetStr(obj, RECIPIENT_ATTR.DisplayName),
        emailAddress: mxGetStr(obj, RECIPIENT_ATTR.EmailAddress)
    };
}

/**
 * EmailContextLink MxObject → ContextLinkItem
 */
export function mapContextLinkFromMxObject(obj: MxObject): ContextLinkItem {
    return {
        guid: obj.getGuid(),
        contextType: mxGetStr(obj, CONTEXT_LINK_ATTR.ContextType),
        linkSource: mxGetStr(obj, CONTEXT_LINK_ATTR.LinkSource),
        isPrimary: mxGetBool(obj, CONTEXT_LINK_ATTR.IsPrimary),
        remarks: mxGetStr(obj, CONTEXT_LINK_ATTR.Remarks)
    };
}

/**
 * Convert EmailContextLink items into LabelChip array for display.
 */
export function contextLinksToLabels(links: ContextLinkItem[]): LabelChip[] {
    return links.map(link => ({
        type: mapContextTypeToLabelType(link.contextType),
        id: link.guid,
        name: `${link.contextType}${link.remarks ? `: ${link.remarks}` : ""}`
    }));
}

function mapContextTypeToLabelType(contextType: string): "project" | "partner" | "contact" | "account" {
    if (contextType === ENUM_CONTEXT_TYPE.Project) return "project";
    if (contextType === ENUM_CONTEXT_TYPE.Partner) return "partner";
    if (contextType === ENUM_CONTEXT_TYPE.Account) return "account";
    return "contact";
}

function formatFileSize(bytes: number): string {
    if (bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const size = (bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0);
    return `${size} ${units[i] || "B"}`;
}
