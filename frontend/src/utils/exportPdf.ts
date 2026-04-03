import jsPDF from 'jspdf'
import { FinalReport } from '../types'

const SEV_COLORS: Record<string, [number, number, number]> = {
  critical: [239, 68,  68 ],
  high:     [249, 115, 22 ],
  medium:   [234, 179, 8  ],
  low:      [96,  165, 250],
  info:     [156, 163, 175],
}

const CAT_LABELS: Record<string, string> = {
  security: 'Security', quality: 'Code Quality',
  performance: 'Performance', documentation: 'Documentation',
  best_practices: 'Best Practices',
}

function addWrappedText(
  doc: jsPDF, text: string, x: number, y: number,
  maxWidth: number, lineHeight: number
): number {
  const lines = doc.splitTextToSize(text, maxWidth)
  doc.text(lines, x, y)
  return y + lines.length * lineHeight
}

function checkPageBreak(doc: jsPDF, y: number, needed = 20): number {
  if (y + needed > 275) {
    doc.addPage()
    return 20
  }
  return y
}

export async function exportReportAsPdf(report: FinalReport): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const W = 210, margin = 15, contentW = W - margin * 2
  let y = margin

  // ── Cover page ───────────────────────────────────────────────────
  // Header bar
  doc.setFillColor(79, 70, 229)
  doc.rect(0, 0, W, 45, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFontSize(22)
  doc.setFont('helvetica', 'bold')
  doc.text('CodeLens AI', margin, 18)
  doc.setFontSize(11)
  doc.setFont('helvetica', 'normal')
  doc.text('Multi-LLM Automated Code Review Report', margin, 26)
  doc.setFontSize(9)
  doc.text(`Generated: ${new Date(report.analysis_timestamp).toLocaleString()}`, margin, 34)

  y = 55

  // Repo info
  doc.setTextColor(30, 30, 30)
  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.text(`${report.repo_owner} / ${report.repo_name}`, margin, y); y += 8

  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 100, 100)
  doc.text(report.repo_url, margin, y); y += 12

  // Score box
  const gradeColor = report.overall_score >= 80 ? [52, 211, 153]
    : report.overall_score >= 60 ? [96, 165, 250] : [248, 113, 113]
  doc.setFillColor(...(gradeColor as [number,number,number]))
  doc.roundedRect(margin, y, 50, 28, 4, 4, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(28)
  doc.setFont('helvetica', 'bold')
  doc.text(String(report.overall_score), margin + 8, y + 17)
  doc.setFontSize(11)
  doc.text(`Grade: ${report.grade}`, margin + 28, y + 17)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  doc.text('Overall Score', margin + 10, y + 24)

  // Category scores beside the main box
  const cats = Object.entries(report.category_scores)
  const boxW = (contentW - 55) / Math.max(cats.length, 1)
  cats.forEach(([cat, score], i) => {
    const bx = margin + 55 + i * boxW
    const c: [number,number,number] = score >= 80 ? [52,211,153] : score >= 60 ? [96,165,250] : [248,113,113]
    doc.setFillColor(245, 245, 250)
    doc.roundedRect(bx, y, boxW - 3, 28, 3, 3, 'F')
    doc.setTextColor(...c)
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text(String(Math.round(score)), bx + 4, y + 15)
    doc.setTextColor(100, 100, 100)
    doc.setFontSize(7)
    doc.setFont('helvetica', 'normal')
    doc.text(CAT_LABELS[cat] || cat, bx + 3, y + 24)
  })

  y += 36

  // Stats row
  doc.setFillColor(245, 245, 250)
  doc.rect(margin, y, contentW, 12, 'F')
  doc.setTextColor(80, 80, 80)
  doc.setFontSize(8)
  const stats = [
    `Files analyzed: ${report.file_stats.files_analyzed}`,
    `Lines of code: ${report.file_stats.total_lines_analyzed.toLocaleString()}`,
    `Total issues: ${report.all_issues.length}`,
    `Analysis time: ${report.total_processing_time}s`,
    `Stars: ${report.file_stats.stars}`,
  ]
  stats.forEach((s, i) => doc.text(s, margin + 4 + i * 38, y + 8))
  y += 18

  // ── Executive Summary ────────────────────────────────────────────
  doc.setFillColor(79, 70, 229)
  doc.rect(margin, y, contentW, 7, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.text('Executive Summary', margin + 3, y + 5)
  y += 11

  doc.setTextColor(40, 40, 40)
  doc.setFontSize(8.5)
  doc.setFont('helvetica', 'normal')
  y = addWrappedText(doc, report.executive_summary, margin, y, contentW, 5)
  y += 8

  // ── Top Recommendations ──────────────────────────────────────────
  y = checkPageBreak(doc, y, 30)
  doc.setFillColor(79, 70, 229)
  doc.rect(margin, y, contentW, 7, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.text('Top Recommendations', margin + 3, y + 5)
  y += 11

  report.top_recommendations.slice(0, 8).forEach((rec, i) => {
    y = checkPageBreak(doc, y, 12)
    doc.setFillColor(237, 233, 254)
    doc.circle(margin + 4, y + 2, 3, 'F')
    doc.setTextColor(79, 70, 229)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'bold')
    doc.text(String(i + 1), margin + 2.8, y + 3.5)
    doc.setTextColor(40, 40, 40)
    doc.setFont('helvetica', 'normal')
    y = addWrappedText(doc, rec, margin + 10, y + 1, contentW - 12, 4.5)
    y += 2
  })
  y += 6

  // ── Issues ───────────────────────────────────────────────────────
  const realIssues = report.all_issues.filter(i => i.severity !== 'info')
  const observations = report.all_issues.filter(i => i.severity === 'info')

  if (realIssues.length > 0) {
    y = checkPageBreak(doc, y, 15)
    doc.setFillColor(79, 70, 229)
    doc.rect(margin, y, contentW, 7, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(`Issues Found (${realIssues.length})`, margin + 3, y + 5)
    y += 11

    realIssues.slice(0, 30).forEach(issue => {
      y = checkPageBreak(doc, y, 18)
      const sc = SEV_COLORS[issue.severity] || [156, 163, 175]
      doc.setFillColor(...(sc as [number,number,number]))
      doc.roundedRect(margin, y, contentW, 6, 1, 1, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(8)
      doc.setFont('helvetica', 'bold')
      doc.text(`[${issue.severity.toUpperCase()}] ${issue.title}`, margin + 3, y + 4.3)
      if (issue.file_path) {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.text(issue.file_path, W - margin - 3, y + 4.3, { align: 'right' })
      }
      y += 8

      doc.setTextColor(50, 50, 50)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      y = addWrappedText(doc, issue.description, margin + 3, y, contentW - 6, 4.5)

      if (issue.suggestion) {
        y = checkPageBreak(doc, y, 10)
        doc.setTextColor(22, 163, 74)
        doc.setFontSize(7.5)
        doc.setFont('helvetica', 'bold')
        doc.text('Suggestion:', margin + 3, y + 4); y += 4
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(30, 100, 60)
        y = addWrappedText(doc, issue.suggestion, margin + 5, y, contentW - 10, 4)
      }
      y += 5
    })
  }

  // ── Observations ─────────────────────────────────────────────────
  if (observations.length > 0) {
    y = checkPageBreak(doc, y, 15)
    doc.setFillColor(79, 70, 229)
    doc.rect(margin, y, contentW, 7, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text(`Observations & Improvement Areas (${observations.length})`, margin + 3, y + 5)
    y += 11

    observations.slice(0, 20).forEach(obs => {
      y = checkPageBreak(doc, y, 12)
      doc.setFillColor(243, 244, 246)
      doc.roundedRect(margin, y, contentW, 5.5, 1, 1, 'F')
      doc.setTextColor(79, 70, 229)
      doc.setFontSize(7.5)
      doc.setFont('helvetica', 'bold')
      doc.text('►', margin + 2, y + 3.8)
      doc.setTextColor(50, 50, 50)
      doc.setFont('helvetica', 'normal')
      const label = obs.title.replace('Observation', '').replace(/^\s*[-—]\s*/, '').trim()
      doc.text(label || obs.title, margin + 7, y + 3.8)
      y += 7
      doc.setFontSize(8)
      y = addWrappedText(doc, obs.description, margin + 5, y, contentW - 8, 4.5)
      y += 3
    })
  }

  // ── Agent Reports ─────────────────────────────────────────────────
  doc.addPage()
  y = 20
  doc.setFillColor(79, 70, 229)
  doc.rect(0, 0, W, 14, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.text('Agent Reports — Per-Model Analysis', margin, 10)
  y = 22

  report.agent_reports.forEach(agent => {
    y = checkPageBreak(doc, y, 25)
    const sc: [number,number,number] = agent.score >= 80 ? [52,211,153] : agent.score >= 60 ? [96,165,250] : [248,113,113]
    doc.setFillColor(245, 245, 250)
    doc.roundedRect(margin, y, contentW, 14, 3, 3, 'F')
    doc.setFillColor(...sc)
    doc.roundedRect(margin, y, 16, 14, 3, 3, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text(String(agent.score), margin + 2, y + 9)
    doc.setTextColor(30, 30, 30)
    doc.setFontSize(9)
    doc.text(agent.agent_name, margin + 20, y + 6)
    doc.setTextColor(100, 100, 100)
    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'normal')
    doc.text(`${agent.llm_model}  •  ${agent.issues.length} issues  •  ${agent.processing_time}s`, margin + 20, y + 11)
    y += 17

    doc.setTextColor(50, 50, 50)
    doc.setFontSize(8)
    y = addWrappedText(doc, agent.summary, margin + 2, y, contentW - 4, 4.5)

    if (agent.recommendations.length > 0) {
      y += 3
      doc.setTextColor(79, 70, 229)
      doc.setFontSize(7.5)
      doc.setFont('helvetica', 'bold')
      doc.text('Recommendations:', margin + 2, y); y += 4
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(60, 60, 60)
      agent.recommendations.forEach(r => {
        y = checkPageBreak(doc, y, 8)
        y = addWrappedText(doc, `• ${r}`, margin + 4, y, contentW - 8, 4.5)
      })
    }
    y += 8
  })

  // ── Footer on every page ──────────────────────────────────────────
  const pageCount = doc.getNumberOfPages()
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p)
    doc.setFillColor(245, 245, 250)
    doc.rect(0, 287, W, 10, 'F')
    doc.setTextColor(150, 150, 150)
    doc.setFontSize(7)
    doc.setFont('helvetica', 'normal')
    doc.text('Generated by CodeLens AI — Multi-LLM Code Review Platform', margin, 293)
    doc.text(`Page ${p} of ${pageCount}`, W - margin, 293, { align: 'right' })
  }

  const filename = `codelens-${report.repo_owner}-${report.repo_name}-${new Date().toISOString().split('T')[0]}.pdf`
  doc.save(filename)
}
