import httpx
import base64
import asyncio
from typing import List, Dict, Optional, Tuple
from dataclasses import dataclass
import re
import os

GITHUB_API = "https://api.github.com"

CODE_EXTENSIONS = {
    ".py", ".js", ".ts", ".tsx", ".jsx", ".java", ".go", ".rs", ".cpp",
    ".c", ".h", ".cs", ".rb", ".php", ".swift", ".kt", ".scala", ".r",
    ".sh", ".bash", ".yaml", ".yml", ".json", ".toml", ".sql", ".html",
    ".css", ".scss", ".vue", ".svelte",
    # Notebooks and docs (important for data science / analysis repos)
    ".ipynb", ".md", ".rst", ".txt",
}

SKIP_DIRS = {
    "node_modules", ".git", "__pycache__", ".next", "dist", "build",
    "vendor", "venv", ".venv", "env", "coverage", ".nyc_output",
    "target", "out", "bin", "obj", ".idea", ".vscode"
}

SKIP_FILES = {
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "poetry.lock",
    "Gemfile.lock", "go.sum", "Cargo.lock"
}


@dataclass
class RepoFile:
    path: str
    content: str
    language: str
    size: int


@dataclass
class RepoInfo:
    owner: str
    name: str
    full_name: str
    description: str
    default_branch: str
    stars: int
    language: str
    languages: Dict[str, int]
    files: List[RepoFile]
    total_files: int
    total_lines: int


def parse_github_url(url: str) -> Tuple[str, str]:
    url = url.strip().rstrip("/")
    patterns = [
        r"github\.com[/:]([^/]+)/([^/.\s]+?)(?:\.git)?$",
        r"^([^/]+)/([^/]+)$",
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1), match.group(2)
    raise ValueError(f"Invalid GitHub URL: {url}")


def detect_language(path: str) -> str:
    ext = "." + path.rsplit(".", 1)[-1].lower() if "." in path else ""
    lang_map = {
        ".py": "Python", ".js": "JavaScript", ".ts": "TypeScript",
        ".tsx": "TypeScript", ".jsx": "JavaScript", ".java": "Java",
        ".go": "Go", ".rs": "Rust", ".cpp": "C++", ".c": "C",
        ".cs": "C#", ".rb": "Ruby", ".php": "PHP", ".swift": "Swift",
        ".kt": "Kotlin", ".scala": "Scala", ".r": "R", ".sh": "Shell",
        ".yaml": "YAML", ".yml": "YAML", ".json": "JSON", ".sql": "SQL",
        ".html": "HTML", ".css": "CSS", ".vue": "Vue", ".svelte": "Svelte",
        ".ipynb": "Jupyter Notebook", ".md": "Markdown",
        ".rst": "reStructuredText", ".txt": "Text",
    }
    return lang_map.get(ext, "Unknown")


def _make_headers(token: Optional[str]) -> Dict:
    headers = {"Accept": "application/vnd.github.v3+json"}
    if token:
        headers["Authorization"] = f"token {token}"
    return headers


def _friendly_github_error(status: int, url: str) -> str:
    if status == 401:
        return (
            "GitHub API returned 401 Unauthorized. "
            "Your GITHUB_TOKEN in .env is invalid or expired. "
            "Remove it or replace it at https://github.com/settings/tokens"
        )
    if status == 403:
        return (
            "GitHub API rate limit exceeded (403). "
            "Add a GITHUB_TOKEN in backend/.env to raise limits to 5000 req/hour."
        )
    if status == 404:
        return "Repository not found (404). Check the URL is correct and the repo is public."
    return f"GitHub API error {status} for {url}"


async def _github_get(url: str, token: Optional[str]) -> Dict:
    """GET a GitHub API URL, auto-retrying without token on 401."""
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url, headers=_make_headers(token))
        if resp.status_code == 401 and token:
            resp = await client.get(url, headers=_make_headers(None))
        if not resp.is_success:
            raise ValueError(_friendly_github_error(resp.status_code, url))
        return resp.json()


async def fetch_repo_info(owner: str, repo: str, token: Optional[str] = None) -> Dict:
    return await _github_get(f"{GITHUB_API}/repos/{owner}/{repo}", token)


