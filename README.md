# dsh-five-mantras

Five quick prompt capsules above the DeepSeek Harness Web composer.

> Renamed from `dsh-four-mantras` (2026-12-06) when the fifth capsule 要证据
> landed, so the package name, the plugin row, the slot id and the loader id all
> match the five-capsule UI. Reinstall replaces the old bundle; nothing else
> changed.

## What it renders

One compact row of five pills in the `conversation.input.dock` slot — the
full-width strip directly above the composer card (the same seat the goal bar
uses, right above the input). The row reuses the composer's own geometry
variables (`--dsh-composer-card-max-width`, `--dsh-composer-side-clearance`,
`--dsh-composer-dock-inset`) so it lines up with the shipped dock strips instead
of spanning the whole conversation column, and it styles itself with
`--dsw-alias-*` theme tokens, so light and dark mode follow the app.

## The five capsules and where each sentence comes from

| Capsule | Appended text (translated) | Source |
| --- | --- | --- |
| 复述确认 | 先别动手。用你自己的话复述一遍：你认为我的目标是什么，我要解决的问题是什么？ | [@poteto, 2026-09-29](https://x.com/poteto/status/2104744961904394699) — "restate in your own words what you think my goals are and what the problem i'm trying to solve is"; also her "favorite tip" in the [10-31 guide](https://x.com/poteto/status/2116576229319233596) |
| 反向采访 | 每次只问我一个问题，帮我把目标、判断依据和验收标准问清楚；问完再拿几个真实例子和我走一遍，确认后再动手。 | [@poteto, 2026-11-18 automate-anything long form](https://x.com/poteto/status/2123159537016533493) |
| 借脑破局 | 我缺乏描述这件事的专业词汇。先列出 8 到 12 个能改变做法的行业术语并用大白话逐个解释，再从相邻行业借成熟概念、说明哪些类比会失效，最后用这些词重写我的需求。 | [@poteto, "i lack the vocabulary to describe what i want"](https://x.com/poteto/status/2119313621188849806) + the `reframe` skill in [pstack](https://github.com/cursor/plugins/tree/main/pstack) |
| 要证据 | 别只说做好了，拿实测说话：给我看修之前失败的记录、修之后通过的记录，和前后对比。能用运行结果证明的，不要用解释代替。 | [@poteto, 2026-11-29 "be empirical / prove empirically"](https://x.com/poteto/status/2127183911050690606) + *Loops You Can Trust*: "I fixed it isn't good enough. Show me the failing test and the passing test" |
| 狂想级 | 拒绝小修小补，按妄想级目标重做：把这个提速 100 倍；删掉一半代码库而且什么都不能坏；把修过的每个 bug 变成属性测试；找出所有隐式不变量，要么形式化证明，要么给出反例。 | [@poteto, 2026-11-28](https://x.com/poteto/status/2126754224843473374) — "your prompts should feel a little delusional • make this 100x faster • delete half the codebase without breaking anything • turn every bug we've ever fixed into a property test • find all implicit invariants, formally prove them or find counterexamples" |

Not shipped as a capsule (documented for reference): "every time you correct
your agent, think about how to eliminate it entirely"
([08-16](https://x.com/poteto/status/2089067865098113024), the inversion
pyramid in [10-16](https://x.com/poteto/status/2111133080526495985)).

## Behaviour notes

- Appending uses the composer's public programmatic draft write
  (`inputActions.setDraft`); 狂想级 then calls `inputActions.submit()`, the
  public submit action, so no extra Enter is needed.
- That submit action always dispatches the composer's `'queue'` delivery mode:
  while a reply is streaming the message is queued for the next turn (it does
  not steer), and unlike the Send button this path does not wait for pending
  uploads or check the blocked-composer state.
- Because the draft write replaces the draft document, inline `@`-reference
  chips and selected-text quotes in the draft flatten to plain text when a
  capsule appends, and the caret moves to the end. Attachments are untouched.
- All capsules are disabled while a message is being sent/adjudicated or a
  command is claimed (`phase !== 'plain'`).
- Pointer clicks do not take focus away from the editor, so you can keep typing
  right after a capsule appends.
- Labels stay Chinese in both bundled locales (they are the toolbar's technique
  names); tooltips and the screen-reader status line follow the active locale.

## Verification

`node test/properties.mjs` imports the real `client.js` with a 40-line React
stand-in and re-checks every bug this plugin has shipped, plus the structural
invariants:

- loader id equals the package name, one registration, slot
  `conversation.input.dock`, id `five-mantras`, order 30;
- the five capsules, their order, and that only the last one sends;
- the append rule (no leading blank line on a blank draft, trailing whitespace
  trimmed, payload always the last paragraph) over a seeded 400-case fuzz;
- `setDraft` before `submit`, exactly once, never while `phase !== 'plain'`;
- theme tokens and composer geometry only — no literal colours, no `!important`;
- `null` instead of a throw when the slot arrives without the input face;
- labels stay Chinese, tooltips and the status line follow the active locale.

It cannot check pixels, theme switching, a real send, or uninstall residue;
those need the running page.

## Install / refresh

Installed as a local bundle in the active profile under the new name:

1. Open **Plugins** and confirm the `dsh-five-mantras` row is enabled and the
   old `dsh-four-mantras` row is gone.
2. Refresh the page at the DSH Web URL. If the strip still renders, quit and
   reopen the app once — client modules are loaded as a generation.
3. Open a session with the composer visible; the five capsules appear directly
   above the input card.

Uninstall from **Plugins** (remove the bundle) or
`plugin_manager` `action: remove_bundle`.
