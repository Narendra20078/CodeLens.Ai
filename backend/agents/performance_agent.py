import time, uuid
from typing import List, Any
from .base_agent import BaseLLMAgent, GEMINI_FALLBACK_MODEL
from models import AgentReport, Issue, ReviewCategory, Severity

SYSTEM_PROMPT = """You are a performance engineering expert specializing in algorithmic complexity and scalability.
Even for efficient code, note complexity of key functions and suggest caching or async improvements."""

ANALYSIS_PROMPT = """Performance analysis for repository: {repo_name}

{code_chunks}

Return ONLY valid JSON (no markdown):
{{
  "score": <realistic 0-100>,
  "summary": "<2-3 sentence performance summary>",
  "issues": [
    {{"title":"<issue>","severity":"<high|medium|low|info>","description":"<detail with complexity>","file_path":"<path or null>","line_number":null,"code_snippet":"<code or null>","suggestion":"<optimized version>"}}
  ],
  "observations": ["<complexity note, scalability tip, or caching opportunity>"],
  "recommendations": ["<specific optimization>"]
}}
Rules: efficient code → score 80-95, issues=[], fill observations. Minor inefficiencies → 60-79. Serious → below 60."""


class PerformanceAgent(BaseLLMAgent):
    def __init__(self):
        super().__init__("Performance Optimizer", GEMINI_FALLBACK_MODEL, ReviewCategory.PERFORMANCE)

    async def analyze(self, files: List, repo_info: Any) -> AgentReport:
        start = time.time()
        chunks = self.chunk_files(files, 5000)
        all_issues, all_scores, all_summaries, all_recs, all_obs = [], [], [], [], []
        api_succeeded = False
        model_used = GEMINI_FALLBACK_MODEL

        for chunk in chunks[:4]:
            try:
                raw = await self.call_gemini(SYSTEM_PROMPT,
                    ANALYSIS_PROMPT.format(repo_name=repo_info.full_name, code_chunks=chunk))
                data = self.parse_json_response(raw)
                if data:
                    api_succeeded = True
                    if "score" in data: all_scores.append(float(data["score"]))
                    if "summary" in data: all_summaries.append(data["summary"])
                    for i in data.get("issues", []):
                        all_issues.append(self.create_issue(i, f"{self.name} (Gemini 2.0 Flash)"))
                    all_recs.extend(data.get("recommendations", []))
                    all_obs.extend(data.get("observations", []))
            except Exception as e:
                print(f"[PerformanceAgent] {e}")
                if "GOOGLE_API_KEY" in str(e):
                    all_issues.append(Issue(id=str(uuid.uuid4())[:8], category=self.category,
                        severity=Severity.INFO,
                        title="Performance analysis skipped — GOOGLE_API_KEY not set",
                        description="Add a free Google API key at https://aistudio.google.com/app/apikey to enable Gemini performance analysis.",
                        llm_source=self.name, confidence=1.0))

        if not api_succeeded:
            score, summary = 50.0, "Performance analysis failed — Gemini API unavailable."
        else:
            score = sum(all_scores) / len(all_scores) if all_scores else 75.0
            summary = " ".join(all_summaries[:2]) or "Performance analysis completed."

        for obs in all_obs[:5]:
            all_issues.append(Issue(id=str(uuid.uuid4())[:8], category=self.category,
                severity=Severity.INFO, title="Performance Observation", description=obs,
                llm_source=f"{self.name} (Gemini 2.0 Flash)", confidence=1.0))

        return AgentReport(agent_name=self.name, llm_model="Gemini 2.0 Flash", category=self.category,
            score=round(score, 1), issues=all_issues, summary=summary,
            recommendations=list(dict.fromkeys(all_recs))[:8],
            processing_time=round(time.time() - start, 2))
