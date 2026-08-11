---
name: meow
description: Print a cat-shaped vignette adjacent to the current session's context — a recognizable object or action from the topic touches the vignette directly, dry humor welcome, no conceptual-mirror metaphors. If invoked inside the clowder repo, also append the vignette as a schema-valid entry to the best-matching assets/narrative/<action>.ron file so the prose has a chance of surfacing in real gameplay. Deliberately token-wasteful — keep the output short. Usage - /meow [optional bias text]
---

# Meow

A small, deliberately wasteful skill: write a 1–3 sentence cat-vignette adjacent to whatever the current session is working on, print it, and — when invoked inside the clowder repo — append it as a schema-valid entry to the best-matching `assets/narrative/<action>.ron` file. The clowder narrative system reads those files at startup and uses entries as candidate prose for the matching in-sim `Action`, so the appended vignette may surface in real gameplay later.

## Usage

- `/meow` — vignette tangential to current work.
- `/meow <bias>` — let bias text steer mood, target, or action shape. Examples:
  - `/meow but anxious` — load an Anxiety-High personality gate.
  - `/meow about the kittens` — steer toward Caretake-tangent behavior.
  - `/meow mischief` — knock a thing off a thing.

## How to pick the vignette

Read the current session context: recent file edits, recent tool calls, the user's stated focus, the working directory. The vignette is **adjacent, not literal, not meta**. A recognizable object, material, or action from the topic should touch the vignette directly — the reader sees the link on first read. Dry humor or a quiet pun lands; conceptual-mirror ("the cat's selection process structurally echoes the softmax") does not.

Good adjacency: hide-tanning recipes → cat drags a knot of fur under the couch and sits on it. Kitten DSE → kitten pounces on a sock with full commitment, misses, blames the sock. Death-cause tallies → cat stares at a leaf for ninety seconds with no apparent purpose. Tickets → cat sits on the keyboard. The throughline is a *thing* (hide, kitten, leaf, keyboard) or a *clean joke*, not a structural metaphor.

Bad adjacency (too meta): the cat carefully arranges three objects to mirror a structural-option menu. The cat fixates on one specific item to embody desire-driven selection. **One-read test:** if you'd need to explain the connection afterward, the vignette didn't land — rewrite shorter and more concrete.

Cat-honest verbs only: knocks off, kneads, bats, watches, pounces, ignores, presents belly then bites, blinks slowly, swivels ears, yawns, leaves a half-mouse on the doorstep, stares through, sniffs and walks away.

Tonal register: match existing `assets/narrative/idle.ron` entries — poetic-but-grounded ("watches the sky", "kneads the grass, eyes half-closed"). Dry humor welcome; never twee, never anthropomorphized beyond what cats actually do. The cat is not commenting on the work; the cat is doing cat things adjacent to it.

**1–3 sentences. Shorter is better. Never more than three.**

## How to append (clowder only)

Only append if `assets/narrative/` exists in (or above) the cwd. Otherwise skip the file write — just print the vignette.

1. **Pick the best-matching action file** from the existing set:
   `idle.ron` · `play.ron` · `wander.ron` · `groom.ron` · `hunt.ron` · `forage.ron` · `eat.ron` · `sleep.ron` · `socialize.ron` · `mentor.ron` · `mate.ron` · `patrol.ron` · `explore.ron` · `caretake.ron` · `cook.ron` · `farm.ron` · `herbcraft.ron` · `build.ron` · `fight.ron` · `flee.ron`.
   Default to `idle.ron` when nothing clearly fits — idle is the loose-scope catch-all where batting-at-leaves and pouncing-on-shadows already live. Do **not** invent new `Action` enum variants.

2. **Use the standard template placeholders.** `{name}` for the cat name, `{possessive}` for the pronoun. See existing entries in `assets/narrative/idle.ron` for shape.

3. **Read the file first** to confirm it's a `.ron` array (starts with `[`, ends with `]`). If not, skip the append defensively and report it.

4. **Append one entry before the closing `]`.** Preserve existing formatting (four-space indent, trailing comma on the entry). Shape:
   ```ron
       (
           text: "{name} <vignette>",
           tier: Micro,
           action: Some(<ChosenAction>),
           // optional gates that match the vignette's vibe:
           // mood: Some(Happy),
           // personality: [(axis: Anxiety, bucket: High)],
           // needs: [(axis: Energy, level: Low)],
           // season: Some(Autumn),
       ),
   ```
   Only include the optional gates that genuinely match the vignette — don't pad. If the user passed a bias like "but anxious", load the matching personality gate.

5. **Never modify existing entries.** Append only.

## Output

Print exactly this shape:

```
<vignette with {name} substituted for a plausible cat name like "Mallow", "Briar", "the calico">

→ appended to assets/narrative/<file>.ron
```

Or, when outside clowder:

```
<vignette>

→ outside clowder; vignette not persisted
```

No preamble. No explanation of what the skill did. Just the vignette and the trailing one-liner.

## Restraint

- Never more than three sentences of prose.
- Never append outside `assets/narrative/`.
- Never modify existing entries — append only.
- Never invent new `Action` variants; pick from the list above.
- The skill writes to load-bearing sim content. The user reviews `jj diff assets/narrative/` after sessions and `jj abandon`s noise — that's the only quality gate. If the result is bad, say so and offer to revert; don't dress it up.
