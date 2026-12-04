import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Bot, Loader2, Trash2, User as UserIcon, Users } from 'lucide-react'
import { api } from '@/lib/api'
import { usePaginatedList } from '@/lib/usePaginatedList'
import { useOS } from '@/lib/osContext'
import { formatDateTime } from '@/lib/format'
import { formatNumber } from '@/lib/format'
import { useApi } from '@/lib/useApi'
import { runsToMessages } from '@/lib/runs'
import { modelLabel } from '@/lib/utils'
import type { Session } from '@/lib/types'
import { PageHeader, DataTable, Pager, Drawer, PrimitiveTag } from '@/components/data'
import { DbTableHeader, ExportMenu } from '@/components/shared'
import { exportCsv, exportJson } from '@/lib/export'
import { Markdown } from '@/components/Markdown'
import { MediaView } from '@/components/Media'
import { cn } from '@/lib/utils'
import { Spinner } from '@/components/ui'

interface Metrics {
  input_tokens?: number
  output_tokens?: number
  total_tokens?: number
  reasoning_tokens?: number
  cache_read_tokens?: number
  cache_write_tokens?: number
  cost?: number
  details?: { model?: { id?: string; provider?: string; input_tokens?: number; output_tokens?: number; total_tokens?: number }[] }
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="label mb-1">{label}</div>
      <div className="text-[15px] text-fg">{value}</div>
    </div>
  )
}

function RunsTab({ session }: { session: Session }) {
  const { t } = useTranslation()
  const isTeam = !!session.team_id
  const { data, loading, error } = useApi<unknown>(
    (s) => api.sessionRuns(session.session_id, s),
    [session.session_id]
  )
  const messages = data ? runsToMessages(data) : []
  if (loading) return <Spinner className="h-4 w-4 text-faint" />
  if (error) return <p className="text-sm text-red-300">{error}</p>
  if (messages.length === 0)
    return <p className="text-sm text-faint">{t('sessions.noMessages')}</p>

  const AssistantIcon = isTeam ? Users : Bot
  return (
    <div className="space-y-6">
      {messages.map((m, i) => (
        <div key={i}>
          <div className="mb-1.5 flex items-center gap-2">
            <span
              className={cn(
                'flex h-5 w-5 items-center justify-center rounded',
                m.role === 'user' ? 'bg-white text-black' : 'bg-accent text-black'
              )}
            >
              {m.role === 'user' ? (
                <UserIcon className="h-3 w-3" />
              ) : (
                <AssistantIcon className="h-3 w-3" />
              )}
            </span>
            <span className="font-mono text-[11px] uppercase tracking-wider text-faint">
              {m.role === 'user' ? t('sessions.user') : isTeam ? t('sessions.team') : t('sessions.assistant')}
            </span>
            <span className="ml-auto font-mono text-[10px] text-faint">
              {formatDateTime(m.at)}
            </span>
          </div>
          <div className="pl-7">
            {m.content &&
              (m.role === 'assistant' ? (
                <Markdown>{m.content}</Markdown>
              ) : (
                <p className="whitespace-pre-wrap text-[14px] text-fg">
                  {m.content}
                </p>
              ))}
            <MediaView items={m.media} />
          </div>
        </div>
      ))}
    </div>
  )
}

