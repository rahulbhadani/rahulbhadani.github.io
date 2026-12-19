"""Receivers for entanglement-assisted communication with BPSK.

Companion code for the blog article "Optimized receiver design for
entanglement-assisted communication using BPSK". It recomputes Figs. 5, 7, 8,
9 and 10 of

    R. Bhadani and I. B. Djordjevic, "Optimized receiver design for
    entanglement-assisted communication using BPSK," Optics Express 31(24),
    39765-39783 (2023). https://doi.org/10.1364/OE.496792

Photon-count statistics use the Gaussian approximation of Appendix 7 unless
`exact=True` is passed, which uses the negative binomial law of Eq. (8) for
the OPA receiver.

Usage
    python ea_receivers.py              draw the figures as PNG files
    python ea_receivers.py --animate    also write photon_counts.gif

Needs numpy, scipy and matplotlib.
"""

import argparse

import numpy as np
from scipy.optimize import brentq
from scipy.stats import nbinom, norm

# Section 3.3: "we choose NB = 1, Ns = 0.01, eta = 0.01, and G = 1.1".
PARAMS = dict(Ns=0.01, NB=1.0, eta=0.01, G=1.1)
PRIORS = (0.5, 0.45)   # equal priors, and p0 = 0.45, p1 = 0.55


# Per-mode mean and standard deviation of each receiver ----------------------

def opa_idler(theta, Ns, NB, eta, G=1.1):
    """OPA receiver, photon counting at the idler port, Eq. (7)."""
    cross = 2 * np.cos(theta) * np.sqrt(G * (G - 1)) * np.sqrt(eta * Ns * (Ns + 1))
    n = G * Ns + (G - 1) * (1 + eta * Ns + NB) + cross
    return n, np.sqrt(n * (n + 1))


def opa_return(theta, Ns, NB, eta, G=1.1):
    """OPA receiver, photon counting at the return port, Eq. (6)."""
    cross = 2 * np.cos(theta) * np.sqrt(G * (G - 1)) * np.sqrt(eta * Ns * (Ns + 1))
    n = G * (eta * Ns + NB) + (G - 1) * (1 + Ns) + cross
    return n, np.sqrt(n * (n + 1))


def opc(theta, Ns, NB, eta, G=None):
    """Optical phase conjugate receiver, Eqs. (10) and (11). The OPA inside it
    runs at G = 2 whatever G is passed."""
    c = eta * Ns * (Ns + 1)
    mean = 2 * np.cos(theta) * np.sqrt(c)
    var = (Ns * (eta * Ns + NB + 1) + (Ns + 1) * (eta * Ns + NB + 1)
           - 2 * c * np.cos(2 * theta) - 4 * c * np.cos(theta) ** 2)
    return mean, np.sqrt(var)


def oh(theta, Ns, NB, eta, G=None):
    """2x2 optical hybrid with phi_1 = 0 and phi_2 = pi, Eqs. (16) and (18).
    It has no gain, so G is ignored."""
    NR, NI = eta * Ns + NB, Ns
    c = eta * Ns * (Ns + 1)
    mean = 2 * np.sqrt(c) * np.cos(theta)
    var = (2 * NR * NI + NR + NI) + 2 * c * (1 - np.cos(2 * theta)) - 2 * c
    return mean, np.sqrt(var)


RECEIVERS = {"OPA": opa_idler, "OPC": opc, "2x2 OH": oh}


def stats(rx, M, p=PARAMS):
    """Mean and standard deviation of the total count over M modes, for the
    symbols theta = 0 and theta = pi."""
    m0, s0 = rx(0.0, p["Ns"], p["NB"], p["eta"], p["G"])
    m1, s1 = rx(np.pi, p["Ns"], p["NB"], p["eta"], p["G"])
    return M * m0, np.sqrt(M) * s0, M * m1, np.sqrt(M) * s1


# Hypothesis testing ----------------------------------------------------------

def errors(rx, M, n_th, p=PARAMS, exact=False):
    """e0 = P(n < Nth | theta = 0) and e1 = 1 - P(n < Nth | theta = pi)."""
    mu0, sd0, mu1, sd1 = stats(rx, M, p)
    if exact and rx in (opa_idler, opa_return):
        k = np.ceil(n_th) - 1
        e0 = nbinom.cdf(k, M, 1 / (1 + mu0 / M))
        e1 = 1 - nbinom.cdf(k, M, 1 / (1 + mu1 / M))
        return e0, e1
    return norm.cdf(n_th, mu0, sd0), norm.sf(n_th, mu1, sd1)


