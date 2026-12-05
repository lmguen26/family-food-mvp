from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        prefix = '/family-food-mvp'
        if self.path.startswith(prefix+'/'):
            self.path = self.path[len(prefix):]
        elif self.path != '/':
            self.send_error(404)
            return
        super().do_GET()
ThreadingHTTPServer(('127.0.0.1', 8000), Handler).serve_forever()
