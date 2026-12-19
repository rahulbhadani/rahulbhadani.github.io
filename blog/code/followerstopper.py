"""FollowerStopper, its nominal controller, and a ring-road simulation.

Companion code for the blog article "Followerstopper Revisited". It follows
R. Bhadani, "Followerstopper Revisited: Phase-space Lagrangian Controller for
Traffic Decongestion," arXiv:2506.08036, 2025.

The controller and the nominal controller are line-by-line ports of the
MATLAB functions in Appendix A of the paper. The ring-road part is a
simulation written for the article. Human drivers follow an optimal
velocity model with a follow-the-leader term and a small random term on
acceleration. One vehicle switches to FollowerStopper on the schedule of
Table 1. It stands in for the field data, which is at
http://hdl.handle.net/1803/9358.

Usage
    python followerstopper.py              draw the figures as PNG files
    python followerstopper.py --animate    also write ring_road.gif

Needs numpy and matplotlib.
"""

import argparse
import math

import numpy as np

# Controller parameters from Section 3 of the paper.
OMEGA = (4.5, 5.25, 6.0)   # omega_1, omega_2, omega_3 in m
ALPHA = (1.5, 1.0, 0.5)    # alpha_1, alpha_2, alpha_3 in m/s^2

# Table 1: reference velocity given to the nominal controller.
# None means the vehicle is driven by a person.
TABLE_1 = [
    (0.0, 126.0, None),
    (126.0, 222.0, 6.5),
    (222.0, 292.0, 7.0),
    (292.0, 347.0, 7.5),
    (347.0, 415.0, 8.0),
    (415.0, 463.0, 7.5),
    (463.0, math.inf, None),
]


def boundary(v_rel, omega, alpha):
    """Equation (10): d_j(v_rel) = omega_j + min(0, v_rel)^2 / (2 alpha_j)."""
    return omega + np.minimum(0.0, v_rel) ** 2 / (2.0 * alpha)


def follower_stopper(r, dx, dv, v_av, dx_min=OMEGA[0], dx_activate=OMEGA[2],
                     decel=ALPHA):
    """Port of FollowerStopper.m in Appendix A.1.

    r      desired velocity from the nominal controller
    dx     gap to the vehicle ahead
    dv     time derivative of dx, the velocity difference v_lead - v_AV
    v_av   velocity of the AV
    Returns the commanded velocity u_cmd, which never exceeds r.
    """
    dx_mid = (dx_min + dx_activate) / 2.0
    v_lead = max(v_av + dv, 0.0)          # the lead vehicle can't go backwards
    v = min(r, v_lead)
    dv = min(dv, 0.0)                     # positive dv is treated as dv = 0
    dx1 = dx_min + dv * dv / (2.0 * decel[0])
    dx2 = dx_mid + dv * dv / (2.0 * decel[1])
    dx3 = dx_activate + dv * dv / (2.0 * decel[2])
    if dx1 < dx <= dx2:
        u_cmd = v * (dx - dx1) / (dx2 - dx1)
    elif dx2 < dx <= dx3:
        u_cmd = v + (r - v) * (dx - dx2) / (dx3 - dx2)
    elif dx > dx3:
        u_cmd = r
    else:
        u_cmd = 0.0
    if dx > 16.0:
        u_cmd = r
    return u_cmd


class NominalController:
    """Port of smoothUpParams.m in Appendix A.2 (Algorithm 1).

    The MATLAB version keeps y in a persistent variable. Here it lives on the
    object, so each AV needs its own instance.
    """

    def __init__(self, max_accel=1.0, max_decel=1.5, dt=0.05):
        self.max_accel = max_accel
        self.max_decel = max_decel
        self.dt = dt
        self.y = 0.0

    def __call__(self, max_speed, vel):
        y = self.y
        if y > max_speed + 1:
            y = max(max_speed, y - abs(self.max_decel) * self.dt)
        elif y < max_speed - 1:
            y = min(max_speed, y + self.max_accel * self.dt)
        else:
            y = float(max_speed)
        if y < 2 and max_speed > 2:
            y = 2.0
        elif y < 1 and max_speed > 1:
            y = 1.0
        self.y = y
        return min(max(y, vel - 1.0), vel + 2.0)


# Ring-road simulation ------------------------------------------------------

RING = dict(
    n=22,            # vehicles on the ring
    length=260.0,    # ring circumference in m
    car=4.5,         # vehicle length in m
    dt=0.05,         # time step in s, the same as the nominal controller
    t_end=560.0,     # simulated time in s
    av=0,            # index of the vehicle that runs FollowerStopper
)

# Human drivers: optimal velocity with a follow-the-leader term,
#   a = alpha (V(s) - v) + beta (v_lead - v) / s^2,
#   V(s) = v_max (tanh(s / l_v - h) + tanh(h)) / (1 + tanh(h)).
# Chosen so that uniform flow at this density runs near 7.7 m/s and breaks
# into stop-and-go waves within the first minute or two, with a mean speed
# near 7 m/s once the waves are fully grown.
HUMAN = dict(alpha=0.8, beta=20.0, v_max=12.0, l_v=4.0, h=1.5, noise=0.1)

