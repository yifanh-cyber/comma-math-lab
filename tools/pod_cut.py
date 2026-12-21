"""把六座學習艙（衛星）從「AI核心環艙任務圖譜.png」切出來並去背。

上一版的裁切框只有 278px 寬，兩側的太陽能板被切掉 —— pod-1 到 pod-6
的左右邊欄 alpha 幾乎都是 255，等於畫面內容直接撞到邊界。
板子展開後實際要 340px 上下，所以框改成以艙體中心左右各 190px。

框放大之後，橫過畫面的軌道環、上方的「L1 10/24★」標籤、下方的艙名
都會一起被框進來，而且它們都靠光暈跟艙體連在一起，光取「最大連通區」
丟不掉。

左右邊界用得出來：太陽能板約 45px 厚、軌道環連光暈也不到 10px，
從中心往外走到「這一行的厚度掉到 18 以下」就停，剛好停在板子尖端。

上下邊界量不出來 —— 艙底到艙名之間只剩 3~4px 的光橋，天線頂到標籤
之間也只差一條線，門檻放寬會把字吃進來、收緊會把天線切掉。所以上下
改成逐艙寫死（數字是在艙體正上方 ±30px 的窄帶裡逐列數出來的，
見下方註解），寫死的那一刀落在真正的空隙上。
"""
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

SRC = '/Users/huangyifan/Downloads/comma-math-lab-源圖/AI核心環艙任務圖譜.png'
OUT = '/Users/huangyifan/Downloads/comma-math-lab/assets/img/pod-%d.webp'

# 艙體中心（沿用上一版裁切框的中心，最後會依 alpha 重新定框，有些微偏移沒關係）
CENTERS = {1: (675, 1005), 2: (263, 819), 3: (254, 350),
           4: (671, 100), 5: (1092, 303), 6: (1099, 797)}
HX, HY = 190, 112
THR = 52      # 低於這個亮度當作深色星空背景
板厚 = 18      # 太陽能板約 45px 厚、軌道環連光暈也不到 10px，18 切得開
艙厚 = 40      # 艙體連板子的那幾列有 250~278 厚，上下一離開就掉到 50 以下
天線半寬 = 30  # 艙體以上只留正上方這麼寬，斜斜穿過的軌道環才進不來
畫布寬, 畫布高 = 320, 212   # 最大的一張內容是 303x200，四邊還各留得下 8px
# 逐艙的上下界（取樣區座標，高 224）。數字取自窄帶逐列計數：
# 1 上28列是 L1 標籤的底線(55,61 兩列塞滿窄帶)，29 才是光球；底 200 之後全空
# 2 上35列只剩 4px 是標籤的光尾，36 起是光球；底 173 之後全空
# 3 上20列 4px 是雜訊，21 起是光球；底 197~207 只有 3~4px 的光橋通往「分解艙」三個字
# 4 上15列全空；底 190 之後斷開，193 起是艙名
# 5 上20列全空；底 181 之後全空
# 6 上39列 48px 是 L6 標籤的底線，40 起是光球；底 193 之後全空
上下 = {1: (29, 200), 2: (35, 173), 3: (18, 196), 4: (13, 190), 5: (19, 181), 6: (37, 193)}
羽化 = 6      # 上緣那一刀就壓在光球的光暈上，拉一段斜坡讓它淡掉，不要削平


