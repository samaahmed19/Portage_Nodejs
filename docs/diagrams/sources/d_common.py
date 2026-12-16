"""Shared engine for the Trisomy UML diagrams.

One model per diagram -> Graphviz lays it out (or a custom layout for sequence and swimlane activity) ->
the same geometry is written twice: a native draw.io file (.drawio, editable in diagrams.net) and an SVG/PNG
used in the book and for review. Style: one brand colour for borders (#3557C9), very light fills, Arial.
"""
from __future__ import annotations

import html
import json
import math
import os
import subprocess
import xml.sax.saxutils as sx
from dataclasses import dataclass, field

from PIL import ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = {k: os.path.join(ROOT, k) for k in ("drawio", "svg", "png")}
for d in OUT.values():
    os.makedirs(d, exist_ok=True)

BRAND = "#3557C9"
INK = "#1B2140"
LINE = "#334155"
FILL = "#EEF2FF"
FILL2 = "#F8FAFC"
NOTE_FILL, NOTE_LINE = "#FEF3C7", "#B45309"
MUTED = "#64748B"

# Role colours from the app palette (border, light fill): one colour per kind of element, the same in every diagram.
PAL = {
    "blue": ("#3557C9", "#E8EDFB"),   # services, controllers, components, processes, actions
    "sea": ("#2F7FD0", "#E3F0FD"),    # screens and boundaries, use cases, modules and functions
    "sage": ("#25876F", "#DFF4EF"),   # interfaces, data stores, nodes
    "sun": ("#B7791F", "#FEF3D6"),    # registries, decisions, databases
    "coral": ("#C9503A", "#FDE8E2"),  # external systems, error results
    "lilac": ("#7458C8", "#EFEAFB"),  # states, entities, actors, state holders and gateways
}
GREY = "#EEF1F6"
LANE_FILLS = ["#E3F0FD", "#DFF4EF", "#FEF3D6", "#EFEAFB", "#FDE8E2"]

STEREO_ROLE = {
    "interface": "sage", "abstract": "sage", "sealed": "sage", "contract": "sage",
    "registry": "sun", "use case": "sun", "inside one tx": "sun", "transaction": "sun", "Map<String, builder>": "sun",
    "module": "sea", "function": "sea", "utility": "sea", "page": "sea", "widget": "sea", "boundary": "sea", "presentation": "sea",
    "repository": "sea", "network": "sea", "dartz": "sea", "data": "sea", "storage": "sage", "layer": "blue",
    "service": "blue", "controller": "blue", "Nest provider": "lilac", "context": "lilac", "gateway": "lilac", "control": "lilac",
    "Cubit": "lilac", "state": "lilac", "observer": "sea", "client": "blue", "enumeration": "lilac",
    "external": "coral", "external system": "coral", "software system": "blue", "container": "blue", "database": "sun",
}


def role_of(n, accent=None):
    import re as _re
    sh, st = n.shape, (n.stereo or "")
    if st in STEREO_ROLE:
        return STEREO_ROLE[st]
    if sh == "entity":
        return accent or "lilac"
    if sh == "usecase":
        return "sea"
    if sh in ("actor", "state"):
        return "lilac"
    if sh == "choice":
        return "sun"
    if sh in ("store", "node"):
        return "sage"
    if sh == "external":
        return "coral"
    if sh == "database":
        return "sun"
    if sh in ("rounded", "rect") and _re.match(r"^(\d{3}\b|Sees \d{3}|Form shows \d{3}|\d{3} /)", n.label or ""):
        return "coral"
    if sh == "class" and accent:
        return accent
    return "blue"


def paint(d):
    """Give every node without an explicit colour the colour of its role; stubs drawn in grey stay grey."""
    for n in d.nodes.values():
        if n.shape in ("note", "initial", "final", "bar", "text"):
            continue
        if n.fill == GREY or n.fill == "#EEF1F6":
            n.stroke = n.stroke or "#94A3B8"
            continue
        stroke, fill = PAL[role_of(n, getattr(d, "accent", None))]
        n.stroke = n.stroke or stroke
        n.fill = n.fill or fill
    k = 0
    for c in d.clusters.values():
        if c.style == "lane" and not c.fill:
            c.fill = LANE_FILLS[k % len(LANE_FILLS)]
            k += 1
FONT = "Arial"
FS = 13

_F = {}


def font(size=FS, bold=False, italic=False):
    k = (size, bold, italic)
    if k not in _F:
        name = "LiberationSans-" + ("BoldItalic" if bold and italic else "Bold" if bold else "Italic" if italic else "Regular")
        _F[k] = ImageFont.truetype(f"/usr/share/fonts/truetype/liberation/{name}.ttf", size)
    return _F[k]


def tw(text, size=FS, bold=False, italic=False):
    return font(size, bold, italic).getlength(text)


def esc(t):
    return sx.escape(t, {'"': "&quot;"})


# ----------------------------------------------------------------------------------------------- model
@dataclass
class Node:
    id: str
    label: str = ""
    shape: str = "rect"          # rect rounded usecase actor class entity note state initial final choice fork
                                 # process store external component database node frame text bar
    w: float = 0
    h: float = 0
    cluster: str | None = None
    fill: str | None = None
    stroke: str | None = None
    lines: list = field(default_factory=list)   # class/entity compartments: list of lists of (text, style)
    stereo: str = ""
    x: float = 0
    y: float = 0
    bold: bool = False
    size: int = FS
    rank: str | None = None


@dataclass
class Edge:
    a: str
    b: str
    kind: str = "assoc"
    label: str = ""
    tail: str = ""
    head: str = ""
    pts: list = field(default_factory=list)
    lp: tuple | None = None
    tlp: tuple | None = None
    hlp: tuple | None = None
    constraint: bool = True
    weight: int = 1
    color: str | None = None
    minlen: int = 1
    poly: bool = False          # pts are a polyline (manual layouts), not Graphviz bezier points


@dataclass
class Cluster:
    id: str
    label: str
    style: str = "boundary"     # boundary package lane frame
    parent: str | None = None
    bb: tuple | None = None
    fill: str | None = None


