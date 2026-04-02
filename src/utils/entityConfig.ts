/**
 * entityConfig.ts
 *
 * Single source of truth for all Mendix entity names, attribute names,
 * association names, and XPath query builders used by the widget.
 *
 * Module: PartnershipEmailManagement
 *
 * Domain Model Entities:
 *   - EmailCommunication    (emails)
 *   - EmailAttachment       (file attachments, extends System.FileDocument)
 *   - EmailRecipient        (To/CC/BCC recipients per email)
 *   - EmailContextLink      (project/partner/contact labels per email)
 *   - EmailWidgetContext     (widget UI state — singleton per session)
 *   - MailboxConfig          (mailbox settings)
 *
 * Enumerations:
 *   - ComposeMode           (New, Reply, Forward)
 *   - ContextType           (Project, Partner, Contact)
 *   - LinkSource            (Manual, Auto, etc.)
 *   - RecipientType         (To, Cc, Bcc)
 *   - SelectedFolder        (Inbox, Drafts, Sent)
 *   - Status                (Received, Sent, Draft, Pending, Failed)
 */

// ==================== MODULE ====================

export const MODULE = "PartnershipEmailManagement";

// ==================== ENTITY NAMES ====================

export const ENTITY = {
    EmailCommunication: `${MODULE}.EmailCommunication`,
    EmailAttachment: `${MODULE}.EmailAttachment`,
    EmailRecipient: `${MODULE}.EmailRecipient`,
    EmailContextLink: `${MODULE}.EmailContextLink`,
    EmailWidgetContext: `${MODULE}.EmailWidgetContext`,
    MailboxConfig: `${MODULE}.MailboxConfig`
} as const;

// ==================== ASSOCIATION NAMES ====================

export const ASSOC = {
    /** EmailAttachment → EmailCommunication */
    Attachment_Email: `${MODULE}.EmailAttachment_EmailCommunication`,
    /** EmailRecipient → EmailCommunication */
    Recipient_Email: `${MODULE}.EmailRecipient_EmailCommunication`,
    /** EmailContextLink → EmailCommunication */
    ContextLink_Email: `${MODULE}.EmailContextLink_EmailCommunication`,
    /** EmailContextLink → Contact */
    ContextLink_Contact: `${MODULE}.EmailContextLink_Contact`,
    /** EmailContextLink → Partner */
    ContextLink_Partner: `${MODULE}.EmailContextLink_Partner`,
    /** EmailContextLink → Project */
    ContextLink_Project: `${MODULE}.EmailContextLink_Project`,
    /** EmailContextLink → Account */
    ContextLink_Account: `${MODULE}.EmailContextLink_Account`
} as const;

// ==================== ATTRIBUTE NAMES ====================

/** EmailCommunication entity attributes */
export const EMAIL_ATTR = {
    Subject: "Subject",
    BodyHtml: "BodyHtml",
    BodyText: "BodyText",
    FromEmail: "FromEmail",
    FromName: "FromName",
    ToDisplay: "ToDisplay",
    CcDisplay: "CcDisplay",
    ConversationId: "ConversationId",
    InternetMessageId: "InternetMessageId",
    GraphMessageId: "GraphMessageId",
    SentDateTime: "SentDateTime",
    ReceivedDateTime: "ReceivedDateTime",
    IsIncoming: "IsIncoming",
    IsDraft: "IsDraft",
    IsProjectRelated: "IsProjectRelated",
    Status: "Status",
    PreviewText: "PreviewText",
    HasAttachments: "HasAttachments"
} as const;

/** EmailAttachment entity attributes */
export const ATTACHMENT_ATTR = {
    FileName: "FileName",
    ContentType: "ContentType",
    FileSize: "FileSize",
    GraphAttachmentId: "GraphAttachmentId",
    IsInline: "IsInline"
} as const;

/** EmailRecipient entity attributes */
export const RECIPIENT_ATTR = {
    RecipientType: "RecipientType",
    DisplayName: "DisplayName",
    EmailAddress: "EmailAddress"
} as const;

/** EmailContextLink entity attributes */
export const CONTEXT_LINK_ATTR = {
    ContextType: "ContextType",
    LinkSource: "LinkSource",
    IsPrimary: "IsPrimary",
    Remarks: "Remarks"
} as const;

/** EmailWidgetContext entity attributes (widget UI state) */
export const WIDGET_CTX_ATTR = {
    ContextType: "ContextType",
    SelectedFolder: "SelectedFolder",
    SearchText: "SearchText",
    SelectedEmailId: "SelectedEmailId",
    SelectedProjectId: "SelectedProjectId",
    SelectedPartnerId: "SelectedPartnerId",
    SelectedContactId: "SelectedContactId",
    SelectedAccountId: "SelectedAccountId",
    SelectedAttachmentId: "SelectedAttachmentId",
    ComposeMode: "ComposeMode",
    DraftToJson: "DraftToJson",
    DraftCcJson: "DraftCcJson",
    DraftBccJson: "DraftBccJson",
    DraftSubject: "DraftSubject",
    DraftBodyHtml: "DraftBodyHtml"
} as const;

