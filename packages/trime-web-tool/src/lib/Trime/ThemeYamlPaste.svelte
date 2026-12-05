<script lang="ts">
    import { getToastStore } from "@skeletonlabs/skeleton";
    import { createEventDispatcher, tick } from "svelte";
    import { get } from "svelte/store";
    import { mergeTheme, parseThemeYaml, themeFromObject, themeToYaml, type Theme, type TrimeVersion } from "trime-web-core";
    import { toastError } from "$lib/utils/error";
    import { syncPersistHideStore } from "./utils/recovery";
    import { bumpPreview, persistHideKeySymbols } from "./utils/revision";
    import {
        commitMergedTheme,
        describeMergeOverwrites,
        describeThemeYamlSections,
        hasStandaloneKeys,
        isEditablePasteTarget,
        type ImportMode,
        type ImportReport,
    } from "./utils/themePaste";

    export var theme: Theme;
    export var busy: boolean = false;
    export var report: ImportReport | null = null;

    const dispatch = createEventDispatcher<{ applied: { resetSelection: boolean } }>();
    const toastStore = getToastStore();
    var dialog: HTMLDialogElement;
    var pending: {
        obj: Record<string, unknown>;
        source: string;
        label: string;
        warnings: string[];
        overwrites: ReturnType<typeof describeMergeOverwrites>;
    } | null = null;
    var undo: { theme: Theme; hideSymbols: boolean; importedState: string } | null = null;
    var mode: ImportMode = "merge";
    var mergeVersion: TrimeVersion;
    $: incomingVersion = pending?.obj.supported_trime_version;
    $: openVersion = incomingVersion === "3.3.12" ? "3.3.12" : "3.3.11";
    $: versionConflict =
        (incomingVersion === "3.3.11" || incomingVersion === "3.3.12") &&
        incomingVersion !== theme.targetTrimeVersion;

    function editorState() {
        return JSON.stringify([themeToYaml(theme.clone()), get(persistHideKeySymbols)]);
    }

    async function previewImport(read: () => Promise<string>, source: string, defaultMode: ImportMode, quiet = false) {
        if (busy) return;
        busy = true;
        try {
            const text = await read();
            if (!text.trim()) {
                if (!quiet) toastError(toastStore, `${source}沒有可匯入的內容`);
                return;
            }
            const { obj, warnings } = parseThemeYaml(text);
            const label = describeThemeYamlSections(obj);
            if (!label) {
                if (!quiet) toastError(toastStore, "這份 YAML 沒有可匯入的主題欄位");
                return;
            }
            pending = { obj, source, label, warnings: [...new Set(warnings)], overwrites: describeMergeOverwrites(theme, obj) };
            mode = defaultMode;
            mergeVersion = theme.targetTrimeVersion;
            await tick();
            dialog.showModal();
        } catch (err) {
            pending = null;
            toastError(toastStore, `無法匯入 ${source}：${(err as Error).message}`);
        } finally {
            if (!dialog.open) busy = false;
        }
    }

    async function applyImport() {
        if (!pending) return;
        try {
            const previous = { theme: theme.clone(), hideSymbols: get(persistHideKeySymbols) };
            if (mode === "merge") {
                const merged = mergeTheme(theme, pending.obj);
                merged.targetTrimeVersion = mergeVersion;
                commitMergedTheme(theme, merged);
                theme = theme;
            } else {
                const opened = themeFromObject(pending.obj);
                theme = hasStandaloneKeys(pending.obj) ? mergeTheme(opened, { keys: pending.obj.keys }) : opened;
            }
            syncPersistHideStore(theme);
            bumpPreview();
            await tick();
            undo = { ...previous, importedState: editorState() };
            report = { source: pending.source, mode, warnings: pending.warnings, undone: false };
            dialog.close();
            dispatch("applied", { resetSelection: mode === "open" });
        } catch (err) {
            toastError(toastStore, `匯入失敗：${(err as Error).message}`);
        }
    }

    export function undoLastImport() {
        if (!undo || !report || busy) return;
        if (undo.importedState !== editorState() && !confirm("匯入後已有編輯。復原上次匯入也會捨棄之後的變更，確定復原？")) {
            return;
        }
        theme = undo.theme;
        syncPersistHideStore(theme, undo.hideSymbols);
        undo = null;
        report = { ...report, undone: true };
        bumpPreview();
        dispatch("applied", { resetSelection: true });
    }

    export function pasteWithConfirm(): Promise<void> {
        return previewImport(() => navigator.clipboard.readText(), "剪貼簿", "merge");
    }

    export function importFile(file: File): Promise<void> {
        return previewImport(() => file.text(), file.name, "merge");
    }

    export function importFromGallery(text: string): Promise<void> {
        return previewImport(() => Promise.resolve(text), "Gallery", "open");
    }

    function onWindowKeydown(e: KeyboardEvent) {
        if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== "v") return;
        if (isEditablePasteTarget(e.target)) return;
        e.preventDefault();
        void previewImport(() => navigator.clipboard.readText(), "剪貼簿", "merge", true);
    }