EDGE_STYLE = {
    # kind: (dashed, start marker, end marker)
    "assoc": (False, None, None),
    "nav": (False, None, "open"),
    "include": (True, None, "open"),
    "extend": (True, None, "open"),
    "gen": (False, None, "tri"),
    "real": (True, None, "tri"),
    "dep": (True, None, "open"),
    "comp": (False, "diamond_f", None),
    "agg": (False, "diamond_o", None),
    "flow": (False, None, "filled"),
    "msg": (False, None, "filled"),
    "ret": (True, None, "open"),
    "er": (False, "one", "many"),
    "er11": (False, "one", "one"),
    "er01": (False, "one", "zero_many"),
    "data": (False, None, "filled"),
    "line": (False, None, None),
    "anchor": (True, None, None),
}


REVERSED = {"extend", "anchor"}


class Diagram:
    def __init__(self, name, title, rankdir="TB", nodesep=0.45, ranksep=0.55, splines="polyline", fig=""):
        self.name, self.title, self.rankdir = name, title, rankdir
        self.nodesep, self.ranksep, self.splines = nodesep, ranksep, splines
        self.nodes: dict[str, Node] = {}
        self.edges: list[Edge] = []
        self.clusters: dict[str, Cluster] = {}
        self.extra: list = []          # free decorations for custom layouts (frames, separators, texts)
        self.W = self.H = 0
        self.fig = fig
        self.same_rank: list[list[str]] = []

    # -------- builders
    def cluster(self, cid, label, style="boundary", parent=None, fill=None):
        self.clusters[cid] = Cluster(cid, label, style, parent, fill=fill)
        return cid

    def node(self, nid, label="", shape="rect", cluster=None, **kw):
        n = Node(nid, label, shape, cluster=cluster, **kw)
        size_node(n)
        self.nodes[nid] = n
        return nid

    def edge(self, a, b, kind="assoc", label="", tail="", head="", **kw):
        e = Edge(a, b, kind, label, tail, head, **kw)
        self.edges.append(e)
        return e

    def rank_same(self, *ids):
        self.same_rank.append(list(ids))

    # -------- graphviz layout
    def layout(self):
        q = lambda s: '"' + s.replace('"', '\\"') + '"'
        L = [f"digraph G {{ graph [rankdir={self.rankdir}, nodesep={self.nodesep}, ranksep={self.ranksep}, splines={self.splines}, "
             f"fontname=Arial, fontsize={FS}, compound=true, newrank=true]; node [fixedsize=true, shape=box, label=\"\"]; edge [dir=none, fontname=Arial, fontsize=11];"]

        def emit_cluster(cid, depth):
            c = self.clusters[cid]
            out = [f"subgraph {q('cluster_' + cid)} {{ label={q(c.label)}; fontsize=14; margin=18;"]
            for n in self.nodes.values():
                if n.cluster == cid:
                    out.append(node_dot(n))
            for sub in self.clusters.values():
                if sub.parent == cid:
                    out += emit_cluster(sub.id, depth + 1)
            out.append("}")
            return out

        def node_dot(n):
            shp = {"usecase": "ellipse", "process": "circle", "initial": "circle", "final": "circle", "choice": "diamond"}.get(n.shape, "box")
            return f"{q(n.id)} [width={n.w / 72:.3f}, height={n.h / 72:.3f}, shape={shp}];"

        for n in self.nodes.values():
            if n.cluster is None:
                L.append(node_dot(n))
        for c in self.clusters.values():
            if c.parent is None:
                L += emit_cluster(c.id, 0)
        for grp in self.same_rank:
            L.append("{rank=same; " + " ".join(q(i) for i in grp) + "}")
        for e in self.edges:
            at = [f"weight={e.weight}", f"minlen={e.minlen}"]
            if e.label:
                lab = e.label
                at.append(f"label={q(lab)}")
            if e.tail:
                at.append(f"taillabel={q(e.tail)}")
            if e.head:
                at.append(f"headlabel={q(e.head)}")
            if not e.constraint:
                at.append("constraint=false")
            if e.kind in REVERSED:
                L.append(f"{q(e.b)} -> {q(e.a)} [{', '.join(at).replace('taillabel', 'TMP').replace('headlabel', 'taillabel').replace('TMP', 'headlabel')}];")
            else:
                L.append(f"{q(e.a)} -> {q(e.b)} [{', '.join(at)}];")
        L.append("}")
        dot = "\n".join(L)
        r = subprocess.run(["dot", "-Tjson"], input=dot, capture_output=True, text=True)
        if r.returncode:
            raise RuntimeError(r.stderr + "\n" + dot)
        g = json.loads(r.stdout)
        x0, y0, x1, y1 = map(float, g["bb"].split(","))
        H = y1
        P = 24
        self.W, self.H = x1 + 2 * P, y1 + 2 * P + 40
        T = 40  # title band
        fx = lambda x: x + P
        fy = lambda y: H - y + P + T
        gvid = {}
        for o in g.get("objects", []):
            name = o.get("name", "")
            if name.startswith("cluster_"):
                bx0, by0, bx1, by1 = map(float, o["bb"].split(","))
                self.clusters[name[8:]].bb = (fx(bx0), fy(by1), bx1 - bx0, by1 - by0)
            elif name in self.nodes:
                gvid[o["_gvid"]] = name
                x, y = map(float, o["pos"].split(","))
                n = self.nodes[name]
                n.x, n.y = fx(x) - n.w / 2, fy(y) - n.h / 2
        pool = list(g.get("edges", []))
        matched = []
        for e in self.edges:
            for j, ge in enumerate(pool):
                ta, he = (e.b, e.a) if e.kind in REVERSED else (e.a, e.b)
                if gvid.get(ge["tail"]) == ta and gvid.get(ge["head"]) == he:
                    matched.append((e, pool.pop(j)))
                    break
        for e, ge in matched:
            pts = []
            for part in ge["pos"].split(" "):
                if part.startswith(("e,", "s,")):
                    continue
                x, y = map(float, part.split(","))
                pts.append((fx(x), fy(y)))
            if e.kind in REVERSED:
                pts = pts[::-1]
            e.pts = pts
            keys = (("lp", "lp"), ("head_lp", "tlp"), ("tail_lp", "hlp")) if e.kind in REVERSED else (("lp", "lp"), ("head_lp", "hlp"), ("tail_lp", "tlp"))
            for key, attr in keys:
                if key in ge:
                    x, y = map(float, ge[key].split(","))
                    setattr(e, attr, (fx(x), fy(y)))
        return self

    # -------- writers
    def save(self):
        self.W = max(self.W, tw(self.title, 16, True) + 60)
        paint(self)
        write_drawio(self)
        write_svg(self)
        return self


