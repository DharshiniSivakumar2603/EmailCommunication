import { ReactElement, useCallback, useRef } from "react";
import { SelectOption } from "../utils/emailMapper";
import { RecipientMultiSelect } from "./RecipientMultiSelect";
import { Translations } from "../utils/i18n";

export interface EmailComposePaneProps {
    mode: string;
    toJson: string;
    ccJson: string;
    bccJson: string;
    subject: string;
    bodyHtml: string;
    contacts: SelectOption[];
    t: Translations;
    onToChange: (json: string) => void;
    onCcChange: (json: string) => void;
    onBccChange: (json: string) => void;
    onSubjectChange: (value: string) => void;
    onBodyChange: (html: string) => void;
    onSend: () => void;
    onSaveDraft: () => void;
    onCancel: () => void;
}

/**
 * EmailComposePane — compose view matching the KHDA design.
 */
export function EmailComposePane({
    toJson,
    ccJson,
    bccJson,
    subject,
    bodyHtml,
    contacts,
    t,
    onToChange,
    onCcChange,
    onBccChange,
    onSubjectChange,
    onBodyChange,
    onSend,
    onSaveDraft,
    onCancel
}: EmailComposePaneProps): ReactElement {
    const editorRef = useRef<HTMLDivElement>(null);

    const handleBodyInput = useCallback(
        (e: React.FormEvent<HTMLDivElement>) => {
            onBodyChange(e.currentTarget.innerHTML);
        },
        [onBodyChange]
    );

    const execCmd = useCallback((command: string, value?: string) => {
        document.execCommand(command, false, value);
        editorRef.current?.focus();
    }, []);

    return (
        <div className="khda-compose-pane" role="main" aria-label="Compose email">
            {/* Recipient fields */}
            <div className="khda-compose-pane__fields">
                <RecipientMultiSelect label={t.to} selectedJson={toJson} contacts={contacts} onChange={onToChange} placeholder={t.addRecipients} />
                <RecipientMultiSelect label={t.cc} selectedJson={ccJson} contacts={contacts} onChange={onCcChange} placeholder={t.addRecipients} />
                <RecipientMultiSelect label={t.bcc} selectedJson={bccJson} contacts={contacts} onChange={onBccChange} placeholder={t.addRecipients} />

                <div className="khda-compose-pane__subject-field">
                    <label className="khda-compose-pane__field-label" htmlFor="compose-subject">{t.subject}</label>
                    <input
                        id="compose-subject"
                        className="khda-compose-pane__subject-input"
                        type="text"
                        value={subject}
                        onChange={e => onSubjectChange(e.target.value)}
                        placeholder={t.enterSubject}
                        aria-label={t.subject}
                    />
                </div>
            </div>

            {/* Body section */}
            <div className="khda-compose-pane__body-section">
                <label className="khda-compose-pane__field-label">{t.body}</label>

                {/* Rich text toolbar */}
                <div className="khda-compose-pane__toolbar" role="toolbar" aria-label="Formatting options">
                    <button className="khda-toolbar-btn" onClick={() => execCmd("bold")} type="button" title={t.bold} aria-label={t.bold}><strong>B</strong></button>
                    <button className="khda-toolbar-btn" onClick={() => execCmd("italic")} type="button" title={t.italic} aria-label={t.italic}><em>I</em></button>
                    <button className="khda-toolbar-btn" onClick={() => execCmd("underline")} type="button" title={t.underline} aria-label={t.underline}><span style={{ textDecoration: "underline" }}>U</span></button>
                    <button className="khda-toolbar-btn" onClick={() => execCmd("strikeThrough")} type="button" title={t.format} aria-label={t.format}>T<span style={{ fontSize: "10px" }}>T</span></button>
                    <span className="khda-toolbar-sep" />
                    <button className="khda-toolbar-btn" onClick={() => execCmd("justifyLeft")} type="button" title={t.alignLeft} aria-label={t.alignLeft}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="17" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="17" y1="18" x2="3" y2="18"/></svg>
                    </button>
                    <button className="khda-toolbar-btn" onClick={() => execCmd("justifyCenter")} type="button" title={t.alignCenter} aria-label={t.alignCenter}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="10" x2="6" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="18" y1="18" x2="6" y2="18"/></svg>
                    </button>
                    <button className="khda-toolbar-btn" onClick={() => execCmd("justifyRight")} type="button" title={t.alignRight} aria-label={t.alignRight}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="21" y1="10" x2="7" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="21" y1="18" x2="7" y2="18"/></svg>
                    </button>
                    <span className="khda-toolbar-sep" />
                    <button className="khda-toolbar-btn" onClick={() => execCmd("indent")} type="button" title={t.indent} aria-label={t.indent}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="12" x2="11" y2="12"/><line x1="21" y1="18" x2="11" y2="18"/><polyline points="3 12 7 16 3 20"/></svg>
                    </button>
                    <button className="khda-toolbar-btn" onClick={() => execCmd("outdent")} type="button" title={t.outdent} aria-label={t.outdent}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="12" x2="11" y2="12"/><line x1="21" y1="18" x2="11" y2="18"/><polyline points="7 12 3 16 7 20"/></svg>
                    </button>
                    <span className="khda-toolbar-sep" />
                    <button className="khda-toolbar-btn" onClick={() => { const url = prompt(t.enterImageUrl); if (url) execCmd("insertImage", url); }} type="button" title={t.image} aria-label={t.image}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                    </button>
                    <button className="khda-toolbar-btn" onClick={() => { const url = prompt(t.enterLinkUrl); if (url) execCmd("createLink", url); }} type="button" title={t.link} aria-label={t.link}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                    </button>
                    <button className="khda-toolbar-btn" type="button" title={t.more} aria-label={t.more}>+</button>
                    <span className="khda-toolbar-spacer" />
                    <button className="khda-toolbar-btn" onClick={() => execCmd("undo")} type="button" title={t.undo} aria-label={t.undo}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
                    </button>
                    <button className="khda-toolbar-btn" onClick={() => execCmd("redo")} type="button" title={t.redo} aria-label={t.redo}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.13-9.36L23 10"/></svg>
                    </button>
                    <button className="khda-toolbar-btn" type="button" title={t.moreOptions} aria-label={t.moreOptions}>&middot;&middot;&middot;</button>
                </div>

                {/* ContentEditable editor */}
                <div
                    ref={editorRef}
                    className="khda-compose-pane__editor"
                    contentEditable
                    onInput={handleBodyInput}
                    dangerouslySetInnerHTML={{ __html: bodyHtml }}
                    role="textbox"
                    aria-multiline="true"
                    aria-label={t.body}
                    suppressContentEditableWarning
                />
            </div>

            {/* Bottom action bar */}
            <div className="khda-compose-pane__action-bar">
                <button className="khda-compose-btn khda-compose-btn--cancel" onClick={onCancel} type="button">{t.cancel}</button>
                <button className="khda-compose-btn khda-compose-btn--draft" onClick={onSaveDraft} type="button">{t.saveAsDraft}</button>
                <div className="khda-compose-btn__send-group">
                    <button className="khda-compose-btn khda-compose-btn--send" onClick={onSend} type="button">{t.send}</button>
                    <button className="khda-compose-btn khda-compose-btn--send-dropdown" type="button" aria-label={t.sendOptions}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                </div>
            </div>
        </div>
    );
}
