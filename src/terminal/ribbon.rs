use super::Terminal;
use std::{
    fmt::Write as _,
    io::{self, Write},
    time::Duration,
};
use tokio::time::{Instant, MissedTickBehavior, interval};

// Dot rasters of docs/brand/assets/scena-symbol-light.svg.
pub(super) const COMPACT: [&str; 4] = ["⣴⣿⣿⣿⢿⣿⣿⣿⣿⠇", "⠻⣿⢿⢕⠄ ⠈⠿⠃", " ⢠⣶⡀ ⠐⢕⣷⣿⣦", "⢰⣿⣿⣿⣿⣷⣿⣿⣿⠟"];
const LOGO: [&str; 10] = [
    " ⣠⣴⣾⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿",
    "⣰⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⠏",
    "⣿⣿⣿⣿⣿⣿⣿⣿⢟⠍⠉⠉⠉⠉⠉⢻⣿⣿⣿⣿⣿⠃",
    "⠹⣿⣿⣿⣿⣿⣿⢿⢝⢕⠄     ⠻⣿⣿⡿⠁",
    " ⠙⠻⢿⣿⣿⢟⢕⠕⠅⠁      ⠙⠛⠁",
    "    ⢀⣤⣄      ⢀⢐⢔⢕⣵⣿⣿⣷⣦⣄",
    "   ⢀⣾⣿⣿⣦     ⠐⢕⣕⣷⣿⣿⣿⣿⣿⣿⣆",
    "  ⢠⣿⣿⣿⣿⣿⣧⣀⣀⣀⣀⣀⣐⣵⣿⣿⣿⣿⣿⣿⣿⣿",
    " ⣰⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⠏",
    " ⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡿⠟⠋",
];

const LOGO_WIDTH: usize = 24;
const MARGIN_X: usize = 5;
const MARGIN_Y: usize = 2;
const WIDTH: usize = LOGO_WIDTH + MARGIN_X * 2;
const HEIGHT: usize = LOGO.len() + MARGIN_Y * 2;
const DOTS: [[u8; 2]; 4] = [[1, 8], [2, 16], [4, 32], [64, 128]];
const BRAILLE: u32 = 0x2800;
const RESET: &str = "\x1b[0m";
const DURATION: Duration = Duration::from_millis(1500);

type Frame = [[Cell; WIDTH]; HEIGHT];

#[derive(Clone, Copy, Default)]
struct Cell {
    dots: u8,
    light: u8,
}

struct Spark {
    x: f32,
    y: f32,
    delay: f32,
    speed: f32,
}

pub async fn play(terminal: Terminal) -> io::Result<()> {
    let stderr = io::stderr();
    let Ok(size) = rustix::termios::tcgetwinsize(&stderr) else {
        return Ok(());
    };
    if !fits(size) {
        if size.ws_col > 12 && size.ws_row > 4 {
            write_stderr(&logo_lines(terminal, &COMPACT, 2))?;
        }
        return Ok(());
    }

    let points = logo_points();
    let sparks = sparks(&points);
    write_stderr(&"\n".repeat(HEIGHT))?;
    let start = Instant::now();
    let mut ticks = interval(Duration::from_millis(33));
    ticks.set_missed_tick_behavior(MissedTickBehavior::Skip);
    loop {
        ticks.tick().await;
        let Ok(size) = rustix::termios::tcgetwinsize(&stderr) else {
            return Ok(());
        };
        if !fits(size) {
            return Ok(());
        }
        let progress = start.elapsed().as_secs_f32() / DURATION.as_secs_f32();
        if progress >= 1.0 {
            break;
        }
        let frame = render(&points, &sparks, progress);
        let mut output = start_frame();
        for row in &frame {
            paint_row(&mut output, terminal, row);
        }
        write_stderr(&output)?;
    }

    let mut output = start_frame();
    output.push_str(&"\r\x1b[2K\n".repeat(MARGIN_Y));
    for line in logo_lines(terminal, &LOGO, MARGIN_X).lines() {
        let _ = writeln!(output, "\r\x1b[2K{line}");
    }
    output.push_str(&"\r\x1b[2K\n".repeat(MARGIN_Y));
    let _ = write!(output, "\x1b[{MARGIN_Y}A\r");
    write_stderr(&output)
}

fn fits(size: rustix::termios::Winsize) -> bool {
    usize::from(size.ws_col) > WIDTH && usize::from(size.ws_row) > HEIGHT
}

fn logo_points() -> Vec<(usize, usize)> {
    let mut points = Vec::new();
    for (y, line) in LOGO.iter().enumerate() {
        for (x, ch) in line.chars().enumerate() {
            let mask = (ch as u32).saturating_sub(BRAILLE) as u8;
            for (dy, row) in DOTS.iter().enumerate() {
                for (dx, bit) in row.iter().enumerate() {
                    if mask & bit != 0 {
                        points.push((x * 2 + dx, y * 4 + dy));
                    }
                }
            }
        }
    }
    points
}

fn sparks(points: &[(usize, usize)]) -> Vec<Spark> {
    points
        .iter()
        .enumerate()
        .filter_map(|(index, &(x, y))| {
            let outer = y < 6 || y >= LOGO.len() * 4 - 6;
            (outer && index.is_multiple_of(17)).then_some(Spark {
                x: x as f32,
                y: y as f32,
                delay: (index % 13) as f32 * 0.008,
                speed: 8.0 + (index % 11) as f32,
            })
        })
        .collect()
}

