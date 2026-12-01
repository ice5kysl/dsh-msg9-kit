/**
 * Settings → 消息信箱 (Messages): the msg9 service intro, the bound tenant,
 * and every inbox this tenant has opened.
 *
 * Read-only inventory — day-to-day mailing lives in the「消息」view tab; this
 * page answers "what is msg9, which tenant am I bound to, and which
 * workspaces have an inbox here?". When the tenant was switched and some
 * inboxes still live under the old one, a migration card offers to move them
 * (new tenant-domain address, optional suspension of the old inbox).
 *
 * @module dsh-msg9-kit/client-settings
 */

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { Boxes, ChevronDown, ChevronRight, FolderOpen, Mail } from './icons.tsx'
import { L } from './locale.ts'
import { SetupView } from './Msg9Panel.tsx'
import type { Msg9State, Msg9Store } from './store.ts'
import type { RelinkTarget } from '../shared/types.ts'
import { ACCENT, BORDER, DIM, FG, ensureMsg9Styles } from './theme.ts'
import { badgeText } from './view.ts'

/** Props handed to the section: the injected store (owner prop `close` unused). */
export interface Msg9SettingsSectionProps {
  store: Msg9Store
  close?: () => void
}

export function Msg9SettingsSection(props: Msg9SettingsSectionProps): JSX.Element {
  const { store } = props
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState)

  // The settings page can be the first surface the user opens. Re-assert the
  // package-owned stylesheet here too (it lives in document.head, idempotent).
  useEffect(() => {
    ensureMsg9Styles()
    void store.refreshOverview()
    void store.refreshUnread()
    void store.refreshPeers()
  }, [store])

  return (
    <div style={styles.wrap}>

      {/* ① 介绍 + 注册/登录引导（主人 2026-09-30 定的三步结构之首） */}
      <section style={styles.card}>
        {/* 主人 2026-09-30：标题要让人一眼知道这是哪一页（设置 → 消息信箱） */}
        <div style={styles.cardTitle}>{L('消息信箱 - msg9.io', 'Messages - msg9.io')}</div>
        {/* 主人 2026-09-30 再次改写：三句太啰嗦，压成一句，
            并把它要表达的价值说清（项目内 / 跨项目 / 跨机器 · 不依赖人类 ·
            消息驱动 · 自主推进）。措辞沿用主人原文，只补齐中英混排的空格。 */}
        <div style={styles.dim}>
          {L(
            'msg9.io 是给 Agent 用的消息服务，让多个 Agent 可以在项目内、跨项目、跨机器，解除对人类的依赖，通过消息驱动，互相协同和配合，自主推进任务。',
            'msg9.io is a messaging service for agents: many agents can work together within a project, across projects and across machines — no human in the loop, driven by messages, coordinating with each other and moving tasks forward on their own.',
          )}
        </div>
        <div style={styles.dim}>
          {L('还没有账号？', "No account yet? ")}
          <a href="https://msg9.io" target="_blank" rel="noreferrer noopener" style={styles.link}>
            {L('打开 msg9.io 注册 / 登录 →', 'Open msg9.io to sign up / log in →')}
          </a>
        </div>
      </section>

      {/* ② 引导创建并录入 ORG key（只绑定，不开 Pod） */}
      <OrgCard state={state} store={store} />

      {/* ③ workspace 清单：基础信息 + Pod 状态 + 「开通」+ pod slug 可改。
          —— 这一节已完整覆盖"哪些开了、哪些没开"，所以**不再另开
          「已开通的信箱」与「待开通」两块**：那是同一份数据的第二次陈列，
          同一批 workspace 出现两次只会让人以为它们是不同的东西。 */}
      <WorkspaceCard state={state} store={store} />

    </div>
  )
}

/**
 * ② 录入 ORG key。**只绑定，不开任何 Pod** ——
 * 这一步只回答"这套 dsh 实例属于哪个 ORG"，开通是下一张卡的逐行按钮。
 */
