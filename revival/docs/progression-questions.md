# Progression design questions

This note records unresolved questions for later Checkmate design work. It is based on the group's statements and our own prototype; no Balatro source, unofficial distribution, art, or interface code was accessed or copied.

## Ante and round transitions

- Does an ante advance only after a win, or can a player deliberately start the next strength stage?
- Is each ante one complete chess game, several rounds, or a target-score sequence?
- What ends an ante on a draw, checkmate loss, resignation, or insufficient material?
- Should the same board carry across a round transition, or should each round begin from a new chess position?
- How are opponent strength, available rewards, and the ante's scoring target shown before the game starts?

## Score effect ordering

- What is the authoritative order for base category chips, category level increases, piece additions/multipliers, and card-triggered effects?
- Does one check select one category, allow several tags to score, or permit a configurable priority rule?
- When do captures and check classifications snapshot their facts: before a move, after a move, or as separate events?
- How do checkmate, a checking promotion, castling checks, en-passant checks, and simultaneous checker tags interact with scoring?
- Which effects are additive, multiplicative, retriggered, or rounded, and at what point is the final total fixed?

## Category upgrades and consumables

- Which categories can a Chessvolution card upgrade, and how do its values change by level?
- Does an upgrade persist for the run, the ante, or only one round? Can the same category be upgraded repeatedly?
- Are Chaturanga and The Cards of Chess consumed on use, and what are their exact eligibility and effect rules?
- Can a card alter piece values, category selection, or scoring order, and how are those effects represented in a breakdown?

## Shop phases and run economy

- At which boundary does a shop appear: after each round, after each ante, or only at special transitions?
- What is the currency source, price curve, refresh cost, inventory limit, and consequence of skipping a shop?
- Which items are stocked, how are shop offers generated, and can a player sell or remove cards?
- Are there interest, debt, reward, or carry-over rules between antes?
- What does a boss challenge change about chess rules, scoring, or the shop, and how is that communicated before entry?

At the time of this design note, the implementation answered none of these through an assumed rule. The later checkpoint introduced a two-ante quota gate and one category upgrade choice; the questions above remain open for a fuller run design.
