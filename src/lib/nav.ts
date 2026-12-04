import type { LucideIcon } from 'lucide-react'
import {
  Home,
  MessageSquare,
  Play,
  ListTree,
  Brain,
  BookOpen,
  BarChart3,
  Blocks,
  ClipboardCheck,
  CalendarClock,
  GraduationCap,
  ShieldCheck,
  Server,
  Settings
} from 'lucide-react'

export interface NavItem {
  labelKey: string
  to: string
  icon: LucideIcon
  children?: { labelKey: string; to: string }[]
}

export const NAV: NavItem[] = [
  { labelKey: 'nav.home', to: '/', icon: Home },
  { labelKey: 'nav.chat', to: '/chat', icon: MessageSquare },
  { labelKey: 'nav.sessions', to: '/sessions', icon: Play },
  { labelKey: 'nav.traces', to: '/traces', icon: ListTree },
  {
    labelKey: 'nav.studio',
    to: '/studio/agents',
    icon: Blocks,
    children: [
      { labelKey: 'nav.studioAgents', to: '/studio/agents' },
      { labelKey: 'nav.studioTeams', to: '/studio/teams' },
      { labelKey: 'nav.studioWorkflows', to: '/studio/workflows' },
      { labelKey: 'nav.studioRegistry', to: '/studio/registry' }
    ]
  },
  {
    labelKey: 'nav.learning',
    to: '/learning/user-memories',
    icon: GraduationCap,
    children: [
      { labelKey: 'nav.learningUserMemories', to: '/learning/user-memories' },
      { labelKey: 'nav.learningUserProfiles', to: '/learning/user-profiles' },
      { labelKey: 'nav.learningEntityMemories', to: '/learning/entity-memories' },
      { labelKey: 'nav.learningSessionContext', to: '/learning/session-context' },
      { labelKey: 'nav.learningDecisionLogs', to: '/learning/decision-logs' }
    ]
  },
  { labelKey: 'nav.memory', to: '/memory', icon: Brain },
  { labelKey: 'nav.knowledge', to: '/knowledge', icon: BookOpen },
  { labelKey: 'nav.metrics', to: '/metrics', icon: BarChart3 },
  { labelKey: 'nav.evaluations', to: '/evaluations', icon: ClipboardCheck },
  { labelKey: 'nav.approvals', to: '/approvals', icon: ShieldCheck },
  { labelKey: 'nav.scheduler', to: '/scheduler', icon: CalendarClock },
  {
    labelKey: 'nav.manageOS',
    to: '/manage/service-accounts',
    icon: Server,
    children: [
      { labelKey: 'nav.serviceAccounts', to: '/manage/service-accounts' },
      { labelKey: 'nav.databases', to: '/manage/databases' }
    ]
  },
  { labelKey: 'nav.settings', to: '/settings', icon: Settings }
]