/** MailboxConfig entity attributes */
export const MAILBOX_ATTR = {
    MailboxAddress: "MailboxAddress",
    DefaultCcAddress: "DefaultCcAddress",
    AutoIncludeDefaultCC: "AutoIncludeDefaultCC",
    IsActive: "IsActive"
} as const;

// ==================== ENUMERATION VALUES ====================

export const ENUM_COMPOSE_MODE = {
    New: "New",
    Reply: "Reply",
    Forward: "Forward"
} as const;

export const ENUM_CONTEXT_TYPE = {
    Project: "Project",
    Partner: "Partner",
    Contact: "Contact",
    Account: "Account"
} as const;

export const ENUM_RECIPIENT_TYPE = {
    To: "To",
    Cc: "Cc",
    Bcc: "Bcc"
} as const;

export const ENUM_SELECTED_FOLDER = {
    Inbox: "Inbox",
    Drafts: "Drafts",
    Sent: "Sent"
} as const;

export const ENUM_STATUS = {
    Received: "Received",
    Sent: "Sent",
    Draft: "Draft",
    Pending: "Pending",
    Failed: "Failed"
} as const;

// ==================== XPATH BUILDERS ====================

/** All emails (no folder filter) */
export function xpathAllEmails(): string {
    return `//${ENTITY.EmailCommunication}`;
}

/** Emails filtered by folder */
export function xpathEmailsByFolder(folder: string): string {
    switch (folder.toLowerCase()) {
        case "inbox":
            return `//${ENTITY.EmailCommunication}[${EMAIL_ATTR.IsIncoming} = true and ${EMAIL_ATTR.IsDraft} = false]`;
        case "drafts":
            return `//${ENTITY.EmailCommunication}[${EMAIL_ATTR.IsDraft} = true]`;
        case "sent":
            return `//${ENTITY.EmailCommunication}[${EMAIL_ATTR.IsIncoming} = false and ${EMAIL_ATTR.IsDraft} = false]`;
        default:
            return `//${ENTITY.EmailCommunication}`;
    }
}

/** Attachments for a specific email */
export function xpathAttachmentsByEmail(emailGuid: string): string {
    return `//${ENTITY.EmailAttachment}[${ASSOC.Attachment_Email} = '${emailGuid}']`;
}

/** Recipients for a specific email */
export function xpathRecipientsByEmail(emailGuid: string): string {
    return `//${ENTITY.EmailRecipient}[${ASSOC.Recipient_Email} = '${emailGuid}']`;
}

/** Context links (labels) for a specific email */
export function xpathContextLinksByEmail(emailGuid: string): string {
    return `//${ENTITY.EmailContextLink}[${ASSOC.ContextLink_Email} = '${emailGuid}']`;
}

/** All recipients (for contact picker in compose) */
export function xpathAllRecipients(): string {
    return `//${ENTITY.EmailRecipient}`;
}

/** The singleton widget context object */
export function xpathWidgetContext(): string {
    return `//${ENTITY.EmailWidgetContext}`;
}

/** Active mailbox config */
export function xpathActiveMailbox(): string {
    return `//${ENTITY.MailboxConfig}[${MAILBOX_ATTR.IsActive} = true]`;
}

// ==================== Label Drawer Data Sources ====================

/** All Partners (for label drawer dropdown) */
export function xpathAllPartners(): string {
    return `//PartnerHub.Partners`;
}

/** All Projects (for label drawer dropdown) */
export function xpathAllProjects(): string {
    return `//PartnerHub.Project`;
}

/** Accounts filtered by UserRole (BusinessAdmin or KHDAPartnershipUser) for label drawer dropdown */
export function xpathAllAccounts(): string {
    return `//Administration.Account[System.UserRoles/System.UserRole[Name = 'BusinessAdmin' or Name = 'KHDAPartnershipUser']]`;
}

// ==================== CONTEXT-FILTERED QUERIES (for read-only screens) ====================
// Two-step approach: first query EmailContextLink objects, then fetch their
// associated emails by GUID. The old reverse-association XPath caused
// Internal Server Error in Mendix runtime.

/** Context links for a specific Partner (step 1 — get links, then read email GUIDs) */
export function xpathContextLinksByPartner(partnerGuid: string): string {
    return `//${ENTITY.EmailContextLink}[ContextType = 'Partner'][${ASSOC.ContextLink_Partner} = '${partnerGuid}']`;
}

/** Context links for a specific Project (step 1 — get links, then read email GUIDs) */
export function xpathContextLinksByProject(projectGuid: string): string {
    return `//${ENTITY.EmailContextLink}[ContextType = 'Project'][${ASSOC.ContextLink_Project} = '${projectGuid}']`;
}

/** Context links for a specific Account (step 1 — get links, then read email GUIDs) */
export function xpathContextLinksByAccount(accountGuid: string): string {
    return `//${ENTITY.EmailContextLink}[ContextType = 'Account'][${ASSOC.ContextLink_Account} = '${accountGuid}']`;
}
