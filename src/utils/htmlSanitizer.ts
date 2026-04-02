/**
 * htmlSanitizer.ts
 *
 * Provides basic HTML sanitization for rendering email body content.
 * Strips potentially dangerous elements (script, iframe, object, embed, form)
 * and event handler attributes to prevent XSS when using dangerouslySetInnerHTML.
 */

/** Tags that are never allowed in rendered email HTML */
const BLOCKED_TAGS = ["script", "iframe", "object", "embed", "form", "applet", "base", "link"];

/** Regex to match event handler attributes like onclick, onerror, etc. */
const EVENT_HANDLER_REGEX = /\s+on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]*)/gi;

/** Regex to match javascript: protocol in href/src attributes */
const JS_PROTOCOL_REGEX = /(href|src)\s*=\s*["']?\s*javascript\s*:/gi;

/** Regex to match cid: src values in img tags */
const CID_SRC_REGEX = /(<img[^>]+src\s*=\s*["']?\s*)cid:([^"'\s>]+)(["']?)/gi;

/** Map of CID content IDs to Mendix file download URLs */
export interface CidMap {
    [contentId: string]: string;
}

/**
 * Sanitizes an HTML string by removing dangerous tags and attributes.
 * Optionally resolves cid: inline image references using the provided CID map.
 *
 * For production use with untrusted content, consider using a dedicated
 * library like DOMPurify alongside this utility.
 */
export function sanitizeHtml(html: string, cidMap?: CidMap): string {
    if (!html) return "";

    let sanitized = html;

    // Remove blocked tags and their content
    for (const tag of BLOCKED_TAGS) {
        const openClose = new RegExp(`<${tag}[^>]*>[\\s\\S]*?<\\/${tag}>`, "gi");
        const selfClose = new RegExp(`<${tag}[^>]*\\/?>`, "gi");
        sanitized = sanitized.replace(openClose, "");
        sanitized = sanitized.replace(selfClose, "");
    }

    // Remove event handler attributes (onclick, onerror, onload, etc.)
    sanitized = sanitized.replace(EVENT_HANDLER_REGEX, "");

    // Remove javascript: protocol from href/src
    sanitized = sanitized.replace(JS_PROTOCOL_REGEX, '$1=""');

    // Resolve cid: inline images — replace with Mendix file URLs if we have a mapping,
    // otherwise strip the img tag to avoid ERR_UNKNOWN_URL_SCHEME errors
    if (cidMap && Object.keys(cidMap).length > 0) {
        sanitized = sanitized.replace(CID_SRC_REGEX, (_match, prefix, cidValue, suffix) => {
            // Try exact match first, then try matching by filename part (before @)
            const fileUrl = cidMap[cidValue]
                || cidMap[cidValue.split("@")[0]]
                || findCidMatch(cidMap, cidValue);
            if (fileUrl) {
                return `${prefix}${fileUrl}${suffix}`;
            }
            // No match — replace with a transparent 1x1 pixel to preserve table layout
            // (completely removing the img tag can break table-based email signatures)
            return `${prefix}data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7${suffix}`;
        });
    } else {
        // No CID map — replace cid: images with transparent pixel (preserves layout)
        sanitized = sanitized.replace(
            /(<img[^>]+src\s*=\s*["']?\s*)cid:[^"'\s>]+(["']?)/gi,
            '$1data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7$2'
        );
    }

    return sanitized;
}

/**
 * Fuzzy match a CID value against the cidMap keys.
 * CID values can be like "image001.png@01DCB52D.74E08820"
 * and attachment filenames can be "image001.png".
 */
function findCidMatch(cidMap: CidMap, cidValue: string): string | undefined {
    const cidLower = cidValue.toLowerCase();
    const cidFilenamePart = cidLower.split("@")[0];
    for (const [key, url] of Object.entries(cidMap)) {
        const keyLower = key.toLowerCase();
        if (keyLower === cidLower || keyLower === cidFilenamePart) return url;
        // Also match if the key's filename part matches
        if (keyLower.split("@")[0] === cidFilenamePart) return url;
    }
    return undefined;
}

/**
 * Strips all HTML tags and returns plain text.
 * Useful for generating text previews from HTML email bodies.
 */
export function stripHtml(html: string): string {
    if (!html) return "";
    return html
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}
