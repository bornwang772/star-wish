# Star Project Feature Notes

This document summarizes what the current project can already do based on the code in `src/App.tsx` and `src/supabase.ts`.

## Product Overview

This is an interactive star-sky message app.

- Users enter through a 4-digit password gate.
- They browse a moving star field.
- Each star represents a prompt.
- Users can open a star, read past messages for the current prompt pack, and leave a new message.
- Admin users can publish a new prompt pack from inside the UI.

## User-Facing Features

### Entry Flow

- 4-digit password entry screen.
- Password input supports single-digit typing and 4-digit paste.
- Wrong password triggers a shake animation and clears the inputs.
- Welcome transition screen appears after unlock.

### Password Roles

- `0114`: normal user access.
- `1221`: admin access.
- Admin users see extra management controls after entering the app.

### Star Sky Experience

- Animated full-screen canvas background.
- Around 1000 stars are generated.
- Stars twinkle with independent timing.
- Nearby stars are connected by subtle lines.
- The sky can be dragged horizontally.
- The camera keeps drifting slowly when not dragging.
- Stars with messages glow visually.

### Star Interaction

- Tapping a star selects it.
- The selected star animates downward into the chat panel.
- Closing the panel sends the star back to its original location.

### Prompt Display

- Every star has one prompt.
- Prompts support Chinese and English.
- Users can switch language in the top-left control.
- Prompt assignment is stable within the active topic pack, so the same star keeps the same prompt until the pack changes.

### Message Panel

- Bottom sheet style chat panel.
- Shows the selected star's prompt first.
- Loads historical messages for that star in the active topic pack.
- Shows a loading state while messages are being fetched.
- Shows an empty state if no one has written there yet.
- Users can type and send a new message.
- Enter key sends the message.
- Send button is disabled while sending or when input is empty.
- Long messages wrap instead of overflowing the bubble.
- The current user's messages are visually separated from other users' messages.

## Data and Persistence

### Visitor Identity

- Each browser gets a persistent anonymous `user_id` via `localStorage`.
- That ID is reused across visits on the same device/browser.

### Message Storage

- Messages are stored in Supabase table `star_wishes`.
- Each message includes:
  - `star_id`
  - `text`
  - `user_id`
  - `topic_pack_id`
- Messages are loaded in chronological order.

### Prompt Pack Storage

- Prompt packs are stored in Supabase table `topic_packs`.
- The app loads the newest pack whose `active_from` is earlier than or equal to the current time.
- The active pack controls which prompt appears on each star.
- Because messages include `topic_pack_id`, old prompt-pack messages do not mix with new prompt-pack messages.

### Glowing Stars

- On startup, the app reads star IDs that already have messages.
- Those stars render in a glowing state.

## Admin Features

Admin features are available only when entering with the admin password.

- Admin-only button in the top-right corner.
- Admin modal for publishing a new prompt pack.
- Admin can paste a JSON array of prompts with `zh` and `en` fields.
- The app validates the JSON format before publishing.
- A new pack ID is generated automatically from the current timestamp.
- The new prompt pack is inserted into Supabase immediately.
- After successful publish, the page reloads and starts using the new prompt pack.

### Expected Admin JSON Format

```json
[
  {
    "zh": "什么是宇宙的边界？",
    "en": "What is the boundary of the universe?"
  }
]
```

## Current Backend Assumptions

The current app depends on Supabase being configured with at least these tables and fields.

### `star_wishes`

- `id`
- `star_id`
- `text`
- `user_id`
- `topic_pack_id`
- `created_at`

### `topic_packs`

- `pack_id`
- `active_from`
- `topics`

## Current Limitations

- Password roles are frontend-only and not secure against someone inspecting the code.
- Admin publishing depends on Supabase `INSERT` permission for `topic_packs`.
- The app currently uses Supabase, not the CloudBase data layer in `src/cloudbase.ts`.
- Prompt pack switching is manual through the admin panel; there is not yet a scheduler UI.
- There is no true user login system, only browser-local anonymous identity.
- There is no moderation, deletion, or editing flow for messages yet.

## Good Next Features

- Scheduled prompt-pack switching.
- Real admin authentication instead of password-only frontend gating.
- Message moderation or delete/hide tools.
- Prompt-pack history viewer.
- Import prompts from local JSON files instead of pasting into a textarea.
- Better mobile-safe panel sizing and scrolling polish.
