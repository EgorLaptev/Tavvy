import { normalizeSettings } from "../../../domain/settings.js";
import { parseTavvyBackup } from "../../../domain/tavvy-backup.js";
import { parseStgBackup, stgFingerprint } from "../../../domain/stg-import.js";
import { INBOX_ID, defaultInbox } from "../../../domain/group-tree.js";
import { DEFAULT_SPACE_ID, spaceIcon } from "../../../domain/spaces.js";
import { BACKUP_SAFE_URL, readPlaceholder } from "../../../domain/urls.js";
import { TAB_IMPORT_MARKER } from "../keys.js";
import { restoreWorkspace } from "../restore-workspace.js";

/** Backup export, Tavvy backup restore and Simple Tab Groups import. */
export function createBackupCommands(ctx) {
    const { api, store, browserApi } = ctx;

    async function recoveryTabs() {
        const ownPages = api.runtime.getURL("");

        return (await api.tabs.query({ windowType: "normal" })).filter(
            (tab) =>
                !tab.incognito &&
                tab.url &&
                (!tab.url.startsWith(ownPages) || readPlaceholder(tab.url)),
        );
    }

    /** The safety download returns its covered IDs separately from the portable JSON. */
    async function exportBackup(command) {
        const records = store.recovery
            ? await recoveryTabs()
            : await ctx.scan();
        const state = store.state;
        const identities = state.spaces.length
            ? await ctx.listContainers()
            : [];
        const spaces = state.spaces.map((space) => {
            const identity = identities.find(
                (item) => item.cookieStoreId === space.cookieStoreId,
            );
            const icon = identity?.icon || space.icon;

            return {
                id: space.id,
                name: identity?.name || space.name,
                ...(icon ? { icon: spaceIcon(icon) } : {}),
            };
        });
        const ids = new Set(state.groups.map((group) => group.id));
        const serialize = (entry) => ({
            groupId: ids.has(entry.groupId) ? entry.groupId : INBOX_ID,
            title: entry.title,
            url: readPlaceholder(entry.url)?.url ?? entry.url,
            pinned: !!(entry.pinned || entry.managedPinned),
            ...(entry.closedAt ? { closedAt: entry.closedAt } : {}),
        });
        const safe = (entry) =>
            typeof entry.url === "string" && BACKUP_SAFE_URL.test(entry.url);
        const protection = [];
        const tabs = [];

        for (const record of records) {
            const entry = serialize(record);

            if (!safe(entry)) continue;
            tabs.push(entry);
            if (command.safety)
                protection.push({
                    id: record.id,
                    url: record.url,
                    windowId: record.windowId,
                });
        }

        if (store.recovery) {
            const live = new Map(records.map((tab) => [tab.id, tab.url]));

            for (const tab of Object.values(state.known)) {
                if (!tab || live.get(tab.id) === tab.url) continue;

                const entry = serialize(tab);

                if (safe(entry)) tabs.push(entry);
            }
        }

        for (const tab of await ctx.pendingClosedTabs()) {
            const entry = serialize(tab);

            if (safe(entry)) tabs.push(entry);
        }

        const backup = {
            format: "tavvy-backup",
            version: spaces.length ? 2 : 1,
            createdAt: new Date().toISOString(),
            groups: structuredClone(state.groups),
            ...(spaces.length ? { spaces } : {}),
            tabs,
            archive: state.archive.map(serialize).filter(safe),
            settings: normalizeSettings(state.settings),
        };

        // Apply the same structural limits to downloads and imports.
        parseTavvyBackup(backup);

        return command.safety ? { backup, protection } : backup;
    }

    /** Maps each backup space to the single unassigned Firefox container with the same name. */
    async function matchBackupSpaces(spaces) {
        const mapping = new Map([[DEFAULT_SPACE_ID, DEFAULT_SPACE_ID]]);
        const restored = [];

        if (!spaces?.length) return { mapping, restored };
        if (
            !browserApi.contextualIdentities ||
            !(await browserApi.permissions?.contains({
                permissions: ["cookies"],
            }))
        )
            throw new Error(
                "Для восстановления пространств необходимо разрешение на контейнеры Firefox",
            );

        const identities = await browserApi.contextualIdentities.query({});
        const used = new Set();

        for (const item of spaces) {
            const matches = identities.filter(
                (identity) =>
                    identity.name === item.name &&
                    !used.has(identity.cookieStoreId),
            );

            if (matches.length !== 1)
                throw new Error(
                    "Для восстановления пространства нужен один существующий контейнер Firefox с тем же именем",
                );
            used.add(matches[0].cookieStoreId);

            const spaceId = ctx.newId();

            restored.push({
                id: spaceId,
                name: item.name,
                cookieStoreId: matches[0].cookieStoreId,
                ...(item.icon ? { icon: item.icon } : {}),
            });
            mapping.set(item.id, spaceId);
        }

        return { mapping, restored };
    }

    /** Close only tabs that were present, unchanged and represented in the safety file. */
    async function existingTabs(protection) {
        const ownPages = api.runtime.getURL("");
        const records = store.recovery
            ? await recoveryTabs()
            : await ctx.scan();
        const covered =
            protection && new Map(protection.map((tab) => [tab.id, tab]));

        return records.filter((tab) => {
            const saved = covered?.get(tab.id);

            return (
                (!covered ||
                    (saved?.url === tab.url &&
                        saved.windowId === tab.windowId)) &&
                (!tab.url.startsWith(ownPages) || readPlaceholder(tab.url))
            );
        });
    }

    async function importBackup(command, windowId) {
        const plan = parseTavvyBackup(command.backup);
        const { mapping, restored } = await matchBackupSpaces(plan.spaces);
        const ids = new Map(
            plan.groups.map((group) => [
                group.id,
                group.id === INBOX_ID ? INBOX_ID : ctx.newId(),
            ]),
        );
        const groups = plan.groups.map((group) => ({
            ...group,
            id: ids.get(group.id),
            parentId: group.parentId ? ids.get(group.parentId) : null,
            ...(group.spaceId ? { spaceId: mapping.get(group.spaceId) } : {}),
        }));

        if (!ids.has(INBOX_ID)) groups.unshift(defaultInbox());

        const remap = (entry) => ({
            ...entry,
            groupId: ids.get(entry.groupId),
        });
        const next = {
            ...store.state,
            groups,
            spaces: restored,
            imports: {},
            settings: plan.settings,
            archive: plan.archive.map((entry) => ({
                ...remap(entry),
                id: ctx.newId(),
            })),
        };

        delete next.importReport;
        await restoreWorkspace(
            ctx,
            next,
            plan.tabs.map(remap),
            await existingTabs(command.protection),
            windowId,
        );
    }

    async function importStg(command, windowId) {
        const plan = parseStgBackup(command.backup);
        const fingerprint = await stgFingerprint(plan);
        const job = store.state.imports?.[fingerprint];
        const resumed = job && !job.complete;
        const previous = await existingTabs(command.protection);
        const marked = new Map();

        // Pre-upgrade interrupted imports can have stale "completed" records.
        // Reuse only a matching live tab, never a progress counter.
        if (resumed)
            for (const tab of previous) {
                if (tab.windowId !== windowId) continue;

                const marker = await api.sessions.getTabValue(
                    tab.id,
                    TAB_IMPORT_MARKER,
                );

                if (
                    typeof marker === "string" &&
                    marker.startsWith(fingerprint + ":")
                )
                    marked.set(marker, tab);
            }

        const inbox = {
            ...(store.state.groups.find((group) => group.id === INBOX_ID) ||
                defaultInbox()),
            parentId: null,
        };

        delete inbox.spaceId;

        const groups = [inbox];
        const entries = [];
        const reused = new Set();

        function add(record, key, groupId, pinned) {
            const marker = fingerprint + ":" + key;
            const tab = marked.get(marker);
            const entry = { ...record, marker, groupId, pinned };

            if (
                tab &&
                tab.groupId === groupId &&
                (readPlaceholder(tab.url)?.url ?? tab.url) === record.url
            ) {
                entry.existingId = tab.id;
                reused.add(tab.id);
            }

            entries.push(entry);
        }

        for (const source of plan.groups) {
            const id =
                (resumed &&
                    Object.hasOwn(job.groupIds ?? {}, source.sourceId) &&
                    job.groupIds[source.sourceId]) ||
                ctx.newId();

            groups.push({
                id,
                title: source.title,
                color: source.color,
                parentId: null,
                stgSourceId: source.sourceId,
            });
            source.tabs.forEach((tab, i) =>
                add(tab, source.sourceId + ":" + i, id, false),
            );
        }

        plan.pinnedTabs.forEach((tab, i) =>
            add(tab, "pinned:" + i, INBOX_ID, true),
        );

        const report = {
            groups: plan.groups.length,
            tabs: plan.tabCount - plan.pinnedTabs.length,
            pinnedTabs: plan.pinnedTabs.length,
            localFiles: plan.localFiles,
            browserPages: plan.browserPages,
        };
        const next = {
            ...store.state,
            groups,
            spaces: [],
            archive: [],
            imports: { [fingerprint]: { complete: true, report } },
            importReport: report,
        };

        await restoreWorkspace(
            ctx,
            next,
            entries,
            previous.filter((tab) => !reused.has(tab.id)),
            windowId,
        );
    }

    return { exportBackup, importBackup, importStg };
}
