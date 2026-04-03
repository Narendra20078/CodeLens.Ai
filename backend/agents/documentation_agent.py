import time, uuid
from typing import List, Any
from .base_agent import BaseLLMAgent
from models import AgentReport, Issue, ReviewCategory, Severity

SYSTEM_PROMPT = """You are a technical writing expert evaluating documentation quality.
Even for well-documented code, identify specific gaps and provide example improvements."""

ANALYSIS_PROMPT = """Documentation review for repository: {repo_name}

{code_chunks}

Return ONLY valid JSON (no markdown):
{{
  "score": <realistic 0-100, 60 means ~40%% undocumented>,
  "summary": "<2-3 sentence documentation summary>",
  "issues": [
    {{"title":"<gap>","severity":"<high|medium|low|info>","description":"<what is missing>","file_path":"<path or null>","line_number":null,"code_snippet":"<undocumented code or null>","suggestion":"<example docstring>"}}
  ],
  "observations": ["<what is well documented or specific gap found>"],
  "recommendations": ["<specific documentation improvement>"]
}}
Rules: well-documented → score 80-95, issues=[], fill observations. Partially documented → 50-79. Largely undocumented → below 50."""


class DocumentationAgent(BaseLLMAgent):
    def __init__(self):
        super().__init__("Doc Inspector", "gpt-4o-mini", ReviewCategory.DOCUMENTATION)

    async def analyze(self, files: List, repo_info: Any) -> AgentReport:
        start = time.time()
        chunks = self.chunk_files(files, 5000)
        all_issues, all_scores, all_summaries, all_recs, all_obs = [], [], [], [], []
        api_succeeded = False
        model_used = "GPT-4o-mini"

        for chunk in chunks[:3]:
            try:
                raw, model_used = await self.call_openai_with_fallback(
                    SYSTEM_PROMPT,
                    ANALYSIS_PROMPT.format(repo_name=repo_info.full_name, code_chunks=chunk),
                    model="gpt-4o-mini"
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
                print(f"[DocumentationAgent] {e}")

        if not api_succeeded:
            all_issues.append(Issue(id=str(uuid.uuid4())[:8], category=self.category,
                severity=Severity.INFO, title="Documentation analysis unavailable",
                description="All LLM providers failed. Check API keys and billing in backend/.env.",
                llm_source=self.name, confidence=1.0))
            score, summary = 50.0, "Documentation analysis failed — all APIs unavailable."
        else:
            score = sum(all_scores) / len(all_scores) if all_scores else 65.0
            summary = " ".join(all_summaries[:2]) or "Documentation analysis completed."

        for obs in all_obs[:5]:
            all_issues.append(Issue(id=str(uuid.uuid4())[:8], category=self.category,
                severity=Severity.INFO, title="Documentation Observation", description=obs,
                llm_source=f"{self.name} ({model_used})", confidence=1.0))

        display_model = "GPT-4o-mini" if "gpt" in model_used.lower() else ("Gemini 2.0 Flash" if "gemini" in model_used.lower() else model_used)
        return AgentReport(agent_name=self.name, llm_model=display_model, category=self.category,
            score=round(score, 1), issues=all_issues, summary=summary,
            recommendations=list(dict.fromkeys(all_recs))[:8],
            processing_time=round(time.time() - start, 2))
