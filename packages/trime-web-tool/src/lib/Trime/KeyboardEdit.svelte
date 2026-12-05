<script lang="ts">
    import { getToastStore } from "@skeletonlabs/skeleton";
    import Icon from "@iconify/svelte";
    import type { Keyboard } from "trime-web-core";
    import KeyboardIdInput from "./KeyboardIdInput.svelte";
    import { bumpPreview } from "./utils/revision";
    import { toastWarn } from "$lib/utils/error";

    export var keyboard: Keyboard;
    export var extraIds: string[] = [];
    $: keyboardAny = keyboard as any;
    const toastStore = getToastStore();
    $: dupKb = extraIds.filter((id) => id && id === keyboard.schemaId).length > 1;
    $: emptyKb = !keyboard.schemaId.trim();
    const warnKbId = () => {
        if (emptyKb) toastWarn(toastStore, "鍵盤 ID 不能為空");
        else if (dupKb) toastWarn(toastStore, `鍵盤 ID「${keyboard.schemaId}」與另一張重複，切換鍵盤會對不上`);
    };
</script>

<div class="variant-soft flex w-full flex-col gap-2 rounded-md p-2">
    <div class="variant-ringed flex flex-col rounded-md p-[0.5px]">
        <div class="flex w-full items-center">
            <div class="variant-ringed flex h-10 items-center rounded-tl-md px-2"><Icon icon="mdi:identifier" /></div>
            <span class="variant-ringed flex h-10 w-20 shrink-0 items-center px-2">鍵盤ID</span>
            <KeyboardIdInput
                bind:value={keyboard.schemaId}
                extraIds={extraIds.filter((id) => id !== keyboard.schemaId)}
                outerClass="flex min-w-0 grow items-stretch overflow-hidden"
                inputClass="variant-ringed h-10 min-w-0 grow rounded-tr-md px-2 font-mono {dupKb || emptyKb
                    ? 'ring-2 ring-warning-500'
                    : ''}"
                on:change={warnKbId}
            />
        </div>
        {#if emptyKb}
            <p class="px-2 py-1 text-xs text-warning-500">鍵盤 ID 不能為空</p>
        {:else if dupKb}
            <p class="px-2 py-1 text-xs text-warning-500">鍵盤 ID 與另一張重複</p>
        {/if}
        <div class="flex w-full items-center">
            <div class="variant-ringed flex h-10 items-center px-2"><Icon icon="mdi:rename-box" /></div>
            <span class="variant-ringed flex h-10 w-20 shrink-0 items-center px-2">名稱</span>
            <input bind:value={keyboard.name} class="variant-ringed h-10 min-w-0 grow px-2" />
        </div>
        <div class="flex w-full items-center">
            <div class="variant-ringed flex h-10 items-center rounded-bl-md px-2"><Icon icon="mdi:account-box" /></div>
            <span class="variant-ringed flex h-10 w-20 shrink-0 items-center px-2">作者</span>
            <input bind:value={keyboard.author} class="variant-ringed h-10 min-w-0 grow rounded-br-md px-2" />
        </div>
    </div>

    <label class="flex w-full items-center gap-2">
        <Icon icon="mdi:ideogram-cjk" class="h-10 w-10 shrink-0 p-2" />
        <span class="min-w-0 grow">首次載入</span>
        <select
            aria-label="首次載入"
            value={keyboard.ascii_mode === 1 ? 1 : 0}
            on:change={(e) => {
                keyboard.ascii_mode = Number(e.currentTarget.value);
                bumpPreview();
            }}
            class="variant-ringed h-8 w-[55%] shrink-0 rounded-md px-2"
        >
            <option value={0}>中文</option>
            <option value={1}>英文</option>
        </select>
    </label>
    <label class="flex w-full items-center gap-2">
        <Icon icon="mdi:keyboard-return" class="h-10 w-10 shrink-0 p-2" />
        <span class="min-w-0 grow">再次進入</span>
        <select
            aria-label="再次進入"
            value={keyboard.reset_ascii_mode ? "reset" : "remember"}
            on:change={(e) => {
                keyboard.reset_ascii_mode = e.currentTarget.value === "reset";
                bumpPreview();
            }}
            class="variant-ringed h-8 w-[55%] shrink-0 rounded-md px-2"
        >
            <option value="remember">記住上次語言</option>
            <option value="reset">使用首次載入的語言</option>
        </select>
    </label>
    <div class="flex w-full items-center gap-2">
        <Icon icon="mdi:lock-outline" class="h-10 w-10 shrink-0 p-2" />
        <span class="min-w-0 grow">換 App 時</span>
        <select
            value={keyboard.lock ? "remember" : "default"}
            on:change={(e) => {
                keyboard.lock = (e.currentTarget as HTMLSelectElement).value === "remember";
                bumpPreview();
            }}
            class="variant-ringed h-8 w-[55%] shrink-0 rounded-md px-2"
        >
            <option value="remember">記得上一個鍵盤</option>
            <option value="default">永遠用預設</option>
        </select>
    </div>
    <div class="flex w-full items-center gap-2">
        <Icon icon="mdi:format-letter-case" class="h-10 w-10 shrink-0 p-2" />
        <span class="min-w-0 grow">字母鍵面</span>
        <select bind:value={keyboard.label_transform} class="variant-ringed h-8 w-[55%] shrink-0 rounded-md px-2">
            <option value="">照原樣（q w e）</option>
            <option value="uppercase">顯示大寫（Q W E）</option>
        </select>
    </div>
    <div class="flex w-full items-center gap-2">
        <Icon icon="mdi:keyboard-outline" class="h-10 w-10 shrink-0 p-2" />
        <span class="min-w-0 grow">在中文切換到英文時用</span>
        <KeyboardIdInput
            bind:value={keyboard.ascii_keyboard}
            {extraIds}
            allowEmpty
            includeSpecial
            outerClass="flex h-8 min-w-0 w-[55%] shrink-0 items-stretch overflow-hidden"
            inputClass="variant-ringed h-8 min-w-0 grow rounded-r-md px-2 font-mono"
        />
    </div>
    <p class="pl-12 text-xs opacity-70">空白＝還是用這一張，只是中／英狀態變了（空格上的方案名、中文鍵等）。</p>

    {#each [["width", "鍵寛 %"], ["height", "鍵高"], ["round_corner", "圓角"], ["horizontal_gap", "水平間距"], ["vertical_gap", "行距"], ["keyboard_height", "鍵盤高度"], ["keyboard_height_land", "横屏鍵盤高度"], ["key_symbol_offset_x", "角標左右偏移"], ["key_symbol_offset_y", "角標上下偏移"], ["key_text_offset_x", "主字左右偏移"], ["key_text_offset_y", "主字上下偏移"], ["key_hint_offset_x", "助記左右偏移"], ["key_hint_offset_y", "助記上下偏移"]] as [field, label]}
        <div class="flex w-full items-center gap-2">
            <span class="min-w-0 grow pl-2">{label}</span>
            <input
                type="number"
                bind:value={keyboardAny[field]}
                class="variant-ringed h-8 w-[55%] shrink-0 rounded-md px-2"
            />
        </div>
    {/each}
    <p class="pl-2 text-xs opacity-70">偏移單位為像素；右、下為正。角標預設在鍵面上緣置中。單鍵字號／單鍵偏移在「按鍵」編輯區；候選／主題字號在「主題」裡。</p>
</div>