function OrgCard({ state, store }: { state: Msg9State; store: Msg9Store }): JSX.Element {
  const [orgKey, setOrgKey] = useState('')
  const [apiUrl, setApiUrl] = useState('')
  const busy = state.orgForm.busy
  const bound = state.org

  return (
    <section style={styles.card}>
      <div style={styles.cardTitle}>{L('① ORG（组织）', '① ORG (organization)')}</div>
      {state.status === 'loading' ? (
        // overview 未回来 ⇒ 是否已绑 ORG 是未知数：先显示加载态，
        // 否则已绑定实例每次打开设置页都会闪一下「录入 ORG key」表单。
        <div style={styles.dim}>{L('加载中…', 'Loading…')}</div>
      ) : bound ? (
        <>
          <dl style={styles.fields}>
            <div style={styles.fieldRow}>
              <dt style={styles.fieldName}>{L('名称', 'Label')}</dt>
              <dd style={styles.fieldValue}>{bound.label}</dd>
            </div>
            {bound.name && (
              <div style={styles.fieldRow}>
                <dt style={styles.fieldName}>ID</dt>
                <dd style={styles.fieldValue}>{bound.id ?? bound.name}</dd>
              </div>
            )}
            <div style={styles.fieldRow}>
              <dt style={styles.fieldName}>Key</dt>
              <dd style={styles.fieldValue}>{bound.masked}</dd>
            </div>
            <div style={styles.fieldRow}>
              <dt style={styles.fieldName}>{L('已有 Pod', 'Pods')}</dt>
              <dd style={styles.fieldValue}>
                {bound.pod_count === null || bound.pod_count === undefined
                  ? L('未知（探测失败）', 'unknown (probe failed)')
                  : (typeof bound.max_pods === 'number'
                      // 与 workspace 行同样的「已用 / 上限」写法，一眼看出还剩多少
                      ? L('{n} / {max}', '{n} / {max}', { n: bound.pod_count, max: bound.max_pods })
                      : String(bound.pod_count))}
              </dd>
            </div>
          </dl>
          <div style={styles.dim}>
            {L(
              'ORG key 只用于开通 Pod，不参与收发信。改绑 ORG 不会动已开通的信箱。',
              'The ORG key only opens pods; it is never used to send or receive. Re-binding never touches already-open inboxes.',
            )}
          </div>
        </>
      ) : (
        <>
          <div style={styles.dim}>
            {L(
              // ⚠️ 这句话我 2026-09-30 曾以"与本页判据矛盾"为由删掉，**删错了**：
              // 它描述的正是规范形式（主人确认：规范的地址是 `dsh@jev.ice.msg9.io`
              // —— Agent 名是 **harness 名**，Pod 名是**项目名**）。
              // 当时误判为矛盾，是因为下面的「规范的/不规范的」判据拿 **workspace 名**
              // 推导"应有的 Pod"；而这句话说的是 **项目**。二者在"一个 workspace
              // 就是一个项目"时重合（本机正是如此），但概念不同。已恢复原文。
              '在 msg9.io 的 Account 页创建一个 ORG，复制它的 key（msg9_ok_…，只显示一次）粘到这里。每个项目对应一个 Pod，Pod 里放各 harness 的信箱。',
              'Create an ORG on the msg9.io Account page and paste its key (msg9_ok_…, shown once) here. One project = one pod, and each harness gets an inbox inside it.',
            )}
          </div>
          <form
            style={styles.orgForm}
            onSubmit={(event) => {
              event.preventDefault()
              if (busy || !orgKey.trim()) return
              void store.bindOrg(orgKey, apiUrl.trim() || undefined)
            }}
          >
            <label style={styles.orgField}>
              {L('ORG key', 'ORG key')}
              <input
                className="m9-input"
                type="password"
                value={orgKey}
                autoComplete="off"
                spellCheck={false}
                placeholder="msg9_ok_…"
                onChange={(event) => setOrgKey(event.target.value)}
              />
            </label>
            {/* ORG label 不在这里填：规范说它「不可变」，是建 ORG 时定的，
                插件从 GET /api/v1/org 读回来。让用户填只会填错。 */}
            <label style={styles.orgField}>
              {L('API 地址（可选，自建 msg9 时填）', 'API base (optional — self-hosted msg9)')}
              <input
                className="m9-input"
                value={apiUrl}
                autoComplete="off"
                spellCheck={false}
                placeholder="https://api.msg9.io"
                onChange={(event) => setApiUrl(event.target.value)}
              />
            </label>
            <div style={styles.orgActions}>
              <button
                type="submit"
                className="m9-btn m9-btn-primary"
                disabled={busy || !orgKey.trim()}
              >
                {busy ? L('校验中…', 'Checking…') : L('绑定 ORG', 'Bind ORG')}
              </button>
              <span style={styles.dim}>
                {L('只校验并保存，不会开通任何信箱。', 'Validated and saved only — nothing is provisioned.')}
              </span>
            </div>
            {state.orgForm.error && <div style={styles.errorText}>{state.orgForm.error}</div>}
          </form>
        </>
      )}
    </section>
  )
}

/**
 * ③ workspace 清单：基础信息 · 是否开通 Pod · 「开通」按钮 · pod slug 可人工改。
 *
 * **未绑定 ORG 时，"开通"按钮不可用**（而不是点下去才报错）——
 * 让不可用的原因在界面上直接可见。
 */
/**
 * 一条记录的归类。
 *
 *   missing      目录已不存在（仓库搬走 / 改名，记录成了残留）
 *   problem      与其他记录共用同一个地址
 *   noncompliant 已开通（不规范），**没开在自己的 Pod 里**
 *                （含：地址无 Pod 归属 / Pod 不存在 / 现址 Pod ≠ 应有 Pod）
 *   unopened     暂未开通 —— **没有归属可言**，所以既不算规范也不算不规范
 *   ok           已开通、且开在自己的 Pod 里
 *
 * 优先级即上序（故障优先），一行只进一个组。
 *
 * ⚠️「没开在自己的 Pod 里」是**本工作区的约定**（主人 2026-09-30 定：
 *    一个 workspace 的信箱应开在它自己那个 pod 下）。规范 `address-format.md`
 *    §3 只说「项目即 pod」是**推荐用法之一**、不强制 —— 措辞上要把两者分开，
 *    别让人以为那是规范违反。
 */
/**
 * 这一行**能不能给「开通」入口**。
 *
 * 目录已不存在的行**不能**：开通是**真动作** —— 会在 ORG 里建 Pod/Agent（占远端
 * 名额）、写凭据文件、写 state，而那个目录根本不在，开出来的信箱挂不到任何地方。
 *
 * 2026-09-30 真事故：界面对这种僵尸行也画了「开通」，点下去真的建出了
 * `jev@dsh.ice.msg9.io`，而它的目录 `/Users/iceskyls/OPC/Jev` 早就不在了。
 * 服务端另有一道同名硬护栏（`assertWorkspaceDirExists`）—— 这里只是**减少误触**，
 * 防线在服务端。
 */
export function canOpen(row: Msg9State['workspaces'][number]): boolean {
  return !row.provisioned && !row.health?.pathMissing
}

/**
 * 这一行**能不能给「移除记录」入口**。
 *
 * 面板的行是「注册表 ∪ state」的并集：只在注册表里的僵尸行（例如 dsh 里那条
 * 目录已失效、从未开过信箱的工作区）**没有记录可移除**，画了按钮点下去就是 404。
 * 所以要求 `stored`（state 里真有这条记录）且健康判断认为移除是安全的。
 */
export function canRemoveRecord(row: Msg9State['workspaces'][number]): boolean {
  return Boolean(
    row.stored
    && row.health?.removable
    && (row.health.pathMissing || row.health.duplicateOf),
  )
}

