import time, uuid
from typing import List, Any
from .base_agent import BaseLLMAgent
from models import AgentReport, Issue, ReviewCategory, Severity

SYSTEM_PROMPT = """You are an elite application security engineer with expertise in OWASP Top 10 and secure coding.
Analyze code for: injection flaws, hardcoded secrets/API keys, broken auth, XSS, insecure configs, weak crypto.
Even for clean code provide observations and proactive hardening suggestions."""

ANALYSIS_PROMPT = """Security analysis for repository: {repo_name}

{code_chunks}

Return ONLY valid JSON (no markdown, no explanation outside JSON):
{{
  "score": <realistic 0-100, not a default value>,
  "summary": "<2-3 sentence security posture summary>",
  "issues": [
    {{"title":"<vuln>","severity":"<critical|high|medium|low|info>","description":"<detail>","file_path":"<path or null>","line_number":null,"code_snippet":"<code or null>","suggestion":"<fix>"}}
  ],
  "observations": ["<proactive hardening tip or positive observation>"],
  "recommendations": ["<actionable improvement>"]
}}
Rules: clean code → score 80-95, issues=[], fill observations. Minor issues → 60-79. Serious → below 60."""


class SecurityAgent(BaseLLMAgent):
    def __init__(self):
        super().__init__("Security Sentinel", "gpt-4o", ReviewCategory.SECURITY)

    async def analyze(self, files: List, repo_info: Any) -> AgentReport:
        start = time.time()
        chunks = self.chunk_files(files, 5000)
        all_issues, all_scores, all_summaries, all_recs, all_obs = [], [], [], [], []
        api_succeeded = False
        model_used = "GPT-4o"

        for chunk in chunks[:4]:
            try:
                raw, model_used = await self.call_openai_with_fallback(
                    SYSTEM_PROMPT,
                    ANALYSIS_PROMPT.format(repo_name=repo_info.full_name, code_chunks=chunk)
                )
                data = self.parse_json_response(raw)
                if data:
                    api_succeeded = True
                    if "score" in data: all_scores.append(float(data["score"]))
                    if "summary" in data: all_summaries.append(data["summary"])
                    for i in data.get("issues", []):
                        all_issues.append(self.create_issue(i, f"{self.name} ({model_used})"))
                    all_recs.extend(data.get("recommendations", []))
                    all_obs.extend(data.get("observations", []))
            except Exception as e:
                print(f"[SecurityAgent] {e}")

        if not api_succeeded:
            all_issues.append(Issue(id=str(uuid.uuid4())[:8], category=self.category,
                severity=Severity.INFO, title="Security analysis unavailable",
                description="All LLM providers failed. Check API keys and billing in backend/.env.",
                llm_source=self.name, confidence=1.0))
            score, summary = 50.0, "Security analysis failed — all APIs unavailable."
        else:
            score = sum(all_scores) / len(all_scores) if all_scores else 75.0
            summary = " ".join(all_summaries[:2]) or "Security analysis completed."

        for obs in all_obs[:5]:
            all_issues.append(Issue(id=str(uuid.uuid4())[:8], category=self.category,
                severity=Severity.INFO, title="Security Observation", description=obs,
                llm_source=f"{self.name} ({model_used})", confidence=1.0))

        display_model = "GPT-4o" if "gpt" in model_used.lower() else ("Gemini 2.0 Flash" if "gemini" in model_used.lower() else model_used)
        return AgentReport(agent_name=self.name, llm_model=display_model, category=self.category,
            score=round(score, 1), issues=all_issues, summary=summary,
            recommendations=list(dict.fromkeys(all_recs))[:8],
            processing_time=round(time.time() - start, 2))
