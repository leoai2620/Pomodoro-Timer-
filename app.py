"""
Pomodoro Timer - 番茄时钟 Desktop App
Uses pywebview to display the timer in a native window.
"""
import webview
import os
import sys


def get_resource_path(relative_path):
    """Get absolute path to resource, works for dev and PyInstaller."""
    if getattr(sys, 'frozen', False):
        # PyInstaller bundles files into sys._MEIPASS
        return os.path.join(sys._MEIPASS, relative_path)
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), relative_path)


def build_html():
    """Read HTML template, CSS, and JS files, then inline everything into one HTML string."""
    base = 'renderer'

    html = open(get_resource_path(os.path.join(base, 'index.html')), encoding='utf-8').read()
    css = open(get_resource_path(os.path.join(base, 'style.css')), encoding='utf-8').read()
    timer_js = open(get_resource_path(os.path.join(base, 'timer.js')), encoding='utf-8').read()
    renderer_js = open(get_resource_path(os.path.join(base, 'renderer.js')), encoding='utf-8').read()

    # Inject into placeholder markers
    html = html.replace('<!-- INLINE_CSS -->', f'<style>\n{css}\n</style>')
    html = html.replace('<!-- INLINE_TIMER_JS -->', f'<script>\n{timer_js}\n</script>')
    html = html.replace('<!-- INLINE_RENDERER_JS -->', f'<script>\n{renderer_js}\n</script>')

    return html


def main():
    html = build_html()

    window = webview.create_window(
        title='番茄时钟 - Pomodoro Timer',
        html=html,
        width=400,
        height=580,
        min_size=(340, 480),
        resizable=True,
        easy_drag=False,
    )

    webview.start()


if __name__ == '__main__':
    main()
