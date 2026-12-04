import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Loader2, Plus } from 'lucide-react'
import { api } from '@/lib/api'
import { usePaginatedList } from '@/lib/usePaginatedList'
import { useOS } from '@/lib/osContext'
import { formatDateTime } from '@/lib/format'
import { modelLabel } from '@/lib/utils'
import type { EvalRun } from '@/lib/types'
import {
  PageHeader,
  DataTable,
  Pager,
  Drawer,
  PrimitiveTag,
  StatusPill,
  ConfirmDelete
} from '@/components/data'
import { DbTableHeader } from '@/components/shared'
import { cn } from '@/lib/utils'

function EvalCreateForm({ onCreated }: { onCreated: () => void }) {
  const { t } = useTranslation()
  const { config } = useOS()
  const agentList = config?.agents ?? []
  const teamList = config?.teams ?? []
  const [evalType, setEvalType] = useState('accuracy')
  const [target, setTarget] = useState('')
  const [name, setName] = useState('')
  const [input, setInput] = useState('')
  const [expectedOutput, setExpectedOutput] = useState('')
  const [criteria, setCriteria] = useState('')
  const [guidelines, setGuidelines] = useState('')
  const [tools, setTools] = useState('')
  const [scoring, setScoring] = useState<'numeric' | 'binary'>('numeric')
  const [iterations, setIterations] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const create = async () => {
    if (!target || !input.trim()) return
    const [kind, id] = target.split(/:(.+)/)
    setBusy(true)
    setError(null)
    try {
      await api.createEvalRun({
        eval_type: evalType,
        input: input.trim(),
        ...(kind === 'team' ? { team_id: id } : { agent_id: id }),
        name: name.trim() || undefined,
        num_iterations: iterations,
        ...(evalType === 'accuracy'
          ? {
              expected_output: expectedOutput.trim() || undefined,
              criteria: criteria.trim() || undefined,
              scoring_strategy: scoring
            }
          : {}),
        ...(evalType === 'reliability'
          ? { expected_tool_calls: tools.split(',').map((t) => t.trim()).filter(Boolean) }
          : {}),
        ...(evalType === 'agent_as_judge'
          ? {
              criteria: criteria.trim() || undefined,
              additional_guidelines: guidelines.trim() || undefined
            }
          : {})
      })
      onCreated()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const inputCls =
    'w-full rounded-md border border-border bg-panel px-3 py-2 text-sm text-fg outline-none focus:border-accent'

  return (
    <div className="space-y-4">
      <div>
        <div className="label mb-1.5">{t('evaluations.formType')}</div>
        <select value={evalType} onChange={(e) => setEvalType(e.target.value)} className={inputCls}>
          <option value="accuracy">{t('evaluations.accuracy')}</option>
          <option value="reliability">{t('evaluations.reliabilityOption')}</option>
          <option value="agent_as_judge">{t('evaluations.agentAsJudgeOption')}</option>
          <option value="performance">{t('evaluations.performanceOption')}</option>
        </select>
      </div>
      <div>
        <div className="label mb-1.5">{t('evaluations.formTarget')}</div>
        <select value={target} onChange={(e) => setTarget(e.target.value)} className={inputCls}>
          <option value="">{t('evaluations.selectTarget')}</option>
          <optgroup label={t('evaluations.agents')}>
            {agentList.map((a) => (
              <option key={a.id} value={`agent:${a.id}`}>
                {a.name || a.id}
              </option>
            ))}
          </optgroup>
          <optgroup label={t('evaluations.teams')}>
            {teamList.map((t) => (
              <option key={t.id} value={`team:${t.id}`}>
                {t.name || t.id}
              </option>
            ))}
          </optgroup>
        </select>
      </div>
      <div>
        <div className="label mb-1.5">{t('evaluations.formName')}</div>
        <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
      </div>
      <div>
        <div className="label mb-1.5">{t('evaluations.formInput')}</div>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={3}
          className={inputCls + ' resize-y'}
        />
      </div>

      {evalType === 'accuracy' && (
        <>
          <div>
            <div className="label mb-1.5">{t('evaluations.expectedOutput')}</div>
            <textarea
              value={expectedOutput}
              onChange={(e) => setExpectedOutput(e.target.value)}
              rows={2}
              className={inputCls + ' resize-y'}
            />
          </div>
          <div>
            <div className="label mb-1.5">{t('evaluations.scoring')}</div>
            <select
              value={scoring}
              onChange={(e) => setScoring(e.target.value as 'numeric' | 'binary')}
              className={inputCls}
            >
              <option value="numeric">{t('evaluations.numeric')}</option>
              <option value="binary">{t('evaluations.binary')}</option>
            </select>
          </div>
        </>
      )}
      {evalType === 'reliability' && (
        <div>
          <div className="label mb-1.5">{t('evaluations.expectedTools')}</div>
          <input
            value={tools}
            onChange={(e) => setTools(e.target.value)}
            placeholder="get_weather, search_web"
            className={inputCls + ' font-mono text-[13px]'}
          />
        </div>
      )}
      {evalType === 'agent_as_judge' && (
        <>
          <div>
            <div className="label mb-1.5">{t('evaluations.criteria')}</div>
            <textarea
              value={criteria}
              onChange={(e) => setCriteria(e.target.value)}
              rows={2}
              className={inputCls + ' resize-y'}
            />
          </div>
          <div>
            <div className="label mb-1.5">{t('evaluations.guidelines')}</div>
            <textarea
              value={guidelines}
              onChange={(e) => setGuidelines(e.target.value)}
              rows={2}
              className={inputCls + ' resize-y'}
            />
          </div>
        </>
      )}
      <div>
        <div className="label mb-1.5">{t('evaluations.iterations')}</div>
        <input
          type="number"
          min={1}
          value={iterations}
          onChange={(e) => setIterations(Number(e.target.value))}
          className="w-24 rounded-md border border-border bg-panel px-3 py-2 text-sm text-fg outline-none focus:border-accent"
        />
      </div>

      {error && <p className="text-[12px] text-red-300">{error}</p>}
      <button
        onClick={create}
        disabled={busy || !target || !input.trim()}
        className="flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-black hover:opacity-90 disabled:opacity-40"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {t('evaluations.runEvaluation')}
      </button>
    </div>
  )
}

function Chips({
  label,
  items,
  tone
}: {
  label: string
  items?: string[]
  tone: 'ok' | 'bad' | 'muted'
}) {
  if (!items || items.length === 0) return null
  const cls =
    tone === 'ok'
      ? 'border-emerald-900/60 bg-emerald-950/30 text-emerald-300'
      : tone === 'bad'
        ? 'border-red-900/60 bg-red-950/30 text-red-300'
        : 'border-border bg-inset text-muted'
  return (
    <div>
      <div className="label mb-1.5">
        {label} <span className="text-faint">{items.length}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((t, i) => (
          <span key={i} className={cn('rounded border px-2 py-1 font-mono text-[11px]', cls)}>
            {t}
          </span>
        ))}
      </div>
    </div>
  )
}

function Field({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div>
      <div className="label mb-1">{label}</div>
      <div className="text-[13px] text-muted">{value ?? '—'}</div>
    </div>
  )
}

interface JudgeResult {
  input?: string
  output?: string
  score?: number | null
  passed?: boolean
  reason?: string
}

function EvalDetail({ run }: { run: EvalRun }) {
  const { t } = useTranslation()
  const ed = (run.eval_data ?? {}) as Record<string, unknown>
  const ei = (run.eval_input ?? {}) as Record<string, unknown>
  const isJudge = run.eval_type === 'agent_as_judge'
  const results = (ed.results as JudgeResult[] | undefined) ?? []

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <Field label={t('evaluations.typeLabel')} value={<span className="font-mono uppercase">{run.eval_type}</span>} />
        <Field label={t('evaluations.status')} value={<StatusPill status={ed.eval_status as string} />} />
        <Field
          label={t('evaluations.componentLabel')}
          value={<PrimitiveTag agentId={run.agent_id} teamId={run.team_id} workflowId={run.workflow_id} />}
        />
        <Field label={t('evaluations.modelLabel')} value={modelLabel({ id: run.model_id, provider: run.model_provider })} />
        <Field label={t('evaluations.createdLabel')} value={formatDateTime(run.created_at)} />
      </div>

      {isJudge ? (
        <>
          <div>
            <div className="label mb-2">{t('evaluations.scores')}</div>
            <div className="grid grid-cols-4 gap-3">
              <Field label={t('evaluations.avg')} value={fmtScore(ed.avg_score)} />
              <Field label={t('evaluations.passRate')} value={ed.pass_rate != null ? `${Math.round(Number(ed.pass_rate) * 100)}%` : '—'} />
              <Field label={t('evaluations.min')} value={fmtScore(ed.min_score)} />
              <Field label={t('evaluations.max')} value={fmtScore(ed.max_score)} />
            </div>
          </div>
          <div className="space-y-3">
            <div className="label">{t('evaluations.results')} {results.length > 0 && <span className="text-faint">{results.length}</span>}</div>
            {results.map((r, i) => (
              <div key={i} className="rounded-lg border border-border bg-inset p-3">
                <div className="mb-2 flex items-center gap-2">
                  <span
                    className={cn(
                      'rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase',
                      r.passed
                        ? 'border-emerald-900/60 text-emerald-300'
                        : 'border-red-900/60 text-red-300'
                    )}
                  >
                    {r.passed ? t('evaluations.pass') : t('evaluations.fail')}
                  </span>
                  {r.score != null && (
                    <span className="font-mono text-[11px] text-faint">{t('common.score')} {r.score}</span>
                  )}
                </div>
                {r.input && <p className="mb-1 text-[13px] text-fg">{r.input}</p>}
                {r.output && <p className="mb-1 text-[12px] text-muted">{r.output}</p>}
                {r.reason && <p className="text-[12px] italic text-faint">{r.reason}</p>}
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <Chips label={t('evaluations.expectedToolCalls')} items={ei.expected_tool_calls as string[]} tone="muted" />
          <Chips label={t('evaluations.passedToolCalls')} items={ed.passed_tool_calls as string[]} tone="ok" />
          <Chips label={t('evaluations.failedToolCalls')} items={ed.failed_tool_calls as string[]} tone="bad" />
          <Chips label={t('evaluations.missingToolCalls')} items={ed.missing_tool_calls as string[]} tone="bad" />
          <Chips label={t('evaluations.additionalToolCalls')} items={ed.additional_tool_calls as string[]} tone="muted" />
          <Chips label={t('evaluations.passedArgumentChecks')} items={ed.passed_argument_checks as string[]} tone="ok" />
          <Chips label={t('evaluations.failedArgumentChecks')} items={ed.failed_argument_checks as string[]} tone="bad" />
        </>
      )}
    </div>
  )
}

function fmtScore(v: unknown): string {
  if (v == null) return '—'
  const n = Number(v)
  return Number.isNaN(n) ? String(v) : n.toFixed(2)
}

export function Evaluations() {
  const { t } = useTranslation()
  const { config } = useOS()
  const [params, setParams] = useSearchParams()
  const type = params.get('type') ?? ''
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
  const [selected, setSelected] = useState<EvalRun | null>(null)
  const [creating, setCreating] = useState(false)
  const { rows, meta, loading, error, page, setPage, reload } = usePaginatedList<EvalRun>(
    (params, s) => api.evalRuns(params, s),
    { limit: 25, params: { eval_types: type } }
  )

  return (
    <div>
      <PageHeader
        title={t('evaluations.title')}
        actions={
          <div className="flex items-center gap-2">
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-md border border-border bg-panel px-3 py-1.5 text-[12px] text-muted outline-none hover:bg-hover"
            >
              <option value="">{t('evaluations.allTypes')}</option>
              <option value="reliability">{t('evaluations.reliability')}</option>
              <option value="agent_as_judge">{t('evaluations.agentAsJudgeOption')}</option>
              <option value="accuracy">{t('evaluations.accuracy')}</option>
            </select>
            <button
              onClick={() => setCreating(true)}
              className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-[12px] font-medium text-black hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              {t('evaluations.newEvaluation')}
            </button>
          </div>
        }
      >
        <DbTableHeader
          items={[
            { label: t('common.database'), value: config?.os_database },
            { label: t('common.table'), value: 'agno_eval_runs' },
            { label: t('common.total'), value: meta?.total_count ?? '—' }
          ]}
        />
      </PageHeader>

      <div className="px-8 py-2">
        <DataTable<EvalRun>
          columns={[
            {
              key: 'name',
              header: t('evaluations.name'),
              render: (r) => (
                <span className="text-fg">
                  {r.name || r.evaluated_component_name || r.id}
                </span>
              )
            },
            {
              key: 'eval_type',
              header: t('evaluations.type'),
              render: (r) => (
                <span className="font-mono text-[11px] uppercase text-muted">
                  {r.eval_type || '—'}
                </span>
              )
            },
            {
              key: 'status',
              header: t('evaluations.status'),
              render: (r) => <StatusPill status={r.eval_data?.eval_status as string} />
            },
            {
              key: 'component',
              header: t('evaluations.component'),
              render: (r) => (
                <PrimitiveTag agentId={r.agent_id} teamId={r.team_id} workflowId={r.workflow_id} />
              )
            },
            {
              key: 'model',
              header: t('evaluations.model'),
              render: (r) => (
                <span className="font-mono text-[11px] text-faint">
                  {modelLabel({ id: r.model_id, provider: r.model_provider }) || '—'}
                </span>
              )
            },
            {
              key: 'created_at',
              header: t('evaluations.created'),
              align: 'right',
              render: (r) => (
                <span className="font-mono text-[12px] text-faint">
                  {formatDateTime(r.created_at)}
                </span>
              )
            },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (r) => (
                <ConfirmDelete
                  onConfirm={async () => {
                    await api.deleteEvalRun(r.id)
                    reload()
                  }}
                />
              )
            }
          ]}
          rows={rows}
          loading={loading}
          error={error}
          empty={t('evaluations.empty')}
          getKey={(r) => r.id}
          onRowClick={setSelected}
        />
        <Pager page={page} totalPages={meta?.total_pages ?? 1} onPage={setPage} />
      </div>

      <Drawer open={creating} title={t('evaluations.newEvaluation')} onClose={() => setCreating(false)}>
        <EvalCreateForm
          onCreated={() => {
            setCreating(false)
            reload()
          }}
        />
      </Drawer>

      <Drawer
        open={!!selected}
        title={<span className="font-mono text-[13px]">{selected?.name}</span>}
        onClose={() => setSelected(null)}
      >
        {selected && <EvalDetail run={selected} />}
      </Drawer>
    </div>
  )
}