</script>

<svelte:window on:keydown={onWindowKeydown} />

<dialog
    bind:this={dialog}
    on:close={() => {
        pending = null;
        busy = false;
    }}
    aria-labelledby="theme-import-title"
    class="card m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto p-5 text-surface-900 backdrop:bg-black/50 dark:text-surface-50"
>
    {#if pending}
        <form on:submit|preventDefault={applyImport} class="space-y-4">
            <div class="space-y-1">
                <h2 id="theme-import-title" class="h4">匯入主題 YAML</h2>
                <p class="break-words text-sm">{pending.source} · {pending.label}</p>
            </div>

            <fieldset class="space-y-2">
                <legend class="mb-1 text-sm font-medium">匯入方式</legend>
                <label class="variant-ringed flex items-center gap-2 rounded-md p-2 text-sm">
                    <input type="radio" name="import-mode" value="merge" bind:group={mode} />
                    合併到目前主題
                </label>
                <label class="variant-ringed flex items-center gap-2 rounded-md p-2 text-sm">
                    <input type="radio" name="import-mode" value="open" bind:group={mode} />
                    開啟為新主題
                </label>
            </fieldset>

            {#if mode === "merge"}
                {#if pending.overwrites.length}
                    <div class="variant-soft-warning space-y-1 rounded-md p-3 text-sm">
                        <p class="font-medium">會覆蓋目前主題中的下列項目</p>
                        <ul class="list-disc space-y-1 pl-5">
                            {#each pending.overwrites as group (group.label)}
                                <li class="break-words">{group.label}　{group.ids.join("、")}</li>
                            {/each}
                        </ul>
                    </div>
                {:else}
                    <p class="text-sm">沒有同 ID 的鍵盤、配色或主題鍵需要覆蓋。</p>
                {/if}

                {#if versionConflict}
                    <div class="space-y-1">
                        <label for="merge-trime-version" class="block text-sm font-medium">合併後的目標同文版本</label>
                        <select id="merge-trime-version" bind:value={mergeVersion} class="select w-full">
                            <option value={theme.targetTrimeVersion}>保留目前版本 {theme.targetTrimeVersion}</option>
                            <option value={incomingVersion}>切換到 YAML 標示的 {incomingVersion}</option>
                        </select>
                    </div>
                {/if}
            {:else}
                <p class="break-words text-sm">
                    會以{typeof pending.obj.name === "string" && pending.obj.name.trim()
                        ? `「${pending.obj.name}」`
                        : "這份 YAML"}取代目前的編輯稿，缺少的段落會使用預設值。目標同文版本為 {openVersion}。
                </p>
            {/if}

            {#if pending.warnings.length}
                <details class="variant-soft-warning rounded-md p-3 text-sm">
                    <summary class="cursor-pointer font-medium">匯入警告（{pending.warnings.length}）</summary>
                    <ul class="mt-2 list-disc space-y-1 pl-5">
                        {#each pending.warnings as warning (warning)}
                            <li class="break-words">{warning}</li>
                        {/each}
                    </ul>
                </details>
            {/if}

            <div class="flex flex-wrap justify-end gap-2">
                <button type="button" class="btn variant-ghost-surface" on:click={() => dialog.close()}>取消</button>
                <button type="submit" class="btn variant-filled-primary">
                    {mode === "merge" ? "確認合併" : "確認開啟"}
                </button>
            </div>
        </form>
    {/if}
</dialog>
