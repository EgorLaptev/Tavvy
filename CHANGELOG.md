# Changelog

Notable changes to Tavvy are documented here. New changes are recorded under
**Unreleased** until the next version is published.

## Unreleased

## 0.3.5 — Watchful Walrus — 2026-12-12

- Prepare all replacement tabs before switching workspaces. Keep tabs opened or navigated during a safety backup and recover missing tabs when retrying an interrupted STG import.
- Offer recovery from a backup when group data is missing. Refresh open panels when Firefox containers change, use current container names in backups and request container access during restore.
- Keep tab containers and grouped pins when restoring closed windows and retry failed tabs on later refreshes.
- Refresh the group list after navigating away from Tavvy pages and preserve unrelated settings changed in another window.

## 0.3.4 — Nimble Nuthatch — 2026-12-12

- Remove the separate background from nested groups so they share their parent's background in every theme.

- Add a setting to hide tab rows in the group tree while keeping groups, their hierarchy and tab counts visible. In this mode, expansion buttons remain available for groups with subgroups, while leaf groups show only their tab count.

- Present backup restoration in a compact card with file details and show the replacement warning after selecting a valid backup.

- Add an Open backups button beside the backup folder field; open the backup's folder when available in download history, otherwise open Downloads and show the backup subfolder.

- Open the popup with the active group's header centered in the list, keeping its tabs collapsed and expanding only its ancestors when nested.

## 0.3.3 — Chummy Chinchilla — 2026-11-12

- Treat a tab's container as a property of the tab, as in Simple Tab Groups. A tab reopened in another container ("Reopen in Container") or opened in one explicitly stays in the current group instead of jumping to a group of that container, and tabs can be moved to groups of any container without being reopened. A group's container still applies to new tabs opened in it and to its tabs when the group's container is changed.

