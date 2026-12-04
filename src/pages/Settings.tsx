import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { KeyRound, Loader2, LogOut, Plus, Trash2 } from 'lucide-react'
import { useOS } from '@/lib/osContext'
import { api } from '@/lib/api'
import { useApi } from '@/lib/useApi'
import { getAuthToken, setAuthToken } from '@/lib/client'
import { generateRsaKeypair } from '@/lib/keys'
import { getTheme, setTheme, type Theme } from '@/lib/theme'
import { PageHeader } from '@/components/data'
import { CopyBlock } from '@/components/shared'
import { cn } from '@/lib/utils'

function AuthPanel() {
  const { t } = useTranslation()
  const [keys, setKeys] = useState<{ publicKeyPem: string; privateKeyPem: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const snippet = keys
    ? `from agno.os import AgentOS
from agno.os.config import AuthorizationConfig

agent_os = AgentOS(
    agents=[...],
    authorization=True,
    authorization_config=AuthorizationConfig(
        verification_keys=["""${keys.publicKeyPem}"""],
        algorithm="RS256",
    ),
)`
    : ''

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-faint">
        {t('settings.authDescription')}
      </p>
      <button
        onClick={async () => {
          setBusy(true)
          try {
            setKeys(await generateRsaKeypair())
          } finally {
            setBusy(false)
          }
        }}
        className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-[12px] text-muted hover:bg-hover hover:text-fg"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
        {t('settings.generateKeypair')}
      </button>
      {keys && (
        <div className="space-y-3">
          <CopyBlock label={t('settings.publicKey')} value={keys.publicKeyPem} />
          <CopyBlock label={t('settings.privateKey')} value={keys.privateKeyPem} />
          <CopyBlock label={t('settings.agentOSConfig')} value={snippet} />
        </div>
      )}
      <div className="border-t border-border-soft pt-3">
        <div className="label mb-2">{t('settings.supportedAuthModes')}</div>
        <div className="space-y-1 text-[12px] text-faint">
          <div><span className="font-mono text-muted">security_key</span> — {t('settings.securityKeyDesc')}</div>
          <div><span className="font-mono text-muted">jwt</span> — {t('settings.jwtDesc')}</div>
          <div><span className="font-mono text-muted">jwks_file</span> — {t('settings.jwksDesc')}</div>
          <div><span className="font-mono text-muted">cookie</span> — {t('settings.cookieDesc')}</div>
        </div>
      </div>
    </div>
  )
}

function ThemePanel() {
  const { t } = useTranslation()
  const [theme, setThemeState] = useState<Theme>(getTheme())
  const pick = (nextTheme: Theme) => {
    setTheme(nextTheme)
    setThemeState(nextTheme)
  }
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-[13px] text-faint">{t('settings.theme')}</span>
      <div className="flex gap-1 rounded-md border border-border p-0.5">
        {(['dark', 'light'] as const).map((themeName) => (
          <button
            key={themeName}
            onClick={() => pick(themeName)}
            className={cn(
              'rounded px-3 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors',
              theme === themeName ? 'bg-accent text-black' : 'text-faint hover:text-fg'
            )}
          >
            {t(`settings.${themeName}`)}
          </button>
        ))}
      </div>
    </div>
  )
}

function InterfaceRow({ type, route }: { type: string; route: string }) {
  const { t } = useTranslation()
  const { data } = useApi((s) => api.interfaceStatus(route, s), [route])
  const ok = data?.status === 'available'
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border-soft py-2.5 last:border-0">
      <span className="flex items-center gap-2 text-[13px] text-faint">
        <span
          className={cn('h-1.5 w-1.5 rounded-full', ok ? 'bg-emerald-400' : 'bg-faint')}
        />
        {type}
      </span>
      <span className="font-mono text-[12px] text-muted">
        {route} {data?.status && <span className="text-faint">· {t(`status.${data.status}`, { defaultValue: data.status })}</span>}
      </span>
    </div>
  )
}

function Row({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border-soft py-2.5 last:border-0">
      <span className="text-[13px] text-faint">{label}</span>
      <span className="truncate font-mono text-[12px] text-muted">{value ?? '—'}</span>
    </div>
  )
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <div className="label mb-3">{title}</div>
      {children}
    </section>
  )
}

