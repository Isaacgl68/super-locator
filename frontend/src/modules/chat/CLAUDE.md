# AI chat (end user app)

A button at the bottom right opens a chat panel over the page. The backend (`POST /super-api/chat`) talks to OpenRouter or OpenAI; the
key never reaches the browser. The model finds stores with the backend's tools
(store types, chains, cities, count, search by name or address); it doesn't know floor plans or items yet.

- `ChatStore.js` (`rootStore.chat`): `messages`, `draft`, `isOpen`, `sending`, `error`. The conversation lives only here (a reload
  clears it). Short on purpose: `MAX_MESSAGE_LENGTH` (300) and `MAX_SENT_MESSAGES` (10, the last ones) match the backend's limits.
  A reply arrives whole, as `{ message, filter }`; `filter` (or null) is the store search it is about, already checked by the backend.
  `showStores(filter)` applies it to `rootStore.storeFinder` and closes the panel. After a failure `retry()` asks again.
- `Chat.jsx`: the button and the panel; a reply with a filter has a "Show N stores" button. Enter sends, Shift+Enter = new line. Messages use `dir="auto"` (Hebrew / English).
