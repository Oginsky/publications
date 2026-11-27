"""Independent axial-circle reference for the asymmetric possibility profiles."""
import json
from math import exp, expm1, log, nextafter, sqrt
from pathlib import Path

from scipy.integrate import quad
from scipy.optimize import brentq, minimize_scalar
from scipy.special import beta
from scipy.stats import gumbel_r, lognorm, skewnorm, weibull_min


skew_normal = skewnorm(4)
skew_mode = minimize_scalar(lambda z: -skew_normal.logpdf(z), bounds=(0, 1),
                            method="bounded", options={"xatol": 1e-14}).x
distributions = {
    "logNormal": (lognorm(.7, scale=exp(.7**2)), 1, True),
    "skewNormal": (skew_normal, skew_mode, False),
    "gumbel": (gumbel_r, 0, False),
    "weibull": (weibull_min(2), sqrt(.5), True),
}


def interval(t, kind):
    if kind == "beta":
        mode = 0.2

        def level(z):
            return log(z / mode) + 4 * log((1 - z) / (1 - mode)) + t

        left = brentq(level, 1e-300, mode) if t < 28 else 0
        right = brentq(level, mode, 1 - 1e-15)
        return 2 * (left - mode), 2 * (right - mode)
    if kind in distributions:
        distribution, mode, positive = distributions[kind]
        target = distribution.logpdf(mode) - t

        def difference(z):
            return distribution.logpdf(z) - target

        step = 1
        while difference(mode + step) > 0:
            step *= 2
        upper = brentq(difference, mode, mode + step)
        step = 1
        if not positive:
            while difference(mode - step) > 0:
                step *= 2
        lower = brentq(difference, nextafter(0, 1) if positive else mode - step, mode)
        return 2 * (lower - mode), 2 * (upper - mode)
    r = t if kind == "asymmetricLaplace" else sqrt(5 * expm1(t / 3))
    return -2 * r / sqrt(2), 2 * r * sqrt(2)


def reference(kind, p, point):
    def values(t):
        left, right = interval(t, kind)
        center = (left + right) / 2
        radius = (right - left) / 2
        x, y = point[0] - center, point[1]
        d = sqrt(x*x + y*y)
        return d + radius, (x / d, y / d)

    breaks = [0, 0.01, 0.1, 1, 4, 12, 28, 52, 160 if kind != "beta" else 72]

    def integrate(f):
        return sum(quad(f, a, b, epsabs=2e-12, epsrel=2e-12)[0]
                   for a, b in zip(breaks, breaks[1:]))

    distance = integrate(lambda t: exp(-t) * values(t)[0]**p)**(1/p)
    gradient = [integrate(lambda t: exp(-t) * (values(t)[0] / distance)**(p-1)
                          * values(t)[1][i]) for i in range(2)]
    return dict(type=kind, p=p, x=point, D=distance, g=gradient)


rows = [reference(kind, p, point)
        for kind in ("beta", "asymmetricLaplace", "skewStudent", *distributions)
        for p, point in [(2, [0.28, 0.37]), (3.7, [1.2, -0.54])]]

# At the mode the farthest distance is the longer endpoint. Its Student moment
# is a beta integral, which stays accurate arbitrarily close to the tail limit.
p = 5.999999
def moment(k):
    return 40**(k/2) * 3 * beta(1 + k/2, (6-k)/2)

distance = moment(p)**(1/p)
rows.append(dict(type="skewStudent", p=p, x=[0, 0], D=distance,
                 g=[-moment(p-1)/distance**(p-1), 0]))
Path(__file__).with_suffix(".json").write_text(json.dumps(rows, indent=2) + "\n")
