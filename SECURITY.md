# Security

The games here are written by people we don't know. So Kampüse treats every game's code as untrusted: before review, after it, and once
it is merged. Review and the checks make trouble less likely. The walls are what keep players safe.

## The walls

- **A game's screen is one sealed page**, on a site of its own, in a frame with an origin that matches nothing. It cannot see Kampüse's
  pages, accounts, cookies or storage, and it cannot move the page around it, open windows or ask for anything with a form.
- **It has no connections.** The page's policy forbids every one, and its frame may show its own page and no other.
- **It knows almost nothing**: the first names at the table, the sides, the language, the time of day. Never a username, a picture, an
  e-mail or a place.
- **It can ask for five things**: a move, a score, one of Kampüse's sounds, a buzz, the way out. Each message is read field by field, and
  counted.
- **A game's rules run in a sealed space of their own**: no connections, nothing of Kampüse's to reach, a limit on time and size. What they
  answer is read as a stranger's.
- **A game can lie only about itself.** What is won in Kampüse comes from Kampüse's own counts, with limits, never from a game.
- **A version is a hash.** What was reviewed is what runs, to the byte, and any game can be switched off at once.

## Pull requests

- The checks run on GitHub's machines, with no secrets and a read-only token. The judge comes from `main`, never from the pull request.
- A game's code is read before it is run, by a list of what a game may use. It then runs with no network and nothing to read.
- A first pull request waits for a maintainer before anything runs. Merging needs a passing check and a maintainer's review.
- Maintainers never run a pull request's code on their own machines. The preview is on the maker's own site, and is opened like any
  stranger's: signed in to nothing.

## Telling us

If you find a way round any of this, in a game, the kit or Kampüse, please tell us privately: **Report a vulnerability**, on this
repository's Security tab. We answer, fix it, and name you if you like.
