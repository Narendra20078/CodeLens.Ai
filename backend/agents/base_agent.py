import os
import json
import time
import asyncio
import uuid
from abc import ABC, abstractmethod
from typing import List, Optional, Dict, Any, Tuple
from openai import AsyncOpenAI
import anthropic
from google import genai as google_genai

from models import AgentReport, Issue, ReviewCategory, Severity

# Quota / billing error codes that warrant falling back to Gemini
_QUOTA_ERRORS = (429, 400)
_QUOTA_MSGS = ("quota", "billing", "credit", "insufficient_quota", "rate_limit", "overloaded")


def _is_quota_error(e: Exception) -> bool:
    msg = str(e).lower()
    return any(k in msg for k in _QUOTA_MSGS)


# Best available free Gemini model
GEMINI_FALLBACK_MODEL = "gemini-2.0-flash"


class BaseLLMAgent(ABC):
    def __init__(self, name: str, model: str, category: ReviewCategory):
        self.name = name
        self.model = model
        self.category = category
        self._openai_client: Optional[AsyncOpenAI] = None
        self._anthropic_client = None

    # ── low-level callers ─────────────────────────────────────────────

    def _get_openai_client(self) -> AsyncOpenAI:
        if not self._openai_client:
            key = os.getenv("OPENAI_API_KEY")
            if not key:
                raise ValueError("OPENAI_API_KEY not set in .env")
            self._openai_client = AsyncOpenAI(api_key=key)
        return self._openai_client

    def _get_anthropic_client(self):
        if not self._anthropic_client:
            key = os.getenv("ANTHROPIC_API_KEY")
            if not key:
                raise ValueError("ANTHROPIC_API_KEY not set in .env")
            self._anthropic_client = anthropic.AsyncAnthropic(api_key=key)
        return self._anthropic_client

    async def call_openai(self, system_prompt: str, user_prompt: str, model: str = None) -> str:
        client = self._get_openai_client()
        response = await client.chat.completions.create(
            model=model or self.model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user",   "content": user_prompt},
            ],
            temperature=0.2,
            max_tokens=4000,
        )
        return response.choices[0].message.content or ""

    async def call_anthropic(self, system_prompt: str, user_prompt: str, model: str = None) -> str:
        client = self._get_anthropic_client()
        response = await client.messages.create(
            model=model or self.model,
            max_tokens=4000,
            system=system_prompt,
            messages=[{"role": "user", "content": user_prompt}],
        )
        return response.content[0].text

    async def call_gemini(self, system_prompt: str, user_prompt: str, model: str = None) -> str:
        key = os.getenv("GOOGLE_API_KEY")
        if not key:
            raise ValueError("GOOGLE_API_KEY not set in .env")
        client = google_genai.Client(api_key=key)
        full_prompt = f"{system_prompt}\n\n{user_prompt}"

        def _sync_call():
            response = client.models.generate_content(
                model=model or GEMINI_FALLBACK_MODEL,
                contents=full_prompt,
                config={"temperature": 0.2, "max_output_tokens": 4000},
            )
            return response.text

        return await asyncio.to_thread(_sync_call)

    # ── smart callers with automatic Gemini fallback ──────────────────

    async def call_openai_with_fallback(self, system_prompt: str, user_prompt: str, model: str = None) -> Tuple[str, str]:
        """Returns (response_text, model_used)."""
        try:
            text = await self.call_openai(system_prompt, user_prompt, model)
            return text, model or self.model
        except Exception as e:
            if _is_quota_error(e):
                print(f"[{self.name}] OpenAI quota hit — falling back to Gemini: {e}")
                text = await self.call_gemini(system_prompt, user_prompt, GEMINI_FALLBACK_MODEL)
                return text, GEMINI_FALLBACK_MODEL
            raise

    async def call_anthropic_with_fallback(self, system_prompt: str, user_prompt: str, model: str = None) -> Tuple[str, str]:
        """Returns (response_text, model_used)."""
        try:
            text = await self.call_anthropic(system_prompt, user_prompt, model)
            return text, model or self.model
        except Exception as e:
            if _is_quota_error(e):
                print(f"[{self.name}] Anthropic quota hit — falling back to Gemini: {e}")
                text = await self.call_gemini(system_prompt, user_prompt, GEMINI_FALLBACK_MODEL)
                return text, GEMINI_FALLBACK_MODEL
            raise

    # ── utilities ─────────────────────────────────────────────────────

    def parse_json_response(self, text: str) -> Dict[str, Any]:
        text = text.strip()
        if text.startswith("```"):
            lines = text.split("\n")
            text = "\n".join(lines[1:-1]) if lines[-1].strip() == "```" else "\n".join(lines[1:])
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            start = text.find("{")
            end = text.rfind("}") + 1
            if start >= 0 and end > start:
                try:
                    return json.loads(text[start:end])
                except json.JSONDecodeError:
                    pass
        return {}

    def create_issue(self, data: Dict, llm_source: str) -> Issue:
        return Issue(
            id=str(uuid.uuid4())[:8],
            category=self.category,
            severity=Severity(data.get("severity", "medium").lower()),
            title=data.get("title", "Issue found"),
            description=data.get("description", ""),
            file_path=data.get("file_path"),
            line_number=data.get("line_number"),
            code_snippet=data.get("code_snippet"),
            suggestion=data.get("suggestion"),
            llm_source=llm_source,
        )

    def chunk_files(self, files: List, max_tokens_per_chunk: int = 6000) -> List[str]:
        chunks, current_chunk, current_size = [], [], 0
        for f in files:
            file_text = f"=== FILE: {f.path} ({f.language}) ===\n{f.content}\n"
            size = len(file_text.split())
            if current_size + size > max_tokens_per_chunk and current_chunk:
                chunks.append("\n".join(current_chunk))
                current_chunk, current_size = [file_text], size
            else:
                current_chunk.append(file_text)
                current_size += size
        if current_chunk:
            chunks.append("\n".join(current_chunk))
        return chunks

    @abstractmethod
    async def analyze(self, files: List, repo_info: Any) -> AgentReport:
        pass
