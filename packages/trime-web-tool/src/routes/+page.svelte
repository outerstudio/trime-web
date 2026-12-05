<script lang="ts">
    import { browser } from "$app/environment";
    import { onNavigate } from "$app/navigation";
    import { onMount, tick } from "svelte";
    import { fade } from "svelte/transition";
    import Icon from "@iconify/svelte";

    import SmoothDiv from "$lib/Component/SmoothDiv.svelte";
    import Details from "$lib/Component/Details.svelte";
    import { Theme } from "trime-web-core";
    import { getToastStore } from "@skeletonlabs/skeleton";
    import ColorsEditor from "$lib/Trime/ColorSchemeEdit.svelte";
    import SchemaGallery from "$lib/Trime/ColorSchemeGallery.svelte";
    import KeyboardEdit from "$lib/Trime/KeyboardEdit.svelte";
    import KeyboardGallery from "$lib/Trime/KeyboardGallery.svelte";
    import Preview from "$lib/Trime/Preview.svelte";
    import ExportBar from "$lib/Trime/ExportBar.svelte";
    import BatchKeyEdit from "$lib/Trime/BatchKeyEdit.svelte";
    import PredefinedLayout from "$lib/Trime/PredefinedLayout.svelte";
    import PredefinedColor from "$lib/Trime/PredefinedColor.svelte";
    import CustomLayout from "$lib/Trime/CustomLayout.svelte";
    import StyleEdit from "$lib/Trime/StyleEdit.svelte";
    import KeyEdit from "$lib/Trime/KeyEditor.svelte";
    import Manual from "$lib/Trime/Manual.svelte";
    import ThemeYamlPaste from "$lib/Trime/ThemeYamlPaste.svelte";
    import {
        loadTheme,
        saveTheme,
        THEME_STORAGE_KEY,
    } from "$lib/Trime/utils/recovery";
    import type { ImportReport } from "$lib/Trime/utils/themePaste";
    import { toastWarn } from "$lib/utils/error";
    import { bumpPreview, previewRevision } from "$lib/Trime/utils/revision";

    /** Must match trime-web-gallery `GALLERY_OPEN_THEME_KEY`. */
    const GALLERY_OPEN_THEME_KEY = "trimeGalleryOpenTheme";
    const toastStore = getToastStore();

    var theme: Theme = new Theme();
    var themeYamlPaste: ThemeYamlPaste;
    var yamlMergeBusy: boolean = false;
    var importReport: ImportReport | null = null;
    theme.targetTrimeVersion = "3.3.12";
    var indexSchema = 0;
    var indexKeyboard = 0;
    $: currentSchema = theme.colorSchemes[indexSchema];
    $: currentKeyboard = theme.keyboards[indexKeyboard];
    $: extraNames = theme.presetKeys.map((p) => p.id);
    $: if (indexSchema >= theme.colorSchemes.length) indexSchema = 0;
    $: if (indexKeyboard >= theme.keyboards.length) indexKeyboard = 0;

    var predefinedKeyboards: object[] = [];
    var predefinedSchemes: object[] = [];
    var customThemes: object[];

    const [actExport, actTemp, actSave, actBatch] = [1, 2, 3, 4];
    var actionTab = 0;
    const actNames = {
        [actSave]: "儲存/讀取",
        [actExport]: "導出/導入",
        [actTemp]: "載入模板",
        [actBatch]: "佈局編輯",
    };
    const selectActTab = (tab: number) => {
        // Sticky CSS already requires !actionTab; do not clear stickyPreview here
        // or panel on:done leaves 置頂 cancelled.
        actionTab = actionTab === tab ? 0 : tab;
    };
    const collapseActionPanel = () => {
        actionTab = 0;
    };

    var editorTab = 0;
    const [editKey, editColor, editLayout] = [0, 1, 2];
    const editNames = {
        [editKey]: "按鍵",
        [editColor]: "配色",
        [editLayout]: "鍵盤",
    };
    const selectEditTab = (tab: number) => {
        editorTab = tab;
    };

    var selectedKey: { row: number; col: number } = { row: 0, col: 0 };
    const selectKey = (row: number, col: number) => {
        selectedKey = { row, col };
    };

    var stickyPreview = true;
    var landscapePreview = false;
    const onStickyClick = () => {
        stickyPreview = !stickyPreview;
        if (stickyPreview) {
            actionTab = 0;
        }
    };

    const recoveryKey = THEME_STORAGE_KEY;
    const loadLocalData = () => {
        const saved = loadTheme(recoveryKey);
        if (saved) theme = saved;
        if (indexSchema >= theme.colorSchemes.length) indexSchema = 0;
        if (indexKeyboard >= theme.keyboards.length) indexKeyboard = 0;
    };
    const saveLocalData = () => {
        saveTheme(recoveryKey, theme);
    };

    async function onYamlApplied(event: CustomEvent<{ resetSelection: boolean }>) {
        if (event.detail.resetSelection) {
            indexSchema = 0;
            indexKeyboard = 0;
            selectedKey = { row: 0, col: 0 };
        }
        actionTab = actExport;
        await tick();
        try {
            saveTheme(recoveryKey, theme.clone());
        } catch (err) {
            toastWarn(toastStore, `無法儲存編輯進度：${(err as Error).message}`);
        }
    }

    /** Handoff from /gallery via sessionStorage + ?from=gallery */
    const importFromGalleryIfRequested = () => {
        var url = new URL(window.location.href);
        if (url.searchParams.get("from") !== "gallery") return;
        url.searchParams.delete("from");
        var cleaned = `${url.pathname}${url.search}${url.hash}`;
        history.replaceState(history.state, "", cleaned);
        try {
            const yaml = sessionStorage.getItem(GALLERY_OPEN_THEME_KEY);
            sessionStorage.removeItem(GALLERY_OPEN_THEME_KEY);
            if (yaml) void themeYamlPaste.importFromGallery(yaml);
        } catch (err) {
            toastWarn(toastStore, `無法讀取 Gallery 主題：${(err as Error).message}`);
        }
    };
    const onVisibilityChange = (e: Event & { currentTarget: EventTarget & Document }) => {
        if (e.currentTarget.visibilityState === "hidden") {
            saveLocalData();
        }
    };
    onNavigate(saveLocalData);
    if (browser) loadLocalData();
    onMount(importFromGalleryIfRequested);
