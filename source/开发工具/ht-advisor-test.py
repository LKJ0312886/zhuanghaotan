"""离线测试。只向临时回环地址发合成输入，不使用用户密钥和真实上游。"""
import io
import importlib.util
import json
import http.client
import os
import re
import threading
from pathlib import Path
from unittest.mock import Mock, patch

SPEC = importlib.util.spec_from_file_location("advisor", Path(__file__).resolve().parent.parent / "htapp/advisor.py")
server = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(server)


def mock_credential():
    with patch.dict(os.environ, {"MICU_API_KEY": ""}), patch.object(Path, "open", side_effect=FileNotFoundError):
        assert server.credential() is None
    with patch.dict(os.environ, {"MICU_API_KEY": "placeholder-token"}):
        assert server.credential() == ("x-api-key", "placeholder-token")
    for host, expected in [
        ("https://www.micuapi.ai/v1", ("Authorization", "Bearer placeholder-test")),
        ("https://www.micuapi.ai.attacker.invalid", None), ("http://www.micuapi.ai", None)
    ]:
        data = json.dumps({"env": {"ANTHROPIC_BASE_URL": host,
                                   "ANTHROPIC_AUTH_TOKEN": "placeholder-test"}}).encode()
        with patch.dict(os.environ, {"MICU_API_KEY": ""}), patch.object(Path, "open", return_value=io.BytesIO(data)):
            assert server.credential() == expected


def integration():
    with server.LocalServer() as svc, patch.object(server, "credential", return_value=None) as getkey, \
            patch.object(server.http.client, "HTTPSConnection") as tls:
        thread = threading.Thread(target=svc.serve_forever, daemon=True)
        thread.start()
        try:
            def request(path="/", payload=None, headers=None):
                conn = http.client.HTTPConnection("127.0.0.1", svc.server_port, timeout=5)
                try:
                    conn.request("POST" if payload is not None else "GET", path, payload, headers or {})
                    res = conn.getresponse()
                    body = res.read()
                    assert res.getheader("Access-Control-Allow-Origin") is None
                    return res.status, body
                finally:
                    conn.close()

            status, body = request()
            assert status == 200 and b'window.htNonce=' in body
            token = re.search(rb'window.htNonce="([^"]+)"', body)[1].decode()
            assert token == svc.token and getkey.call_count == 0 and tls.call_count == 0
            for path in ("/people.jpg", "/vendor/import-deps.js", "/house.html", "/deal.js", "/main.css", "/revision.js"):
                assert request(path)[0] == 200, path
            for path in ("/advisor.py", "/.Codex/settings.json", "/../advisor.py", "/index.js/..", "/advice"):
                assert request(path)[0] == 404
            assert request(headers={"Host": "localhost"})[0] == 403
            assert request(headers={"Origin": "null"})[0] == 403
            h = {"Content-Type": "application/json", "Origin": svc.origin, "X-HT-Token": token}
            text = "仅测试，请问这组柜体的五金是否计入？"
            payload = json.dumps({"text": text}).encode()

            def post(content=payload, headers=h):
                return request("/advice", content, headers)

            for key, wrong in [("Origin", "null"), ("X-HT-Token", "missing"), ("Host", "127.0.0.1:1")]:
                assert post(headers=h | {key: wrong})[0] == 403
            assert post(headers={k:v for k,v in h.items() if k!="Origin"})[0] == 403
            assert post(headers=h | {"Content-Type":"text/plain"})[0] == 415
            for msg in (b"{}", b"[]", b"null", b'{"text":"a","text":"b"}',
                        b'{"text":"a","model":"x"}', json.dumps({"text":"测"*6501}).encode()):
                assert post(content=msg)[0] == 400
            assert getkey.call_count == 0 and tls.call_count == 0
            code, reply = post()
            assert code==503 and "当前没有可用的在线授权" in json.loads(reply)["error"] and tls.call_count==0
            getkey.return_value=("x-api-key","fake-credential-dummy")
            out=tls.return_value
            resp=out.getresponse.return_value
            resp.status=200
            resp.read.return_value=json.dumps({"content":[{"type":"text","text":"先问清五金型号。"}]}).encode()
            code, reply = post()
            assert code==200 and json.loads(reply)=={"advice":"先问清五金型号。"}
            assert tls.call_args.args==("www.micuapi.ai",443)
            assert out.request.call_args.args==("POST","/v1/messages")
            sent = json.loads(out.request.call_args.kwargs["body"])
            assert set(sent)=={"messages","model","max_tokens","system"}
            assert sent["messages"]==[{"role":"user","content":text}] and sent["model"]=="glm-5.3"
            assert not b"fake-credential-dummy" in out.request.call_args.kwargs["body"]
            assert post(content=json.dumps({"text":"测"*6500}).encode())[0]==200
            for status in (302,401,403,429,500):
                resp.status=status
                n=tls.call_count
                code, reply=post()
                assert code==503 and b"fake-credential-dummy" not in reply and tls.call_count==n+1
            resp.status=200
            resp.read.return_value=b'{"content":[{"type":"text","text":"fake-credential-dummy"}]}'
            assert post()[0]==503
            print("PASS local only, origin, token, host, static assets, payload, fake key, no redirects, no leak")
        finally:
            svc.shutdown()
            thread.join(2)


if __name__=="__main__":
    mock_credential()
    integration()

