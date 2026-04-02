/**
 * This file was generated from KHDAEmailCenterWidget.xml
 * WARNING: All changes made to this file will be overwritten
 * @author Mendix Widgets Framework Team
 */
import { CSSProperties } from "react";
import { ActionValue, ListValue } from "mendix";

export type ScreenModeEnum = "Master" | "Partner" | "Project";

export interface KHDAEmailCenterWidgetContainerProps {
    name: string;
    class: string;
    style?: CSSProperties;
    tabIndex?: number;
    screenMode: ScreenModeEnum;
    contextObject?: ListValue;
    actionRefreshInbox?: ActionValue;
    actionOpenEmail?: ActionValue;
    actionSaveDraft?: ActionValue;
    actionSendEmail?: ActionValue;
    actionLabelEmail?: ActionValue;
    actionUnlabelEmail?: ActionValue;
    actionDownloadAttachment?: ActionValue;
}

export interface KHDAEmailCenterWidgetPreviewProps {
    /**
     * @deprecated Deprecated since version 9.18.0. Please use class property instead.
     */
    className: string;
    class: string;
    style: string;
    styleObject?: CSSProperties;
    readOnly: boolean;
    renderMode: "design" | "xray" | "structure";
    translate: (text: string) => string;
    screenMode: ScreenModeEnum;
    contextObject: {} | { caption: string } | { type: string } | null;
    actionRefreshInbox: {} | null;
    actionOpenEmail: {} | null;
    actionSaveDraft: {} | null;
    actionSendEmail: {} | null;
    actionLabelEmail: {} | null;
    actionUnlabelEmail: {} | null;
    actionDownloadAttachment: {} | null;
}
