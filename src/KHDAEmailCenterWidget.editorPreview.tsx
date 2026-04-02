import { ReactElement } from "react";
import { KHDAEmailCenterWidgetPreviewProps } from "../typings/KHDAEmailCenterWidgetProps";

export function preview(_props: KHDAEmailCenterWidgetPreviewProps): ReactElement {
    return (
        <div style={{
            display: "flex",
            border: "1px solid #e0e0e0",
            borderRadius: "8px",
            overflow: "hidden",
            height: "400px",
            fontFamily: "sans-serif"
        }}>
            <div style={{
                width: "320px",
                borderRight: "1px solid #e0e0e0",
                display: "flex",
                flexDirection: "column",
                padding: "12px"
            }}>
                <div style={{ padding: "8px", background: "#f8fafc", borderRadius: "6px", marginBottom: "8px", color: "#94a3b8", fontSize: "13px" }}>
                    Search emails...
                </div>
                <div style={{ display: "flex", borderBottom: "1px solid #e0e0e0", marginBottom: "8px" }}>
                    <span style={{ flex: 1, textAlign: "center", padding: "8px", color: "#2563eb", borderBottom: "2px solid #2563eb", fontSize: "13px", fontWeight: 500 }}>Inbox</span>
                    <span style={{ flex: 1, textAlign: "center", padding: "8px", color: "#94a3b8", fontSize: "13px" }}>Drafts</span>
                    <span style={{ flex: 1, textAlign: "center", padding: "8px", color: "#94a3b8", fontSize: "13px" }}>Sent</span>
                </div>
                <div style={{ color: "#94a3b8", textAlign: "center", paddingTop: "40px" }}>
                    KHDA Email Hub Widget
                </div>
            </div>
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "#94a3b8" }}>
                Email detail / compose view
            </div>
        </div>
    );
}

export function getPreviewCss(): string {
    return require("./ui/KHDAEmailCenterWidget.css");
}
