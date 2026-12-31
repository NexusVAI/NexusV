# Documentation style

English is the source. `pages-en/<path>.html` is written first; `pages/<path>.html` is its Chinese translation.
Model: the Claude Platform docs and the OpenAI API docs.

## Shape of a page

1. `description`: one sentence, under 20 words, saying what the reader can do or what the page covers.
2. One opening paragraph of one to three sentences. Then the first heading.
3. Task pages: prerequisites, steps, code, what comes back. Reference pages: table first, notes after.
4. Each section answers one question. A section is one to three short paragraphs, or a table, or a list.
5. End with links to two or three related pages. No summary.

## Sentences

- Second person, present tense, active voice. "The API returns a 429 error."
- State what happens. Then stop. One fact per sentence, usually under 25 words.
- Say each fact once, on the page that owns it, and link to it from elsewhere.
- Define a term at first use: "requests per minute (RPM)".
- Sentence case for headings. Noun phrases or imperatives: "Rate limits", "Create an API key".
- Contractions are fine. Exclamation marks, emoji, "simply", "just", "easily", "please note", "powerful", "seamless" are not.
- No em dashes used as drama. Prefer a full stop, a comma or parentheses.

## Do not write defensively

Cut any sentence that only heads off a misunderstanding the reader has not had. Specifically avoid:

- "not X but Y", "X, not Y", "this does not mean", "does not prove", "does not represent", "is not equivalent to"
- 「不是……而是……」「不能证明」「不代表」「并不意味着」「不等于」「需要注意的是」「值得一提」
- Lists of exceptions to exceptions, or internal implementation reasons.

Before: "During the promotion, successful calls also do not deduct balance. The list price is per call, not per
thousand tokens. Free calls still need a valid API key and are subject to gateway rate limits."

After: "This model is free during the promotion. List price: ¥0.01 per call."

Keep a negative statement when it is the fact the reader needs: "Free-tier requests don't consume balance."
Keep every limit, price, error code and parameter that affects a caller's code or bill.

## Facts

- Never invent a number, parameter, feature, certification, SLA or date. Carry facts over from the existing page.
- If a page contradicts the gateway source, follow the source and report it.
- Prices are in CNY and written ¥0.59. Units: "per million tokens" or "/ MTok" in tables.
- Product names: NexusVAI, Cancri Code, NexusV Chat. Models keep their official names and exact IDs.

## Markup

- Same front matter keys, layout, css, js and heading `id`s in both languages; ids are deep-linked.
- Links stay as `/api/docs/...`; the build adds `/api/en/` to English pages.
- Code is identical in both languages except comments, prompts and sample output.
- Callouts: at most two per page, for things that break code or cost money.

## Chinese

Translate the English sentence by sentence, in the same order, with nothing added. Short plain sentences that stay
close to the English structure are right; do not polish them into marketing copy or add connectives.
Keep API, token, SDK, Base URL, RPM, TPM and model names in English. Use 您 for the reader.
