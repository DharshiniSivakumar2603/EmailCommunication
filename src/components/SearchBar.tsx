import { ReactElement, useState, useCallback, useRef } from "react";
import { Translations } from "../utils/i18n";

export interface SearchBarProps {
    value: string;
    onChange: (text: string) => void;
    onSearch: () => void;
    t: Translations;
}

/**
 * SearchBar — clean search input matching the KHDA design.
 * Magnifying glass icon on the left, input text, clear on X.
 */
export function SearchBar({ value, onChange, onSearch, t }: SearchBarProps): ReactElement {
    const [focused, setFocused] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "Enter") {
                onSearch();
            }
        },
        [onSearch]
    );

    const handleClear = useCallback(() => {
        onChange("");
        onSearch();
        inputRef.current?.focus();
    }, [onChange, onSearch]);

    return (
        <div className={`khda-search-bar ${focused ? "khda-search-bar--focused" : ""}`}>
            <svg className="khda-search-bar__icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8"/>
                <path d="M21 21l-4.35-4.35"/>
            </svg>
            <input
                ref={inputRef}
                className="khda-search-bar__input"
                type="text"
                placeholder={t.search}
                value={value}
                onChange={e => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                aria-label={t.search}
            />
            {value && (
                <button
                    className="khda-search-bar__clear"
                    onClick={handleClear}
                    aria-label={t.clearSearch}
                    type="button"
                >
                    &times;
                </button>
            )}
        </div>
    );
}
