"""Generate Nine logo SVGs (current, fixed, concepts). Units: em from Octo.astro, scaled to a 256 canvas."""
import math
CORAL, PAPER, ABYSS = "#F0705A", "#F5F1EA", "#12142E"
S, OX, OY = 270, 128 - 0.5*270, 128 - 0.493*270   # em -> px, centre the mark
def p(x, y): return f"{OX+x*S:.2f} {OY+y*S:.2f}"
def L(v): return f"{v*S:.2f}"

def head(x0, y0, w, h, rt, rb):
    x1, y1 = x0+w, y0+h
    return (f"M{p(x0+rt,y0)} H{OX+(x1-rt)*S:.2f} A{L(rt)} {L(rt)} 0 0 1 {p(x1,y0+rt)} "
            f"V{OY+(y1-rb)*S:.2f} A{L(rb)} {L(rb)} 0 0 1 {p(x1-rb,y1)} H{OX+(x0+rb)*S:.2f} "
            f"A{L(rb)} {L(rb)} 0 0 1 {p(x0,y1-rb)} V{OY+(y0+rt)*S:.2f} A{L(rt)} {L(rt)} 0 0 1 {p(x0+rt,y0)} Z")

def capsule(a, b, r):
    (x1, y1), (x2, y2) = a, b
    dx, dy = x2-x1, y2-y1; n = math.hypot(dx, dy); nx, ny = -dy/n*r, dx/n*r
    return (f"M{p(x1+nx,y1+ny)} L{p(x2+nx,y2+ny)} A{L(r)} {L(r)} 0 0 0 {p(x2-nx,y2-ny)} "
            f"L{p(x1-nx,y1-ny)} A{L(r)} {L(r)} 0 0 0 {p(x1+nx,y1+ny)} Z")

def rect_arm(px, py, w, h, deg, ox):
    """CSS arm: box w*h, top-left at (px,py), rotated deg around (px+ox, py), rounded bottom."""
    r = w/2; t = math.radians(deg); c, s = math.cos(t), math.sin(t)
    def R(x, y):
        x -= ox; return (px+ox + x*c - y*s, py + x*s + y*c)
    pts = [R(0,0), R(w,0), R(w,h-r), R(0,h-r)]
    (a,b,cc,d) = pts
    return f"M{p(*a)} L{p(*b)} L{p(*cc)} A{L(r)} {L(r)} 0 0 1 {p(*d)} Z"

def eyes(cx=(0.365, 0.635), cy=0.375, rx=0.075, ry=0.085, pr=0.0375, dx=0):
    out = ""
    for x in cx:
        out += f'<ellipse cx="{OX+x*S:.2f}" cy="{OY+cy*S:.2f}" rx="{L(rx)}" ry="{L(ry)}" fill="{PAPER}"/>'
        out += f'<circle cx="{OX+(x+dx)*S:.2f}" cy="{OY+cy*S:.2f}" r="{L(pr)}" fill="{ABYSS}"/>'
    return out

def svg(body, extra=""):
    parts = ["M" + q for q in body.split(" M")]; parts[0] = parts[0][1:]
    paths = "".join(f'<path d="{q.strip()}"/>' for q in parts)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g fill="{CORAL}">{paths}</g>{extra}</svg>\n'

# Current geometry, 1:1 from Octo.astro (radii scaled by CSS: .58/.64)
f = 0.58/0.64; RT, RB = 0.38*f, 0.26*f
HEAD = head(0.12, 0.04, 0.76, 0.58, RT, RB)
W = 0.115; X0 = 0.1525; TOP = 0.59
heights = [0.30, 0.36, 0.33, 0.36, 0.30]; rots = [26, 9, 0, -9, -26]; oxs = [W, W/2, W/2, W/2, 0]
cur = HEAD + " " + " ".join(rect_arm(X0+i*0.145, TOP, W, heights[i], rots[i], oxs[i]) for i in range(5))
open("current.svg", "w").write(svg(cur, eyes()))

# Minimal fix: same legs, same angles, same tips. Each leg becomes a capsule along its own axis
# whose top end is buried inside the head, so no square corner pokes out past the curve.
def axis(i):
    t = math.radians(rots[i]); c, s = math.cos(t), math.sin(t); r = W/2
    px, py = X0+i*0.145+oxs[i], TOP
    def R(x, y): x -= oxs[i]; return (px + x*c - y*s, py + x*s + y*c)
    top, bot = R(r, 0), R(r, heights[i]-r)
    ux, uy = top[0]-bot[0], top[1]-bot[1]; n = math.hypot(ux, uy)
    top = (top[0]+ux/n*0.12, top[1]+uy/n*0.12)   # extend 0.12em up into the head
    return top, bot
fixed = HEAD + " " + " ".join(capsule(*axis(i), W/2) for i in range(5))
open("fix.svg", "w").write(svg(fixed, eyes()))

# A — Radiate: every arm points back to one centre inside the head.
C = (0.5, 0.0); w = 0.12
def ray(deg, r0, r1):
    t = math.radians(deg); return ((C[0]+r0*math.sin(t), C[1]+r0*math.cos(t)), (C[0]+r1*math.sin(t), C[1]+r1*math.cos(t)))
arms = [(-30, 0.80), (-15, 0.88), (0, 0.88), (15, 0.88), (30, 0.80)]
a = head(0.13, 0.04, 0.74, 0.58, 0.37, 0.21) + " " + " ".join(capsule(*ray(d, 0.42, l), w/2) for d, l in arms)
open("concept-a.svg", "w").write(svg(a, eyes(cy=0.34, rx=0.082, ry=0.094, pr=0.042)))

# B — Meet: two centre arms join in a U at the bottom (agreement), outer arms splay.
cx, Ro, Ri, top, yb = 0.5, 0.19, 0.075, 0.50, 0.75
u = (f"M{p(cx-Ro,top)} V{OY+yb*S:.2f} A{L(Ro)} {L(Ro)} 0 0 0 {p(cx+Ro,yb)} V{OY+top*S:.2f} "
     f"H{OX+(cx+Ri)*S:.2f} V{OY+yb*S:.2f} A{L(Ri)} {L(Ri)} 0 0 1 {p(cx-Ri,yb)} V{OY+top*S:.2f} Z")
b = (head(0.13, 0.04, 0.74, 0.58, 0.37, 0.21) + " " + u + " " +
     capsule((0.28, 0.48), (0.28-0.41*0.5, 0.48+0.41*math.sqrt(3)/2), 0.06) + " " + capsule((0.72, 0.48), (0.72+0.41*0.5, 0.48+0.41*math.sqrt(3)/2), 0.06))
open("concept-b.svg", "w").write(svg(b, eyes(cy=0.33, rx=0.082, ry=0.094, pr=0.042)))

# C — Huddle: Nine seen from above, eight arms around one head like a round table.
c = f"M{p(0.5,0.493-0.25)} A{L(0.25)} {L(0.25)} 0 1 1 {p(0.5,0.493+0.25)} A{L(0.25)} {L(0.25)} 0 1 1 {p(0.5,0.493-0.25)} Z"
for k in range(8):
    t = math.radians(22.5 + k*45)
    c += " " + capsule((0.5+0.2*math.cos(t), 0.493+0.2*math.sin(t)), (0.5+0.40*math.cos(t), 0.493+0.40*math.sin(t)), 0.06)
open("concept-c.svg", "w").write(svg(c, eyes(cx=(0.41, 0.59), cy=0.493, rx=0.07, ry=0.08, pr=0.038)))