def threshold(rx, M, p0, p=PARAMS):
    """Equal priors: the closed form of Eq. (28). Unequal priors: the Nth that
    satisfies Eq. (20)."""
    mu0, sd0, mu1, sd1 = stats(rx, M, p)
    if abs(p0 - 0.5) < 1e-12:
        return (sd1 * mu0 + sd0 * mu1) / (sd1 + sd0)
    p1 = 1 - p0
    lo = min(mu0, mu1) - 12 * max(sd0, sd1)
    hi = max(mu0, mu1) + 12 * max(sd0, sd1)

    def gap(t):
        e0, e1 = errors(rx, M, t, p)
        return p0 * e0 - p1 * e1

    return brentq(gap, lo, hi, xtol=1e-10)


def error_probability(rx, M, p0=0.5, p=PARAMS, exact=False):
    """Eq. (19) for the OPA receiver, Eq. (21) for the others."""
    n_th = threshold(rx, M, p0, p)
    e0, e1 = errors(rx, M, n_th, p, exact)
    return p0 * e0 + (1 - p0) * e1


# Information measures --------------------------------------------------------

def h2(x):
    x = np.clip(x, 1e-300, 1 - 1e-16)
    return -(x * np.log2(x) + (1 - x) * np.log2(1 - x))


def g(n):
    """Eq. (23), entropy of a thermal state with mean photon number n."""
    n = np.asarray(n, dtype=float)
    safe = np.where(n > 0, n, 1.0)
    return (n + 1) * np.log2(n + 1) - np.where(n > 0, n * np.log2(safe), 0.0)


def mutual_information(p0, e0, e1):
    """Eqs. (31) and (32). e0 = P(Y=1|X=0), e1 = P(Y=0|X=1)."""
    p1 = 1 - p0
    py0 = p0 * (1 - e0) + p1 * e1
    return h2(py0) - (p0 * h2(e0) + p1 * h2(e1))


def capacity(rx, M, Ns, NB=1.0, eta=0.01, G=1.1, n_priors=99, n_thresholds=401):
    """Eq. (24): the largest I(X;Y) over the prior and the threshold."""
    p = dict(Ns=Ns, NB=NB, eta=eta, G=G)
    mu0, sd0, mu1, sd1 = stats(rx, M, p)
    lo = min(mu0, mu1) - 8 * max(sd0, sd1)
    hi = max(mu0, mu1) + 8 * max(sd0, sd1)
    t = np.linspace(lo, hi, n_thresholds)
    e0, e1 = norm.cdf(t, mu0, sd0), norm.sf(t, mu1, sd1)
    priors = np.linspace(0.01, 0.99, n_priors)[:, None]
    return float(mutual_information(priors, e0[None, :], e1[None, :]).max())


def holevo(Ns, NB=1.0, eta=0.01):
    """Eq. (22)."""
    return g(eta * np.asarray(Ns) + NB) - g(NB)


def homodyne(Ns, NB=1.0, eta=0.01):
    return 0.5 * np.log2(1 + 4 * eta * np.asarray(Ns) / (2 * NB + 1))


def ultimate(Ns, NB=1.0, eta=0.01):
    """Eq. (26), the entanglement-assisted classical capacity."""
    Ns = np.asarray(Ns, dtype=float)
    NR = eta * Ns + NB
    a, b = 2 * Ns + 1, 2 * NR + 1
    c_eta = 2 * np.sqrt(eta * Ns * (Ns + 1))
    root = np.sqrt((a + b) ** 2 - 4 * c_eta ** 2)
    nu_p, nu_m = (root + (b - a)) / 2, (root - (b - a)) / 2
    return g(Ns) + g(NR) - (g((nu_p - 1) / 2) + g((nu_m - 1) / 2))


def rate(pe, M):
    """Eq. (27), per-mode communication rate."""
    return (1 - h2(pe)) / M


# Figures ---------------------------------------------------------------------

