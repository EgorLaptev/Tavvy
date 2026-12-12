import { parseStgBackup } from "../domain/stg-import.js";
import { parseTavvyBackup } from "../domain/tavvy-backup.js";

/**
 * Restoring replaces groups and closes covered tabs in all windows
 * (see the import commands), so a backup of the current state is always saved first.
 * Restores are serialized so each safety backup is taken before its own changes.
 */
export function createRestoreManager(browser, service, backups) {
    let tail = Promise.resolve();

    return (command, windowId) => {
        const result = tail.then(async () => {
            if (command.type === "importStg") parseStgBackup(command.backup);
            else parseTavvyBackup(command.backup);

            // Do not alter tabs if the backup fails, even when automatic backups are off.
            const protection = await backups.download(windowId, {
                fresh: true,
            });

            return service.dispatch(
                { ...command, protection: protection ?? [] },
                windowId,
            );
        });

        tail = result.catch(() => {});

        return result;
    };
}
