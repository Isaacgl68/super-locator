# AI chat (end user app)

A button at the bottom right opens a chat panel over the page. The backend talks to OpenRouter or OpenAI; the key never reaches the
browser. There are two chats, each with its own agent on the backend and its own character (`helper`: name, avatar, colour):
- Store finder, "Bar Code": `StoreChat.jsx`, `rootStore.chat`, `POST /super-api/chat`: finds stores. A reply has `filter` (or null), the store search it is about;
  its "Show N stores" button applies it to `rootStore.storeFinder`.
- Floor plan page, "Shimi on the Shelf": `ItemChat.jsx`, `rootStore.itemChat`, `POST /super-api/stores/:id/chat`: finds categories, products and items in that store. A reply has
  `findings` (0–5); each has a "Show X" button that highlights it (`rootStore.floorPlan.show`), with its exact
  places from the data below it. The chat is open when a store is entered, with the focus in the input. The conversation is cleared on leaving the page. Its hint's examples are by the store's type (`chat.itemHint_<sectorId>`: supermarket, pharmacy; plain `itemHint` = other types, without examples).

What a reply gives to show is already checked by the backend.

- `ChatStore.js`: one conversation: `messages`, `draft`, `isOpen`, `sending`, `error`; made with the function that gets the next reply. It
  lives only here (a reload clears it). Short on purpose: `MAX_MESSAGE_LENGTH` (300) and `MAX_SENT_MESSAGES` (10, the last ones) match the
  backend's limits. A reply arrives whole. After a failure `retry()` asks again; the error shown is by HTTP status, the server's message goes to the console.
- `SpeechStore.js`: `rootStore.speech`, shared by both chats: reads a reply aloud (the "Listen" button under it, `POST /super-api/speech`), one at a
  time. `mode` from the server (`load()` in `main.jsx`): `off` = no button, `on` = only by the button, `full` = `ChatStore` also has each
  reply read when it arrives (panel open). A 503 (key rejected) turns it `off`.
  `muted` (speaker icon in the panel's header, both chats, kept in localStorage `super.chatMuted`) stops the voice, hides the "Listen" buttons and sends no speech requests. The voices are fixed: Bar Code female, Shimi male;
  the language is the text's own, and the agents always write in the app's. Recordings are kept per message. Closing the panel or clearing the conversation stops it.
- `PcmPlayer.js`: plays the raw samples through Web Audio while they arrive, so a reply is heard from its first chunk.
- `Chat.jsx`: the button and the panel (its frame: `shared/HelperPanel.jsx`) of either chat (`store`, `hint`, `actionsOf(reply)` = the buttons right under a reply; the last reply's are green, as users
  missed small white ones; clicking one closes the panel;
  `hideButton` where the page has its own button: the home page while its hero is on screen or the store search popup is open, the floor plan page always).
  With an on-screen keyboard open the panel fills the visible part above it (over the page's header too), with a lower header (`KEYBOARD` styles in `HelperPanel.jsx`).
  Enter sends, Shift+Enter = new line. Messages use `dir="auto"` (Hebrew / English).
