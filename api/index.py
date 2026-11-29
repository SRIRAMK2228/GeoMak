import sys
from pathlib import Path
from urllib.parse import parse_qsl, urlencode

# Add backend directory to sys.path so Vercel Serverless Python resolves all modules cleanly
root_dir = Path(__file__).resolve().parent.parent
backend_dir = root_dir / "backend"
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from main import app as fastapi_app  # noqa: E402


class VercelPathNormalizerMiddleware:
    """
    Ensures that Vercel rewrite rules (/api/(.*) -> /api/index.py?__vercel_path=$1)
    always pass the exact original '/api/...' path to FastAPI across all Vercel Python runtimes.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") == "http":
            path = scope.get("path", "") or ""
            raw_qs = scope.get("query_string", b"").decode("utf-8", errors="ignore")
            qs_pairs = parse_qsl(raw_qs, keep_blank_values=True)

            vercel_subpath = None
            filtered_pairs = []
            for k, v in qs_pairs:
                if k == "__vercel_path":
                    vercel_subpath = v
                else:
                    filtered_pairs.append((k, v))

            if vercel_subpath is not None:
                clean_sub = vercel_subpath.lstrip("/")
                path = f"/api/{clean_sub}" if clean_sub else "/api"
                scope = dict(scope)
                scope["path"] = path
                scope["raw_path"] = path.encode("utf-8")
                scope["query_string"] = urlencode(filtered_pairs).encode("utf-8")
            elif path in ("/api/index.py", "/api/index"):
                scope = dict(scope)
                scope["path"] = "/api/health"
                scope["raw_path"] = b"/api/health"
            elif not path.startswith("/api/"):
                clean_sub = path.lstrip("/")
                fixed = f"/api/{clean_sub}"
                scope = dict(scope)
                scope["path"] = fixed
                scope["raw_path"] = fixed.encode("utf-8")

        await self.app(scope, receive, send)


app = VercelPathNormalizerMiddleware(fastapi_app)
