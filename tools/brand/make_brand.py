#!/usr/bin/env python3
"""Generează logo-ul (SVG cu text vectorizat) din Bricolage Grotesque."""
import math, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

import pathlib
ROOT=pathlib.Path(__file__).resolve().parents[2]
D=str(ROOT/'apps/web/node_modules/@fontsource-variable/bricolage-grotesque/files')+'/'
def inst(sub, wght=800, wdth=78, opsz=72):
    f=TTFont(D+f'bricolage-grotesque-{sub}-standard-normal.woff2')
    return instancer.instantiateVariableFont(f,{'wght':wght,'wdth':wdth,'opsz':opsz})
FONTS=[inst('latin'),inst('latin-ext')]
UPM=FONTS[0]['head'].unitsPerEm
INK='#18202c'; STAMP='#5b3e9e'; PAPER='#f2f4f1'
# Tricolorul (albastru, galben, roșu), doar în marcă; datele rămân într-o singură nuanță neutră.
RO_BLUE='#002b7f'; RO_YELLOW='#fcd116'; RO_RED='#ce1126'

def glyph(ch):
    for f in FONTS:
        cmap=f.getBestCmap()
        if ord(ch) in cmap:
            return f, cmap[ord(ch)]
    raise KeyError(ch)

def text_path(s, x, y, size, tracking=0.0):
    """Path SVG pentru textul s, cu linia de bază la y; întoarce (d, lățime)."""
    sc=size/UPM; parts=[]; cx=x
    for ch in s:
        f,g=glyph(ch); gs=f.getGlyphSet(); adv=f['hmtx'][g][0]
        pen=SVGPathPen(gs)
        gs[g].draw(TransformPen(pen,(sc,0,0,-sc,cx,y)))
        parts.append(pen.getCommands()); cx+=adv*sc+tracking*size
    return ' '.join(p for p in parts if p), cx-x

def text_on_circle(s, cx, cy, r, size, start_deg=-90, tracking=None):
    """Text pe cerc, în sensul acelor de ceas, cu linia de bază pe cercul de rază r.
    Fără `tracking`, spațierea se calculează ca textul să umple exact tot cercul."""
    sc=size/UPM; parts=[]
    if tracking is None:
        natural=sum(glyph(ch)[0]['hmtx'][glyph(ch)[1]][0]*sc for ch in s)
        tracking=(2*math.pi*r-natural)/len(s)/size
    ang=math.radians(start_deg)
    for ch in s:
        f,g=glyph(ch); gs=f.getGlyphSet(); adv=f['hmtx'][g][0]*sc + tracking*size
        mid=ang+ (adv/2)/r
        px=cx+r*math.cos(mid); py=cy+r*math.sin(mid)
        rot=mid+math.pi/2
        c,sn=math.cos(rot),math.sin(rot)
        # glifa centrată pe orizontală în jurul punctului, rotită tangent la cerc
        w=f['hmtx'][g][0]*sc
        T=(sc*c, sc*sn, sc*sn, -sc*c, px - (w/2)*c, py - (w/2)*sn)
        pen=SVGPathPen(gs); gs[g].draw(TransformPen(pen,T)); parts.append(pen.getCommands())
        ang+=adv/r
    return ' '.join(p for p in parts if p)

def mark(size=200, ring_text=True, color=None, rotate=-9, bg=None, ink=None):
    """Ștampila: inel exterior în tricolor (trei arce), textul și „lei” în cerneală."""
    c=size/2; k=size/200
    ink=ink or INK
    lei,w=text_path('lei',0,0,58*k)
    lei,w=text_path('lei',c-w/2,c+19*k,58*k)
    r=94*k; sw=8*k
    def arc(a0,a1,col):
        x0=c+r*math.cos(math.radians(a0)); y0=c+r*math.sin(math.radians(a0))
        x1=c+r*math.cos(math.radians(a1)); y1=c+r*math.sin(math.radians(a1))
        return f'<path d="M{x0:.2f},{y0:.2f} A{r:.2f},{r:.2f} 0 0 1 {x1:.2f},{y1:.2f}" fill="none" stroke="{col}" stroke-width="{sw:.2f}"/>'
    gap=4
    rings=(arc(-90+gap,30-gap,RO_BLUE)+arc(30+gap,150-gap,RO_YELLOW)+arc(150+gap,270-gap,RO_RED)
           +f'<circle cx="{c}" cy="{c}" r="{51*k}" fill="none" stroke="{ink}" stroke-width="{3*k}"/>')
    ring=''
    if ring_text:
        rings+=f'<circle cx="{c}" cy="{c}" r="{84*k}" fill="none" stroke="{ink}" stroke-width="{1.6*k}"/>'
        t='DOAR SURSE OFICIALE · DOAR SURSE OFICIALE · '
        ring=f'<path d="{text_on_circle(t, c, c, 62*k, 17*k, start_deg=-90)}" fill="{ink}"/>'
    bgr=f'<rect width="{size}" height="{size}" fill="{bg}"/>' if bg else ''
    return (f'{bgr}<g transform="rotate({rotate} {c} {c})">{rings}{ring}'
            f'<path d="{lei}" fill="{ink}"/></g>')

