import { useState } from 'react'
import { motion } from 'framer-motion'
import { FinalReport, Issue, AgentReport, Severity } from '../types'
import { exportReportAsPdf } from '../utils/exportPdf'
import {
  Shield, FileCode2, Zap, BookOpen, Sparkles, Github,
  ChevronDown, ChevronUp, ExternalLink, RotateCcw,
  AlertTriangle, AlertCircle, Info, CheckCircle, XCircle,
  Clock, Files, Star, Code2, Download, Cpu, Loader2
} from 'lucide-react'
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts'

interface Props { report: FinalReport; onReset: () => void }

// separate hook to manage PDF export state
function usePdfExport(report: FinalReport) {
  const [exporting, setExporting] = useState(false)
  const handleExport = async () => {
    setExporting(true)
    try {
      await exportReportAsPdf(report)
    } finally {
      setExporting(false)
    }
  }
  return { exporting, handleExport }
}

const SEV = {
  critical: { color: 'text-red-400',    bg: 'bg-red-500/10',    border: 'border-red-500/30',    icon: XCircle,      label: 'Critical' },
  high:     { color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/30', icon: AlertCircle,  label: 'High'     },
  medium:   { color: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', icon: AlertTriangle,label: 'Medium'   },
  low:      { color: 'text-blue-400',   bg: 'bg-blue-500/10',   border: 'border-blue-500/30',   icon: Info,         label: 'Low'      },
  info:     { color: 'text-gray-400',   bg: 'bg-gray-500/10',   border: 'border-gray-500/30',   icon: Info,         label: 'Info'     },
}

const CAT = {
  security:      { icon: Shield,   color: 'from-red-500 to-orange-500',    label: 'Security',      text: 'text-red-400'    },
  quality:       { icon: FileCode2,color: 'from-indigo-400 to-purple-500', label: 'Code Quality',  text: 'text-indigo-400' },
  performance:   { icon: Zap,      color: 'from-yellow-400 to-amber-500',  label: 'Performance',   text: 'text-yellow-400' },
  documentation: { icon: BookOpen, color: 'from-green-400 to-emerald-500', label: 'Documentation', text: 'text-green-400'  },
  best_practices:{ icon: CheckCircle,color:'from-teal-400 to-cyan-500',    label: 'Best Practices',text: 'text-teal-400'   },
}

const GRADE_COLOR: Record<string,string> = {
  'A+':'text-emerald-400','A':'text-emerald-400','A-':'text-green-400',
  'B+':'text-blue-400','B':'text-blue-400','B-':'text-cyan-400',
  'C+':'text-yellow-400','C':'text-yellow-400','C-':'text-orange-400','D':'text-red-400',
}

function ScoreRing({ score, grade }: { score: number; grade: string }) {
  const r = 57, circ = 2 * Math.PI * r
  const fill = (score / 100) * circ
  const c = score >= 80 ? '#34d399' : score >= 60 ? '#60a5fa' : score >= 40 ? '#fbbf24' : '#f87171'
  return (
    <div className="relative flex items-center justify-center" style={{ width: 140, height: 140 }}>
      <svg width={140} height={140} className="-rotate-90">
        <circle cx={70} cy={70} r={r} fill="none" stroke="#1f2937" strokeWidth={10} />
        <motion.circle cx={70} cy={70} r={r} fill="none" stroke={c} strokeWidth={10} strokeLinecap="round"
          initial={{ strokeDasharray: `0 ${circ}` }}
          animate={{ strokeDasharray: `${fill} ${circ}` }}
          transition={{ duration: 1.5, ease: 'easeOut', delay: 0.3 }} />
      </svg>
      <div className="absolute text-center">
        <div className="text-3xl font-bold text-white">{score}</div>
        <div className={`text-sm font-bold ${GRADE_COLOR[grade] || 'text-gray-400'}`}>{grade}</div>
      </div>
    </div>
  )
}

function IssueCard({ issue, consensusModels }: { issue: Issue; consensusModels?: string[] }) {
  const [open, setOpen] = useState(false)
  const s = SEV[issue.severity] || SEV.info
  const c = CAT[issue.category] || CAT.quality
  const SIcon = s.icon
  return (
    <div className={`border ${s.border} ${s.bg} rounded-xl overflow-hidden`}>
      <button className="w-full p-4 text-left flex items-start gap-3 hover:bg-white/5 transition-colors" onClick={() => setOpen(!open)}>
        <SIcon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${s.color}`} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className={`text-xs px-2 py-0.5 rounded-full ${s.bg} ${s.color} border ${s.border} font-medium`}>{s.label}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full bg-gray-800 border border-gray-700 ${c.text} font-medium`}>{c.label}</span>
            {consensusModels && consensusModels.length > 1 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 font-medium flex items-center gap-1">
                <Sparkles className="w-3 h-3" />{consensusModels.length} models agree
              </span>
            )}
          </div>
          <div className="text-sm font-medium text-white">{issue.title}</div>
          {issue.file_path && <div className="text-xs text-gray-500 mt-0.5 font-mono">{issue.file_path}{issue.line_number ? `:${issue.line_number}` : ''}</div>}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-gray-500 flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />}
      </button>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-t border-gray-800 p-4 space-y-3">
          <p className="text-sm text-gray-300 leading-relaxed">{issue.description}</p>
          {issue.code_snippet && (
            <div>
              <div className="text-xs text-gray-500 mb-1 uppercase tracking-wider">Code</div>
              <pre className="bg-gray-950 border border-gray-800 rounded-lg p-3 text-xs font-mono text-gray-300 overflow-x-auto whitespace-pre-wrap">{issue.code_snippet}</pre>
            </div>
          )}
          {issue.suggestion && (
            <div>
              <div className="text-xs text-green-500 mb-1 uppercase tracking-wider flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Suggested Fix</div>
              <pre className="bg-green-950/30 border border-green-500/20 rounded-lg p-3 text-xs font-mono text-green-300 overflow-x-auto whitespace-pre-wrap">{issue.suggestion}</pre>
            </div>
          )}
          <div className="text-xs text-gray-600">Identified by: {issue.llm_source}</div>
        </motion.div>
      )}
    </div>
  )
}