async def fetch_tree(owner: str, repo: str, branch: str, token: Optional[str] = None) -> List[Dict]:
    data = await _github_get(
        f"{GITHUB_API}/repos/{owner}/{repo}/git/trees/{branch}?recursive=1", token
    )
    return data.get("tree", [])


async def fetch_file_content(owner: str, repo: str, path: str, token: Optional[str] = None) -> Optional[str]:
    url = f"{GITHUB_API}/repos/{owner}/{repo}/contents/{path}"
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url, headers=_make_headers(token))
        if resp.status_code == 401 and token:
            resp = await client.get(url, headers=_make_headers(None))
        if not resp.is_success:
            return None
        data = resp.json()
        if data.get("encoding") == "base64":
            return base64.b64decode(data["content"]).decode("utf-8", errors="replace")
        return data.get("content", "")


def should_include_file(item: Dict) -> bool:
    if item.get("type") != "blob":
        return False
    path = item.get("path", "")
    filename = path.split("/")[-1]
    parts = path.split("/")
    if any(part in SKIP_DIRS for part in parts[:-1]):
        return False
    if filename in SKIP_FILES:
        return False
    if filename.startswith(".") and not filename.endswith((".env.example", ".env.sample")):
        return False
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in CODE_EXTENSIONS:
        return False
    size = item.get("size", 0)
    if size > 200_000 or size == 0:
        return False
    return True


async def fetch_repository(repo_url: str, max_files: int = 40, token: Optional[str] = None) -> RepoInfo:
    github_token = token or os.getenv("GITHUB_TOKEN")
    # Strip placeholder tokens that were never replaced
    if github_token and github_token.startswith("ghp_..."):
        github_token = None

    owner, repo_name = parse_github_url(repo_url)

    repo_data = await fetch_repo_info(owner, repo_name, github_token)
    default_branch = repo_data.get("default_branch", "main")

    tree = await fetch_tree(owner, repo_name, default_branch, github_token)
    eligible = [item for item in tree if should_include_file(item)]

    if not eligible:
        all_exts = {
            "." + i["path"].rsplit(".", 1)[-1].lower()
            for i in tree
            if i.get("type") == "blob" and "." in i.get("path", "")
        }
        raise ValueError(
            f"No reviewable files found in '{owner}/{repo_name}'. "
            f"File types present: {', '.join(sorted(all_exts)) or 'none'}. "
            "CodeLens AI supports: source code, Jupyter notebooks, Markdown, YAML, JSON, SQL, and more."
        )

    lang_priority = {
        "Python": 5, "TypeScript": 5, "JavaScript": 4, "Java": 5,
        "Go": 5, "Rust": 5, "C++": 4, "C": 4, "C#": 4,
        "Ruby": 4, "PHP": 3, "Swift": 4, "Kotlin": 4,
        "Jupyter Notebook": 4, "SQL": 3, "Markdown": 2,
    }

    def file_priority(item):
        lang = detect_language(item["path"])
        depth = item["path"].count("/")
        size_score = min(item.get("size", 0) / 5000, 5)
        return (lang_priority.get(lang, 2), -depth, size_score)

    eligible.sort(key=file_priority, reverse=True)
    selected = eligible[:max_files]

    sem = asyncio.Semaphore(10)

    async def fetch_with_sem(item):
        async with sem:
            content = await fetch_file_content(owner, repo_name, item["path"], github_token)
            return item, content

    results = await asyncio.gather(*[fetch_with_sem(item) for item in selected])

    files = []
    languages: Dict[str, int] = {}
    total_lines = 0

    for item, content in results:
        if content:
            lang = detect_language(item["path"])
            lines = content.count("\n")
            total_lines += lines
            languages[lang] = languages.get(lang, 0) + lines
            files.append(RepoFile(
                path=item["path"],
                content=content,
                language=lang,
                size=item.get("size", 0),
            ))

    return RepoInfo(
        owner=owner,
        name=repo_name,
        full_name=f"{owner}/{repo_name}",
        description=repo_data.get("description", "") or "",
        default_branch=default_branch,
        stars=repo_data.get("stargazers_count", 0),
        language=repo_data.get("language", "") or "",
        languages=languages,
        files=files,
        total_files=len(tree),
        total_lines=total_lines,
    )