def 泛洪背景(dark):
    h, w = dark.shape
    out = np.zeros_like(dark)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if dark[y, x] and not out[y, x]:
                out[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if dark[y, x] and not out[y, x]:
                out[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and dark[ny, nx] and not out[ny, nx]:
                out[ny, nx] = True; q.append((ny, nx))
    return out


def 最大連通區(mask):
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    最佳, 最大, n = 0, 0, 0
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


def 開運算(mask, k):
    """先腐蝕再膨脹：留下粗過 k 的結構。艙體、太陽能板留得住，
    斜穿過來的軌道環只有 3~5px 寬，整條消失。"""
    im = Image.fromarray((mask * 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.MinFilter(k)).filter(ImageFilter.MaxFilter(k))) > 127


def 膨脹(mask, k):
    im = Image.fromarray((mask * 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.MaxFilter(k * 2 + 1))) > 127


def 往外量(厚度, 起點, 門檻):
    """從艙體中心往兩側走，走到「這一行／列的厚度」掉到門檻以下就停。
    太陽能板厚、軌道環細，這一刀切在板子的尖端，環自然留在框外。"""
    lo = hi = 起點
    while lo > 0 and 厚度[lo - 1] >= 門檻:
        lo -= 1
    while hi < len(厚度) - 1 and 厚度[hi + 1] >= 門檻:
        hi += 1
    return lo, hi


src = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
lumAll = src @ np.array([0.299, 0.587, 0.114], np.float32)

for g in sorted(CENTERS):
    cx, cy = CENTERS[g]
    box = (max(0, cx - HX), max(0, cy - HY),
           min(src.shape[1], cx + HX), min(src.shape[0], cy + HY))
    reg = src[box[1]:box[3], box[0]:box[2]]
    lum = lumAll[box[1]:box[3], box[0]:box[2]]

    前景 = 最大連通區(~泛洪背景(lum <= THR))
    midx, midy = (box[2] - box[0]) // 2, (box[3] - box[1]) // 2
    x0, x1 = 往外量(前景.sum(axis=0), midx, 板厚)
    帶 = 前景[:, x0:x1 + 1]
    # 艙體加太陽能板是厚的那一塊，先量出它的上緣：往上就只剩天線了。
    艙上, _ = 往外量(帶.sum(axis=1), midy, 艙厚)
    y0, y1 = 上下[g]
    nx0, nx1 = max(0, midx - 天線半寬), midx + 天線半寬 + 1

    天線窗 = np.zeros_like(前景)
    天線窗[y0:艙上, nx0:nx1] = True   # 艙體以上只開一道窄縫給天線
    窗 = np.zeros_like(前景)
    窗[艙上:y1 + 1, x0:x1 + 1] = True

    # 窄縫擋得掉斜上方的軌道環，擋不掉從艙體底下穿出去的那一段。環很細，
    # 開運算一刀就沒了，再把粗結構往外長 3px 跟原遮罩取交集，板子邊緣
    # 的細齒就回來了。天線桿只有 5px 寬，開運算也會吃掉它，但窄縫裡本來
    # 就沒有環，所以那一段直接用原遮罩，不過濾。
    粗 = 開運算(前景 & 窗, 9)
    主體 = 最大連通區(((前景 & 窗) & 膨脹(粗, 3)) | (前景 & 天線窗))
    # 艙體底下是一片沒有輪廓線的暗面，亮度一路滑到 20 幾才接上星空。
    # 用 THR 當 alpha 的起點會在亮度 52 那裡切一刀、留下一條硬邊，
    # 所以遮罩往外放 8px，alpha 的起點降到 22，讓暗面自己淡出去。
    柔 = 主體.copy()
    for d in range(1, 8):      # 只往下長，往左右長會把軌道環的殘段淡淡地帶回來
        柔[d:] |= 主體[:-d]
    alpha = np.clip((lum - 22) / 30, 0, 1) * 柔
    斜坡 = np.ones(alpha.shape[0], np.float32)
    斜坡[y0:y0 + 羽化] = np.linspace(0, 1, 羽化)
    alpha *= 斜坡[:, None]
    ys, xs = np.where(alpha > 0.05)
    bb = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    sub, sa = reg[bb[1]:bb[3] + 1, bb[0]:bb[2] + 1], alpha[bb[1]:bb[3] + 1, bb[0]:bb[2] + 1]
    邊 = [(s, sa[sl].max()) for s, sl in (('左', np.s_[:, 0]), ('上', np.s_[0, :]),
                                          ('右', np.s_[:, -1]), ('下', np.s_[-1, :]))]

    # 六張一律置中貼進同一塊畫布。首頁的 .pod img 是 width:100%，
    # 各切各的尺寸會讓六艙在軌道上一大一小、名牌也離機身遠近不一。
    h, w = sa.shape
    out = np.zeros((畫布高, 畫布寬, 4), np.uint8)
    oy, ox = (畫布高 - h) // 2, (畫布寬 - w) // 2
    out[oy:oy + h, ox:ox + w, :3] = sub.astype(np.uint8)
    out[oy:oy + h, ox:ox + w, 3] = (sa * 255).astype(np.uint8)
    Image.fromarray(out).save(OUT % g, 'WEBP', quality=92, method=6)
    print('pod-%d 取樣 %s  內容 %dx%d  邊緣最大alpha %s'
          % (g, box, w, h, ' '.join('%s%.2f' % (s, v) for s, v in 邊)))