# ----------------------------------------------------------------------------------------------- sizing
def size_node(n: Node):
    pad = 14
    if n.shape == "actor":
        n.w = n.w or max(64, tw(n.label, FS, True) + 10)
        n.h = n.h or 92
    elif n.shape == "usecase":
        lines = n.label.split("\n")
        wmax = max(tw(l) for l in lines)
        n.w = n.w or max(150, wmax * 1.25 + 30)
        n.h = n.h or max(48, 18 * len(lines) + 28)
    elif n.shape in ("class", "entity"):
        head = [n.stereo] if n.stereo else []
        widths = [tw(n.label, FS, True) + 2 * pad] + [tw(s, 11, False, True) + 2 * pad for s in head]
        for comp in n.lines:
            for t in comp:
                widths.append(tw(t if isinstance(t, str) else t[0], 12) + 2 * 10)
        n.w = n.w or max(150, max(widths))
        rows = sum(max(1, len(c)) for c in n.lines)
        n.h = n.h or (30 + 15 * len(head) + rows * 17 + len(n.lines) * 8 + 4)
    elif n.shape in ("initial",):
        n.w = n.h = 22
    elif n.shape == "final":
        n.w = n.h = 26
    elif n.shape == "choice":
        lines = n.label.split("\n") if n.label else []
        wmax = max([tw(l, 12) for l in lines] + [0])
        n.w = n.w or max(44, wmax * 1.5 + 24)
        n.h = n.h or max(44, 16 * len(lines) * 1.6 + 20)
    elif n.shape == "bar":
        n.w = n.w or 140
        n.h = n.h or 8
    elif n.shape == "process":
        lines = n.label.split("\n")
        wmax = max(tw(l, 12) for l in lines)
        n.w = n.h = n.w or max(96, wmax + 34, 18 * len(lines) + 46)
    else:
        lines = n.label.split("\n")
        b = n.bold or n.shape in ("external", "component", "node", "database")
        wmax = max(tw(l, n.size, b) for l in lines)
        extra = 16 if n.stereo else 0
        n.w = n.w or max(110, wmax + 2 * pad + (12 if n.shape == "note" else 0))
        n.h = n.h or max(40, 17 * len(lines) + 20 + extra + (14 if n.shape in ("database",) else 0))


# ----------------------------------------------------------------------------------------------- draw.io
def _cell(i, value, style, parent="1", vertex=True, geo=None, src=None, tgt=None, pts=None, rel=False):
    v = esc(value)
    if vertex:
        x, y, w, h = geo
        return (f'<mxCell id="{i}" value="{v}" style="{style}" vertex="1" parent="{parent}">'
                f'<mxGeometry x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" as="geometry"/></mxCell>')
    p = "".join(f'<mxPoint x="{x:.1f}" y="{y:.1f}"/>' for x, y in (pts or []))
    arr = f'<Array as="points">{p}</Array>' if p else ""
    s = f' source="{src}"' if src else ""
    t = f' target="{tgt}"' if tgt else ""
    return (f'<mxCell id="{i}" value="{v}" style="{style}" edge="1" parent="{parent}"{s}{t}>'
            f'<mxGeometry relative="1" as="geometry">{arr}</mxGeometry></mxCell>')


def _html_label(n: Node):
    if n.shape in ("class", "entity"):
        head = (f'<i style="font-size:11px">&laquo;{html.escape(n.stereo)}&raquo;</i><br>' if n.stereo else "")
        out = f'<div style="text-align:center;padding:4px">{head}<b>{html.escape(n.label)}</b></div>'
        for comp in n.lines:
            out += '<hr style="margin:0;border:none;border-top:1px solid ' + (n.stroke or BRAND) + '">'
            out += '<div style="text-align:left;padding:3px 8px;font-size:12px;line-height:17px">'
            out += "<br>".join(_rich(t) for t in comp) if comp else "&nbsp;"
            out += "</div>"
        return out
    lab = html.escape(n.label).replace("\n", "<br>")
    if n.stereo:
        lab = f'<i style="font-size:11px">&laquo;{html.escape(n.stereo)}&raquo;</i><br>' + (f"<b>{lab}</b>" if n.shape in ("component", "node", "database", "external") else lab)
    elif n.bold:
        lab = f"<b>{lab}</b>"
    return lab


def _rich(t):
    if isinstance(t, tuple):
        text, st = t
    else:
        text, st = t, ""
    s = html.escape(text)
    if "u" in st:
        s = f"<u>{s}</u>"
    if "b" in st:
        s = f"<b>{s}</b>"
    if "i" in st:
        s = f"<i>{s}</i>"
    return s


def _vstyle(n: Node):
    f = n.fill or FILL
    s = n.stroke or BRAND
    base = f"html=1;whiteSpace=wrap;fontFamily={FONT};fontSize={n.size};fontColor={INK};strokeColor={s};fillColor={f};"
    sh = n.shape
    if sh == "usecase":
        return "ellipse;" + base
    if sh == "actor":
        return f"shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;labelPosition=center;align=center;html=1;fontFamily={FONT};fontStyle=1;fontSize={FS};fontColor={INK};strokeColor={s};fillColor=#FFFFFF;"
    if sh in ("class", "entity"):
        return f"rounded=0;{base}verticalAlign=top;align=left;spacing=0;overflow=fill;fillColor={n.fill or FILL2};"
    if sh == "note":
        return f"shape=note;size=12;{base}fillColor={NOTE_FILL};strokeColor={NOTE_LINE};align=left;spacingLeft=6;"
    if sh in ("rounded", "state"):
        return "rounded=1;arcSize=24;" + base
    if sh == "initial":
        return f"ellipse;fillColor={INK};strokeColor={INK};html=1;"
    if sh == "final":
        return f"ellipse;shape=doubleEllipse;fillColor={INK};strokeColor={INK};html=1;"
    if sh == "choice":
        return "rhombus;" + base + "fontSize=12;"
    if sh == "bar":
        return f"rounded=0;fillColor={INK};strokeColor={INK};html=1;"
    if sh == "process":
        return "ellipse;" + base + "fontSize=12;"
    if sh == "store":
        return f"shape=partialRectangle;right=0;left=0;html=1;whiteSpace=wrap;fontFamily={FONT};fontSize={FS};fontColor={INK};strokeColor={s};fillColor={FILL2};"
    if sh == "external":
        return "rounded=0;" + base + f"fillColor={n.fill or '#DDE5FF'};"
    if sh == "component":
        return "shape=component;align=center;spacingLeft=20;" + base
    if sh == "database":
        return "shape=cylinder3;boundedLbl=1;size=10;" + base
    if sh == "node":
        return "shape=cube;size=10;flipH=1;" + base
    if sh == "text":
        return f"text;html=1;align=center;verticalAlign=middle;fontFamily={FONT};fontSize={n.size};fontColor={INK};"
    if sh == "lifeline":
        return base
    return "rounded=0;" + base


