#!/usr/bin/env python3
"""
Servidor local do simulador.

    python server.py            # http://localhost:8000
    python server.py 8080       # outra porta

O AudioWorklet nao carrega por file:// (o navegador bloqueia o modulo),
por isso a pagina precisa ser servida por HTTP - ate mesmo local.
"""
import http.server
import os
import socketserver
import sys
import webbrowser

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
ROOT = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".wav": "audio/wav",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        # durante o desenvolvimento, nada de cache: editar e recarregar basta
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def log_message(self, fmt, *args):
        if "304" not in (args[1] if len(args) > 1 else ""):
            sys.stderr.write("  %s\n" % (fmt % args))


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = 128   # a pagina pede dezenas de arquivos de uma vez


if __name__ == "__main__":
    url = f"http://localhost:{PORT}/"
    with Server(("127.0.0.1", PORT), Handler) as httpd:
        print(f"\n  Simulador de som de motor")
        print(f"  servindo {ROOT}")
        print(f"  -> {url}   (Ctrl+C para parar)\n")
        try:
            webbrowser.open(url)
        except Exception:
            pass
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n  encerrado.\n")
