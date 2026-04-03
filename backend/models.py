from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from enum import Enum
from datetime import datetime


class Severity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    INFO = "info"


class ReviewCategory(str, Enum):
    SECURITY = "security"
    QUALITY = "quality"
    PERFORMANCE = "performance"
    DOCUMENTATION = "documentation"
    BEST_PRACTICES = "best_practices"


class Issue(BaseModel):
    id: str
    category: ReviewCategory
    severity: Severity
    title: str
    description: str
    file_path: Optional[str] = None
    line_number: Optional[int] = None
    code_snippet: Optional[str] = None
    suggestion: Optional[str] = None
    llm_source: str
    confidence: float = 1.0


class AgentReport(BaseModel):
    agent_name: str
    llm_model: str
    category: ReviewCategory
    score: float
    issues: List[Issue]
    summary: str
    recommendations: List[str]
    processing_time: float = 0.0


class ConsensusIssue(BaseModel):
    issue: Issue
    agreeing_models: List[str]
    consensus_score: float


class FinalReport(BaseModel):
    repo_url: str
    repo_name: str
    repo_owner: str
    default_branch: str
    analysis_timestamp: str
    overall_score: float
    grade: str
    category_scores: Dict[str, float]
    agent_reports: List[AgentReport]
    executive_summary: str
    consensus_issues: List[ConsensusIssue]
    all_issues: List[Issue]
    top_recommendations: List[str]
    file_stats: Dict[str, Any]
    languages: Dict[str, int]
    total_processing_time: float = 0.0


class ReviewRequest(BaseModel):
    repo_url: str
    max_files: Optional[int] = 40
    focus_areas: Optional[List[str]] = None


class ProgressUpdate(BaseModel):
    stage: str
    message: str
    progress: float
    agent_name: Optional[str] = None
    completed: bool = False
    error: Optional[str] = None
