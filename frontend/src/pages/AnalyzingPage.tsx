import { motion } from 'framer-motion'
import { ProgressUpdate } from '../types'
import { Shield, FileCode2, Zap, BookOpen, Cpu, Sparkles } from 'lucide-react'

interface Props { repoUrl: string; progress: ProgressUpdate | null }

const STAGES = [
  { key: 'fetch',         label: 'Fetching Repository',   icon: Cpu,      color: 'text-blue-400'   },
  { key: 'security',      label: 'Security Sentinel',     icon: Shield,   color: 'text-red-400'    },
  { key: 'quality',       label: 'Quality Guardian',      icon: FileCode2,color: 'text-indigo-400' },
  { key: 'performance',   label: 'Performance Optimizer', icon: Zap,      color: 'text-yellow-400' },
  { key: 'documentation', label: 'Doc Inspector',         icon: BookOpen, color: 'text-green-400'  },
  { key: 'synthesis',     label: 'Synthesis Engine',      icon: Sparkles, color: 'text-purple-400' },
]

const STAGE_IDX: Record<string, number> = { fetch:0, security:1, quality:2, performance:3, documentation:4, synthesis:5 }

export default function AnalyzingPage({ repoUrl, progress }: Props) {
  const pct = progress?.progress ?? 0
  const curIdx = STAGE_IDX[progress?.stage || 'fetch'] ?? 0
  const repoName = repoUrl.replace('https://github.com/', '')

  return (
    <div className="hero-bg min-h-screen flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-xl">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-sm mb-5">
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}>
              <Cpu className="w-3.5 h-3.5" />
            </motion.div>
            Analyzing with 4 AI Models
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Reviewing Your Code</h2>
          <p className="text-gray-500 text-sm font-mono truncate">{repoName}</p>
        </div>

        {/* Progress bar */}
        <div className="mb-8">
          <div className="flex justify-between text-xs text-gray-500 mb-2">
            <span>Progress</span>
            <span className="font-mono text-indigo-400">{Math.round(pct)}%</span>
          </div>
          <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
            <motion.div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full"
              initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.5 }} />
          </div>
        </div>

        {/* Stage list */}
        <div className="space-y-2 mb-8">
          {STAGES.map((s, idx) => {
            const isActive = curIdx === idx
            const isDone = curIdx > idx
            return (
              <motion.div key={s.key} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: idx * 0.05 }}
                className={`flex items-center gap-4 p-4 rounded-xl transition-all ${
                  isActive ? 'bg-indigo-500/10 border border-indigo-500/30' :
                  isDone   ? 'bg-gray-900/50 border border-gray-800' :
                             'opacity-40 border border-transparent'}`}>
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${isActive ? 'bg-indigo-500/20' : 'bg-gray-800'}`}>
                  {isDone ? (
                    <svg className="w-4 h-4 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : isActive ? (
                    <motion.div animate={{ scale: [1,1.2,1] }} transition={{ duration: 1.5, repeat: Infinity }}>
                      <s.icon className={`w-4 h-4 ${s.color}`} />
                    </motion.div>
                  ) : (
                    <s.icon className="w-4 h-4 text-gray-600" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium ${isActive || isDone ? 'text-white' : 'text-gray-600'}`}>{s.label}</div>
                  {isActive && progress?.message && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                      className="text-xs text-gray-400 mt-0.5 truncate">{progress.message}</motion.div>
                  )}
                  {isDone && <div className="text-xs text-green-500 mt-0.5">Completed</div>}
                </div>
                {isActive && (
                  <div className="flex gap-1">
                    {[0,1,2].map(i => (
                      <motion.div key={i} className="w-1.5 h-1.5 rounded-full bg-indigo-400"
                        animate={{ opacity: [0.3,1,0.3], scale: [0.8,1.2,0.8] }}
                        transition={{ duration: 1, repeat: Infinity, delay: i * 0.3 }} />
                    ))}
                  </div>
                )}
              </motion.div>
            )
          })}
        </div>

        <div className="text-center text-xs text-gray-600">All 4 models run in parallel for speed</div>
      </div>
    </div>
  )
}