MARK_DRAWIO = {
    "open": "open", "tri": "block", "filled": "block", "diamond_f": "diamondThin", "diamond_o": "diamondThin",
    "one": "ERmandOne", "many": "ERmany", "zero_many": "ERzeroToMany",
}


def _estyle(e: Edge):
    dashed, sm, em = EDGE_STYLE[e.kind]
    c = e.color or LINE
    s = f"html=1;rounded=1;fontFamily={FONT};fontSize=11;fontColor={INK};strokeColor={c};endSize=10;startSize=12;edgeStyle=none;labelBackgroundColor=#FFFFFF;"
    if dashed:
        s += "dashed=1;dashPattern=6 4;"
    s += f"endArrow={MARK_DRAWIO.get(em, 'none')};endFill={1 if em in ('filled', 'diamond_f') else 0};"
    s += f"startArrow={MARK_DRAWIO.get(sm, 'none')};startFill={1 if sm in ('filled', 'diamond_f') else 0};"
    return s


def write_drawio(d: Diagram):
    cells = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
    k = [2]

    def nid():
        k[0] += 1
        return f"c{k[0]}"

    cells.append(_cell(nid(), d.title, f"text;html=1;align=left;verticalAlign=middle;fontFamily={FONT};fontSize=16;fontStyle=1;fontColor={INK};", geo=(24, 8, max(300, tw(d.title, 16, True) + 20), 28)))
    # clusters (outermost first)
    order = sorted(d.clusters.values(), key=lambda c: (c.bb[2] * c.bb[3]) if c.bb else 0, reverse=True)
    for c in order:
        if not c.bb:
            continue
        x, y, w, h = c.bb
        if c.style == "lane":
            st = f"swimlane;horizontal=1;startSize=28;html=1;fontFamily={FONT};fontSize=13;fontStyle=1;fontColor={INK};strokeColor={BRAND};fillColor={c.fill or FILL};swimlaneFillColor=#FFFFFF;"
        elif c.style == "package":
            st = f"shape=folder;tabWidth=110;tabHeight=18;tabPosition=left;html=1;verticalAlign=top;align=left;spacingLeft=8;spacingTop=18;fontFamily={FONT};fontSize=13;fontStyle=1;fontColor={INK};strokeColor={BRAND};fillColor={c.fill or '#FBFCFF'};"
        else:
            st = f"rounded=1;arcSize=2;html=1;verticalAlign=top;align=center;fontFamily={FONT};fontSize=14;fontStyle=1;fontColor={INK};strokeColor={BRAND};fillColor={c.fill or '#FBFCFF'};dashed={1 if c.style == 'frame' else 0};"
        cells.append(_cell(nid(), c.label, st, geo=(x, y, w, h)))
    ids = {}
    for n in d.nodes.values():
        i = nid()
        ids[n.id] = i
        val = _html_label(n) if n.shape != "actor" else n.label
        h = n.h if n.shape != "actor" else n.h - 26
        w = n.w if n.shape != "actor" else 36
        x = n.x if n.shape != "actor" else n.x + (n.w - 36) / 2
        cells.append(_cell(i, val, _vstyle(n), geo=(x, n.y, w, h)))
    for e in d.edges:
        pts = e.pts[1:-1] if e.poly else (e.pts[3:-3:3] if len(e.pts) > 4 else [])
        i = nid()
        cells.append(_cell(i, e.label, _estyle(e), vertex=False, src=ids.get(e.a), tgt=ids.get(e.b), pts=pts))
        for txt, xrel in ((e.tail, -0.85), (e.head, 0.85)):
            if txt:
                cells.append(f'<mxCell id="{nid()}" value="{esc(txt)}" style="edgeLabel;html=1;align=center;verticalAlign=middle;resizable=0;points=[];fontFamily={FONT};fontSize=11;fontColor={BRAND};labelBackgroundColor=#FFFFFF;" vertex="1" connectable="0" parent="{i}">'
                             f'<mxGeometry x="{xrel}" y="-10" relative="1" as="geometry"><mxPoint as="offset"/></mxGeometry></mxCell>')
    for x in d.extra:
        cells.append(x.drawio(nid))
    xml = (f'<mxfile host="Trisomy docs" type="device"><diagram id="{d.name}" name="{esc(d.title[:60])}">'
           f'<mxGraphModel dx="{int(d.W)}" dy="{int(d.H)}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="{int(d.W) + 40}" pageHeight="{int(d.H) + 40}" math="0" shadow="0">'
           f'<root>{"".join(cells)}</root></mxGraphModel></diagram></mxfile>')
    open(os.path.join(OUT["drawio"], d.name + ".drawio"), "w").write(xml)


# ----------------------------------------------------------------------------------------------- SVG
def _t(x, y, text, size=FS, bold=False, italic=False, anchor="middle", color=INK):
    st = (' font-weight="700"' if bold else "") + (' font-style="italic"' if italic else "")
    return f'<text x="{x:.1f}" y="{y:.1f}" font-family="Liberation Sans, Arial, sans-serif" font-size="{size}"{st} fill="{color}" text-anchor="{anchor}">{esc(text)}</text>'


def _lines(cx, cy, text, size=FS, bold=False, italic=False, color=INK, lh=None):
    ls = text.split("\n")
    lh = lh or size * 1.3
    top = cy - (len(ls) - 1) * lh / 2 + size * 0.35
    return "".join(_t(cx, top + i * lh, l, size, bold, italic, color=color) for i, l in enumerate(ls))


