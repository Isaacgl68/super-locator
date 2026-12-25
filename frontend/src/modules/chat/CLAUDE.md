# AI chat (end user app)

A button at the bottom right opens a chat panel over the page. The backend talks to OpenRouter or OpenAI; the key never reaches the
browser. There are two chats, each with its own agent on the backend and its own character (`helper`: name, avatar, colour):
- Store finder, "Bar Code": `StoreChat.jsx`, `rootStore.chat`, `POST /super-api/chat`: finds stores. A reply has `filter` (or null), the store search it is about;
  its "Show N stores" button applies it to `rootStore.storeFinder`.
- Floor plan page, "Shimi on the Shelf": `ItemChat.jsx`, `rootStore.itemChat`, `POST /super-api/stores/:id/chat`: finds categories, products and items in that store. A reply has
  `findings` (0–5); each has a "Show X" button that highlights it (`rootStore.floorPlan.show`), with its exact
  places from the data below it. The conversation is cleared on leaving the page.

What a reply gives to show is already checked by the backend.

- `ChatStore.js`: one conversation: `messages`, `draft`, `isOpen`, `sending`, `error`; made with the function that gets the next reply. It
  lives only here (a reload clears it). Short on purpose: `MAX_MESSAGE_LENGTH` (300) and `MAX_SENT_MESSAGES` (10, the last ones) match the
  backend's limits. A reply arrives whole. After a failure `retry()` asks again; the error shown is by HTTP status, the server's message goes to the console.
- `Chat.jsx`: the button and the panel of either chat (`store`, `hint`, `actionsOf(reply)` = the buttons under a reply; clicking one closes the panel;
  `hideButton` while the home page's hero, which has its own button, is on screen).
  Enter sends, Shift+Enter = new line. Messages use `dir="auto"` (Hebrew / English).
