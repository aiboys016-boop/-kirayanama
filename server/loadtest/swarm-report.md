# Kirayanama Swarm Report ✅

Simulated **100 PGs · 100 owners · 200 wardens · 1500 students** for **5 days** on the real API (in-memory DB, seed 7).

## Verdict
| Check | Result |
|---|---|
| Server errors (5xx) | ✅ 0 |
| "Too many requests" (429) | ✅ 0 |
| Unexpected responses | ✅ 0 |
| Security probes blocked | ✅ 3544/3544 |
| Money & data audit | ✅ clean |
| Requests | 54616 in 354.9s (154/s), p50 368 ms · p95 647 ms |

## What the agents did
| Event | Count |
|---|---|
| visitors_registered | 1097 |
| complaints_assigned | 2035 |
| complaints_raised | 1165 |
| upi_claims | 712 |
| visitor_checkins | 1014 |
| cash_collected | 1000 |
| double_taps | 500 |
| complaints_started | 1897 |
| upi_confirmed | 597 |
| upi_rejected | 61 |
| visitor_checkouts | 869 |
| complaints_resolved | 1588 |
| notices_posted | 100 |
| feedback_given | 523 |
| leave_notices | 73 |

## Personas
| Persona | Students |
|---|---|
| punctual | 470 |
| quiet | 142 |
| complainer | 223 |
| leaver | 73 |
| late | 332 |
| cheater | 45 |
| social | 215 |

## Days
| Day | Requests | Seconds |
|---|---|---|
| 1 | 10356 | 66.8 |
| 2 | 11560 | 78.9 |
| 3 | 11089 | 70 |
| 4 | 10837 | 69.3 |
| 5 | 10774 | 69.9 |

## Heaviest routes (DB ops per call)
| Route | Calls | DB ops | CPU ms |
|---|---|---|---|
| POST /api/public/pay/3kEXFKHV0Opin7pn/claim | 1 | 607 | 948 |
| POST /api/public/pay/-bKZOQFRi_jAkj1J/claim | 1 | 520 | 573.7 |
| POST /api/public/pay/gr0O_2MSyXjefyCw/claim | 1 | 519 | 629.3 |
| POST /api/public/pay/LKFU10KO1LRE1d4V/claim | 1 | 508 | 753.3 |
| POST /api/public/pay/DZbC9aV2frMX5dtr/claim | 1 | 505 | 636.1 |
| POST /api/public/pay/CmIjdB0voCkLV5US/claim | 1 | 500 | 652.7 |
| POST /api/public/pay/wcfJ-bT-rhta2qJ-/claim | 1 | 483 | 842.2 |
| POST /api/public/pay/YniE9doybqT7c3NJ/claim | 1 | 481 | 637 |
| POST /api/public/pay/8w2Pj81obKEns3IM/claim | 1 | 480 | 662.9 |
| POST /api/public/pay/qr1zgT5DRdVk2zOP/claim | 1 | 480 | 536.1 |
| POST /api/public/pay/mRk2PCWnaKTnt_mr/claim | 1 | 479 | 812.3 |
| POST /api/public/pay/wYIb6LX51nV_-fqi/claim | 1 | 479 | 612.1 |

## Audit totals
```json
{
 "ok": true,
 "issues": {},
 "totals": {
  "rentsPaid": 5127,
  "rentsPart": 182,
  "complaints": 2166,
  "resolved": 1588,
  "visitors": 1097,
  "notifs": 74558,
  "leaveNotices": 74,
  "settingsDocs": 100
 }
}
```