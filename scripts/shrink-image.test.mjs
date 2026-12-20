// Tests for lib/shrinkImage.js: the sizes uploaded visuals are drawn at.
//
//   node scripts/shrink-image.test.mjs

const { targetSize, renameExt } = await import('../src/lib/shrinkImage.js')

let failures = 0
const check = (c, msg) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${msg}`); if (!c) failures++ }

console.log('Shrinking visuals')
const same = targetSize(800, 600)
check(same.width === 800 && same.height === 600, 'a small image keeps its size')
const wide = targetSize(3200, 1800)
check(wide.width === 1600 && wide.height === 900, 'a wide photo comes down to 1600px wide, ratio kept')
const tall = targetSize(1200, 9000)
check(tall.height === 6000 && tall.width === 800, 'a very long screenshot stops at 6000px tall')
const page = targetSize(2400, 8000)
check(page.width === 1600 && page.height === 5333, 'a long retina landing page keeps a readable width')
check(targetSize(0, 100).width === 0, 'no size, no drawing')
check(renameExt('Ad screenshot.PNG', 'webp') === 'Ad screenshot.webp' && renameExt('photo', 'jpg') === 'photo.jpg' && renameExt('.png', 'webp') === 'image.webp', 'file names take the new extension')

if (failures) { console.error(`\n${failures} failed`); process.exit(1) }
console.log('\nAll passed')
