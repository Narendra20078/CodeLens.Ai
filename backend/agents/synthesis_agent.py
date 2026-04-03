import time
import uuid
from typing import List, Any
from difflib import SequenceMatcher
from .base_agent import BaseLLMAgent
from models import AgentReport, FinalReport, ConsensusIssue, Issue, ReviewCategory
from datetime import datetime, timezone

SYNTHESIS_SYSTEM = """You are a principal engineer synthesizing code review feedback from multiple AI agents.
Produce a clear, prioritized executive summary. Identify the most critical issues, provide a balanced
assessment, and write actionable strategic recommendations for engineering leadership."""

SYNTHESIS_PROMPT = """Synthesize these code review reports for: {repo_name}

AGENT REPORTS:
{agent_summaries}

SCORES: Security={security_score} | Quality={quality_score} | Performance={performance_score} | Docs={doc_score} | Overall={overall_score}/100

TOP ISSUES:
{top_issues}

Return JSON only:
{{
  "executive_summary": "<3-4 paragraph comprehensive summary covering: overall health, critical findings, positives, strategic roadmap>",
  "top_recommendations": ["<highest priority rec>", "<second>", ...]
}}"""


def _similarity(a: str, b: str) -> float:
    return SequenceMatcher(None, a.lower(), b.lower()).ratio()


class SynthesisAgent(BaseLLMAgent):
    def __init__(self):
        super().__init__("Synthesis Engine", "claude-3-5-sonnet-20241022", ReviewCategory.QUALITY)

    async def analyze(self, files: List, repo_info: Any) -> AgentReport:
        """Not used directly — call synthesize() instead."""
        raise NotImplementedError("SynthesisAgent uses synthesize(), not analyze()")

    def find_consensus_issues(self, agent_reports: List[AgentReport]) -> List[ConsensusIssue]:
        all_issues: List[Issue] = []
        for r in agent_reports:
            all_issues.extend(r.issues)

        consensus = []
        used = set()

        for i, a in enumerate(all_issues):
            if a.id in used:
                continue
            agreeing = [a.llm_source]
            for j, b in enumerate(all_issues):
                if i == j or b.id in used:
                    continue
                if (a.category == b.category
                        and _similarity(a.title, b.title) > 0.6
                        and a.llm_source != b.llm_source):
                    agreeing.append(b.llm_source)
                    used.add(b.id)
            if len(agreeing) > 1:
                used.add(a.id)
                merged = Issue(
                    id=a.id, category=a.category, severity=a.severity,
                    title=a.title, description=a.description,
                    file_path=a.file_path, line_number=a.line_number,
                    code_snippet=a.code_snippet, suggestion=a.suggestion,
                    llm_source=", ".join(set(agreeing)),
                    confidence=min(1.0, len(agreeing) / 3),
                )
                consensus.append(ConsensusIssue(
                    issue=merged, agreeing_models=list(set(agreeing)),
                    consensus_score=min(1.0, len(agreeing) / 3),
                ))

        consensus.sort(key=lambda x: (
            -x.consensus_score,
            ["critical", "high", "medium", "low", "info"].index(x.issue.severity.value)
        ))
        return consensus

    def compute_overall_score(self, reports: List[AgentReport]) -> float:
        weights = {
            ReviewCategory.SECURITY: 0.35,
            ReviewCategory.QUALITY: 0.30,
            ReviewCategory.PERFORMANCE: 0.20,
            ReviewCategory.DOCUMENTATION: 0.15,
        }
        total, w_sum = 0.0, 0.0
        for r in reports:
            w = weights.get(r.category, 0.1)
            total += r.score * w
            w_sum += w
        return round(total / w_sum if w_sum else 70.0, 1)

    def score_to_grade(self, score: float) -> str:
        for threshold, grade in [(90,"A+"),(85,"A"),(80,"A-"),(75,"B+"),(70,"B"),(65,"B-"),(60,"C+"),(55,"C"),(50,"C-")]:
            if score >= threshold:
                return grade
        return "D"

    async def synthesize(self, agent_reports: List[AgentReport], repo_info: Any, total_time: float) -> FinalReport:
        start = time.time()
        overall_score = self.compute_overall_score(agent_reports)
        consensus_issues = self.find_consensus_issues(agent_reports)

        all_issues: List[Issue] = []
        for r in agent_reports:
            all_issues.extend(r.issues)
        all_issues.sort(key=lambda x: ["critical","high","medium","low","info"].index(x.severity.value))

        category_scores = {r.category.value: r.score for r in agent_reports}
        scores = {r.category: r.score for r in agent_reports}
        agent_summaries = "\n".join(f"- {r.agent_name} ({r.llm_model}): {r.score}/100 — {r.summary}" for r in agent_reports)
        top_issues_text = "\n".join(f"- [{i.severity.value.upper()}] {i.title} ({i.file_path or 'general'})" for i in all_issues[:10])

        data = {}
        try:
            raw, _ = await self.call_anthropic_with_fallback(SYNTHESIS_SYSTEM, SYNTHESIS_PROMPT.format(
                repo_name=repo_info.full_name,
                agent_summaries=agent_summaries,
                security_score=scores.get(ReviewCategory.SECURITY, "N/A"),
                quality_score=scores.get(ReviewCategory.QUALITY, "N/A"),
                performance_score=scores.get(ReviewCategory.PERFORMANCE, "N/A"),
                doc_score=scores.get(ReviewCategory.DOCUMENTATION, "N/A"),
                overall_score=overall_score,
                top_issues=top_issues_text,
            ))
            data = self.parse_json_response(raw)
        except Exception as e:
            print(f"[SynthesisAgent] {e}")

        exec_summary = data.get("executive_summary",
            f"CodeLens AI analyzed {repo_info.full_name} and assigned an overall score of "
            f"{overall_score}/100 (Grade: {self.score_to_grade(overall_score)}). "
            f"{len(all_issues)} issues were identified across security, quality, performance, and documentation.")

        top_recs = data.get("top_recommendations", [])
        if not top_recs:
            seen: set = set()
            for r in agent_reports:
                for rec in r.recommendations:
                    if rec not in seen:
                        seen.add(rec)
                        top_recs.append(rec)
            top_recs = top_recs[:8]

        return FinalReport(
            repo_url=f"https://github.com/{repo_info.full_name}",
            repo_name=repo_info.name,
            repo_owner=repo_info.owner,
            default_branch=repo_info.default_branch,
            analysis_timestamp=datetime.now(timezone.utc).isoformat(),
            overall_score=overall_score,
            grade=self.score_to_grade(overall_score),
            category_scores=category_scores,
            agent_reports=agent_reports,
            executive_summary=exec_summary,
            consensus_issues=consensus_issues,
            all_issues=all_issues,
            top_recommendations=top_recs,
            file_stats={
                "total_files_in_repo": repo_info.total_files,
                "files_analyzed": len(repo_info.files),
                "total_lines_analyzed": repo_info.total_lines,
                "stars": repo_info.stars,
                "description": repo_info.description,
            },
            languages=repo_info.languages,
            total_processing_time=round(total_time + (time.time() - start), 2),
        )
