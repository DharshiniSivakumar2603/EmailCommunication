/**
 * dateGrouping.ts
 *
 * Groups emails into date-based categories: Today, Yesterday, Last Week, Older.
 * Used by EmailListPane to render grouped email sections.
 * Supports localized labels via DateGroupLabels.
 */

export type DateGroupKey = "Today" | "Yesterday" | "Last Week" | "Older";

export interface DateGroupLabels {
    today: string;
    yesterday: string;
    lastWeek: string;
    older: string;
}

const DEFAULT_LABELS: DateGroupLabels = {
    today: "Today",
    yesterday: "Yesterday",
    lastWeek: "Last Week",
    older: "Older"
};

export interface GroupedItem<T> {
    group: string;
    items: T[];
}

/**
 * Determines which date group key a given date belongs to.
 */
export function getDateGroupKey(date: Date): DateGroupKey {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const lastWeekStart = new Date(today);
    lastWeekStart.setDate(lastWeekStart.getDate() - 7);

    const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    if (target.getTime() >= today.getTime()) {
        return "Today";
    } else if (target.getTime() >= yesterday.getTime()) {
        return "Yesterday";
    } else if (target.getTime() >= lastWeekStart.getTime()) {
        return "Last Week";
    }
    return "Older";
}

function keyToLabel(key: DateGroupKey, labels: DateGroupLabels): string {
    switch (key) {
        case "Today": return labels.today;
        case "Yesterday": return labels.yesterday;
        case "Last Week": return labels.lastWeek;
        case "Older": return labels.older;
    }
}

/**
 * Groups an array of items by date category.
 * @param items - Array of items to group
 * @param getDate - Function to extract the date from each item
 * @param labels - Optional localized labels for date groups
 * @returns Array of GroupedItem objects in chronological order (Today first)
 */
export function groupByDate<T>(items: T[], getDate: (item: T) => Date, labels?: DateGroupLabels): GroupedItem<T>[] {
    const l = labels || DEFAULT_LABELS;
    const groups: Record<DateGroupKey, T[]> = {
        "Today": [],
        "Yesterday": [],
        "Last Week": [],
        "Older": []
    };

    for (const item of items) {
        const group = getDateGroupKey(getDate(item));
        groups[group].push(item);
    }

    const order: DateGroupKey[] = ["Today", "Yesterday", "Last Week", "Older"];
    return order
        .filter(g => groups[g].length > 0)
        .map(g => ({ group: keyToLabel(g, l), items: groups[g] }));
}