</script>

<svelte:document on:visibilitychange={onVisibilityChange} />
<svelte:window on:input={bumpPreview} on:change={bumpPreview} />
<ThemeYamlPaste
    bind:this={themeYamlPaste}
    bind:theme
    bind:busy={yamlMergeBusy}
    bind:report={importReport}
    on:applied={onYamlApplied}
/>

<div
    class="gap-4 max-lg:flex max-lg:flex-col lg:grid lg:grid-cols-2"
    on:input={bumpPreview}
    on:change={bumpPreview}
>
    <div
        class="-top-44 z-10 flex flex-col gap-4 py-3 lg:col-start-2 lg:h-full"
        class:sticky={!actionTab && stickyPreview}
    >
        <div class="variant-ringed mx-auto flex w-full max-w-xl flex-col overflow-hidden rounded-md">
            <div class="flex h-10 items-stretch">
                {#each [actSave, actExport, actTemp, actBatch] as tab}
                    <button
                        on:click={() => {
                            selectActTab(tab);
                        }}
                        class:variant-soft={actionTab === tab}
                        class="flex min-w-0 flex-1 items-center justify-center gap-1 px-1 text-sm hover:variant-ghost"
                    >
                        {actNames[tab]}
                        {#if tab === actExport && importReport && !importReport.undone && importReport.warnings.length}
                            <span class="text-xs text-warning-700 dark:text-warning-300" title="匯入警告">
                                ({importReport.warnings.length})
                            </span>
                        {/if}
                        {#if actionTab === tab}
                            <Icon icon="mdi:chevron-up" class="h-4 w-4 shrink-0 opacity-70" />
                        {/if}
                    </button>
                {/each}
            </div>
            <SmoothDiv height outerClass="w-full" class="w-full">
                {#if actionTab === actExport}
                    <div in:fade class="variant-soft w-full p-2">
                        <ExportBar
                            bind:theme
                            {yamlMergeBusy}
                            onImportYamlFile={(file) => themeYamlPaste.importFile(file)}
                            onPasteYaml={() => themeYamlPaste.pasteWithConfirm()}
                            on:done={collapseActionPanel}
                        />
                        {#if importReport}
                            <div class="mt-2 space-y-2 rounded-md border border-surface-500/30 p-2 text-sm">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <p class="min-w-0 break-words" role="status">
                                        {importReport.undone
                                            ? "已復原上次匯入"
                                            : importReport.mode === "merge" ? "已合併到目前主題" : "已開啟為新主題"}
                                        <span class="opacity-80">· {importReport.source}</span>
                                    </p>
                                    {#if !importReport.undone}
                                        <button
                                            type="button"
                                            class="btn btn-sm variant-ringed"
                                            disabled={yamlMergeBusy}
                                            on:click={() => themeYamlPaste.undoLastImport()}
                                        >
                                            復原上次匯入
                                        </button>
                                    {/if}
                                </div>
                                {#if importReport.warnings.length}
                                    <details class="variant-soft-warning rounded-md p-2">
                                        <summary class="cursor-pointer">匯入警告（{importReport.warnings.length}）</summary>
                                        <ul class="mt-2 list-disc space-y-1 break-words pl-5">
                                            {#each importReport.warnings as warning (warning)}
                                                <li>{warning}</li>
                                            {/each}
                                        </ul>
                                    </details>
                                {/if}
                            </div>
                        {/if}
                    </div>
                {:else if actionTab === actTemp}
                    <div
                        in:fade
                        class="variant-soft flex max-h-[40vh] w-full flex-col gap-2 overflow-y-auto p-2"
                    >
                        <div class="text-sm opacity-80">鍵盤模板</div>
                        <PredefinedLayout
                            bind:keyboard={theme.keyboards[indexKeyboard]}
                            bind:predefinedKeyboards
                            on:done={collapseActionPanel}
                        />
                        {#if theme.colorSchemes[indexSchema]}
                            <div class="text-sm opacity-80">配色模板</div>
                            <PredefinedColor
                                bind:scheme={theme.colorSchemes[indexSchema]}
                                bind:predefinedSchemes
                                on:done={collapseActionPanel}
                            />
                        {/if}
                    </div>
                {:else if actionTab === actSave}
                    <div in:fade class="variant-soft w-full p-2">
                        <CustomLayout bind:theme bind:customThemes on:done={collapseActionPanel} />
                    </div>
                {:else if actionTab === actBatch}
                    <div in:fade class="variant-soft w-full p-2">
                        <BatchKeyEdit
                            bind:keyboard={theme.keyboards[indexKeyboard]}
                            on:done={collapseActionPanel}
                        />
                    </div>
                {/if}
            </SmoothDiv>
        </div>

        <div class="mx-auto flex w-full max-w-xl flex-col gap-4 px-1">
            <div class="variant-ringed flex flex-col rounded-md">
                <div class="variant-ringed flex h-10 items-center justify-center rounded-t-md">配色</div>
                <div class="overflow-x-auto px-1 pb-3 pt-4">
                    <SchemaGallery
                        colorSchemes={theme.colorSchemes}
                        bind:indexSchema
                        {currentSchema}
                        fallbackColors={theme.fallbackColors}
                        on:change={() => {
                            theme = theme;
                            bumpPreview();
                        }}
                    />
                </div>
            </div>
            <div class="variant-ringed flex flex-col rounded-md">
                <div class="variant-ringed flex h-10 items-center justify-center rounded-t-md">鍵盤</div>
                <div class="overflow-x-auto px-1 pb-3 pt-4">
                    <KeyboardGallery
                        keyboards={theme.keyboards}
                        bind:indexKeyboard
                        {currentKeyboard}
                        defaultWidth={currentKeyboard?.width || theme.style.key_width}
                        on:change={() => {
                            theme = theme;
                            bumpPreview();
                        }}
                    />
                </div>
            </div>
        </div>

        <div
            class:max-w-xl={!landscapePreview}
            class:max-w-3xl={landscapePreview}
            class:sticky={!actionTab && stickyPreview}
            class="top-2 mx-auto w-full overflow-x-auto"
        >
            {#if currentSchema && currentKeyboard}
                {#key $previewRevision}
                    <Preview
                        sticky={stickyPreview}
                        bind:landscape={landscapePreview}
                        scheme={currentSchema}
                        keyboard={currentKeyboard}
                        style={theme.style}
                        fallbackColors={theme.fallbackColors}
                        presetKeys={theme.presetKeys}
                        selected={selectedKey}
                        revision={$previewRevision}
                        trimeVersion={theme.targetTrimeVersion}
                        on:clicked={(event) => {
                            selectKey(event.detail.row, event.detail.col);
                        }}
                        on:sticky={onStickyClick}
                    />
                {/key}
            {/if}
        </div>
    </div>

    <div class="flex flex-col gap-4 py-3 lg:row-start-1 lg:h-full lg:overflow-y-auto">
        <div class="mx-auto w-full max-w-xl px-1">
            <Details summary="假裝你不會用點這裡看一下可能有用的說明書">
                <span slot="summary" class="flex h-10 w-full items-center justify-center">假裝你不會用點這裡看一下可能有用的說明書</span>
                <div class="p-2">
                    <Manual />
                </div>
            </Details>
        </div>
        <div class="mx-auto w-full max-w-xl px-1">
            <Details summary="主題" open>
                <span slot="summary" class="flex h-10 w-full items-center justify-center">主題</span>
                <div class="flex flex-col gap-3 p-1">
                    <StyleEdit bind:theme />
                </div>
            </Details>
        </div>
        <div class="variant-ringed mx-auto flex w-full max-w-xl flex-col overflow-hidden rounded-md">
            <div class="flex min-h-10 items-stretch">
                {#each [editKey, editColor, editLayout] as tab}
                    <button
                        type="button"
                        on:click={() => {
                            selectEditTab(tab);
                        }}
                        class:variant-soft={editorTab === tab}
                        class="flex min-w-0 flex-1 items-center justify-center px-2 py-1 text-sm hover:variant-ghost"
                    >
                        {editNames[tab]}
                    </button>
                {/each}
            </div>

            <SmoothDiv height outerClass="w-full" class="w-full max-sm:text-sm">
                {#if editorTab === editColor && currentSchema}
                    <div in:fade class="w-full lg:overflow-y-auto">
                        {#key theme.colorSchemes[indexSchema]?.id}
                            <ColorsEditor
                                scheme={theme.colorSchemes[indexSchema]}
                                colorSchemes={theme.colorSchemes}
                                bind:indexSchema
                                fallbackColors={theme.fallbackColors}
                            />
                        {/key}
                    </div>
                {:else if editorTab === editLayout && currentKeyboard}
                    <div in:fade class="w-full lg:overflow-y-auto">
                        <KeyboardEdit
                            bind:keyboard={theme.keyboards[indexKeyboard]}
                            extraIds={theme.keyboards.map((k) => k.schemaId)}
                        />
                    </div>
                {:else if editorTab === editKey && currentKeyboard}
                    <div in:fade class="flex w-full flex-col gap-2 lg:overflow-y-auto">
                        <KeyEdit
                            bind:keyboard={theme.keyboards[indexKeyboard]}
                            bind:selected={selectedKey}
                            bind:presetKeys={theme.presetKeys}
                            keyboards={theme.keyboards}
                            {extraNames}
                            enterLabel={theme.style.enter_labels?.default || "Enter"}
                            defaultWidth={currentKeyboard?.width || theme.style.key_width}
                        />
                    </div>
                {/if}
            </SmoothDiv>
        </div>
    </div>
</div>
