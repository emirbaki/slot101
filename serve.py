"""Slot 101 yerel sunucusu. Önbelleği kapatır, böylece her yenilemede son dosyalar gelir.

Kullanım: python serve.py [port]   (varsayılan port 5173)
"""
import http.server
import socketserver
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 5173


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("", PORT), NoCacheHandler) as httpd:
    print(f"Slot 101: http://localhost:{PORT}")
    httpd.serve_forever()
