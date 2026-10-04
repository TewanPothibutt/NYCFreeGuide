"""1200x630 share image in the minimal site style."""
from PIL import Image, ImageDraw, ImageFont
W, H = 1200, 630
INK, GRAY, LINE, YEL, GRN, OR = (15, 17, 23), (138, 143, 156), (235, 235, 239), (252, 204, 10), (22, 163, 74), (255, 99, 25)
F = "/System/Library/Fonts/Supplemental/"
bold = lambda s: ImageFont.truetype(F + "Arial Bold.ttf", s)
im = Image.new("RGB", (W, H), (255, 255, 255)); d = ImageDraw.Draw(im)
d.ellipse((80, 84, 104, 108), fill=YEL)
d.text((118, 78), "NYC", font=bold(30), fill=INK); d.text((118 + d.textlength("NYC", font=bold(30)), 78), "FreeGuide", font=bold(30), fill=GRAY)
d.text((76, 210), "Free museums.", font=bold(100), fill=INK)
d.text((76, 320), "Every borough.", font=bold(100), fill=GRAY)
d.line((80, 490, 1120, 490), fill=LINE, width=2)
x = 80
for color, label in [(GRN, "Always free"), (OR, "Pay what you wish")]:
    d.ellipse((x, 530, x + 16, 546), fill=color); d.text((x + 28, 522), label, font=bold(28), fill=INK); x += 28 + d.textlength(label, font=bold(28)) + 48
d.text((W - 80 - d.textlength("nycfreeguide.com", font=bold(28)), 522), "nycfreeguide.com", font=bold(28), fill=GRAY)
im.save("public/og.png", optimize=True)
