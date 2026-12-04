# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Add a match shape card to the replay page, with a radar chart of where you
  ranked in the lobby and a breakdown of your stats against the lobby best.
- Add a sharable match card to the replay page header, to copy or save as a PNG.
- Add a recent form card to the hero page, comparing the last weeks of games on
  the hero with the weeks before.
- Add a legend and an animation to the recent form chart.
- Add a weekly recap page, with the hero of the week, win streak, heroes, new
  bests, roles and players of the week, and a week picker.
- Add a recap link to the navigation bar, with a new badge when the last week's
  recap has not been seen yet.
- Add the game chat to the replay timeline, with a popover for each message.
- Add a what was said card to the replay page, with a word cloud of the chat
  messages.
- Add a who talked card to the replay page, with the messages each player sent.
- Add chatty game to standouts.
- Add a change button to the replays folder card, to pick another folder to
  watch, and show whether the folder is being watched.
- Add a random winning build to the hero page, with a mode filter in the hero
  page header.
- Add a most played with card to the profile page, with a mode filter in the
  profile header.
- Add a copy hero build button to the replay scoreboard.
- Add a tray icon, keeping the app watching for replays with its window closed.
- Show a notification dot on the tray and window icons when new replays wait to
  be viewed.
- Add a session card to the homepage, with the bests beaten in the session.
- Add career bests, recent form, party size and roles cards to the profile page.
- Add empty states to the replays lists and the heroes page.
- Add the Symbiote score to the profile page, with a score card, including the
  score over time, and a score by hero card.
- Add a career header to the profile page.
- Show the Symbiote score in the hero page header.
- Add skeleton loadings to the hero, replay and profile pages.
- Animate new replays in the lists, hero cards and map cards as they appear.
- Add a particle effect to the hero page header.
- Animate the role performances rows when expanding and collapsing them.
- Add links to the hero page from the homepage heroes card and the replay
  header.
- Note in the standout fights how many losses started with your team a talent
  tier behind.
- Add hero page with career stats, win rate over time, best and last game,
  talent pick and win rates, team share, maps, game length, awards and personal
  bests.
- Add heroes page listing the played heroes with their games, win rate, KDA and
  averages, with mode, date, role and name filters and sorting.
- Add team levels to fight popovers.
- Add xp by source on replay detail overview.
- Add multikill, killstreak and vengeance to standouts.
- Add longest life, shutdowns and killstreaks to standouts.
- Add tabs navigation to replay detail page.
- Add deaths map with kill feed to replay detail page.
- Add team roles performances section to replay detail page.
- Add popovers to bookend markers on the timeline.
- Add map filter to the replays.
- Add sort to the replays for hero damage, game time, and player columns.
- Add list of what stood out in the replay detail page.
- Use a different icon for stolen camps in the timeline.
- Add button to open a replay in Heroes of the Storm.
- Add game flow to replay header, telling what kind of game the player
  experienced.
- Add owner kills and deaths card to replay page.
- Show kills with no killing blow on record (e.g. on Leoric) in the kill log,
  and count them even when they can't be told apart from tower kills.
- Add icons to cards headers.
- Add filters to replays list.
- Add replays folder card to `settings` page.
- Add `settings` page with replays events retention configuration.
- Add total team kills header to scoreboard.
- Add upvotes to the players scoreboard.
- Show team heroes in the replays wide list.
- Add the Symbiote wordmark to the app shell and about page.
- Add a show in folder button to the replay detail header.
- Add first blood, first fort and first to 10 milestones to the replay detail
  header.
- Add kill participation and time dead to the replay detail header stats.
- Show team levels and game duration in the scoreboard team kills header.
- Add a talent popover with the seeded talent descriptions.
- Show premade parties in the scoreboard with a badge on the hero portraits.
- Store the players account level and the owner premade party.
- Add icons to the navbar links, showing about and settings as icon buttons with
  tooltips.
- Purge the timeline events of replays older than the retention period, showing
  a notice in the replay detail.
- Add time on fire to the replay detail header stats.

### Changed

- Compare the recent form from the last game played rather than today, so a
  break from playing doesn't empty it.
