/**
 * lang-ar.ts
 *
 * Arabic translations for the KHDA Email Center Widget.
 * Edit this file to change any Arabic label shown in the widget.
 */
import { Translations } from "./i18n";

export const ar: Translations = {
    // Top bar
    showingEmails: (count) => `عرض ${count} رسائل`,
    createNewEmail: "إنشاء بريد جديد",

    // Folder tabs
    inbox: "البريد الوارد",
    drafts: "المسودات",
    sentItems: "العناصر المرسلة",

    // Search
    search: "بحث",
    clearSearch: "مسح البحث",

    // Email list
    noEmailsFound: "لم يتم العثور على رسائل",
    noMatchingEmails: "لم يتم العثور على رسائل مطابقة",
    today: "اليوم",
    yesterday: "أمس",
    lastWeek: "الأسبوع الماضي",
    older: "أقدم",

    // Email list item
    noSubject: "(بدون موضوع)",
    unread: "غير مقروء",
    hasLabels: "تحتوي على تصنيفات",
    hasAttachments: "تحتوي على مرفقات",
    hasConversation: "تحتوي على محادثة",
    reply: "رد",
    assignLabel: "تعيين تصنيف",

    // Detail pane
    back: "رجوع",
    backToEmailList: "العودة إلى قائمة البريد",
    toPrefix: "إلى : ",
    forward: "إعادة توجيه",
    attachmentFile: (count) => `ملف مرفق (${count}) :`,
    downloadAll: "تحميل الكل",
    earlierMessages: (count) => `${count} رسالة سابقة في هذه المحادثة`,
    selectEmailPrompt: "حدد بريدًا إلكترونيًا لعرض تفاصيله",

    // Label drawer
    labelEmail: "تصنيف البريد",
    close: "إغلاق",
    subjectPrefix: "الموضوع : ",
    project: "المشروع",
    selectTheProject: "اختر المشروع",
    partner: "الشريك",
    selectThePartner: "اختر الشريك",
    account: "مسند إلى",
    selectTheAccount: "اختر المسؤول",
    cancel: "إلغاء",
    save: "حفظ",
    assignedToMe: "المسندة إليّ",

    // Compose pane
    to: "إلى",
    cc: "نسخة",
    bcc: "نسخة مخفية",
    subject: "الموضوع",
    enterSubject: "أدخل الموضوع...",
    body: "النص",
    bold: "غامق",
    italic: "مائل",
    underline: "تسطير",
    format: "تنسيق",
    alignLeft: "محاذاة لليسار",
    alignCenter: "محاذاة للوسط",
    alignRight: "محاذاة لليمين",
    indent: "مسافة بادئة",
    outdent: "إزالة المسافة البادئة",
    image: "صورة",
    enterImageUrl: "أدخل رابط الصورة:",
    link: "رابط",
    enterLinkUrl: "أدخل الرابط:",
    more: "المزيد",
    undo: "تراجع",
    redo: "إعادة",
    moreOptions: "خيارات إضافية",
    saveAsDraft: "حفظ كمسودة",
    send: "إرسال",
    sendOptions: "خيارات الإرسال",
    addRecipients: "أضف مستلمين...",

    // Loading
    loadingEmails: "جاري تحميل الرسائل...",

    // Date format
    am: "ص",
    pm: "م"
};