export function Settings() {
  const { t } = useTranslation()
  const { info, config, servers, active, setActive, addServer, removeServer } =
    useOS()
  const [name, setName] = useState('')
  const [base, setBase] = useState('')
  const authed = !!getAuthToken()
  const interfaces = config?.interfaces ?? []
  const kbs = config?.knowledge?.knowledge_instances ?? []

  const logout = () => {
    setAuthToken('')
    location.reload()
  }

  return (
    <div>
      <PageHeader title={t('settings.title')} />
      <div className="mx-auto max-w-3xl space-y-4 px-8 py-6">
        <Panel title={t('settings.agentOS')}>
          <Row label={t('settings.name')} value={info?.name} />
          <Row label={t('settings.osID')} value={info?.os_id} />
          <Row label={t('settings.agentOSVersion')} value={info?.os_version} />
          <Row label={t('settings.agnoVersion')} value={info?.agno_version} />
          <Row label={t('settings.authMode')} value={info?.auth_mode} />
          <Row
            label={t('settings.components')}
            value={t('settings.componentsValue', {
              agents: info?.agent_count ?? 0,
              teams: info?.team_count ?? 0,
              workflows: info?.workflow_count ?? 0
            })}
          />
          <Row label={t('settings.database')} value={config?.os_database} />
          <Row
            label={t('settings.mcp')}
            value={
              info?.mcp?.enabled
                ? t('settings.mcpEnabled', { path: info.mcp.path })
                : t('settings.mcpDisabled')
            }
          />
        </Panel>

        <Panel title={t('settings.appearance')}>
          <ThemePanel />
        </Panel>

        <Panel title={t('settings.access')}>
          <Row
            label={t('settings.controlPlaneLogin')}
            value={
              <span className={authed ? 'text-emerald-400' : 'text-faint'}>
                {authed ? t('settings.signedIn') : t('settings.noPassword')}
              </span>
            }
          />
          <Row
            label={t('settings.apiKey')}
            value={t('settings.apiKeyValue')}
          />
          <p className="mt-3 text-[11px] leading-relaxed text-faint">
            {t('settings.authNote')}
          </p>
          {authed && (
            <button
              onClick={logout}
              className="mt-3 flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-[12px] text-muted hover:bg-hover hover:text-fg"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('settings.logOut')}
            </button>
          )}
        </Panel>

        <Panel title={t('settings.authorization')}>
          <AuthPanel />
        </Panel>

        <Panel title={t('settings.servers')}>
          <div className="space-y-1.5">
            {servers.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-md border border-border-soft px-3 py-2"
              >
                <button
                  onClick={() => setActive(s.id)}
                  className="flex items-center gap-2 text-left"
                >
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      s.id === active.id ? 'bg-accent' : 'bg-faint'
                    )}
                  />
                  <span className="text-[13px] text-fg">{s.name}</span>
                  <span className="font-mono text-[11px] text-faint">{s.apiBase}</span>
                </button>
                {s.removable && (
                  <button
                    onClick={() => removeServer(s.id)}
                    className="rounded p-1 text-faint hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('common.name')}
              className="w-40 rounded-md border border-border bg-panel px-3 py-1.5 text-[12px] text-fg outline-none focus:border-accent"
            />
            <input
              value={base}
              onChange={(e) => setBase(e.target.value)}
              placeholder="https://os.example.com or /api"
              className="flex-1 rounded-md border border-border bg-panel px-3 py-1.5 font-mono text-[12px] text-fg outline-none focus:border-accent"
            />
            <button
              onClick={() => {
                if (name && base) {
                  addServer(name.trim(), base.trim())
                  setName('')
                  setBase('')
                }
              }}
              className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-[12px] font-medium text-black hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              {t('common.add')}
            </button>
          </div>
        </Panel>

        {interfaces.length > 0 && (
          <Panel title={t('settings.interfaces')}>
            {interfaces.map((i) => (
              <InterfaceRow key={i.route} type={i.type} route={i.route} />
            ))}
          </Panel>
        )}

        <Panel title={t('settings.databasesKnowledge')}>
          {(config?.databases ?? []).map((db) => (
            <Row key={db} label={t('settings.database')} value={db} />
          ))}
          {kbs.map((kb) => (
            <Row key={kb.id} label={t('settings.kb', { name: kb.name })} value={kb.table} />
          ))}
        </Panel>

        <Panel title={t('settings.availableModels')}>
          {(config?.available_models ?? []).length === 0 ? (
            <p className="text-[13px] text-faint">{t('settings.noneReported')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {config?.available_models?.map((m) => (
                <span
                  key={m.id}
                  className="rounded border border-border bg-inset px-2 py-1 font-mono text-[11px] text-muted"
                >
                  {m.id}
                  <span className="text-faint"> · {m.provider}</span>
                </span>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  )
}
