# 登録用の画像を作る（クラウドワークス・ココナラのポートフォリオ欄、SNSで貼った時の見出し画像）
import sys
from PIL import Image, ImageDraw, ImageFont

INK = (28, 34, 48); SUB = (93, 101, 115); GREEN = (30, 107, 82); WHITE = (255, 255, 255)
F = 'C:/Windows/Fonts/'
mincho = lambda s: ImageFont.truetype(F + 'BIZ-UDMinchoM.ttc', s)
gothic = lambda s, b=False: ImageFont.truetype(F + ('BIZ-UDGothicB.ttc' if b else 'BIZ-UDGothicR.ttc'), s)

def phone(path, width):
    shot = Image.open(path).convert('RGB')
    w = width - 20
    shot = shot.resize((w, round(shot.height * w / shot.width)), Image.LANCZOS)
    pad = 10
    body = Image.new('RGBA', (shot.width + pad * 2, shot.height + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(body)
    d.rounded_rectangle([0, 0, body.width - 1, body.height - 1], radius=int(width * 0.11), fill=INK)
    mask = Image.new('L', shot.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, shot.width - 1, shot.height - 1], radius=int(width * 0.08), fill=255)
    body.paste(shot, (pad, pad), mask)
    return body

def card(size, out, title_size, phones, top=None):
    W, H = size
    im = Image.new('RGB', size, WHITE)
    d = ImageDraw.Draw(im)
    x = 64
    y = top if top is not None else 56
    d.text((x, y), 'アプリ作りの作品', font=gothic(26, True), fill=SUB)
    y += 58
    for line in ['毎日の「めんどう」を、', 'スマホで使える', '小さなアプリに。']:
        d.text((x, y), line, font=mincho(title_size), fill=INK)
        y += int(title_size * 1.42)
    y += 18
    d.text((x, y), 'Mybook検索', font=gothic(34, True), fill=GREEN)
    y += 50
    for line in ['電子書籍2200冊の最新巻と', '次の巻の発売日が分かる本棚アプリ']:
        d.text((x, y), line, font=gothic(24), fill=SUB)
        y += 36
    d.line([(0, H - 8), (W, H - 8)], fill=GREEN, width=16)
    px = W - 36
    for path, pw, dy in reversed(phones):
        p = phone(path, pw)
        px -= p.width
        im.paste(p, (px, dy), p)
        px -= 22
    im.save(out, optimize=True)
    print(out, im.size)

card((1200, 900), 'images/cover-1200x900.png', 46,
     [('images/mybook-search.jpg', 280, 120), ('images/mybook-work.jpg', 236, 300)], top=170)
card((1200, 630), 'images/og.png', 44,
     [('images/mybook-search.jpg', 250, 48)])