- Never show a group in two windows. Selecting a tab of a group that is already shown in another window (for example, after reopening it in that group's container) used to switch the current window to that group as well; closing that tab, then the window's only visible tab, made Firefox close the window together with the hidden tabs of all its groups. The tab now moves to the window showing its group, and the current window keeps its own.

## 0.3.2 — Faithful Beaver — 2026-11-11

- Keep the tabs of a closed window, as in Simple Tab Groups. Closing a window used to close the hidden tabs of every group in it, so groups became empty, and Firefox restores only the last closed window at the next start. Grouped tabs of a closed window are now reopened unloaded in a remaining window (hidden unless their group is shown there), or at the next Firefox start if no window was left; tabs that Firefox restored itself are not duplicated.

- Expand CSS lint checks for naming, values, selectors and property groups separated by blank lines.

- Add JavaScript and CSS linting to local checks and CI, plus a Prettier formatting check.

## 0.3.1 — Nomadic Narwhal — 2026-11-10

- Show groups with their tabs in every Firefox window instead of only in the window where the tabs are. Picking a group whose tabs are hidden in another window moves them to the current window; picking a group shown in another window switches to that window.

- Open new windows without a group, as in Simple Tab Groups, instead of in the most recently used group, so a group is never shown in two windows. Their tabs are listed under "No group"; when the window picks a group they are hidden, not closed, and a lone empty tab is closed. A tab torn off into its own window also loses its group.

- Add "Open in new window" to the group menu: it moves all tabs of the group into a new window.

## 0.3.0 — Clever Chameleon — 2026-11-09

- Fix dragging inside the new group field, a color picker label shown in Russian before first use, leftover drop highlights after a cancelled drag and a possible popup hang on damaged group data; limit the popup height setting to Firefox's 600 px maximum; bind drag handling only to new rows instead of on every scroll frame.

- Open links from other apps and bookmarks in the container of the current group, and stop leaving an extra empty container tab behind for each of them.

- Keep Firefox pages, local files and other unsupported tabs as links when moving a group to another container instead of closing them.

- Keep the window in its group when Firefox opens or switches to its own pages (settings, add-ons, extension options); such pages join the current group instead.

- Keep tabs without a container, such as Firefox pages and links from other apps, in the current group when that group uses a container.

- Open new tabs in a container group directly in its container with the address bar focused and without waiting for other work.

- Move a tab dragged into another window to the group shown there; a window torn off from another keeps the tab's group.

- Open new windows in the most recently used group.

- Never reassign tabs whose group is unknown and refuse to start when the group data is missing, instead of moving every tab to the default group.

- Restoring a backup or importing Simple Tab Groups now replaces all groups and closes the previous tabs in every window, instead of leaving them behind in the default group.

## 0.2.16 — Playful Pangolin — 2026-11-09

- Shorten tab action labels consistently across all supported languages.

- Show the pointer cursor when hovering over tabs.

- Keep ordinary new tabs in the active group's Firefox container.

- Show audio, screen sharing and microphone indicators on groups and their ancestors; close tabs through their actions menu.

## 0.2.15 — Jolly Jerboa — 2026-11-08

- Close unsupported browser tabs when moving a group to another container and translate background errors.

- Show all groups in one tree and assign Firefox containers per group.
- Use existing Firefox containers and highlight the current container in the group picker.

- Correct the Clear action hover colors and move it before Delete.

- Limit group move destinations to groups at the same nesting level.

- Rename the top-level group action to Ungroup.

- Add a back chevron to the top-level group destination.

- Add a pin action to the tab actions menu and hide unavailable mute actions.

## 0.2.14 — Merry Mole — 2026-11-08

- Reduce preview download size by minifying JavaScript and CSS.

- Require matching release documentation before publishing a release tag.

## 0.2.13 — Gentle Capybara — 2026-11-08

- Add context menus for group and tab actions, including moving groups and tabs.
- Show group markers and container icons in compact, theme-aware destination menus.
- Move groups between Firefox containers, including groups with new tabs.
- Allow containers to remain empty when their last group is moved or deleted.
- Replace existing groups when restoring Tavvy or Simple Tab Groups backups.

## 0.2.12 — Brave Gecko — 2026-11-07

- Preserve Firefox extension pages when importing and restoring backups.
- Show the Tavvy icon in the settings page tab.

## 0.2.11 — Sunny Meerkat — 2026-11-06

- Create and update release pull requests after branch checks pass.
- Publish GitHub releases automatically when a version tag is pushed.
- Include an AMO source archive and build instructions in GitHub releases.

## 0.2.10 — Clever Quokka — 2026-11-06

- Hide the backup contents preview when restoration starts.
- Remove completed automatic backup entries from Firefox download history while keeping the files.
- Reduce settings page margins and give each section a subtle surface.
- Show settings on one responsive page with sections.
- Reduce extension package size by sharing utility page code and optimizing the icon.
- Show a backup summary before restoring it.
- Add a backup file drop zone to settings.
- Choose the theme and language from dropdowns on the settings page.
- Close the popup after opening settings.
- Remove the recently closed tabs archive.

## 0.2.9 — Bouncy Badger — 2026-11-05

- Keep the window size sliders steady while dragging and apply the new size on release.
- Close a deleted group’s tabs by default, with an option to keep them.
- Set the default automatic backup frequency to every four hours.
- Back up the current workspace before restoring, with an option to keep existing tabs.
- Preserve Firefox system pages when importing Simple Tab Groups backups.
- Keep tab management, context menus and backups inactive until onboarding is confirmed.
- Send popup actions to the background promptly so queued actions survive popup closure.

## 0.2.8 — Wandering Otter — 2026-11-05

- Refresh the local interface preview with English demo groups, nested groups, tabs and mock Firefox containers.
- Translate the Default space name in the selected language.
- Show release names in English regardless of the selected language.
- Hide the space switcher when experimental spaces are disabled and return to Default without deleting space data.
- Reconnect spaces with missing containers to an existing Firefox container without losing their groups.
- Show existing Firefox containers as experimental spaces without creating containers. Preserve existing Tavvy groups and allow choosing Firefox icons.
- Restore space backups into uniquely matching, unassigned Firefox containers.
- Place the compact space switcher in the upper-right corner and fix menu overflow.
- Keep settings on one line and truncate long descriptions.

## 0.2.7 — Dancing Red Panda — 2026-11-04

- Add Spanish, French and German translations, and move language selection to a dedicated settings page.
- Add a Firefox tab context menu for moving tabs to groups, with group markers and without switching the current group.
- Improve group and tab dragging, nested group placement and animations.
- Use rounded square group markers by default and hide the dynamic toolbar marker when group markers are disabled.
- Remove the accent color setting and use the default blue interface color.
- Update the extension icon.
- Add GitHub Actions checks for pushes and pull requests.

## 0.2.6 — Cosmic Wombat — 2026-11-01

- Allow renaming groups without changing their tabs or nesting.
- Show tab indicators for pinned, audio, screen sharing, microphone and camera states; mute audible tabs or unpin tabs from the list.
- Animate the tab close button into view without reserving space when hidden.
- Use word initials for multiword group markers and enlarge two-letter markers.
- Restore the selected group marker in the toolbar before the popup is opened.
- Keep parent groups expanded when collapsing a nested group.

## 0.2.5 — Curious Capybara — 2026-11-01

- Show a one-time warning to disable other tab managers before using Tavvy.
- Keep the accent color palette usable while settings finish scrolling.

## 0.2.4 — Lilac Platypus — 2026-11-01

- Add a compact accent color picker using the group color palette.
- Group language-independent English snake_case locale keys by application area.
- Organize settings into compact sections.
- Refresh the settings controls and show panel size values.

## 0.2.3 — Sleepy Raccoon — 2026-11-01

- Add settings for nested groups and whether to show parent or child group tabs.
- Move the version label next to the GitHub button in settings.

## 0.2.2 — Pajama Tapir — 2026-10-31

- Add Simplified Chinese interface translation.
- Allow disabling the recently closed tabs archive; clear previous entries when it is enabled again.
- Show the archive delete icon in red only when hovered.
- Collapse an expanded group when its drag begins.
- Add a pre-commit hook for tests and Firefox extension validation.
- Declare potential browsing activity exposure from favicon requests in Firefox's data consent prompt.
- Restrict extension network access to favicon images and exclude private windows to protect browsing data.
- Add privacy and Firefox review documentation.

## 0.2.1 — Sleepy Tabosaurus — 2026-10-31

### Added

- Added a blue folder icon for the extension and its initial toolbar state.
- Added a setting to turn the dynamic toolbar icon on or off.

## 0.2.0

### Added — Tabby Sparrow — 2026-10-31

- Firefox tab groups with nesting, search, drag-and-drop, and recently closed tabs.
- Optional grouping of pinned tabs and unloading of inactive tabs.
- Automatic and manual backups, with restore and Simple Tab Groups import.
- Themes, customizable group markers, and adjustable popup dimensions.
- English and Russian interface translations, with English as the default.
- A local preview with demo data and a link to the project on GitHub.

### Changed

- Optimized browser API access and rendering for large numbers of tabs.

### Notes

- Requires Firefox 140 or newer. Private windows are not supported yet.