# Speed loop of the AV: first-order lag towards u_cmd with comfort limits.
AV_LOOP = dict(tau=0.6, a_max=1.5, b_max=4.0)


def optimal_velocity(gap, p=HUMAN):
    th = math.tanh(p["h"])
    return p["v_max"] * (np.tanh(gap / p["l_v"] - p["h"]) + th) / (1.0 + th)


def human_accel(v, v_lead, gap, p=HUMAN):
    gap = np.maximum(gap, 0.5)
    return p["alpha"] * (optimal_velocity(gap, p) - v) + p["beta"] * (v_lead - v) / gap ** 2


def reference_at(t, schedule=TABLE_1):
    for start, end, ref in schedule:
        if start <= t < end:
            return ref
    return None


def simulate(seed=7, ring=RING, human=HUMAN, loop=AV_LOOP, schedule=TABLE_1,
             record_every=10):
    """Run the ring road. Returns positions, speeds and AV signals sampled
    every `record_every` steps (0.5 s with the default time step)."""
    rng = np.random.default_rng(seed)
    n, L, dt = ring["n"], ring["length"], ring["dt"]
    steps = int(round(ring["t_end"] / dt))
    av = ring["av"]
    spacing = L / n
    x = np.arange(n) * spacing + rng.uniform(-0.1, 0.1, n)
    v = np.full(n, float(optimal_velocity(spacing - ring["car"], human)))
    nominal = NominalController(dt=dt)

    rec = dict(t=[], x=[], v=[], r=[], u=[], gap=[], dv=[], mode=[])
    for k in range(steps + 1):
        t = k * dt
        lead = (np.arange(n) + 1) % n          # vehicle i follows vehicle i+1
        gap = (x[lead] - x) % L - ring["car"]
        acc = human_accel(v, v[lead], gap, human)
        acc += human["noise"] * rng.standard_normal(n)

        ref = reference_at(t, schedule)
        r = u = math.nan
        if ref is not None:
            dv = v[lead[av]] - v[av]
            r = nominal(ref, v[av])
            u = follower_stopper(r, gap[av], dv, v[av])
            a = (u - v[av]) / loop["tau"]
            acc[av] = min(max(a, -loop["b_max"]), loop["a_max"])
        else:
            nominal.y = 0.0  # the persistent state starts afresh each time

        if k % record_every == 0:
            rec["t"].append(t)
            rec["x"].append(x.copy())
            rec["v"].append(v.copy())
            rec["r"].append(r)
            rec["u"].append(u)
            rec["gap"].append(gap[av])
            rec["dv"].append(v[lead[av]] - v[av])
            rec["mode"].append(ref if ref is not None else 0.0)

        v_new = np.maximum(v + acc * dt, 0.0)
        x = x + 0.5 * (v + v_new) * dt
        v = v_new

    return {key: np.array(val) for key, val in rec.items()}


def wave_strength(sim, t0, t1):
    """Mean over time of the standard deviation of speed across vehicles."""
    m = (sim["t"] >= t0) & (sim["t"] < t1)
    return float(sim["v"][m].std(axis=1).mean())


# Figures --------------------------------------------------------------------

