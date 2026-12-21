// Run with the site already serving. Override ORIGIN to exercise a production build.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const origin=process.env.ORIGIN || 'http://127.0.0.1:5173'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:960,height:600}})
const errors:string[]=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
const text=async (selector:string)=>(await page.locator(selector).textContent({timeout:3000}))?.trim()
async function click(name:string){
  const button=page.getByRole('button',{name,exact:true})
  await button.waitFor({state:'visible',timeout:10000})
  const box=await button.boundingBox()
  assert.ok(box,name+' has a visible hit area')
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
}
// Each browser frame advances at most 150 ms in the game. Use smaller intervals
// to keep the real render and input loop active, even with a slow software GPU.
async function play(ms:number){
  for(let left=ms;left>0;left-=100)await page.clock.fastForward(Math.min(100,left))
}
try {
  await page.clock.install({time:new Date('2026-01-05T12:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-05T12:00:01Z'))
  await page.goto(origin,{waitUntil:'networkidle'})
  await play(100)
  await click('Play vs CPU')
  assert.equal(await text('button.selected[data-act^="size"]'),'1v1')
  await click('Kick off')
  await play(2900)
  assert.equal(await text('#bigCall'),'')
  await page.keyboard.press('v')
  assert.equal(await text('#message'),'Courtside')
  await page.keyboard.press('Escape')
  assert.equal(await text('[role=dialog] h2'),'Paused')
  await click('Restart')
  await play(100)
  assert.equal(await text('#bigCall'),'3')
  assert.equal(await text('#score0'),'0')
  await play(2500)
  for(let goal=1;goal<=3;goal++){
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    await page.keyboard.down('d')
    await play(800)
    await page.keyboard.up('d')
    await play(900)
    await page.keyboard.up('w')
    await page.keyboard.up('Shift')
    await page.keyboard.down('Space')
    await play(430)
    assert.ok(await page.locator('#charge').isVisible(),'Shot meter shown')
    await page.keyboard.up('Space')
    await play(650)
    assert.match(await text('#timing')||'',/PERFECT/)
    assert.equal(await text('#score0'),String(goal))
    assert.equal(await text('#bigCall'),'Goal!')
    console.log('Goal',goal,await text('#timing'))
    await play(1450)
    if(goal<3){
      assert.equal(await text('#bigCall'),'')
      assert.equal(await text('#shotClock'),'12')
    }
  }
  assert.equal(await text('[role=dialog] h2'),'Victory')
  assert.match(await text('[role=dialog] h3')||'',/Gold 3\s+–\s+0 Red/)
  assert.match(await text('[role=dialog] p')||'',/3 goals · 3 shots/)
  await click('Rematch')
  await play(200)
  assert.equal(await text('#score0'),'0')
  assert.equal(await text('#score1'),'0')
  assert.equal(await text('#gameClock'),'3:00')
  await play(2600)
  await click('Pause (Esc)')
  await click('Resume')
  await play(1100)
  assert.equal(await text('#gameClock'),'2:59')
  await page.keyboard.press('Escape')
  await click('Main menu')
  assert.ok(await page.getByRole('button',{name:'Play vs CPU'}).isVisible())
  assert.deepEqual(errors,[])
  console.log('Passed CPU match 3–0, camera, pause, restart, release timing, rematch, resume and exit. No browser errors.')
} catch(error) {
  console.error('Browser errors',errors,'Screen',await page.locator('#overlay').innerText().catch(()=>''));throw error
} finally {
  await browser.close()
}