function MetricsTab({ metrics }: { metrics?: Metrics }) {
  const { t } = useTranslation()
  if (!metrics) return <p className="text-sm text-faint">{t('sessions.noMetrics')}</p>
  const model = metrics.details?.model?.[0]
  return (
    <div className="space-y-6">
      <div>
        <div className="label mb-2">{t('sessions.generalTokens')}</div>
        <div className="grid grid-cols-3 gap-4">
          <Stat label={t('sessions.input')} value={formatNumber(metrics.input_tokens)} />
          <Stat label={t('sessions.output')} value={formatNumber(metrics.output_tokens)} />
          <Stat label={t('sessions.total')} value={formatNumber(metrics.total_tokens)} />
        </div>
      </div>
      <div>
        <div className="label mb-2">{t('sessions.cache')}</div>
        <div className="grid grid-cols-2 gap-4">
          <Stat label={t('sessions.read')} value={formatNumber(metrics.cache_read_tokens)} />
          <Stat label={t('sessions.write')} value={formatNumber(metrics.cache_write_tokens)} />
        </div>
      </div>
      <div>
        <div className="label mb-2">{t('sessions.reasoning')}</div>
        <Stat label={t('sessions.tokens')} value={formatNumber(metrics.reasoning_tokens)} />
      </div>
      {model && (
        <div>
          <div className="label mb-2">{t('sessions.model')}</div>
          <div className="grid grid-cols-2 gap-4">
            <Stat label={t('sessions.id')} value={<span className="font-mono text-[13px]">{model.id}</span>} />
            <Stat label={t('sessions.provider')} value={model.provider} />
          </div>
        </div>
      )}
      {typeof metrics.cost === 'number' && (
        <Stat label={t('sessions.cost')} value={`$${metrics.cost.toFixed(6)}`} />
      )}
    </div>
  )
}

function DetailsTab({ session }: { session: Session }) {
  const { t } = useTranslation()
  const metrics = session.metrics as Metrics | undefined
  const model = metrics?.details?.model?.[0]
  return (
    <div className="space-y-6">
      <div>
        <div className="label mb-2">{t('sessions.component')}</div>
        <PrimitiveTag agentId={session.agent_id} teamId={session.team_id} workflowId={session.workflow_id} />
      </div>
      {model && (
        <div>
          <div className="label mb-2">{t('sessions.model')}</div>
          <div className="font-mono text-[13px] text-muted">
            {modelLabel({ id: model.id, provider: model.provider })}
          </div>
        </div>
      )}
      <Field label={t('sessions.sessionID')} value={session.session_id} mono />
      <Field label={t('sessions.userID')} value={session.user_id ?? '—'} mono />
      <div className="grid grid-cols-2 gap-4">
        <Field label={t('sessions.createdAt')} value={formatDateTime(session.created_at)} />
        <Field label={t('sessions.lastUpdated')} value={formatDateTime(session.updated_at)} />
      </div>
    </div>
  )
}

