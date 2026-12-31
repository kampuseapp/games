# Kampüse Games

The games students play in [Kampüse](https://kampuse.com), made by anyone. You make the board and its rules; Kampüse brings the
players, the clock, the invites, the robots, the guide, the look, and a campus full of people to play it.

## What you get

- **Players.** Students of many universities, at tables with their friends, and robots for when nobody is around.
- **Your name on it.** "Yapan: @you" on the game, and "Yapımcı" by your name when you sit down to play it.
- **Your numbers.** How many played it this week and in all, shown to you in Kampüse.
- **It stays yours.** Show it anywhere, put it in your portfolio. Your preview is a page of its own.

## Make one

You need [Node.js](https://nodejs.org) 22.13 or later, and a fork of this repository.

```sh
npm ci
npm run new -- my-game          # a game at a table (add --solo for one played alone)
npm run dev                     # play it: every player's phone side by side, reloading as you save
npm run check -- my-game        # what it must pass; it ends with "Ready"
```

How a game is written: the [Games Kit](https://github.com/kampuseapp/games-kit#readme). A whole game can be under a hundred lines.
Working with a coding assistant? [AGENTS.md](AGENTS.md) tells it what it needs to know.

## Put it up

Every pull request comes with a preview, so that we can play your game on a phone before we read it.

1. Push to your fork's `main`.
2. On [vercel.com](https://vercel.com/new), import your fork and press **Deploy**. There is nothing to set.
3. Take the project's own address, under **Domains** (`something.vercel.app`). A single deployment's address asks strangers to sign in.
4. Open it on your phone. Is it fun?

Any other host works too: `npm run build` writes the whole preview to `dist/`. The check asks your preview which version it holds, so
push first, and let it finish.

## Send it

Open a pull request with `games/my-game/` in it and nothing else: one game each. Put the preview's address on its first line.

- The checks run by themselves. A first pull request waits for a maintainer to start them.
- A person then plays it, reads it, and answers in the pull request.
- **Merged is approved.** Your game can then come to Kampüse, first as a trial and then for everyone, with "Yapan: @you" on it. A later
  version is a new pull request.

## What a game may do

- **Draw its board, and nothing around it.** Players, turns, the clock, messages and the guide are Kampüse's.
- **Turkish and English**, in `tr.json`.
- **Nothing from outside.** No connections, addresses, trackers, ads or packages, and nothing kept in the browser.
- **Fair rules.** What a player may not see is not in their view. No first move that wins by itself.
- **Your own work.** No other company's name, pieces or art. Words and sounds come with their licence.
- **Fit for a campus.** No playing for anything of value, nothing hateful, sexual or cruel, nothing posing as Kampüse.
- **Small, and at home on a phone:** 1 MB a file, 5 MB in all; everything in reach on a screen of 360 by 640.

## Something bigger?

A game that does not fit a table (a race, a whole world of your own) is welcome too: open an issue before you build it.

## Safety and licence

Nobody trusts a game's code here, before review or after: [SECURITY.md](SECURITY.md). MIT for this repository and for each game, unless
its folder has a `LICENSE` of its own.
