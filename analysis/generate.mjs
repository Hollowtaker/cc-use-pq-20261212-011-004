// Scenario builder for the two-hall tasting handoff.
// Project source lives in /workspace/src; generated, untrusted data goes to /workspace/data.
import { writeFile, mkdir } from "node:fs/promises";
import { encode } from "../dist/src/tickets/roll.js";

const out = new URL("../data/", import.meta.url);
const groupA = new URL("group-a/", out);
const groupB = new URL("group-b/", out);
await mkdir(groupA, { recursive: true });
await mkdir(groupB, { recursive: true });

// ---------------------------------------------------------------- HALL A ----
// The stall that was temporarily withdrawn: one signed-for batch, one cleared
// handoff, and one tray that was prepared early but never signed for.
const stallA = { type: "stall", id: "STALL-A", hall: "HALL-A", organizer: "MAKER-A", open: 100, close: 420, capacity: 120 };
const grainA = { type: "ingredient", id: "GRAIN-A", product: "BREAD-A", batch: "BATCH-A", vendor: "BAKER-A", tags: ["WHEAT"], weight: 4000 };
// Formal sign-off time moved later: the acceptance window starts at the claim time 130.
const claimA = { type: "claim", id: "CLAIM-A", stall: "STALL-A", batch: "BATCH-A", carrier: "BAKER-A", at: 130, weight: 2400 };
const screenA = { type: "screening", id: "SCREEN-A", stall: "STALL-A", batch: "BATCH-A", inspector: "REVIEWER-A", at: 140, permitted: ["WHEAT"], status: "clear" };
const trayA1 = { type: "allocation", id: "A-TRAY-1", stall: "STALL-A", batch: "BATCH-A", at: 160, servings: 20, perServing: 50, event: "VISIT-A" };
const moveA1 = { type: "delivery", id: "MOVE-A-1", stall: "STALL-A", batch: "BATCH-A", recipient: "TEAM-A", at: 200, lots: ["A-TRAY-1"] };
// Approved and cut early, but never signed for by any delivery: stays under review.
const trayA2 = { type: "allocation", id: "A-TRAY-2", stall: "STALL-A", batch: "BATCH-A", at: 170, servings: 12, perServing: 50, event: "VISIT-A" };

// ---------------------------------------------------------------- HALL B ----
// The adjacent hall that physically received part of the tasting trays.
const stallB = { type: "stall", id: "STALL-B", hall: "HALL-B", organizer: "MAKER-B", open: 110, close: 440, capacity: 120 };
const grainB = { type: "ingredient", id: "GRAIN-B", product: "BREAD-B", batch: "BATCH-B", vendor: "BAKER-B", tags: ["WHEAT"], weight: 3600 };
const claimB = { type: "claim", id: "CLAIM-B", stall: "STALL-B", batch: "BATCH-B", carrier: "BAKER-B", at: 150, weight: 1800 };
const screenB = { type: "screening", id: "SCREEN-B", stall: "STALL-B", batch: "BATCH-B", inspector: "REVIEWER-B", at: 155, permitted: ["WHEAT"], status: "clear" };
const trayB1 = { type: "allocation", id: "B-TRAY-1", stall: "STALL-B", batch: "BATCH-B", at: 180, servings: 16, perServing: 50, event: "VISIT-B" };
const trayB2 = { type: "allocation", id: "B-TRAY-2", stall: "STALL-B", batch: "BATCH-B", at: 185, servings: 10, perServing: 50, event: "VISIT-B" };
const moveB1 = { type: "delivery", id: "MOVE-B-1", stall: "STALL-B", batch: "BATCH-B", recipient: "TEAM-B", at: 210, lots: ["B-TRAY-1", "B-TRAY-2"] };
// A second handoff whose roll ends mid-record (incomplete transfer paperwork).
const moveB2 = { type: "delivery", id: "MOVE-B-2", stall: "STALL-B", batch: "BATCH-B", recipient: "TEAM-B", at: 240, lots: ["B-TRAY-3"] };
const trayB3 = { type: "allocation", id: "B-TRAY-3", stall: "STALL-B", batch: "BATCH-B", at: 220, servings: 8, perServing: 50, event: "VISIT-B" };
// On-site attempt to collect A-TRAY-1 again in hall B: the lot was already handed over.
const dupPickup = { type: "delivery", id: "DUP-1", stall: "STALL-B", batch: "BATCH-B", recipient: "WALK-IN", at: 260, lots: ["A-TRAY-1"] };

// ----------------------------------------------------------- physical rolls ----
const roll1 = encode(1, 1, [stallA, grainA]);
const roll2 = encode(2, 1, [claimA, screenA]);
const roll3 = encode(3, 2, [trayA1, trayA2, moveA1]);

const roll5 = encode(5, 1, [stallB, grainB]);
const roll6 = encode(6, 1, [claimB, screenB]);
const roll7 = encode(7, 2, [trayB1, trayB2, moveB1, dupPickup]);
const roll8Full = encode(8, 1, [trayB3, moveB2]);
// Truncate the final section header so the handoff record is physically incomplete.
const roll8 = roll8Full.subarray(0, roll8Full.length - 8);

const groupAFiles = [["roll-1.tkr", roll1], ["roll-2.tkr", roll2], ["roll-3.tkr", roll3]];
const groupBFiles = [["roll-5.tkr", roll5], ["roll-6.tkr", roll6], ["roll-7.tkr", roll7], ["roll-8.tkr", roll8]];
for (const [name, bytes] of groupAFiles) await writeFile(new URL(name, groupA), bytes);
for (const [name, bytes] of groupBFiles) await writeFile(new URL(name, groupB), bytes);

const bytesA = groupAFiles.reduce((n, [, b]) => n + b.length, 0);
const bytesB = groupBFiles.reduce((n, [, b]) => n + b.length, 0);
const meta = {
  groupA: Object.fromEntries(groupAFiles.map(([name, b]) => [name, b.length])),
  groupB: Object.fromEntries(groupBFiles.map(([name, b]) => [name, b.length])),
  bytesA, bytesB, total: bytesA + bytesB,
  budget: 20 * 1024 * 1024,
  roll8CompleteLength: roll8Full.length, roll8ReceivedLength: roll8.length,
};
await writeFile(new URL("layout.json", out), JSON.stringify(meta, null, 2) + "\n");
console.log(JSON.stringify(meta, null, 2));