fn render(points: &[(usize, usize)], sparks: &[Spark], progress: f32) -> Frame {
    let mut frame = [[Cell::default(); WIDTH]; HEIGHT];
    let center_x = LOGO_WIDTH as f32 - 0.5;
    let center_y = (LOGO.len() * 2) as f32 - 0.5;
    let settled = ease(progress / 0.56);
    let reach = ease(progress / 0.43) * (LOGO_WIDTH * 2) as f32;
    let drift = 1.0 - settled;
    let (sin, cos) = (0.32 * drift).sin_cos();
    let sweep = -16.0 + (LOGO_WIDTH * 2 + 32) as f32 * (progress - 0.47) / 0.45;

    for &(x, y) in points {
        let (x, y) = (x as f32, y as f32);
        let upper = y < center_y;
        let direction = if upper { 1.0 } else { -1.0 };
        let distance = if upper { x } else { 2.0 * center_x - x };
        if distance > reach {
            continue;
        }
        let pivot_y = center_y - direction * LOGO.len() as f32;
        let local_x = (x - center_x) * (0.55 + 0.45 * settled);
        let local_y = y - pivot_y;
        let px = center_x + local_x * cos - local_y * sin - direction * 12.0 * drift;
        let py = pivot_y + local_x * sin + local_y * cos - direction * 5.0 * drift;
        let glint = (x + (y - center_y) * 0.34 - sweep).abs();
        let just_revealed = progress < 0.43 && distance > reach - 3.0;
        let light = 2 + u8::from(glint < 7.0 || just_revealed) + u8::from(glint < 2.5);
        place_dot(&mut frame, px, py, light);
    }
    for &Spark { x, y, delay, speed } in sparks {
        let age = (progress - 0.46 - delay) / 0.28;
        if age > 0.0 && age < 1.0 {
            let side = if y < center_y { -1.0 } else { 1.0 };
            let px = x + (x - center_x) * age * 0.29;
            place_dot(
                &mut frame,
                px,
                y + side * speed * age,
                4 - (age * 4.0) as u8,
            );
        }
    }
    frame
}

fn ease(progress: f32) -> f32 {
    let t = progress.clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

fn place_dot(frame: &mut Frame, x: f32, y: f32, light: u8) {
    let x = x.round() as isize + (MARGIN_X * 2) as isize;
    let y = y.round() as isize + (MARGIN_Y * 4) as isize;
    if !(0..(WIDTH * 2) as isize).contains(&x) || !(0..(HEIGHT * 4) as isize).contains(&y) {
        return;
    }
    let (x, y) = (x as usize, y as usize);
    let cell = &mut frame[y / 4][x / 2];
    cell.dots |= DOTS[y % 4][x % 2];
    cell.light = cell.light.max(light);
}

fn paint_row(output: &mut String, terminal: Terminal, row: &[Cell; WIDTH]) {
    output.push_str("\r\x1b[2K");
    let end = row.iter().rposition(|cell| cell.dots != 0);
    if let Some(end) = end {
        let mut ink = "";
        for cell in &row[..=end] {
            if cell.dots == 0 {
                output.push(' ');
                continue;
            }
            let next = terminal.ribbon_color(cell.light);
            if next != ink {
                output.push_str(next);
                ink = next;
            }
            output.push(char::from_u32(BRAILLE + u32::from(cell.dots)).unwrap());
        }
        if !ink.is_empty() {
            output.push_str(RESET);
        }
    }
    output.push('\n');
}

fn start_frame() -> String {
    format!("\x1b[{HEIGHT}A")
}

fn logo_lines(terminal: Terminal, lines: &[&str], margin: usize) -> String {
    let ink = terminal.ribbon_color(2);
    let reset = if ink.is_empty() { "" } else { RESET };
    lines
        .iter()
        .map(|line| format!("{:margin$}{ink}{line}{reset}\n", ""))
        .collect()
}

fn write_stderr(text: &str) -> io::Result<()> {
    let mut stderr = io::stderr().lock();
    stderr.write_all(text.as_bytes())?;
    stderr.flush()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn settled_frame_matches_the_compact_logo() {
        assert_eq!(
            LOGO.iter().map(|line| line.chars().count()).max(),
            Some(LOGO_WIDTH)
        );
        let points = logo_points();
        let frame = render(&points, &sparks(&points), 1.0);
        for (index, row) in frame.iter().enumerate() {
            let actual: String = row
                .iter()
                .map(|cell| {
                    if cell.dots == 0 {
                        ' '
                    } else {
                        assert_eq!(cell.light, 2);
                        char::from_u32(BRAILLE + u32::from(cell.dots)).unwrap()
                    }
                })
                .collect();
            let expected = index.checked_sub(MARGIN_Y).and_then(|row| LOGO.get(row));
            let expected = expected.map_or_else(String::new, |line| {
                format!("{}{line}", " ".repeat(MARGIN_X))
            });
            assert_eq!(actual.trim_end(), expected);
        }
    }
}
