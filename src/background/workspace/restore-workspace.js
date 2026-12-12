import { INBOX_ID } from "../../domain/group-tree.js";
import { needsPlaceholder, placeholderUrl } from "../../domain/urls.js";
import {
    TAB_GROUP,
    TAB_IMPORT_MARKER,
    TAB_IMPORT_METADATA,
    TABS_TO_RESTORE_KEY,
    WINDOW_ACTIVE_GROUP,
    WINDOW_EMPTY_SPACE,
} from "./keys.js";

/**
 * Prepare replacement tabs without changing the saved groups. The only irreversible
 * step before cleanup is one storage write, after every window has a live target.
 * @param {object} ctx Workspace services shared by both import formats.
 * @param {object} next Workspace to persist after successful preparation.
 * @param {Array<object>} entries Tabs with remapped group IDs and optional live STG IDs.
 * @param {Array<{id:number, windowId:number, url:string}>} previous Tabs eligible for replacement.
 * @param {number} windowId Destination for imported tabs.
 */
export async function restoreWorkspace(ctx, next, entries, previous, windowId) {
    const { api, store, browserApi } = ctx;
    const created = [];
    const prepared = new Map();
    const windows = new Set([windowId, ...previous.map((tab) => tab.windowId)]);
    const targets = [];
    const spaces = new Map(
        next.spaces.map((space) => [space.id, space.cookieStoreId]),
    );
    const groups = new Map(next.groups.map((group) => [group.id, group]));
    const originals = new Map(
        (await browserApi.tabs.query({ windowType: "normal" }))
            .filter((tab) => tab.active && !tab.incognito)
            .map((tab) => [tab.windowId, tab]),
    );

    async function prepare(entry, targetWindow) {
        const { groupId, title, pinned, marker, faviconUrl } = entry;
        const url = needsPlaceholder(entry.url)
            ? placeholderUrl(
                  api.runtime.getURL("local-file.html"),
                  entry.url,
                  title,
              )
            : entry.url;
        const cookieStoreId = spaces.get(groups.get(groupId)?.spaceId);
        const tab = await api.tabs.create({
            windowId: targetWindow,
            active: false,
            pinned: !!pinned,
            ...(cookieStoreId ? { cookieStoreId } : {}),
            ...(url === "about:newtab" ? {} : { url }),
            ...(!pinned && !url.startsWith("about:")
                ? { discarded: true, title }
                : {}),
        });

        created.push(tab.id);
        prepared.set(tab.id, targetWindow);
        await api.sessions.setTabValue(tab.id, TAB_GROUP, groupId);
        if (marker)
            await api.sessions.setTabValue(tab.id, TAB_IMPORT_MARKER, marker);
        await api.sessions.setTabValue(tab.id, TAB_IMPORT_METADATA, {
            title,
            ...(faviconUrl ? { faviconUrl } : {}),
        });

        return tab.id;
    }

    try {
        let first;

        for (const entry of entries) {
            const tabId = entry.existingId ?? (await prepare(entry, windowId));

            if (entry.existingId) prepared.set(tabId, windowId);
            if (!entry.pinned && !first)
                first = { tabId, groupId: entry.groupId };
        }

        for (const id of windows) {
            const target =
                id === windowId && first
                    ? first
                    : {
                          groupId: INBOX_ID,
                          tabId: await prepare(
                              {
                                  groupId: INBOX_ID,
                                  url: "about:newtab",
                                  title: "",
                              },
                              id,
                          ),
                      };
            const oldGroup = await api.sessions.getWindowValue(
                id,
                WINDOW_ACTIVE_GROUP,
            );
            const oldSpace = await api.sessions.getWindowValue(
                id,
                WINDOW_EMPTY_SPACE,
            );
            const wasHidden = (await browserApi.tabs.get(target.tabId)).hidden;

            targets.push({ ...target, id, oldGroup, oldSpace, wasHidden });
            await api.tabs.show([target.tabId]);
            await api.tabs.update(target.tabId, { active: true });
            await api.sessions.setWindowValue(
                id,
                WINDOW_ACTIVE_GROUP,
                target.groupId,
            );
            await ctx.setEmptySpaceId(id, null);
        }

        // A user can close a staged background tab while a large import is running.
        const live = new Map(
            (await browserApi.tabs.query({ windowType: "normal" })).map(
                (tab) => [tab.id, tab.windowId],
            ),
        );

        for (const [id, target] of prepared)
            if (live.get(id) !== target) throw new Error("Вкладка уже закрыта");

        await store.replace(next, { [TABS_TO_RESTORE_KEY]: [] });
    } catch (error) {
        for (const { id, oldGroup, oldSpace, wasHidden, tabId } of targets) {
            const original = originals.get(id);

            if (original)
                await api.tabs
                    .update(original.id, { active: true })
                    .catch(console.error);
            if (wasHidden) await api.tabs.hide([tabId]).catch(console.error);

            for (const [key, value] of [
                [WINDOW_ACTIVE_GROUP, oldGroup],
                [WINDOW_EMPTY_SPACE, oldSpace],
            ]) {
                if (value === undefined)
                    await browserApi.sessions
                        .removeWindowValue?.(id, key)
                        .catch(console.error);
                else
                    await api.sessions
                        .setWindowValue(id, key, value)
                        .catch(console.error);
            }
        }

        for (const id of created) {
            const tab = await browserApi.tabs.get(id).catch(() => null);

            if (tab && tab.windowId === prepared.get(id))
                await api.tabs.remove(id).catch(console.error);
        }

        throw error;
    }

    ctx.forgetClosedTabs();

    // Never close tabs opened or navigated after the safety snapshot.
    for (const { id, url, windowId: source } of previous) {
        const live = await browserApi.tabs.get(id).catch(() => null);

        if (
            live &&
            !live.incognito &&
            live.windowId === source &&
            (live.pendingUrl || live.url) === url
        )
            await ctx.closeTab(id).catch(console.error);
    }

    for (const { id, groupId } of targets) {
        await ctx.applyVisibility(id, groupId);
    }
}
