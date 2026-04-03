import { useState } from 'react'
import { motion } from 'framer-motion'
import { Github, Shield, Zap, FileCode2, BookOpen, ChevronRight, Cpu, Sparkles, AlertCircle } from 'lucide-react'

interface Props { onSubmit: (url: string) => void; error: string | null }

const EXAMPLES = [
  'https://github.com/tiangolo/fastapi',
  'https://github.com/pallets/flask',
  'https://github.com/expressjs/express',
]

const AGENTS = [
  { icon: Shield,   name: 'Security Sentinel',    model: 'GPT-4o',            color: 'from-red-500 to-orange-500',    bg: 'bg-red-500/10',    border: 'border-red-500/20',    desc: 'OWASP Top 10, secrets exposure, injection, auth flaws' },
  { icon: FileCode2,name: 'Quality Guardian',      model: 'Claude 3.5 Sonnet', color: 'from-indigo-400 to-purple-500', bg: 'bg-indigo-500/10', border: 'border-indigo-500/20', desc: 'SOLID principles, code smells, design patterns' },
  { icon: Zap,      name: 'Performance Optimizer', model: 'Gemini 1.5 Pro',    color: 'from-yellow-400 to-amber-500',  bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', desc: 'Complexity analysis, N+1 queries, memory leaks' },
  { icon: BookOpen, name: 'Doc Inspector',         model: 'GPT-4o-mini',       color: 'from-green-400 to-emerald-500', bg: 'bg-green-500/10',  border: 'border-green-500/20',  desc: 'Docstrings, README quality, type hints, comments' },
]

export default function HomePage({ onSubmit, error }: Props) {
  const [url, setUrl] = useState('')

  return (
    <div className="hero-bg min-h-screen">
      {/* Nav */}
      <nav className="border-b border-gray-800/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Cpu className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-white text-lg">CodeLens AI</span>
          </div>
          <span className="text-sm text-gray-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> Powered by 4 LLMs
          </span>
        </div>
      </nav>

      {/* Hero */}
      <div className="max-w-4xl mx-auto px-6 pt-20 pb-12 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-sm mb-8">
            <Sparkles className="w-3.5 h-3.5" /> Multi-LLM Ensemble Code Review
          </div>
          <h1 className="text-5xl sm:text-6xl font-extrabold text-white mb-6 leading-tight">
            AI-Powered Code Reviews<br />
            <span className="gradient-text">From 4 Expert Models</span>
          </h1>
          <p className="text-xl text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            Paste a GitHub repository URL and get a comprehensive review covering security,
            code quality, performance, and documentation — all in one structured report.
          </p>

          {/* Input */}
          <form onSubmit={(e) => { e.preventDefault(); if (url.trim()) onSubmit(url.trim()) }} className="max-w-2xl mx-auto mb-5">
            <div className="flex gap-3 p-2 bg-gray-900 border border-gray-700 rounded-2xl focus-within:border-indigo-500 transition-colors">
              <div className="flex items-center pl-3 text-gray-500"><Github className="w-5 h-5" /></div>
              <input
                type="text" value={url} onChange={(e) => setUrl(e.target.value)}
                placeholder="https://github.com/owner/repository"
                className="flex-1 bg-transparent text-white placeholder-gray-500 outline-none text-sm py-2 pr-2"
              />
              <button type="submit" disabled={!url.trim()}
                className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 text-sm">
                Analyze <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {error && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
              className="max-w-2xl mx-auto mb-5 flex items-start gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-300 text-sm text-left">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className="text-gray-600">Try:</span>
            {EXAMPLES.map((r) => (
              <button key={r} onClick={() => setUrl(r)}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white rounded-lg transition-colors font-mono text-xs">
                {r.replace('https://github.com/', '')}
              </button>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Agents */}
      <div className="max-w-4xl mx-auto px-6 pb-16">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <p className="text-center text-gray-600 text-xs uppercase tracking-widest mb-6">Your AI Review Team</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {AGENTS.map((a, i) => (
              <motion.div key={a.name} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.1 }}
                className={`p-5 rounded-2xl ${a.bg} border ${a.border} hover:scale-105 transition-transform duration-200`}>
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${a.color} flex items-center justify-center mb-4`}>
                  <a.icon className="w-5 h-5 text-white" />
                </div>
                <div className="font-semibold text-white text-sm mb-1">{a.name}</div>
                <div className="text-xs text-gray-500 mb-2 font-mono">{a.model}</div>
                <div className="text-xs text-gray-400 leading-relaxed">{a.desc}</div>
              </motion.div>
            ))}
          </div>

          <div className="p-6 bg-gray-900 border border-gray-800 rounded-2xl flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-white mb-1">Cross-Model Consensus Analysis</h3>
              <p className="text-sm text-gray-400 leading-relaxed">
                When multiple AI models independently flag the same issue, CodeLens AI marks it with higher
                confidence. This ensemble approach cuts false positives and surfaces what truly matters first.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
