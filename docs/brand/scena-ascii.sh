#!/bin/sh

# Rasterized from docs/brand/assets/scena-symbol-light.svg.
braille() {
    cat <<'SCENA'
  ⣠⣶⣾⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣷
⢠⣾⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⠋
⣾⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⠿⠿⠿⠿⠿⠿⠿⠿⣿⣿⣿⣿⣿⣿⣿⡿⠃
⢿⣿⣿⣿⣿⣿⣿⣿⣿⣿⢟⢕⠄      ⠙⣿⣿⣿⣿⣿⡟⠁
⠘⢿⣿⣿⣿⣿⣿⣿⢿⢵⢝⢕⠕⠄      ⠘⢿⣿⣿⠟
  ⠙⠿⢿⣿⣿⣿⢝⢕⠕⠅⠅⠅       ⠈⠛⠋
      ⣠⣤⡀       ⢐⢐⢐⢔⢕⣕⣿⣿⣿⣷⣶⣄
     ⣴⣿⣿⣷⡄      ⠐⢔⢕⣕⢗⣷⣿⣿⣿⣿⣿⣿⣷⡄
   ⢀⣼⣿⣿⣿⣿⣿⣄      ⠐⢕⣵⣿⣿⣿⣿⣿⣿⣿⣿⣿⣷
  ⢠⣾⣿⣿⣿⣿⣿⣿⣿⣶⣶⣶⣶⣶⣶⣶⣶⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡿
 ⣠⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡿⠃
 ⢿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡿⠿⠋
SCENA
}

animate() {
    if ! [ -t 1 ] || [ "${TERM:-dumb}" = dumb ] || ! command -v python3 >/dev/null 2>&1; then
        braille
        return
    fi

    exec python3 - "$(braille)" <<'PY'
import math
import os
import random
import signal
import sys
import time

logo = sys.argv[1].splitlines()
logo_width = max(map(len, logo))
logo_height = len(logo)
margin_x, margin_y = 6, 2
width, height = logo_width + 2 * margin_x, logo_height + 2 * margin_y
columns, rows = os.get_terminal_size(sys.stdout.fileno())
if columns <= width or rows <= height:
    print("\n".join(logo))
    sys.exit()

# Each character encodes a 2-by-4 grid of dots. Work in dots for smooth motion.
bits = ((1, 8), (2, 16), (4, 32), (64, 128))
points = [
    (2 * col + dx, 4 * row + dy)
    for row, line in enumerate(logo)
    for col, char in enumerate(line)
    if char != " "
    for dy, pair in enumerate(bits)
    for dx, bit in enumerate(pair)
    if (ord(char) - 0x2800) & bit
]
pixel_width, pixel_height = logo_width * 2, logo_height * 4
center_x, center_y = (pixel_width - 1) / 2, (pixel_height - 1) / 2
occupied = set(points)
edge = [(x, y) for x, y in points if (x, y - 1) not in occupied or (x, y + 1) not in occupied]
rng = random.Random(12)
sparks = [(x, y, rng.uniform(0, .25), rng.uniform(8, 18)) for x, y in rng.sample(edge, 34)]

colors = ("\033[38;5;94m", "\033[38;5;130m", "\033[38;5;172m", "\033[38;5;215m", "\033[38;5;223m")
use_color = "NO_COLOR" not in os.environ
reset = "\033[0m"


def ease(value):
    value = max(0.0, min(1.0, value))
    return value * value * (3 - 2 * value)


def frame(elapsed):
    cells = [[(0, 0)] * width for _ in range(height)]

    def dot(x, y, light):
        x, y = round(x) + margin_x * 2, round(y) + margin_y * 4
        col, dx = divmod(x, 2)
        row, dy = divmod(y, 4)
        if 0 <= row < height and 0 <= col < width:
            mask, previous = cells[row][col]
            cells[row][col] = mask | bits[dy][dx], max(previous, light)

    settled = ease(elapsed / 1.25)
    spread = ease(elapsed / .96)
    tilt = .32 * (1 - settled)
    cos_tilt, sin_tilt = math.cos(tilt), math.sin(tilt)
    sweep = -18 + (pixel_width + 36) * (elapsed - 1.09) / 1.16

    for x, y in points:
        upper = y < pixel_height / 2
        direction = 1 if upper else -1
        distance = x if upper else pixel_width - 1 - x
        if distance > spread * pixel_width:
            continue
        pivot_y = center_y - direction * pixel_height / 4
        local_x = (x - center_x) * (.55 + .45 * settled)
        local_y = y - pivot_y
        px = center_x + local_x * cos_tilt - local_y * sin_tilt
        py = pivot_y + local_x * sin_tilt + local_y * cos_tilt
        from_sweep = abs(x + (y - center_y) * .34 - sweep)
        light = 2 + int(from_sweep < 8 or distance > spread * pixel_width - 3)
        light += int(from_sweep < 3)
        dot(px - direction * 15 * (1 - settled), py - direction * 6 * (1 - settled), light)

    for x, y, delay, speed in sparks:
        age = (elapsed - 1.04 - delay) / .57
        if 0 < age < 1:
            side = -1 if y < center_y else 1
            dot(x + (x - center_x) * age * .27, y + side * speed * age, 4 - int(age * 4))

    return [paint(row) for row in cells]


def paint(row):
    parts = []
    active = None
    for mask, light in row:
        if not mask:
            parts.append(" ")
            continue
        if use_color and light != active:
            parts.append(colors[light])
            active = light
        parts.append(chr(0x2800 + mask))
    return "".join(parts).rstrip() + (reset if active is not None else "")


def draw(lines):
    padded = lines + [""] * (height - len(lines))
    body = "".join("\r\033[2K" + line + "\r\n" for line in padded)
    sys.stdout.write(f"\033[{height}A" + body)
    sys.stdout.flush()


def stop(_signum, _frame):
    raise SystemExit(143)


signal.signal(signal.SIGTERM, stop)
sys.stdout.write("\033[?25l" + "\r\n" * height)
try:
    started = time.monotonic()
    for step in range(72):
        deadline = started + step / 30
        time.sleep(max(0, deadline - time.monotonic()))
        draw(frame(time.monotonic() - started))
    draw([""] * margin_y + [" " * margin_x + line for line in logo])
    sys.stdout.write(f"\033[{margin_y}A\r")
except KeyboardInterrupt:
    sys.exit(130)
finally:
    sys.stdout.write(reset + "\033[?25h")
    sys.stdout.flush()
PY
}

case "$#:${1-}" in
    0:)
        braille
        ;;
    1:--animate)
        animate
        ;;
    1:--ascii)
        cat <<'SCENA'
 .=#%@@@@@@@@@@@@@@@@@@@@@@@%
:%@@@@@@@@@@@@@@@@@@@@@@@@@@=
@@@@@@@@@@@#******#@@@@@@@%:
%@@@@@@@@@#=       =@@@@@#.
:%@@@@@@@#++=.      :%@@*
 .=*%%%#*+=-:.       :+=
      =+:       .:-=+*#%%%*=.
     *@@%:      .=++#@@@@@@@%:
   .#@@@@@=       =#@@@@@@@@@%
  :%@@@@@@@#******#@@@@@@@@@@@
 =@@@@@@@@@@@@@@@@@@@@@@@@@@%:
 %@@@@@@@@@@@@@@@@@@@@@@@%#=.
SCENA
        ;;
    *)
        printf 'Usage: %s [--animate | --ascii]\n' "${0##*/}" >&2
        exit 2
        ;;
esac
