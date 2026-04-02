/**
 * mxDataHelper.ts
 *
 * TypeScript declarations, Promise wrappers, and React hooks for the Mendix
 * Client API (mx.data). All entity names and XPath queries come from
 * entityConfig.ts — no module name parameter needed.
 */
import { useState, useEffect, useRef, useCallback } from "react";
import {
    EMAIL_ATTR, WIDGET_CTX_ATTR,
    xpathEmailsByFolder, xpathAllEmails,
    xpathAttachmentsByEmail, xpathContextLinksByEmail,
    xpathRecipientsByEmail,
    xpathWidgetContext
} from "./entityConfig";

// ==================== Mendix Client API Type Declarations ====================

/** Mendix runtime object — wraps an entity instance */
export interface MxObject {
    getGuid(): string;
    getEntity(): string;
    get(attr: string): string | number | boolean | Date | null;
    set(attr: string, value: string | number | boolean | Date | null): void;
    getReferences(assocName: string): string[];
}

/** Subset of mx.data API used by this widget */
interface MxDataApi {
    get(params: {
        guids?: string[];
        xpath?: string;
        filter?: {
            sort?: Array<[string, string]>;
            offset?: number;
            amount?: number;
        };
        callback: (objects: MxObject[]) => void;
        error?: (err: Error) => void;
    }): void;
    create(params: {
        entity: string;
        callback: (obj: MxObject) => void;
        error?: (err: Error) => void;
    }): void;
    commit(params: {
        mxobj: MxObject;
        callback: () => void;
        error?: (err: Error) => void;
    }): void;
    action(params: {
        params: {
            actionname: string;
            applyto?: string;
            guids?: string[];
        };
        origin?: unknown;
        callback?: (result: unknown) => void;
        error?: (err: Error) => void;
    }): void;
}

interface MxStatic {
    data: MxDataApi;
}

/** Access the global Mendix runtime object */
function getMx(): MxStatic {
    return (window as unknown as { mx: MxStatic }).mx;
}

/** Get the current session user's GUID (Administration.Account inherits System.User) */
export function getCurrentUserGuid(): string {
    try {
        const mx = (window as unknown as { mx: any }).mx;
        return mx?.session?.getUserId?.() || mx?.session?.sessionData?.userid || "";
    } catch {
        return "";
    }
}

// ==================== Promise Wrappers ====================

/** Batch-fetch MxObjects by their GUIDs */
export function mxDataGet(guids: string[]): Promise<MxObject[]> {
    return new Promise((resolve, reject) => {
        if (!guids.length) {
            resolve([]);
            return;
        }
        getMx().data.get({
            guids,
            callback: resolve,
            error: reject
        });
    });
}

/** Fetch MxObjects using an XPath query */
export function mxDataQuery(
    xpath: string,
    sort?: Array<[string, string]>,
    amount?: number
): Promise<MxObject[]> {
    return new Promise((resolve, reject) => {
        getMx().data.get({
            xpath,
            filter: {
                ...(sort ? { sort } : {}),
                ...(amount ? { amount } : {})
            },
            callback: resolve,
            error: reject
        });
    });
}

/** Create a new Mendix object for the given entity */
export function mxDataCreate(entity: string): Promise<MxObject> {
    return new Promise((resolve, reject) => {
        getMx().data.create({
            entity,
            callback: resolve,
            error: reject
        });
    });
}

/** Commit (save) an MxObject to the server */
export function mxDataCommit(mxobj: MxObject): Promise<void> {
    return new Promise((resolve, reject) => {
        getMx().data.commit({
            mxobj,
            callback: resolve,
            error: reject
        });
    });
}

/** Execute a Mendix microflow/nanoflow by name */
export function mxDataAction(actionName: string, guids?: string[]): Promise<unknown> {
    return new Promise((resolve, reject) => {
        getMx().data.action({
            params: {
                actionname: actionName,
                ...(guids ? { applyto: "selection", guids } : {})
            },
            callback: resolve,
            error: reject
        });
    });
}

// ==================== MxObject Attribute Helpers ====================

/** Safely read a string attribute from an MxObject */
export function mxGetStr(obj: MxObject, attr: string): string {
    const val = obj.get(attr);
    return val != null ? String(val) : "";
}

/** Safely read a boolean attribute from an MxObject */
export function mxGetBool(obj: MxObject, attr: string): boolean {
    const val = obj.get(attr);
    return val === true || val === "true";
}

/** Safely read a Date attribute from an MxObject */
export function mxGetDate(obj: MxObject, attr: string): Date {
    const val = obj.get(attr);
    if (val instanceof Date) return val;
    if (typeof val === "number") return new Date(val);
    if (typeof val === "string" && val) return new Date(val);
    return new Date(0);
}

