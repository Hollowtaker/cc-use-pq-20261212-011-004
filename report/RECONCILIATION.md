# 两区试吃分盘接收复核报告（截止时刻 300）

数据均为离线实体票卷（TKR），脚本生成于 `analysis/generate.mjs`，原始票卷分两组存放在
`data/group-a/`（3 卷）与 `data/group-b/`（4 卷），合计 **2168 字节**，两组合并
**1916 字节**进入运输凭据，远低于单组 20 MiB（20,971,520 字节）上限。所有结论均由
`dist/src/main.js` 的 CLI 复算，原始 JSON 输出存于本目录。

## 1. 两展区结论一览

| 展区 | 展位 / 批次 | 有效接收窗口（按正式签收 claim 时刻） | 可用分盘（已批准且可出库） | 已签收出库 | 待查（无真实承接手续） |
|---|---|---|---|---|---|
| HALL-A | STALL-A / BATCH-A | 签收 130 起；展位开放 100–420；质验 140 clear | A-TRAY-1（20 份/1000 g）、A-TRAY-2（12 份/600 g） | MOVE-A-1 → TEAM-A：A-TRAY-1，20 份 / 1000 g | **A-TRAY-2**：早先批准、无任何签收交付 |
| HALL-B | STALL-B / BATCH-B | 签收 150 起；展位开放 110–440；质验 155 clear | B-TRAY-1（16 份/800 g）、B-TRAY-2（10 份/500 g）、B-TRAY-3（8 份/400 g） | MOVE-B-1 → TEAM-B：B-TRAY-1+B-TRAY-2，26 份 / 1300 g | **MOVE-B-2 / B-TRAY-3**：roll 8 结尾截断、移交记录不完整；**DUP-1**：现场重复领取被拒 |

库存核对（`account-*.json`、`materials`）：

- HALL-A：申报 4000 g，正式签收 2400 g（未到 1600 g），已分盘 1600 g，实际出库 1000 g，
  剩余库存 800 g；待出库 600 g 即未签收的 A-TRAY-2。
- HALL-B：申报 3600 g，正式签收 1800 g（未到 1800 g），已分盘 1700 g，实际出库 1300 g，
  剩余库存 100 g；待出库 400 g 对应截断卷里的 B-TRAY-3。

## 2. 待查项（不计入任何一区的可用/已签收）

1. **A-TRAY-2（roll 3 第 2 段，HALL-A）**：分盘票据完整、已批准，但全卷没有任何 delivery
   引用它。`pickup STALL-A` 的 `dispatched` 仅含 A-TRAY-1；保留在库存中等待真实签收，不得出库。
2. **MOVE-B-2（roll 8 第 2 段，HALL-B）**：roll 8 在偏移 145–252 处物理截断
   （`faults-b.json`：`section outside physical bounds`，不可读 107 字节）。同卷第 1 段
   B-TRAY-3 仍可读取，但因移交手续不完整，B-TRAY-3 只能算“已分盘、未签收”。
   - `window 8 0 260`：1 段 available、1 段 unavailable；`locate 8 200` 落在故障区。
   - 用完整候选卷做 `recovery`：仅补回第 2 段时 **accepted=true**，MOVE-B-2 才转为
     cleared（8 份/400 g）；任何改写完好第 1 段的候选一律拒绝
     （`candidate rewrites an intact section`）。候选卷另存为
     `data/roll-8-complete-candidate.tkr`，未覆盖原截断卷。
3. **DUP-1（roll 7，HALL-B，260 时刻）**：声称在 B 区现场再领 A-TRAY-1。
   `investigate STALL-B DUP-1` 显示该 lot `assignedTo=null`、状态 deferred，原因
   `lot cannot be handed over: A-TRAY-1`；`recipient WALK-IN`  fulfilled=0、重量 0。

## 3. 两组到达时序对照与“零重复签收”

- 两组各自独立 intake 后用 `compare` 自对照：HALL-A `unchanged=1`、已交付 20 份前后一致；
  HALL-B 多出的 1 条正是 deferred 的 DUP-1，已交付仍为 26 份（`compare-a.json`、`compare-b.json`）。
- 合并 7 卷运行 `lot-conflicts`：**total=0**——不存在两个都成功的重复签收。
  唯一的重复企图 DUP-1 被拒绝，没有产生第二次实物出库。
- 已签收盘按原始依据回读：分别为 MOVE-A-1、MOVE-B-1 签发证书
  （`cert-a.json`、`cert-b.json`），把到达顺序完全倒过来再 `verify` 仍复算出相同的
  份数与克重；而 A 区证书拿到 B 区票卷上复验直接失败
  （`certificate original missing or modified, roll 1`），证明 A 区交过的盘不可能在 B 区再领一次。
- 物理重复副本也不会被当成新票：同号 roll 3 再投一卷时 `faults` 报告 `copies=1, valid=3`，
  去重后只认一份原件。

## 4. 完整出库重量与份数（可分别查验）

| 签收单 | 接收方 | 分盘 | 份数 | 重量（克） | 复验 |
|---|---|---|---|---|---|
| MOVE-A-1 | TEAM-A | A-TRAY-1 | 20 | 1000 | `certificate`/`verify` 通过；倒序到达同样通过 |
| MOVE-B-1 | TEAM-B | B-TRAY-1、B-TRAY-2 | 26 | 1300 | 同上；截断的 roll 8 不影响其证据链 |
| 合计实际签收 | — | — | **46 份** | **2300 g** | `shipment`+`receive` 全链路 `ok:true`，used=1916 字节 |

`shipment`/`receive`（`shipment.json`、`receive.json`）对两个经办单独立核算实体票卷，
接收端重新解码并校验摘要后两个证书均通过；WALK-IN 的重复请求不在打包之列。
全套既有单测 `npm test` 仍为 32/32 通过。

## 5. 复算命令

```bash
npm run build
node dist/src/main.js profile 20 data/group-a/*.tkr
node dist/src/main.js faults 20 data/group-b/*.tkr
node dist/src/main.js pickup STALL-A 300 data/group-a/*.tkr
node dist/src/main.js pickup STALL-B 300 data/group-b/*.tkr
node dist/src/main.js account BATCH-A 300 20 data/group-a/*.tkr
node dist/src/main.js account BATCH-B 300 20 data/group-b/*.tkr
node dist/src/main.js lot-conflicts 300 20 data/group-a/*.tkr data/group-b/*.tkr
node dist/src/main.js compare STALL-B 250 300 20 data/group-b/*.tkr -- data/group-b/*.tkr
node dist/src/main.js investigate STALL-B DUP-1 300 data/group-a/*.tkr data/group-b/*.tkr
node dist/src/main.js window 8 0 260 20 data/group-b/*.tkr
node dist/src/main.js recovery STALL-B 300 20 data/roll-8-complete-candidate.tkr data/group-b/*.tkr
node dist/src/main.js verify report/cert-a.json data/group-a/roll-3.tkr data/group-a/roll-2.tkr data/group-a/roll-1.tkr
```
