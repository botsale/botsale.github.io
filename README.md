# botsale

Makes a small FAQ chat box for a shop's website.

**Use it: https://botsale.github.io**

- Write up to 100 questions and answers, with extra words people might use
- Set a message and contact for questions it cannot match
- Test the chat live as you type
- Copy one self-contained snippet to paste before `</body>`

It is not AI. It counts the words a visitor's question shares with your list, and it can only reply with answers you wrote. If the match is weak it offers the closest questions and your contact instead of guessing.

The snippet loads nothing from other sites and sends nothing anywhere. It keeps no record of what visitors ask.

## Safety

Shop text is embedded as JSON with `<`, `>` and `&` escaped, and shown with `textContent`. The tests try closing script tags, quotes, template strings and HTML in every field.

## Limits

- Matching ignores common English words only. It does not handle typos or synonyms you have not listed, and it works poorly for languages written without spaces.
- Some website builders block custom code, and a strict content security policy blocks inline scripts.
- To change an answer you need to copy the snippet again.
- The chat's own labels, such as Send, are in English.

## Develop

```sh
npm test     # needs Node 20 or later
npm start    # http://localhost:8000
```

`match` and `widget` in `core.js` are copied into the snippet as source, so they must not refer to anything outside themselves.

## License

MIT