def _node_svg(n: Node):
    x, y, w, h = n.x, n.y, n.w, n.h
    f, s = n.fill or FILL, n.stroke or BRAND
    cx, cy = x + w / 2, y + h / 2
    o = []
    sh = n.shape
    if sh == "usecase":
        o.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{w / 2}" ry="{h / 2}" fill="{f}" stroke="{s}" stroke-width="1.4"/>')
        o.append(_lines(cx, cy, n.label, n.size))
    elif sh == "actor":
        ax, ay = cx, y + 6
        o.append(f'<g fill="none" stroke="{s}" stroke-width="1.8"><circle cx="{ax}" cy="{ay + 9}" r="9" fill="#FFFFFF"/>'
                 f'<path d="M{ax} {ay + 18} V{ay + 44} M{ax - 17} {ay + 27} H{ax + 17} M{ax - 14} {ay + 64} L{ax} {ay + 44} L{ax + 14} {ay + 64}"/></g>')
        o.append(_lines(cx, y + h - 10, n.label, FS, True))
    elif sh in ("class", "entity"):
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{n.fill or FILL2}" stroke="{s}" stroke-width="1.4"/>')
        yy = y + 6
        if n.stereo:
            o.append(_t(cx, yy + 11, f"«{n.stereo}»", 11, italic=True))
            yy += 15
        o.append(_t(cx, yy + 13, n.label, FS, True))
        yy += 24
        for comp in n.lines:
            o.append(f'<line x1="{x}" y1="{yy}" x2="{x + w}" y2="{yy}" stroke="{s}" stroke-width="1"/>')
            yy += 4
            for t in comp:
                text, st = (t if isinstance(t, tuple) else (t, ""))
                o.append(_t(x + 10, yy + 13, text, 12, "b" in st, "i" in st, "start"))
                if "u" in st:
                    o.append(f'<line x1="{x + 10}" y1="{yy + 15}" x2="{x + 10 + tw(text, 12, 'b' in st)}" y2="{yy + 15}" stroke="{INK}" stroke-width="0.8"/>')
                yy += 17
            if not comp:
                yy += 6
            yy += 4
    elif sh == "note":
        o.append(f'<path d="M{x} {y} H{x + w - 12} L{x + w} {y + 12} V{y + h} H{x} Z" fill="{NOTE_FILL}" stroke="{NOTE_LINE}" stroke-width="1.2"/>'
                 f'<path d="M{x + w - 12} {y} V{y + 12} H{x + w}" fill="none" stroke="{NOTE_LINE}" stroke-width="1.2"/>')
        ls = n.label.split("\n")
        for i, l in enumerate(ls):
            o.append(_t(x + 8, y + 18 + i * 16, l, 12, anchor="start"))
    elif sh in ("rounded", "state"):
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{f}" stroke="{s}" stroke-width="1.4"/>')
        o.append(_lines(cx, cy, n.label, n.size, n.bold))
    elif sh == "initial":
        o.append(f'<circle cx="{cx}" cy="{cy}" r="{w / 2}" fill="{INK}"/>')
    elif sh == "final":
        o.append(f'<circle cx="{cx}" cy="{cy}" r="{w / 2}" fill="#FFFFFF" stroke="{INK}" stroke-width="1.6"/><circle cx="{cx}" cy="{cy}" r="{w / 2 - 5}" fill="{INK}"/>')
    elif sh == "choice":
        o.append(f'<path d="M{cx} {y} L{x + w} {cy} L{cx} {y + h} L{x} {cy} Z" fill="{f}" stroke="{s}" stroke-width="1.4"/>')
        if n.label:
            o.append(_lines(cx, cy, n.label, 12))
    elif sh == "bar":
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{INK}"/>')
    elif sh == "process":
        o.append(f'<circle cx="{cx}" cy="{cy}" r="{w / 2}" fill="{f}" stroke="{s}" stroke-width="1.6"/>')
        o.append(_lines(cx, cy, n.label, 12))
    elif sh == "store":
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{FILL2}" stroke="none"/>'
                 f'<path d="M{x} {y} H{x + w} M{x} {y + h} H{x + w}" stroke="{s}" stroke-width="1.6"/>')
        o.append(_lines(cx, cy, n.label, n.size))
    elif sh == "external":
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{n.fill or "#DDE5FF"}" stroke="{s}" stroke-width="1.6"/>')
        o.append(_lines(cx, cy, n.label, n.size, True))
    elif sh == "database":
        o.append(f'<path d="M{x} {y + 10} A{w / 2} 10 0 0 1 {x + w} {y + 10} V{y + h - 10} A{w / 2} 10 0 0 1 {x} {y + h - 10} Z" fill="{f}" stroke="{s}" stroke-width="1.4"/>'
                 f'<path d="M{x} {y + 10} A{w / 2} 10 0 0 0 {x + w} {y + 10}" fill="none" stroke="{s}" stroke-width="1.4"/>')
        _stereo_label(o, n, cx, cy + 6)
    elif sh == "component":
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{f}" stroke="{s}" stroke-width="1.4"/>'
                 f'<rect x="{x + w - 22}" y="{y + 6}" width="14" height="16" fill="#FFFFFF" stroke="{s}"/><rect x="{x + w - 26}" y="{y + 9}" width="8" height="3" fill="#FFFFFF" stroke="{s}"/><rect x="{x + w - 26}" y="{y + 15}" width="8" height="3" fill="#FFFFFF" stroke="{s}"/>')
        _stereo_label(o, n, cx, cy)
    elif sh == "node":
        o.append(f'<path d="M{x} {y + 10} L{x + 10} {y} H{x + w} V{y + h - 10} L{x + w - 10} {y + h} H{x} Z" fill="{f}" stroke="{s}" stroke-width="1.4"/>'
                 f'<path d="M{x} {y + 10} H{x + w - 10} L{x + w} {y} M{x + w - 10} {y + 10} V{y + h}" fill="none" stroke="{s}" stroke-width="1.2"/>')
        _stereo_label(o, n, cx - 5, cy + 5)
    elif sh == "text":
        o.append(_lines(cx, cy, n.label, n.size, n.bold))
    else:
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{f}" stroke="{s}" stroke-width="1.4"/>')
        _stereo_label(o, n, cx, cy)
    return "".join(o)


def _stereo_label(o, n, cx, cy):
    if n.stereo:
        o.append(_t(cx, cy - 8 * len(n.label.split("\n")) - 2, f"«{n.stereo}»", 11, italic=True))
        o.append(_lines(cx, cy + 8, n.label, n.size, True))
    else:
        o.append(_lines(cx, cy, n.label, n.size, n.bold or n.shape in ("external",)))


