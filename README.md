# Fretboard Master

A web app for learning the notes on a 4-string bass or 6-string guitar, in standard or drop D tuning.

- **Explore a key**: pick a root and major or minor to see its notes on the neck, with the root notes in red and the notes outside the key in gray.
- **Find the note**: get a random note and tap it on the neck. Four test styles: every position, anywhere once, on a given string, or the reverse: a spot lights up and you pick its name. Best times are saved in your browser for each setup.

A practice focus limits the test to a range of frets, some of the strings, or natural notes only.

The test remembers how quickly you find each position and asks your weak spots more often. "Show weak spots" puts them on the neck.

"Neck mastered" is the share of positions on the current neck that you find quickly. Finishing at least one round a day keeps your daily streak going. Both are saved in your browser.

You can show 12 frets or the full neck (20 on bass, 22 on guitar), right- or left-handed. On a phone held upright the neck stands vertically, and the settings and key picker are behind the Options button.

The app is in English and Dutch. It follows the language of the browser until you pick one yourself. All texts are in `lang.js`.

Its sister app, [Powerchords](https://powerchords.sebassline.com), shows every powerchord on the neck.

## Running it

Open `index.html` in a browser. There is nothing to install or build.

The site is hosted with GitHub Pages at [fretboard.sebassline.com](https://fretboard.sebassline.com). Every push to `main` updates it. The `CNAME` file sets the domain.

## Style

The look follows the sebassline.com styleguide. The Inter and Space Grotesk fonts in `fonts/` are used under the SIL Open Font License; the license texts are next to them.