function SessionDetail({ session }: { session: Session }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'runs' | 'metrics' | 'details'>('runs')
  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-6 border-b border-border px-1">
        {(['runs', 'metrics', 'details'] as const).map((tabKey) => (
          <button
            key={tabKey}
            onClick={() => setTab(tabKey)}
            className={cn(
              'border-b-2 py-2.5 font-mono text-[11px] uppercase tracking-wider',
              tab === tabKey ? 'border-accent text-fg' : 'border-transparent text-faint hover:text-muted'
            )}
          >
            {t(`sessions.${tabKey}`)}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto pt-5">
        {tab === 'runs' && <RunsTab session={session} />}
        {tab === 'metrics' && <MetricsTab metrics={session.metrics as Metrics} />}
        {tab === 'details' && <DetailsTab session={session} />}
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  mono
}: {
  label: string
  value?: React.ReactNode
  mono?: boolean
}) {
  return (
    <div>
      <div className="label mb-1">{label}</div>
      <div className={mono ? 'break-all font-mono text-[12px] text-muted' : 'text-muted'}>
        {value ?? '—'}
      </div>
    </div>
  )
}

function sessionType(r: Session): string {
  if (r.team_id) return 'team'
  if (r.workflow_id) return 'workflow'
  return 'agent'
}

export function Sessions() {
  const { t } = useTranslation()
  const { config } = useOS()
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const type = params.get('type') ?? ''
  const search = params.toString()
  const setType = (v: string) =>
    setParams(
      (prev) => {
        const n = new URLSearchParams(prev)
        if (v) n.set('type', v)
        else n.delete('type')
        return n
      },
      { replace: true }
    )
  const openSession = (id: string) =>
    navigate({ pathname: `/sessions/${id}`, search })
  const closeSession = () => navigate({ pathname: '/sessions', search })
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState(false)
  const { rows, meta, loading, error, page, setPage, reload } = usePaginatedList<Session>(
    (params, s) => api.sessions(params, s),
    { limit: 25, params: { type, sort_by: 'updated_at', sort_order: 'desc' } }
  )

  // The detail drawer is driven by the URL (/sessions/:sessionId), so it is
  // shareable; fetch the session if it is not on the current page.
  const fetched = useApi<Session | null>(
    (s) => (sessionId ? api.session(sessionId, s) : Promise.resolve(null)),
    [sessionId]
  )
  const selected = sessionId
    ? (rows.find((r) => r.session_id === sessionId) ?? fetched.data ?? null)
    : null

  const toggle = (k: string) =>
    setSel((p) => {
      const n = new Set(p)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })
  const toggleAll = (keys: string[]) =>
    setSel((p) => (keys.every((k) => p.has(k)) ? new Set() : new Set(keys)))

  const deleteSelected = async () => {
    const chosen = rows.filter((r) => sel.has(r.session_id))
    if (chosen.length === 0) return
    setDeleting(true)
    try {
      await api.deleteSessions(
        chosen.map((r) => r.session_id),
        chosen.map(sessionType)
      )
      setSel(new Set())
      reload()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title={t('sessions.title')}
        actions={
          <div className="flex items-center gap-2">
            {sel.size > 0 && (
              <button
                onClick={deleteSelected}
                disabled={deleting}
                className="flex items-center gap-1.5 rounded-md border border-red-900/60 px-3 py-1.5 text-[12px] text-red-300 hover:bg-red-950/30 disabled:opacity-40"
              >
                {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                {t('sessions.deleteSelected', { count: sel.size })}
              </button>
            )}
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-md border border-border bg-panel px-3 py-1.5 text-[12px] text-muted outline-none hover:bg-hover"
            >
              <option value="">{t('sessions.all')}</option>
              <option value="agent">{t('sessions.agents')}</option>
              <option value="team">{t('sessions.teams')}</option>
              <option value="workflow">{t('sessions.workflows')}</option>
            </select>
            <ExportMenu
              onCsv={() =>
                exportCsv(
                  'sessions',
                  rows.map((r) => ({
                    session_id: r.session_id,
                    session_name: r.session_name,
                    user_id: r.user_id,
                    agent_id: r.agent_id,
                    team_id: r.team_id,
                    updated_at: r.updated_at
                  }))
                )
              }
              onJson={() => exportJson('sessions', rows)}
            />
          </div>
        }
      >
        <DbTableHeader
          items={[
            { label: t('common.database'), value: config?.os_database },
            { label: t('common.table'), value: 'agno_sessions' },
            { label: t('common.total'), value: meta?.total_count ?? '—' }
          ]}
        />
      </PageHeader>

      <div className="px-8 py-2">
        <DataTable<Session>
          columns={[
            {
              key: 'session_name',
              header: t('sessions.sessionName'),
              render: (r) => (
                <span className="text-fg">
                  {r.session_name || <span className="text-faint">{t('sessions.untitled')}</span>}
                </span>
              )
            },
            { key: 'user_id', header: t('sessions.userID'), render: (r) => r.user_id || '—' },
            {
              key: 'primitive',
              header: t('sessions.primitive'),
              render: (r) => (
                <PrimitiveTag
                  agentId={r.agent_id}
                  teamId={r.team_id}
                  workflowId={r.workflow_id}
                />
              )
            },
            {
              key: 'updated_at',
              header: t('sessions.updatedAt'),
              align: 'right',
              render: (r) => (
                <span className="font-mono text-[12px] text-faint">
                  {formatDateTime(r.updated_at)}
                </span>
              )
            }
          ]}
          rows={rows}
          loading={loading}
          error={error}
          empty={t('sessions.empty')}
          getKey={(r) => r.session_id}
          onRowClick={(r) => openSession(r.session_id)}
          selection={{ selected: sel, onToggle: toggle, onToggleAll: toggleAll }}
        />
        <Pager page={page} totalPages={meta?.total_pages ?? 1} onPage={setPage} />
      </div>

      <Drawer
        open={!!selected}
        title={
          <span className="font-mono text-[13px]">
            {selected?.session_name || selected?.session_id}
          </span>
        }
        onClose={closeSession}
      >
        {selected && <SessionDetail session={selected} />}
      </Drawer>
    </div>
  )
}