- Simplify the weekly recap header, moving the week picker next to the title.
- Rename the recap navigation link to weekly recaps.
- Show up to 10 players in the profile most played with card.
- Improve the hero and profile pages layouts.
- Improve the cards descriptions and texts.
- Improve the settings storage card, splitting the size between match events and
  the rest for each retention option.
- Replace the homepage profile and heroes cards with the session card.
- Move the score over time chart inside the profile score card.
- Improve the profile page layout.
- Replace the battleground images with minimap SVGs.
- Redesign the navigation bar.
- Redesign the hero cards, making them less noisy.
- Redesign the replays filters.
- Improve the deaths map card.
- Improve the theme colors contrast between layers, overlays and hovers.
- Move the kill log right below the scoreboard in the replay detail page, hiding
  it when the replay events were purged.
- Bump frontend dependencies.
- Adjust the players scoreboard columns order.
- Improve the replays list rendering performance.
- Use a trophy icon for the Storm League mode.
- Redesign the replay detail header, showing a role based stat in place of siege
  damage.
- Show the full played date in the replay detail header.
- Use a button for the back to replays link.
- Add a small size to buttons and a shared link style.
- Replace the MVP gold ring on hero portraits with a team color ring in the
  scoreboard, replays list and replay detail header.
- Improve the talent popover for quest talents, showing each reward step.
- Optimize the database storage, use strict table types and improve the queries
  performance.
- Make the scoreboard less noisy, moving upvotes next to the player name and
  making the table scroll horizontally.
- Hide secondary scoreboard columns and show award pills as icons only on
  smaller screens.
- Use "Your team" and "Enemy team" consistently for the team labels.
- Bump `hots-replay-parser` to 0.3.0, replays are re-parsed automatically.
- Color the scoreboard team kills count with the team colors.
- Color the scoreboard upvotes based on the amount.
- Use a dedicated color for quest talents.
- Parse fewer replays at once during a bulk ingest, keeping the CPU usage low.
- Clarify the duel range label in the timeline popover.
- Reduce the pages spacings.

### Fixed

- Sort the hero page talents by their in-game order.
- Fix the particle effect styles in the hero and profile headers.
- Count only Quick Match and draft games in the session card win rate changes.
- Fix the card header filters on small screens.
- Fix the hero card animation issues.
- Fix the recent replay card not updating when watched replays are ingested.
- Fix missing icons for a few older talents.
- Improve the award icons quality.
- Fix nav component on small screens.
- Fix icon alignement for icons in talent popovers.
- Fix issue with retention settings.
- Optimize the replays list query.
- Set the background color on the root layout.
- Avoid a negative infinity team level when no XP samples are available.
- Show zero stats as `0` instead of `-` in the scoreboard.
- Fix the third party licenses loading in the about page.
- Fix styles and components consistency across pages.

## [0.2.0] - 2026-10-22

### Added

- Add a progress bar when ingesting or refreshing replays.
- Add an ingest version to replays, so they are refreshed automatically when the
  ingest logic changes.
- Add self heal and damage taken to the scoreboard.
- Show the owner player at the top of the scoreboard, replacing the `you` tag.

### Changed

- Move most of the timeline logic from the frontend to the backend.
- Make the timeline chart and markers bigger.
- Improve the timeline marker popover placement.
- Improve the team level marker.
- Skip data seeding when the content hasn't changed.
- Skip fetching assets and licenses when the content is up to date.
- Enable Vite warmup and set the window background color.

### Fixed

- Fix ganks identification and use a different marker icon for them.
- Drop duplicated data in the score JSON.
- Fix the timeline cursor overlay issue.
- Fix the timeline bands y position and add a gap to the track axis to avoid
  lines overlapping.
- Remove the lifetime from the objective marker.
- Remove the award chip from the replay detail header.

## [0.1.3] - 2026-10-21

### Added

- Remove fetch for `licenses.json` that was causing a load error for the
  licenses in the `about` page.

## [0.1.2] - 2026-10-21

### Added

- Fix failing `notices` script on CI.

## [0.1.1] - 2026-10-21

### Added

- Add licenses list and more details to the `about` page.
- Update README.md file.

## [0.1.0] - 2026-10-21

### Added

- First release.
