import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./helpers/fake-browser.js";
import { createRestoreManager } from "../src/background/restore.js";
import { createBackupManager } from "../src/background/backup.js";
import { parseStgBackup, stgFingerprint } from "../src/domain/stg-import.js";
import { parseTavvyBackup } from "../src/domain/tavvy-backup.js";
import {
    KNOWN_KEY,
    WORKSPACE_KEY,
    TABS_TO_RESTORE_KEY,
    TAB_GROUP,
    TAB_IMPORT_MARKER,
} from "../src/background/workspace/keys.js";

const tabs = [
    { groupId: "a", url: "https://first.test/" },
    { groupId: "a", url: "https://second.test/" },
];
const backup = {
    format: "tavvy-backup",
    version: 1,
    groups: [{ id: "a", title: "New", color: "#123456" }],
    tabs,
    archive: [],
};
const stg = { version: "5.3.2", groups: [{ id: 1, title: "New", tabs }] };
const restore = { type: "importBackup", backup };
const restoreStg = { type: "importStg", backup: stg };

for (const command of [restore, restoreStg]) {
    test(command.type + " rolls back a partially prepared import", async () => {
        const f = fixture();
        const s = f.service();
        const old = await s.dispatch({ type: "createGroup", title: "Old" }, 1);
        const before = structuredClone(f.records);
        const create = f.api.tabs.create;

        f.api.tabs.create = async (options) => {
            if (options.url === tabs[1].url) throw new Error("creation failed");

            return create(options);
        };

        await assert.rejects(s.dispatch(command, 1), /creation failed/);
        assert.deepEqual(f.records, before);
        assert.deepEqual(f.values[WORKSPACE_KEY].groups, old.groups);
        assert.deepEqual(
            (await s.dispatch({ type: "snapshot" }, 1)).groups,
            old.groups,
        );

        f.api.tabs.create = create;
        await s.dispatch(command, 1);
        for (const entry of tabs)
            assert.equal(
                f.records.filter((t) => t.url === entry.url).length,
                1,
            );
    });
}

test("failed commit preserves groups, pending tabs and both window selections", async () => {
    const f = fixture();
    const pending = [{ groupId: "inbox", url: "https://waiting.test/" }];

    f.values[TABS_TO_RESTORE_KEY] = pending;

    const s = f.service();
    const old = await s.dispatch({ type: "createGroup", title: "Old" }, 1);
    const set = f.api.storage.local.set;
    const windows = new Map(f.windows);

    f.api.storage.local.set = async (changes) => {
        if (changes[WORKSPACE_KEY]) throw new Error("storage full");

        return set(changes);
    };

    await assert.rejects(s.dispatch(restore, 1), /storage full/);
    assert.deepEqual(
        f.records.filter((t) => t.active).map((t) => t.id),
        [1, 4],
    );

    assert.deepEqual(f.values[TABS_TO_RESTORE_KEY], pending);
    assert.deepEqual(f.values[WORKSPACE_KEY].groups, old.groups);
    assert.deepEqual(f.windows, windows);
});

test("recovery captures surviving records without overwriting them before import", async () => {
    const f = fixture();
    const known = {
        88: {
            id: 88,
            groupId: "lost",
            url: "https://survived.test/",
            title: "Saved",
        },
    };

    f.values[KNOWN_KEY] = known;

    const s = f.service();

    await assert.rejects(
        s.dispatch({ type: "createGroup", title: "oops" }, 1),
        { recovery: true },
    );

    const { backup: safety, protection } = await s.dispatch(
        { type: "exportBackup", safety: true },
        1,
    );

    assert.ok(
        parseTavvyBackup(safety).tabs.some((t) => t.url === known[88].url),
    );
    assert.deepEqual(f.values[KNOWN_KEY], known);
    assert.equal(f.values[WORKSPACE_KEY], undefined);
    assert.equal(f.tags.size, 0);
    await s.dispatch({ ...restore, protection }, 1);
    assert.ok(
        (await s.dispatch({ type: "snapshot" }, 1)).groups.some(
            (g) => g.title === "New",
        ),
    );
});

test("both late and navigated tabs survive the safety download", async () => {
    const f = fixture();
    const s = f.service();

    await s.refresh();
    f.api.downloads = {
        async download({ url }) {
            const data = await (await fetch(url)).json();

            assert.ok(data.tabs.some((t) => t.url === f.records[0].url));
            assert.ok(!("protection" in data));

            const tab = await f.api.tabs.create({
                windowId: 1,
                active: false,
                url: "https://new.test/",
            });

            s.invalidate({ type: "tab", tabId: tab.id });
            f.records[1].url = "https://changed.test/";

            return 1;
        },
        search: async () => [{ state: "complete" }],
    };

    const run = createRestoreManager(f.api, s, createBackupManager(f.api, s));

    await run(restore, 1);
    assert.ok(f.records.some((t) => t.url === "https://new.test/"));
    assert.ok(f.records.some((t) => t.url === "https://changed.test/"));
    assert.ok(!f.records.some((t) => t.id === 1));
});

