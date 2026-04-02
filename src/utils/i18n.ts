/**
 * i18n.ts
 *
 * Internationalization support for the KHDA Email Center Widget.
 * Detects the current language from the Mendix session and provides
 * translated strings for Arabic (ar) and English (en) locales.
 *
 * Translation files:
 *   - lang-en.ts  — English labels (edit to change English text)
 *   - lang-ar.ts  — Arabic labels  (edit to change Arabic text)
 */

import { en } from "./lang-en";
import { ar } from "./lang-ar";

export type Lang = "en" | "ar";

/** Detect the current language from the Mendix runtime / page */
export function detectLanguage(): Lang {
    // Each method is wrapped in its own try/catch so that a failure in
    // one method does not prevent subsequent methods from running.

    // Method 1: document lang attribute (most reliable — set by Mendix runtime)
    try {
        const htmlLang = document.documentElement.lang;
        if (htmlLang && htmlLang.startsWith("ar")) return "ar";
    } catch { /* ignore */ }

    // Method 2: Mendix session locale (locale is an OBJECT with code & languageTag)
    try {
        const mx = (window as any).mx;
        const locale = mx?.session?.sessionData?.locale;
        if (locale) {
            if (typeof locale === "object") {
                if (locale.code && typeof locale.code === "string" && locale.code.startsWith("ar")) return "ar";
                if (locale.languageTag && typeof locale.languageTag === "string" && locale.languageTag.startsWith("ar")) return "ar";
            } else if (typeof locale === "string" && locale.startsWith("ar")) {
                return "ar";
            }
        }
    } catch { /* ignore */ }

    // Method 2b: Mendix UI config direction
    try {
        const mx = (window as any).mx;
        const direction = mx?.session?.sessionData?.uiconfig?.direction;
        if (direction === "rtl") return "ar";
    } catch { /* ignore */ }

    // Method 3: Mendix session getConfig
    try {
        const mx = (window as any).mx;
        const configLocale = mx?.session?.getConfig?.("locale");
        if (configLocale && typeof configLocale === "string" && configLocale.startsWith("ar")) return "ar";
    } catch { /* ignore */ }

    // Method 4: Check Mendix language setting via mx.session
    try {
        const mx = (window as any).mx;
        const userLang = mx?.session?.getUserAttribute?.("Language");
        if (userLang && (userLang.startsWith("ar") || userLang === "ar_SA" || userLang === "ar_AE")) return "ar";
    } catch { /* ignore */ }

    return "en";
}

/** All translatable strings used in the widget */
export interface Translations {
    // Top bar
    showingEmails: (count: number) => string;
    createNewEmail: string;

    // Folder tabs
    inbox: string;
    drafts: string;
    sentItems: string;

    // Search
    search: string;
    clearSearch: string;

    // Email list
    noEmailsFound: string;
    noMatchingEmails: string;
    today: string;
    yesterday: string;
    lastWeek: string;
    older: string;

    // Email list item
    noSubject: string;
    unread: string;
    hasLabels: string;
    hasAttachments: string;
    hasConversation: string;
    reply: string;
    assignLabel: string;

    // Detail pane
    back: string;
    backToEmailList: string;
    toPrefix: string;
    forward: string;
    attachmentFile: (count: number) => string;
    downloadAll: string;
    earlierMessages: (count: number) => string;
    selectEmailPrompt: string;

    // Label drawer
    labelEmail: string;
    close: string;
    subjectPrefix: string;
    project: string;
    selectTheProject: string;
    partner: string;
    selectThePartner: string;
    account: string;
    selectTheAccount: string;
    cancel: string;
    save: string;
    assignedToMe: string;

    // Compose pane
    to: string;
    cc: string;
    bcc: string;
    subject: string;
    enterSubject: string;
    body: string;
    bold: string;
    italic: string;
    underline: string;
    format: string;
    alignLeft: string;
    alignCenter: string;
    alignRight: string;
    indent: string;
    outdent: string;
    image: string;
    enterImageUrl: string;
    link: string;
    enterLinkUrl: string;
    more: string;
    undo: string;
    redo: string;
    moreOptions: string;
    saveAsDraft: string;
    send: string;
    sendOptions: string;
    addRecipients: string;

    // Loading
    loadingEmails: string;

    // Date format helpers
    am: string;
    pm: string;
}

const translations: Record<Lang, Translations> = { en, ar };

/** Get the translations for the given language */
export function getTranslations(lang: Lang): Translations {
    return translations[lang] || translations.en;
}

/** Check if the language is RTL */
export function isRTL(lang: Lang): boolean {
    return lang === "ar";
}
