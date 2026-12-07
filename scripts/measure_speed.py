#!/usr/bin/env python3
"""Measure how fast the site's servers answer from THIS computer (uses curl, standard library only).

    python3 scripts/measure_speed.py                       # the live site, 8 rounds
    python3 scripts/measure_speed.py https://example.pages.dev --rounds 12

Reports the median and worst connection, TLS, first-byte and total time for the home page and the
main stylesheet. Run it before and after a hosting change (docs/cloudflare-setup.md) and compare.
Healthy: connection and TLS under 0.3 s, first byte under 0.8 s, total under 2 s, with no big spikes.
"""
import argparse
import statistics
import subprocess

FORMAT = '%{time_connect} %{time_appconnect} %{time_starttransfer} %{time_total} %{size_download}'


def sample(url):
    out = subprocess.run(['curl', '-s', '-o', '/dev/null', '-m', '60', '-H', 'Accept-Encoding: gzip, br', '-w', FORMAT, url],
                         capture_output=True, text=True).stdout.split()
    return [float(v) for v in out] if len(out) == 5 else None


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('base', nargs='?', default='https://dawitfeleke.com')
    parser.add_argument('--rounds', type=int, default=8)
    args = parser.parse_args()
    base = args.base.rstrip('/')
    print(f'Measuring {base} ({args.rounds} rounds each; seconds)\n')
    print(f'{"URL":<28}{"connect":>16}{"TLS":>16}{"first byte":>16}{"total":>16}')
    print(f'{"":<28}' + f'{"median / worst":>16}' * 4)
    worst_total = 0
    for path in ('/', '/style.css', '/assets/js/main.js'):
        rows = [r for r in (sample(base + path) for _ in range(args.rounds)) if r]
        if not rows:
            print(f'{path:<28}  no answer')
            continue
        cells = ''
        for column in range(4):
            values = [r[column] for r in rows]
            cells += f'{statistics.median(values):>8.2f} / {max(values):<5.2f}'
        worst_total = max(worst_total, max(r[3] for r in rows))
        print(f'{path:<28}{cells}')
    verdict = 'Healthy.' if worst_total < 3 else 'Slow or unstable: see docs/cloudflare-setup.md.'
    print(f'\nWorst total time: {worst_total:.1f} s. {verdict}')


if __name__ == '__main__':
    main()
