import sys
import os
from pathlib import Path

# Add backend directory to sys.path so it works whether called from root or backend/
backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

import uvicorn
from dotenv import load_dotenv

load_dotenv(backend_dir / ".env")
load_dotenv()

if __name__ == "__main__":
    env = os.getenv("ENVIRONMENT", "development").lower()
    default_host = "0.0.0.0" if env == "production" else "127.0.0.1"
    host = os.getenv("HOST", default_host)
    port = int(os.getenv("PORT", "8000"))
    is_dev = env == "development"

    print("============================================================")
    print("  Starting Pro Desk Geomak Enterprise API Server")
    print(f"  Environment: {env}")
    print(f"  Listening on http://{host}:{port}")
    print(f"  Interactive Swagger Docs: http://{host}:{port}/docs")
    print("============================================================")
    uvicorn.run("main:app", host=host, port=port, reload=is_dev)
