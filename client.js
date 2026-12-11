window.__ModuleLoader__.load({
  id: '@local/dsh-hkust-credit',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect } = React

    const BALANCE_ROUTE = '/plugins/hkust-credit/balance'
    const USAGE_ROUTE = '/plugins/hkust-credit/usage'
    const TOP_UP = 'https://pmt2.ust.hk/openai/'
    const POLL_MS = 60000

    const CSS = `
.hkustc-overlay { position:fixed; inset:0; z-index:1000; background:var(--dsw-alias-bg-mask-1, rgba(0,0,0,.32)); display:flex; align-items:center; justify-content:center; padding:24px; }
.hkustc-modal { display:flex; flex-direction:column; width:min(92vw, 760px); max-height:86vh; overflow:hidden; background:var(--dsw-alias-bg-layer-1, #fff); color:var(--dsw-alias-label-primary, #111); border:1px solid var(--dsw-alias-border-l2, rgba(0,0,0,.08)); border-radius:var(--dsw-radius-xl, 16px); box-shadow:var(--dsw-shadow-lv2, 0 12px 40px rgba(0,0,0,.18)); }
.hkustc-modal.is-small { width:min(90vw, 380px); }
.hkustc-modal.is-fixed { height:min(78vh, 620px); }
.hkustc-header { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:16px 20px; border-bottom:1px solid var(--dsw-alias-border-l2, rgba(0,0,0,.06)); flex:0 0 auto; }
.hkustc-title { margin:0; font-size:16px; font-weight:600; line-height:24px; color:var(--dsw-alias-label-primary, #111); }
.hkustc-close { width:28px; height:28px; flex:0 0 auto; display:flex; align-items:center; justify-content:center; border:none; border-radius:50%; background:transparent; color:var(--dsw-alias-label-secondary, #666); font-size:15px; cursor:pointer; transition:background .12s; }
.hkustc-close:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.06)); }
.hkustc-body { padding:16px 20px 20px; overflow-y:auto; min-height:0; flex:1 1 auto; }
.hkustc-body::-webkit-scrollbar { width:8px; }
.hkustc-body::-webkit-scrollbar-thumb { background:var(--dsw-alias-scrollbar-bg-l2, rgba(0,0,0,.2)); border-radius:4px; }
.hkustc-body::-webkit-scrollbar-track { background:transparent; }
.hkustc-muted { color:var(--dsw-alias-label-tertiary, #888); font-size:12px; line-height:1.6; margin:0; }
.hkustc-desc { color:var(--dsw-alias-label-secondary, #555); font-size:14px; line-height:1.6; margin:0; }
.hkustc-big { font-size:30px; font-weight:700; line-height:1.15; color:var(--dsw-alias-label-primary, #111); }
.hkustc-row { display:flex; align-items:center; gap:18px; }
.hkustc-link { color:var(--dsw-alias-link, #2b6cb0); background:transparent; border:none; padding:0; cursor:pointer; font-size:13px; }
.hkustc-link:hover { text-decoration:underline; }
.hkustc-btn { border:1px solid var(--dsw-alias-border-l2, rgba(0,0,0,.14)); background:var(--dsw-alias-button-elevated-fill, transparent); color:var(--dsw-alias-label-primary, #111); border-radius:8px; padding:6px 14px; cursor:pointer; font-size:13px; }
.hkustc-btn:hover { background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,.05)); }
.hkustc-btn.is-primary { background:var(--dsw-alias-button-primary-fill, #111); color:var(--dsw-alias-label-on-color, #fff); border-color:transparent; }
.hkustc-group { display:flex; flex-direction:column; gap:8px; }
.hkustc-group-title { margin:0; font-size:14px; font-weight:600; color:var(--dsw-alias-label-primary, #111); }
.hkustc-tablewrap { overflow-x:auto; }
.hkustc-table { width:100%; border-collapse:collapse; font-size:13px; }
.hkustc-table th { text-align:right; font-weight:600; color:var(--dsw-alias-label-tertiary, #888); padding:6px 10px; white-space:nowrap; }
.hkustc-table td { text-align:right; padding:7px 10px; white-space:nowrap; color:var(--dsw-alias-label-secondary, #444); border-top:1px solid var(--dsw-alias-border-l2, rgba(0,0,0,.05)); }
.hkustc-table th:first-child, .hkustc-table td:first-child { text-align:left; }
.hkustc-table tr.is-total td { font-weight:700; color:var(--dsw-alias-label-primary, #111); border-top:1px solid var(--dsw-alias-border-l1, rgba(0,0,0,.12)); }
.hkustc-bar { height:4px; border-radius:2px; margin-top:5px; background:var(--dsw-alias-brand-primary, #2b6cb0); }
.hkustc-divider { border-top:1px solid var(--dsw-alias-border-l2, rgba(0,0,0,.08)); }
.hkustc-actions { display:flex; gap:10px; justify-content:flex-end; flex-wrap:wrap; margin-top:4px; }
`

    function useCredit() {
      const [state, setState] = useState({ status: 'loading' })
      const load = () => {
        fetch(BALANCE_ROUTE, { cache: 'no-store' })
          .then(response => response.json())
          .then(data => setState(data.ok
            ? { status: 'ready', credit: data.credit }
            : { status: 'error', error: data.error }))
          .catch(error => setState({ status: 'error', error: String(error && error.message || error) }))
      }
      useEffect(() => {
        load()
        const timer = setInterval(load, POLL_MS)
        return () => clearInterval(timer)
      }, [])
      return [state, load]
    }

    function useUsage() {
      const [state, setState] = useState({ status: 'loading' })
      const load = () => {
        setState({ status: 'loading' })
        fetch(USAGE_ROUTE, { cache: 'no-store' })
          .then(response => response.json())
          .then(data => setState(data.ok ? { status: 'ready', data } : { status: 'error', error: data.error }))
          .catch(error => setState({ status: 'error', error: String(error && error.message || error) }))
      }
      useEffect(() => { load() }, [])
      return [state, load]
    }

    function hkMoney(value) { return 'HK$ ' + Number(value).toFixed(2) }
    function cnyMoney(value) { return '¥ ' + Number(value).toFixed(2) }
    function int(value) { return Number(value || 0).toLocaleString('en-US') }

    function Modal({ title, onClose, small, fixed, children }) {
      return h('div', { className: 'hkustc-overlay', onClick: onClose },
        h('div', {
          className: 'hkustc-modal' + (small ? ' is-small' : '') + (fixed ? ' is-fixed' : ''),
          onClick: event => { event.stopPropagation() },
        },
          h('div', { className: 'hkustc-header' },
            h('h3', { className: 'hkustc-title' }, title),
            h('button', { type: 'button', className: 'hkustc-close', onClick: onClose, 'aria-label': 'Close' }, '✕'),
          ),
          h('div', { className: 'hkustc-body' }, children),
        ),
      )
    }

    function LoginDialog({ t, state, load, close }) {
      const ready = state.status === 'ready'
      return h(Modal, { title: ready ? t('modalReadyTitle') : t('modalLoginTitle'), onClose: close, small: true },
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 14 } },
          h('p', { className: 'hkustc-desc' }, ready ? t('modalReadyDesc') : t('modalLoginDesc')),
          ready ? h('div', { className: 'hkustc-big' }, hkMoney(state.credit)) : null,
          h('div', { className: 'hkustc-actions' },
            h('button', { type: 'button', className: 'hkustc-btn', onClick: () => { load(); close() } }, t('retry')),
            h('a', { className: 'hkustc-btn is-primary', href: TOP_UP, target: '_blank', rel: 'noopener noreferrer', style: { textDecoration: 'none' } }, ready ? t('goTopUp') : t('goLogin')),
          ),
        ),
      )
    }

    function UsageGroup({ t, title, money, group }) {
      if (!group || !group.rows || group.rows.length === 0) {
        return h('div', { className: 'hkustc-group' },
          h('h4', { className: 'hkustc-group-title' }, title),
          h('p', { className: 'hkustc-muted' }, t('usageEmpty')))
      }
      const maxTokens = Math.max(...group.rows.map(row => row.totalTokens)) || 1
      return h('div', { className: 'hkustc-group' },
        h('h4', { className: 'hkustc-group-title' }, title),
        h('div', { className: 'hkustc-tablewrap' },
          h('table', { className: 'hkustc-table' },
            h('thead', null, h('tr', null,
              h('th', null, t('model')),
              h('th', null, t('requests')),
              h('th', null, t('input')),
              h('th', null, t('output')),
              h('th', null, t('cache')),
              h('th', null, t('tokens')),
              h('th', null, t('estimatedCost')),
            )),
            h('tbody', null,
              group.rows.map(row => h('tr', { key: row.model },
                h('td', null,
                  h('div', null, row.model),
                  h('div', { className: 'hkustc-bar', style: { width: Math.max(2, Math.round(row.totalTokens / maxTokens * 100)) + '%' } }),
                ),
                h('td', null, int(row.requests)),
                h('td', null, int(row.inputTokens)),
                h('td', null, int(row.outputTokens)),
                h('td', null, int(row.cacheReadTokens)),
                h('td', null, int(row.totalTokens)),
                h('td', null, row.cost === null ? '—' : money(row.cost)),
              )),
              h('tr', { className: 'is-total' },
                h('td', null, t('total')),
                h('td', null, int(group.total.requests)),
                h('td', null, int(group.total.inputTokens)),
                h('td', null, int(group.total.outputTokens)),
                h('td', null, ''),
                h('td', null, int(group.total.totalTokens)),
                h('td', null, money(group.total.cost)),
              ),
            ),
          ),
        ),
      )
    }

    function UsageDialog({ t, close }) {
      const [state, reload] = useUsage()
      return h(Modal, { title: t('usageTitle'), onClose: close, fixed: true },
        (() => {
          if (state.status === 'loading') return h('p', { className: 'hkustc-muted' }, t('loading'))
          if (state.status === 'error') {
            return h('div', { className: 'hkustc-row' },
              h('span', { style: { color: 'var(--dsw-alias-state-error-primary, #c53030)', fontSize: 13 } }, t('usageError') + ' ' + state.error),
              h('button', { type: 'button', className: 'hkustc-btn', onClick: reload }, t('retry')))
          }
          const data = state.data
          return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 18 } },
            h(UsageGroup, { t, title: t('schoolTitle'), money: hkMoney, group: data.school }),
            h('div', { className: 'hkustc-divider' }),
            h(UsageGroup, { t, title: t('deepseekTitle'), money: cnyMoney, group: data.deepseek }),
            h('p', { className: 'hkustc-muted' }, t('usageNote')),
          )
        })(),
      )
    }

    function Section({ t }) {
      const [state, load] = useCredit()
      const [loginOpen, setLoginOpen] = useState(false)
      const [usageOpen, setUsageOpen] = useState(false)

      const display = state.status === 'ready'
        ? hkMoney(state.credit)
        : state.status === 'error' ? '—' : '…'

      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560 } },
        h('style', { dangerouslySetInnerHTML: { __html: CSS } }),
        h('p', { className: 'hkustc-desc' }, t('desc')),
        h('button', {
          type: 'button',
          onClick: () => setLoginOpen(true),
          title: t('clickHint'),
          style: { alignSelf: 'flex-start', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', fontSize: 30, fontWeight: 700, lineHeight: 1.15, color: 'inherit' },
        }, display),
        h('div', { className: 'hkustc-row' },
          h('button', { type: 'button', className: 'hkustc-link', onClick: () => setUsageOpen(true) }, t('usage')),
          h('a', { className: 'hkustc-link', href: TOP_UP, target: '_blank', rel: 'noopener noreferrer' }, t('topUp')),
          h('button', { type: 'button', className: 'hkustc-btn', onClick: load, style: { marginLeft: 'auto' } }, t('refresh')),
        ),
        loginOpen ? h(LoginDialog, { t, state, load, close: () => setLoginOpen(false) }) : null,
        usageOpen ? h(UsageDialog, { t, close: () => setUsageOpen(false) }) : null,
      )
    }

    const en = {
      nav: 'HKUST credits',
      desc: 'Credit balance on the HKUST GenAI gateway (HKD). Click the balance to sign in or top up.',
      usage: 'View usage',
      topUp: 'Top up',
      refresh: 'Refresh',
      clickHint: 'Click to sign in / top up',
      modalReadyTitle: 'HKUST balance',
      modalReadyDesc: 'Current credit on the HKUST GenAI gateway.',
      modalLoginTitle: 'Sign in to view balance',
      modalLoginDesc: 'The balance could not be read. Sign in on the HKUST purchase page, then refresh.',
      goLogin: 'Go sign in',
      goTopUp: 'Top up',
      retry: 'Retry',
      close: 'Close',
      usageTitle: 'Usage (last 30 days)',
      schoolTitle: 'HKUST gateway · HKD',
      deepseekTitle: 'DeepSeek account · CNY',
      requests: 'Requests',
      tokens: 'Tokens',
      input: 'Input',
      output: 'Output',
      cache: 'Cache',
      model: 'Model',
      total: 'Total',
      estimatedCost: 'Est. cost',
      usageEmpty: 'No requests recorded in the last 30 days.',
      usageError: 'Could not read usage:',
      usageNote: 'Token counts come from this Harness\'s session logs. HKUST gateway is billed in HKD at upstream list x 8; the DeepSeek account is billed separately in CNY. Costs are estimates.',
    }
    const zh = {
      nav: 'HKUST 额度',
      desc: 'HKUST GenAI 网关的额度余额（港币）。点击余额可登录或充值。',
      usage: '查看用量',
      topUp: '充值',
      refresh: '刷新',
      clickHint: '点击登录 / 充值',
      modalReadyTitle: 'HKUST 余额',
      modalReadyDesc: 'HKUST GenAI 网关当前可用额度。',
      modalLoginTitle: '登录后查看余额',
      modalLoginDesc: '暂时无法读取余额。请前往 HKUST 充值页登录，然后刷新重试。',
      goLogin: '前往登录',
      goTopUp: '去充值',
      retry: '重试',
      close: '关闭',
      usageTitle: '用量（近 30 天）',
      schoolTitle: '学校网关 · 港币 (HKD)',
      deepseekTitle: 'DeepSeek 账号 · 人民币 (CNY)',
      requests: '请求次数',
      tokens: 'Tokens',
      input: '输入',
      output: '输出',
      cache: '缓存',
      model: '模型',
      total: '合计',
      estimatedCost: '估算费用',
      usageEmpty: '近 30 天没有请求记录。',
      usageError: '读取用量失败：',
      usageNote: 'Token 数来自本 Harness 的会话日志。学校网关按港币计费（官方价×8），DeepSeek 账号单独按人民币计费，两者不合并。费用为估算。',
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.locale.register('hkust-credit', { en, zh })
        const t = ctx.locale.bind('hkust-credit')
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'hkust-credit',
          order: -9,
          label: () => t('nav'),
          locale: 'hkust-credit',
          inject: () => ({ t }),
        }, Section))
      },
    }
  },
})