test("an interrupted legacy STG job reuses live tabs and recreates missing completed entries", async () => {
    const f = fixture();
    const hash = await stgFingerprint(parseStgBackup(stg));

    f.values[WORKSPACE_KEY] = {
        version: 1,
        groups: [
            { id: "inbox", title: "Inbox", color: "#123456" },
            { id: "work", title: "Work", color: "#abcdef" },
        ],
        settings: {},
        imports: {
            [hash]: {
                groupIds: { 1: "work" },
                completed: ["1:0", "1:1"],
                complete: false,
            },
        },
    };
    f.records[1].url = tabs[0].url;
    f.tags.set("2:" + TAB_GROUP, "work");
    f.tags.set("2:" + TAB_IMPORT_MARKER, hash + ":1:0");

    const result = await f.service().dispatch(restoreStg, 1);

    assert.equal(result.importReport.tabs, 2);
    assert.ok(f.records.some((t) => t.id === 2));
    for (const entry of tabs)
        assert.equal(f.records.filter((t) => t.url === entry.url).length, 1);
});

test("a renamed container round trips with its current name", async () => {
    const f = fixture();
    const identity = {
        name: "Before",
        cookieStoreId: "firefox-container-1",
        icon: "briefcase",
    };

    f.api.permissions = { contains: async () => true };
    f.api.contextualIdentities = {
        query: async () => [identity],
        get: async () => identity,
    };

    const s = f.service();

    await s.refresh();
    await s.dispatch(
        {
            type: "moveGroupToSpace",
            groupId: "inbox",
            spaceId: "container:" + identity.cookieStoreId,
        },
        1,
    );
    identity.name = "After";

    const data = await s.dispatch({ type: "exportBackup" }, 1);

    assert.equal(data.spaces[0].name, "After");
    assert.ok(!JSON.stringify(data).includes(identity.cookieStoreId));
    await s.dispatch({ ...restore, backup: data }, 1);
});

test("1000 imported groups plus the default group can be exported and parsed", async () => {
    const f = fixture();
    const s = f.service();
    const groups = Array.from({ length: 1000 }, (_, i) => ({
        ...backup.groups[0],
        id: "group" + i,
    }));

    await s.dispatch(
        { ...restore, backup: { ...backup, groups, tabs: [] } },
        1,
    );

    const data = await s.dispatch({ type: "exportBackup" }, 1);

    assert.equal(parseTavvyBackup(data).groups.length, 1001);
    await s.dispatch({ type: "createGroup", title: "Overflow" }, 1);
    await assert.rejects(s.dispatch({ type: "exportBackup" }, 1));
});

test("a tab navigating away from settings reappears without a reorder", async () => {
    const f = fixture();

    f.records[1].url = f.api.runtime.getURL("settings.html");

    const s = f.service();
    const snapshot = () => s.dispatch({ type: "snapshot" }, 1);

    assert.ok(!(await snapshot()).tabs.some((t) => t.id === 2));
    f.records[1].url = "https://new.test/";
    s.invalidate({
        type: "updated",
        tabId: 2,
        changes: { url: f.records[1].url },
    });
    assert.ok((await snapshot()).tabs.some((t) => t.id === 2));
});

test("independent settings patches from two windows do not overwrite each other", async () => {
    const s = fixture().service();

    await s.dispatch(
        {
            type: "saveSettings",
            patch: true,
            settings: { showTabsInTree: false },
        },
        1,
    );

    const result = await s.dispatch(
        {
            type: "saveSettings",
            patch: true,
            settings: { backupEnabled: false },
        },
        2,
    );

    assert.equal(result.settings.showTabsInTree, false);
    assert.equal(result.settings.backupEnabled, false);
});

test("closing a staged tab before the switch cancels replacement", async () => {
    const f = fixture();
    const s = f.service();
    const old = await s.dispatch({ type: "createGroup", title: "Old" }, 1);
    const update = f.api.tabs.update;
    const before = f.records.map((tab) => tab.id);

    f.api.tabs.update = async (id, options) => {
        const staged = f.records.find((tab) => tab.url === tabs[1].url);

        if (staged) await f.api.tabs.remove(staged.id);

        return update(id, options);
    };

    await assert.rejects(s.dispatch(restore, 1), /закрыта/);
    assert.deepEqual(
        f.records.map((tab) => tab.id),
        before,
    );
    assert.deepEqual(f.values[WORKSPACE_KEY].groups, old.groups);
});
