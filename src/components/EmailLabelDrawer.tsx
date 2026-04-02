import { ReactElement, useState } from "react";
import { SelectOption } from "../utils/emailMapper";
import { Translations } from "../utils/i18n";

export interface EmailLabelDrawerProps {
    emailSubject: string;
    projects: SelectOption[];
    partners: SelectOption[];
    accounts: SelectOption[];
    selectedProjectIds: string[];
    selectedPartnerIds: string[];
    selectedAccountId: string;
    t: Translations;
    onProjectToggle: (id: string) => void;
    onPartnerToggle: (id: string) => void;
    onAccountSelect: (id: string) => void;
    onSave: () => void;
    onClose: () => void;
}

/**
 * MultiSelectField — reusable checkbox dropdown for multi-select.
 */
function MultiSelectField({
    id,
    label,
    placeholder,
    options,
    selectedIds,
    onToggle
}: {
    id: string;
    label: string;
    placeholder: string;
    options: SelectOption[];
    selectedIds: string[];
    onToggle: (id: string) => void;
}): ReactElement {
    const [open, setOpen] = useState(false);

    const selectedItems = options.filter(o => selectedIds.includes(o.id));

    return (
        <div className="khda-label-overlay__field">
            <label className="khda-label-overlay__field-label" htmlFor={id}>{label}</label>
            <div className="khda-multiselect" id={id}>
                {/* Selected chips + trigger */}
                <div
                    className="khda-multiselect__trigger"
                    onClick={() => setOpen(!open)}
                    role="button"
                    tabIndex={0}
                    aria-expanded={open}
                    onKeyDown={e => { if (e.key === "Enter" || e.key === " ") setOpen(!open); }}
                >
                    {selectedItems.length === 0 && (
                        <span className="khda-multiselect__placeholder">{placeholder}</span>
                    )}
                    {selectedItems.length > 0 && (
                        <div className="khda-multiselect__chips">
                            {selectedItems.map(item => (
                                <span key={item.id} className="khda-multiselect__chip">
                                    <span className="khda-multiselect__chip-text">{item.name}</span>
                                    <button
                                        type="button"
                                        className="khda-multiselect__chip-remove"
                                        onClick={e => { e.stopPropagation(); onToggle(item.id); }}
                                        aria-label={`Remove ${item.name}`}
                                    >×</button>
                                </span>
                            ))}
                        </div>
                    )}
                    <svg className="khda-multiselect__arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points={open ? "18 15 12 9 6 15" : "6 9 12 15 18 9"} />
                    </svg>
                </div>

                {/* Dropdown */}
                {open && (
                    <div className="khda-multiselect__dropdown">
                        {options.length === 0 && (
                            <div className="khda-multiselect__empty">No options available</div>
                        )}
                        {options.map(option => (
                            <label key={option.id} className="khda-multiselect__option">
                                <input
                                    type="checkbox"
                                    checked={selectedIds.includes(option.id)}
                                    onChange={() => onToggle(option.id)}
                                    className="khda-multiselect__checkbox"
                                />
                                <span className="khda-multiselect__option-text">{option.name}</span>
                            </label>
                        ))}
                    </div>
                )}
            </div>
            {/* Click-away layer */}
            {open && <div className="khda-multiselect__backdrop" onClick={() => setOpen(false)} />}
        </div>
    );
}

/**
 * EmailLabelDrawer — modal overlay matching the KHDA design.
 * Project and Partner are multi-select, Account is single-select.
 */
export function EmailLabelDrawer({
    emailSubject,
    projects,
    partners,
    accounts,
    selectedProjectIds,
    selectedPartnerIds,
    selectedAccountId,
    t,
    onProjectToggle,
    onPartnerToggle,
    onAccountSelect,
    onSave,
    onClose
}: EmailLabelDrawerProps): ReactElement {
    return (
        <div className="khda-label-overlay" role="dialog" aria-modal="true" aria-label={t.labelEmail}>
            <div className="khda-label-overlay__backdrop" onClick={onClose} />
            <div className="khda-label-overlay__panel">
                <div className="khda-label-overlay__header">
                    <h2 className="khda-label-overlay__title">{t.labelEmail}</h2>
                    <button className="khda-label-overlay__close" onClick={onClose} type="button" aria-label={t.close}>&times;</button>
                </div>
                <div className="khda-label-overlay__subject">
                    <span className="khda-label-overlay__subject-label">{t.subjectPrefix}</span>
                    <span className="khda-label-overlay__subject-value">{emailSubject}</span>
                </div>
                <div className="khda-label-overlay__form">
                    {/* Project — multi-select */}
                    <MultiSelectField
                        id="label-project"
                        label={t.project}
                        placeholder={t.selectTheProject}
                        options={projects}
                        selectedIds={selectedProjectIds}
                        onToggle={onProjectToggle}
                    />

                    {/* Partner — multi-select */}
                    <MultiSelectField
                        id="label-partner"
                        label={t.partner}
                        placeholder={t.selectThePartner}
                        options={partners}
                        selectedIds={selectedPartnerIds}
                        onToggle={onPartnerToggle}
                    />

                    {/* Account — single-select */}
                    <div className="khda-label-overlay__field">
                        <label className="khda-label-overlay__field-label" htmlFor="label-account">{t.account}</label>
                        <div className="khda-label-overlay__select-wrap">
                            <select id="label-account" className="khda-label-overlay__select" value={selectedAccountId} onChange={e => onAccountSelect(e.target.value)} aria-label={t.selectTheAccount}>
                                <option value="">{t.selectTheAccount}</option>
                                {accounts.map(a => (<option key={a.id} value={a.id}>{a.name}</option>))}
                            </select>
                            <svg className="khda-label-overlay__select-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
                        </div>
                    </div>
                </div>
                <div className="khda-label-overlay__footer">
                    <button className="khda-label-overlay__cancel-btn" onClick={onClose} type="button">{t.cancel}</button>
                    <button className="khda-label-overlay__save-btn" onClick={onSave} type="button">{t.save}</button>
                </div>
            </div>
        </div>
    );
}