/** Safely read a number attribute from an MxObject (supports Integer, Long, Decimal) */
export function mxGetNum(obj: MxObject, attr: string): number {
    const val = obj.get(attr);
    if (typeof val === "number") return val;
    if (typeof val === "string") {
        // Long/Decimal attributes may be returned as strings by Mendix
        const parsed = Number(val);
        return isNaN(parsed) ? 0 : parsed;
    }
    // Mendix Big/Long can also come as objects with a toNumber/valueOf method
    if (val != null && typeof (val as any).valueOf === "function") {
        const num = Number((val as any).valueOf());
        return isNaN(num) ? 0 : num;
    }
    return 0;
}

// ==================== Generic XPath Hook ====================

/**
 * useMxQuery — generic hook that fetches MxObjects via XPath.
 * Automatically refetches when xpath or refreshKey changes.
 */
export function useMxQuery(
    xpath: string | null,
    sort?: Array<[string, string]>,
    refreshKey?: string | number
): MxObject[] {
    const [objects, setObjects] = useState<MxObject[]>([]);
    const prevKeyRef = useRef<string>("");

    useEffect(() => {
        if (!xpath) {
            setObjects([]);
            return;
        }

        const cacheKey = `${xpath}|${refreshKey ?? ""}`;
        if (cacheKey === prevKeyRef.current && objects.length > 0) {
            return;
        }
        prevKeyRef.current = cacheKey;

        mxDataQuery(xpath, sort)
            .then(setObjects)
            .catch(err => {
                console.error("[KHDAEmailCenterWidget] XPath query failed:", xpath, err);
                setObjects([]);
            });
    }, [xpath, refreshKey]); // eslint-disable-line react-hooks/exhaustive-deps

    return objects;
}

// ==================== Entity-Specific Hooks ====================

/**
 * useEmailList — fetches EmailCommunication entities for a given folder.
 * XPath from entityConfig.ts, sorted by ReceivedDateTime desc.
 */
export function useEmailList(folder: string, refreshKey: number): MxObject[] {
    const xpath = folder === "all" ? xpathAllEmails() : xpathEmailsByFolder(folder);
    return useMxQuery(xpath, [[EMAIL_ATTR.ReceivedDateTime, "desc"]], refreshKey);
}

/**
 * useAttachmentList — fetches EmailAttachment entities for a specific email.
 */
export function useAttachmentList(emailGuid: string, refreshKey?: number): MxObject[] {
    const xpath = emailGuid ? xpathAttachmentsByEmail(emailGuid) : null;
    return useMxQuery(xpath, undefined, refreshKey);
}

/**
 * useContextLinks — fetches EmailContextLink entries for a specific email.
 */
export function useContextLinks(emailGuid: string, refreshKey?: number): MxObject[] {
    const xpath = emailGuid ? xpathContextLinksByEmail(emailGuid) : null;
    return useMxQuery(xpath, undefined, refreshKey);
}

/**
 * useRecipients — fetches EmailRecipient entries for a specific email.
 */
export function useRecipients(emailGuid: string): MxObject[] {
    const xpath = emailGuid ? xpathRecipientsByEmail(emailGuid) : null;
    return useMxQuery(xpath);
}

/**
 * useRefreshTrigger — provides a counter and callback to trigger data refresh.
 */
export function useRefreshTrigger(): [number, () => void] {
    const [counter, setCounter] = useState(0);
    const trigger = useCallback(() => setCounter(c => c + 1), []);
    return [counter, trigger];
}

// ==================== Widget Context Hook ====================

/** State shape read from the EmailWidgetContext entity */
export interface WidgetContextState {
    guid: string;
    contextType: string;
    selectedFolder: string;
    searchText: string;
    selectedEmailId: string;
    selectedProjectId: string;
    selectedPartnerId: string;
    selectedContactId: string;
    selectedAccountId: string;
    selectedAttachmentId: string;
    composeMode: string;
    draftToJson: string;
    draftCcJson: string;
    draftBccJson: string;
    draftSubject: string;
    draftBodyHtml: string;
}

function readContextState(obj: MxObject): WidgetContextState {
    return {
        guid: obj.getGuid(),
        contextType: mxGetStr(obj, WIDGET_CTX_ATTR.ContextType),
        selectedFolder: mxGetStr(obj, WIDGET_CTX_ATTR.SelectedFolder) || "Inbox",
        searchText: mxGetStr(obj, WIDGET_CTX_ATTR.SearchText),
        selectedEmailId: mxGetStr(obj, WIDGET_CTX_ATTR.SelectedEmailId),
        selectedProjectId: mxGetStr(obj, WIDGET_CTX_ATTR.SelectedProjectId),
        selectedPartnerId: mxGetStr(obj, WIDGET_CTX_ATTR.SelectedPartnerId),
        selectedContactId: mxGetStr(obj, WIDGET_CTX_ATTR.SelectedContactId),
        selectedAccountId: mxGetStr(obj, WIDGET_CTX_ATTR.SelectedAccountId),
        selectedAttachmentId: mxGetStr(obj, WIDGET_CTX_ATTR.SelectedAttachmentId),
        composeMode: mxGetStr(obj, WIDGET_CTX_ATTR.ComposeMode),
        draftToJson: mxGetStr(obj, WIDGET_CTX_ATTR.DraftToJson),
        draftCcJson: mxGetStr(obj, WIDGET_CTX_ATTR.DraftCcJson),
        draftBccJson: mxGetStr(obj, WIDGET_CTX_ATTR.DraftBccJson),
        draftSubject: mxGetStr(obj, WIDGET_CTX_ATTR.DraftSubject),
        draftBodyHtml: mxGetStr(obj, WIDGET_CTX_ATTR.DraftBodyHtml)
    };
}

