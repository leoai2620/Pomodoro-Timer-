"""
Pomodoro Timer Launcher - 番茄时钟启动器
Starts a local HTTP server and opens the timer in the default browser.
"""
import http.server
import socketserver
import webbrowser
import os
import sys
import threading
import socket
import json
import signal
import io

# Fix encoding on Windows terminals that use GBK
if sys.platform == 'win32':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

PORT = 8765
DIR = os.path.dirname(os.path.abspath(__file__))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=os.path.join(DIR, 'renderer'), **kwargs)

    def log_message(self, format, *args):
        # Quieter logging
        sys.stdout.write(f"  [{self.client_address[0]}] {args[0]}\n")

def find_free_port(start=8765):
    """Find an available port starting from `start`."""
    for port in range(start, start + 100):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(('127.0.0.1', port)) != 0:
                return port
    return start

def main():
    port = find_free_port(PORT)
    url = f'http://127.0.0.1:{port}/index.html'

    with socketserver.TCPServer(("127.0.0.1", port), Handler) as httpd:
        print(f'🍅 番茄时钟已启动！')
        print(f'   地址: {url}')
        print(f'   按 Ctrl+C 退出')
        print()

        # Open browser after a short delay to ensure server is ready
        def open_browser():
            webbrowser.open(url)

        threading.Timer(0.5, open_browser).start()

        # Handle graceful shutdown
        def shutdown(sig, frame):
            print('\n👋 番茄时钟已关闭')
            httpd.shutdown()
            sys.exit(0)

        signal.signal(signal.SIGINT, shutdown)
        signal.signal(signal.SIGTERM, shutdown)

        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            shutdown(None, None)

if __name__ == '__main__':
    main()
