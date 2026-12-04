import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Plus, SlidersHorizontal, X } from 'lucide-react'
import { api } from '@/lib/api'
import { usePaginatedList } from '@/lib/usePaginatedList'
import { useApi } from '@/lib/useApi'
import { useOS } from '@/lib/osContext'
import { formatDateTime, formatDuration } from '@/lib/format'
import type { Trace, TraceFilterSchema, TraceSessionStat } from '@/lib/types'
import {
  PageHeader,
  DataTable,
  Pager,
  PrimitiveTag,
  StatusPill
} from '@/components/data'
import { DbTableHeader, ExportMenu, TimeRange } from '@/components/shared'
import { rangeParams, type TimeRangeKey } from '@/lib/timeRange'
import { exportCsv, exportJson } from '@/lib/export'
import { cn } from '@/lib/utils'

interface Condition {
  key: string
  op: string
  value: string
}

function buildTraceFilter(conds: Condition[]): unknown | null {
  const valid = conds.filter((c) => c.key && c.op && c.value.trim())
  if (!valid.length) return null
  const nodes = valid.map((c) =>
    c.op === 'IN'
      ? { op: 'IN', key: c.key, values: c.value.split(',').map((v) => v.trim()).filter(Boolean) }
      : { op: c.op, key: c.key, value: c.value.trim() }
  )
  return nodes.length === 1 ? nodes[0] : { op: 'AND', conditions: nodes }
}

// Reverse of buildTraceFilter: turn an applied filter DSL back into editable rows
// so a shared URL pre-populates the builder.
function filterToConds(filter: unknown): Condition[] {
  const f = filter as Record<string, unknown> | null
  if (!f || typeof f !== 'object') return [{ key: '', op: '', value: '' }]
  const nodes = (f.op === 'AND' ? (f.conditions as Record<string, unknown>[]) : [f]) ?? []
  const conds = nodes.map((n) => ({
    key: String(n.key ?? ''),
    op: String(n.op ?? ''),
    value: n.op === 'IN' ? ((n.values as string[]) ?? []).join(', ') : String(n.value ?? '')
  }))
  return conds.length ? conds : [{ key: '', op: '', value: '' }]
}

