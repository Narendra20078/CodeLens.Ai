export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type ReviewCategory = 'security' | 'quality' | 'performance' | 'documentation' | 'best_practices';

export interface Issue {
  id: string;
  category: ReviewCategory;
  severity: Severity;
  title: string;
  description: string;
  file_path?: string;
  line_number?: number;
  code_snippet?: string;
  suggestion?: string;
  llm_source: string;
  confidence: number;
}

export interface AgentReport {
  agent_name: string;
  llm_model: string;
  category: ReviewCategory;
  score: number;
  issues: Issue[];
  summary: string;
  recommendations: string[];
  processing_time: number;
}

export interface ConsensusIssue {
  issue: Issue;
  agreeing_models: string[];
  consensus_score: number;
}

export interface FinalReport {
  repo_url: string;
  repo_name: string;
  repo_owner: string;
  default_branch: string;
  analysis_timestamp: string;
  overall_score: number;
  grade: string;
  category_scores: Record<string, number>;
  agent_reports: AgentReport[];
  executive_summary: string;
  consensus_issues: ConsensusIssue[];
  all_issues: Issue[];
  top_recommendations: string[];
  file_stats: {
    total_files_in_repo: number;
    files_analyzed: number;
    total_lines_analyzed: number;
    stars: number;
    description: string;
  };
  languages: Record<string, number>;
  total_processing_time: number;
}

export interface ProgressUpdate {
  stage: string;
  message: string;
  progress: number;
  agent_name?: string;
  completed: boolean;
  error?: string;
  report?: FinalReport;
}
