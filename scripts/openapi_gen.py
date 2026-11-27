"""Writes docs/openapi.yaml (paths + methods) from the Nest controllers, so the spec never drifts.
Run after adding/removing a route: python3 scripts/openapi_gen.py"""
import os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
routes = []
for dirpath, _, files in os.walk(os.path.join(ROOT, 'src')):
    for name in sorted(files):
        if not name.endswith('.controller.ts'):
            continue
        src = open(os.path.join(dirpath, name), encoding='utf-8').read()
        for cls in re.split(r"(?=@Controller\()", src)[1:]:
            mb = re.match(r"@Controller\((?:'([^']*)')?\)", cls)
            base = (mb.group(1) or '') if mb else ''
            prev_end = 0
            for v in re.finditer(r"@(Get|Post|Put|Patch|Delete)\((?:'([^']*)')?\)", cls):
                after = cls[v.end():]
                h = re.search(r"\n\s+(?:async\s+)?([a-zA-Z_]\w*)\(", after)
                handler = h.group(1) if h else 'handler'
                window = cls[prev_end:v.end() + (h.start() if h else 0)]
                prev_end = v.end() + (h.end() if h else 0)
                sub = v.group(2) or ''
                path = '/' + '/'.join(p for p in [base, sub] if p)
                path = re.sub(r':(\w+)', r'{\1}', path)
                routes.append((path, v.group(1).lower(), handler, '@Public()' in window))
routes.sort()
out = ['openapi: 3.0.3', 'info:', '  title: Smart Portage API', '  version: 0.1.0', '  description: Generated from the controllers by scripts/openapi_gen.py. Details in docs/API.md.',
       'servers:', '  - url: /api', 'components:', '  securitySchemes:', '    bearer:', '      type: http', '      scheme: bearer',
       'security:', '  - bearer: []', 'paths:']
current = None
for path, verb, handler, public in routes:
    if path != current:
        out.append(f'  {path}:')
        current = path
    out.append(f'    {verb}:')
    out.append(f'      operationId: {handler}')
    params = re.findall(r'\{(\w+)\}', path)
    if params:
        out.append('      parameters:')
        for p in params:
            out += [f'        - name: {p}', '          in: path', '          required: true', '          schema: { type: string, format: uuid }']
    if public:
        out.append('      security: []')
    out.append("      responses: { '200': { description: OK } }")
open(os.path.join(ROOT, 'docs', 'openapi.yaml'), 'w').write('\n'.join(out) + '\n')
print(f'{len(routes)} routes written to docs/openapi.yaml')
