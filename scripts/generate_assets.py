#!/usr/bin/env python3
"""生成 Aura Music 的应用图标、演示音频、封面与 LRC 歌词（仅依赖 Python 标准库）。"""
import math
import os
import random
import struct
import wave
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "public")
COVERS = os.path.join(PUBLIC, "covers")
AUDIO = os.path.join(PUBLIC, "audio")
LYRICS = os.path.join(PUBLIC, "lyrics")
ICONS = os.path.join(ROOT, "src-tauri", "icons")

for d in (COVERS, AUDIO, LYRICS, ICONS):
    os.makedirs(d, exist_ok=True)


# --------------------------------------------------------------------------- #
# PNG 编码（无第三方依赖）
# --------------------------------------------------------------------------- #
def png_chunk(tag: bytes, data: bytes) -> bytes:
    return (
        struct.pack(">I", len(data))
        + tag
        + data
        + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    )


def write_png(path: str, width: int, height: int, rgba: bytearray) -> None:
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(rgba[y * stride : (y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    data = (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", ihdr)
        + png_chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + png_chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(data)


def _bezier(p0, p1, p2, p3, t):
    u = 1.0 - t
    return (
        u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
        u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1],
    )


def _dist_segment(px, py, a, b):
    vx, vy = b[0] - a[0], b[1] - a[1]
    denom = vx * vx + vy * vy
    proj = 0.0 if denom == 0 else max(0.0, min(1.0, ((px - a[0]) * vx + (py - a[1]) * vy) / denom))
    return math.hypot(px - (a[0] + proj * vx), py - (a[1] + proj * vy))


def icon_pixels(size: int) -> bytearray:
    """与侧边栏 .brand-mark 一致：玫瑰粉渐变圆角方块 + 白色 Disc3 唱片图标。"""
    buf = bytearray(size * size * 4)
    half = size / 2
    corner_r = size * 0.342  # 与 38px / 13px 圆角比例一致
    c1 = (0xF4, 0x9A, 0xB5)  # #f49ab5
    c2 = (0xDF, 0x6D, 0x97)  # #df6d97
    scale = size / 24.0  # lucide 24x24 viewBox

    # Disc3 的两段弧线：M6 12c0-1.7.7-3.2 1.8-4.2 与 M18 12c0 1.7-.7 3.2-1.8 4.2
    arc1 = [_bezier((6, 12), (6, 10.3), (6.7, 8.8), (7.8, 7.8), i / 24) for i in range(25)]
    arc2 = [_bezier((18, 12), (18, 13.7), (17.3, 15.2), (16.2, 16.2), i / 24) for i in range(25)]
    segments = list(zip(arc1, arc1[1:])) + list(zip(arc2, arc2[1:]))

    max_t = max(size - 1, 1)
    for y in range(size):
        for x in range(size):
            px, py = x + 0.5, y + 0.5
            dx = max(abs(px - half) - (half - corner_r), 0)
            dy = max(abs(py - half) - (half - corner_r), 0)
            edge = corner_r - math.hypot(dx, dy)
            idx = (y * size + x) * 4
            if edge <= -0.7:
                buf[idx : idx + 4] = bytes((0, 0, 0, 0))
                continue
            t = (x + y) / (2 * max_t)
            r = c1[0] + (c2[0] - c1[0]) * t
            g = c1[1] + (c2[1] - c1[1]) * t
            b = c1[2] + (c2[2] - c1[2]) * t
            # 顶部细高光，呼应 inset 0 1px 0 rgba(255,255,255,0.55)
            if py < max(1.4, size * 0.025):
                r = r * 0.55 + 255 * 0.45
                g = g * 0.55 + 255 * 0.45
                b = b * 0.55 + 255 * 0.45

            lx, ly = px / scale, py / scale
            dist = math.hypot(lx - 12, ly - 12)
            # 外圆 r=10 与中心圆 r=2，描边宽度 2（半宽 1）
            stroke = min(abs(dist - 10), abs(dist - 2))
            if 5.0 <= lx <= 9.0 and 7.0 <= ly <= 13.0:
                stroke = min(stroke, min(_dist_segment(lx, ly, a, b) for a, b in segments[:24]))
            if 15.0 <= lx <= 19.0 and 11.0 <= ly <= 17.0:
                stroke = min(stroke, min(_dist_segment(lx, ly, a, b) for a, b in segments[24:]))
            alpha = max(0.0, min(1.0, 1.15 - stroke))
            if alpha > 0:
                r = r * (1 - alpha) + 255 * alpha
                g = g * (1 - alpha) + 255 * alpha
                b = b * (1 - alpha) + 255 * alpha

            coverage = max(0.0, min(1.0, edge + 0.7))
            buf[idx : idx + 4] = bytes((int(r), int(g), int(b), int(coverage * 255)))
    return buf


def ico_dib_from_rgba(rgba: bytearray, size: int) -> bytes:
    """传统 BMP(DIB) 编码的 ICO 图像，兼容所有 Windows 版本与图标缓存。"""
    and_row = ((size + 31) // 32) * 4
    and_mask = bytearray(and_row * size)
    xor = bytearray()
    for y in range(size - 1, -1, -1):
        for x in range(size):
            r, g, b, a = rgba[(y * size + x) * 4 : (y * size + x) * 4 + 4]
            xor.extend((b, g, r, a))
            if a < 128:
                and_mask[y * and_row + (x // 8)] |= 1 << (7 - (x % 8))
    dib = struct.pack(
        "<IiiHHIIiiII", 40, size, size * 2, 1, 32, 0,
        len(xor) + len(and_mask), 0, 0, 0, 0,
    )
    return dib + bytes(xor) + bytes(and_mask)


def write_ico(path: str, sizes=(16, 32, 48, 256)) -> None:
    images = [ico_dib_from_rgba(icon_pixels(s), s) for s in sizes]
    header = struct.pack("<HHH", 0, 1, len(sizes))
    offset = 6 + 16 * len(sizes)
    entries = bytearray()
    for size, data in zip(sizes, images):
        dim = 0 if size == 256 else size
        entries.extend(struct.pack("<BBBBHHII", dim, dim, 0, 0, 1, 32, len(data), offset))
        offset += len(data)
    with open(path, "wb") as f:
        f.write(header + entries + b"".join(images))


for s in (32, 128, 256):
    write_png(os.path.join(ICONS, f"{s}x{s}.png"), s, s, icon_pixels(s))
write_png(os.path.join(ICONS, "128x128@2x.png"), 256, 256, icon_pixels(256))
write_ico(os.path.join(ICONS, "icon.ico"))


# --------------------------------------------------------------------------- #
# 封面 SVG
# --------------------------------------------------------------------------- #
COVERS_SPEC = [
    ("glass-afternoon", "#FDE8E9", "#D9E4FF", "#F8C8D8", "sun"),
    ("cloud-letter", "#E4F0FF", "#EADDFB", "#C6D9FB", "cloud"),
    ("vinyl-sea", "#FFE9D8", "#F7D6E0", "#E9B7C8", "wave"),
    ("evening-breeze", "#F9E5D8", "#E5E9FB", "#F2C8B4", "breeze"),
    ("star-orbit", "#E2E4FB", "#E8F4FA", "#B9C7F5", "stars"),
    ("rain-window", "#E3EEF5", "#ECE5F6", "#BBD3E4", "rain"),
]


def cover_svg(name: str, c1: str, c2: str, accent: str, motif: str, title: str) -> str:
    motifs = {
        "sun": (
            f'<circle cx="150" cy="150" r="86" fill="{accent}" opacity="0.68"/>'
            f'<circle cx="150" cy="150" r="56" fill="#FFFFFF" opacity="0.62"/>'
            f'<circle cx="150" cy="150" r="22" fill="{accent}" opacity="0.6"/>'
        ),
        "cloud": (
            f'<g fill="#FFFFFF" opacity="0.82"><ellipse cx="120" cy="175" rx="62" ry="30"/>'
            f'<ellipse cx="165" cy="150" rx="52" ry="40"/><ellipse cx="208" cy="178" rx="56" ry="28"/></g>'
            f'<circle cx="205" cy="100" r="26" fill="{accent}" opacity="0.72"/>'
        ),
        "wave": (
            f'<path d="M0 185 Q75 135 150 180 T300 175 V300 H0Z" fill="{accent}" opacity="0.55"/>'
            f'<path d="M0 225 Q80 185 160 220 T300 215 V300 H0Z" fill="#FFFFFF" opacity="0.5"/>'
            f'<circle cx="150" cy="115" r="46" fill="#FFFFFF" opacity="0.62"/>'
        ),
        "breeze": (
            f'<path d="M30 130 Q125 90 205 128 T300 112" stroke="{accent}" stroke-width="14" fill="none" stroke-linecap="round" opacity="0.72"/>'
            f'<path d="M25 180 Q120 142 200 178 T295 162" stroke="#FFFFFF" stroke-width="11" fill="none" stroke-linecap="round" opacity="0.78"/>'
            f'<circle cx="205" cy="92" r="34" fill="{accent}" opacity="0.48"/>'
        ),
        "stars": (
            f'<circle cx="150" cy="150" r="90" fill="none" stroke="{accent}" stroke-width="4" opacity="0.72"/>'
            f'<circle cx="150" cy="150" r="62" fill="#FFFFFF" opacity="0.5"/>'
            f'<circle cx="150" cy="150" r="20" fill="{accent}" opacity="0.7"/>'
            f'<circle cx="228" cy="78" r="8" fill="#FFFFFF" opacity="0.92"/>'
            f'<circle cx="72" cy="222" r="6" fill="#FFFFFF" opacity="0.85"/>'
        ),
        "rain": (
            f'<rect x="68" y="58" width="164" height="184" rx="20" fill="#FFFFFF" opacity="0.5"/>'
            + "".join(
                f'<line x1="{x}" y1="{y}" x2="{x - 12}" y2="{y + 34}" stroke="{accent}" stroke-width="4.5" stroke-linecap="round" opacity="0.85"/>'
                for x, y in [(105, 92), (150, 128), (198, 88), (122, 172), (185, 182)]
            )
        ),
    }
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="{c1}"/>
      <stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="25%" cy="20%" r="70%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="300" height="300" fill="url(#bg)"/>
  <rect width="300" height="300" fill="url(#glow)"/>
  {motifs[motif]}
</svg>
'''


# --------------------------------------------------------------------------- #
# 音频合成：生成柔和的旋律 + 和弦 + 琶音 + 轻打击
# --------------------------------------------------------------------------- #
SR = 22050
DURATION = 44.0


def note_freq(midi: float) -> float:
    return 440.0 * (2 ** ((midi - 69) / 12))


def add_tone(buf, start, dur, freq, amp, timbre="sine", attack=0.02, release=0.35):
    i0 = int(start * SR)
    n = int(dur * SR)
    if i0 >= len(buf) or n <= 0:
        return
    n = min(n, len(buf) - i0)
    for i in range(n):
        t = i / SR
        env = min(1.0, t / max(attack, 0.001))
        tail = min(1.0, (dur - t) / max(release, 0.001))
        env *= max(0.0, tail)
        env *= math.exp(-t * 0.55)
        ph = 2 * math.pi * freq * t
        if timbre == "bell":
            v = math.sin(ph) + 0.32 * math.sin(2 * ph) + 0.12 * math.sin(3 * ph)
        elif timbre == "warm":
            v = math.sin(ph) + 0.22 * math.sin(2 * ph) + 0.08 * math.sin(3 * ph)
        elif timbre == "lead":
            v = math.sin(ph) + 0.18 * math.sin(2 * ph) + 0.06 * math.sin(4 * ph)
        else:
            v = math.sin(ph)
        buf[i0 + i] += amp * env * v / 1.5


def add_pad(buf, start, dur, midis, amp=0.055):
    for m in midis:
        add_tone(buf, start, dur, note_freq(m), amp, "warm", attack=0.45, release=0.9)


def add_drum(buf, start, amp=0.07, kick=True):
    i0 = int(start * SR)
    n = int(0.14 * SR)
    for i in range(min(n, len(buf) - i0)):
        t = i / SR
        env = math.exp(-t * (26 if kick else 55))
        freq = (110 - 65 * t / 0.14) if kick else (420 - 180 * t / 0.14)
        buf[i0 + i] += amp * env * math.sin(2 * math.pi * freq * t)


def apply_delay(buf, delay_sec=0.28, feedback=0.22):
    d = int(delay_sec * SR)
    for i in range(d, len(buf)):
        buf[i] += buf[i - d] * feedback


def write_wav(path, samples):
    peak = max(1e-6, max(abs(s) for s in samples))
    scale = min(1.0, 0.86 / peak)
    pcm = bytearray()
    for s in samples:
        val = int(max(-1.0, min(1.0, s * scale)) * 32767)
        pcm.extend(struct.pack("<h", val))
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(bytes(pcm))


TRACKS = [
    {
        "slug": "glass-afternoon",
        "title": "玻璃午后",
        "bpm": 86,
        "chords": [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]],
        "melody": [76, 74, 72, 67, 69, 72, 74, 72, 76, 79, 76, 74, 72, 69, 67, 69],
        "timbre": "bell",
        "drums": True,
    },
    {
        "slug": "cloud-letter",
        "title": "云层来信",
        "bpm": 74,
        "chords": [[62, 65, 69, 72], [58, 62, 65, 69], [60, 64, 67, 72], [57, 60, 64, 69]],
        "melody": [77, 76, 72, 69, 74, 72, 69, 65, 72, 76, 79, 76, 74, 72, 69, 72],
        "timbre": "sine",
        "drums": False,
    },
    {
        "slug": "vinyl-sea",
        "title": "留声机里的海",
        "bpm": 92,
        "chords": [[55, 59, 62, 65], [60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72]],
        "melody": [74, 72, 71, 67, 69, 71, 74, 77, 76, 74, 71, 69, 67, 69, 71, 74],
        "timbre": "warm",
        "drums": True,
    },
    {
        "slug": "evening-breeze",
        "title": "晚风慢递",
        "bpm": 80,
        "chords": [[53, 57, 60, 64], [55, 59, 62, 65], [60, 64, 67, 71], [57, 60, 64, 67]],
        "melody": [72, 74, 76, 72, 69, 72, 74, 76, 79, 76, 74, 72, 71, 69, 67, 69],
        "timbre": "warm",
        "drums": True,
    },
    {
        "slug": "star-orbit",
        "title": "星轨漫游",
        "bpm": 98,
        "chords": [[57, 60, 64, 67], [62, 65, 69, 72], [59, 62, 66, 69], [55, 59, 62, 67]],
        "melody": [81, 79, 76, 72, 74, 76, 79, 81, 84, 81, 79, 76, 74, 72, 76, 79],
        "timbre": "lead",
        "drums": True,
    },
    {
        "slug": "rain-window",
        "title": "雨落窗台",
        "bpm": 68,
        "chords": [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]],
        "melody": [72, 71, 67, 64, 69, 67, 64, 60, 67, 71, 72, 76, 74, 72, 69, 67],
        "timbre": "bell",
        "drums": False,
    },
]

LRC_LINES = [
    [
        (0, "阳光落在透明的玻璃杯沿"),
        (5, "把午后的时间轻轻折成两半"),
        (11, "风从半开的窗慢慢走进来"),
        (17, "带着一点点柑橘和旧书页的香"),
        (23, "我听见唱针落在温柔的纹路里"),
        (29, "所有匆忙都开始变得安静"),
        (35, "就这样让旋律陪着光影流转"),
        (40, "把这一刻，留给自己"),
    ],
    [
        (0, "云层里有一封未寄出的信"),
        (5, "写着很远的地方和晴朗的姓名"),
        (11, "我用一整个下午把它读完"),
        (17, "再折成纸飞机放向天际"),
        (23, "如果风刚好经过你的窗边"),
        (29, "请替我说一句好久不见"),
        (35, "愿你在温柔的天气里"),
        (40, "收到所有迟来的回音"),
    ],
    [
        (0, "旧唱片转起一圈一圈的海"),
        (5, "沙沙声里藏着褪色的夏天"),
        (11, "唱针轻轻划过记忆的岸边"),
        (17, "浪潮把心事推回从前"),
        (23, "谁把黄昏调成琥珀的颜色"),
        (29, "让海风停在那句没说完的话"),
        (35, "等音乐慢慢沉入夜色"),
        (40, "我们再看一次日落"),
    ],
    [
        (0, "晚风替我把问候慢慢递送"),
        (5, "穿过街角亮起的第一盏灯"),
        (11, "路边的树影摇晃着从容"),
        (17, "像是替谁轻轻点着拍子"),
        (23, "不必追赶，也不必回答"),
        (29, "让脚步和心跳合成同一首歌"),
        (35, "等星光落满安静的巷口"),
        (40, "再把今天温柔地收好"),
    ],
    [
        (0, "沿着星轨慢慢向夜空漫游"),
        (5, "把城市的灯光都留在身后"),
        (11, "重力在这一刻变得很轻"),
        (17, "像一句飘在耳边的口令"),
        (23, "每一次呼吸都亮起微光"),
        (29, "每一段旋律都是新的坐标"),
        (35, "如果宇宙也有一副耳机"),
        (40, "它一定正在听这首歌"),
    ],
    [
        (0, "雨点轻轻敲着透明的窗台"),
        (5, "在玻璃上写下浅浅的节拍"),
        (11, "屋里的灯把影子拉得很长"),
        (17, "琴键替我说了没说的期待"),
        (23, "让雨声把喧嚣都慢慢冲淡"),
        (29, "留一方安静给此刻的自己"),
        (35, "等云开的时候再出发"),
        (40, "今晚先好好睡一觉"),
    ],
]

for idx, spec in enumerate(TRACKS):
    slug = spec["slug"]
    beat = 60.0 / spec["bpm"]
    buf = [0.0] * int(DURATION * SR)
    chords = spec["chords"]
    melody = spec["melody"]
    bar = beat * 4
    bar_count = int(DURATION / bar) + 1
    for b in range(bar_count):
        start = b * bar
        if start >= DURATION:
            break
        chord = chords[b % len(chords)]
        add_pad(buf, start, min(bar * 1.05, DURATION - start), chord, amp=0.05)
        # 柔和琶音
        for step in range(8):
            t = start + step * beat / 2
            if t >= DURATION - 0.1:
                break
            m = chord[step % len(chord)] + (12 if step % 4 == 3 else 0)
            add_tone(buf, t, beat * 0.9, note_freq(m), 0.045, "sine", attack=0.01, release=0.25)
        # 主旋律
        for step in range(4):
            t = start + step * beat
            if t >= DURATION - 0.1:
                break
            m = melody[(b * 4 + step) % len(melody)]
            add_tone(buf, t, beat * 1.6, note_freq(m), 0.11, spec["timbre"], attack=0.015, release=0.4)
        if spec["drums"]:
            for step in (0, 2):
                t = start + step * beat
                if t < DURATION - 0.1:
                    add_drum(buf, t, 0.075 if step == 0 else 0.045, kick=(step == 0))
    apply_delay(buf, 0.31, 0.24)
    # 淡入淡出
    fade = int(0.6 * SR)
    for i in range(fade):
        buf[i] *= i / fade
        buf[-1 - i] *= i / fade
    write_wav(os.path.join(AUDIO, f"{slug}.wav"), buf)

    for i, (sec, text) in enumerate(LRC_LINES[idx]):
        mm, ss = divmod(sec, 60)
        ts = f"[{mm:02d}:{ss:02d}.00]"
        if i == 0:
            with open(os.path.join(LYRICS, f"{slug}.lrc"), "w", encoding="utf-8") as f:
                f.write(f"[ti:{spec['title']}]\n[ar:Aura Studio]\n[offset:0]\n")
        with open(os.path.join(LYRICS, f"{slug}.lrc"), "a", encoding="utf-8") as f:
            f.write(f"{ts}{text}\n")

    _, c1, c2, accent, motif = COVERS_SPEC[idx]
    with open(os.path.join(COVERS, f"{slug}.svg"), "w", encoding="utf-8") as f:
        f.write(cover_svg(slug, c1, c2, accent, motif, spec["title"]))

print("已生成：应用图标、6 首演示音频、6 份 LRC 歌词与 6 张封面")