def svg(w,h,body,title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img">'
            f'<title>{title}</title>{body}</svg>\n')

TITLE='Unde se duc banii noștri?'
out=str(ROOT/'tools'/'brand')+'/'
import os; os.makedirs(out,exist_ok=True)
# 1) Semnul (ștampila), complet
open(out+'semn.svg','w').write(svg(200,200,mark(200),TITLE))
# 2) Favicon: inel + „lei”, fără text pe cerc, fără rotație (lizibil la 16–32 px)
def favicon(size, bg=None):
    c=size/2; k=size/32; r=13.2*k; sw=3.4*k
    lei,w=text_path('lei',0,0,15*k); lei,w=text_path('lei',c-w/2,c+5*k,15*k)
    def arc(a0,a1,col):
        x0=c+r*math.cos(math.radians(a0)); y0=c+r*math.sin(math.radians(a0))
        x1=c+r*math.cos(math.radians(a1)); y1=c+r*math.sin(math.radians(a1))
        return f'<path d="M{x0:.2f},{y0:.2f} A{r:.2f},{r:.2f} 0 0 1 {x1:.2f},{y1:.2f}" fill="none" stroke="{col}" stroke-width="{sw:.2f}"/>'
    bgr=f'<rect width="{size}" height="{size}" rx="{6*k}" fill="{bg}"/>' if bg else ''
    return (bgr+arc(-90,30,RO_BLUE)+arc(30,150,RO_YELLOW)+arc(150,270,RO_RED)+f'<path d="{lei}" fill="{INK}"/>')
open(out+'favicon.svg','w').write(svg(32,32,favicon(32),TITLE))
open(out+'icon-app.svg','w').write(svg(512,512,f'<rect width="512" height="512" fill="{PAPER}"/>'+f'<g transform="translate(56 56) scale(2)">{mark(200)}</g>',TITLE))
# 3) Logo orizontal: semn + cuvinte pe două rânduri
l1,w1=text_path('Unde se duc',0,0,64); l2,w2=text_path('banii noștri?',0,0,64)
H=200; X=225
l1,w1=text_path('Unde se duc',X,92,64); l2,w2=text_path('banii noștri?',X,158,64)
W=int(X+max(w1,w2)+12)
open(out+'logo.svg','w').write(svg(W,H,mark(200)+f'<path d="{l1} {l2}" fill="{INK}"/>',TITLE))
inv=mark(200,ink=PAPER)+f'<path d="{l1} {l2}" fill="{PAPER}"/>'
open(out+'logo-intunecat.svg','w').write(svg(W,H,f'<rect width="{W}" height="{H}" fill="{INK}"/>'+inv,TITLE))
# 4) Imagine pentru rețele sociale 1200x630
g1,_=text_path('Unde se duc',80,250,118); g2,_=text_path('banii noștri?',80,375,118)
s1,_=text_path('Bugetele, contractele și legile României,',80,470,34)
s2,_=text_path('citite din sursele oficiale.',80,515,34)
dom,_=text_path('undeseducbaniinostri.ro',80,585,30)
og=(f'<rect width="1200" height="630" fill="{PAPER}"/>'
    + ''.join(f'<line x1="0" x2="1200" y1="{y}" y2="{y}" stroke="#c9d3cb" stroke-width="1"/>' for y in range(42,630,42))
    + f'<rect x="0" y="0" width="400" height="10" fill="{RO_BLUE}"/><rect x="400" y="0" width="400" height="10" fill="{RO_YELLOW}"/><rect x="800" y="0" width="400" height="10" fill="{RO_RED}"/>'
    + f'<path d="{g1} {g2}" fill="{INK}"/><path d="{s1} {s2}" fill="#4a5563"/><path d="{dom}" fill="{RO_BLUE}"/>'
    + f'<g transform="translate(840 150) scale(1.55)">{mark(200)}</g>')
open(out+'og.svg','w').write(svg(1200,630,og,TITLE))
# 5) Copertă pentru rețele 1500x500: textul la mijloc, departe de colțul acoperit de avatar
def centered(t, y, size):
    _, w = text_path(t, 0, 0, size)
    return text_path(t, 750 - w / 2, y, size)[0]
banner=(f'<rect width="1500" height="500" fill="{PAPER}"/>'
    + ''.join(f'<line x1="0" x2="1500" y1="{y}" y2="{y}" stroke="#c9d3cb" stroke-width="1"/>' for y in range(42,500,42))
    + f'<rect x="0" y="0" width="500" height="10" fill="{RO_BLUE}"/><rect x="500" y="0" width="500" height="10" fill="{RO_YELLOW}"/><rect x="1000" y="0" width="500" height="10" fill="{RO_RED}"/>'
    + f'<path d="{centered("Unde se duc banii noștri?", 225, 84)}" fill="{INK}"/>'
    + f'<path d="{centered("Fiecare cifră, cu sursa oficială.", 305, 40)}" fill="#4a5563"/>'
    + f'<path d="{centered("undeseducbaniinostri.ro", 380, 34)}" fill="{RO_BLUE}"/>')
open(out+'coperta.svg','w').write(svg(1500,500,banner,TITLE))
print('ok', W)