def _marker(kind, p, q, color):
    """Draw an end marker at p, pointing away from q (q is the previous point on the path)."""
    if not kind:
        return ""
    ang = math.atan2(p[1] - q[1], p[0] - q[0])
    ca, sa = math.cos(ang), math.sin(ang)
    R = lambda dx, dy: (p[0] + dx * ca - dy * sa, p[1] + dx * sa + dy * ca)
    P = lambda *pts: " ".join(f"{a:.1f},{b:.1f}" for a, b in pts)
    if kind == "open":
        return f'<polyline points="{P(R(-11, -6), R(0, 0), R(-11, 6))}" fill="none" stroke="{color}" stroke-width="1.4"/>'
    if kind == "filled":
        return f'<polygon points="{P(R(-11, -5), R(0, 0), R(-11, 5))}" fill="{color}" stroke="{color}"/>'
    if kind == "tri":
        return f'<polygon points="{P(R(-14, -8), R(0, 0), R(-14, 8))}" fill="#FFFFFF" stroke="{color}" stroke-width="1.4"/>'
    if kind in ("diamond_f", "diamond_o"):
        fill = color if kind == "diamond_f" else "#FFFFFF"
        return f'<polygon points="{P(R(0, 0), R(-9, -5), R(-18, 0), R(-9, 5))}" fill="{fill}" stroke="{color}" stroke-width="1.3"/>'
    if kind == "one":
        return f'<path d="M{P(R(-8, -7))} L{P(R(-8, 7))} M{P(R(-13, -7))} L{P(R(-13, 7))}" stroke="{color}" stroke-width="1.4" fill="none"/>'.replace("M", "M ").replace("L", " L ")
    if kind == "many":
        a, b, c = R(-12, 0), R(0, -7), R(0, 7)
        return (f'<path d="M {a[0]:.1f} {a[1]:.1f} L {b[0]:.1f} {b[1]:.1f} M {a[0]:.1f} {a[1]:.1f} L {c[0]:.1f} {c[1]:.1f}" stroke="{color}" stroke-width="1.4" fill="none"/>'
                f'<path d="M {R(-16, -7)[0]:.1f} {R(-16, -7)[1]:.1f} L {R(-16, 7)[0]:.1f} {R(-16, 7)[1]:.1f}" stroke="{color}" stroke-width="1.4"/>')
    if kind == "zero_many":
        a, b, c = R(-12, 0), R(0, -7), R(0, 7)
        o = R(-20, 0)
        return (f'<path d="M {a[0]:.1f} {a[1]:.1f} L {b[0]:.1f} {b[1]:.1f} M {a[0]:.1f} {a[1]:.1f} L {c[0]:.1f} {c[1]:.1f}" stroke="{color}" stroke-width="1.4" fill="none"/>'
                f'<circle cx="{o[0]:.1f}" cy="{o[1]:.1f}" r="4" fill="#FFFFFF" stroke="{color}" stroke-width="1.3"/>')
    return ""


def _edge_svg(e: Edge):
    if len(e.pts) < 2:
        return ""
    dashed, sm, em = EDGE_STYLE[e.kind]
    c = e.color or LINE
    p = e.pts
    if not e.poly and len(p) >= 4 and (len(p) - 1) % 3 == 0:
        d = f"M {p[0][0]:.1f} {p[0][1]:.1f} " + " ".join(f"C {p[i][0]:.1f} {p[i][1]:.1f} {p[i + 1][0]:.1f} {p[i + 1][1]:.1f} {p[i + 2][0]:.1f} {p[i + 2][1]:.1f}" for i in range(1, len(p) - 1, 3))
        q_end, q_start = p[-2], p[1]
        if math.dist(q_end, p[-1]) < 1:
            q_end = p[-3] if len(p) > 3 else p[0]
        if math.dist(q_start, p[0]) < 1:
            q_start = p[2] if len(p) > 3 else p[-1]
    else:
        d = "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in p)
        q_end, q_start = p[-2], p[1]
    o = [f'<path d="{d}" fill="none" stroke="{c}" stroke-width="1.4"' + (' stroke-dasharray="6 4"' if dashed else "") + "/>"]
    o.append(_marker(em, p[-1], q_end, c))
    o.append(_marker(sm, p[0], q_start, c))
    for txt, pos, col, it in ((e.label, e.lp, INK, e.kind in ("include", "extend")), (e.tail, e.tlp, BRAND, False), (e.head, e.hlp, BRAND, False)):
        if txt and pos:
            ls = txt.split("\n")
            wmax = max(tw(l, 11) for l in ls)
            o.append(f'<rect x="{pos[0] - wmax / 2 - 3:.1f}" y="{pos[1] - 8 * len(ls) - 1:.1f}" width="{wmax + 6:.1f}" height="{16 * len(ls) + 2:.1f}" fill="#FFFFFF" opacity="0.92"/>')
            o.append(_lines(pos[0], pos[1], txt, 11, False, it, color=col, lh=15))
    return "".join(o)


def _cluster_svg(c: Cluster):
    if not c.bb:
        return ""
    x, y, w, h = c.bb
    if c.style == "lane":
        return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#FFFFFF" stroke="{BRAND}" stroke-width="1.2"/>'
                f'<rect x="{x}" y="{y}" width="{w}" height="28" fill="{c.fill or FILL}" stroke="{BRAND}" stroke-width="1.2"/>' + _t(x + w / 2, y + 19, c.label, 13, True))
    if c.style == "package":
        tabw = max(110, tw(c.label, 13, True) + 20)
        return (f'<path d="M{x} {y + 18} V{y} H{x + tabw} V{y + 18} H{x + w} V{y + h} H{x} Z" fill="{c.fill or "#FBFCFF"}" stroke="{BRAND}" stroke-width="1.3"/>'
                f'<path d="M{x} {y + 18} H{x + tabw}" stroke="{BRAND}" stroke-width="1.3"/>' + _t(x + 10, y + 14, c.label, 13, True, anchor="start"))
    dash = ' stroke-dasharray="7 5"' if c.style == "frame" else ""
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{c.fill or "#FBFCFF"}" stroke="{BRAND}" stroke-width="1.4"{dash}/>'
            + _t(x + w / 2, y + 20, c.label, 14, True))


