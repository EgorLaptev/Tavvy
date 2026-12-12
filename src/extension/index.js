import { t } from "../locales/index.js";
import { mountFirefox } from "./popup.js";
mountFirefox(browser).catch((error) => {
    const status = document.createElement("p");

    status.className = "extension-status";
    status.textContent = error.message;

    const popup = document.querySelector(".popup");

    if (error.recovery) {
        const restore = document.createElement("button");

        restore.type = "button";
        restore.textContent = t("settings.backup.restore_from_file");
        restore.addEventListener("click", () =>
            browser.tabs.create({ url: browser.runtime.getURL("import.html") }),
        );
        status.append(document.createElement("br"), restore);
        popup.replaceChildren(status);
    } else popup.prepend(status);
});