function FilterBar({
  schema,
  initial,
  onApply
}: {
  schema?: TraceFilterSchema
  initial: unknown | null
  onApply: (filter: unknown | null) => void
}) {
  const { t } = useTranslation()
  const fields = schema?.fields ?? []
  const [conds, setConds] = useState<Condition[]>(() => filterToConds(initial))

  const setCond = (i: number, patch: Partial<Condition>) =>
    setConds((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const field = (key: string) => fields.find((f) => f.key === key)

  return (
    <div className="space-y-2 border-b border-border-soft px-8 py-3">
      {conds.map((c, i) => {
        const f = field(c.key)
        return (
          <div key={i} className="flex items-center gap-2">
            <select
              value={c.key}
              onChange={(e) =>
                setCond(i, { key: e.target.value, op: field(e.target.value)?.operators[0] ?? '', value: '' })
              }
              className="rounded-md border border-border bg-panel px-2 py-1.5 text-[12px] text-fg outline-none"
            >
              <option value="">{t('traces.field')}</option>
              {fields.map((fl) => (
                <option key={fl.key} value={fl.key}>
                  {fl.label}
                </option>
              ))}
            </select>
            <select
              value={c.op}
              onChange={(e) => setCond(i, { op: e.target.value })}
              disabled={!f}
              className="rounded-md border border-border bg-panel px-2 py-1.5 font-mono text-[11px] text-muted outline-none disabled:opacity-40"
            >
              {(f?.operators ?? []).map((op) => (
                <option key={op} value={op}>
                  {op}
                </option>
              ))}
            </select>
            {f?.values ? (
              <select
                value={c.value}
                onChange={(e) => setCond(i, { value: e.target.value })}
                className="rounded-md border border-border bg-panel px-2 py-1.5 text-[12px] text-fg outline-none"
              >
                <option value="">{t('traces.valuePlaceholder')}</option>
                {f.values.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={c.value}
                onChange={(e) => setCond(i, { value: e.target.value })}
                placeholder={c.op === 'IN' ? 'a, b, c' : t('traces.value')}
                disabled={!f}
                className="w-48 rounded-md border border-border bg-panel px-2 py-1.5 text-[12px] text-fg outline-none disabled:opacity-40"
              />
            )}
            <button
              onClick={() => setConds((cs) => (cs.length > 1 ? cs.filter((_, j) => j !== i) : cs))}
              className="rounded p-1 text-faint hover:text-red-300"
              title={t('traces.remove')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      })}
      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={() => setConds((cs) => [...cs, { key: '', op: '', value: '' }])}
          className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-faint hover:text-fg"
        >
          <Plus className="h-3 w-3" /> {t('traces.condition')}
        </button>
        <button
          onClick={() => onApply(buildTraceFilter(conds))}
          className="ml-auto rounded-md bg-accent px-3 py-1.5 text-[12px] font-medium text-black hover:opacity-90"
        >
          {t('traces.apply')}
        </button>
        <button
          onClick={() => {
            setConds([{ key: '', op: '', value: '' }])
            onApply(null)
          }}
          className="rounded-md border border-border px-3 py-1.5 text-[12px] text-muted hover:bg-hover hover:text-fg"
        >
          {t('traces.clear')}
        </button>
      </div>
      <p className="font-mono text-[10px] text-faint">
        {t('traces.andNote')}
      </p>
    </div>
  )
}

export function Traces() {
  const { t } = useTranslation()
  const { config } = useOS()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const tab = (params.get('tab') as 'sessions' | 'runs') || 'runs'
  const query = params.get('q') ?? ''
  const range = (params.get('range') as TimeRangeKey) || 'all'
  const sessionId = params.get('session')
  const filterStr = params.get('filter')
  const filter = useMemo(() => {
    if (!filterStr) return null
    try {
      return JSON.parse(filterStr)
    } catch {
      return null
    }
  }, [filterStr])
  const [advanced, setAdvanced] = useState(!!filterStr)

  const patch = (updates: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const n = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(updates)) {
          if (v == null || v === '') n.delete(k)
          else n.set(k, v)
        }
        return n
      },
      { replace: true }
    )

  const setTab = (t: 'sessions' | 'runs') => patch({ tab: t === 'runs' ? null : t })
  const setQuery = (v: string) => patch({ q: v })
  const setRange = (r: TimeRangeKey) => patch({ range: r === 'all' ? null : r })
  const setSessionId = (s: string | null) => patch({ session: s })
  const applyFilter = (f: unknown | null) => patch({ filter: f ? JSON.stringify(f) : null })

  const filterSchema = useApi<TraceFilterSchema>(
    (s) => api.traceFilterSchema(s),
    []
  )

  const runs = usePaginatedList<Trace>(
    (params, s) =>
      params.filter
        ? api.tracesSearch(
            { filter: params.filter, page: params.page as number, limit: params.limit as number },
            s
          )
        : api.traces(params, s),
    {
      limit: 25,
      params: filter
        ? { filter }
        : { ...rangeParams(range), ...(sessionId ? { session_id: sessionId } : {}) },
      enabled: tab === 'runs'
    }
  )
  const sessions = usePaginatedList<TraceSessionStat>(
    (params, s) => api.traceSessionStats(params, s),
    { limit: 25, enabled: tab === 'sessions' }
  )

  const q = query.toLowerCase().trim()
  const runRows = q
    ? runs.rows.filter((r) =>
        `${r.name} ${r.input} ${r.session_id} ${r.run_id} ${r.agent_id} ${r.team_id}`
          .toLowerCase()
          .includes(q)
      )
    : runs.rows
  const sessRows = q
    ? sessions.rows.filter((r) =>
        `${r.session_id} ${r.workflow_id} ${r.user_id}`.toLowerCase().includes(q)
      )
    : sessions.rows

  return (
    <div>
      <PageHeader
        title={t('traces.title')}
        actions={
          <div className="flex items-center gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('traces.filterPlaceholder')}
              className="w-56 rounded-md border border-border bg-panel px-3 py-1.5 text-[12px] text-fg outline-none focus:border-accent"
            />
            <TimeRange value={range} onChange={setRange} />
            {tab === 'runs' && (
              <button
                onClick={() => setAdvanced((a) => !a)}
                className={cn(
                  'flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12px]',
                  advanced || filter
                    ? 'border-accent/60 bg-accent-dim text-accent'
                    : 'border-border text-muted hover:bg-hover hover:text-fg'
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {t('traces.filters')}
              </button>
            )}
            <ExportMenu
              onCsv={() =>
                tab === 'runs'
                  ? exportCsv('traces', runRows as unknown as Record<string, unknown>[])
                  : exportCsv('trace-sessions', sessRows as unknown as Record<string, unknown>[])
              }
              onJson={() =>
                tab === 'runs' ? exportJson('traces', runRows) : exportJson('trace-sessions', sessRows)
              }
            />
          </div>
        }
      >
        <DbTableHeader items={[{ label: t('common.database'), value: config?.os_database }]} />
      </PageHeader>

      <div className="flex items-center gap-6 border-b border-border-soft px-8">
        {(['sessions', 'runs'] as const).map((tabKey) => (
          <button
            key={tabKey}
            onClick={() => setTab(tabKey)}
            className={cn(
              'border-b-2 py-2.5 font-mono text-[11px] uppercase tracking-wider',
              tab === tabKey ? 'border-accent text-fg' : 'border-transparent text-faint hover:text-muted'
            )}
          >
            {t(`traces.${tabKey}`)}
          </button>
        ))}
        {sessionId && (
          <button
            onClick={() => setSessionId(null)}
            className="ml-auto flex items-center gap-1.5 self-center rounded border border-border px-2 py-1 font-mono text-[10px] text-muted hover:text-fg"
          >
            {t('traces.sessionChip', { id: sessionId.slice(0, 14) })} <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {tab === 'runs' && advanced && (
        <FilterBar
          key={filterStr ?? 'none'}
          schema={filterSchema.data ?? undefined}
          initial={filter}
          onApply={applyFilter}
        />
      )}

      <div className="px-8 py-2">
        {tab === 'runs' ? (
          <>
            <DataTable<Trace>
              columns={[
                {
                  key: 'name',
                  header: t('traces.trace'),
                  render: (r) => (
                    <div className="min-w-0">
                      <div className="truncate text-fg">{r.name || r.trace_id}</div>
                      {r.input && (
                        <div className="max-w-md truncate text-[11px] text-faint">{r.input}</div>
                      )}
                    </div>
                  )
                },
                { key: 'status', header: t('traces.status'), render: (r) => <StatusPill status={r.status} /> },
                {
                  key: 'primitive',
                  header: t('traces.primitive'),
                  render: (r) => (
                    <PrimitiveTag agentId={r.agent_id} teamId={r.team_id} workflowId={r.workflow_id} />
                  )
                },
                {
                  key: 'total_spans',
                  header: t('traces.spans'),
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono text-[12px]">
                      {r.total_spans ?? 0}
                      {r.error_count ? <span className="text-red-400"> · {t('traces.errors', { count: r.error_count })}</span> : null}
                    </span>
                  )
                },
                {
                  key: 'duration',
                  header: t('traces.duration'),
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono text-[12px]">{formatDuration(r.duration)}</span>
                  )
                },
                {
                  key: 'start_time',
                  header: t('traces.started'),
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono text-[12px] text-faint">
                      {formatDateTime(r.start_time || r.created_at)}
                    </span>
                  )
                }
              ]}
              rows={runRows}
              loading={runs.loading}
              error={runs.error}
              empty={t('traces.empty')}
              getKey={(r) => r.trace_id}
              onRowClick={(r) => navigate(`/traces/${r.trace_id}`)}
            />
            <Pager page={runs.page} totalPages={runs.meta?.total_pages ?? 1} onPage={runs.setPage} />
          </>
        ) : (
          <>
            <DataTable<TraceSessionStat>
              columns={[
                {
                  key: 'session_id',
                  header: t('traces.sessionID'),
                  render: (r) => (
                    <span className="font-mono text-[12px] text-fg">{r.session_id}</span>
                  )
                },
                { key: 'user_id', header: t('traces.user'), render: (r) => r.user_id || '—' },
                {
                  key: 'primitive',
                  header: t('traces.primitive'),
                  render: (r) => (
                    <PrimitiveTag agentId={r.agent_id} teamId={r.team_id} workflowId={r.workflow_id} />
                  )
                },
                {
                  key: 'total_traces',
                  header: t('traces.traces'),
                  align: 'right',
                  render: (r) => <span className="font-mono text-[12px]">{r.total_traces ?? 0}</span>
                },
                {
                  key: 'first_trace_at',
                  header: t('traces.firstTrace'),
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono text-[12px] text-faint">{formatDateTime(r.first_trace_at)}</span>
                  )
                },
                {
                  key: 'last_trace_at',
                  header: t('traces.lastTrace'),
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono text-[12px] text-faint">{formatDateTime(r.last_trace_at)}</span>
                  )
                }
              ]}
              rows={sessRows}
              loading={sessions.loading}
              error={sessions.error}
              empty={t('traces.noSessions')}
              getKey={(r) => r.session_id}
              onRowClick={(r) => patch({ session: r.session_id, tab: null })}
            />
            <Pager
              page={sessions.page}
              totalPages={sessions.meta?.total_pages ?? 1}
              onPage={sessions.setPage}
            />
          </>
        )}
      </div>
    </div>
  )
}
