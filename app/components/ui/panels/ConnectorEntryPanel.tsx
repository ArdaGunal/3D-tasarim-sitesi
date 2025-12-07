import React from 'react';
import { Zap } from 'lucide-react';

interface ConnectorEntryPanelProps {
    isRefining: boolean;
    connectorMode: boolean;
    parts: any[];
    selectedPartIds: string[];
    setBaseParts: (parts: any[]) => void;
    setConnectorMode: (mode: boolean) => void;
    setActiveJoints?: (joints: any[]) => void;
    setIsPlacing: (v: boolean) => void;
}

/**
 * ConnectorEntryPanel - Shows "Add Connection" button when 2 parts are selected
 * This appears in the right sidebar when user is ready to add connectors
 */
export function ConnectorEntryPanel({
    isRefining, connectorMode, parts, selectedPartIds,
    setBaseParts, setConnectorMode, setIsPlacing
}: ConnectorEntryPanelProps) {
    // Only show when: not refining, not in connector mode, and exactly 2 parts selected
    if (isRefining || connectorMode || parts.length === 0 || selectedPartIds.length !== 2) {
        return null;
    }

    return (
        <div className="pointer-events-auto p-4 rounded-2xl bg-card/90 backdrop-blur-xl border border-border shadow-2xl space-y-3 animate-in fade-in slide-in-from-right-4">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
                <div className="text-primary"><Zap size={18} /></div>
                <span className="font-bold text-sm">Add Connection</span>
            </div>
            <button
                onClick={() => {
                    // Set base parts only on first entry
                    if (!connectorMode) {
                        setBaseParts([...parts]);
                    }
                    setConnectorMode(true);
                    setIsPlacing(false);
                }}
                className="w-full py-2 rounded-xl bg-blue-600 text-white font-bold text-xs shadow-lg flex items-center justify-center gap-2 hover:bg-blue-500"
            >
                <Zap size={14} /> Open Connector Tools
            </button>
        </div>
    );
}
