# For coding assistants

You are helping someone make a game for Kampüse, a campus students play in together. Read first, in this order:

1. `README.md` here: what a game may do, and how it is sent.
2. `node_modules/@kampuse/games-kit/README.md`: how a game is written. All of the kit is on that page.
3. `node_modules/@kampuse/games-kit/examples/xox/`: a whole game. Then the one in `games/` that is most like yours.

## How to work

```sh
npm run new -- my-game        # begin from a game that works, and change it
npm run check -- my-game      # after every change; done is when it ends with "Ready"
npm run dev                   # the maker plays it here
```

- Work in `games/my-game/` and nowhere else. One game, one pull request.
- Write `rules.ts` and its tests first, then the screen, then `guide.ts`.
- A line that begins with `·` is a note for whoever reviews the game, not a fault.
- Do not know the maker's Kampüse username? Ask, or leave `by` out. Never invent one.
- You cannot see whether it is fun or whether it looks right. Ask the maker to play it on a phone, with every number of players.
- Never write in the pull request that something was played or checked if it was not.

## What went wrong in games before yours

**Rules**
- Two share first place: both win. List them all in `result`; an empty list is a draw for everybody.
- Whoever begins should not win for that alone. If they get there first, the other has had one turn fewer: give it to them.
- Something shown for a moment (a pair that missed, dice turned up) must stay until it has been seen, however fast the next player is.
- What the other player may not know is never in their `view`, not even with a flag that says to hide it.
- With something hidden, write `bot()`: a robot that tries moves out would be peeking.
- `say()` is asked for each side: "your turn again" is for one of them, not both. Do not say whose turn it is or who won.
- A first move that can lose at once (a mine under the first tap) is no fun. Neither is one lucky tap that wins half the board.

**Screen**
- Only the board. No players, clock, title, menu, "you won", or leave button: Kampüse draws those.
- Everything fits in 360 by 480 with no scrolling. Try the longest names and the fullest board.
- Colours by name (`var(--card)`, `data-side`), never by number, so that day and night both work. Pieces in the players' colours lie on `--well` or
  `--face`, where all four show. Put `.k-mark` in them as well: not everyone tells the colours apart.
- What can be pressed is honey, or has a ring of it. When it is not your turn, nothing looks as if it could be pressed.
- A view can come before the last one has finished moving. Keep the newest, and finish.
- The page may be asked to go back to an earlier board (the guide does it). Draw everything from the view, not from what is on the screen.

**Words**
- Turkish and English say the same thing, in few words. Read the Turkish aloud: is it what a friend would say?
- Capitals in Turkish: `toLocaleUpperCase('tr')`, so that "i" becomes "İ".
- No company's name for a game, and not its pieces or colours either.
- Each line of `how` has its step in `guide.ts`, and that step shows what the line says.

## What does not work here, on purpose

No connections, no storage, no packages, no pictures from elsewhere, no `Date.now()` or `Math.random()` in the rules (`ctx.now`, `ctx.random()`), no
HTML from text. Do not look for a way round: the check reads the code, and the game would not run in Kampüse. If the game cannot be made without
one of them, tell the maker to open an issue.
