import { dragInProgress } from "./dom.js";

/**
 * Refreshes the snapshot when the background broadcasts `{channel: "tavvy", type: "changed"}`.
 * Bursts are debounced, and refreshes wait while something is being dragged.
 */
export function createLiveUpdates(ctx) {
    const { api } = ctx;
    let refreshTimer;

    const schedule = () => {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(function refresh() {
            if (dragInProgress()) {
                refreshTimer = setTimeout(refresh, 150);

                return;
            }

            ctx.run({ type: "snapshot" });
        }, 100);
    };

    const onMessage = (message) => {
        if (message?.channel === "tavvy" && message.type === "changed")
            schedule();
    };

    // A rename or removal in Firefox need not produce a tab event.
    const identities = api.contextualIdentities;
    const events = [
        identities?.onCreated,
        identities?.onUpdated,
        identities?.onRemoved,
    ];

    for (const event of events) event?.addListener(schedule);
    api.runtime.onMessage.addListener(onMessage);

    return {
        dispose() {
            clearTimeout(refreshTimer);
            for (const event of events) event?.removeListener(schedule);
            api.runtime.onMessage.removeListener?.(onMessage);
        },
    };
}