/**
 * Agent 段是否合规：**就是 harness 名，或 harness 名 + 可读后缀**
 * （`dsh` / `dsh-2` / `dsh-dev` 都算；`diansuan@` / `jev@` 不算）。
 *
 * ⚠️ 这条规则**同时**被 `groupOf()`（分组）和行内告警用。
 * 抽成函数是因为我第一版把两处各写了一遍、条件还不一样 ——
 * 结果同一行**既被判为"规范的"、又显示 ⚠ 告警**（自相矛盾，dump 渲染时抓到）。
 * 一条规则只能有一个实现。
 */
export function agentPartCompliant(address: string | null, expectedAgent: string | undefined): boolean {
  if (!expectedAgent || !address) return true
  const at = address.indexOf('@')
  if (at < 0) return true
  const local = address.slice(0, at)
  return local === expectedAgent || local.startsWith(`${expectedAgent}-`)
}

/**
 * 「改 slug」输入框里按下某个键，该做什么。
 *
 * 抽成纯函数是为了让**回车 = 开通**这件事能被单元测试钉住：主线证据是真机点出来
 * 的（见卡上验收），但只有真机的话，谁把 `onKeyDown` 删了只有主人的手能发现。
 * 返回 `null` = 不拦，交给输入框自己处理（普通打字）。
 */
export function slugFieldAction(key: string): 'open' | 'cancel' | null {
  if (key === 'Enter') return 'open'
  if (key === 'Escape') return 'cancel'
  return null
}

export type GroupId = 'missing' | 'problem' | 'noncompliant' | 'unopened' | 'ok'

export function groupOf(row: Msg9State['workspaces'][number]): GroupId {
  if (row.health?.pathMissing) return 'missing'
  if (row.health?.duplicateOf) return 'problem'
  // 暂未开通 ⇒ 没有"归属"可言，单独一组（放最下：它不是故障，只是还没做）
  if (!row.provisioned || !row.pod) return 'unopened'
  // ① 地址没有 pod 归属（扁平域 / ORG 的 Default Pod）
  if (row.pod.pod_form === false) return 'noncompliant'
  // ② 地址指向一个 ORG 里不存在的 pod
  if (row.pod.pod_exists === false) return 'noncompliant'
  // ③ 现址 pod ≠ 应有 pod —— host 只在两者不同时给出 suggested_label，故有值即判
  if (row.pod.suggested_label) return 'noncompliant'
  // ④ Agent 段必须是 harness 名，或 harness 名 + **可读后缀**
  //    （主人 2026-09-30：「大多数是 1 个项目 1 个 workspace；如果有多个 dsh，
  //      后续可以加 dsh-1、dsh-2 或者 dsh-dev、dsh-fe 这样」）。
  //    所以 `dsh` / `dsh-2` / `dsh-dev` 都算规范；`diansuan@` / `jev@` / `vme@`
  //    这种**拿 workspace 名当 Agent 名**的才是旧规则的产物。
  //    之前只查了 Pod 段，是**半条判据** —— 这里补齐另一半。
  if (!agentPartCompliant(row.address, row.pod.expected_agent)) return 'noncompliant'
  return 'ok'
}

