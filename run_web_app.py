"""One-click launcher for the sleek HTML/CSS/JavaScript LMS Pro SaaS Web GUI."""

import socket
import threading
import time
import webbrowser
import uvicorn

HOST = "127.0.0.1"
PORT = 8000


def _is_port_open(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.4)
        return sock.connect_ex((host, port)) == 0


def _open_browser_when_ready():
    for _ in range(30):
        if _is_port_open(HOST, PORT):
            webbrowser.open(f"http://{HOST}:{PORT}")
            return
        time.sleep(0.25)


if __name__ == "__main__":
    print(f"Starting LMS Pro SaaS Web GUI at http://{HOST}:{PORT} ...")
    threading.Thread(target=_open_browser_when_ready, daemon=True).start()
    uvicorn.run("api.main:app", host=HOST, port=PORT, log_level="info")