def figures(prefix="ea"):
    import matplotlib.pyplot as plt

    # Fig. 5(a) and 5(b): error probability against the number of modes.
    Ms = np.arange(1, 401)
    fig, ax = plt.subplots(1, 2, figsize=(11, 4))
    for name, rx in RECEIVERS.items():
        for p0 in PRIORS:
            pe = [error_probability(rx, M, p0) for M in Ms]
            label = f"{name}, " + ("equal prior" if p0 == 0.5 else f"p0 = {p0}")
            ax[0].plot(Ms, pe, label=label)
    for p0 in PRIORS:
        pe = [error_probability(opa_return, M, p0) for M in Ms]
        ax[1].plot(Ms, pe, label="OPA, " + ("equal prior" if p0 == 0.5 else f"p0 = {p0}"))
    ax[0].set(title="Idler output port", xlabel="M", ylabel="P_E")
    ax[1].set(title="Return output port (OPA)", xlabel="M", ylabel="P_E")
    for a in ax:
        a.legend(fontsize=7)
    fig.tight_layout()
    fig.savefig(f"{prefix}_fig5.png", dpi=150)

    # Fig. 7: P_E over the prior and the threshold for the OPA receiver.
    M = 400
    mu0, sd0, mu1, sd1 = stats(opa_idler, M)
    nth = np.linspace(0, 2 * mu0, 300)
    priors = np.linspace(0.1, 0.9, 161)
    e0, e1 = errors(opa_idler, M, nth)
    pe = priors[:, None] * e0[None, :] + (1 - priors[:, None]) * e1[None, :]
    fig, ax = plt.subplots(figsize=(5.5, 4.2))
    im = ax.pcolormesh(nth, priors, pe, shading="auto", cmap="viridis")
    fig.colorbar(im, label="P_E")
    ax.set(xlabel="Threshold, Nth", ylabel="Prior, p0", title=f"OPA, M = {M}")
    fig.tight_layout()
    fig.savefig(f"{prefix}_fig7.png", dpi=150)

    # Figs. 8 and 9: capacity against the mean signal photon number.
    Ns = np.logspace(-4, 0, 41)
    fig, ax = plt.subplots(1, 2, figsize=(12, 4.5))
    for name, rx in RECEIVERS.items():
        ax[0].plot(Ns, [capacity(rx, 1, n) for n in Ns], label=f"{name}, M = 1")
    ax[0].plot(Ns, holevo(Ns), "k", label="Holevo")
    ax[0].plot(Ns, homodyne(Ns), "m", label="Homodyne")
    ax[0].plot(Ns, ultimate(Ns), "r", label="EA classical capacity, Eq. (26)")
    for M in (10, 100, 1000, 10000):
        for name, rx in RECEIVERS.items():
            ax[1].plot(Ns, [capacity(rx, M, n) for n in Ns], label=f"{name}, M = {M}")
    for a in ax:
        a.set(xscale="log", xlabel="N_s", ylabel="Capacity (bits per channel use)")
        a.legend(fontsize=6)
    fig.tight_layout()
    fig.savefig(f"{prefix}_fig8_9.png", dpi=150)

    # Fig. 10: per-mode rate normalised by the Holevo capacity.
    Ms = np.unique(np.round(np.logspace(0, 4, 60)).astype(int))
    C = float(holevo(PARAMS["Ns"]))
    fig, ax = plt.subplots(figsize=(6, 4.5))
    for name, rx in RECEIVERS.items():
        for p0 in PRIORS:
            r = [rate(error_probability(rx, M, p0), M) / C for M in Ms]
            ax.plot(Ms, r, label=f"{name}, " + ("equal prior" if p0 == 0.5 else f"p0 = {p0}"))
    ax.set(xscale="log", yscale="log", xlabel="M", ylabel="R / C, bits per mode")
    ax.legend(fontsize=7)
    fig.tight_layout()
    fig.savefig(f"{prefix}_fig10.png", dpi=150)


def animate(path="photon_counts.gif", rx=opa_idler):
    """Photon-count distributions for the two BPSK symbols as M grows."""
    import matplotlib.pyplot as plt
    from matplotlib.animation import FuncAnimation, PillowWriter

    Ms = np.unique(np.round(np.logspace(0, np.log10(400), 90)).astype(int))
    fig, ax = plt.subplots(figsize=(6, 3.6))

    def draw(M):
        ax.clear()
        mu0, sd0, mu1, sd1 = stats(rx, M)
        lo, hi = min(mu0, mu1) - 4 * max(sd0, sd1), max(mu0, mu1) + 4 * max(sd0, sd1)
        x = np.linspace(lo, hi, 400)
        n_th = threshold(rx, M, 0.5)
        f0, f1 = norm.pdf(x, mu0, sd0), norm.pdf(x, mu1, sd1)
        ax.plot(x, f0, label="theta = 0")
        ax.plot(x, f1, label="theta = pi")
        ax.fill_between(x, f0, where=x < n_th, alpha=0.3)
        ax.fill_between(x, f1, where=x > n_th, alpha=0.3)
        ax.axvline(n_th, c="k", lw=1)
        pe = error_probability(rx, M)
        ax.set(title=f"M = {M}, P_E = {pe:.3f}", xlabel="Total photon count",
               yticks=[])
        ax.legend(loc="upper right", fontsize=8)

    anim = FuncAnimation(fig, draw, frames=Ms)
    anim.save(path, writer=PillowWriter(fps=12))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--animate", action="store_true", help="write photon_counts.gif")
    args = parser.parse_args()

    C = float(holevo(PARAMS["Ns"]))
    print("Error probability at M = 400 and R/C at M = 1")
    for name, rx in RECEIVERS.items():
        for p0 in PRIORS:
            print(f"  {name:7s} p0 = {p0:4.2f}   P_E = {error_probability(rx, 400, p0):.4f}"
                  f"   R/C = {rate(error_probability(rx, 1, p0), 1) / C:.2f}")
    print("Capacity at M = 1, Ns = 0.1")
    for name, rx in RECEIVERS.items():
        print(f"  {name:7s} {capacity(rx, 1, 0.1):.3e}")
    print(f"  Holevo  {float(holevo(0.1)):.3e}")
    figures()
    if args.animate:
        animate()
