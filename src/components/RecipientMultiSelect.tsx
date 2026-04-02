import { ReactElement, useState, useCallback, useRef } from "react";
import { SelectOption } from "../utils/emailMapper";

export interface RecipientMultiSelectProps {
    label: string;
    selectedJson: string;
    contacts: SelectOption[];
    onChange: (json: string) => void;
    placeholder?: string;
}

interface Recipient {
    email: string;
    name?: string;
}

/**
 * RecipientMultiSelect — chip-based multi-select matching the KHDA compose design.
 * Shows chips in a single row with overflow chevron indicator.
 * Chips have light purple/blue background with X remove buttons.
 */
export function RecipientMultiSelect({
    label,
    selectedJson,
    contacts,
    onChange,
    placeholder
}: RecipientMultiSelectProps): ReactElement {
    const [inputValue, setInputValue] = useState("");
    const [showSuggestions, setShowSuggestions] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const recipients: Recipient[] = parseRecipients(selectedJson);

    const filteredContacts = contacts.filter(
        c =>
            (c.name.toLowerCase().includes(inputValue.toLowerCase()) ||
                (c.email ?? "").toLowerCase().includes(inputValue.toLowerCase())) &&
            !recipients.some(r => r.email === c.email)
    );

    const addRecipient = useCallback(
        (email: string, name?: string) => {
            if (!email || recipients.some(r => r.email === email)) return;
            const updated = [...recipients, { email, name }];
            onChange(JSON.stringify(updated));
            setInputValue("");
            setShowSuggestions(false);
            inputRef.current?.focus();
        },
        [recipients, onChange]
    );

    const removeRecipient = useCallback(
        (email: string) => {
            const updated = recipients.filter(r => r.email !== email);
            onChange(JSON.stringify(updated));
        },
        [recipients, onChange]
    );

    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "Enter" && inputValue.trim()) {
                e.preventDefault();
                const match = filteredContacts[0];
                if (match) {
                    addRecipient(match.email ?? match.name, match.name);
                } else if (inputValue.includes("@")) {
                    addRecipient(inputValue.trim());
                }
            } else if (e.key === "Backspace" && !inputValue && recipients.length > 0) {
                removeRecipient(recipients[recipients.length - 1].email);
            }
        },
        [inputValue, filteredContacts, addRecipient, removeRecipient, recipients]
    );

    return (
        <div className="khda-recipient-field">
            <label className="khda-recipient-field__label">{label}</label>
            <div className="khda-recipient-field__box">
                <div className="khda-recipient-field__chips-row">
                    {recipients.map(r => (
                        <span key={r.email} className="khda-recipient-chip">
                            <span className="khda-recipient-chip__text">{r.name || r.email}</span>
                            <button
                                className="khda-recipient-chip__remove"
                                onClick={() => removeRecipient(r.email)}
                                aria-label={`Remove ${r.name || r.email}`}
                                type="button"
                            >
                                &times;
                            </button>
                        </span>
                    ))}
                    <input
                        ref={inputRef}
                        className="khda-recipient-field__input"
                        type="text"
                        value={inputValue}
                        onChange={e => {
                            setInputValue(e.target.value);
                            setShowSuggestions(true);
                        }}
                        onKeyDown={handleKeyDown}
                        onFocus={() => setShowSuggestions(true)}
                        onBlur={() => {
                            setTimeout(() => setShowSuggestions(false), 200);
                        }}
                        placeholder={recipients.length === 0 ? (placeholder || "Add recipients...") : ""}
                        aria-label={`${label} recipients`}
                    />
                </div>
                {/* Overflow chevron indicator */}
                {recipients.length > 6 && (
                    <span className="khda-recipient-field__overflow" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="6 9 12 15 18 9"/>
                        </svg>
                    </span>
                )}
            </div>
            {showSuggestions && filteredContacts.length > 0 && (
                <ul className="khda-recipient-field__suggestions" role="listbox">
                    {filteredContacts.slice(0, 8).map(c => (
                        <li
                            key={c.id}
                            className="khda-recipient-field__suggestion"
                            role="option"
                            aria-selected={false}
                            onMouseDown={e => {
                                e.preventDefault();
                                addRecipient(c.email ?? c.name, c.name);
                            }}
                        >
                            <span className="khda-recipient-field__suggestion-name">{c.name}</span>
                            {c.email && (
                                <span className="khda-recipient-field__suggestion-email">{c.email}</span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function parseRecipients(json: string): Recipient[] {
    if (!json) return [];
    try {
        return JSON.parse(json) as Recipient[];
    } catch {
        return [];
    }
}