function AgentCard({ report }: { report: AgentReport }) {
  const [open, setOpen] = useState(false)
  const c = CAT[report.category] || CAT.quality
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
      <button className="w-full p-5 text-left hover:bg-gray-800/50 transition-colors" onClick={() => setOpen(!open)}>
        <div className="flex items-center gap-4">
          <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${c.color} flex items-center justify-center flex-shrink-0`}>
            <c.icon className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-1">
              <span className="font-semibold text-white text-sm">{report.agent_name}</span>
              <span className="text-xs text-gray-500 font-mono">{report.llm_model}</span>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-400">
              <span className={`font-bold ${report.score>=80?'text-green-400':report.score>=60?'text-yellow-400':'text-red-400'}`}>Score: {report.score}/100</span>
              <span>{report.issues.length} issues</span>
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{report.processing_time}s</span>
            </div>
          </div>
          {open ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </div>
        <p className="text-xs text-gray-400 mt-3 leading-relaxed pl-14">{report.summary}</p>
      </button>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-t border-gray-800 p-5 space-y-4">
          {report.recommendations.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">Recommendations</h4>
              <ul className="space-y-2">
                {report.recommendations.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                    <CheckCircle className="w-3.5 h-3.5 text-green-400 mt-0.5 flex-shrink-0" />{r}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {report.issues.slice(0, 8).map(issue => <IssueCard key={issue.id} issue={issue} />)}
          {report.issues.length > 8 && <p className="text-xs text-gray-500 text-center">+{report.issues.length-8} more issues</p>}
        </motion.div>
      )}
    </div>
  )
}

type Tab = 'overview' | 'issues' | 'agents' | 'insights'

export default function ReportPage({ report, onReset }: Props) {
  const [tab, setTab] = useState<Tab>('overview')
  const [sevFilter, setSevFilter] = useState<Severity | 'all'>('all')
  const [catFilter, setCatFilter] = useState<string>('all')
  const { exporting, handleExport } = usePdfExport(report)

  const bySev = (['critical','high','medium','low','info'] as Severity[]).reduce((acc, s) => {
    acc[s] = report.all_issues.filter(i => i.severity === s).length; return acc
  }, {} as Record<Severity, number>)

  const radarData = Object.entries(report.category_scores).map(([k, v]) => ({
    subject: CAT[k as keyof typeof CAT]?.label || k, score: v, fullMark: 100
  }))

  const barData = Object.entries(report.languages).sort(([,a],[,b])=>b-a).slice(0,8).map(([lang,lines])=>({lang,lines}))

  const filtered = report.all_issues.filter(i =>
    (sevFilter === 'all' || i.severity === sevFilter) && (catFilter === 'all' || i.category === catFilter)
  )

  const TABS: {id:Tab;label:string;count?:number}[] = [
    {id:'overview',label:'Overview'},
    {id:'issues',label:'Issues',count:report.all_issues.length},
    {id:'agents',label:'Agent Reports',count:report.agent_reports.length},
    {id:'insights',label:'Consensus & Insights'},
  ]

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Header */}
      <div className="border-b border-gray-800 bg-gray-950/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={onReset} className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Cpu className="w-4 h-4 text-white" />
            </button>
            <a href={report.repo_url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-gray-300 hover:text-white text-sm font-mono transition-colors">
              <Github className="w-4 h-4" />{report.repo_owner}/{report.repo_name}<ExternalLink className="w-3 h-3 text-gray-600" />
            </a>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleExport}
              disabled={exporting}
              className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-sm text-gray-300 hover:text-white transition-colors disabled:opacity-60 disabled:cursor-wait"
            >
              {exporting
                ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /><span className="hidden sm:block">Generating PDF…</span></>
                : <><Download className="w-3.5 h-3.5" /><span className="hidden sm:block">Export PDF</span></>
              }
            </button>
            <button onClick={onReset}
              className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm text-white transition-colors">
              <RotateCcw className="w-3.5 h-3.5" /><span className="hidden sm:block">New Review</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Score hero */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="bg-gray-900 border border-gray-800 rounded-2xl p-8 mb-8">
          <div className="flex flex-col lg:flex-row items-start lg:items-center gap-8">
            <div className="flex items-center gap-8">
              <ScoreRing score={report.overall_score} grade={report.grade} />
              <div>
                <h1 className="text-2xl font-bold text-white mb-1">
                  {report.overall_score>=80?'Excellent':report.overall_score>=70?'Good':report.overall_score>=60?'Fair':'Needs Work'}
                </h1>
                <p className="text-gray-400 text-sm mb-4">Overall Code Health</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    {icon:Files,label:`${report.file_stats.files_analyzed} files`},
                    {icon:Code2,label:`${report.file_stats.total_lines_analyzed.toLocaleString()} lines`},
                    {icon:Clock,label:`${report.total_processing_time}s`},
                    {icon:Star,label:`${report.file_stats.stars.toLocaleString()} stars`},
                  ].map(({icon:Icon,label})=>(
                    <div key={label} className="flex items-center gap-1.5 text-xs text-gray-400 bg-gray-800 px-3 py-1.5 rounded-lg">
                      <Icon className="w-3.5 h-3.5 text-gray-500" />{label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
              {Object.entries(report.category_scores).map(([k, score]) => {
                const c = CAT[k as keyof typeof CAT]; if (!c) return null
                return (
                  <div key={k} className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-4 text-center">
                    <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${c.color} flex items-center justify-center mx-auto mb-2`}>
                      <c.icon className="w-4 h-4 text-white" />
                    </div>
                    <div className={`text-xl font-bold ${score>=80?'text-green-400':score>=60?'text-yellow-400':'text-red-400'}`}>{Math.round(score)}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{c.label}</div>
                  </div>
                )
              })}
            </div>
          </div>
        </motion.div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-gray-900 border border-gray-800 p-1 rounded-xl w-fit">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${tab===t.id?'bg-indigo-600 text-white':'text-gray-400 hover:text-white'}`}>
              {t.label}
              {t.count!==undefined && <span className={`text-xs px-1.5 py-0.5 rounded-md ${tab===t.id?'bg-white/20':'bg-gray-800'}`}>{t.count}</span>}
            </button>
          ))}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" /> Executive Summary
              </h3>
              <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">{report.executive_summary}</p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
                <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">Score Radar</h3>
                <ResponsiveContainer width="100%" height={240}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#1f2937" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#9ca3af', fontSize: 12 }} />
                    <Radar dataKey="score" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
                <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">Issues by Severity</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                  {(Object.entries(bySev) as [Severity,number][]).map(([sev,count]) => {
                    const s = SEV[sev]
                    return (
                      <div key={sev} className={`p-4 rounded-xl ${s.bg} border ${s.border} text-center`}>
                        <div className={`text-2xl font-bold ${s.color}`}>{count}</div>
                        <div className="text-xs text-gray-400 mt-1">{s.label}</div>
                      </div>
                    )
                  })}
                </div>
                {barData.length > 0 && (
                  <ResponsiveContainer width="100%" height={120}>
                    <BarChart data={barData} layout="vertical">
                      <XAxis type="number" tick={{ fill: '#6b7280', fontSize: 10 }} />
                      <YAxis type="category" dataKey="lang" tick={{ fill: '#9ca3af', fontSize: 11 }} width={90} />
                      <Tooltip contentStyle={{ backgroundColor:'#111827',border:'1px solid #374151',borderRadius:'8px' }} itemStyle={{ color:'#818cf8' }} />
                      <Bar dataKey="lines" radius={[0,4,4,0]}>
                        {barData.map((_,i) => <Cell key={i} fill={`hsl(${240+i*20},70%,65%)`} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">Top Recommendations</h3>
              <div className="space-y-3">
                {report.top_recommendations.map((rec,i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center flex-shrink-0 text-xs font-bold text-indigo-400">{i+1}</div>
                    <p className="text-sm text-gray-300 leading-relaxed">{rec}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* ISSUES */}
        {tab === 'issues' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="flex flex-wrap gap-2 mb-5">
              <div className="flex gap-1 bg-gray-900 border border-gray-800 p-1 rounded-lg">
                <button onClick={()=>setSevFilter('all')} className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${sevFilter==='all'?'bg-gray-700 text-white':'text-gray-500 hover:text-gray-300'}`}>All</button>
                {(['critical','high','medium','low','info'] as Severity[]).map(s=>(
                  <button key={s} onClick={()=>setSevFilter(s)} className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${sevFilter===s?'bg-gray-700 text-white':'text-gray-500 hover:text-gray-300'}`}>
                    {SEV[s].label} ({bySev[s]})
                  </button>
                ))}
              </div>
              <div className="flex gap-1 bg-gray-900 border border-gray-800 p-1 rounded-lg">
                <button onClick={()=>setCatFilter('all')} className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${catFilter==='all'?'bg-gray-700 text-white':'text-gray-500 hover:text-gray-300'}`}>All</button>
                {Object.entries(CAT).map(([k,c])=>(
                  <button key={k} onClick={()=>setCatFilter(k)} className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${catFilter===k?'bg-gray-700 text-white':'text-gray-500 hover:text-gray-300'}`}>{c.label}</button>
                ))}
              </div>
            </div>
            <div className="text-xs text-gray-500 mb-4">Showing {filtered.length} of {report.all_issues.length} issues</div>
            <div className="space-y-3">
              {filtered.length > 0
                ? filtered.map(i => <IssueCard key={i.id} issue={i} />)
                : <div className="text-center py-16 text-gray-600"><CheckCircle className="w-12 h-12 mx-auto mb-3 text-gray-700" /><p>No issues matching filters</p></div>
              }
            </div>
          </motion.div>
        )}

        {/* AGENTS */}
        {tab === 'agents' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <p className="text-sm text-gray-500 mb-4">Detailed findings from each specialized AI model.</p>
            {report.agent_reports.map(r => <AgentCard key={r.agent_name} report={r} />)}
          </motion.div>
        )}

        {/* INSIGHTS */}
        {tab === 'insights' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" /> Cross-Model Consensus Issues
              </h3>
              <p className="text-sm text-gray-500 mb-6">Issues independently identified by multiple AI models — highest confidence, prioritize these first.</p>
              {report.consensus_issues.length > 0
                ? <div className="space-y-3">{report.consensus_issues.map((ci,i) => <IssueCard key={i} issue={ci.issue} consensusModels={ci.agreeing_models} />)}</div>
                : <div className="text-center py-10 text-gray-600"><Sparkles className="w-10 h-10 mx-auto mb-3 text-gray-700" /><p className="text-sm">No consensus issues — models flagged different areas</p></div>
              }
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">Model Score Comparison</h3>
              <div className="space-y-4">
                {report.agent_reports.map(r => {
                  const c = CAT[r.category] || CAT.quality
                  return (
                    <div key={r.agent_name} className="flex items-center gap-4">
                      <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${c.color} flex items-center justify-center flex-shrink-0`}>
                        <c.icon className="w-4 h-4 text-white" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-sm text-white">{r.agent_name}</span>
                          <div className="flex items-center gap-3 text-xs">
                            <span className="font-mono text-gray-400">{r.llm_model}</span>
                            <span className={r.score>=80?'text-green-400':r.score>=60?'text-yellow-400':'text-red-400'}>{r.score}/100</span>
                          </div>
                        </div>
                        <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
                          <motion.div className={`h-full rounded-full bg-gradient-to-r ${c.color}`}
                            initial={{ width: 0 }} animate={{ width: `${r.score}%` }} transition={{ duration: 1, delay: 0.2 }} />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}
