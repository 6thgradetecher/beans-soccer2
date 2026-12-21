# Beans Soccer R1 • Gameplay reference review

I used a fresh desktop guest session in Edge to open [ISO 3D basketball](https://databallr.com/iso/v3), enter [Learn](https://databallr.com/iso/v3?learn=1), take a shot, start a 3D 1v1 against the easiest CPU, and inspect the 3D character and squad kit menus. I compared that session with the Beans Soccer camera, athlete, training and simulation code, plus rendered previews of all four original courts.

## What happened in play

- **Launch.** The guest lobby offered a tutorial and a skip button. Skipping exposed team sizes, matchmaking, friends, a party code and CPU play. The CPU screen showed a separate ten-level record for each team size from 1v1 to 5v5. Each row described opponent behavior. The first tier launched without signing in.
- **Camera and possession.** The controlled player began low in the center and filled roughly 28% of the screen height. A bright foot ring stayed with that player after possession changed. The defender started close enough to threaten an immediate steal. When the CPU shot and the ball rebounded right, the camera followed laterally while keeping the hoop visible. A top-center scoreboard grouped both scores with a countdown and possession indicator. Defensive controls appeared along the bottom.
- **Learning.** The first of 17 steps highlighted a target on the court and showed the relevant keys. I moved toward the hoop and requested a 425 ms hold. The game scored the basket, rated the release green and showed a 27 ms early offset over the player. This single observation establishes the feedback format, not a universal timing threshold. The CPU screen also had a chart for the last 20 releases, split by timing quality.
- **Locker.** The 3D editor exposed kit swatches, appearance presets, skin tone, hairstyles, hair color, sleeves for arms and legs, a headband switch and gear color. Squad uniforms had a pattern, two colors and a number style. Other tabs offered celebrations, ball, shot meter and court choices.

## R1 design checks

| Priority | Beans Soccer baseline | Recommended check |
| --- | --- | --- |
| 1 | Broadcast, courtside and top-down views track player and ball. | Use courtside for a close duel. From both sidelines, keep the neutral keeper, goal opening and player’s feet in frame. Widen on passes and in larger teams. |
| 2 | One goal, a clear line, short possessions and a 430 ms target translate the [half-court rules](https://databallr.com/iso/how-to-play) to soccer. | Preserve the marked timing window and millisecond error briefly after release. Show the shot outcome separately so a perfectly timed save still teaches positioning. |
| 3 | Guided soccer drills check actual actions, including cuts, through passes and beating the keeper. | Mark the destination during the first dribble and show exactly which action changes after a steal. Test the same sequence with touch, keys and controller. |
| 4 | The original athletes have kit colors, shirt numbers, boots, hair and wrist details. | Let players change sleeves and headwear without changing stats. Preview choices on the same model used in matches. Check contrasting uniforms and unique numbers in a shared room. |
| 5 | The four venues share field geometry and distinct surroundings. | Preserve a clear view of the ball against court paint and fence graphics. Keep the performance of every arena independent of its decorative lighting. |

These are recommendations from a development snapshot. The release notes and test results determine which changes shipped.

## Limits of this check

I observed live CPU possessions and a practice basket. I did not finish a full ISO match, verify every tutorial step, measure the pressure formula, enter public matchmaking, create an account, or test purchases, unlocks, account persistence or mobile hardware. The review covers player-facing behavior. No reference art, code, audio, screenshots or videos are included.

