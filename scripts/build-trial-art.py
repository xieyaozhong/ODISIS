"""Cuts the stage sets and shadow puppets of the four trials out of the paintings.

    gcc -O3 -march=native -ffast-math -o /tmp/inpaint scripts/inpaint.c -lm
    python3 scripts/build-trial-art.py <folder with the original PNGs> /tmp/inpaint

- courtyard.webp  the palace court without its axes, bow and waiting woman
- cave.webp  the giant above his flock, after the stake: the eye is shut
- sheep-1, sheep-2, giant-arm, bow-arm, sea-head .webp  puppets with clean edges
- sea.webp, rock.webp  strips that repeat from top to bottom
- whirlpool.webp  the painted whirlpool laid flat, to be turned
- reef.webp  a rock with the sea breaking on it
- floor.webp  the beach of Proteus without its seals, for the floor of the cave

The originals are in the git history, see scripts/build-art.py. Needs: pip
install opencv-python-headless pillow
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

SOURCE, INPAINT = Path(sys.argv[1]), sys.argv[2]
OUT = Path(__file__).resolve().parent.parent / "public" / "images" / "trials"
OUT.mkdir(parents=True, exist_ok=True)
WORK = Path(tempfile.mkdtemp())
TONE = np.clip(np.round((np.clip((np.arange(256) - 2) / 253, 0, 1) ** 0.8) * 255), 0, 255).astype(np.uint8)
BRONZE = np.array([106, 164, 216], np.float32)  # BGR


def painting(name):
    return cv2.LUT(cv2.imread(str(SOURCE / f"{name}.png")), TONE)  # the same curve as build-art.py


def save(name, image, quality):
    mode = cv2.COLOR_BGRA2RGBA if image.shape[2] == 4 else cv2.COLOR_BGR2RGB
    Image.fromarray(cv2.cvtColor(image, mode)).save(OUT / f"{name}.webp", quality=quality, method=6, alpha_quality=92)
    print(f"{name:10} {image.shape[1]}x{image.shape[0]}  {(OUT / f'{name}.webp').stat().st_size // 1024} KB")


def fill(image, hole, bad, seed=1, reach=1 << 20):
    """Paint over `hole` with texture from elsewhere, at most `reach` rows away and never from `bad`."""
    cv2.imwrite(str(WORK / "in.ppm"), image)
    cv2.imwrite(str(WORK / "hole.pgm"), hole)
    cv2.imwrite(str(WORK / "bad.pgm"), bad)
    subprocess.run([INPAINT, *(str(WORK / f) for f in ("in.ppm", "hole.pgm", "bad.pgm", "out.ppm")), str(seed), str(reach)], check=True)
    done = cv2.imread(str(WORK / "out.ppm"))
    soft = np.maximum(cv2.GaussianBlur(hole, (0, 0), 1.6)[..., None] / 255.0, (hole > 0)[..., None] * 0.9)
    return (image * (1 - soft) + done * soft).round().astype(np.uint8)


# --------------------------------------------------------------------------
# The court


def courtyard():
    image = painting("homecoming")
    height, width = image.shape[:2]
    shape = (height, width)
    hole = np.zeros(shape, np.uint8)
    poly = lambda mask, points, value=255: cv2.fillPoly(mask, [np.array(points, np.int32)], value)
    box = lambda x0, y0, x1, y1: poly(np.zeros(shape, np.uint8), [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
    only = lambda *boxes: 255 - np.maximum.reduce([box(*b) for b in boxes])
    # blade, shaft and foot of each axe
    for (bx0, bx1), (by0, by1), (sx0, sx1), (fx0, fx1), (fy0, fy1) in [
        ((645, 768), (386, 556), (695, 728), (668, 748), (655, 790)),
        ((798, 918), (420, 572), (841, 880), (824, 896), (655, 774)),
        ((942, 1040), (454, 580), (976, 1009), (960, 1022), (655, 757)),
        ((1062, 1144), (478, 588), (1091, 1118), (1076, 1132), (655, 745)),
        ((1156, 1228), (498, 594), (1181, 1206), (1170, 1216), (655, 732)),
        ((1238, 1294), (519, 600), (1256, 1277), (1247, 1285), (652, 725)),
    ]:
        for x0, y0, x1, y1 in ((bx0, by0, bx1, by1), (sx0, by1 - 15, sx1, fy0 + 15), (fx0, fy0, fx1, fy1)):
            cv2.rectangle(hole, (x0 - 5, y0 - 5), (x1 + 5, y1 + 5), 255, -1)
    poly(hole, [(560, 440), (700, 456), (1335, 556), (1335, 584), (700, 500), (560, 492)])  # the arrow's light
    poly(hole, [(590, 300), (604, 306), (580, 345), (584, 370), (596, 420), (588, 452), (572, 480), (572, 500), (556, 516), (544, 522), (536, 560), (520, 585), (480, 600), (452, 618), (434, 632), (424, 626), (436, 604), (462, 588), (466, 580), (470, 500), (466, 462), (460, 458), (476, 404), (492, 416), (512, 436), (536, 470), (552, 466), (560, 440), (566, 410), (566, 360), (576, 330)])
    poly(hole, [(572, 322), (584, 330), (500, 432), (488, 424)])  # bowstring
    poly(hole, [(455, 480), (470, 455), (476, 468), (462, 486)])
    door = poly(np.zeros(shape, np.uint8), [(1428, 506), (1478, 506), (1486, 560), (1494, 690), (1430, 690), (1428, 600)])

    part = lambda x0, y0, x1, y1: cv2.bitwise_and(left, box(x0, y0, x1, y1))
    left = hole.copy()
    bow = part(0, 0, 605, height)
    left = cv2.subtract(left, bow)
    feet = part(0, 618, width, height)
    left = cv2.subtract(left, feet)
    leaf = part(1308, 0, width, height)
    column = part(1238, 0, 1307, height)
    pier = part(1150, 0, 1237, height)
    sky = part(0, 0, 935, 525)
    wall = part(936, 0, 1149, 589)
    steps = left
    for piece in (leaf, column, pier, sky, wall):
        steps = cv2.subtract(steps, piece)

    # never copy from the tree, the hero, the roots, the moon or the gate
    far = poly(np.zeros(shape, np.uint8), [(150, 0), (1100, 0), (1100, 150), (980, 235), (700, 240), (560, 250), (500, 300), (500, 820), (600, 870), (640, 936), (0, 936), (0, 0)])
    cv2.circle(far, (636, 221), 70, 255, -1)
    cv2.rectangle(far, (1306, 0), (width, 712), 255, -1)
    poly(far, [(1250, 712), (1664, 712), (1664, 936), (1180, 936)])

    out = fill(image, door, only((1392, 300, 1505, 676)), 3, 14)
    todo = hole.copy()

    def work(piece, bad, seed, reach):
        nonlocal out, todo
        todo = cv2.subtract(todo, piece)
        out = fill(out, piece, cv2.max(bad, todo), seed, reach)

    work(feet, far, 1, 26)
    work(leaf, only((1312, 340, 1390, 690)), 1, 120)
    work(column, only((1240, 330, 1306, 690)), 1, 230)
    work(pier, only((1152, 380, 1236, 660)), 1, 140)
    work(sky, only((606, 240, 932, 540)), 1, 70)
    work(wall, cv2.min(255 - poly(np.zeros(shape, np.uint8), [(944, 452), (1150, 440), (1150, 600), (944, 600)]), only((700, 572, 940, 640))), 1, 110)
    ground = far.copy()
    ground[676:] = 255
    ground[:380] = 255
    cv2.rectangle(ground, (1150, 0), (width, height), 255, -1)
    work(steps, ground, 1, 60)
    cloak = cv2.bitwise_and(bow, poly(np.zeros(shape, np.uint8), [(380, 300), (462, 335), (480, 400), (478, 420), (466, 452), (470, 520), (468, 640), (380, 640)]))
    work(cloak, only((330, 430, 452, 640)), 5, 60)
    work(cv2.subtract(bow, cloak), only((474, 290, 760, 660)), 6, 18)
    return out


def cave():
    image = painting("monsters")[:345]
    shape = image.shape[:2]
    lens = lambda points: cv2.fillPoly(np.zeros(shape, np.uint8), [np.array(points, np.int32)], 255)
    eye = lens([(580, 152), (596, 146), (612, 142), (630, 142), (645, 149), (654, 160), (657, 171), (650, 179), (640, 181), (620, 181), (604, 175), (593, 166)])
    skin = 255 - np.maximum(lens([(556, 146), (584, 158), (604, 180), (606, 192), (590, 196), (562, 178)]), lens([(588, 122), (640, 116), (662, 128), (664, 148), (640, 132), (600, 130)]))
    out = fill(image, eye, skin, 2, 80)
    size = 8  # drawn large, then set down small, so the lines stay fine
    patch = cv2.resize(out[130:225, 570:670], None, fx=size, fy=size, interpolation=cv2.INTER_CUBIC)
    at = lambda points: [((np.array(points, np.float32) - [570, 130]) * size).astype(np.int32)]
    shade = np.zeros(patch.shape[:2], np.float32)
    cv2.ellipse(shade, ((630 - 570) * size, (168 - 130) * size), (15 * size, 9 * size), 12, 0, 360, 1, -1)
    shade = cv2.GaussianBlur(shade, (0, 0), 5 * size)[..., None] * 0.75
    patch = (patch * (1 - shade) + np.array([10, 10, 18]) * shade).astype(np.uint8)
    for line in ([(631, 167), (625, 158), (617, 153)], [(634, 166), (639, 156), (646, 152)], [(629, 170), (618, 168), (607, 163)], [(638, 169), (647, 168), (652, 163)], [(633, 165), (631, 154), (633, 147)], [(626, 172), (616, 175), (609, 173)]):
        cv2.polylines(patch, at(line), False, (44, 60, 118), int(0.8 * size), cv2.LINE_AA)
    cv2.polylines(patch, at([(629, 183), (627, 192), (629, 200), (626, 211), (627, 219)]), False, (26, 30, 74), int(1.4 * size), cv2.LINE_AA)
    out[130:225, 570:670] = cv2.resize(patch, (100, 95), interpolation=cv2.INTER_AREA)
    return out


# --------------------------------------------------------------------------
# Puppets


def cut(image, outline, grow, shrink, up=2, open_from=None, holes=(), solids=()):
    """A figure cut out along its own edge, starting from a rough outline."""
    outline = np.array(outline, np.float32)
    x0, y0 = np.maximum(0, np.floor(outline.min(0) - grow - 10)).astype(int)
    x1, y1 = np.ceil(outline.max(0) + grow + 10).astype(int)
    piece = cv2.resize(image[y0:y1, x0:x1], None, fx=up, fy=up, interpolation=cv2.INTER_LANCZOS4)
    place = lambda points: ((np.array(points, np.float32) - [x0, y0]) * up).round().astype(np.int32)
    disc = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(r * up) + 1,) * 2)
    solid = cv2.fillPoly(np.zeros(piece.shape[:2], np.uint8), [place(outline)], 255)
    mask = np.full(solid.shape, cv2.GC_BGD, np.uint8)
    mask[cv2.dilate(solid, disc(grow)) > 0] = cv2.GC_PR_BGD
    mask[solid > 0] = cv2.GC_PR_FGD
    mask[cv2.erode(solid, disc(shrink)) > 0] = cv2.GC_FGD
    for gap in holes:
        cv2.fillPoly(mask, [place(gap)], cv2.GC_BGD)
    for patch in solids:
        cv2.fillPoly(mask, [place(patch)], cv2.GC_FGD)
    cv2.grabCut(piece, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    alpha = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
    _, labels, stats, _ = cv2.connectedComponentsWithStats(alpha)
    alpha = np.where(labels == 1 + np.argmax(stats[1:, 4]), 255, 0).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(255 - alpha)
    for index in range(1, count):
        if stats[index, 4] < (open_from or 60 * up * up):
            alpha[labels == index] = 255
    alpha = cv2.GaussianBlur(cv2.medianBlur(alpha, 2 * int(1.5 * up) + 1), (0, 0), 0.8 * up)
    # the edge takes its colour from the figure, not from the sky behind it
    colour = piece.astype(np.float32)
    core = (alpha > 235).astype(np.float32)[..., None]
    near = cv2.GaussianBlur(colour * core, (0, 0), 1.6 * up) / (cv2.GaussianBlur(core, (0, 0), 1.6 * up)[..., None] + 1e-4)
    inside = np.clip((alpha.astype(np.float32) - 40) / 195, 0, 1)[..., None]
    colour = colour * inside + near * (1 - inside)
    # and the thin line of bronze every figure in the paintings has, brightest where the light falls
    shade = alpha.astype(np.float32) / 255
    slope = cv2.GaussianBlur(shade, (0, 0), 1.2 * up)
    gx, gy = cv2.Sobel(slope, cv2.CV_32F, 1, 0), cv2.Sobel(slope, cv2.CV_32F, 0, 1)
    size = np.sqrt(gx * gx + gy * gy) + 1e-6
    light = np.clip((-gx / size) * 0.55 + (gy / size) * 0.75, 0, 1)
    line = np.exp(-(((slope - 0.72) / 0.17) ** 2)) * (0.28 + 0.62 * light)
    worn = cv2.GaussianBlur(np.random.default_rng(4).random(line.shape).astype(np.float32), (0, 0), 1.7 * up)
    line = line * np.clip((worn - 0.47) / 0.045 + 0.55, 0.25, 1)
    colour = colour * (1 - line[..., None]) + BRONZE * line[..., None]
    return np.dstack([np.clip(colour, 0, 255).astype(np.uint8), alpha])


def puppets():
    monsters, court, storm = painting("monsters"), painting("homecoming"), painting("sirens-storm")
    flock = lambda points: [(x / 1.86, y / 1.86 + 690) for x, y in points]
    reach = lambda points: [(780 + x / 1.5, 150 + (y - 472) / 1.5) for x, y in points]
    beast = lambda points: [(1140 + (x - 592) / 1.4815, 60 + (y - 401) / 1.4815) for x, y in points]
    front = flock([(955, 300), (962, 255), (985, 215), (1015, 187), (1060, 170), (1110, 166), (1160, 176), (1210, 186), (1260, 196), (1310, 206), (1350, 216), (1385, 206), (1412, 216), (1450, 216), (1480, 228), (1502, 255), (1525, 288), (1531, 310), (1515, 328), (1495, 322), (1470, 305), (1440, 300), (1420, 312), (1395, 332), (1370, 360), (1350, 382), (1320, 396), (1290, 400), (1250, 386), (1210, 390), (1160, 386), (1110, 370), (1060, 360), (1010, 350), (975, 345), (957, 325)])
    second = flock([(204, 176), (209, 140), (225, 98), (260, 60), (310, 46), (360, 42), (420, 45), (480, 50), (540, 52), (556, 38), (585, 36), (605, 24), (628, 20), (652, 36), (677, 66), (693, 100), (685, 118), (665, 118), (640, 108), (620, 106), (600, 128), (580, 158), (560, 192), (545, 216), (510, 218), (470, 222), (430, 226), (390, 226), (340, 216), (300, 216), (260, 216), (220, 206)])
    arm = reach([(0, 618), (40, 628), (72, 642), (100, 636), (150, 640), (200, 658), (250, 680), (300, 692), (345, 696), (385, 682), (412, 670), (442, 668), (449, 680), (425, 698), (412, 706), (450, 692), (482, 682), (498, 692), (490, 706), (455, 710), (425, 724), (460, 728), (498, 750), (494, 766), (468, 764), (425, 752), (445, 772), (464, 798), (455, 810), (436, 800), (415, 780), (385, 790), (350, 790), (370, 820), (372, 840), (355, 844), (330, 822), (305, 795), (290, 775), (250, 772), (200, 790), (150, 798), (100, 792), (60, 780), (30, 768), (0, 770)])
    bow = [(476, 402), (494, 414), (507, 436), (520, 462), (536, 476), (549, 476), (553, 470), (560, 456), (556, 450), (566, 446), (578, 432), (583, 415), (580, 390), (572, 362), (571, 345), (578, 325), (588, 312), (597, 307), (599, 311), (588, 326), (582, 345), (584, 362), (592, 400), (592, 426), (584, 446), (574, 456), (573, 466), (562, 476), (567, 488), (563, 498), (555, 508), (546, 513), (540, 514), (538, 527), (532, 532), (530, 548), (520, 560), (500, 574), (478, 586), (456, 598), (442, 612), (434, 625), (430, 622), (434, 608), (450, 592), (476, 578), (500, 564), (512, 552), (518, 538), (514, 524), (526, 512), (534, 508), (526, 500), (522, 490), (500, 478), (476, 466), (462, 454), (468, 430)]
    head = beast([(690, 730), (700, 700), (720, 675), (745, 660), (775, 655), (800, 665), (830, 690), (840, 730), (845, 800), (780, 800), (775, 760), (760, 735), (740, 730), (725, 745), (712, 750), (700, 745), (705, 730)])
    throat = [(1240, 267), (1246, 263), (1255, 264), (1262, 270), (1264, 281), (1256, 277), (1244, 275)]
    save("sheep-1", cut(monsters, front, 7, 7, solids=[[(726, 804), (738, 800), (760, 803), (758, 818), (732, 819)]]), 82)
    save("sheep-2", cut(monsters, second, 5, 7), 82)
    limb = cut(monsters, arm, 9, 9, open_from=30)
    # the shoulder end is lost in the dark of the cave
    limb[..., 3] = (limb[..., 3] * np.clip((np.arange(limb.shape[1]) - 44) / 80, 0, 1)).astype(np.uint8)
    save("giant-arm", limb, 84)
    save("bow-arm", cut(court, bow, 5, 3, open_from=30), 86)
    neck = cut(storm, head, 9, 8, up=3, open_from=30, holes=[throat])
    neck[..., 3] = (neck[..., 3] * np.clip((366 - np.arange(neck.shape[0])) / 60, 0, 1)[:, None]).astype(np.uint8)
    save("sea-head", neck, 86)


# --------------------------------------------------------------------------
# Water and rock


def strip(source, joint, seed):
    """Repeats from top to bottom: a joint is painted between its foot and its head."""
    height, width = source.shape[:2]
    top = min(160, height // 2)
    image = np.vstack([source, np.zeros((joint, width, 3), np.uint8), source[:top]])
    hole = np.zeros(image.shape[:2], np.uint8)
    hole[height : height + joint] = 255
    return fill(image, hole, np.zeros_like(hole), seed)[: height + joint]


def sea():
    image, width = painting("departure"), 720
    columns, rows, y = [], [], 640.0
    while y < 934:  # lay the water flat: every wave the same size, near or far
        half = 190 + 240 * (y - 600) / 341
        columns.append(1240 - half + np.arange(width) * half * 2 / width)
        rows.append(np.full(width, y))
        y += half * 2 / width * 0.86
    flat = strip(cv2.remap(image, np.array(columns, np.float32), np.array(rows, np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT), 96, 5)
    tone = flat.astype(np.float32)
    low = cv2.GaussianBlur(np.vstack([tone] * 3), (0, 0), 70)[len(tone) : 2 * len(tone)]
    return np.clip((tone - low + low.mean((0, 1)) * np.array([1.22, 1.1, 0.92])) * 1.06, 0, 255).astype(np.uint8)


def whirlpool(size=600):
    storm = painting("sirens-storm").astype(np.float32)
    grid = (np.mgrid[0:size, 0:size].astype(np.float32) + 0.5 - size / 2) / (size / 2)
    radius, turn = np.sqrt(grid[0] ** 2 + grid[1] ** 2), np.arctan2(grid[0], grid[1])

    def look(angle):  # the far side of the funnel, where the painting shows every ring
        q = np.clip(radius, 0, 1.12)
        return cv2.remap(storm, (1281 - 20 * q + (6 + 300 * q) * np.cos(angle)).astype(np.float32), (733 + (2 + 172 * q) * np.sin(angle)).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)

    # three turns of that one side, each melting into the next
    third = 2 * np.pi / 3
    local = np.mod(turn, third)
    mix = np.clip(local / np.radians(38), 0, 1)[..., None]
    mix = mix * mix * (3 - 2 * mix)
    flat = look(local - np.radians(152)) * mix + look(local - np.radians(152) + third) * (1 - mix)
    flat = np.clip(flat * (0.24 + 0.94 * np.clip(radius / 0.66, 0, 1)[..., None] ** 1.1), 0, 255)
    edge = np.clip((1 - radius) / 0.3, 0, 1)
    return np.dstack([flat, edge * edge * (3 - 2 * edge) * 255]).astype(np.uint8)


def reef():
    piece = cv2.resize(painting("giant-hunger")[596:762, 1290:1540], None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    height, width = piece.shape[:2]
    y, x = np.mgrid[0:height, 0:width].astype(np.float32)
    round_ = np.sqrt(((x - width * 0.485) / (width * 0.5)) ** 2 + ((y - height * 0.53) / (height * 0.5)) ** 2)
    rough = cv2.GaussianBlur(np.random.default_rng(9).random((height, width)).astype(np.float32), (0, 0), 11)
    edge = np.clip((1.0 - round_ + (rough - rough.mean()) * 5) / 0.36, 0, 1)
    return np.dstack([piece, (edge * edge * (3 - 2 * edge) * 255).astype(np.uint8)])


def floor(width=1280, height=300):
    beach = painting("proteus-egypt")[700:941, 40 : 40 + width]
    seals = [
        [(10, 110), (40, 60), (60, 0), (390, 0), (440, 50), (470, 95), (465, 112), (430, 120), (330, 120), (300, 128), (200, 124), (110, 142), (60, 140), (20, 132)],
        [(618, 88), (640, 50), (690, 10), (740, 0), (890, 0), (940, 40), (952, 88), (915, 104), (860, 98), (740, 90), (640, 94)],
        [(438, 180), (460, 140), (520, 105), (590, 92), (660, 105), (740, 135), (790, 195), (798, 218), (760, 226), (690, 230), (640, 236), (600, 241), (470, 241), (442, 215)],
        [(922, 186), (950, 150), (1010, 110), (1080, 75), (1140, 66), (1200, 80), (1260, 120), (1290, 165), (1360, 178), (1368, 192), (1290, 218), (1240, 216), (1180, 210), (1130, 224), (1060, 226), (1030, 209), (950, 202)],
        [(1286, 142), (1330, 105), (1400, 92), (1470, 97), (1540, 135), (1588, 165), (1570, 184), (1480, 196), (1420, 189), (1350, 169), (1300, 154)],
    ]
    image = np.zeros((height, width, 3), np.uint8)
    image[: beach.shape[0]] = beach
    hole = np.full((height, width), 255, np.uint8)
    hole[14 : beach.shape[0]] = 0
    for seal in seals:
        cv2.fillPoly(hole, [np.array([(x - 40, y) for x, y in seal], np.int32)], 255)
    hole = cv2.dilate(hole, np.ones((9, 9), np.uint8))
    sand = fill(image, hole, np.zeros_like(hole), 3).astype(np.float32)
    low = cv2.GaussianBlur(sand, (0, 0), 60)
    return np.clip((sand - low * 0.72 + low.mean((0, 1)) * 0.72) * np.array([0.9, 0.96, 1.04]), 0, 255).astype(np.uint8)[:276]


if __name__ == "__main__":
    court = courtyard()
    save("courtyard", cv2.resize(court, (1440, 810), interpolation=cv2.INTER_AREA), 80)
    save("cave", cave(), 80)
    puppets()
    save("sea", sea(), 72)
    save("whirlpool", whirlpool(), 80)
    save("reef", reef(), 80)
    save("floor", floor(), 66)
    wall = strip(painting("giant-hunger")[290:575, 1185:1420], 90, 3)
    wall = strip(wall.transpose(1, 0, 2).copy(), 65, 2).transpose(1, 0, 2).copy()  # and from side to side
    save("rock", wall, 74)
