import re


def studio(previous):
    """Small, offline backgrounds drawn from curves and a local palette."""
    palettes = [
        ('11172c', '536d95', 'ffc886', '373d63', '222e48', '101a31'),
        ('183b44', '639493', 'ffdb99', '407572', '205454', '102b38'),
        ('342453', '9578ac', 'ffae91', '694c81', '392d60', '191936'),
    ]
    idx = (int(previous)+1) % len(palettes) if re.fullmatch('[0-9]{1,6}', previous or '') else 0
    sky, mid, light, far, near, floor = palettes[idx]
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
    <defs>
      <radialGradient id="sky" cx=".75" cy=".48" r=".76">
        <stop stop-color="#{light}"/><stop offset=".44" stop-color="#{mid}"/><stop offset="1" stop-color="#{sky}"/>
      </radialGradient>
      <linearGradient id="dune" x2="0" y2="1"><stop stop-color="#{far}"/><stop offset="1" stop-color="#{floor}"/></linearGradient>
    </defs>
    <rect width="1920" height="1080" fill="url(#sky)"/>
    <circle cx="1430" cy="410" r="78" fill="#fff0cd" opacity=".91"/>
    <path fill="#{far}" opacity=".68" d="M0 550Q400 240 860 490T1920 380V1080H0Z"/>
    <path fill="url(#dune)" d="M0 430C620 350 870 990 1920 455V1080H0Z"/>
    <path fill="#{near}" d="M0 810C490 970 1150 430 1920 640V1080H0Z"/>
    <path fill="#{floor}" d="M0 620Q754 1150 1920 723V1080H0Z"/>
    </svg>"""
    # Each palette has a different skyline, light position and silhouette.
    if idx==1:
        svg=svg.replace('1430','420').replace('r="78"','r="145"')
        svg=svg.replace('M0 550Q400 240 860 490T1920 380','M0 620L460 340 655 490 1180 170 1490 500 1690 355 1920 540')
        svg=svg.replace('M0 430C620 350 870 990 1920 455','M0 810L310 610 780 730 1280 495 1920 690')
    if idx==2:
        svg=svg.replace('1430','970').replace('410','485').replace('r="78"','r="242"')
        svg=svg.replace('M0 550Q400 240 860 490T1920 380','M0 570H1920')
        svg=svg.replace('M0 430C620 350 870 990 1920 455','M0 590H1920')
        svg=svg.replace('M0 620Q754 1150 1920 723','M0 490Q420 880 1120 940T1920 845')
    return str(idx), svg.encode()
