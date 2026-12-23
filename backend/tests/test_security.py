"""Comprehensive Security Verification Test Suite for MultiDecode."""

from __future__ import annotations

import uuid

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.security.audit_logger import clear_security_events, get_security_events
from app.security.auth import SESSION_COOKIE_NAME, reset_auth_security_state
from app.security.rate_limit import reset_rate_limiter

TEST_ADMIN_KEY = "MultiDecode#StrongAdminKey!2026"


@pytest.fixture(autouse=True)
def clean_security_env(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SECRET_KEY", raising=False)
    monkeypatch.setenv("ADMIN_ACCESS_KEY", TEST_ADMIN_KEY)
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173,https://multi-decode.vercel.app")
    reset_rate_limiter()
    reset_auth_security_state()
    clear_security_events()


def test_security_headers_and_search_engine_protection():
    client = TestClient(app)

    r_health = client.get("/api/health")
    assert r_health.status_code == 200
    headers = {k.lower(): v for k, v in r_health.headers.items()}
    assert headers["x-content-type-options"] == "nosniff"
    assert headers["x-frame-options"] == "DENY"
    assert headers["referrer-policy"] == "no-referrer"
    assert "frame-ancestors 'none'" in headers["content-security-policy"]
    assert "noindex" in headers["x-robots-tag"]
    assert "nofollow" in headers["x-robots-tag"]
    assert "permissions-policy" in headers

    r_robots = client.get("/robots.txt")
    assert r_robots.status_code == 200
    assert "User-agent: *" in r_robots.text
    assert "Disallow: /" in r_robots.text


def test_fail_closed_when_admin_key_unconfigured(monkeypatch):
    monkeypatch.delenv("ADMIN_ACCESS_KEY", raising=False)
    monkeypatch.delenv("ADMIN_PASSWORD_HASH", raising=False)
    client = TestClient(app)

    r_del = client.delete(f"/api/history/{uuid.uuid4()}")
    assert r_del.status_code == 403

    r_sec = client.get("/api/security/events")
    assert r_sec.status_code == 403


def test_auth_bypass_and_forged_cookie_rejected():
    client = TestClient(app)

    # No session -> 401
    assert client.get("/api/security/events").status_code == 401
    assert client.delete(f"/api/history/{uuid.uuid4()}").status_code == 401

    # Tampered/forged session cookie -> 401
    client.cookies.set(SESSION_COOKIE_NAME, "eyJyb2xlIjoiYWRtaW4ifQ.forgedsignature123")
    assert client.get("/api/security/events").status_code == 401
    assert client.delete(f"/api/history/{uuid.uuid4()}").status_code == 401


def test_auth_httponly_cookie_and_session_revocation():
    client = TestClient(app)

    r_login = client.post("/api/auth/login", json={"access_key": TEST_ADMIN_KEY})
    assert r_login.status_code == 200
    assert r_login.json()["authenticated"] is True

    set_cookie = r_login.headers.get("set-cookie", "").lower()
    assert SESSION_COOKIE_NAME in set_cookie
    assert "httponly" in set_cookie

    saved_token = client.cookies.get(SESSION_COOKIE_NAME)
    assert saved_token

    # Admin endpoint works while logged in
    r_events = client.get("/api/security/events")
    assert r_events.status_code == 200
    assert "events" in r_events.json()

    # Logout revokes token
    r_out = client.post("/api/auth/logout")
    assert r_out.status_code == 200

    # Replaying revoked cookie must fail (prevents session replay/hijacking after logout)
    client.cookies.set(SESSION_COOKIE_NAME, saved_token)
    assert client.get("/api/security/events").status_code == 401


def test_csrf_protection_blocks_untrusted_origin_and_missing_header():
    client = TestClient(app)
    assert client.post("/api/auth/login", json={"access_key": TEST_ADMIN_KEY}).status_code == 200

    # Untrusted cross-site Origin
    r_evil = client.delete(
        f"/api/history/{uuid.uuid4()}",
        headers={
            "Origin": "https://evil-attacker.example",
            "X-Requested-With": "MultiDecode-Client",
        },
    )
    assert r_evil.status_code == 403

    # Trusted Origin but missing anti-CSRF header
    r_no_hdr = client.delete(
        f"/api/history/{uuid.uuid4()}",
        headers={"Origin": "https://multi-decode.vercel.app"},
    )
    assert r_no_hdr.status_code == 403

    # Trusted Origin WITH anti-CSRF header passes CSRF (returns 404 because UUID doesn't exist)
    r_ok = client.delete(
        f"/api/history/{uuid.uuid4()}",
        headers={
            "Origin": "https://multi-decode.vercel.app",
            "X-Requested-With": "MultiDecode-Client",
        },
    )
    assert r_ok.status_code == 404


def test_brute_force_lockout_and_no_secret_in_logs(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_LOGIN_PER_MIN", "20")
    client = TestClient(app)
    wrong_pw = "TotallyWrongSecret999!"

    for _ in range(4):
        r = client.post("/api/auth/login", json={"access_key": wrong_pw})
        assert r.status_code == 401

    # 5th failed attempt triggers lockout (429 + Retry-After)
    r5 = client.post("/api/auth/login", json={"access_key": wrong_pw})
    assert r5.status_code == 429
    assert "retry-after" in {k.lower() for k in r5.headers.keys()}

    # Even valid password is blocked during lockout cooldown
    r_valid_during_lock = client.post("/api/auth/login", json={"access_key": TEST_ADMIN_KEY})
    assert r_valid_during_lock.status_code == 429

    # Verify neither the wrong password nor real key was written to security event logs
    events_dump = str(get_security_events(limit=50))
    assert wrong_pw not in events_dump
    assert TEST_ADMIN_KEY not in events_dump


def test_rate_limiting_enforced(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_API_PER_MIN", "4")
    client = TestClient(app)

    for _ in range(4):
        assert client.get("/api/health").status_code == 200

    r_limited = client.get("/api/health")
    assert r_limited.status_code == 429
    assert "retry-after" in {k.lower() for k in r_limited.headers.keys()}


def test_sqli_xss_path_traversal_and_malformed_requests():
    client = TestClient(app)

    # SQL Injection in ID path -> rejected by strict UUID validation (400)
    r_sqli_id = client.get("/api/history/' OR 1=1 --")
    assert r_sqli_id.status_code == 400

    # SQL Injection in search query -> safely handled as literal string (200, no crash)
    r_sqli_q = client.get("/api/history", params={"search": "'; DROP TABLE analysis_history; --"})
    assert r_sqli_q.status_code == 200
    assert r_sqli_q.json()["items"] == []

    # XSS payload in uploaded filename sanitized cleanly & served as strict JSON with nosniff
    r_xss = client.post(
        "/api/forensics/analyze",
        files={"file": ("<script>alert(1)</script>.txt", b"hello forensics", "text/plain")},
    )
    assert r_xss.status_code == 200
    assert "<script>" not in r_xss.json()["filename"]
    assert r_xss.headers["x-content-type-options"] == "nosniff"

    # Config / traversal probe blocked (403)
    assert client.get("/.env").status_code == 403
    assert client.get("/.git/config").status_code == 403
    assert client.get("/wp-admin").status_code == 403

    # Wrong Content-Type on JSON endpoint -> 415
    r_ct = client.post(
        "/api/cipher/encode",
        content="algorithm=base64&text=hello",
        headers={"Content-Type": "text/plain"},
    )
    assert r_ct.status_code == 415

    # Oversized Content-Length header -> 413
    r_big = client.post(
        "/api/cipher/encode",
        content="{}",
        headers={
            "Content-Type": "application/json",
            "Content-Length": str(5 * 1024 * 1024),
        },
    )
    assert r_big.status_code == 413
