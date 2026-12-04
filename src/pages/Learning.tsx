import { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, Pencil, X } from 'lucide-react'
import { api } from '@/lib/api'
import { usePaginatedList } from '@/lib/usePaginatedList'
import { useApi } from '@/lib/useApi'
import { useOS } from '@/lib/osContext'
import { formatDateTime } from '@/lib/format'
import type { Learning as LearningRow } from '@/lib/types'
import {
  PageHeader,
  DataTable,
  Pager,
  Drawer,
  PrimitiveTag,
  ConfirmDelete
} from '@/components/data'
import { DbTableHeader } from '@/components/shared'

const MODULES: Record<string, { titleKey: string; type: string }> = {
  'user-memories': { titleKey: 'learning.modules.userMemories', type: 'user_memory' },
  'user-profiles': { titleKey: 'learning.modules.userProfiles', type: 'user_profile' },
  'entity-memories': { titleKey: 'learning.modules.entityMemories', type: 'entity_memory' },
  'session-context': { titleKey: 'learning.modules.sessionContext', type: 'session_summary' },
  'decision-logs': { titleKey: 'learning.modules.decisionLogs', type: 'decision_log' }
}

function firstMemory(row: LearningRow) {
  return row.content?.memories?.[0]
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
      <div
        className={cnBox(mono)}
      >
        {value ?? '—'}
      </div>
    </div>
  )
}

function cnBox(mono?: boolean) {
  return `rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted ${mono ? 'font-mono text-[12px] break-all' : ''}`
}

export function Learning() {
  const { t } = useTranslation()
  const { module = 'user-memories' } = useParams()
  const mod = MODULES[module] ?? MODULES['user-memories']
  const { config } = useOS()
  const [params, setParams] = useSearchParams()
  const user = params.get('user') ?? ''
  const setUser = (v: string) =>
    setParams(
      (prev) => {
        const n = new URLSearchParams(prev)
        if (v) n.set('user', v)
        else n.delete('user')
        return n
      },
      { replace: true }
    )
  const [selected, setSelected] = useState<LearningRow | null>(null)
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState('')
  const [saving, setSaving] = useState(false)

  const users = useApi(
    (s) => api.learningUsers({ learning_type: mod.type, limit: 100 }, s),
    [mod.type]
  )

  const { rows, meta, loading, error, page, setPage, reload } =
    usePaginatedList<LearningRow>(
      (params, s) => api.learnings(params, s),
      { limit: 25, params: { learning_type: mod.type, ...(user ? { user_id: user } : {}) } }
    )

  const mem = selected ? firstMemory(selected) : undefined

  // learning/:module keeps this component mounted, so close any open drawer/edit
  // when the module tab changes. Clear the user filter only on a real change (not
  // on first mount) so a shared /learning/:module?user=… link keeps its filter.
  const prevModule = useRef(module)
  useEffect(() => {
    setSelected(null)
    setEditing(false)
    if (prevModule.current !== module) {
      prevModule.current = module
      setParams(
        (prev) => {
          const n = new URLSearchParams(prev)
          n.delete('user')
          return n
        },
        { replace: true }
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module])

  const startEdit = () => {
    setEditText(mem?.content ?? '')
    setEditing(true)
  }
  const saveEdit = async () => {
    if (!selected) return
    setSaving(true)
    try {
      const content = (selected.content ?? {}) as Record<string, unknown>
      const memories = (content.memories as Record<string, unknown>[] | undefined) ?? []
      const updated = memories.length
        ? memories.map((m, i) => (i === 0 ? { ...m, content: editText } : m))
        : [{ content: editText }]
      await api.updateLearning(selected.learning_id, {
        content: { ...content, memories: updated }
      })
      setEditing(false)
      setSelected(null)
      reload()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title={t(mod.titleKey)}
        actions={
          (users.data?.data?.length ?? 0) > 0 && (
            <select
              value={user}
              onChange={(e) => setUser(e.target.value)}
              className="rounded-md border border-border bg-panel px-3 py-1.5 text-[12px] text-muted outline-none hover:bg-hover"
            >
              <option value="">{t('learning.allUsers')}</option>
              {users.data?.data.map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.user_id}
                </option>
              ))}
            </select>
          )
        }
      >
        <DbTableHeader
          items={[
            { label: t('common.database'), value: config?.os_database },
            { label: t('common.table'), value: 'agno_learnings' },
            { label: t('common.total'), value: meta?.total_count ?? '—' }
          ]}
        />
      </PageHeader>

      <div className="px-8 py-2">
        <DataTable<LearningRow>
          columns={[
            {
              key: 'memory',
              header: t('learning.memory'),
              render: (r) => (
                <span className="line-clamp-2 text-fg">
                  {firstMemory(r)?.content || '—'}
                </span>
              )
            },
            {
              key: 'component',
              header: t('learning.addedBy'),
              render: (r) => <PrimitiveTag agentId={r.agent_id} teamId={r.team_id} />
            },
            { key: 'user_id', header: t('learning.user'), render: (r) => r.user_id || '—' },
            {
              key: 'updated_at',
              header: t('learning.updated'),
              align: 'right',
              render: (r) => (
                <span className="font-mono text-[12px] text-faint">
                  {formatDateTime(r.updated_at)}
                </span>
              )
            },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (r) => (
                <ConfirmDelete onConfirm={async () => { await api.deleteLearning(r.learning_id); reload() }} />
              )
            }
          ]}
          rows={rows}
          loading={loading}
          error={error}
          empty={t('learning.empty', { title: t(mod.titleKey) })}
          getKey={(r) => r.learning_id}
          onRowClick={setSelected}
        />
        <Pager page={page} totalPages={meta?.total_pages ?? 1} onPage={setPage} />
      </div>

      <Drawer
        open={!!selected}
        title={<span className="line-clamp-1">{mem?.content ?? t(mod.titleKey)}</span>}
        onClose={() => {
          setSelected(null)
          setEditing(false)
        }}
      >
        {selected && (
          <div className="space-y-5">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="label">{t('learning.content')}</span>
                {!editing && (
                  <button
                    onClick={startEdit}
                    className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-faint hover:text-fg"
                  >
                    <Pencil className="h-3 w-3" /> {t('learning.edit')}
                  </button>
                )}
              </div>
              {editing ? (
                <div className="space-y-2">
                  <textarea
                    autoFocus
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    rows={4}
                    className="w-full resize-y rounded-lg border border-accent/50 bg-inset px-3 py-2.5 text-[13px] text-fg outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={saveEdit}
                      disabled={saving || !editText.trim()}
                      className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-[12px] font-medium text-black hover:opacity-90 disabled:opacity-40"
                    >
                      {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      {t('learning.save')}
                    </button>
                    <button
                      onClick={() => setEditing(false)}
                      className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-[12px] text-muted hover:bg-hover hover:text-fg"
                    >
                      <X className="h-3.5 w-3.5" /> {t('learning.cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-inset px-3 py-2.5 text-[13px] text-muted">
                  {mem?.content ?? '—'}
                </div>
              )}
            </div>
            <Field label={t('learning.addedByAgent')} value={mem?.added_by_agent ?? selected.agent_id} mono />
            {mem?.source && <Field label={t('learning.source')} value={mem.source} />}
            <div className="grid grid-cols-2 gap-4">
              <Field label={t('learning.createdAt')} value={formatDateTime(selected.created_at)} mono />
              <Field label={t('learning.updatedAt')} value={formatDateTime(selected.updated_at)} mono />
            </div>
          </div>
        )}
      </Drawer>
    </div>
  )
}
