import os
import time
import asyncio
from typing import Optional
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from models import ReviewRequest, FinalReport, ProgressUpdate
from github_fetcher import fetch_repository, parse_github_url
from agents import SecurityAgent, QualityAgent, PerformanceAgent, DocumentationAgent
from agents.synthesis_agent import SynthesisAgent

load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    print("CodeLens AI Backend ready.")
    yield


app = FastAPI(title="CodeLens AI", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def send_progress(ws: WebSocket, stage: str, message: str, progress: float, agent_name: Optional[str] = None):
    try:
        await ws.send_json(ProgressUpdate(
            stage=stage, message=message, progress=progress,
            agent_name=agent_name
        ).model_dump())
    except Exception:
        pass


@app.get("/health")
async def health():
    return {"status": "healthy", "service": "CodeLens AI"}


@app.get("/validate-repo")
async def validate_repo(url: str):
    try:
        owner, repo = parse_github_url(url)
        return {"valid": True, "owner": owner, "repo": repo}
    except ValueError as e:
        return {"valid": False, "error": str(e)}


@app.websocket("/ws/review")
async def websocket_review(websocket: WebSocket):
    await websocket.accept()

    try:
        data = await websocket.receive_json()
        request = ReviewRequest(**data)
    except Exception as e:
        await websocket.send_json({"stage": "error", "message": f"Invalid request: {e}",
                                   "progress": 0, "completed": True, "error": str(e)})
        await websocket.close()
        return

    global_start = time.time()

    try:
        await send_progress(websocket, "fetch", "Connecting to GitHub and fetching repository...", 5)

        try:
            repo_info = await fetch_repository(request.repo_url, max_files=request.max_files or 40)
        except Exception as e:
            await websocket.send_json({"stage": "error", "message": str(e),
                                       "progress": 0, "completed": True, "error": str(e)})
            return

        await send_progress(websocket, "fetch",
            f"Fetched {len(repo_info.files)} files ({repo_info.total_lines:,} lines) from {repo_info.full_name}", 15)

        async def run_agent(agent, stage, prog_start, prog_end):
            await send_progress(websocket, stage,
                f"Running {agent.name} using {agent.model}...", prog_start, agent_name=agent.name)
            report = await agent.analyze(repo_info.files, repo_info)
            await send_progress(websocket, stage,
                f"{agent.name} done — Score: {report.score}/100, {len(report.issues)} issues",
                prog_end, agent_name=agent.name)
            return report

        tasks = [
            run_agent(SecurityAgent(),     "security",      15, 40),
            run_agent(QualityAgent(),      "quality",       40, 60),
            run_agent(PerformanceAgent(),  "performance",   60, 78),
            run_agent(DocumentationAgent(),"documentation", 78, 92),
        ]
        agent_reports = await asyncio.gather(*tasks)

        await send_progress(websocket, "synthesis", "Synthesizing results with cross-model consensus...", 93)

        final_report = await SynthesisAgent().synthesize(
            list(agent_reports), repo_info, time.time() - global_start)

        await send_progress(websocket, "complete",
            f"Done! Score: {final_report.overall_score}/100 (Grade: {final_report.grade})", 100)

        await websocket.send_json({
            "stage": "result", "completed": True, "progress": 100,
            "message": "Review complete", "report": final_report.model_dump(),
        })

    except WebSocketDisconnect:
        pass
    except Exception as e:
        import traceback; traceback.print_exc()
        try:
            await websocket.send_json({"stage": "error", "message": f"Analysis failed: {e}",
                                       "progress": 0, "completed": True, "error": str(e)})
        except Exception:
            pass
    finally:
        try:
            await websocket.close()
        except Exception:
            pass


@app.post("/api/review", response_model=FinalReport)
async def review_sync(request: ReviewRequest):
    try:
        repo_info = await fetch_repository(request.repo_url, max_files=request.max_files or 30)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    start = time.time()
    agents = [SecurityAgent(), QualityAgent(), PerformanceAgent(), DocumentationAgent()]
    reports = await asyncio.gather(*[a.analyze(repo_info.files, repo_info) for a in agents])
    return await SynthesisAgent().synthesize(list(reports), repo_info, time.time() - start)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