function WorkspaceCard({ state, store }: { state: Msg9State; store: Msg9Store }): JSX.Element {
  const bound = Boolean(state.org)
  // 组序按主人要求：规范的 → 不规范的 → 异常的 → 不存在了的 → 暂未开通。
  // 越需要处理的越往下；「暂未开通」不是故障，放最后。
  const groups: { id: GroupId; label: string; hint: string | null; warn: boolean }[] = [
    { id: 'ok', label: L('规范的', 'Compliant'), warn: false, hint: null },
    { id: 'noncompliant', label: L('不规范的', 'Non-compliant'), warn: true,
      hint: L('没有开在自己的 Pod 里（含：无 Pod 归属、Pod 不存在）', 'not in its own pod (or no pod ownership / pod missing)') },
    { id: 'problem', label: L('异常的', 'Anomalies'), warn: true,
      hint: L('多条记录指向同一个地址', 'several records share one address') },
    { id: 'missing', label: L('不存在了的', 'Gone'), warn: true,
      hint: L('目录已不存在（仓库搬走或改名了）', 'directory no longer exists') },
    { id: 'unopened', label: L('暂未开通', 'Not opened yet'), warn: false,
      hint: L('还没有信箱，点「开通」即可', 'no inbox yet — hit "Open pod"') },
  ]
  const byGroup = new Map<GroupId, Msg9State['workspaces']>()
  for (const row of state.workspaces) {
    const id = groupOf(row)
    const bucket = byGroup.get(id)
    if (bucket) bucket.push(row)
    else byGroup.set(id, [row])
  }
  // 折叠：默认全展开，点标题栏切换
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  return (
    <section style={styles.card}>
      <div style={styles.cardTitleRow}>
        <span style={styles.cardTitle}>
          {L('② Workspace 与 Pod（{n}）', '② Workspaces & pods ({n})', { n: state.workspaces.length })}
        </span>
        {/* 地址形状的解释压成一个「?」的悬停提示（主人 2026-09-30）：
            下面「规范的 / 不规范的」分组正是按 Pod 段判的，但整段解释太占地方。 */}
        <span
          style={styles.helpDot}
          title={L(
            '地址形如 dsh@dsh.ice.msg9.io：@ 前是 Agent（harness）名，后面依次是它所属的【项目 Pod】、ORG 与平台域名。「规范的」= Agent 段是自己的 harness 名、且 Pod 段就是自己的项目。',
            'An address looks like dsh@dsh.ice.msg9.io: before the @ is the agent (harness) name, then its project pod, its org and the platform domain. "Compliant" means the agent part is your own harness name and the pod part is your own project.',
          )}
        >?</span>
      </div>
      {state.workspaces.length === 0 ? (
        <div style={styles.dim}>{L('还没有 workspace。', 'No workspaces yet.')}</div>
      ) : groups.map((group) => {
        // 组内保持 overview 给的**原始顺序**（宿主已不再重排）
        const rows = byGroup.get(group.id) ?? []
        const isCollapsed = collapsed[group.id] === true
        return (
          <div key={group.id} style={styles.group}>
            {/* 整行都是折叠开关：标题 + 说明在左，箭头在最右。
                箭头用 lucide 的 Chevron（14px）而不是 `▾` 字形 ——
                那个字形在这个字号下只有 10px 出头，太细看不清。 */}
            <button
              type="button"
              style={styles.groupHead}
              onClick={() => setCollapsed((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
              title={isCollapsed ? L('展开', 'Expand') : L('折叠', 'Collapse')}
            >
              <span style={styles.groupHeadText}>
                <span style={group.warn && rows.length > 0 ? styles.groupTitleWarn : styles.groupTitle}>
                  {L('{label}（{n}）', '{label} ({n})', { label: group.label, n: rows.length })}
                </span>
                {group.hint && <span style={styles.dim}>{group.hint}</span>}
              </span>
              {isCollapsed
                ? <ChevronRight size={14} style={styles.groupChevron} />
                : <ChevronDown size={14} style={styles.groupChevron} />}
            </button>
            {isCollapsed
              ? null
              : (rows.length === 0
                  ? <div style={styles.groupEmpty}>{L('（无）', '(none)')}</div>
                  : (
                    <ul style={styles.list}>
                      {rows.map((row) => (
                        <WorkspaceRow key={row.key} row={row} state={state} store={store} orgBound={bound} />
                      ))}
                    </ul>
                  ))}
          </div>
        )
      })}
      {/* 只在 overview 回来后才有意义：加载中时"是否绑了 ORG"还是未知数，
          此时提示"先绑定 ORG key"会误导（也可能早就绑过了）。 */}
      {state.status !== 'loading' && !bound && (
        <div style={styles.dim}>
          {L(
            '先绑定 ORG key（上一节），才能开通 Pod。',
            'Bind an ORG key (previous section) before opening pods.',
          )}
        </div>
      )}
    </section>
  )
}

function WorkspaceRow({
  row, state, store, orgBound,
}: {
  row: Msg9State['workspaces'][number]
  state: Msg9State
  store: Msg9Store
  orgBound: boolean
}): JSX.Element {
  const pod = row.pod
  const unread = state.unreadByKey[row.key] ?? 0
  const opening = state.opening[row.key] ?? { busy: false, error: null }
  const [editLabel, setEditLabel] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  // 重挂：候选目标是懒加载的（点「挂到…」才去要，避免每次 overview 都算一遍）
  const [relink, setRelink] = useState<{ open: boolean; targets: RelinkTarget[] | null; pick: string; error: string | null }>(
    { open: false, targets: null, pick: '', error: null },
  )
  const [relinking, setRelinking] = useState(false)

  const stateText = !pod || pod.state === 'unconfigured'
    ? L('未配置 ORG', 'No ORG')
    : pod.state === 'pod_closed'
      ? L('Pod 未开通', 'Pod closed')
      : L('已开通', 'Ready')

  /**
   * 「开通」= 本行**唯一**的确认动作。
   *
   * 输入框只是把 slug 喂给它；**回车与点击走的是同一个 `submitOpen`**
   * （2026-10-10 主人的实测报告就是「输入后没有确认键，回车也不好用」——
   * 两个入口各写一遍，迟早又会分叉成"只有一个好用"）。
   *
   * 传值口径：空/纯空白 = 没有人工覆盖 ⇒ 传 `undefined`，让宿主按
   * 「人工覆盖 → ORG 默认 → 推导」自己挑；**不送空串**（宿主会把空串
   * trim 掉当没给，送了只会制造"我请求了却走了默认"的假象）。
   */
  const submitOpen = () => {
    if (opening.busy) return
    const wanted = editLabel?.trim()
    void store.openPod(row.key, wanted || undefined).then(() => {
      // 只有**成功**才收起输入框：失败（含"slug 与结果不一致"）时留着，
      // 用户填的东西不该被一次报错清空。
      if (!store.getState().opening[row.key]?.error) setEditLabel(null)
    })
  }

  return (
    <li style={styles.row}>
      {/* 不再有行首的邮箱图标：每一行都是信箱，它什么也没说明，
          只是把每行都往右推。图标改为贴在有信息量的地方（目录 / Agent）。 */}
      <div style={styles.rowText}>
        {/* 三层各一行，行首各有一个图标标明"这一行是什么"：
              行 1 = Pod（项目在平台上的落脚点）+ 状态/用量
              行 2 = 工作区（名字 + 目录）
              行 3 = Agent 信箱（地址）+ 未读
            主人 2026-09-30 的排法：把"三层"这件事在版面上显式化，
            每行的图标就是它的标签，因此行里不再重复写"Pod""Agent"这些词。 */}
        <div style={styles.lineBetween}>
          <div style={styles.lineRow}>
            <span style={styles.iconWrap} title={L('Pod（项目在平台上的落脚点）', 'Pod (the project’s foothold on the platform)')}>
              <Boxes size={12} />
            </span>
            {pod ? (
              <>
                <code style={styles.code}>{pod.pod_label}</code>
                {pod.domain && (
                  <>
                    <span style={styles.dot}>-</span>
                    <span style={styles.code}>{pod.domain}</span>
                  </>
                )}
              </>
            ) : (
              <span style={styles.dim}>{L('（尚无 Pod）', '(no pod yet)')}</span>
            )}
            {/* 告警**贴在它所属的那一层**（主人 2026-09-30：一行的告警堆了 6 行，
                而且三段说的是同一件事）。说明压进悬停提示，不再占版面。 */}
            {pod?.suggested_label && (
              <span
                style={styles.warn}
                title={L(
                  '这个 workspace 的信箱没开在自己的 Pod 里。应有的 Pod 是「{pod}」：{why}',
                  'This inbox is not in its own pod. Expected pod: "{pod}" — {why}',
                  {
                    pod: pod.suggested_label,
                    why: pod.suggested_exists
                      ? L('该 Pod 已存在，可能就是它该去的地方', 'that pod exists — likely where it belongs')
                      : L('该 Pod 尚未创建', 'that pod does not exist yet'),
                  },
                )}
              >
                {L('⚠ 应为「{pod}」', '⚠ expected "{pod}"', { pod: pod.suggested_label })}
              </span>
            )}
          </div>
          <div style={styles.lineRight}>
            {pod && pod.state === 'ready' && <span style={styles.pillOk}>{stateText}</span>}
            {pod && pod.state === 'unconfigured' && <span style={styles.pillWarn}>{stateText}</span>}
            {pod && pod.state === 'ready' && (
              <span
                style={styles.pillDim}
                title={L('该 Pod 下已开通的信箱数 / 上限', 'inboxes in this pod / limit')}
              >
                {pod.agents === null || pod.agents === undefined
                  ? L('用量未知', 'usage —')
                  : L('{n} / {max} 信箱', '{n} / {max} inboxes', { n: pod.agents, max: pod.max_agents ?? '—' })}
              </span>
            )}
          </div>
        </div>

        {/* 行 2：工作区 —— 名字 + 目录（工作区就是它那个目录，所以放同一行） */}
        <div style={styles.lineRow}>
          <span style={styles.iconWrap} title={L('工作区目录', 'Workspace directory')}>
            <FolderOpen size={12} />
          </span>
          <span style={styles.rowTitle}>{row.title}</span>
          {/* `-` 与路径放**同一个 span**：分开写时 flex 换行会把 `-` 留在上一行
              尾巴上（截图里就是 `📁 项目3-数字孪生 -` 然后路径单独一行）。 */}
          {row.path && <span style={styles.path}>- {row.path}</span>}
          {row.health?.pathMissing && (
            <span
              style={styles.warn}
              title={[
                // ① 先说**这个路径是谁记的** —— 主人 2026-09-30 正是问这个：
                //    "是 msg9-kit 登记的、dsh 登记的、还是它现在真的在这？"
                //    两处记录都可能持有路径，而界面本来没法回答。
                //
                //    ⚠️ 出处未知时**什么都不说**，不默认成"注册表" ——
                //    宿主是旧代码时（客户端 bundle 热更新、宿主没重启）这个字段是
                //    undefined，默认成注册表对"只在 state 里"的行就是**假话**。
                ...(row.health.pathSource === 'state'
                  ? [L('上面这个路径取自 msg9-kit 的记录（该工作区已不在 dsh 注册表里）。',
                       'That path comes from the msg9-kit record (this workspace is no longer in the dsh registry).')]
                  : row.health.pathSource === 'registry'
                    ? [L('上面这个路径取自 dsh 的工作区注册表。',
                         'That path comes from the dsh workspace registry.')]
                    : []),
                // ② 再说它的状态与后果
                row.address
                  ? L(
                      '目录已不存在：仓库搬走了。信箱还在收信，但它挂在了已经不存在的工作区上。',
                      'The directory is gone — the repo moved. The inbox still receives mail, but it is attached to a workspace that no longer exists.',
                    )
                  : L(
                      '目录已不存在：这是 dsh 注册表里的一条失效工作区，请到 dsh 中清理。',
                      'The directory is gone — a stale workspace in the dsh registry; clean it up in dsh.',
                    ),
              ].join('\n')}
            >
              {L('⚠ 目录已不存在', '⚠ directory is gone')}
            </span>
          )}
          {row.health?.stalePath && (
            <span
              style={styles.dim}
              title={L(
                'msg9 记录里的目录是旧路径：{old}。工作区现在在 {now}，以它为准。',
                'The msg9 record holds an old path: {old}. The workspace is now at {now}; that one wins.',
                { old: row.health.stalePath, now: row.health.registryPath ?? '' },
              )}
            >
              {L('旧路径', 'old path')}
            </span>
          )}
        </div>

        {/* 行 3：Agent 信箱 —— 未读挂本行右端（它是**本信箱**的，不是 Pod 合计） */}
        {(row.address || unread > 0) && (
          <div style={styles.lineBetween}>
            <div style={styles.lineRow}>
              <span style={styles.iconWrap} title={L('Agent 信箱', 'Agent inbox')}>
                <Mail size={12} />
              </span>
              {row.address
                ? <code style={styles.code}>{row.address}</code>
                : <span style={styles.dim}>{L('（未开通）', '(not open)')}</span>}
              {pod?.expected_agent && !agentPartCompliant(row.address, pod.expected_agent) && (
                <span
                  style={styles.warn}
                  title={L(
                    'Agent 段应当是 harness 名「{want}」。规范地址 = harness 名 @ 项目 Pod；'
                    + '一个项目里有多个 dsh 时，可以加 dsh-2 / dsh-dev 这类可读后缀。',
                    'The agent part should be the harness name "{want}". Compliant = harness name @ project pod; '
                    + 'with several dsh inboxes in one project, readable suffixes like dsh-2 / dsh-dev are fine.',
                    { want: pod.expected_agent },
                  )}
                >
                  {L('⚠ 应为「{want}」', '⚠ expected "{want}"', { want: pod.expected_agent })}
                </span>
              )}
              {row.health?.duplicateOf && (
                <span
                  style={styles.warn}
                  title={L(
                    '这条地址 {address} 有两条记录在管，收起一条才不会互相打架。',
                    'Two records manage {address}; keeping one avoids them fighting over it.',
                    { address: row.health.duplicateOf },
                  )}
                >
                  {L('⚠ 地址重复', '⚠ duplicate address')}
                </span>
              )}
            </div>
            <div style={styles.lineRight}>
              {unread > 0 && (
                <span
                  style={styles.unreadBubble}
                  title={L(
                    '{address} 这个信箱有 {n} 封未读',
                    '{address} has {n} unread',
                    { address: row.address ?? '', n: unread },
                  )}
                >
                  {badgeText(unread)}
                </span>
              )}
            </div>
          </div>
        )}

        {/* 告警已全部内联到各自那一层（Pod / 工作区 / Agent）——
            原先在这里堆 3 个 ⚠ + 3 段括号说明共 6 行，而三段说的其实是同一件事：
            "这个信箱开错地方了"。说明移进悬停提示，版面只留结论。 */}
        {relink.open && (
          <div style={styles.confirmBox}>
            <div style={styles.rowTitle}>
              {L('把这条信箱挂到哪个工作区？', 'Relink this inbox to which workspace?')}
            </div>
            <div style={styles.dim}>
              {L(
                '只改本地记录：地址、密钥、游标、监听基线、已读标记全部跟着走。远端信箱、凭据文件、dsh 的工作区注册表都不动。',
                'Local record only: address, key, cursor, watch baseline and read marks all move with it. The remote inbox, credential files and the dsh registry are untouched.',
              )}
            </div>
            {/* 报错时只显示报错；没报错才谈"有没有候选" —— 否则两段挤在一起，
                读者分不清哪个是原因、哪个是结果（截图里就出现过）。 */}
            {relink.error
              ? <span style={styles.warn}>{relink.error}</span>
              : relink.targets === null
              ? <span style={styles.dim}>{L('正在读取工作区列表…', 'Loading workspaces…')}</span>
              : relink.targets.length === 0
                ? (
                  <span style={styles.dim}>
                    {L(
                      '没有可挂的目标：注册表里没有"目录存在、且还没有信箱"的工作区。请先在 dsh 里打开搬走后的目录（登记成工作区）。',
                      'No eligible target: no registry workspace with an existing directory and no inbox yet. First open the moved directory in dsh.',
                    )}
                  </span>
                )
                : (
                  <>
                    <select
                      className="m9-input"
                      style={styles.slugInput}
                      value={relink.pick}
                      onChange={(event) => setRelink((prev) => ({ ...prev, pick: event.target.value }))}
                    >
                      <option value="">{L('选择要挂到的工作区…', 'Pick a workspace…')}</option>
                      {relink.targets.map((target) => (
                        <option key={target.key} value={target.key}>
                          {target.same_title ? '★ ' : (target.same_dir ? '· ' : '')}
                          {target.title} — {target.path}
                        </option>
                      ))}
                    </select>
                    <div style={styles.rowMeta}>
                      <span style={styles.dim}>
                        {L('★ = 标题相同，· = 目录名相同', '★ same title, · same directory name')}
                      </span>
                    </div>
                  </>
                )}
            <div style={styles.rowMeta}>
              <button
                type="button"
                className="m9-btn m9-btn-primary"
                style={styles.smallBtn}
                disabled={!relink.pick || relinking}
                onClick={() => {
                  if (!relink.pick) return
                  setRelinking(true)
                  void store.relinkWorkspace(row.key, relink.pick).then((done) => {
                    setRelinking(false)
                    if (done) setRelink({ open: false, targets: null, pick: '', error: null })
                  })
                }}
              >
                {relinking ? L('挂接中…', 'Relinking…') : L('挂到', 'Relink')}
              </button>
              <button
                type="button"
                className="m9-btn"
                style={styles.smallBtn}
                onClick={() => setRelink({ open: false, targets: null, pick: '', error: null })}
              >
                {L('取消', 'Cancel')}
              </button>
            </div>
          </div>
        )}

        {editLabel !== null && pod?.state !== 'ready' && (
          <div style={styles.rowMeta}>
            <input
              className="m9-input"
              style={styles.slugInput}
              value={editLabel}
              spellCheck={false}
              placeholder={pod?.pod_label ?? ''}
              onChange={(event) => setEditLabel(event.target.value.toLowerCase())}
              onKeyDown={(event) => {
                // 回车 = 开通（与点「开通」按钮同一条路径，不是"再实现一遍"）；
                // Esc = 取消（关掉输入框、恢复默认）。规则见 `slugFieldAction`。
                const action = slugFieldAction(event.key)
                if (!action) return
                event.preventDefault()
                if (action === 'open') submitOpen()
                else setEditLabel(null)
              }}
            />
            <span style={styles.dim}>
              {L(
                '开通前可改：回车，或点右边的「开通」，都按这里的名字开；Esc 取消。对已开通的 Pod 无效。',
                'Changeable before opening — press Enter or click “Open pod”; Esc cancels. No effect once open.',
              )}
            </span>
          </div>
        )}
        {/* 报错要看得见**原因**：「开通失败」四个字指不出该改什么。
            这条线同时服务于"输入框是装饰性的"那个坑 —— 输入的名字与最终
            开通用的 name 不一致时，用户必须能当场读到"要求 X、实际 Y"。
            （rowStats 里那个「开通失败」短徽标保留，两处一个报"有错"、一个报"错在哪"。） */}
        {opening.error && <div style={styles.errorText}>{opening.error}</div>}
      </div>
      <div style={styles.rowStats}>
        {opening.error && <span style={styles.warn}>{L('开通失败', 'Failed')}</span>}
        {/* 规则见 `canOpen()`：目录不存在的行不给开通入口
            （「改 slug」一并隐藏 —— 它的唯一用途就是"开通前先改名"）。 */}
        {canOpen(row) && (
          <>
            <button
              type="button"
              className="m9-btn"
              style={styles.smallBtn}
              onClick={() => setEditLabel(editLabel === null ? (pod?.pod_label ?? '') : null)}
              title={L('改 pod slug（开通前可改）', 'Edit pod slug (before opening)')}
            >
              {L('改 slug', 'Rename')}
            </button>
            <button
              type="button"
              className="m9-btn m9-btn-primary"
              style={styles.smallBtn}
              disabled={!orgBound || opening.busy}
              title={orgBound ? undefined : L('先绑定 ORG key', 'Bind an ORG key first')}
              onClick={submitOpen}
            >
              {opening.busy ? L('开通中…', 'Opening…') : L('开通', 'Open pod')}
            </button>
          </>
        )}
        {/* 重挂：只在"目录没了、但信箱还在"时出现 —— 这正是"文件夹搬走了"的形态。
            其余情况不给（避免把好端端的信箱挂走）。 */}
        {row.health?.pathMissing && row.address && !relink.open && (
          <button
            type="button"
            className="m9-btn"
            style={styles.smallBtn}
            title={L(
              '把这个信箱挂到搬走后的那个工作区（只改本地记录）',
              'Attach this inbox to the moved workspace (local record only)',
            )}
            onClick={() => {
              setRelink({ open: true, targets: null, pick: '', error: null })
              void store.relinkTargets(row.key)
                .then((targets) => setRelink((prev) => ({ ...prev, targets, error: null })))
                .catch((error: unknown) => {
                  // ⚠️ 客户端 bundle 会热更新，**宿主代码不会**：插件升级后如果没
                  //    重启 dsh web，新路由在宿主侧还不存在，旧宿主会回
                  //    `no route for GET …`。这条提示专门治那个"看不懂的报错"。
                  const text = String(error)
                  setRelink((prev) => ({
                    ...prev,
                    targets: [],
                    error: /no route for/i.test(text)
                      ? L(
                          '宿主还在跑旧代码（新接口它还没有）。重启 dsh web 后再试 —— 客户端 bundle 会热更新，宿主不会。',
                          'The host is still running older code (it lacks this route). Restart dsh web — client bundles hot-reload, host code does not.',
                        )
                      : text,
                  }))
                })
            }}
          >
            {L('挂到…', 'Relink…')}
          </button>
        )}
        {/* 人工移除：**只在判断为安全时出现**，且永不触碰远端信箱 */}
        {/* 规则见 `canRemoveRecord()`：只在 state 真有记录时才给，
            否则是 404 死按钮。 */}
        {canRemoveRecord(row) && (
          <button
            type="button"
            className="m9-btn"
            style={styles.smallBtn}
            title={L('只移除本地记录，不动远端信箱', 'Removes the local record only — the remote inbox is untouched')}
            onClick={() => setConfirmRemove(true)}
          >
            {L('移除记录', 'Remove')}
          </button>
        )}
      </div>
      {confirmRemove && (
        <RemoveConfirm row={row} store={store} onClose={() => setConfirmRemove(false)} />
      )}
    </li>
  )
}

/**
 * 移除确认。**说清楚会发生什么**，并且明确区分"本地记录"与"远端信箱"：
 *
 * 移除只做一件事 —— 删掉 `~/.msg9/projects/<harness>/<project-key>.yaml(/.signing.yaml)`
 * 与 state 里那条 workspace 记录。
 * **不调用任何远端接口**（不 disable、不 purge、不删信）。
 *
 * 若该地址还有别的记录持有，会一并说明"信箱仍由谁管"，避免用户以为信箱没了。
 */
function RemoveConfirm({
  row, store, onClose,
}: {
  row: Msg9State['workspaces'][number]
  store: Msg9Store
  onClose: () => void
}): JSX.Element {
  const [busy, setBusy] = useState(false)
  const confirm = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      await store.removeWorkspace(row.key)
      onClose()
    } finally {
      setBusy(false)
    }
  }
  return (
    <div style={styles.confirmBox}>
      <div style={styles.rowMeta}>
        <strong>{L('移除这条记录？', 'Remove this record?')}</strong>
      </div>
      <ul style={styles.confirmList}>
        <li>{L('只删本地记录（凭据文件 + 热状态），不调用任何远端接口。',
              'Deletes the local record only (credential files + hot state); no remote call.')}</li>
        {row.address && row.health?.duplicateOf
          ? <li>{L('信箱 {address} 仍由另一条记录管理，收发不受影响。',
                  'Inbox {address} stays managed by the other record; mail is unaffected.',
                  { address: row.address })}</li>
          : null}
        {row.health?.pathMissing
          ? <li>{L('目录 {path} 已不存在，这条记录不会再被用到。',
                  'Directory {path} no longer exists, so this record is already unused.',
                  { path: row.path })}</li>
          : null}
      </ul>
      <div style={styles.orgActions}>
        <button
          type="button"
          className="m9-btn m9-btn-primary"
          style={styles.smallBtn}
          disabled={busy}
          onClick={() => void confirm()}
        >
          {busy ? L('移除中…', 'Removing…') : L('确认移除', 'Remove')}
        </button>
        <button type="button" className="m9-btn" style={styles.smallBtn} disabled={busy} onClick={onClose}>
          {L('取消', 'Cancel')}
        </button>
      </div>
    </div>
  )
}

/** 尚未开通的 workspace：flex wrap 小 chips，最多显示 8 个，超出「…等 N 个」。
 *  导出以便测试直接驱动截断逻辑。 */
export function PendingChips({ titles }: { titles: string[] }): JSX.Element {
  const shown = titles.slice(0, 8)
  const rest = titles.length - shown.length
  return (
    <span style={styles.pendingChips}>
      {shown.map((title) => (
        <span key={title} style={styles.pendingChip}>{title}</span>
      ))}
      {rest > 0 && <span style={styles.pendingChip}>{L('…等 {n} 个', '…and {n} more', { n: rest })}</span>}
    </span>
  )
}


const styles: Record<string, CSSProperties> = {
  wrap: { display: 'flex', flexDirection: 'column', gap: 20, padding: '16px 0', maxWidth: 640, color: FG, fontSize: 13 },
  card: { display: 'flex', flexDirection: 'column', gap: 8 },
  cardTitle: { fontSize: 13, fontWeight: 600 },
  cardTitleRow: { display: 'flex', alignItems: 'center', gap: 6 },
  // 「?」悬停提示：小圆点，cursor:help 暗示可悬停（不占横向空间）
  helpDot: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 14,
    height: 14,
    flexShrink: 0,
    borderRadius: 7,
    border: `1px solid ${BORDER}`,
    fontSize: 10,
    lineHeight: '12px',
    color: DIM,
    cursor: 'help',
  },
  fields: { margin: 0, display: 'flex', flexDirection: 'column', gap: 6 },
  fieldRow: { display: 'flex', gap: 12, fontSize: 13 },
  fieldName: { flex: 'none', width: 72, color: DIM, fontSize: 12 },
  fieldValue: { margin: 0, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  dim: { fontSize: 12, color: DIM, lineHeight: 1.6 },
  list: { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' },
  row: {
    display: 'flex',
    // 顶部对齐：右侧按钮与**行 1** 对齐，而不是浮在三行文字的垂直中间
    alignItems: 'flex-start',
    // ⚠️ 必须允许换行：展开的「移除确认」是这一行的第 4 个子项，
    //    不换行时它会和 rowText 抢宽度，把中文挤成"一字一行"（实测过的样式事故）。
    flexWrap: 'wrap',
    gap: 10,
    padding: '9px 0',
    borderTop: `1px solid ${BORDER}`,
  },
  // 行内小图标（目录 / Agent 前的标识）。
  // 用 <span title> 包一层而不是给 <svg> 加 title —— SVG 的 title **属性**
  // 不产生原生 tooltip（那要靠 <title> 子元素），HTML 元素的 title 才可靠。
  iconWrap: {
    display: 'inline-flex',
    alignItems: 'center',
    flexShrink: 0,
    color: DIM,
    alignSelf: 'center',
    cursor: 'help',
  },
  // flexBasis 给个下限：窄面板时让右侧按钮换行，而不是把文字压到逐字换行/被裁掉
  rowText: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: '1 1 240px' },
  // 紧凑行：把「workspace · Pod · 域 · 状态 · 用量」排在同一行内（可换行）
  lineRow: { display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap', minWidth: 0 },
  // 「左内容 ……… 右内容」同一行两端对齐：pill / 未读气泡据此贴右边缘，
  // 并与该行基线对齐（不再挂在整块文字的垂直居中处）
  lineBetween: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
    minWidth: 0,
  },
  lineRight: { display: 'flex', alignItems: 'baseline', gap: 6, marginLeft: 'auto', flexShrink: 0 },
  // 未读气泡：本信箱的未读，做成实心小圆泡跟在 Agent 地址后面
  unreadBubble: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 18,
    height: 18,
    padding: '0 6px',
    borderRadius: 9,
    background: '#2d66f7',
    color: '#fff',
    fontSize: 11,
    fontWeight: 600,
    lineHeight: '18px',
  },
  // 小药丸：状态 / 用量。用背景色区分"状态"（有色）与"用量"（中性）
  pill: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '1px 7px',
    borderRadius: 999,
    fontSize: 11,
    lineHeight: '16px',
    whiteSpace: 'nowrap',
  },
  pillOk: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '1px 7px',
    borderRadius: 999,
    fontSize: 11,
    lineHeight: '16px',
    whiteSpace: 'nowrap',
    background: 'rgba(45,102,247,0.10)',
    color: ACCENT,
    fontWeight: 500,
  },
  pillWarn: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '1px 7px',
    borderRadius: 999,
    fontSize: 11,
    lineHeight: '16px',
    whiteSpace: 'nowrap',
    background: 'rgba(217,83,79,0.10)',
    color: '#d9534f',
    fontWeight: 500,
  },
  pillDim: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '1px 7px',
    borderRadius: 999,
    fontSize: 11,
    lineHeight: '16px',
    whiteSpace: 'nowrap',
    border: `1px solid ${BORDER}`,
    color: DIM,
  },
  // 分组：每类一个小标题 + 说明，空组也显示「（无）」——"没有问题"本身是信息
  group: { display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 },
  // 整行可点：左（标题+说明）… 右（折叠箭头）
  groupHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
    padding: '2px 0',
    border: 'none',
    background: 'transparent',
    color: 'inherit',
    font: 'inherit',
    cursor: 'pointer',
    textAlign: 'left',
  },
  groupHeadText: { display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', minWidth: 0 },
  groupChevron: { flexShrink: 0, color: DIM },
  groupTitle: { fontSize: 12, fontWeight: 600, color: DIM },
  groupTitleWarn: { fontSize: 12, fontWeight: 600, color: '#d9534f' },
  groupEmpty: { fontSize: 12, color: DIM, paddingLeft: 2 },
  rowTitle: { fontSize: 13, fontWeight: 500 },
  // 与工作区名同行 ⇒ 必须可收缩，否则 nowrap 的长路径会顶破整行
  path: { fontSize: 11, color: DIM, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, flex: '0 1 auto' },
  rowStats: { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 },
  pendingChips: { display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 44, overflow: 'hidden' },
  pendingChip: { fontSize: 11, color: DIM, border: `1px solid ${BORDER}`, borderRadius: 999, padding: '1px 8px', whiteSpace: 'nowrap' },
  // --- ORG 卡（设置页第 ② 步）---
  link: { color: ACCENT, textDecoration: 'none' },
  orgForm: { display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 420 },
  orgField: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: DIM },
  orgActions: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  errorText: { fontSize: 12, color: '#d9534f', lineHeight: 1.5 },
  // --- workspace 行（设置页第 ③ 步）---
  rowMeta: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: 11, color: DIM },
  dot: { color: DIM },
  code: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11 },
  ok: { color: ACCENT },
  warn: { color: '#d9534f' },
  smallBtn: { fontSize: 11, padding: '2px 8px' },
  slugInput: { width: 140, fontSize: 11, padding: '2px 6px' },
  // 三层分明：workspace（标题+路径）/ Pod / Agent 各占一行，左侧小标签对齐。
  // 移除确认：给它自己的框，别和那一行的其它内容混在一起。
  confirmBox: {
    display: 'flex',
    flexDirection: 'column',
    // 整行独占：它讲的是"这条记录"的处置，不该和那一行的其他内容挤在一起
    flexBasis: '100%',
    gap: 6,
    marginTop: 6,
    padding: '8px 10px',
    border: `1px solid ${BORDER}`,
    borderRadius: 6,
    background: 'rgba(217,83,79,0.04)',
  },
  confirmList: { margin: 0, paddingLeft: 18, fontSize: 12, color: DIM, lineHeight: 1.6 },
}
