import { ReactElement, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { KHDAEmailCenterWidgetContainerProps, ScreenModeEnum } from "../typings/KHDAEmailCenterWidgetProps";
import { EmailListPane } from "./components/EmailListPane";
import { EmailDetailPane } from "./components/EmailDetailPane";
import { EmailComposePane } from "./components/EmailComposePane";
import { EmailLabelDrawer } from "./components/EmailLabelDrawer";
import { FolderType } from "./components/FolderTabs";
import {
    useEmailList,
    useAttachmentList,
    useContextLinks,
    useWidgetContext,
    useRefreshTrigger,
    mxDataQuery,
    mxDataGet,
    mxDataAction,
    mxGetStr,
    MxObject
} from "./utils/mxDataHelper";
import {
    EMAIL_ATTR, RECIPIENT_ATTR, ASSOC, CONTEXT_LINK_ATTR,
    xpathAllRecipients, xpathAllPartners, xpathAllProjects, xpathAllAccounts
} from "./utils/entityConfig";
import {
    mapEmailFromMxObject,
    mapAttachmentFromMxObject,
    mapContextLinkFromMxObject,
    contextLinksToLabels,
    EmailItem,
    AttachmentItem,
    SelectOption,
    LabelChip
} from "./utils/emailMapper";
import { WIDGET_CTX_ATTR } from "./utils/entityConfig";
import { detectLanguage, getTranslations, isRTL, Lang } from "./utils/i18n";

import "./ui/KHDAEmailCenterWidget.css";

/**
 * KHDAEmailCenterWidget — Main entry point for the KHDA Email Hub.
 *
 * All entity names, attributes, and XPath queries are defined in entityConfig.ts.
 * Widget only needs ActionValue props — all state and data is accessed via mx.data.
 */
export function KHDAEmailCenterWidget(props: KHDAEmailCenterWidgetContainerProps): ReactElement {
    // ==================== SCREEN MODE ====================
    const screenMode: ScreenModeEnum = props.screenMode ?? "Master";
    const readOnly = screenMode !== "Master";
    const contextGuid = props.contextObject?.items?.[0]?.id ?? "";

    // ==================== WIDGET CONTEXT (reads/writes EmailWidgetContext entity) ====================
    const { ctx, setCtx, setCtxMulti } = useWidgetContext();

    // ==================== LANGUAGE DETECTION ====================
    // Detect once on mount, then re-detect after a short delay in case
    // Mendix sets document.documentElement.lang after initial render.
    const [lang, setLang] = useState<Lang>(() => detectLanguage());
    useEffect(() => {
        const timer = setTimeout(() => {
            const detected = detectLanguage();
            setLang(prev => (prev !== detected ? detected : prev));
        }, 500);
        return () => clearTimeout(timer);
    }, []);
    const t = useMemo(() => getTranslations(lang), [lang]);
    const rtl = isRTL(lang);

    // ==================== LOCAL UI STATE ====================
    const [showLabelDrawer, setShowLabelDrawer] = useState(false);
    const [refreshKey, triggerRefresh] = useRefreshTrigger();
    const [contacts, setContacts] = useState<SelectOption[]>([]);
    const [initialLoading, setInitialLoading] = useState(true);
    const [dataFetched, setDataFetched] = useState(false);

    // Local state for label drawer selections — only written to widget context on Save
    const [labelProjectIds, setLabelProjectIds] = useState<string[]>([]);
    const [labelPartnerIds, setLabelPartnerIds] = useState<string[]>([]);
    const [labelAccountId, setLabelAccountId] = useState("");

    // Cache of last-saved labels per email GUID.
    // Avoids timing issues (Java action not finished) and Mendix client API
    // quirks when reading association GUIDs from context link objects.
    const savedLabelsRef = useRef<Record<string, { projectIds: string[]; partnerIds: string[]; accountId: string }>>({
    });

    // Server-fetched labels per email GUID — populated by ACT_GetEmailLabels microflow.
    // This survives across sessions (fetched from Mendix DB), unlike savedLabelsRef which
    // only holds labels saved during the current session.
    const serverLabelsRef = useRef<Record<string, {
        projectIds: string[]; partnerIds: string[]; accountId: string;
        projectNames: Record<string, string>; partnerNames: Record<string, string>; accountName: string;
    }>>({
    });
    const [serverLabelsKey, setServerLabelsKey] = useState(0);

    const selectedFolder = (ctx.selectedFolder || "Inbox") as FolderType;
    const selectedEmailId = ctx.selectedEmailId;
    const composeMode = readOnly ? "" : ctx.composeMode; // Never show compose in read-only
    const searchText = ctx.searchText;

    // ==================== INITIALIZE ====================
    // Wait for actionRefreshInbox to be ready before executing
    useEffect(() => {
        if (props.actionRefreshInbox?.canExecute && !dataFetched) {
            props.actionRefreshInbox.execute();
            setDataFetched(true);
        }
    }, [props.actionRefreshInbox?.canExecute]); // eslint-disable-line react-hooks/exhaustive-deps

    // After initial fetch action fires, poll for data arrival.
    // The microflow fetches from Graph API which takes a few seconds.
    // Poll every 2s up to 5 times until data appears, then stop.
    useEffect(() => {
        if (!dataFetched || !initialLoading) return;
        const timers: ReturnType<typeof setTimeout>[] = [];
        for (let i = 1; i <= 5; i++) {
            timers.push(setTimeout(() => triggerRefresh(), i * 2000));
        }
        // Safety: force clear loading after 12s
        timers.push(setTimeout(() => setInitialLoading(false), 12000));
        return () => timers.forEach(clearTimeout);
    }, [dataFetched]); // eslint-disable-line react-hooks/exhaustive-deps
    // ==================== FETCH DATA VIA mx.data ====================
    // For context-filtered modes (Partner/Project), we query
    // EmailContextLink objects by type + entity association, then extract
    // the email GUIDs from those links and batch-fetch the emails.

    const needsContextFilter = useMemo(() => {
        if (screenMode === "Partner" && contextGuid) return true;
        if (screenMode === "Project" && contextGuid) return true;
        return false;
    }, [screenMode, contextGuid]);

    // Standard email list (Master mode — always fetched for folder counts)
    const standardEmailObjects = useEmailList("all", refreshKey);

    // Context-filtered email list (Partner / Project read-only modes)
    const [filteredEmailObjects, setFilteredEmailObjects] = useState<MxObject[]>([]);

    // "Assigned to Me" emails — fetched separately in Master mode so badge count is always available
    const [assignedToMeEmailObjects, setAssignedToMeEmailObjects] = useState<MxObject[]>([]);

    useEffect(() => {
        console.log("[ContextFilter] needsContextFilter:", needsContextFilter, "screenMode:", screenMode, "contextGuid:", contextGuid);
        if (!needsContextFilter) {
            setFilteredEmailObjects([]);
            return;
        }

        // EmailContextLink has NO client-side read access (entity security).
        // We MUST use a server-side microflow which bypasses entity access.
        let contextType = "";
        let targetGuid = "";
        if (screenMode === "Partner" && contextGuid) {
            contextType = "Partner"; targetGuid = contextGuid;
        } else if (screenMode === "Project" && contextGuid) {
            contextType = "Project"; targetGuid = contextGuid;
        }

        console.log("[ContextFilter] contextType:", contextType, "targetGuid:", targetGuid);

        if (!contextType || !targetGuid) {
            setFilteredEmailObjects([]);
            return;
        }

        // Step 1: Write filter params to EmailWidgetContext
        const ctxMap: Record<string, string> = {
            [WIDGET_CTX_ATTR.ContextType]: contextType
        };
        if (contextType === "Partner") ctxMap[WIDGET_CTX_ATTR.SelectedPartnerId] = targetGuid;
        else if (contextType === "Project") ctxMap[WIDGET_CTX_ATTR.SelectedProjectId] = targetGuid;
        setCtxMulti(ctxMap);

        // Step 2: Call ACT_GetEmailsByContext MICROFLOW after context is committed
        const timer = setTimeout(() => {
            mxDataAction("PartnershipEmailManagement.ACT_GetEmailsByContext")
                .then(result => {
                    const csv = String(result ?? "");
                    console.log("[ContextFilter] ACT_GetEmailsByContext returned:", csv);

                    const guids = csv.split(",").filter(g => g.trim().length > 0);
                    if (guids.length === 0) {
                        setFilteredEmailObjects([]);
                        return;
                    }

                    return mxDataGet(guids).then(emailObjs => {
                        console.log("[ContextFilter] Fetched", emailObjs.length, "email(s)");
                        emailObjs.sort((a, b) => {
                            const da = a.get(EMAIL_ATTR.ReceivedDateTime);
                            const db = b.get(EMAIL_ATTR.ReceivedDateTime);
                            const ta = da instanceof Date ? da.getTime() : (typeof da === "number" ? da : 0);
                            const tb = db instanceof Date ? db.getTime() : (typeof db === "number" ? db : 0);
                            return tb - ta;
                        });
                        setFilteredEmailObjects(emailObjs);
                    });
                })
                .catch(err => {
                    console.error("[ContextFilter] ACT_GetEmailsByContext failed:", err);
                    setFilteredEmailObjects([]);
                });
        }, 300);

        return () => clearTimeout(timer);
    }, [screenMode, contextGuid, refreshKey, needsContextFilter]); // eslint-disable-line react-hooks/exhaustive-deps

    // ==================== ASSIGNED TO ME (Master mode tab) ====================
    // Uses a DEDICATED microflow (ACT_GetAssignedToMeEmails) that reads the current
    // user directly from the Mendix session. This avoids the shared widget context
    // race condition that caused empty results when JA_Email_Label cleared the context.
    useEffect(() => {
        if (screenMode !== "Master") {
            setAssignedToMeEmailObjects([]);
            return;
        }

        const timer = setTimeout(() => {
            console.log("[AssignedToMe] Calling ACT_GetAssignedToMeEmails...");
            mxDataAction("PartnershipEmailManagement.ACT_GetAssignedToMeEmails")
                .then(result => {
                    const csv = String(result ?? "");
                    console.log("[AssignedToMe] ACT_GetAssignedToMeEmails returned:", csv);

                    const guids = csv.split(",").filter(g => g.trim().length > 0);
                    if (guids.length === 0) {
                        setAssignedToMeEmailObjects([]);
                        return;
                    }

                    return mxDataGet(guids).then(emailObjs => {
                        console.log("[AssignedToMe] Fetched", emailObjs.length, "email(s)");
                        emailObjs.sort((a, b) => {
                            const da = a.get(EMAIL_ATTR.ReceivedDateTime);
                            const db = b.get(EMAIL_ATTR.ReceivedDateTime);
                            const ta = da instanceof Date ? da.getTime() : (typeof da === "number" ? da : 0);
                            const tb = db instanceof Date ? db.getTime() : (typeof db === "number" ? db : 0);
                            return tb - ta;
                        });
                        setAssignedToMeEmailObjects(emailObjs);
                    });
                })
                .catch(err => {
                    console.error("[AssignedToMe] Fetch failed:", err);
                    setAssignedToMeEmailObjects([]);
                });
        }, 500);

        return () => clearTimeout(timer);
    }, [screenMode, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

    // Pick the right dataset
    const allEmailObjects = needsContextFilter ? filteredEmailObjects : standardEmailObjects;

    const attachmentObjects = useAttachmentList(selectedEmailId, refreshKey);
    const contextLinkObjects = useContextLinks(selectedEmailId, refreshKey);

    // Clear loading once we have data
    useEffect(() => {
        if (initialLoading && allEmailObjects.length > 0) {
            setInitialLoading(false);
        }
    }, [allEmailObjects, initialLoading]);

    // Fetch contacts ONCE for compose recipient picker (not on every refresh)
    useEffect(() => {
        mxDataQuery(xpathAllRecipients(), [[RECIPIENT_ATTR.DisplayName, "asc"]])
            .then(objs => {
                const seen = new Set<string>();
                const opts: SelectOption[] = [];
                for (const obj of objs) {
                    const email = String(obj.get(RECIPIENT_ATTR.EmailAddress) ?? "");
                    if (email && !seen.has(email.toLowerCase())) {
                        seen.add(email.toLowerCase());
                        opts.push({
                            id: obj.getGuid(),
                            name: String(obj.get(RECIPIENT_ATTR.DisplayName) ?? email),
                            email
                        });
                    }
                }
                setContacts(opts);
            })
            .catch(() => setContacts([]));
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // ==================== LABEL DRAWER DATA SOURCES ====================
    // Fetch all Partners, Projects, Accounts ONCE for the label drawer dropdowns
    const [allPartners, setAllPartners] = useState<SelectOption[]>([]);
    const [allProjects, setAllProjects] = useState<SelectOption[]>([]);
    const [allAccounts, setAllAccounts] = useState<SelectOption[]>([]);

    useEffect(() => {
        // Fetch all Partners
        mxDataQuery(xpathAllPartners(), [["Partner_Name", "asc"]])
            .then(objs => {
                setAllPartners(objs.map(obj => ({
                    id: obj.getGuid(),
                    name: String(obj.get("Partner_Name") ?? "")
                })));
            })
            .catch(() => setAllPartners([]));

        // Fetch all Projects
        mxDataQuery(xpathAllProjects(), [["ProjectTitle", "asc"]])
            .then(objs => {
                setAllProjects(objs.map(obj => ({
                    id: obj.getGuid(),
                    name: String(obj.get("ProjectTitle") ?? "")
                })));
            })
            .catch(() => setAllProjects([]));

        // Fetch all Accounts via server-side microflow to bypass entity access security.
        // Non-admin users can only see their own Administration.Account via client-side XPath,
        // so we use ACT_GetFilteredAccounts (wraps JA_GetFilteredAccounts with system context)
        // to return ALL accounts with BusinessAdmin/KHDAPartnershipUser roles.
        mxDataAction("PartnershipEmailManagement.ACT_GetFilteredAccounts")
            .then(result => {
                const raw = String(result ?? "[]");
                console.log("[AccountFetch] ACT_GetFilteredAccounts returned:", raw);
                try {
                    const data = JSON.parse(raw);
                    if (Array.isArray(data)) {
                        setAllAccounts(data.map((item: { guid: string; name: string }) => ({
                            id: String(item.guid || ""),
                            name: String(item.name || "")
                        })));
                    } else {
                        setAllAccounts([]);
                    }
                } catch (parseErr) {
                    console.error("[AccountFetch] Failed to parse accounts JSON:", parseErr);
                    setAllAccounts([]);
                }
            })
            .catch(err => {
                console.warn("[AccountFetch] ACT_GetFilteredAccounts failed, falling back to XPath:", err);
                // Fallback to client-side XPath (will only show current user's account for non-admins)
                mxDataQuery(xpathAllAccounts(), [["FullName", "asc"]])
                    .then(objs => {
                        setAllAccounts(objs.map(obj => ({
                            id: obj.getGuid(),
                            name: String(obj.get("FullName") ?? "")
                        })));
                    })
                    .catch(() => setAllAccounts([]));
            });
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // ==================== MAP MxObjects TO PLAIN OBJECTS ======================================
    const allEmails: EmailItem[] = useMemo(
        () => allEmailObjects.map(mapEmailFromMxObject),
        [allEmailObjects]
    );

    // "Assigned to Me" emails mapped to plain objects (for the tab)
    const assignedToMeEmails: EmailItem[] = useMemo(
        () => assignedToMeEmailObjects.map(mapEmailFromMxObject),
        [assignedToMeEmailObjects]
    );

    // Filter by folder client-side — no extra XPath query needed
    const filteredEmails: EmailItem[] = useMemo(
        () => {
            if (selectedFolder === "AssignedToMe") {
                return assignedToMeEmails;
            }
            return allEmails.filter(e => {
                const folder = selectedFolder.toLowerCase();
                if (folder === "inbox") return e.folder.toLowerCase() === "inbox";
                if (folder === "drafts") return e.folder.toLowerCase() === "drafts";
                if (folder === "sent") return e.folder.toLowerCase() === "sent";
                return true;
            });
        },
        [allEmails, selectedFolder, assignedToMeEmails]
    );

    const allAttachments: AttachmentItem[] = useMemo(
        () => attachmentObjects.map(mapAttachmentFromMxObject),
        [attachmentObjects]
    );

    const attachments: AttachmentItem[] = useMemo(
        () => allAttachments.filter(a => !a.isInline),
        [allAttachments]
    );

    // Build CID map: inline attachment filename → Mendix file download URL
    const cidMap: Record<string, string> = useMemo(() => {
        const map: Record<string, string> = {};
        for (const att of allAttachments) {
            if (att.isInline && att.name) {
                map[att.name] = `/file?guid=${att.guid}&changedDate=${Date.now()}`;
            }
        }
        return map;
    }, [allAttachments]);

    // Build label chips from server-fetched labels (preferred) or fall back
    // to client-side context link objects.
    const contextLabels: LabelChip[] = useMemo(() => {
        // Check server-fetched labels first (works across sessions)
        const serverData = selectedEmailId ? serverLabelsRef.current[selectedEmailId] : null;
        // Also check locally-saved labels (from saves during this session)
        const savedData = selectedEmailId ? savedLabelsRef.current[selectedEmailId] : null;

        const labels: LabelChip[] = [];

        if (serverData) {
            // Use server-fetched data — has real names
            for (const pid of serverData.projectIds) {
                labels.push({
                    type: "project",
                    id: pid,
                    name: `Project: ${serverData.projectNames[pid] || pid}`
                });
            }
            for (const pid of serverData.partnerIds) {
                labels.push({
                    type: "partner",
                    id: pid,
                    name: `Partner: ${serverData.partnerNames[pid] || pid}`
                });
            }
            if (serverData.accountId) {
                labels.push({
                    type: "account",
                    id: serverData.accountId,
                    name: `Assigned: ${serverData.accountName || serverData.accountId}`
                });
            }
        } else if (savedData) {
            // Use locally-saved data — look up names from allProjects/allPartners/allAccounts
            for (const pid of savedData.projectIds) {
                const proj = allProjects.find(p => p.id === pid);
                labels.push({ type: "project", id: pid, name: `Project: ${proj?.name || pid}` });
            }
            for (const pid of savedData.partnerIds) {
                const part = allPartners.find(p => p.id === pid);
                labels.push({ type: "partner", id: pid, name: `Partner: ${part?.name || pid}` });
            }
            if (savedData.accountId) {
                const acct = allAccounts.find(a => a.id === savedData.accountId);
                labels.push({ type: "account", id: savedData.accountId, name: `Assigned: ${acct?.name || savedData.accountId}` });
            }
        } else {
            // Fall back to XPath-based context link objects (may be empty due to entity security)
            const links = contextLinkObjects.map(mapContextLinkFromMxObject);
            return contextLinksToLabels(links);
        }

        return labels;
    }, [contextLinkObjects, selectedEmailId, serverLabelsKey, allProjects, allPartners, allAccounts]); // eslint-disable-line react-hooks/exhaustive-deps

    // Body override: after opening an email, we poll the specific MxObject by GUID
    // to get the freshly fetched BodyHtml (which may not be in the list query yet)
    const [bodyOverride, setBodyOverride] = useState<{ guid: string; html: string } | null>(null);

    const selectedEmail: EmailItem | null = useMemo(() => {
        const email = allEmails.find(e => e.id === selectedEmailId) ?? null;
        if (email) {
            // Use body override if it matches this email and the list query has no body
            const body = (email.bodyHtml && email.bodyHtml.length > 10)
                ? email.bodyHtml
                : (bodyOverride?.guid === email.id ? bodyOverride.html : email.bodyHtml);
            return { ...email, bodyHtml: body, labels: contextLabels };
        }
        return email;
    }, [allEmails, selectedEmailId, contextLabels, bodyOverride]);

    const selectedAttachments = useMemo(
        () => (selectedEmailId ? attachments : []),
        [attachments, selectedEmailId]
    );

    // ==================== ACTION HANDLERS ====================

    /**
     * Poll a specific email by GUID until BodyHtml is available.
     * Uses mx.data.get (by GUID) which bypasses cache and gets fresh server data.
     */
    const pollForBody = useCallback((emailGuid: string, attempt: number = 0) => {
        if (attempt >= 6) {
            // Give up after 6 attempts (12s total), also trigger a list refresh
            triggerRefresh();
            return;
        }
        const delay = attempt === 0 ? 1000 : 2000; // first try at 1s, then every 2s
        setTimeout(() => {
            mxDataGet([emailGuid])
                .then(objs => {
                    if (objs.length > 0) {
                        const body = mxGetStr(objs[0], EMAIL_ATTR.BodyHtml);
                        if (body && body.length > 10) {
                            // Body is ready — update the override and refresh the list
                            setBodyOverride({ guid: emailGuid, html: body });
                            triggerRefresh();
                        } else {
                            // Body not yet available, keep polling
                            pollForBody(emailGuid, attempt + 1);
                        }
                    } else {
                        pollForBody(emailGuid, attempt + 1);
                    }
                })
                .catch(() => pollForBody(emailGuid, attempt + 1));
        }, delay);
    }, [triggerRefresh]);

    const handleSelectEmail = useCallback(
        (id: string) => {
            // Clear previous body override
            setBodyOverride(null);

            // Check if the clicked email is a draft — open in compose mode if so
            const clickedEmail = allEmails.find(e => e.id === id);
            const isDraft = clickedEmail?.folder.toLowerCase() === "drafts";

            if (isDraft && clickedEmail) {
                // Open draft in compose/edit mode
                setCtxMulti({
                    [WIDGET_CTX_ATTR.SelectedEmailId]: id,
                    [WIDGET_CTX_ATTR.ComposeMode]: "Draft",
                    [WIDGET_CTX_ATTR.DraftToJson]: clickedEmail.recipients || "",
                    [WIDGET_CTX_ATTR.DraftCcJson]: "",
                    [WIDGET_CTX_ATTR.DraftBccJson]: "",
                    [WIDGET_CTX_ATTR.DraftSubject]: clickedEmail.subject || "",
                    [WIDGET_CTX_ATTR.DraftBodyHtml]: clickedEmail.bodyHtml || ""
                });
                setShowLabelDrawer(false);
                // Still call open email to fetch full body/attachments
                if (props.actionOpenEmail?.canExecute) {
                    props.actionOpenEmail.execute();
                }
                // Poll for body to arrive, then update draft fields
                pollForBody(id);
            } else {
                // Normal email — open in read mode
                setCtxMulti({
                    [WIDGET_CTX_ATTR.SelectedEmailId]: id,
                    [WIDGET_CTX_ATTR.ComposeMode]: ""
                });
                setShowLabelDrawer(false);
                if (props.actionOpenEmail?.canExecute) {
                    props.actionOpenEmail.execute();
                }
                // Poll for body to arrive via direct GUID fetch
                pollForBody(id);
            }
        },
        [setCtxMulti, props.actionOpenEmail, pollForBody, allEmails]
    );

    const handleSelectFolder = useCallback(
        (folder: FolderType) => {
            setCtxMulti({
                [WIDGET_CTX_ATTR.SelectedFolder]: folder,
                [WIDGET_CTX_ATTR.SelectedEmailId]: "",
                [WIDGET_CTX_ATTR.ComposeMode]: ""
            });
            setShowLabelDrawer(false);
            // No triggerRefresh needed — folder filtering is client-side
        },
        [setCtxMulti]
    );

    const handleSearchChange = useCallback(
        (text: string) => setCtx(WIDGET_CTX_ATTR.SearchText, text),
        [setCtx]
    );

    const handleSearch = useCallback(() => {
        triggerRefresh();
        if (props.actionRefreshInbox?.canExecute) {
            props.actionRefreshInbox.execute();
        }
    }, [props.actionRefreshInbox, triggerRefresh]);

    const handleCompose = useCallback(() => {
        setCtxMulti({
            [WIDGET_CTX_ATTR.ComposeMode]: "New",
            [WIDGET_CTX_ATTR.SelectedEmailId]: "",
            [WIDGET_CTX_ATTR.DraftToJson]: "",
            [WIDGET_CTX_ATTR.DraftCcJson]: "",
            [WIDGET_CTX_ATTR.DraftBccJson]: "",
            [WIDGET_CTX_ATTR.DraftSubject]: "",
            [WIDGET_CTX_ATTR.DraftBodyHtml]: ""
        });
        setShowLabelDrawer(false);
    }, [setCtxMulti]);

    const handleReply = useCallback(() => {
        if (!selectedEmail) return;
        const replyTo = JSON.stringify([{ name: selectedEmail.sender, email: selectedEmail.senderEmail }]);
        const replySubject = selectedEmail.subject.startsWith("Re:") ? selectedEmail.subject : `Re: ${selectedEmail.subject}`;
        const quotedBody = buildQuotedBody(selectedEmail);
        setCtxMulti({
            [WIDGET_CTX_ATTR.ComposeMode]: "Reply",
            [WIDGET_CTX_ATTR.DraftToJson]: replyTo,
            [WIDGET_CTX_ATTR.DraftCcJson]: "",
            [WIDGET_CTX_ATTR.DraftBccJson]: "",
            [WIDGET_CTX_ATTR.DraftSubject]: replySubject,
            [WIDGET_CTX_ATTR.DraftBodyHtml]: quotedBody
        });
        setShowLabelDrawer(false);
    }, [selectedEmail, setCtxMulti]);

    const handleForward = useCallback(() => {
        if (!selectedEmail) return;
        const fwdSubject = selectedEmail.subject.startsWith("Fwd:") ? selectedEmail.subject : `Fwd: ${selectedEmail.subject}`;
        const quotedBody = buildQuotedBody(selectedEmail);
        setCtxMulti({
            [WIDGET_CTX_ATTR.ComposeMode]: "Forward",
            [WIDGET_CTX_ATTR.DraftToJson]: "",
            [WIDGET_CTX_ATTR.DraftCcJson]: "",
            [WIDGET_CTX_ATTR.DraftBccJson]: "",
            [WIDGET_CTX_ATTR.DraftSubject]: fwdSubject,
            [WIDGET_CTX_ATTR.DraftBodyHtml]: quotedBody
        });
        setShowLabelDrawer(false);
    }, [selectedEmail, setCtxMulti]);

    const handleSend = useCallback(() => {
        if (props.actionSendEmail?.canExecute) {
            props.actionSendEmail.execute();
        }
        setCtx(WIDGET_CTX_ATTR.ComposeMode, "");
        triggerRefresh();
    }, [props.actionSendEmail, setCtx, triggerRefresh]);

    const handleSaveDraft = useCallback(() => {
        if (props.actionSaveDraft?.canExecute) {
            props.actionSaveDraft.execute();
        }
    }, [props.actionSaveDraft]);

    const handleCancelCompose = useCallback(
        () => setCtx(WIDGET_CTX_ATTR.ComposeMode, ""),
        [setCtx]
    );

    /**
     * Fetch existing labels from the server via ACT_GetEmailLabels microflow.
     * This bypasses entity security and returns full data including names.
     * The microflow reads EmailWidgetContext.SelectedEmailId to know which email.
     *
     * Expected return format (JSON string):
     * {
     *   "projects": [{"guid": "123", "name": "Project A"}],
     *   "partners": [{"guid": "456", "name": "Partner B"}],
     *   "account":  {"guid": "789", "name": "John Doe"}
     * }
     */
    const fetchServerLabels = useCallback((emailId: string) => {
        if (!emailId) return;

        // Already fetched for this email? Use cache if it has actual data.
        const cached = serverLabelsRef.current[emailId];
        if (cached && (cached.projectIds.length > 0 || cached.partnerIds.length > 0 || cached.accountId)) {
            console.log("[LabelFetch] Using cached server labels for", emailId);
            return;
        }

        console.log("[LabelFetch] Fetching labels from server for email:", emailId);

        // Ensure SelectedEmailId is written to widget context before calling microflow
        // (handleSelectEmail already does this, but we make sure it's committed)
        const timer = setTimeout(() => {
            mxDataAction("PartnershipEmailManagement.ACT_GetEmailLabels")
                .then(result => {
                    const raw = String(result ?? "");
                    console.log("[LabelFetch] ACT_GetEmailLabels returned:", raw);

                    if (!raw || raw === "" || raw === "null") {
                        // No labels — cache empty result to avoid refetching
                        serverLabelsRef.current[emailId] = {
                            projectIds: [], partnerIds: [], accountId: "",
                            projectNames: {}, partnerNames: {}, accountName: ""
                        };
                        setServerLabelsKey(k => k + 1);
                        return;
                    }

                    try {
                        const data = JSON.parse(raw);
                        const projectIds: string[] = [];
                        const projectNames: Record<string, string> = {};
                        const partnerIds: string[] = [];
                        const partnerNames: Record<string, string> = {};
                        let accountId = "";
                        let accountName = "";

                        if (Array.isArray(data.projects)) {
                            for (const p of data.projects) {
                                const guid = String(p.guid || p.id || "");
                                if (guid) {
                                    projectIds.push(guid);
                                    projectNames[guid] = String(p.name || "");
                                }
                            }
                        }
                        if (Array.isArray(data.partners)) {
                            for (const p of data.partners) {
                                const guid = String(p.guid || p.id || "");
                                if (guid) {
                                    partnerIds.push(guid);
                                    partnerNames[guid] = String(p.name || "");
                                }
                            }
                        }
                        if (data.account) {
                            accountId = String(data.account.guid || data.account.id || "");
                            accountName = String(data.account.name || "");
                        }

                        serverLabelsRef.current[emailId] = {
                            projectIds, partnerIds, accountId,
                            projectNames, partnerNames, accountName
                        };
                        console.log("[LabelFetch] Cached server labels:", serverLabelsRef.current[emailId]);
                        setServerLabelsKey(k => k + 1);
                    } catch (parseErr) {
                        console.error("[LabelFetch] Failed to parse label JSON:", parseErr);
                    }
                })
                .catch(err => {
                    console.warn("[LabelFetch] ACT_GetEmailLabels failed (microflow may not exist yet):", err);
                    // Fall back to client-side context link objects
                });
        }, 300);

        return () => clearTimeout(timer);
    }, []);

    /** Read existing context links and pre-populate local label state.
     *  Tries server-fetched labels first, then savedLabelsRef, then context link objects. */
    const populateFromExistingLinks = useCallback(() => {
        const emailId = selectedEmailId;

        // 1. Try server-fetched labels (works across sessions)
        const serverData = emailId ? serverLabelsRef.current[emailId] : null;
        if (serverData) {
            console.log("[LabelDrawer] Using server-fetched labels for drawer");
            setLabelProjectIds(serverData.projectIds);
            setLabelPartnerIds(serverData.partnerIds);
            setLabelAccountId(serverData.accountId);
            return;
        }

        // 2. Try locally-saved labels (saved during this session)
        const saved = emailId ? savedLabelsRef.current[emailId] : null;
        if (saved) {
            console.log("[LabelDrawer] Using locally-saved labels for drawer");
            setLabelProjectIds(saved.projectIds);
            setLabelPartnerIds(saved.partnerIds);
            setLabelAccountId(saved.accountId);
            return;
        }

        // 3. Fall back to client-side context link objects
        const projectIds: string[] = [];
        const partnerIds: string[] = [];
        let accountId = "";

        console.log("[LabelDrawer] populateFromExistingLinks from contextLinkObjects:", contextLinkObjects.length);

        for (const obj of contextLinkObjects) {
            const ctxType = String(obj.get(CONTEXT_LINK_ATTR.ContextType) ?? "");

            if (ctxType === "Project") {
                const ref = obj.get(ASSOC.ContextLink_Project);
                const ref2 = typeof (obj as any).getReference === "function"
                    ? (obj as any).getReference(ASSOC.ContextLink_Project)
                    : null;
                const guid = ref ? String(ref) : (ref2 ? String(ref2) : "");
                if (guid) projectIds.push(guid);
            } else if (ctxType === "Partner") {
                const ref = obj.get(ASSOC.ContextLink_Partner);
                const ref2 = typeof (obj as any).getReference === "function"
                    ? (obj as any).getReference(ASSOC.ContextLink_Partner)
                    : null;
                const guid = ref ? String(ref) : (ref2 ? String(ref2) : "");
                if (guid) partnerIds.push(guid);
            } else if (ctxType === "Account") {
                const ref = obj.get(ASSOC.ContextLink_Account);
                const ref2 = typeof (obj as any).getReference === "function"
                    ? (obj as any).getReference(ASSOC.ContextLink_Account)
                    : null;
                accountId = ref ? String(ref) : (ref2 ? String(ref2) : "");
            }
        }

        console.log("[LabelDrawer] Final projectIds:", projectIds, "partnerIds:", partnerIds, "accountId:", accountId);
        setLabelProjectIds(projectIds);
        setLabelPartnerIds(partnerIds);
        setLabelAccountId(accountId);
    }, [contextLinkObjects, selectedEmailId]); // eslint-disable-line react-hooks/exhaustive-deps

    // Fetch server labels whenever a new email is selected
    useEffect(() => {
        if (selectedEmailId) {
            fetchServerLabels(selectedEmailId);
        }
    }, [selectedEmailId]); // eslint-disable-line react-hooks/exhaustive-deps

    // Auto-populate label drawer when server labels arrive while drawer is open.
    useEffect(() => {
        if (showLabelDrawer && selectedEmailId) {
            populateFromExistingLinks();
        }
    }, [serverLabelsKey, contextLinkObjects]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleShowLabel = useCallback(() => {
        // Check local cache first (reliable after a save in this session)
        const saved = selectedEmailId ? savedLabelsRef.current[selectedEmailId] : null;
        if (saved) {
            setLabelProjectIds(saved.projectIds);
            setLabelPartnerIds(saved.partnerIds);
            setLabelAccountId(saved.accountId);
        } else {
            // Fall back to reading from context link objects (for auto-labeled emails)
            populateFromExistingLinks();
        }
        setShowLabelDrawer(true);
    }, [selectedEmailId, populateFromExistingLinks]);

    const handleLabelFromList = useCallback(
        (emailId: string) => {
            setCtxMulti({
                [WIDGET_CTX_ATTR.SelectedEmailId]: emailId,
                [WIDGET_CTX_ATTR.ComposeMode]: ""
            });
            if (props.actionOpenEmail?.canExecute) {
                props.actionOpenEmail.execute();
            }
            // Check local cache first
            const saved = savedLabelsRef.current[emailId];
            if (saved) {
                setLabelProjectIds(saved.projectIds);
                setLabelPartnerIds(saved.partnerIds);
                setLabelAccountId(saved.accountId);
            } else if (emailId === selectedEmailId) {
                // Same email — context links already loaded, populate immediately
                populateFromExistingLinks();
            } else {
                // Different email — reset to empty; the useEffect above will
                // re-populate once fresh context links arrive for the new email
                setLabelProjectIds([]);
                setLabelPartnerIds([]);
                setLabelAccountId("");
            }
            setShowLabelDrawer(true);
        },
        [setCtxMulti, props.actionOpenEmail, selectedEmailId, populateFromExistingLinks]
    );

    const handleLabelSave = useCallback(() => {
        // Cache selections locally so reopening the drawer shows them instantly
        // (avoids relying on server round-trip which has timing issues)
        if (selectedEmailId) {
            savedLabelsRef.current[selectedEmailId] = {
                projectIds: [...labelProjectIds],
                partnerIds: [...labelPartnerIds],
                accountId: labelAccountId
            };
            // Also update server labels ref to keep label chips in sync immediately
            // (actual names will be refreshed from server after save)
            const projectNames: Record<string, string> = {};
            for (const pid of labelProjectIds) {
                const proj = allProjects.find(p => p.id === pid);
                if (proj) projectNames[pid] = proj.name;
            }
            const partnerNames: Record<string, string> = {};
            for (const pid of labelPartnerIds) {
                const part = allPartners.find(p => p.id === pid);
                if (part) partnerNames[pid] = part.name;
            }
            const acct = allAccounts.find(a => a.id === labelAccountId);
            serverLabelsRef.current[selectedEmailId] = {
                projectIds: [...labelProjectIds],
                partnerIds: [...labelPartnerIds],
                accountId: labelAccountId,
                projectNames, partnerNames,
                accountName: acct?.name || ""
            };
        }

        // Write local selections to widget context, then trigger the save action
        setCtxMulti({
            [WIDGET_CTX_ATTR.SelectedProjectId]: labelProjectIds.join(","),
            [WIDGET_CTX_ATTR.SelectedPartnerId]: labelPartnerIds.join(","),
            [WIDGET_CTX_ATTR.SelectedAccountId]: labelAccountId
        });
        // Small delay to ensure context is committed before the action reads it
        setTimeout(() => {
            if (props.actionLabelEmail?.canExecute) {
                props.actionLabelEmail.execute();
            }
            setShowLabelDrawer(false);
        }, 100);
        // Delayed refresh — gives the Java action time to fully complete
        // (including committing context link changes) before re-fetching.
        // The 2500ms delay ensures JA_Email_Label finishes before the
        // Assigned-to-Me tab re-fetches via ACT_GetEmailsByContext.
        setTimeout(() => {
            triggerRefresh();
            // Invalidate server cache for this email so next fetch gets fresh data
            if (selectedEmailId) {
                delete serverLabelsRef.current[selectedEmailId];
                fetchServerLabels(selectedEmailId);
            }
        }, 2500);
        setServerLabelsKey(k => k + 1);
    }, [props.actionLabelEmail, triggerRefresh, setCtxMulti, labelProjectIds, labelPartnerIds, labelAccountId, selectedEmailId, allProjects, allPartners, allAccounts, fetchServerLabels]);

    const handleRemoveLabel = useCallback(
        (label: LabelChip) => {
            // Immediately remove from local caches so the chip disappears from UI
            if (selectedEmailId) {
                // Update server labels cache
                const serverData = serverLabelsRef.current[selectedEmailId];
                if (serverData) {
                    if (label.type === "project") {
                        serverData.projectIds = serverData.projectIds.filter(id => id !== label.id);
                        delete serverData.projectNames[label.id];
                    } else if (label.type === "partner") {
                        serverData.partnerIds = serverData.partnerIds.filter(id => id !== label.id);
                        delete serverData.partnerNames[label.id];
                    } else if (label.type === "account") {
                        serverData.accountId = "";
                        serverData.accountName = "";
                    }
                }

                // Update saved labels cache
                const savedData = savedLabelsRef.current[selectedEmailId];
                if (savedData) {
                    if (label.type === "project") {
                        savedData.projectIds = savedData.projectIds.filter(id => id !== label.id);
                    } else if (label.type === "partner") {
                        savedData.partnerIds = savedData.partnerIds.filter(id => id !== label.id);
                    } else if (label.type === "account") {
                        savedData.accountId = "";
                    }
                }

                // Also update the label drawer state if it matches
                if (label.type === "project") {
                    setLabelProjectIds(prev => prev.filter(id => id !== label.id));
                } else if (label.type === "partner") {
                    setLabelPartnerIds(prev => prev.filter(id => id !== label.id));
                } else if (label.type === "account") {
                    setLabelAccountId("");
                }
            }

            // Force UI re-render of label chips
            setServerLabelsKey(k => k + 1);

            // Write the label info to context so the unlabel action knows what to remove
            setCtxMulti({
                [WIDGET_CTX_ATTR.SelectedEmailId]: selectedEmailId,
                "UnlabelType": label.type,
                "UnlabelId": label.id
            });

            // Call server action
            setTimeout(() => {
                if (props.actionUnlabelEmail?.canExecute) {
                    props.actionUnlabelEmail.execute();
                }
                // After server completes, invalidate cache and re-fetch fresh data
                setTimeout(() => {
                    if (selectedEmailId) {
                        delete serverLabelsRef.current[selectedEmailId];
                        delete savedLabelsRef.current[selectedEmailId];
                        fetchServerLabels(selectedEmailId);
                    }
                    triggerRefresh();
                }, 1500);
            }, 100);
        },
        [props.actionUnlabelEmail, triggerRefresh, selectedEmailId, setCtxMulti, fetchServerLabels]
    );

    const handleDownloadAttachment = useCallback(
        (attachmentId: string) => {
            setCtx(WIDGET_CTX_ATTR.SelectedAttachmentId, attachmentId);
            // First call the microflow to ensure content is fetched from Graph
            setTimeout(() => {
                if (props.actionDownloadAttachment?.canExecute) {
                    props.actionDownloadAttachment.execute();
                }
                // Then trigger browser download after content is fetched
                setTimeout(() => {
                    triggerBrowserDownload(attachmentId);
                }, 2000);
            }, 50);
        },
        [setCtx, props.actionDownloadAttachment]
    );

    const handleDownloadAllAttachments = useCallback(() => {
        // First call the microflow to ensure all content is fetched from Graph
        setCtx(WIDGET_CTX_ATTR.SelectedAttachmentId, "");
        setTimeout(() => {
            if (props.actionDownloadAttachment?.canExecute) {
                props.actionDownloadAttachment.execute();
            }
            // Then trigger browser download for each attachment after content is fetched
            setTimeout(() => {
                attachments.forEach((att, idx) => {
                    setTimeout(() => triggerBrowserDownload(att.id), idx * 500);
                });
            }, 2000);
        }, 50);
    }, [setCtx, props.actionDownloadAttachment, attachments]);

    const handleBack = useCallback(
        () => setCtx(WIDGET_CTX_ATTR.SelectedEmailId, ""),
        [setCtx]
    );

    // ==================== CONVERSATION THREAD ====================
    const conversationThread: EmailItem[] = useMemo(() => {
        if (!selectedEmail?.conversationId) return [];
        return allEmails
            .filter(e => e.conversationId === selectedEmail.conversationId && e.id !== selectedEmail.id)
            .sort((a, b) => b.date.getTime() - a.date.getTime());
    }, [allEmails, selectedEmail]);

    /**
     * threadLabels — per-email labels for all emails in the conversation.
     * Thread emails inherit the parent (selected) email's labels by default.
     * If a thread email has its own labels saved (in serverLabelsRef or savedLabelsRef),
     * those override the inherited labels.
     */
    const threadLabels: Record<string, LabelChip[]> = useMemo(() => {
        const result: Record<string, LabelChip[]> = {};
        // Selected email uses contextLabels (already computed above)
        if (selectedEmail) {
            result[selectedEmail.id] = contextLabels;
        }
        // Each thread email: check for its own saved labels first, then fall back to parent
        for (const te of conversationThread) {
            const serverData = serverLabelsRef.current[te.id];
            const savedData = savedLabelsRef.current[te.id];
            if (serverData && (serverData.projectIds.length > 0 || serverData.partnerIds.length > 0 || serverData.accountId)) {
                // Has own server-fetched labels — use them
                const chips: LabelChip[] = [];
                for (const pid of serverData.projectIds) {
                    chips.push({ type: "project", id: pid, name: `Project: ${serverData.projectNames[pid] || pid}` });
                }
                for (const pid of serverData.partnerIds) {
                    chips.push({ type: "partner", id: pid, name: `Partner: ${serverData.partnerNames[pid] || pid}` });
                }
                if (serverData.accountId) {
                    chips.push({ type: "account", id: serverData.accountId, name: `Assigned: ${serverData.accountName || serverData.accountId}` });
                }
                result[te.id] = chips;
            } else if (savedData && (savedData.projectIds.length > 0 || savedData.partnerIds.length > 0 || savedData.accountId)) {
                // Has own locally-saved labels — use them
                const chips: LabelChip[] = [];
                for (const pid of savedData.projectIds) {
                    const proj = allProjects.find(p => p.id === pid);
                    chips.push({ type: "project", id: pid, name: `Project: ${proj?.name || pid}` });
                }
                for (const pid of savedData.partnerIds) {
                    const part = allPartners.find(p => p.id === pid);
                    chips.push({ type: "partner", id: pid, name: `Partner: ${part?.name || pid}` });
                }
                if (savedData.accountId) {
                    const acct = allAccounts.find(a => a.id === savedData.accountId);
                    chips.push({ type: "account", id: savedData.accountId, name: `Assigned: ${acct?.name || savedData.accountId}` });
                }
                result[te.id] = chips;
            } else {
                // No own labels — inherit from the selected (parent) email
                result[te.id] = contextLabels;
            }
        }
        return result;
    }, [selectedEmail, conversationThread, contextLabels, serverLabelsKey, allProjects, allPartners, allAccounts]); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * handleLabelThreadEmail — opens the label drawer for a specific thread email.
     * Switches the selected email context to the thread email, then opens the drawer.
     */
    const handleLabelThreadEmail = useCallback(
        (emailId: string) => {
            setCtxMulti({
                [WIDGET_CTX_ATTR.SelectedEmailId]: emailId,
                [WIDGET_CTX_ATTR.ComposeMode]: ""
            });
            if (props.actionOpenEmail?.canExecute) {
                props.actionOpenEmail.execute();
            }
            // Pre-populate drawer: check saved/server labels for this thread email,
            // otherwise inherit from current parent email labels
            const saved = savedLabelsRef.current[emailId];
            const serverData = serverLabelsRef.current[emailId];
            if (saved && (saved.projectIds.length > 0 || saved.partnerIds.length > 0 || saved.accountId)) {
                setLabelProjectIds(saved.projectIds);
                setLabelPartnerIds(saved.partnerIds);
                setLabelAccountId(saved.accountId);
            } else if (serverData && (serverData.projectIds.length > 0 || serverData.partnerIds.length > 0 || serverData.accountId)) {
                setLabelProjectIds(serverData.projectIds);
                setLabelPartnerIds(serverData.partnerIds);
                setLabelAccountId(serverData.accountId);
            } else {
                // Inherit parent email labels as starting point
                const parentServerData = selectedEmailId ? serverLabelsRef.current[selectedEmailId] : null;
                const parentSavedData = selectedEmailId ? savedLabelsRef.current[selectedEmailId] : null;
                if (parentServerData) {
                    setLabelProjectIds(parentServerData.projectIds);
                    setLabelPartnerIds(parentServerData.partnerIds);
                    setLabelAccountId(parentServerData.accountId);
                } else if (parentSavedData) {
                    setLabelProjectIds(parentSavedData.projectIds);
                    setLabelPartnerIds(parentSavedData.partnerIds);
                    setLabelAccountId(parentSavedData.accountId);
                } else {
                    setLabelProjectIds(labelProjectIds);
                    setLabelPartnerIds(labelPartnerIds);
                    setLabelAccountId(labelAccountId);
                }
            }
            setShowLabelDrawer(true);
        },
        [setCtxMulti, props.actionOpenEmail, selectedEmailId, labelProjectIds, labelPartnerIds, labelAccountId]
    ); // eslint-disable-line react-hooks/exhaustive-deps

    /**
     * handleRemoveThreadLabel — removes a label from a specific thread email.
     * Temporarily switches context to the thread email, calls unlabel, then restores.
     */
    const handleRemoveThreadLabel = useCallback(
        (emailId: string, label: LabelChip) => {
            // Update caches for the thread email
            const serverData = serverLabelsRef.current[emailId];
            if (serverData) {
                if (label.type === "project") {
                    serverData.projectIds = serverData.projectIds.filter(id => id !== label.id);
                    delete serverData.projectNames[label.id];
                } else if (label.type === "partner") {
                    serverData.partnerIds = serverData.partnerIds.filter(id => id !== label.id);
                    delete serverData.partnerNames[label.id];
                } else if (label.type === "account") {
                    serverData.accountId = "";
                    serverData.accountName = "";
                }
            } else {
                // If no own server cache exists, create one from parent then remove
                const parentData = selectedEmailId ? serverLabelsRef.current[selectedEmailId] : null;
                if (parentData) {
                    serverLabelsRef.current[emailId] = {
                        projectIds: [...parentData.projectIds].filter(id => label.type !== "project" || id !== label.id),
                        partnerIds: [...parentData.partnerIds].filter(id => label.type !== "partner" || id !== label.id),
                        accountId: label.type === "account" ? "" : parentData.accountId,
                        projectNames: { ...parentData.projectNames },
                        partnerNames: { ...parentData.partnerNames },
                        accountName: label.type === "account" ? "" : parentData.accountName
                    };
                }
            }
            const savedData = savedLabelsRef.current[emailId];
            if (savedData) {
                if (label.type === "project") savedData.projectIds = savedData.projectIds.filter(id => id !== label.id);
                else if (label.type === "partner") savedData.partnerIds = savedData.partnerIds.filter(id => id !== label.id);
                else if (label.type === "account") savedData.accountId = "";
            }

            setServerLabelsKey(k => k + 1);

            // Call unlabel on the server for this thread email
            setCtxMulti({
                [WIDGET_CTX_ATTR.SelectedEmailId]: emailId,
                "UnlabelType": label.type,
                "UnlabelId": label.id
            });
            setTimeout(() => {
                if (props.actionUnlabelEmail?.canExecute) {
                    props.actionUnlabelEmail.execute();
                }
                setTimeout(() => {
                    delete serverLabelsRef.current[emailId];
                    delete savedLabelsRef.current[emailId];
                    fetchServerLabels(emailId);
                    // Restore context to the main selected email
                    if (selectedEmailId && selectedEmailId !== emailId) {
                        setCtxMulti({ [WIDGET_CTX_ATTR.SelectedEmailId]: selectedEmailId });
                    }
                    triggerRefresh();
                }, 1500);
            }, 100);
        },
        [props.actionUnlabelEmail, triggerRefresh, selectedEmailId, setCtxMulti, fetchServerLabels]
    );

    // ==================== RENDER ====================
    const rightPanelMode: "empty" | "detail" | "compose" = (composeMode && !readOnly)
        ? "compose"
        : selectedEmail
            ? "detail"
            : "empty";




    return (
        <div className={`khda-email-hub ${rtl ? "khda-email-hub--rtl" : ""} ${props.class}`} style={props.style} tabIndex={props.tabIndex} dir={rtl ? "rtl" : "ltr"}>
            {/* Loading progress bar — shown on first load until emails arrive */}
            {initialLoading && (
                <div className="khda-loading-bar-container">
                    <div className="khda-loading-bar" />
                </div>
            )}

            <div className="khda-email-hub__topbar">
                <h1 className="khda-email-hub__topbar-title">
                    {t.showingEmails(allEmails.length)}
                </h1>

                {!readOnly && (
                    <button className="khda-email-hub__create-btn" onClick={handleCompose} type="button">
                        {t.createNewEmail}
                    </button>
                )}
            </div>

            <div className="khda-email-hub__content">
                <EmailListPane
                    emails={filteredEmails}
                    allEmails={allEmails}
                    selectedEmailId={selectedEmailId}
                    activeFolder={selectedFolder}
                    searchText={searchText}
                    loading={initialLoading}
                    readOnly={readOnly}
                    assignedToMeCount={assignedToMeEmails.length}
                    t={t}
                    onSelectEmail={handleSelectEmail}
                    onSelectFolder={handleSelectFolder}
                    onSearchChange={handleSearchChange}
                    onSearch={handleSearch}
                    onLabelEmail={handleLabelFromList}
                />

                <div className="khda-email-hub__right-panel">
                    {rightPanelMode === "detail" && selectedEmail && (
                        <EmailDetailPane
                            email={selectedEmail}
                            attachments={selectedAttachments}
                            cidMap={cidMap}
                            threadEmails={conversationThread}
                            threadLabels={threadLabels}
                            readOnly={readOnly}
                            t={t}
                            onReply={handleReply}
                            onForward={handleForward}
                            onLabel={handleShowLabel}
                            onLabelThreadEmail={handleLabelThreadEmail}
                            onRemoveLabel={handleRemoveLabel}
                            onRemoveThreadLabel={handleRemoveThreadLabel}
                            onDownloadAttachment={handleDownloadAttachment}
                            onDownloadAllAttachments={handleDownloadAllAttachments}
                            onBack={handleBack}
                            onSelectThreadEmail={handleSelectEmail}
                        />
                    )}

                    {rightPanelMode === "compose" && (
                        <EmailComposePane
                            mode={composeMode}
                            toJson={ctx.draftToJson}
                            ccJson={ctx.draftCcJson}
                            bccJson={ctx.draftBccJson}
                            subject={ctx.draftSubject}
                            bodyHtml={ctx.draftBodyHtml}
                            contacts={contacts}
                            t={t}
                            onToChange={val => setCtx(WIDGET_CTX_ATTR.DraftToJson, val)}
                            onCcChange={val => setCtx(WIDGET_CTX_ATTR.DraftCcJson, val)}
                            onBccChange={val => setCtx(WIDGET_CTX_ATTR.DraftBccJson, val)}
                            onSubjectChange={val => setCtx(WIDGET_CTX_ATTR.DraftSubject, val)}
                            onBodyChange={val => setCtx(WIDGET_CTX_ATTR.DraftBodyHtml, val)}
                            onSend={handleSend}
                            onSaveDraft={handleSaveDraft}
                            onCancel={handleCancelCompose}
                        />
                    )}

                    {rightPanelMode === "empty" && (
                        <div className="khda-email-hub__empty-state">
                            <div className="khda-email-hub__empty-icon">
                                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#ccc" strokeWidth="1">
                                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                                    <polyline points="22,6 12,13 2,6"/>
                                </svg>
                            </div>
                            <p>{t.selectEmailPrompt}</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Label Drawer — uses local state, only writes to widget context on Save */}
            {/* Hidden in read-only modes */}
            {!readOnly && showLabelDrawer && selectedEmail && (
                <EmailLabelDrawer
                    emailSubject={selectedEmail.subject}
                    projects={allProjects}
                    partners={allPartners}
                    accounts={allAccounts}
                    selectedProjectIds={labelProjectIds}
                    selectedPartnerIds={labelPartnerIds}
                    selectedAccountId={labelAccountId}
                    t={t}
                    onProjectToggle={id => {
                        setLabelProjectIds(prev =>
                            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
                        );
                    }}
                    onPartnerToggle={id => {
                        setLabelPartnerIds(prev =>
                            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
                        );
                    }}
                    onAccountSelect={id => setLabelAccountId(id)}
                    onSave={handleLabelSave}
                    onClose={() => setShowLabelDrawer(false)}
                />
            )}
        </div>
    );
}

/**
 * Trigger a browser file download for a Mendix FileDocument entity by GUID.
 * Uses the standard Mendix file download endpoint.
 */
function triggerBrowserDownload(guid: string): void {
    if (!guid) return;
    // Mendix serves file downloads at /file?guid=<guid>&changedDate=<timestamp>
    const url = `/file?guid=${guid}&changedDate=${Date.now()}`;
    const link = document.createElement("a");
    link.href = url;
    link.download = "";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

/** Build quoted HTML body for Reply/Forward with original message attribution */
function buildQuotedBody(email: EmailItem): string {
    const dateStr = email.date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const timeStr = email.date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    return `<br/><br/><div style="border-left:2px solid #ccc;padding-left:12px;margin-left:0;color:#555">` +
        `<p style="margin:0 0 8px"><strong>On ${dateStr} at ${timeStr}, ${email.sender} &lt;${email.senderEmail}&gt; wrote:</strong></p>` +
        `${email.bodyHtml}</div>`;
}
