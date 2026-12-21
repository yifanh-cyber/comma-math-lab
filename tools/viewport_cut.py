"""把「本艙狀態：星際進度儀表板.png」裡的艙窗切出來當 grade 頁的景觀窗。

原本 page-grade.js 的 viewport() 是用 SVG 手刻一個圓角窗＋亂數星點，
素材裡本來就畫好了一扇窗（裡面有星雲、土星、地球弧），直接用素材。

窗是個膠囊形（左右兩端是完整半圓）：外框 x 133..1036、y 318..686。
驗算過：左半圓圓心 (317,502)、右 (852,502)、半徑 184，
y=450/500/550 三列算出來的邊界是 140.5/133/139.4，實測 138/133/140。

小心別把窗上方那條分隔線（y 257~260，橫貫整張、在「本艙狀態 / POD
STATUS」底下）一起框進來 —— 它離窗頂 58px，所以光暈只能取到 34px。

去背不能只看亮度 —— 窗內的星空本來就是黑的，一照亮度就被當背景挖掉。
所以窗內一律不透明（幾何決定），只有霓虹邊框外的光暈才用亮度算 alpha，
再乘上一個隨距離衰減的閘門，讓它在 34px 外收乾淨。
"""
import numpy as np
from PIL import Image

SRC = '/Users/huangyifan/Downloads/comma-math-lab-源圖/本艙狀態：星際進度儀表板.png'
OUT = '/Users/huangyifan/Downloads/comma-math-lab/assets/img/viewport.webp'

CX, CY, R = 584.5, 502.0, 184.0    # 膠囊中心與半高
HALF_W = 451.5                     # 膠囊半寬（外框 x 133..1036）
暈 = 34                            # 邊框外再取這麼多 px 的光暈
LO, HI = 18, 70                    # 高出底色多少開始／多少就全不透明

im = Image.open(SRC).convert('RGB')
a = np.asarray(im).astype(np.float32)
lum = a.max(axis=2)

x0, y0 = int(CX - HALF_W - 暈), int(CY - R - 暈)
x1, y1 = int(np.ceil(CX + HALF_W + 暈)), int(np.ceil(CY + R + 暈))
reg, lumr = a[y0:y1, x0:x1], lum[y0:y1, x0:x1]

# 到膠囊中軸線段的距離：軸在 y=CY，x 介於 CX±(HALF_W-R)
yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
dx = np.clip(np.abs(xx - CX) - (HALF_W - R), 0, None)
d = np.hypot(dx, yy - CY)

# 窗外的底色：取四個角落（離膠囊最遠的地方）的中位數
bg = np.median(lumr[d > R + 暈 * 0.8]) if (d > R + 暈 * 0.8).any() else 0.0
光 = np.clip((lumr - bg - LO) / (HI - LO), 0, 1)
閘 = np.clip((R + 暈 - d) / 暈, 0, 1)          # 邊框外線性淡出
alpha = np.where(d <= R, 1.0, 光 * 閘)

out = np.zeros(alpha.shape + (4,), np.uint8)
out[..., :3] = reg.astype(np.uint8)
out[..., 3] = (alpha * 255).astype(np.uint8)
Image.fromarray(out).save(OUT, 'WEBP', quality=92, method=6)

邊 = [(s, alpha[sl].max()) for s, sl in (('左', np.s_[:, 0]), ('上', np.s_[0, :]),
                                         ('右', np.s_[:, -1]), ('下', np.s_[-1, :]))]
print('取樣 (%d,%d)-(%d,%d)  輸出 %dx%d  底色 %.0f  邊緣最大alpha %s'
      % (x0, y0, x1, y1, alpha.shape[1], alpha.shape[0], bg,
         ' '.join('%s%.2f' % (s, v) for s, v in 邊)))
