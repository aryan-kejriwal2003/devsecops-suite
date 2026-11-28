from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .db import Base, engine
from .routes import ingest, builds, metrics, waivers, stream

Base.metadata.create_all(bind=engine)  # swap for Alembic migrations later

app = FastAPI(title="DevSecOps Suite")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(ingest.router)
app.include_router(builds.router)
app.include_router(waivers.router)
app.include_router(metrics.router)
app.include_router(stream.router)


@app.get("/health")
def health():
    return {"ok": True}
