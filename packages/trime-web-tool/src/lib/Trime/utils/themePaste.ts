import { isUnmodifiedBuiltinPreset, PresetKey, type Theme } from "trime-web-core";

export type ImportMode = "merge" | "open";
export type ImportReport = {
    source: string;
    mode: ImportMode;
    warnings: string[];
    undone: boolean;
};

export function hasStandaloneKeys(obj: Record<string, unknown>): boolean {
    return Array.isArray(obj.keys) && !(
        obj.preset_color_schemes || obj.preset_keyboards || obj.style || obj.preset_keys ||
        obj.preedit || obj.window || obj.tool_bar
    );
}

export function describeMergeOverwrites(theme: Theme, obj: Record<string, unknown>) {
    const standaloneKeys = hasStandaloneKeys(obj);
    const keyboardIds = new Set(Object.keys(obj.preset_keyboards ?? {}));
    const schemeIds = new Set(Object.keys(obj.preset_color_schemes ?? {}));
    const presetIds = new Set(theme.presetKeys.map((key) => key.id));
    const groups = [
        {
            label: standaloneKeys ? "鍵盤的按鍵列表" : "鍵盤",
            ids: standaloneKeys
                ? theme.keyboards.slice(0, 1).map((keyboard) => keyboard.schemaId)
                : theme.keyboards.map((keyboard) => keyboard.schemaId).filter((id) => keyboardIds.has(id)),
        },
        {
            label: "配色",
            ids: theme.colorSchemes.map((scheme) => scheme.schemaId).filter((id) => schemeIds.has(id)),
        },
        {
            label: "主題鍵",
            ids: Object.entries(obj.preset_keys ?? {})
                .filter(([id, spec]) => {
                    if (!presetIds.has(id)) return false;
                    const preset = new PresetKey();
                    preset.fromObject(spec, id);
                    return !isUnmodifiedBuiltinPreset(id, preset);
                })
                .map(([id]) => id),
        },
    ];
    return groups.filter(({ ids }) => ids.length);
}

export function describeThemeYamlSections(obj: any): string {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return "";
    var parts: string[] = [];
    if (obj.style) parts.push("樣式");
    if (obj.preedit) parts.push("預編輯區");
    if (obj.window) parts.push("候選窗口");
    if (obj.tool_bar) parts.push("工具欄");
    if (obj.preset_color_schemes) parts.push("配色");
    if (obj.preset_keyboards) parts.push("鍵盤");
    if (obj.preset_keys) parts.push("主題鍵");
    if (hasStandaloneKeys(obj)) parts.push("按鍵列表");
    if (obj.fallback_colors) parts.push("後備顔色");
    if (
        typeof obj.name === "string" ||
        typeof obj.config_version === "string" ||
        typeof obj.author === "string" ||
        typeof obj.description === "string" ||
        obj.supported_trime_version === "3.3.11" ||
        obj.supported_trime_version === "3.3.12"
    ) {
        parts.push("主題資訊");
    }
    return parts.join("、");
}

/** True when Ctrl/Cmd+V should stay with the focused field. */
export function isEditablePasteTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    var el = target as HTMLElement;
    if (el.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']")) {
        return true;
    }
    return !!el.isContentEditable;
}

/**
 * Apply merge result onto the live editor Theme.
 * Always assign **new** array/object references for collections so one-way UI props update;
 * never rely on `bind:colorSchemes` (it snaps YAML paste back to the pre-paste list).
 */
export function commitMergedTheme(dst: Theme, src: Theme): void {
    dst.targetTrimeVersion = src.targetTrimeVersion;
    dst.config_version = src.config_version;
    dst.name = src.name;
    dst.author = src.author;
    dst.description = src.description;
    dst.style = src.style;
    // Keep same fallback object ref if bound; copy keys in place.
    var fb = dst.fallbackColors;
    for (let k of Object.keys(fb)) delete fb[k];
    Object.assign(fb, src.fallbackColors);
    dst.colorSchemes = src.colorSchemes.map((s) => s.clone());
    dst.keyboards = src.keyboards.map((k) => k.clone());
    dst.presetKeys = src.presetKeys.map((p) => p.clone());
}