def write_svg(d: Diagram):
    W, H = int(math.ceil(d.W)), int(math.ceil(d.H))
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
         f'<rect width="{W}" height="{H}" fill="#FFFFFF"/>', _t(24, 30, d.title, 16, True, anchor="start")]
    for c in sorted(d.clusters.values(), key=lambda c: (c.bb[2] * c.bb[3]) if c.bb else 0, reverse=True):
        o.append(_cluster_svg(c))
    for x in d.extra:
        if getattr(x, "behind", False):
            o.append(x.svg())
    for e in d.edges:
        o.append(_edge_svg(e))
    for n in d.nodes.values():
        o.append(_node_svg(n))
    for x in d.extra:
        if not getattr(x, "behind", False):
            o.append(x.svg())
    o.append("</svg>")
    svg = "".join(o)
    sp = os.path.join(OUT["svg"], d.name + ".svg")
    open(sp, "w").write(svg)
    subprocess.run(["rsvg-convert", "-z", "2", "-o", os.path.join(OUT["png"], d.name + ".png"), sp], check=True)


# ----------------------------------------------------------------------------------------------- free decorations
class Deco:
    behind = False

    def svg(self):
        return ""

    def drawio(self, nid):
        return ""


class Frame(Deco):
    """UML combined fragment (alt/opt/loop/par) or a plain frame."""
    behind = False

    def __init__(self, x, y, w, h, op, guard="", seps=()):
        self.x, self.y, self.w, self.h, self.op, self.guard, self.seps = x, y, w, h, op, guard, seps

    def svg(self):
        x, y, w, h = self.x, self.y, self.w, self.h
        tag = tw(self.op, 12, True) + 18
        o = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="none" stroke="{MUTED}" stroke-width="1.2"/>',
             f'<path d="M{x} {y + 20} H{x + tag - 8} L{x + tag} {y + 12} V{y}" fill="#F1F5F9" stroke="{MUTED}" stroke-width="1.2"/>',
             _t(x + 7, y + 15, self.op, 12, True, anchor="start")]
        if self.guard:
            g = f"[{self.guard}]"
            o.append(f'<rect x="{x + tag + 4}" y="{y + 2}" width="{tw(g, 12, italic=True) + 8}" height="17" fill="#FFFFFF"/>')
            o.append(_t(x + tag + 8, y + 15, g, 12, italic=True, anchor="start"))
        for sy, g in self.seps:
            o.append(f'<line x1="{x}" y1="{sy}" x2="{x + w}" y2="{sy}" stroke="{MUTED}" stroke-dasharray="6 4"/>')
            if g:
                o.append(f'<rect x="{x + 6}" y="{sy + 2}" width="{tw(f"[{g}]", 12, italic=True) + 8}" height="17" fill="#FFFFFF"/>')
                o.append(_t(x + 10, sy + 15, f"[{g}]", 12, italic=True, anchor="start"))
        return "".join(o)

    def drawio(self, nid):
        g = f"[{self.guard}]" if self.guard else ""
        out = _cell(nid(), f"{self.op}", f"shape=umlFrame;whiteSpace=wrap;html=1;width={tw(self.op, 12, True) + 18:.0f};height=20;fontFamily={FONT};fontSize=12;fontStyle=1;strokeColor={MUTED};fillColor=none;", geo=(self.x, self.y, self.w, self.h))
        if g:
            out += _cell(nid(), g, f"text;html=1;align=left;fontFamily={FONT};fontSize=12;fontStyle=2;fontColor={INK};", geo=(self.x + tw(self.op, 12, True) + 24, self.y, 260, 20))
        for sy, gg in self.seps:
            out += _cell(nid(), "", f"endArrow=none;dashed=1;html=1;strokeColor={MUTED};", vertex=False, pts=[])[:-len('</mxGeometry></mxCell>')].replace('<mxGeometry relative="1" as="geometry">',
                   f'<mxGeometry relative="1" as="geometry"><mxPoint x="{self.x}" y="{sy}" as="sourcePoint"/><mxPoint x="{self.x + self.w}" y="{sy}" as="targetPoint"/>') + "</mxGeometry></mxCell>"
            if gg:
                out += _cell(nid(), f"[{gg}]", f"text;html=1;align=left;fontFamily={FONT};fontSize=12;fontStyle=2;fontColor={INK};", geo=(self.x + 8, sy + 2, 260, 18))
        return out


class FreeLine(Deco):
    def __init__(self, pts, kind="msg", label="", label_at=None, color=None, label_anchor="middle"):
        self.pts, self.kind, self.label, self.label_at, self.color, self.anchor = pts, kind, label, label_at, color, label_anchor

    def svg(self):
        e = Edge("", "", self.kind, "", pts=self.pts, color=self.color)
        out = _edge_svg(e)
        if self.label and self.label_at:
            x, y = self.label_at
            out += _t(x, y, self.label, 12, anchor=self.anchor)
        return out

    def drawio(self, nid):
        e = Edge("", "", self.kind, self.label, color=self.color)
        p = self.pts
        st = _estyle(e).replace("edgeStyle=none;", "edgeStyle=none;")
        inner = "".join(f'<mxPoint x="{x:.1f}" y="{y:.1f}"/>' for x, y in p[1:-1])
        arr = f'<Array as="points">{inner}</Array>' if inner else ""
        return (f'<mxCell id="{nid()}" value="{esc(self.label)}" style="{st}verticalAlign=bottom;" edge="1" parent="1"><mxGeometry relative="1" as="geometry">'
                f'<mxPoint x="{p[0][0]:.1f}" y="{p[0][1]:.1f}" as="sourcePoint"/><mxPoint x="{p[-1][0]:.1f}" y="{p[-1][1]:.1f}" as="targetPoint"/>{arr}</mxGeometry></mxCell>')


