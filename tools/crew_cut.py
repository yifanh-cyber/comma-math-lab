"""從設計稿「七艙星際學習導航.png」重切七位太空人。

被切到的不是 CSS，是檔案本身：舊裁切框只框住太空人的身體，腳下那圈
發光平台被攔腰切斷（crew-1 的第 0 欄與第 184 欄 alpha 都是 255，
代表畫面內容直接撞到邊界），EX 的皇冠與桂冠則是上、左、右三邊都撞到。

這一版以「發光平台的中心」為基準左右各取 120px —— 平台最寬的 EX
半徑才 103，留得下 17px；離霓虹邊框最近的一張也還有 16px，
不會把卡片的框線一起摳進來。

去背三道手續：
1. 卡片本身整片都在發光，固定門檻會整塊不透明，所以先逐列估底色
   （每列取左右各 14 欄的中位數，這些欄位必定在主體之外），
   高出底色的部分才轉成 alpha，發光平台的外緣因此能自然淡出。
2. 只靠亮度會把頭盔那片深色面罩也當成背景挖掉。所以暗區要從四個邊
   泛洪進來，泛不到的暗區（面罩、披風的陰影）一律視為主體補回不透明。
3. 可是卡片的背光是中央亮、四周暗的放射狀，逐列估底色會低估中央，
   於是整片背光被判成主體、烤成不透明的方塊，上下緣 alpha 直接 255
   —— 貼到網頁深色卡片上就是一塊硬邊矩形。所以最後再加一道閘門：
   「太空人＋平台」是整張裡最大的那一塊連通區，以它做距離衰減，
   離主體超過約 20px 的東西一律淡掉，邊界因此不可能有硬切。
"""
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

SRC = '/Users/huangyifan/Downloads/comma-math-lab-源圖/七艙星際學習導航.png'
OUT = '/Users/huangyifan/Downloads/comma-math-lab/assets/img/%s.webp'

CENTERS = [203, 511, 806, 1101, 1391, 1682, 1985]   # 平台在 y=326 最亮那列量到的中心
NAMES = ['crew-1', 'crew-2', 'crew-3', 'crew-4', 'crew-5', 'crew-6', 'crew-ex']
HALFS = [120, 120, 120, 120, 120, 120, 134]   # EX 多了桂冠，比平台還寬，卡片內緣還留得下
EDGE = 14          # 估底色用的左右邊欄數
FTOP, FBOT = 16, 10   # 上下緣的羽化列數：頭盔頂在 y≈131、平台的霓虹環到 y≈334，都碰不到
# 上緣 114：卡片頂框的光暈到 110 才收乾淨，再多留 4px 當緩衝。
# 下緣 350：平台的光在 345~352 淡到最低，354 起是火箭圖示與艙名，切太低會把艙名的光帶進來。
Y0, Y1 = 114, 350
PAD = 10           # 去背後四邊留的透明邊
LO, HI = 16, 54    # 高出底色多少才開始不透明 / 多少就全不透明
HALO, GAIN = 9.0, 2.6   # 主體外的光暈：高斯半徑與增益，約在 20px 外收乾淨


def 泛洪背景(mask):
    """從四個邊往內走，標出真正連到外面的暗區；走不到的暗區是主體內部的陰影。"""
    h, w = mask.shape
    out = np.zeros_like(mask)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if mask[y, x] and not out[y, x]:
                out[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if mask[y, x] and not out[y, x]:
                out[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not out[ny, nx]:
                out[ny, nx] = True; q.append((ny, nx))
    return out


def 最大連通區(mask):
    """太空人連著腳下的平台，是整張裡最大的一塊；其餘是卡片背光與零星雜訊。"""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    最佳, 最大 = None, 0
    n = 0
    for sy in range(h):
        for sx in range(w):
            if not mask[sy, sx] or lab[sy, sx]:
                continue
            n += 1
            lab[sy, sx] = n
            q, 數 = deque([(sy, sx)]), 0
            while q:
                y, x = q.popleft(); 數 += 1
                for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = n; q.append((ny, nx))
            if 數 > 最大:
                最大, 最佳 = 數, n
    return lab == 最佳


a = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)

for name, cx, HALF in zip(NAMES, CENTERS, HALFS):
    x0, x1 = cx - HALF, cx + HALF
    reg = a[Y0:Y1, x0:x1]
    lum = reg.max(axis=2)
    edge = np.concatenate([lum[:, :EDGE], lum[:, -EDGE:]], axis=1)
    bg = np.median(edge, axis=1, keepdims=True)
    soft = np.clip((lum - bg - LO) / (HI - LO), 0, 1)

    外部 = 泛洪背景(soft < 0.5)
    alpha = np.where(外部, soft, 1.0)

    主體 = 最大連通區(alpha >= 0.5)
    暈 = Image.fromarray((主體 * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(HALO))
    閘 = np.clip(np.asarray(暈).astype(np.float32) / 255 * GAIN, 0, 1)
    alpha = np.maximum(alpha * 閘, 主體.astype(np.float32))

    # 頭盔上方的光暈一路接到卡片頂框的光，中間沒有乾淨的空檔可切，
    # 所以上下兩端各拉一段斜坡讓它自己淡掉，不要留一條橫的硬邊。
    斜坡 = np.ones(alpha.shape[0], np.float32)
    斜坡[:FTOP] = np.linspace(0, 1, FTOP)
    斜坡[-FBOT:] = np.linspace(1, 0, FBOT)
    alpha *= 斜坡[:, None]

    ys, xs = np.where(alpha > 0.02)
    bb = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    sub = reg[bb[1]:bb[3] + 1, bb[0]:bb[2] + 1]
    sa = alpha[bb[1]:bb[3] + 1, bb[0]:bb[2] + 1]
    邊 = [(s, sa[sl].max()) for s, sl in (('左', np.s_[:, 0]), ('上', np.s_[0, :]),
                                          ('右', np.s_[:, -1]), ('下', np.s_[-1, :]))]

    h, w = sa.shape
    out = np.zeros((h + PAD * 2, w + PAD * 2, 4), dtype=np.uint8)
    out[PAD:PAD + h, PAD:PAD + w, :3] = sub.astype(np.uint8)
    out[PAD:PAD + h, PAD:PAD + w, 3] = (sa * 255).astype(np.uint8)
    Image.fromarray(out).save(OUT % name, 'WEBP', quality=92, method=6)
    print('%-8s bbox=%s 輸出 %dx%d  邊緣最大alpha %s'
          % (name, bb, w + PAD * 2, h + PAD * 2,
             ' '.join('%s%.2f' % (s, v) for s, v in 邊)))
