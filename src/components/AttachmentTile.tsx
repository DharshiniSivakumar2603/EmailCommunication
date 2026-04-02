import { ReactElement } from "react";
import { AttachmentItem } from "../utils/emailMapper";

export interface AttachmentTileProps {
    attachment: AttachmentItem;
    onDownload: (attachmentId: string) => void;
}

/**
 * AttachmentTile — renders a single attachment matching the KHDA design.
 * Layout: [file icon] | [name + size] | [download icon button]
 * Bordered tile with rounded corners.
 */
export function AttachmentTile({ attachment, onDownload }: AttachmentTileProps): ReactElement {
    return (
        <div className="khda-attachment-tile" role="group" aria-label={attachment.name}>
            {/* File type icon */}
            <div className="khda-attachment-tile__icon-wrap">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#8B1538" strokeWidth="1.5" aria-hidden="true">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                </svg>
            </div>

            {/* File info */}
            <div className="khda-attachment-tile__info">
                <span className="khda-attachment-tile__name" title={attachment.name}>
                    {attachment.name}
                </span>
                <span className="khda-attachment-tile__size">{attachment.size}</span>
            </div>

            {/* Download button */}
            <button
                className="khda-attachment-tile__download"
                onClick={() => onDownload(attachment.id)}
                onKeyDown={e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onDownload(attachment.id);
                    }
                }}
                type="button"
                aria-label={`Download ${attachment.name}`}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="7 10 12 15 17 10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
            </button>
        </div>
    );
}
