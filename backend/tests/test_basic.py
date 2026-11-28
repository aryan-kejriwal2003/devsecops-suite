from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_docs_page_loads():
    assert client.get("/docs").status_code == 200

def test_openapi_schema_loads():
    response = client.get("/openapi.json")
    assert response.status_code == 200

def test_api_has_routes():
    paths = client.get("/openapi.json").json()["paths"]
    assert len(paths) > 0