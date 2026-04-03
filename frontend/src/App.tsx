import { useState } from 'react'
import { FinalReport, ProgressUpdate } from './types'
import HomePage from './pages/HomePage'
import AnalyzingPage from './pages/AnalyzingPage'
import ReportPage from './pages/ReportPage'

type AppState = 'home' | 'analyzing' | 'report'

export default function App() {
  const [state, setState] = useState<AppState>('home')
  const [repoUrl, setRepoUrl] = useState('')
  const [progress, setProgress] = useState<ProgressUpdate | null>(null)
  const [report, setReport] = useState<FinalReport | null>(null)
  const [error, setError] = useState<string | null>(null)

  const startReview = (url: string) => {
    setRepoUrl(url)
    setError(null)
    setReport(null)
    setProgress(null)
    setState('analyzing')

    const ws = new WebSocket('ws://localhost:8000/ws/review')

    ws.onopen = () => ws.send(JSON.stringify({ repo_url: url, max_files: 40 }))

    ws.onmessage = (event) => {
      const update: ProgressUpdate = JSON.parse(event.data)
      setProgress(update)
      if (update.stage === 'result' && update.report) {
        setReport(update.report)
        setState('report')
      } else if (update.stage === 'error') {
        setError(update.error || 'An error occurred')
        setState('home')
      }
    }

    ws.onerror = () => {
      setError('Failed to connect to analysis server. Make sure the backend is running on port 8000.')
      setState('home')
    }
  }

  const reset = () => {
    setState('home')
    setReport(null)
    setProgress(null)
    setError(null)
    setRepoUrl('')
  }

  return (
    <div className="min-h-screen bg-gray-950">
      {state === 'home' && <HomePage onSubmit={startReview} error={error} />}
      {state === 'analyzing' && <AnalyzingPage repoUrl={repoUrl} progress={progress} />}
      {state === 'report' && report && <ReportPage report={report} onReset={reset} />}
    </div>
  )
}