const EMPTY_CONTEXT: WidgetContextState = {
    guid: "", contextType: "", selectedFolder: "Inbox", searchText: "",
    selectedEmailId: "", selectedProjectId: "", selectedPartnerId: "",
    selectedContactId: "", selectedAccountId: "", selectedAttachmentId: "", composeMode: "",
    draftToJson: "", draftCcJson: "", draftBccJson: "",
    draftSubject: "", draftBodyHtml: ""
};

/**
 * useWidgetContext — fetches the EmailWidgetContext entity via XPath,
 * reads all state attributes, and provides setters to update attributes
 * directly on the MxObject and commit.
 */
export function useWidgetContext(): {
    ctx: WidgetContextState;
    setCtx: (attr: string, value: string) => void;
    setCtxMulti: (updates: Record<string, string>) => void;
    reload: () => void;
} {
    const [ctxObj, setCtxObj] = useState<MxObject | null>(null);
    const [ctx, setCtx] = useState<WidgetContextState>(EMPTY_CONTEXT);
    const [reloadKey, setReloadKey] = useState(0);

    // Fetch the singleton EmailWidgetContext
    useEffect(() => {
        mxDataQuery(xpathWidgetContext(), undefined, 1)
            .then(objs => {
                if (objs.length > 0) {
                    setCtxObj(objs[0]);
                    setCtx(readContextState(objs[0]));
                }
            })
            .catch(err => {
                console.error("[KHDAEmailCenterWidget] Failed to fetch EmailWidgetContext:", err);
            });
    }, [reloadKey]);

    // Overflow store: keeps values that exceed Mendix attribute length limits
    // so the UI can still display them even if they can't be persisted.
    const overflowRef = useRef<Record<string, string>>({});

    // Safely set an attribute, catching StringLengthException
    const safeSet = useCallback(
        (obj: MxObject, attr: string, value: string) => {
            try {
                obj.set(attr, value);
                delete overflowRef.current[attr];
            } catch (err: unknown) {
                // Mendix throws StringLengthException if value exceeds max length
                const msg = err instanceof Error ? err.message : String(err);
                if (msg.includes("length") || msg.includes("StringLength")) {
                    console.warn(
                        `[KHDAEmailCenterWidget] Value too long for ${attr} (${value.length} chars). ` +
                        `Storing in local state only. Please set this attribute to Unlimited in Studio Pro.`
                    );
                    // Store in overflow so the UI still has the value
                    overflowRef.current[attr] = value;
                    // Set empty string on the entity to avoid crash
                    try { obj.set(attr, ""); } catch { /* ignore */ }
                } else {
                    throw err;
                }
            }
        },
        []
    );

    // Read context state, merging in any overflow values
    const readCtxWithOverflow = useCallback(
        (obj: MxObject): WidgetContextState => {
            const state = readContextState(obj);
            // Merge overflow values back into the state for UI display
            for (const [attr, value] of Object.entries(overflowRef.current)) {
                if (attr === WIDGET_CTX_ATTR.DraftBodyHtml) state.draftBodyHtml = value;
                else if (attr === WIDGET_CTX_ATTR.DraftSubject) state.draftSubject = value;
                else if (attr === WIDGET_CTX_ATTR.DraftToJson) state.draftToJson = value;
                else if (attr === WIDGET_CTX_ATTR.DraftCcJson) state.draftCcJson = value;
                else if (attr === WIDGET_CTX_ATTR.DraftBccJson) state.draftBccJson = value;
            }
            return state;
        },
        []
    );

    // Update a single attribute on the context object
    const setSingle = useCallback(
        (attr: string, value: string) => {
            if (!ctxObj) return;
            safeSet(ctxObj, attr, value);
            setCtx(readCtxWithOverflow(ctxObj));
            mxDataCommit(ctxObj).catch(err =>
                console.error("[KHDAEmailCenterWidget] Commit failed:", err)
            );
        },
        [ctxObj, safeSet, readCtxWithOverflow]
    );

    // Update multiple attributes at once (single commit)
    const setMulti = useCallback(
        (updates: Record<string, string>) => {
            if (!ctxObj) return;
            for (const [attr, value] of Object.entries(updates)) {
                safeSet(ctxObj, attr, value);
            }
            setCtx(readCtxWithOverflow(ctxObj));
            mxDataCommit(ctxObj).catch(err =>
                console.error("[KHDAEmailCenterWidget] Commit failed:", err)
            );
        },
        [ctxObj, safeSet, readCtxWithOverflow]
    );

    const reload = useCallback(() => setReloadKey(k => k + 1), []);

    return { ctx, setCtx: setSingle, setCtxMulti: setMulti, reload };
}