class Box(Deco):
    """A free rectangle (activation bar, lifeline head, lane) drawn in both outputs."""

    def __init__(self, x, y, w, h, label="", style="rect", fill=None, stroke=None, behind=False, size=FS, bold=False, dashed=False, stereo=""):
        self.x, self.y, self.w, self.h, self.label, self.style = x, y, w, h, label, style
        self.fill, self.stroke, self.behind, self.size, self.bold, self.dashed, self.stereo = fill, stroke, behind, size, bold, dashed, stereo

    def svg(self):
        n = Node("", self.label, self.style if self.style != "lifeline" else "rect", fill=self.fill, stroke=self.stroke, x=self.x, y=self.y, w=self.w, h=self.h, size=self.size, bold=self.bold, stereo=self.stereo)
        if self.style == "vline":
            return f'<line x1="{self.x}" y1="{self.y}" x2="{self.x}" y2="{self.y + self.h}" stroke="{MUTED}" stroke-width="1.2" stroke-dasharray="6 5"/>'
        if self.style == "act":
            return f'<rect x="{self.x}" y="{self.y}" width="{self.w}" height="{self.h}" fill="#FFFFFF" stroke="{BRAND}" stroke-width="1.3"/>'
        if self.style == "lanebg":
            return f'<rect x="{self.x}" y="{self.y}" width="{self.w}" height="{self.h}" fill="{self.fill}" stroke="{BRAND}" stroke-width="1.1"/>'
        return _node_svg(n)

    def drawio(self, nid):
        if self.style == "vline":
            return (f'<mxCell id="{nid()}" value="" style="endArrow=none;dashed=1;html=1;strokeColor={MUTED};" edge="1" parent="1"><mxGeometry relative="1" as="geometry">'
                    f'<mxPoint x="{self.x}" y="{self.y}" as="sourcePoint"/><mxPoint x="{self.x}" y="{self.y + self.h}" as="targetPoint"/></mxGeometry></mxCell>')
        if self.style == "act":
            return _cell(nid(), "", f"html=1;fillColor=#FFFFFF;strokeColor={BRAND};", geo=(self.x, self.y, self.w, self.h))
        if self.style == "lanebg":
            return _cell(nid(), "", f"html=1;fillColor={self.fill};strokeColor={BRAND};", geo=(self.x, self.y, self.w, self.h))
        n = Node("", self.label, self.style, fill=self.fill, stroke=self.stroke, size=self.size, bold=self.bold, stereo=self.stereo)
        if self.style == "actor":
            return _cell(nid(), html.escape(self.label), _vstyle(n), geo=(self.x + (self.w - 36) / 2, self.y, 36, self.h - 26))
        return _cell(nid(), _html_label(n), _vstyle(n), geo=(self.x, self.y, self.w, self.h))


def make_index():
    """List what was generated (used by the explanation page and the book)."""
    return sorted(f[:-7] for f in os.listdir(OUT["drawio"]) if f.endswith(".drawio"))


# ----------------------------------------------------------------------------------------------- swimlane layout
def swimlanes(d: Diagram, lanes, place, gap_y=46, pad_x=40):
    """Manual swimlane layout: lanes = [(id, title)], place = {node_id: (lane_id, row)}.
    Nodes sit in a grid; edges are routed with right angles; back edges use a channel on the right."""
    TOP = 60
    dx = {n: (v[2] if len(v) > 2 else 0) for n, v in place.items()}
    place = {n: (v[0], v[1]) for n, v in place.items()}
    widths = {}
    for lid, _ in lanes:
        ws = [d.nodes[n].w + 2 * abs(dx[n]) for n, (l, _) in place.items() if l == lid]
        widths[lid] = max(ws + [140]) + 2 * pad_x
    lx, x = {}, 24
    for lid, _ in lanes:
        lx[lid] = x
        x += widths[lid]
    rows = max(r for _, r in place.values()) + 1
    rh = [max([d.nodes[n].h for n, (_, r) in place.items() if r == i] + [20]) for i in range(rows)]
    ry, y = [], TOP + 30 + 26
    for h in rh:
        ry.append(y + h / 2)
        y += h + gap_y
    bottom = y - gap_y + 30
    for n, (l, r) in place.items():
        nd = d.nodes[n]
        nd.x, nd.y = lx[l] + widths[l] / 2 - nd.w / 2 + dx[n], ry[r] - nd.h / 2
        nd.cluster = l
    for lid, title in lanes:
        d.clusters[lid] = Cluster(lid, title, "lane", bb=(lx[lid], TOP, widths[lid], bottom - TOP))
    right = x
    chan = [right + 16]
    cx = lambda n: d.nodes[n].x + d.nodes[n].w / 2
    cy = lambda n: d.nodes[n].y + d.nodes[n].h / 2
    for e in d.edges:
        A, B = d.nodes[e.a], d.nodes[e.b]
        ra, rb = place[e.a][1], place[e.b][1]
        e.poly = True
        if rb > ra:
            x0, y0, x1, y1 = cx(e.a), A.y + A.h, cx(e.b), B.y
            if abs(x0 - x1) < 1:
                e.pts = [(x0, y0), (x1, y1)]
                e.lp = (x0 + 8 + tw(e.label, 11) / 2, y0 + 12) if e.label else None
            elif A.shape == "choice":
                sx = A.x + A.w if x1 > x0 else A.x
                e.pts = [(sx, cy(e.a)), (x1, cy(e.a)), (x1, y1)]
                e.lp = (x1 + 8 + tw(e.label, 11) / 2, cy(e.a) + 14) if e.label else None
            else:
                ym = ry[rb] - rh[rb] / 2 - gap_y / 2
                e.pts = [(x0, y0), (x0, ym), (x1, ym), (x1, y1)]
                e.lp = (x0 + 8 + tw(e.label, 11) / 2, y0 + 12) if e.label else None
        elif rb == ra:
            if A.x < B.x:
                e.pts = [(A.x + A.w, cy(e.a)), (B.x, cy(e.b))]
            else:
                e.pts = [(A.x, cy(e.a)), (B.x + B.w, cy(e.b))]
            e.lp = ((e.pts[0][0] + e.pts[1][0]) / 2, cy(e.a) - 10) if e.label else None
        elif place[e.a][0] == place[e.b][0]:
            # back edge inside one lane: a channel on the lane's left edge
            left = d.__dict__.setdefault("_lchan", {})
            k = place[e.a][0]
            left[k] = left.get(k, 0) + 1
            xl = min(A.x, B.x) - 10 - 12 * left[k]
            e.pts = [(A.x, cy(e.a)), (xl, cy(e.a)), (xl, cy(e.b)), (B.x, cy(e.b))]
            e.lp = (xl - 6 - tw(e.label, 11) / 2, (cy(e.a) + cy(e.b)) / 2) if e.label else None
        else:
            cxr = chan[0]
            chan[0] += 14
            e.pts = [(A.x + A.w, cy(e.a)), (cxr, cy(e.a)), (cxr, cy(e.b)), (B.x + B.w, cy(e.b))]
            e.lp = (cxr + 6 + tw(e.label, 11) / 2, (cy(e.a) + cy(e.b)) / 2) if e.label else None
    d.W = chan[0] + 120
    d.H = bottom + 30
    return d
