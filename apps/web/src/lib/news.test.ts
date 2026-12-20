import { describe, expect, it } from 'vitest'
import { distinctStories, filterNews, loadNews, type NewsItem } from './news'

// Referințe sintetice, construite în test.
const n = (
  id: string,
  text: string,
  themes: NewsItem['themes'],
  sourceId = 'presa-a',
  displayMode: NewsItem['displayMode'] = 'authorized_title',
): NewsItem => ({
  id,
  sourceId,
  publisher: 'Test',
  url: `https://example.test/${id}`,
  publishedAt: '2026-12-12T10:00+00:00',
  displayMode,
  displayText: text,
  themes,
  classificationMethod: 'rule',
  classifiedAt: '2026-12-12T10:05+00:00',
})
const items = [
  n('1', 'Deficitul crește', ['buget']),
  n('2', 'Lotul de autostradă', ['drumuri'], 'presa-b'),
  n('3', 'Bugetul și datoria', ['buget', 'datorie'], 'presa-b'),
]

describe('referințele către presă', () => {
  it('filtrează după temă, publicație și text', () => {
    expect(filterNews(items, { topic: 'buget' }).map((x) => x.id)).toEqual(['1', '3'])
    expect(filterNews(items, { feed: 'presa-b' }).map((x) => x.id)).toEqual(['2', '3'])
    expect(filterNews(items, { text: 'AUTOSTRADĂ' }).map((x) => x.id)).toEqual(['2'])
    expect(filterNews(items, {}).length).toBe(3)
  })

  it('arată o singură dată aceeași știre preluată de două publicații', () => {
    const same = [
      n('a', 'Tronson nou din Autostrada A7 se deschide pe 23 decembrie', ['drumuri'], 'presa-x'),
      n(
        'b',
        'Un tronson nou din Autostrada A7 se deschide, pe 23 decembrie',
        ['drumuri'],
        'presa-y',
      ),
      n('c', 'Deficitul bugetar a crescut în noiembrie', ['buget'], 'presa-x'),
      n('d', 'Pensiile cresc din ianuarie', ['pensii'], 'presa-y'),
    ]
    expect(distinctStories(same, 2).map((x) => x.id)).toEqual(['a', 'c'])
    expect(distinctStories(same, 5).map((x) => x.id)).toEqual(['a', 'c', 'd'])
  })

  it('legăturile neutre nu se compară între ele', () => {
    const neutral = [
      n('a', 'Citește articolul la Test', ['buget'], 'presa-x', 'neutral_link'),
      n('b', 'Citește articolul la Test', ['datorie'], 'presa-y', 'neutral_link'),
    ]
    expect(distinctStories(neutral, 5)).toHaveLength(2)
  })

  it('la lansare nicio publicație nu este aprobată: nu se afișează nicio referință', async () => {
    const d = await loadNews()
    expect(d?.approvedFeeds).toBe(0)
    expect(d?.items).toEqual([])
  })
})
