# Frontline

**Play live in your browser right now:** https://jackberrycarter.github.io/frontline/

Frontline is a playable 16-bit Contra-style arcade run-and-gun built with zero external dependencies — pure HTML5 Canvas pixel art, pure Web Audio retro synth music and sound effects, full USB/Bluetooth gamepad support (PS5 DualSense & Xbox), and local 2-player co-op on the same screen.

---

## Highlights

- **3 Hand-Crafted Stages & 3 Multi-Phase Bosses:**
  1. **Stage 1: Emerald Jungle & Exploding Bridges** — layered waterfalls, chain-exploding suspension bridges, snipers, armored turrets, and the **Armored Defense Wall** boss.
  2. **Stage 2: Iron War Foundry** — moving steel lifts, pulsing laser gates, riot-shield troopers, hover drones, mini-mechs, and the **Goliath Assault Mech** boss.
  3. **Stage 3: The Alien Core** — dripping bio-acid caverns, pulsing alien egg pods, leaping xenomorphs, and **The Hive Overmind** final boss.
- **Classic Contra Arsenal & 2-Slot Weapon Swap:** Shoot flying red-winged power-up pods to collect **`S` 5-Way Spread**, **`M` Machine Gun**, **`L` Piercing Laser**, **`F` Flame Wave**, **`H` Homing Missiles**, **`R` Rapid Fire**, and **`B` Barrier Shield**. Carry two weapons at once and swap on the fly.
- **Arcade & Classic Modes + Secret Code:** Play **Arcade Mode** (3-hit health bar, 3 lives, 3 continues) or toggle **Classic 1-Hit Mode** right from the title screen. Try a famous 1987 button sequence on the title screen for **30 Lives**.
- **Solo or 2-Player Local Co-Op:** Plug in one or two USB/Bluetooth controllers (or share a keyboard) with zero friendly fire, catch-up warping, and classic Contra life-borrowing.
- **Arcade Polish:** Large high-contrast HUD, Stage Select, 3-letter arcade initials High Score table, post-run `S/A/B/C` rank screen, and an optional CRT scanline filter (off by default).

---

## Controls

| Action | Player 1 (Keyboard) | Player 2 (Keyboard) | PS5 / Xbox Gamepad |
|---|---|---|---|
| Move / 8-Way Aim | `WASD` or Arrow Keys (1P) | Arrow Keys or `IJKL` | Left Stick or D-Pad |
| Shoot (Hold Autofire) | `Z` / `J` / `F` / `Space` | `Numpad 1` / `,` / `/` / `U` | `Square` / `X` or `R1` / `R2` |
| Jump / Drop Through | `X` / `K` / `G` (`Down + Jump`) | `Numpad 2` / `.` / `O` | `Cross` / `A` |
| Aim-Lock (Stand & Aim) | `C` / `L` / `Left Shift` | `Numpad 3` / `Right Shift` / `M` | `L1` / `L2` |
| Swap Weapon Slot | `V` / `Q` / `E` / `Tab` | `Numpad 0` / `'` / `Y` | `Triangle` / `Y` or `Circle` / `B` |
| Pause / Borrow Life | `Esc` / `P` / `Enter` | `Numpad Enter` / `Backspace` | `Options` / `Start` |

---

## Run Locally

No build step or server framework required — open `docs/index.html` or serve `docs/` with any static HTTP server:

```bash
python3 -m http.server 8000 --directory docs
```

---

## Companion Projects

- [Cashline](https://github.com/jackberrycarter/cashline) — Local-first personal budgeting app
- [Lifeline](https://github.com/jackberrycarter/lifeline) — Private weight & health tracker with local AI coaching
- [Playline](https://github.com/jackberrycarter/playline) — PlayStation playtime & trophy tracker
- [Homeline](https://github.com/jackberrycarter/homeline) — Private local voice assistant & garage Mission Control
- [Streamline](https://github.com/jackberrycarter/streamline) — Self-managing private Plex media server stack

## License

MIT — see [LICENSE](LICENSE).
