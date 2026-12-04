import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'
import { api } from '@/lib/api'
import { usePaginatedList } from '@/lib/usePaginatedList'
import { formatDateTime } from '@/lib/format'
import type { Approval } from '@/lib/types'
import {
  PageHeader,
  DataTable,
  Pager,
  Drawer,
  JsonBlock,
  PrimitiveTag,
  StatusPill
} from '@/components/data'

export function Approvals() {
  const { t } = useTranslation()
  const [selected, setSelected] = useState<Approval | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const { rows, meta, loading, error, page, setPage, reload } =
    usePaginatedList<Approval>((params, s) => api.approvals(params, s), {
      limit: 25
    })

  const resolve = async (id: string, approved: boolean) => {
    setBusy(id)
    try {
      await api.resolveApproval(id, approved)
      reload()
    } finally {
      setBusy(null)
    }
  }

  const pending = (a: Approval) =>
    !a.status || a.status.toLowerCase().includes('pend')

  return (
    <div>
      <PageHeader title={t('approvals.title')}>
        <span className="text-[12px] text-faint">
          {t('approvals.subtitle', { count: meta?.total_count ?? 0 })}
        </span>
      </PageHeader>

      <div className="px-8 py-2">
        <DataTable<Approval>
          columns={[
            {
              key: 'tool_name',
              header: t('approvals.tool'),
              render: (r) => (
                <span className="font-mono text-[13px] text-fg">
                  {r.tool_name || r.id}
                </span>
              )
            },
            {
              key: 'component',
              header: t('approvals.component'),
              render: (r) => (
                <PrimitiveTag agentId={r.agent_id} teamId={r.team_id} />
              )
            },
            {
              key: 'status',
              header: t('approvals.status'),
              render: (r) => <StatusPill status={r.status} />
            },
            {
              key: 'created_at',
              header: t('approvals.requested'),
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
              render: (r) =>
                pending(r) ? (
                  <div
                    className="flex justify-end gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      disabled={busy === r.id}
                      title={t('approvals.approve')}
                      onClick={() => resolve(r.id, true)}
                      className="rounded border border-emerald-900/60 p-1.5 text-emerald-400 hover:bg-emerald-950/30 disabled:opacity-40"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      disabled={busy === r.id}
                      title={t('approvals.reject')}
                      onClick={() => resolve(r.id, false)}
                      className="rounded border border-red-900/60 p-1.5 text-red-400 hover:bg-red-950/30 disabled:opacity-40"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null
            }
          ]}
          rows={rows}
          loading={loading}
          error={error}
          empty={t('approvals.empty')}
          getKey={(r) => r.id}
          onRowClick={setSelected}
        />
        <Pager page={page} totalPages={meta?.total_pages ?? 1} onPage={setPage} />
      </div>

      <Drawer open={!!selected} title={t('approvals.titleSingular')} onClose={() => setSelected(null)}>
        {selected && <JsonBlock value={selected} />}
      </Drawer>
    </div>
  )
}
