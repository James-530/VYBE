import { SORT_OPTIONS, sortTracks } from './library.js'

const t = (id, title, artist, album, duration, addedAt) => ({ id, title, artist, album, duration, addedAt })

// 2's addedAt is an epoch number (MediaStore style); 1 and 3 are ISO strings (picked-file style).
const base = [
  t('1', 'Beta', 'av limit', 'A1', 200, '2024-01-01T00:00:00Z'),
  t('2', 'alpha', 'Ceo', 'B1', 100, 1700000000000),
  t('3', 'Charlie', 'bravo', 'C1', null, '2024-03-01T00:00:00Z'),
]

const ids = (list) => list.map((x) => x.id).join()

if (SORT_OPTIONS.map((o) => o.id).join() !== 'title-asc,title-desc,artist-asc,artist-desc,recent,duration') {
  throw new Error('SORT_OPTIONS order wrong')
}

if (ids(sortTracks(base, 'title-asc')) !== '2,1,3') throw new Error('title-asc')
if (ids(sortTracks(base, 'title-desc')) !== '3,1,2') throw new Error('title-desc')
if (ids(sortTracks(base, 'artist-asc')) !== '1,3,2') throw new Error('artist-asc')
if (ids(sortTracks(base, 'artist-desc')) !== '2,3,1') throw new Error('artist-desc')
// recent: 2024-03-01 (3) > 2024-01-01 (1) > Nov 2023 epoch (2), newest first
if (ids(sortTracks(base, 'recent')) !== '3,1,2') throw new Error('recent')
// duration: 200 (1) > 100 (2), null (3) last
if (ids(sortTracks(base, 'duration')) !== '1,2,3') throw new Error('duration')

// input array untouched
const copy = [...base]
sortTracks(copy, 'title-asc')
if (ids(copy) !== '1,2,3') throw new Error('input mutated')

console.log('library.test.js: all assertions passed')
