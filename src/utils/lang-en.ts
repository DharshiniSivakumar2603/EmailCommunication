/**
 * lang-en.ts
 *
 * English translations for the KHDA Email Center Widget.
 * Edit this file to change any English label shown in the widget.
 */
import { Translations } from "./i18n";

export const en: Translations = {
    // Top bar
    showingEmails: (count) => `Showing ${count} Emails`,
    createNewEmail: "Create New Email",

    // Folder tabs
    inbox: "Inbox",
    drafts: "Drafts",
    sentItems: "Sent Items",

    // Search
    search: "Search",
    clearSearch: "Clear search",

    // Email list
    noEmailsFound: "No emails found",
    noMatchingEmails: "No matching emails found",
    today: "Today",
    yesterday: "Yesterday",
    lastWeek: "Last Week",
    older: "Older",

    // Email list item
    noSubject: "(No Subject)",
    unread: "Unread",
    hasLabels: "Has labels",
    hasAttachments: "Has attachments",
    hasConversation: "Has conversation",
    reply: "Reply",
    assignLabel: "Assign label",

    // Detail pane
    back: "Back",
    backToEmailList: "Back to email list",
    toPrefix: "To : ",
    forward: "Forward",
    attachmentFile: (count) => `Attachment File (${count}) :`,
    downloadAll: "Download All",
    earlierMessages: (count) => `${count} earlier message${count > 1 ? "s" : ""} in this conversation`,
    selectEmailPrompt: "Select an email to view its details",

    // Label drawer
    labelEmail: "Label Email",
    close: "Close",
    subjectPrefix: "Subject : ",
    project: "Project",
    selectTheProject: "Select the Project",
    partner: "Partner",
    selectThePartner: "Select the Partner",
    account: "Assigned to",
    selectTheAccount: "Select Assignee",
    cancel: "Cancel",
    save: "Save",
    assignedToMe: "Assigned to Me",

    // Compose pane
    to: "To",
    cc: "Cc",
    bcc: "Bcc",
    subject: "Subject",
    enterSubject: "Enter subject...",
    body: "Body",
    bold: "Bold",
    italic: "Italic",
    underline: "Underline",
    format: "Format",
    alignLeft: "Align Left",
    alignCenter: "Align Center",
    alignRight: "Align Right",
    indent: "Indent",
    outdent: "Outdent",
    image: "Image",
    enterImageUrl: "Enter image URL:",
    link: "Link",
    enterLinkUrl: "Enter link URL:",
    more: "More",
    undo: "Undo",
    redo: "Redo",
    moreOptions: "More options",
    saveAsDraft: "Save As Draft",
    send: "Send",
    sendOptions: "Send options",
    addRecipients: "Add recipients...",

    // Loading
    loadingEmails: "Loading emails...",

    // Date format
    am: "AM",
    pm: "PM"
};