def figures(sim, prefix="fs"):
    import matplotlib.pyplot as plt

    vrel = np.linspace(-10, 10, 401)

    # Figure 2: three classes of two-car phase portraits.
    fig, ax = plt.subplots(1, 3, figsize=(12, 3.6), sharey=True)
    for c in (-6, -3, 0, 3, 6):
        ax[0].axvline(c, lw=1)
    for k in (-1.5, -0.75, -0.25, 0.25, 0.75, 1.5):
        ax[1].plot(vrel, vrel / k if k else vrel * 0, lw=1)
    for a in (-1, -0.5, -0.25, 0.25, 0.5, 1):
        ax[2].plot(vrel, vrel ** 2 / (2 * a), lw=1, label=f"a = {a}")
    titles = ("Constant relative velocity", "Linear relationship (spring-like)",
              "Constant acceleration")
    for a_, title in zip(ax, titles):
        a_.set(xlim=(-10, 10), ylim=(-15, 15), title=title,
               xlabel="Relative velocity (v_rel)")
    ax[0].set_ylabel("Relative distance (x_rel)")
    fig.tight_layout()
    fig.savefig(f"{prefix}_fig2.png", dpi=150)

    # Figures 3 and 4: Equations (6) and (7) with omega = 5.
    for name, law in (("fig3", lambda a: 5 + vrel ** 2 / (2 * a)),
                      ("fig4", lambda a: 5 + np.minimum(0, vrel) ** 2 / (2 * a))):
        fig, ax = plt.subplots(figsize=(5.5, 4.5))
        ax.axhspan(-5, 0, color="#f2c8c8", alpha=0.6, label="Collision risk zone")
        for a in (-2, -1, -0.5, 0.5, 1, 2):
            ax.plot(vrel, law(a), label=f"alpha = {a}")
        ax.axhline(5, ls="--", c="gray", lw=1)
        ax.set(xlim=(-10, 10), ylim=(-5, 25), xlabel="Relative velocity (v_rel)",
               ylabel="Relative distance (x_rel)")
        ax.legend(fontsize=7)
        fig.tight_layout()
        fig.savefig(f"{prefix}_{name}.png", dpi=150)

    # Figure 6: the three switching boundaries of Equation (10).
    fig, ax = plt.subplots(figsize=(5.5, 4.5))
    for w, a in zip(OMEGA, ALPHA):
        ax.plot(vrel, boundary(vrel, w, a), label=f"omega = {w}, alpha = {a}")
    ax.set(xlim=(-10, 10), ylim=(0, 25), xlabel="Relative velocity (v_rel)",
           ylabel="Relative distance (x_rel)")
    ax.legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(f"{prefix}_fig6.png", dpi=150)

    # Time-space diagram of the simulated ring (compare Figure 9).
    t, x, v = sim["t"], sim["x"], sim["v"]
    L = RING["length"]
    fig, ax = plt.subplots(figsize=(11, 4))
    for i in range(x.shape[1]):
        pos = x[:, i] % L
        jumps = np.where(np.diff(pos) < -L / 2)[0] + 1
        for seg_t, seg_x, seg_v in zip(np.split(t, jumps), np.split(pos, jumps),
                                       np.split(v[:, i], jumps)):
            if i == RING["av"]:
                ax.plot(seg_t, seg_x, c="k", lw=1.6)
            else:
                ax.scatter(seg_t, seg_x, c=seg_v, s=0.4, cmap="viridis",
                           vmin=0, vmax=12)
    for start, _, ref in TABLE_1[1:]:
        ax.axvline(start, c="r", lw=0.6)
    ax.set(xlabel="Time [s]", ylabel="Position on ring [m]", xlim=(0, t[-1]))
    fig.tight_layout()
    fig.savefig(f"{prefix}_timespace.png", dpi=150)

    # Phase space of the AV in each interval of Table 1 (compare Figure 10).
    fig, axes = plt.subplots(2, 4, figsize=(13, 6), sharex=True, sharey=True)
    windows = [(0, 79, "Uniform start"), (79, 126, "Waves appear")] + \
        [(s, min(e, t[-1]), "Manual" if ref is None else f"r = {ref} m/s")
         for s, e, ref in TABLE_1[1:]]
    for ax, (t0, t1, label) in zip(axes.flat, windows):
        m = (t >= t0) & (t < t1)
        for w, a in zip(OMEGA, ALPHA):
            ax.plot(vrel, boundary(vrel, w, a), lw=1)
        ax.plot(sim["dv"][m], sim["gap"][m], c="k", lw=0.8)
        ax.set(title=f"t = [{t0:.0f}, {t1:.0f}] s, {label}", xlim=(-10, 10),
               ylim=(-5, 30))
    fig.tight_layout()
    fig.savefig(f"{prefix}_fig10.png", dpi=150)


def animate(sim, path="ring_road.gif", every=4):
    import matplotlib.pyplot as plt
    from matplotlib.animation import FuncAnimation, PillowWriter

    L = RING["length"]
    theta = 2 * np.pi * sim["x"] / L
    fig, ax = plt.subplots(figsize=(4.5, 4.5))
    ax.set_aspect("equal")
    ax.axis("off")
    ring = plt.Circle((0, 0), 1, fill=False, lw=8, color="0.85")
    ax.add_patch(ring)
    dots = ax.scatter(np.cos(theta[0]), np.sin(theta[0]), c=sim["v"][0],
                      cmap="viridis", vmin=0, vmax=12, s=60)
    av = ax.scatter([], [], s=120, facecolors="none", edgecolors="r", lw=2)
    label = ax.text(0, 0, "", ha="center", va="center")
    ax.set(xlim=(-1.3, 1.3), ylim=(-1.3, 1.3))

    def draw(k):
        c, s = np.cos(theta[k]), np.sin(theta[k])
        dots.set_offsets(np.c_[c, s])
        dots.set_array(sim["v"][k])
        i = RING["av"]
        av.set_offsets([[c[i], s[i]]])
        ref = sim["mode"][k]
        mode = "manual" if ref == 0 else f"FollowerStopper, r = {ref} m/s"
        label.set_text(f"t = {sim['t'][k]:.0f} s\n{mode}")
        return dots, av, label

    frames = range(0, len(sim["t"]), every)
    anim = FuncAnimation(fig, draw, frames=frames, blit=True)
    anim.save(path, writer=PillowWriter(fps=20))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--animate", action="store_true", help="write ring_road.gif")
    parser.add_argument("--seed", type=int, default=7)
    args = parser.parse_args()

    sim = simulate(seed=args.seed)
    for t0, t1, ref in TABLE_1:
        t1 = min(t1, RING["t_end"])
        label = "manual" if ref is None else f"r = {ref} m/s"
        print(f"{t0:5.0f} to {t1:5.0f} s  {label:12s}  speed spread "
              f"{wave_strength(sim, t0 + 20, t1):.2f} m/s")
    figures(sim)
    if args.animate:
        animate(sim)
