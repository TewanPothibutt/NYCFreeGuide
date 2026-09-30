from PIL import Image, ImageDraw, ImageFont
import random
W,H=1200,630; YEL=(252,204,10); INK=(27,31,59); OR=(255,99,25); WH=(255,255,255); GRN=(0,122,51)
F="/System/Library/Fonts/Supplemental/"
AB=lambda s: ImageFont.truetype(F+"Arial Black.ttf",s); B=lambda s: ImageFont.truetype(F+"Arial Bold.ttf",s)
im=Image.new("RGB",(W,H),YEL); d=ImageDraw.Draw(im)
d.rounded_rectangle((60,110,400,390),26,fill=WH,outline=INK,width=8)
for y in range(128,380,24): d.ellipse((292,y,306,y+12),fill=INK)
d.text((92,150),"ADMIT",font=AB(28),fill=INK); d.text((88,190),"FREE",font=AB(64),fill=GRN)
d.text((92,290),"PAY WHAT",font=AB(26),fill=INK); d.text((92,324),"YOU WISH",font=AB(26),fill=OR)
d.polygon([(400,190),(470,160),(470,340),(400,310)],fill=OR,outline=INK,width=4); d.ellipse((428,238,450,260),fill=YEL,outline=INK,width=4)
d.text((530,130),"Free museums.",font=AB(70),fill=INK); d.text((530,215),"Every borough.",font=AB(70),fill=INK)
d.text((534,320),"Always-free & pay-what-you-wish",font=B(32),fill=INK); d.text((534,360),"museums, all on one map",font=B(32),fill=INK)
d.rounded_rectangle((530,420,880,468),24,fill=INK); d.text((556,427),"NYCFreeGuide.com",font=AB(27),fill=YEL)
random.seed(4); x=0
while x<W:
    w=random.randint(30,70); h=random.randint(30,100); d.rectangle((x,H-h,x+w,H),fill=INK); x+=w+random.randint(0,6)
im.save("public/og.png",optimize=True)
