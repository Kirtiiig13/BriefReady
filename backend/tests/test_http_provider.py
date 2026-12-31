"""Full API -> worker -> HTTP -> structured provider -> SQL round trip on loopback only."""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from pydantic import SecretStr

from app.core.config import settings
from tests.fixtures_ai import item


def test_http_pipeline(client, monkeypatch):
    calls = []
    payloads = {
        "Extraction": {
            "items": [
                item("a portfolio", "deliverable"),
                item("Hosting owner", "responsibility", "missing"),
            ]
        },
        "Interview": {
            "questions": [
                {
                    "index": 1,
                    "question": "Who will arrange hosting?",
                    "priority": "high",
                    "category": "responsibilities",
                }
            ]
        },
        "Review": {
            "conflict": False,
            "reason": "",
            "followup": "When will you grant access?",
            "category": "timeline",
            "priority": "medium",
        },
    }

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def respond(self, body):
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(body).encode())

        def do_GET(self):
            assert self.path == "/v1/models"
            self.respond({"data": [{"id": "test-only"}]})

        def do_POST(self):
            assert self.path == "/v1/chat/completions"
            assert self.headers["Authorization"] == "Bearer fixture"
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            assert body["model"] == "test-only"
            schema = body["response_format"]["json_schema"]
            assert schema["strict"] and not schema["schema"]["additionalProperties"]
            calls.append(schema["name"])
            self.respond(
                {
                    "choices": [
                        {
                            "finish_reason": "stop",
                            "message": {"content": json.dumps(payloads[calls[-1]])},
                        }
                    ]
                }
            )

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            monkeypatch.setenv("NO_PROXY", "127.0.0.1")
            monkeypatch.setenv("no_proxy", "127.0.0.1")
            monkeypatch.setattr(
                settings, "ai_base_url", f"http://127.0.0.1:{server.server_port}/v1"
            )
            monkeypatch.setattr(settings, "ai_provider", "compatible")
            monkeypatch.setattr(settings, "ai_model", "test-only")
            monkeypatch.setattr(settings, "ai_api_key", SecretStr("fixture"))
            assert client.post("/api/v1/ai/check").json()["available"]
            url = "/api/v1/projects"
            project = client.post(
                url, json={"name": "Artwork", "original_request": "Make a portfolio"}
            ).json()
            runs = url + "/" + project["id"] + "/analyses"
            queued = client.post(
                runs, json={"consent": True, "project_version": project["version"]}
            ).json()
            result = runs + "/" + queued["id"]
            data = client.get(result).json()
            assert data["status"] == "completed"
            assert data["findings"][0]["text"] == "a portfolio"
            qpath = result + "/questions/" + data["questions"][0]["id"]
            saved = client.patch(
                qpath,
                json={
                    "sequence": data["sequence"],
                    "state": "answered",
                    "text": "Client",
                    "client_confirmed": True,
                },
            ).json()
            reviewed = client.post(
                qpath + "/follow-up", json={"sequence": saved["sequence"], "consent": True}
            ).json()
            assert reviewed["questions"][-1]["text"] == "When will you grant access?"
            assert calls == list(payloads)
        finally:
            server.shutdown()
            thread.join()
