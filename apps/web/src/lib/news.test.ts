import { expect, it } from 'vitest'
import { distinctStories, filterNews, type NewsItem } from './news'

// Titluri sintetice, construite în test.
const n = (id: string, title: string, topics: NewsItem['topics'], feed = 'a'): NewsItem => ({
  id,
  feed,
  title,
  url: `https://example.test/${id}`,
  date: '2026-12-12T10:00+00:00',
  topics,
})
const items = [
  n('1', 'Deficitul crește', ['buget']),
  n('2', 'Lotul de autostradă', ['drumuri'], 'b'),
  n('3', 'Bugetul și datoria', ['buget', 'datorie'], 'b'),
]

it('filtrează după temă, publicație și text', () => {
  expect(filterNews(items, { topic: 'buget' }).map((x) => x.id)).toEqual(['1', '3'])
  expect(filterNews(items, { feed: 'b' }).map((x) => x.id)).toEqual(['2', '3'])
  expect(filterNews(items, { text: 'AUTOSTRADĂ' }).map((x) => x.id)).toEqual(['2'])
  expect(filterNews(items, {}).length).toBe(3)
})

it('arată o singură dată aceeași știre preluată de două publicații', () => {
  const same = [
    n('a', 'Tronson nou din Autostrada A7 se deschide pe 23 decembrie', ['drumuri'], 'x'),
    n('b', 'Un tronson nou din Autostrada A7 se deschide, pe 23 decembrie', ['drumuri'], 'y'),
    n('c', 'Deficitul bugetar a crescut în noiembrie', ['buget'], 'x'),
    n('d', 'Pensiile cresc din ianuarie', ['pensii'], 'y'),
  ]
  expect(distinctStories(same, 2).map((x) => x.id)).toEqual(['a', 'c'])
  expect(distinctStories(same, 5).map((x) => x.id)).toEqual(['a', 'c', 'd'])
})
