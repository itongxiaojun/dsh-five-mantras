/**
 * dsh-four-mantras — Client half.
 *
 * One row of four prompt capsules in `conversation.input.dock`: the
 * full-width strip directly above the composer card (the seat the goal bar
 * uses, so the row owns its space and never covers the editor).
 *
 * The strip talks to the composer only through the public `InputActions`
 * face: `setDraft` rewrites the draft (newlines become paragraphs, caret to
 * the end), `submit` dispatches the composer's `'queue'` submit.
 *
 * Capsule payloads are translations of Lauren Tan's (@poteto) published
 * prompt guidance; README.md carries the sentence-by-sentence sources.
 * Visible text is picked from the Client locale service's active locale.
 * Styles use `--dsw-alias-*` tokens plus the shared composer geometry
 * variables, so light/dark and alignment follow the host.
 */
window.__ModuleLoader__.load({
  id: 'dsh-five-mantras',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const SLOT = 'conversation.input.dock'

    /** `text` is appended to the draft; `send` also submits it. */
    const PILLS = [
      { key: 'restate', send: false, text: '先别动手。用你自己的话复述一遍：你认为我的目标是什么，我要解决的问题是什么？' },
      { key: 'interview', send: false, text: '每次只问我一个问题，帮我把目标、判断依据和验收标准问清楚；问完再拿几个真实例子和我走一遍，确认后再动手。' },
      { key: 'expert', send: false, text: '我缺乏描述这件事的专业词汇。先列出 8 到 12 个能改变做法的行业术语并用大白话逐个解释，再从相邻行业借成熟概念、说明哪些类比会失效，最后用这些词重写我的需求。' },
      { key: 'evidence', send: false, text: '别只说做好了，拿实测说话：给我看修之前失败的记录、修之后通过的记录，和前后对比。能用运行结果证明的，不要用解释代替。' },
      { key: 'delusion', send: true, text: '拒绝小修小补，按妄想级目标重做：把这个提速 100 倍；删掉一半代码库而且什么都不能坏；把修过的每个 bug 变成属性测试；找出所有隐式不变量，要么形式化证明，要么给出反例。' },
    ]

    /** [en, zh] per key; the five technique names are Chinese in both. */
    const TEXT = {
      group: ['Quick prompt capsules', '快捷提示胶囊'],
      'label.restate': ['复述确认', '复述确认'],
      'label.interview': ['反向采访', '反向采访'],
      'label.expert': ['借脑破局', '借脑破局'],
      'label.evidence': ['要证据', '要证据'],
      'label.delusion': ['狂想级', '狂想级'],
      'tip.restate': [
        'Appends: do not start yet — restate in your own words what my goal is and what problem I am solving (@poteto, 09-29).',
        '追加：先别动手，用你自己的话复述我的目标和我要解决的问题（@poteto，09-29）。',
      ],
      'tip.interview': [
        'Appends: one question at a time, close the goal, decision rules and acceptance criteria, then walk real examples (@poteto, 11-18).',
        '追加：一次只问一个问题，把目标、判断依据和验收标准问清楚，再拿真实例子走一遍（@poteto，11-18）。',
      ],
      'tip.expert': [
        'Appends: name the professional terms that would change the approach, borrow adjacent-industry concepts, then rewrite the brief (@poteto, vocabulary post).',
        '追加：先补齐会改变做法的专业词汇和相邻行业概念，再用这些词重写需求（@poteto 词穷帖）。',
      ],
      'tip.evidence': [
        'Appends: "I fixed it" is not enough — show the failing test before, the passing test after, and the before/after evidence; prove it empirically (@poteto, 11-29 / Loops You Can Trust).',
        '追加：别只说做好了，给我看修之前失败的记录、修之后通过的记录和前后对比（@poteto 拿实测说话 / Loops You Can Trust）。',
      ],
      'tip.delusion': [
        'Submits now: rebuild towards a delusional goal — 100x faster, delete half the codebase without breaking anything, every fixed bug becomes a property test, prove the implicit invariants (@poteto, 11-28).',
        '立即发送：按妄想级目标重做——提速 100 倍、删一半代码库、bug 变属性测试、不变量证明或反例（@poteto，11-28）。',
      ],
      'status.appended': ['Appended to the end of the draft.', '已追加到草稿末尾。'],
      'status.sent': ['Appended and submitted.', '已追加并提交发送。'],
    }

    const CSS = `
.dfm-strip{box-sizing:border-box;position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:6px;
width:calc(100% - var(--dsh-composer-side-clearance,16px) - var(--dsh-composer-side-clearance,16px) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px));
max-width:calc(var(--dsh-composer-card-max-width,100%) - var(--dsh-composer-dock-inset,8px) - var(--dsh-composer-dock-inset,8px));
margin:0 auto;padding:0 var(--dsh-composer-dock-inset,8px);font-family:inherit;}
.dfm-pill{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;height:26px;padding:0 11px;
border:1px solid transparent;border-radius:999px;background-color:var(--dsw-alias-interactive-bg-hover);
color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;font-weight:500;line-height:1;letter-spacing:.01em;
white-space:nowrap;cursor:pointer;-webkit-user-select:none;user-select:none;
transition:color 120ms ease,background-color 120ms ease,border-color 120ms ease,opacity 120ms ease,transform 90ms ease;}
.dfm-pill:hover:not(:disabled){background-color:var(--dsw-alias-interactive-bg-active);
border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);}
.dfm-pill:active:not(:disabled){transform:scale(.97);}
.dfm-pill:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}
.dfm-pill:disabled{opacity:.55;cursor:default;}
.dfm-pill--send{color:var(--dsw-alias-bg-base);background-color:var(--dsw-alias-label-primary);
border-color:var(--dsw-alias-label-primary);}
.dfm-pill--send:hover:not(:disabled){color:var(--dsw-alias-bg-base);background-color:var(--dsw-alias-label-primary);
border-color:var(--dsw-alias-label-primary);opacity:.88;}
.dfm-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);
white-space:nowrap;border:0;}
@media (prefers-reduced-motion: reduce){.dfm-pill{transition:none;}}
`

    /** Trim the draft's trailing whitespace, then add the payload as its own paragraph. */
    function composeDraft(draft, text) {
      const base = String(draft == null ? '' : draft).replace(/[\s\u00a0\ufeff]+$/u, '')
      return base === '' ? text : base + '\n' + text
    }

    /** Read the active locale once per change; no namespace registration. */
    function makeI18n(locale) {
      let lang = 'en'
      const sync = () => {
        let active = ''
        try {
          active = String(locale.getSnapshot().active || '')
        } catch (_error) {
          /* an unreadable snapshot keeps English */
        }
        lang = active.toLowerCase().startsWith('zh') ? 'zh' : 'en'
      }
      sync()
      return {
        t(key) {
          const entry = TEXT[key]
          if (entry === undefined) return key
          return lang === 'zh' ? entry[1] : entry[0]
        },
        subscribe(render) {
          return locale.subscribe(() => {
            sync()
            render()
          })
        },
      }
    }

    function makeComponent(i18n) {
      /** Re-render when the active locale changes. */
      function useLocaleTick() {
        const [, bump] = React.useState(0)
        React.useEffect(() => i18n.subscribe(() => bump((n) => n + 1)), [])
      }

      function Strip({ useInput, inputActions }) {
        useLocaleTick()
        const draft = useInput((state) => state.draft)
        const phase = useInput((state) => state.phase)
        const [announcement, setAnnouncement] = React.useState('')
        // The editor is read-only while a message is being sent or a command
        // is being adjudicated/claimed, so the capsules stay inert then.
        const busy = phase !== 'plain'

        const run = (pill) => (event) => {
          event.preventDefault()
          if (busy) return
          inputActions.setDraft(composeDraft(draft, pill.text))
          if (pill.send) inputActions.submit()
          setAnnouncement(i18n.t(pill.send ? 'status.sent' : 'status.appended'))
        }

        return h(
          'div',
          { className: 'dfm-strip', role: 'group', 'aria-label': i18n.t('group') },
          h('style', { key: 'style' }, CSS),
          PILLS.map((pill) =>
            h(
              'button',
              {
                key: pill.key,
                type: 'button',
                className: pill.send ? 'dfm-pill dfm-pill--send' : 'dfm-pill',
                title: i18n.t('tip.' + pill.key),
                'aria-label': i18n.t('label.' + pill.key),
                disabled: busy,
                onMouseDown: (event) => event.preventDefault(),
                onClick: run(pill),
              },
              i18n.t('label.' + pill.key),
            ),
          ),
          h('span', { key: 'status', className: 'dfm-sr', role: 'status' }, announcement),
        )
      }

      /** Keep a session without this input face inert instead of crashing the dock. */
      return (props) => {
        const actions = props.inputActions
        if (typeof props.useInput !== 'function' || actions == null) return null
        if (typeof actions.setDraft !== 'function' || typeof actions.submit !== 'function') return null
        return h(Strip, props)
      }
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const i18n = makeI18n(ctx.locale)
        const Component = makeComponent(i18n)
        ctx.slots.inject(SLOT, () =>
          ctx.slots.register(
            { name: SLOT, id: 'five-mantras', order: 30, label: () => i18n.t('group') },
            Component,
          ),
        )
      },
    }
  },
})
