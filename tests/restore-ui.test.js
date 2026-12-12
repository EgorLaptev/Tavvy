import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { workload } from "./helpers/workload.js";

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

async function openPage(t, page, configure) {
    const { api } = workload(4, 1, 2);
    const { window } = new JSDOM(
        await readFile("build/firefox/" + page + ".html", "utf8"),
        {
            url: "http://localhost",
            runScripts: "outside-only",
            pretendToBeVisual: true,
        },
    );

    t.after(() => window.close());
    api.isDemo = false;
    await api.storage.local.set({ "tavvy:tab-manager-notice:v1": true });
    configure(api);
    window.browser = api;
    window.matchMedia = () => ({ matches: false, addEventListener() {} });
    window.eval(await readFile("build/test/popup.js", "utf8"));
    await tick();

    return window;
}

test("missing workspace offers the standalone import even without a popup snapshot", async (t) => {
    const opened = [];
    const window = await openPage(t, "popup", (api) => {
        api.runtime.sendMessage = async () => ({
            ok: false,
            recovery: true,
            error: "missing",
        });
        api.tabs.create = async (options) => opened.push(options.url);
    });
    const button = window.document.querySelector(".extension-status button");

    assert.equal(button.textContent, "Restore from file");
    button.click();
    assert.deepEqual(opened, ["import.html"]);
});

test("restoring spaces requests permission on click and stops if access is denied", async (t) => {
    const calls = [];
    let grant = false;
    const window = await openPage(t, "settings", (api) => {
        const send = api.runtime.sendMessage;

        api.permissions = {
            contains: async () => false,
            request: async (options) => {
                calls.push(options.permissions[0]);

                return grant;
            },
        };

        api.runtime.sendMessage = async (message) => {
            if (message.command.type === "importBackup") {
                calls.push("restore");

                return { ok: false, error: "test" };
            }

            return send(message);
        };
    });
    const file = window.document.querySelector(".backup-file-input");
    const submit = window.document.querySelector(".backup-restore-submit");
    const backup = {
        format: "tavvy-backup",
        version: 2,
        groups: [
            { id: "inbox", title: "Group", color: "#123456", spaceId: "work" },
        ],
        tabs: [],
        archive: [],
        spaces: [{ id: "work", name: "Work" }],
    };

    Object.defineProperty(file, "files", {
        value: [
            { name: "test.json", text: async () => JSON.stringify(backup) },
        ],
    });
    file.dispatchEvent(new window.Event("change"));
    await tick();
    assert.equal(submit.disabled, false);
    submit.click();
    assert.deepEqual(calls, ["cookies"]);
    await tick();
    assert.deepEqual(calls, ["cookies"]);
    grant = true;
    submit.click();
    await tick();
    assert.deepEqual(calls, ["cookies", "cookies", "restore"]);
});
